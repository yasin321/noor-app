-- ============================================================================
-- Live Avatar Sync across all Khatm Circles (JOIN profiles + sync RPC)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.noor_sync_my_khatm_avatar(
  p_avatar_id text,
  p_display_name text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_avatar text := COALESCE(NULLIF(trim(p_avatar_id), ''), 'monogram_emerald');
  v_name text := NULLIF(trim(COALESCE(p_display_name, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.profiles
  SET avatar_id = v_avatar
  WHERE id = v_uid;

  UPDATE public.khatm_members
  SET avatar_id = v_avatar,
      display_name = COALESCE(v_name, display_name)
  WHERE user_id = v_uid
    AND status = 'active';
END;
$$;

GRANT EXECUTE ON FUNCTION public.noor_sync_my_khatm_avatar(text, text) TO authenticated;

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
      'avatarId', COALESCE(NULLIF(p.avatar_id, ''), NULLIF(m.avatar_id, ''), 'monogram_emerald'),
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
  LEFT JOIN public.profiles p ON p.id = m.user_id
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