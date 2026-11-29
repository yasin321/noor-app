-- ============================================================================
-- Noor Collaborative Khatm Circles (Phase 2 Backend Migration)
-- Atomic counting, Idempotency, Guest-to-User Merge, Respectful Share Release,
-- Privacy-aware RLS & Supabase Realtime
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.khatms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code text NOT NULL UNIQUE,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 120),
  intention text NOT NULL DEFAULT '' CHECK (char_length(intention) <= 240),
  khatm_type text NOT NULL CHECK (khatm_type IN ('salawat', 'dhikr', 'surah', 'dua')),
  reference_id text,
  reference_label text NOT NULL DEFAULT '',
  target_count bigint NOT NULL CHECK (target_count > 0 AND target_count <= 100000000),
  current_count bigint NOT NULL DEFAULT 0 CHECK (current_count >= 0),
  unit_label text NOT NULL DEFAULT 'صلوات',
  participation_mode text NOT NULL DEFAULT 'free' CHECK (participation_mode IN ('free', 'assigned')),
  privacy_mode text NOT NULL DEFAULT 'selectable' CHECK (privacy_mode IN ('public', 'private', 'selectable')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'expired', 'cancelled')),
  ends_at timestamptz,
  completed_at timestamptz,
  pinned_message text NOT NULL DEFAULT '' CHECK (char_length(pinned_message) <= 240),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.khatm_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  khatm_id uuid NOT NULL REFERENCES public.khatms(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_token text,
  display_name text NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 1 AND 40),
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  hide_count boolean NOT NULL DEFAULT false,
  contributed_count bigint NOT NULL DEFAULT 0 CHECK (contributed_count >= 0),
  assigned_count bigint NOT NULL DEFAULT 0 CHECK (assigned_count >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'left', 'removed')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT khatm_member_identity_chk CHECK (user_id IS NOT NULL OR guest_token IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS khatm_members_unique_user_idx
  ON public.khatm_members (khatm_id, user_id)
  WHERE user_id IS NOT NULL AND status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS khatm_members_unique_guest_idx
  ON public.khatm_members (khatm_id, guest_token)
  WHERE guest_token IS NOT NULL AND status = 'active';

CREATE TABLE IF NOT EXISTS public.khatm_contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  khatm_id uuid NOT NULL REFERENCES public.khatms(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.khatm_members(id) ON DELETE CASCADE,
  amount bigint NOT NULL CHECK (amount > 0 AND amount <= 1000000),
  idempotency_key text NOT NULL,
  reverted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (khatm_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS khatm_contributions_khatm_created_idx
  ON public.khatm_contributions (khatm_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.khatm_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  khatm_id uuid NOT NULL REFERENCES public.khatms(id) ON DELETE CASCADE,
  member_id uuid REFERENCES public.khatm_members(id) ON DELETE SET NULL,
  author_name text NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 1 AND 40),
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 240),
  note_type text NOT NULL DEFAULT 'quick' CHECK (note_type IN ('quick', 'system', 'milestone', 'memorial', 'owner')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS khatm_notes_khatm_created_idx
  ON public.khatm_notes (khatm_id, created_at DESC);

ALTER TABLE public.khatms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.khatm_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.khatm_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.khatm_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "khatms_select_realtime" ON public.khatms;
CREATE POLICY "khatms_select_realtime"
  ON public.khatms FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "khatm_notes_select_realtime" ON public.khatm_notes;
CREATE POLICY "khatm_notes_select_realtime"
  ON public.khatm_notes FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE OR REPLACE FUNCTION public.noor_generate_invite_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text := '';
  v_i int;
BEGIN
  FOR v_i IN 1..8 LOOP
    v_code := v_code || substr(v_chars, 1 + (get_byte(gen_random_bytes(1), 0) % length(v_chars)), 1);
  END LOOP;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_build_khatm_snapshot(
  p_khatm_id uuid,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_khatm public.khatms%ROWTYPE;
  v_me public.khatm_members%ROWTYPE;
  v_is_owner boolean := false;
  v_members jsonb := '[]'::jsonb;
  v_notes jsonb := '[]'::jsonb;
  v_assigned_total bigint := 0;
BEGIN
  SELECT * INTO v_khatm FROM public.khatms WHERE id = p_khatm_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_khatm.status = 'active' AND v_khatm.ends_at IS NOT NULL AND v_khatm.ends_at < now() THEN
    UPDATE public.khatms SET status = 'expired', updated_at = now() WHERE id = v_khatm.id;
    v_khatm.status := 'expired';
  END IF;

  SELECT * INTO v_me
  FROM public.khatm_members
  WHERE khatm_id = v_khatm.id
    AND status = 'active'
    AND (
      (v_uid IS NOT NULL AND user_id = v_uid)
      OR (p_guest_token IS NOT NULL AND p_guest_token <> '' AND guest_token = p_guest_token)
    )
  ORDER BY (role = 'owner') DESC, joined_at ASC
  LIMIT 1;

  v_is_owner := COALESCE((v_uid IS NOT NULL AND v_khatm.owner_id = v_uid), false)
             OR COALESCE(v_me.role = 'owner', false);

  SELECT COALESCE(SUM(assigned_count), 0) INTO v_assigned_total
  FROM public.khatm_members
  WHERE khatm_id = v_khatm.id AND status = 'active';

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', m.id,
      'displayName', m.display_name,
      'role', m.role,
      'isMe', (v_me.id IS NOT NULL AND m.id = v_me.id),
      'hideCount', m.hide_count,
      'contributedCount',
        CASE
          WHEN v_is_owner OR (v_me.id IS NOT NULL AND m.id = v_me.id) THEN m.contributed_count
          WHEN v_khatm.privacy_mode = 'private' THEN NULL
          WHEN v_khatm.privacy_mode = 'selectable' AND m.hide_count THEN NULL
          ELSE m.contributed_count
        END,
      'assignedCount', m.assigned_count,
      'joinedAt', m.joined_at
    ) ORDER BY (m.role = 'owner') DESC, m.joined_at ASC
  ), '[]'::jsonb) INTO v_members
  FROM public.khatm_members m
  WHERE m.khatm_id = v_khatm.id AND m.status = 'active';

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', n.id,
      'authorName', n.author_name,
      'body', n.body,
      'noteType', n.note_type,
      'createdAt', n.created_at
    ) ORDER BY n.created_at DESC
  ), '[]'::jsonb) INTO v_notes
  FROM (
    SELECT * FROM public.khatm_notes
    WHERE khatm_id = v_khatm.id
    ORDER BY created_at DESC
    LIMIT 40
  ) n;

  RETURN jsonb_build_object(
    'id', v_khatm.id,
    'inviteCode', v_khatm.invite_code,
    'title', v_khatm.title,
    'intention', v_khatm.intention,
    'khatmType', v_khatm.khatm_type,
    'referenceId', v_khatm.reference_id,
    'referenceLabel', v_khatm.reference_label,
    'targetCount', v_khatm.target_count,
    'currentCount', v_khatm.current_count,
    'assignedTotal', v_assigned_total,
    'unitLabel', v_khatm.unit_label,
    'participationMode', v_khatm.participation_mode,
    'privacyMode', v_khatm.privacy_mode,
    'status', v_khatm.status,
    'endsAt', v_khatm.ends_at,
    'completedAt', v_khatm.completed_at,
    'pinnedMessage', v_khatm.pinned_message,
    'createdAt', v_khatm.created_at,
    'isOwner', v_is_owner,
    'myMemberId', v_me.id,
    'myDisplayName', v_me.display_name,
    'myContributedCount', COALESCE(v_me.contributed_count, 0),
    'myAssignedCount', COALESCE(v_me.assigned_count, 0),
    'myHideCount', COALESCE(v_me.hide_count, false),
    'memberCount', jsonb_array_length(v_members),
    'members', v_members,
    'notes', v_notes
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_create_khatm(
  p_title text,
  p_intention text,
  p_khatm_type text,
  p_reference_id text,
  p_reference_label text,
  p_target_count bigint,
  p_unit_label text,
  p_participation_mode text,
  p_privacy_mode text,
  p_ends_at timestamptz,
  p_owner_display_name text,
  p_owner_hide_count boolean DEFAULT false,
  p_owner_assigned_count bigint DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text;
  v_khatm_id uuid;
  v_member_id uuid;
  v_name text := COALESCE(NULLIF(trim(p_owner_display_name), ''), 'بانی ختم');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  LOOP
    v_code := public.noor_generate_invite_code();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.khatms WHERE invite_code = v_code);
  END LOOP;

  INSERT INTO public.khatms (
    invite_code, owner_id, title, intention, khatm_type,
    reference_id, reference_label, target_count, unit_label,
    participation_mode, privacy_mode, ends_at
  ) VALUES (
    v_code, v_uid, trim(p_title), COALESCE(trim(p_intention), ''), p_khatm_type,
    p_reference_id, COALESCE(trim(p_reference_label), ''), p_target_count, COALESCE(NULLIF(trim(p_unit_label), ''), 'مرتبه'),
    COALESCE(p_participation_mode, 'free'), COALESCE(p_privacy_mode, 'selectable'), p_ends_at
  ) RETURNING id INTO v_khatm_id;

  INSERT INTO public.khatm_members (
    khatm_id, user_id, display_name, role, hide_count, assigned_count
  ) VALUES (
    v_khatm_id, v_uid, v_name, 'owner', COALESCE(p_owner_hide_count, false), GREATEST(0, COALESCE(p_owner_assigned_count, 0))
  ) RETURNING id INTO v_member_id;

  INSERT INTO public.khatm_notes (khatm_id, member_id, author_name, body, note_type)
  VALUES (v_khatm_id, v_member_id, v_name, 'حلقه ختم با نیت خیر آغاز شد 🌱', 'system');

  RETURN public.noor_build_khatm_snapshot(v_khatm_id, NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_get_khatm_by_invite(
  p_invite_code text,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_khatm_id uuid;
BEGIN
  SELECT id INTO v_khatm_id
  FROM public.khatms
  WHERE upper(invite_code) = upper(trim(p_invite_code))
  LIMIT 1;

  IF v_khatm_id IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN public.noor_build_khatm_snapshot(v_khatm_id, p_guest_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_join_khatm(
  p_invite_code text,
  p_display_name text,
  p_guest_token text DEFAULT NULL,
  p_hide_count boolean DEFAULT false,
  p_assigned_count bigint DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_khatm public.khatms%ROWTYPE;
  v_member public.khatm_members%ROWTYPE;
  v_name text := COALESCE(NULLIF(trim(p_display_name), ''), 'همراه ختم');
  v_member_count int;
  v_assigned_total bigint;
  v_safe_assign bigint := GREATEST(0, COALESCE(p_assigned_count, 0));
BEGIN
  SELECT * INTO v_khatm
  FROM public.khatms
  WHERE upper(invite_code) = upper(trim(p_invite_code))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVITE_NOT_FOUND';
  END IF;

  IF v_khatm.status IN ('cancelled', 'expired') THEN
    RAISE EXCEPTION 'KHATM_NOT_JOINABLE';
  END IF;

  IF v_uid IS NULL AND (p_guest_token IS NULL OR char_length(trim(p_guest_token)) < 8) THEN
    RAISE EXCEPTION 'IDENTITY_REQUIRED';
  END IF;

  SELECT * INTO v_member
  FROM public.khatm_members
  WHERE khatm_id = v_khatm.id
    AND status = 'active'
    AND (
      (v_uid IS NOT NULL AND user_id = v_uid)
      OR (p_guest_token IS NOT NULL AND guest_token = p_guest_token)
    )
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT count(*), COALESCE(SUM(assigned_count), 0)
    INTO v_member_count, v_assigned_total
    FROM public.khatm_members
    WHERE khatm_id = v_khatm.id AND status = 'active';

    IF v_member_count >= 100 THEN
      RAISE EXCEPTION 'KHATM_FULL';
    END IF;

    IF v_khatm.participation_mode = 'assigned' AND v_safe_assign > 0 THEN
      v_safe_assign := LEAST(v_safe_assign, GREATEST(0, v_khatm.target_count - v_assigned_total));
    ELSE
      v_safe_assign := 0;
    END IF;

    INSERT INTO public.khatm_members (
      khatm_id, user_id, guest_token, display_name, role, hide_count, assigned_count
    ) VALUES (
      v_khatm.id,
      v_uid,
      CASE WHEN v_uid IS NULL THEN p_guest_token ELSE NULL END,
      v_name,
      'member',
      COALESCE(p_hide_count, false),
      v_safe_assign
    ) RETURNING * INTO v_member;

    INSERT INTO public.khatm_notes (khatm_id, member_id, author_name, body, note_type)
    VALUES (v_khatm.id, v_member.id, v_name, v_name || ' به حلقه ختم پیوست 🤲', 'system');
  ELSE
    UPDATE public.khatm_members
    SET display_name = v_name,
        hide_count = COALESCE(p_hide_count, hide_count)
    WHERE id = v_member.id;
  END IF;

  RETURN public.noor_build_khatm_snapshot(v_khatm.id, p_guest_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_record_khatm_contribution(
  p_khatm_id uuid,
  p_amount bigint,
  p_idempotency_key text,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_khatm public.khatms%ROWTYPE;
  v_member public.khatm_members%ROWTYPE;
  v_existing public.khatm_contributions%ROWTYPE;
  v_contrib_id uuid;
  v_prev_pct numeric;
  v_next_count bigint;
  v_next_pct numeric;
  v_milestone int := NULL;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000000 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT';
  END IF;

  SELECT * INTO v_khatm FROM public.khatms WHERE id = p_khatm_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'KHATM_NOT_FOUND';
  END IF;

  IF v_khatm.status <> 'active' THEN
    RAISE EXCEPTION 'KHATM_NOT_ACTIVE';
  END IF;

  SELECT * INTO v_member
  FROM public.khatm_members
  WHERE khatm_id = v_khatm.id
    AND status = 'active'
    AND (
      (v_uid IS NOT NULL AND user_id = v_uid)
      OR (p_guest_token IS NOT NULL AND guest_token = p_guest_token)
    )
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_A_MEMBER';
  END IF;

  SELECT * INTO v_existing
  FROM public.khatm_contributions
  WHERE khatm_id = v_khatm.id AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'contributionId', v_existing.id,
      'duplicate', true,
      'milestoneReached', NULL,
      'khatm', public.noor_build_khatm_snapshot(v_khatm.id, p_guest_token)
    );
  END IF;

  v_prev_pct := (v_khatm.current_count::numeric / GREATEST(1, v_khatm.target_count)::numeric) * 100;
  v_next_count := v_khatm.current_count + p_amount;
  v_next_pct := (v_next_count::numeric / GREATEST(1, v_khatm.target_count)::numeric) * 100;

  INSERT INTO public.khatm_contributions (khatm_id, member_id, amount, idempotency_key)
  VALUES (v_khatm.id, v_member.id, p_amount, p_idempotency_key)
  RETURNING id INTO v_contrib_id;

  UPDATE public.khatm_members
  SET contributed_count = contributed_count + p_amount
  WHERE id = v_member.id;

  UPDATE public.khatms
  SET current_count = v_next_count,
      status = CASE WHEN v_next_count >= target_count THEN 'completed' ELSE status END,
      completed_at = CASE WHEN v_next_count >= target_count AND completed_at IS NULL THEN now() ELSE completed_at END,
      updated_at = now()
  WHERE id = v_khatm.id;

  IF v_prev_pct < 100 AND v_next_pct >= 100 THEN
    v_milestone := 100;
    INSERT INTO public.khatm_notes (khatm_id, author_name, body, note_type)
    VALUES (v_khatm.id, 'نور', 'الحمدلله! حلقه ختم به ۱۰۰٪ رسید و با همراهی خانواده تکمیل شد ✨', 'milestone');
  ELSIF v_prev_pct < 75 AND v_next_pct >= 75 THEN
    v_milestone := 75;
    INSERT INTO public.khatm_notes (khatm_id, author_name, body, note_type)
    VALUES (v_khatm.id, 'نور', 'با همراهی عزیزان، ۷۵٪ مسیر ختم طی شد 🌟', 'milestone');
  ELSIF v_prev_pct < 50 AND v_next_pct >= 50 THEN
    v_milestone := 50;
    INSERT INTO public.khatm_notes (khatm_id, author_name, body, note_type)
    VALUES (v_khatm.id, 'نور', 'چه زیبا! نیمی از مسیر ختم (۵۰٪) طی شد 🌱', 'milestone');
  ELSIF v_prev_pct < 25 AND v_next_pct >= 25 THEN
    v_milestone := 25;
    INSERT INTO public.khatm_notes (khatm_id, author_name, body, note_type)
    VALUES (v_khatm.id, 'نور', 'یک‌چهارم مسیر ختم (۲۵٪) با خیر و برکت انجام شد 🤲', 'milestone');
  END IF;

  RETURN jsonb_build_object(
    'contributionId', v_contrib_id,
    'duplicate', false,
    'milestoneReached', v_milestone,
    'khatm', public.noor_build_khatm_snapshot(v_khatm.id, p_guest_token)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_undo_khatm_contribution(
  p_contribution_id uuid,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_contrib public.khatm_contributions%ROWTYPE;
  v_member public.khatm_members%ROWTYPE;
BEGIN
  SELECT * INTO v_contrib FROM public.khatm_contributions WHERE id = p_contribution_id FOR UPDATE;
  IF NOT FOUND OR v_contrib.reverted_at IS NOT NULL THEN
    RAISE EXCEPTION 'CONTRIBUTION_NOT_REVERTIBLE';
  END IF;

  IF now() - v_contrib.created_at > interval '35 seconds' THEN
    RAISE EXCEPTION 'UNDO_WINDOW_EXPIRED';
  END IF;

  SELECT * INTO v_member FROM public.khatm_members WHERE id = v_contrib.member_id;
  IF NOT FOUND OR NOT (
    (v_uid IS NOT NULL AND v_member.user_id = v_uid)
    OR (p_guest_token IS NOT NULL AND v_member.guest_token = p_guest_token)
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  UPDATE public.khatm_contributions SET reverted_at = now() WHERE id = v_contrib.id;

  UPDATE public.khatm_members
  SET contributed_count = GREATEST(0, contributed_count - v_contrib.amount)
  WHERE id = v_member.id;

  UPDATE public.khatms
  SET current_count = GREATEST(0, current_count - v_contrib.amount),
      status = CASE WHEN status = 'completed' AND GREATEST(0, current_count - v_contrib.amount) < target_count THEN 'active' ELSE status END,
      completed_at = CASE WHEN status = 'completed' AND GREATEST(0, current_count - v_contrib.amount) < target_count THEN NULL ELSE completed_at END,
      updated_at = now()
  WHERE id = v_contrib.khatm_id;

  RETURN public.noor_build_khatm_snapshot(v_contrib.khatm_id, p_guest_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_release_khatm_share(
  p_khatm_id uuid,
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_member public.khatm_members%ROWTYPE;
  v_released bigint;
BEGIN
  SELECT * INTO v_member
  FROM public.khatm_members
  WHERE khatm_id = p_khatm_id
    AND status = 'active'
    AND (
      (v_uid IS NOT NULL AND user_id = v_uid)
      OR (p_guest_token IS NOT NULL AND guest_token = p_guest_token)
    )
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_A_MEMBER';
  END IF;

  v_released := GREATEST(0, v_member.assigned_count - v_member.contributed_count);
  IF v_released > 0 THEN
    UPDATE public.khatm_members
    SET assigned_count = contributed_count
    WHERE id = v_member.id;

    INSERT INTO public.khatm_notes (khatm_id, member_id, author_name, body, note_type)
    VALUES (
      p_khatm_id,
      v_member.id,
      v_member.display_name,
      v_member.display_name || ' باقی‌مانده سهم خود را با احترام برای همراهی دیگر عزیزان به حلقه سپرد 🌿',
      'system'
    );
  END IF;

  RETURN public.noor_build_khatm_snapshot(p_khatm_id, p_guest_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_post_khatm_note(
  p_khatm_id uuid,
  p_body text,
  p_note_type text DEFAULT 'quick',
  p_guest_token text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_member public.khatm_members%ROWTYPE;
  v_clean text := trim(COALESCE(p_body, ''));
BEGIN
  IF char_length(v_clean) < 1 OR char_length(v_clean) > 240 THEN
    RAISE EXCEPTION 'INVALID_NOTE_LENGTH';
  END IF;

  SELECT * INTO v_member
  FROM public.khatm_members
  WHERE khatm_id = p_khatm_id
    AND status = 'active'
    AND (
      (v_uid IS NOT NULL AND user_id = v_uid)
      OR (p_guest_token IS NOT NULL AND guest_token = p_guest_token)
    )
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_A_MEMBER';
  END IF;

  IF p_note_type = 'owner' AND v_member.role = 'owner' THEN
    UPDATE public.khatms SET pinned_message = v_clean, updated_at = now() WHERE id = p_khatm_id;
  END IF;

  INSERT INTO public.khatm_notes (khatm_id, member_id, author_name, body, note_type)
  VALUES (
    p_khatm_id,
    v_member.id,
    v_member.display_name,
    v_clean,
    CASE WHEN p_note_type IN ('quick', 'memorial', 'owner') THEN p_note_type ELSE 'quick' END
  );

  RETURN public.noor_build_khatm_snapshot(p_khatm_id, p_guest_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_claim_guest_khatms(p_guest_token text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_guest public.khatm_members%ROWTYPE;
  v_existing public.khatm_members%ROWTYPE;
  v_claimed integer := 0;
BEGIN
  IF v_uid IS NULL OR p_guest_token IS NULL OR char_length(trim(p_guest_token)) < 8 THEN
    RETURN 0;
  END IF;

  FOR v_guest IN
    SELECT * FROM public.khatm_members
    WHERE guest_token = p_guest_token AND user_id IS NULL AND status = 'active'
  LOOP
    SELECT * INTO v_existing
    FROM public.khatm_members
    WHERE khatm_id = v_guest.khatm_id AND user_id = v_uid AND status = 'active'
    LIMIT 1;

    IF FOUND THEN
      UPDATE public.khatm_contributions SET member_id = v_existing.id WHERE member_id = v_guest.id;
      UPDATE public.khatm_notes SET member_id = v_existing.id WHERE member_id = v_guest.id;
      UPDATE public.khatm_members
      SET contributed_count = contributed_count + v_guest.contributed_count,
          assigned_count = assigned_count + v_guest.assigned_count
      WHERE id = v_existing.id;
      DELETE FROM public.khatm_members WHERE id = v_guest.id;
    ELSE
      UPDATE public.khatm_members
      SET user_id = v_uid, guest_token = NULL
      WHERE id = v_guest.id;
    END IF;
    v_claimed := v_claimed + 1;
  END LOOP;

  RETURN v_claimed;
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_rotate_khatm_invite(p_khatm_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text;
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.khatms WHERE id = p_khatm_id AND owner_id = v_uid
  ) THEN
    RAISE EXCEPTION 'OWNER_ONLY';
  END IF;

  LOOP
    v_code := public.noor_generate_invite_code();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.khatms WHERE invite_code = v_code);
  END LOOP;

  UPDATE public.khatms SET invite_code = v_code, updated_at = now() WHERE id = p_khatm_id;
  RETURN public.noor_build_khatm_snapshot(p_khatm_id, NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_update_khatm_status(
  p_khatm_id uuid,
  p_status text,
  p_ends_at timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.khatms WHERE id = p_khatm_id AND owner_id = v_uid
  ) THEN
    RAISE EXCEPTION 'OWNER_ONLY';
  END IF;

  UPDATE public.khatms
  SET status = p_status,
      ends_at = COALESCE(p_ends_at, ends_at),
      completed_at = CASE WHEN p_status = 'completed' AND completed_at IS NULL THEN now() ELSE completed_at END,
      updated_at = now()
  WHERE id = p_khatm_id;

  RETURN public.noor_build_khatm_snapshot(p_khatm_id, NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.noor_list_my_khatms(p_guest_token text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_res jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(public.noor_build_khatm_snapshot(sub.khatm_id, p_guest_token) ORDER BY sub.updated_at DESC), '[]'::jsonb)
  INTO v_res
  FROM (
    SELECT DISTINCT k.id AS khatm_id, k.updated_at
    FROM public.khatms k
    JOIN public.khatm_members m ON m.khatm_id = k.id AND m.status = 'active'
    WHERE (v_uid IS NOT NULL AND m.user_id = v_uid)
       OR (p_guest_token IS NOT NULL AND p_guest_token <> '' AND m.guest_token = p_guest_token)
  ) sub;

  RETURN v_res;
END;
$$;

GRANT EXECUTE ON FUNCTION public.noor_create_khatm(text, text, text, text, text, bigint, text, text, text, timestamptz, text, boolean, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.noor_get_khatm_by_invite(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.noor_join_khatm(text, text, text, boolean, bigint) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.noor_record_khatm_contribution(uuid, bigint, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.noor_undo_khatm_contribution(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.noor_release_khatm_share(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.noor_post_khatm_note(uuid, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.noor_claim_guest_khatms(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.noor_rotate_khatm_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.noor_update_khatm_status(uuid, text, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.noor_list_my_khatms(text) TO anon, authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.khatms;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
    BEGIN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.khatm_notes;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END $$;