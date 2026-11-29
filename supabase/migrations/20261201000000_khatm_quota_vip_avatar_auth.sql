-- ============================================================================
-- Noor Khatm Phase 5: Monthly Creation Quota (2/mo Free, Unlimited VIP),
-- Profile Spiritual Avatars & Monograms, and Auth-Required Circle Join
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_id text NOT NULL DEFAULT 'monogram_emerald',
  ADD COLUMN IF NOT EXISTS subscription_tier text NOT NULL DEFAULT 'free',
  ADD COLUMN IF NOT EXISTS subscription_expires_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_subscription_tier_chk'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_subscription_tier_chk
      CHECK (subscription_tier IN ('free', 'plus', 'pro'));
  END IF;
END $$;

ALTER TABLE public.khatm_members
  ADD COLUMN IF NOT EXISTS avatar_id text NOT NULL DEFAULT 'monogram_emerald';

CREATE OR REPLACE FUNCTION public.noor_is_user_vip(p_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_uid
      AND subscription_tier IN ('plus', 'pro')
      AND (subscription_expires_at IS NULL OR subscription_expires_at > now())
  );
$$;

CREATE OR REPLACE FUNCTION public.noor_get_khatm_quota()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_tier text := 'free';
  v_expires timestamptz := NULL;
  v_is_vip boolean := false;
  v_monthly_used integer := 0;
  v_active_owned integer := 0;
  v_monthly_limit integer := 2;
  v_active_limit integer := 2;
  v_max_members integer := 25;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object(
      'tier', 'free',
      'isVip', false,
      'monthlyUsed', 0,
      'monthlyLimit', 2,
      'activeOwnedCount', 0,
      'activeLimit', 2,
      'maxMembersPerKhatm', 25,
      'canCreate', false,
      'expiresAt', NULL
    );
  END IF;

  SELECT COALESCE(subscription_tier, 'free'), subscription_expires_at
  INTO v_tier, v_expires
  FROM public.profiles
  WHERE id = v_uid;

  v_is_vip := (v_tier IN ('plus', 'pro')) AND (v_expires IS NULL OR v_expires > now());
  IF NOT v_is_vip THEN
    v_tier := 'free';
  END IF;

  SELECT count(*) INTO v_monthly_used
  FROM public.khatms
  WHERE owner_id = v_uid
    AND created_at >= (now() - interval '30 days')
    AND status <> 'cancelled';

  SELECT count(*) INTO v_active_owned
  FROM public.khatms
  WHERE owner_id = v_uid
    AND status IN ('active', 'paused');

  IF v_is_vip THEN
    v_monthly_limit := 9999;
    v_active_limit := 9999;
    v_max_members := 200;
  END IF;

  RETURN jsonb_build_object(
    'tier', v_tier,
    'isVip', v_is_vip,
    'monthlyUsed', v_monthly_used,
    'monthlyLimit', v_monthly_limit,
    'activeOwnedCount', v_active_owned,
    'activeLimit', v_active_limit,
    'maxMembersPerKhatm', v_max_members,
    'canCreate', (v_is_vip OR (v_monthly_used < v_monthly_limit AND v_active_owned < v_active_limit)),
    'expiresAt', v_expires
  );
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
  v_owner_vip boolean := false;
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
  v_owner_vip := COALESCE(public.noor_is_user_vip(v_khatm.owner_id), false);

  SELECT COALESCE(SUM(assigned_count), 0) INTO v_assigned_total
  FROM public.khatm_members
  WHERE khatm_id = v_khatm.id AND status = 'active';

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', m.id,
      'displayName', m.display_name,
      'avatarId', COALESCE(m.avatar_id, 'monogram_emerald'),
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
    'maxMembers', CASE WHEN v_owner_vip THEN 200 ELSE 25 END,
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
  v_is_vip boolean := false;
  v_monthly_used integer := 0;
  v_active_owned integer := 0;
  v_avatar text := 'monogram_emerald';
  v_code text;
  v_khatm_id uuid;
  v_member_id uuid;
  v_name text := COALESCE(NULLIF(trim(p_owner_display_name), ''), 'بانی ختم');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  v_is_vip := COALESCE(public.noor_is_user_vip(v_uid), false);
  SELECT COALESCE(avatar_id, 'monogram_emerald') INTO v_avatar
  FROM public.profiles WHERE id = v_uid;

  IF NOT v_is_vip THEN
    SELECT count(*) INTO v_monthly_used
    FROM public.khatms
    WHERE owner_id = v_uid
      AND created_at >= (now() - interval '30 days')
      AND status <> 'cancelled';

    IF v_monthly_used >= 2 THEN
      RAISE EXCEPTION 'KHATM_QUOTA_EXCEEDED';
    END IF;

    SELECT count(*) INTO v_active_owned
    FROM public.khatms
    WHERE owner_id = v_uid
      AND status IN ('active', 'paused');

    IF v_active_owned >= 2 THEN
      RAISE EXCEPTION 'KHATM_ACTIVE_QUOTA_EXCEEDED';
    END IF;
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
    khatm_id, user_id, display_name, avatar_id, role, hide_count, assigned_count
  ) VALUES (
    v_khatm_id, v_uid, v_name, COALESCE(v_avatar, 'monogram_emerald'), 'owner',
    COALESCE(p_owner_hide_count, false), GREATEST(0, COALESCE(p_owner_assigned_count, 0))
  ) RETURNING id INTO v_member_id;

  INSERT INTO public.khatm_notes (khatm_id, member_id, author_name, body, note_type)
  VALUES (v_khatm_id, v_member_id, v_name, 'حلقه ختم با نیت خیر آغاز شد 🌱', 'system');

  RETURN public.noor_build_khatm_snapshot(v_khatm_id, NULL);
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
  v_avatar text := 'monogram_emerald';
  v_member_count int;
  v_max_members int := 25;
  v_assigned_total bigint;
  v_safe_assign bigint := GREATEST(0, COALESCE(p_assigned_count, 0));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED_TO_JOIN';
  END IF;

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

  SELECT COALESCE(avatar_id, 'monogram_emerald') INTO v_avatar
  FROM public.profiles WHERE id = v_uid;

  IF COALESCE(public.noor_is_user_vip(v_khatm.owner_id), false) THEN
    v_max_members := 200;
  END IF;

  SELECT * INTO v_member
  FROM public.khatm_members
  WHERE khatm_id = v_khatm.id
    AND status = 'active'
    AND user_id = v_uid
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT count(*), COALESCE(SUM(assigned_count), 0)
    INTO v_member_count, v_assigned_total
    FROM public.khatm_members
    WHERE khatm_id = v_khatm.id AND status = 'active';

    IF v_member_count >= v_max_members THEN
      RAISE EXCEPTION 'KHATM_FULL';
    END IF;

    IF v_khatm.participation_mode = 'assigned' AND v_safe_assign > 0 THEN
      v_safe_assign := LEAST(v_safe_assign, GREATEST(0, v_khatm.target_count - v_assigned_total));
    ELSE
      v_safe_assign := 0;
    END IF;

    INSERT INTO public.khatm_members (
      khatm_id, user_id, guest_token, display_name, avatar_id, role, hide_count, assigned_count
    ) VALUES (
      v_khatm.id,
      v_uid,
      NULL,
      v_name,
      COALESCE(v_avatar, 'monogram_emerald'),
      'member',
      COALESCE(p_hide_count, false),
      v_safe_assign
    ) RETURNING * INTO v_member;

    INSERT INTO public.khatm_notes (khatm_id, member_id, author_name, body, note_type)
    VALUES (v_khatm.id, v_member.id, v_name, v_name || ' به حلقه ختم پیوست 🤲', 'system');
  ELSE
    UPDATE public.khatm_members
    SET display_name = v_name,
        avatar_id = COALESCE(v_avatar, avatar_id),
        hide_count = COALESCE(p_hide_count, hide_count)
    WHERE id = v_member.id;
  END IF;

  RETURN public.noor_build_khatm_snapshot(v_khatm.id, p_guest_token);
END;
$$;

GRANT EXECUTE ON FUNCTION public.noor_get_khatm_quota() TO anon, authenticated;