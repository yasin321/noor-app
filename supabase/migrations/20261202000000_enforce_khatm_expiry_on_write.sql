-- ============================================================================
-- Enforce Khatm deadline expiry atomically inside write RPCs (join & contribute)
-- ============================================================================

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

  IF v_khatm.status = 'active' AND v_khatm.ends_at IS NOT NULL AND v_khatm.ends_at < now() THEN
    UPDATE public.khatms SET status = 'expired', updated_at = now() WHERE id = v_khatm.id;
    v_khatm.status := 'expired';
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

  IF v_khatm.status = 'active' AND v_khatm.ends_at IS NOT NULL AND v_khatm.ends_at < now() THEN
    UPDATE public.khatms SET status = 'expired', updated_at = now() WHERE id = v_khatm.id;
    v_khatm.status := 'expired';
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