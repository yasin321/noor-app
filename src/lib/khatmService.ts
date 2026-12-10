import { supabase, isSupabaseConfigured, type Profile } from '@/lib/supabase';
import { getSavedAvatarId, sanitizeAvatarId } from '@/lib/khatmAvatars';
import { loadKhatmSettings } from '@/lib/khatmSettings';

export type KhatmType = 'salawat' | 'dhikr' | 'surah' | 'dua';
export type KhatmStatus = 'active' | 'paused' | 'completed' | 'expired' | 'cancelled';
export type KhatmParticipationMode = 'free' | 'assigned';
export type KhatmPrivacyMode = 'public' | 'private' | 'selectable';
export type KhatmNoteType = 'quick' | 'system' | 'milestone' | 'memorial' | 'owner';

export const KHATM_FREE_MONTHLY_LIMIT = 2;
export const KHATM_FREE_ACTIVE_LIMIT = 2;
export const KHATM_FREE_MAX_MEMBERS = 25;
export const KHATM_VIP_MAX_MEMBERS = 200;
export const REQUIRE_AUTH_FOR_KHATM_JOIN = true;

export interface KhatmQuotaStatus {
  tier: 'free' | 'plus' | 'pro';
  isVip: boolean;
  monthlyUsed: number;
  monthlyLimit: number;
  activeOwnedCount: number;
  activeLimit: number;
  maxMembersPerKhatm: number;
  canCreate: boolean;
  expiresAt: string | null;
}

export function isProfileVip(profile?: Pick<Profile, 'subscription_tier' | 'subscription_expires_at'> | null): boolean {
  if (!profile) return false;
  const tier = profile.subscription_tier;
  if (tier !== 'plus' && tier !== 'pro') return false;
  if (!profile.subscription_expires_at) return true;
  const exp = new Date(profile.subscription_expires_at).getTime();
  return Number.isFinite(exp) && exp > Date.now();
}

export interface KhatmMemberView {
  id: string;
  displayName: string;
  avatarId?: string;
  role: 'owner' | 'member';
  isMe: boolean;
  hideCount: boolean;
  contributedCount: number | null;
  assignedCount: number;
  joinedAt: string;
}

export interface KhatmNote {
  id: string;
  authorName: string;
  body: string;
  noteType: KhatmNoteType;
  createdAt: string;
}

export interface KhatmCircleSnapshot {
  id: string;
  inviteCode: string;
  title: string;
  intention: string;
  khatmType: KhatmType;
  referenceId: string | null;
  referenceLabel: string;
  targetCount: number;
  currentCount: number;
  assignedTotal: number;
  unitLabel: string;
  participationMode: KhatmParticipationMode;
  privacyMode: KhatmPrivacyMode;
  status: KhatmStatus;
  endsAt: string | null;
  completedAt: string | null;
  pinnedMessage: string;
  createdAt: string;
  isOwner: boolean;
  myMemberId: string | null;
  myDisplayName: string | null;
  myContributedCount: number;
  myAssignedCount: number;
  myHideCount: boolean;
  memberCount: number;
  maxMembers?: number;
  members: KhatmMemberView[];
  notes: KhatmNote[];
  syncMode?: 'cloud' | 'local';
}

export interface CreateKhatmInput {
  title: string;
  intention?: string;
  khatmType: KhatmType;
  referenceId?: string | null;
  referenceLabel?: string;
  targetCount: number;
  unitLabel?: string;
  participationMode?: KhatmParticipationMode;
  privacyMode?: KhatmPrivacyMode;
  endsAt?: string | null;
  ownerDisplayName?: string;
  ownerAvatarId?: string;
  ownerHideCount?: boolean;
  ownerAssignedCount?: number;
  ownerIsVip?: boolean;
}

export interface RecordContributionResult {
  contributionId: string;
  duplicate: boolean;
  milestoneReached: 25 | 50 | 75 | 100 | null;
  khatm: KhatmCircleSnapshot;
}

export const QUICK_ENCOURAGEMENT_MESSAGES = [
  'خدا قبول کنه از همه عزیزان 🌱',
  'سهم من هم ثبت شد 🤲',
  'التماس دعا از همه همراهان ✨',
  'ان‌شاءالله به زودی به حاجت دل برسیم 🌙',
] as const;

const GUEST_TOKEN_KEY = 'noor_khatm_guest_token_v1';
const LOCAL_DB_KEY = 'noor_khatm_local_circles_v1';
const UNDO_WINDOW_MS = 35_000;

interface LocalContributionEntry {
  id: string;
  memberId: string;
  amount: number;
  idempotencyKey: string;
  createdAt: string;
  revertedAt: string | null;
}

interface LocalMemberRecord {
  id: string;
  userId: string | null;
  guestToken: string | null;
  displayName: string;
  avatarId?: string;
  role: 'owner' | 'member';
  hideCount: boolean;
  contributedCount: number;
  assignedCount: number;
  status: 'active' | 'left' | 'removed';
  joinedAt: string;
}

interface LocalCircleRecord {
  id: string;
  inviteCode: string;
  ownerUserId: string | null;
  title: string;
  intention: string;
  khatmType: KhatmType;
  referenceId: string | null;
  referenceLabel: string;
  targetCount: number;
  currentCount: number;
  unitLabel: string;
  participationMode: KhatmParticipationMode;
  privacyMode: KhatmPrivacyMode;
  status: KhatmStatus;
  endsAt: string | null;
  completedAt: string | null;
  pinnedMessage: string;
  createdAt: string;
  updatedAt: string;
  members: LocalMemberRecord[];
  contributions: LocalContributionEntry[];
  notes: KhatmNote[];
}

function randomHex(len = 16): string {
  const bytes = new Uint8Array(Math.ceil(len / 2));
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, len);
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `k_${Date.now().toString(36)}_${randomHex(10)}`;
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function getOrCreateGuestToken(): string {
  try {
    const existing = localStorage.getItem(GUEST_TOKEN_KEY);
    if (existing && existing.length >= 16) return existing;
    const created = `gst_${randomHex(24)}`;
    localStorage.setItem(GUEST_TOKEN_KEY, created);
    return created;
  } catch {
    return `gst_${randomHex(24)}`;
  }
}

export function makeIdempotencyKey(prefix = 'cnt'): string {
  return `${prefix}_${Date.now().toString(36)}_${randomHex(8)}`;
}

export function getDefaultUnitLabel(type: KhatmType): string {
  switch (type) {
    case 'salawat':
      return 'صلوات';
    case 'dhikr':
      return 'ذکر';
    case 'surah':
      return 'مرتبه';
    case 'dua':
      return 'بار';
  }
}

export function getKhatmProgressPercent(currentCount: number, targetCount: number): number {
  if (targetCount <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((currentCount / targetCount) * 100)));
}

function readLocalDb(): LocalCircleRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalCircleRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalDb(records: LocalCircleRecord[]): void {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(records));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
    }
  } catch {}
}

function isExpiredActiveRecord(rec: LocalCircleRecord): boolean {
  return rec.status === 'active' && Boolean(rec.endsAt) && new Date(rec.endsAt as string).getTime() < Date.now();
}

function buildLocalSnapshot(
  rec: LocalCircleRecord,
  callerUserId: string | null,
  guestToken: string
): KhatmCircleSnapshot {
  if (rec.status === 'active' && rec.endsAt && new Date(rec.endsAt).getTime() < Date.now()) {
    rec.status = 'expired';
  }
  const activeMembers = rec.members.filter((m) => m.status === 'active');
  const me =
    activeMembers.find((m) => (callerUserId && m.userId === callerUserId) || m.guestToken === guestToken) ||
    null;
  const isOwner = Boolean((callerUserId && rec.ownerUserId === callerUserId) || me?.role === 'owner');
  const assignedTotal = activeMembers.reduce((sum, m) => sum + (m.assignedCount || 0), 0);

  const memberViews: KhatmMemberView[] = activeMembers.map((m) => {
    const isMe = Boolean(me && m.id === me.id);
    let visibleCount: number | null = m.contributedCount;
    if (!isOwner && !isMe) {
      if (rec.privacyMode === 'private') visibleCount = null;
      else if (rec.privacyMode === 'selectable' && m.hideCount) visibleCount = null;
    }
    return {
      id: m.id,
      displayName: m.displayName,
      avatarId: isMe ? getSavedAvatarId() : sanitizeAvatarId(m.avatarId),
      role: m.role,
      isMe,
      hideCount: m.hideCount,
      contributedCount: visibleCount,
      assignedCount: m.assignedCount,
      joinedAt: m.joinedAt,
    };
  });

  return {
    id: rec.id,
    inviteCode: rec.inviteCode,
    title: rec.title,
    intention: rec.intention,
    khatmType: rec.khatmType,
    referenceId: rec.referenceId,
    referenceLabel: rec.referenceLabel,
    targetCount: rec.targetCount,
    currentCount: rec.currentCount,
    assignedTotal,
    unitLabel: rec.unitLabel,
    participationMode: rec.participationMode,
    privacyMode: rec.privacyMode,
    status: rec.status,
    endsAt: rec.endsAt,
    completedAt: rec.completedAt,
    pinnedMessage: rec.pinnedMessage,
    createdAt: rec.createdAt,
    isOwner,
    myMemberId: me?.id ?? null,
    myDisplayName: me?.displayName ?? null,
    myContributedCount: me?.contributedCount ?? 0,
    myAssignedCount: me?.assignedCount ?? 0,
    myHideCount: me?.hideCount ?? false,
    memberCount: memberViews.length,
    members: memberViews,
    notes: rec.notes.slice(0, 40),
    syncMode: 'local',
  };
}

async function canUseCloudRpc(userId?: string | null): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  if (import.meta.env?.MODE === 'test' || String(import.meta.env?.VITE_SUPABASE_URL ?? '').includes('test.supabase.co')) return false;
  if (userId && userId.startsWith('local_')) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  return true;
}

function normalizeCloudSnapshot(raw: unknown): KhatmCircleSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as KhatmCircleSnapshot;
  if (!obj.id || !obj.inviteCode) return null;
  return {
    ...obj,
    members: Array.isArray(obj.members) ? obj.members : [],
    notes: Array.isArray(obj.notes) ? obj.notes : [],
    syncMode: 'cloud',
  };
}

export async function getMyKhatmQuota(
  userId?: string | null,
  profile?: Pick<Profile, 'subscription_tier' | 'subscription_expires_at'> | null
): Promise<KhatmQuotaStatus> {
  if (userId && (await canUseCloudRpc(userId))) {
    try {
      const { data, error } = await supabase.rpc('noor_get_khatm_quota');
      if (!error && data && typeof data === 'object') {
        return data as KhatmQuotaStatus;
      }
    } catch {}
  }

  const vip = isProfileVip(profile);
  const tier: 'free' | 'plus' | 'pro' = vip ? (profile?.subscription_tier === 'pro' ? 'pro' : 'plus') : 'free';
  const thirtyDaysAgo = Date.now() - 30 * 86_400_000;
  const db = readLocalDb();
  const owned = userId ? db.filter((c) => c.ownerUserId === userId) : [];
  const monthlyUsed = owned.filter(
    (c) => c.status !== 'cancelled' && new Date(c.createdAt).getTime() >= thirtyDaysAgo
  ).length;
  const activeOwnedCount = owned.filter((c) => c.status === 'active' || c.status === 'paused').length;
  const monthlyLimit = vip ? 9999 : KHATM_FREE_MONTHLY_LIMIT;
  const activeLimit = vip ? 9999 : KHATM_FREE_ACTIVE_LIMIT;

  return {
    tier,
    isVip: vip,
    monthlyUsed,
    monthlyLimit,
    activeOwnedCount,
    activeLimit,
    maxMembersPerKhatm: vip ? KHATM_VIP_MAX_MEMBERS : KHATM_FREE_MAX_MEMBERS,
    canCreate: Boolean(userId) && (vip || (monthlyUsed < monthlyLimit && activeOwnedCount < activeLimit)),
    expiresAt: profile?.subscription_expires_at ?? null,
  };
}

export async function syncMyAvatarAcrossKhatms(
  avatarId: string,
  userId?: string | null,
  displayName?: string
): Promise<void> {
  const cleanAvatar = sanitizeAvatarId(avatarId);
  const cleanName = displayName?.trim() || undefined;
  const guestToken = getOrCreateGuestToken();

  // 1. Update local cached circles immediately so UI & offline lists reflect it instantly
  const db = readLocalDb();
  let changed = false;
  for (const rec of db) {
    for (const m of rec.members) {
      if (m.status !== 'active') continue;
      if ((userId && m.userId === userId) || m.guestToken === guestToken) {
        if (m.avatarId !== cleanAvatar) {
          m.avatarId = cleanAvatar;
          changed = true;
        }
        if (cleanName && m.displayName !== cleanName) {
          m.displayName = cleanName;
          changed = true;
        }
      }
    }
  }
  if (changed) {
    writeLocalDb(db);
  } else if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
  }

  // 2. Sync to Supabase profiles + active khatm_members via RPC
  if (userId && (await canUseCloudRpc(userId))) {
    try {
      const { error } = await supabase.rpc('noor_sync_my_khatm_avatar', {
        p_avatar_id: cleanAvatar,
        p_display_name: cleanName ?? null,
      });
      if (error) {
        await supabase.from('profiles').update({ avatar_id: cleanAvatar }).eq('id', userId);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
      }
    } catch {}
  }
}

export async function listMyKhatms(userId?: string | null): Promise<KhatmCircleSnapshot[]> {
  const guestToken = getOrCreateGuestToken();
  const localRecords = readLocalDb();
  const localSnapshots = localRecords
    .filter((rec) =>
      rec.members.some(
        (m) => m.status === 'active' && ((userId && m.userId === userId) || m.guestToken === guestToken)
      )
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((rec) => buildLocalSnapshot(rec, userId ?? null, guestToken));

  if (await canUseCloudRpc(userId)) {
    try {
      const { data, error } = await supabase.rpc('noor_list_my_khatms', {
        p_guest_token: guestToken,
      });
      if (!error && Array.isArray(data)) {
        const cloudList = data
          .map((item) => normalizeCloudSnapshot(item))
          .filter((x): x is KhatmCircleSnapshot => x !== null);
        const cloudIds = new Set(cloudList.map((c) => c.id));
        return [...cloudList, ...localSnapshots.filter((l) => !cloudIds.has(l.id))];
      }
    } catch {}
  }

  return localSnapshots;
}

export async function createKhatmCircle(
  input: CreateKhatmInput,
  userId?: string | null
): Promise<KhatmCircleSnapshot> {
  const title = input.title.trim();
  if (title.length < 2) throw new Error('عنوان ختم باید حداقل ۲ حرف باشد.');
  const targetCount = Math.floor(Number(input.targetCount));
  if (!Number.isFinite(targetCount) || targetCount <= 0) {
    throw new Error('عدد هدف ختم باید بزرگ‌تر از صفر باشد.');
  }

  const settings = loadKhatmSettings();
  const ownerDisplayName =
    input.ownerDisplayName?.trim() || settings.defaultDisplayName || 'بانی ختم';
  const ownerHideCount = input.ownerHideCount ?? settings.hideMyCountByDefault;
  const unitLabel = input.unitLabel?.trim() || getDefaultUnitLabel(input.khatmType);
  const participationMode = input.participationMode ?? 'free';
  const privacyMode = input.privacyMode ?? 'selectable';
  const ownerAssignedCount =
    participationMode === 'assigned'
      ? Math.max(0, Math.min(targetCount, Math.floor(input.ownerAssignedCount ?? 0)))
      : 0;

  if (userId && (await canUseCloudRpc(userId))) {
    try {
      const { data, error } = await supabase.rpc('noor_create_khatm', {
        p_title: title,
        p_intention: (input.intention || '').trim(),
        p_khatm_type: input.khatmType,
        p_reference_id: input.referenceId ?? null,
        p_reference_label: (input.referenceLabel || '').trim(),
        p_target_count: targetCount,
        p_unit_label: unitLabel,
        p_participation_mode: participationMode,
        p_privacy_mode: privacyMode,
        p_ends_at: input.endsAt ?? null,
        p_owner_display_name: ownerDisplayName,
        p_owner_hide_count: ownerHideCount,
        p_owner_assigned_count: ownerAssignedCount,
      });
      if (error) {
        const msg = String(error.message || '');
        if (msg.includes('KHATM_QUOTA_EXCEEDED') || msg.includes('KHATM_ACTIVE_QUOTA_EXCEEDED')) {
          throw new Error('KHATM_QUOTA_EXCEEDED');
        }
        if (msg.includes('AUTH_REQUIRED')) {
          throw new Error('AUTH_REQUIRED');
        }
      } else {
        const snap = normalizeCloudSnapshot(data);
        if (snap) {
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
          return snap;
        }
      }
    } catch (err) {
      if (err instanceof Error && (err.message === 'KHATM_QUOTA_EXCEEDED' || err.message === 'AUTH_REQUIRED')) {
        throw err;
      }
    }
  }

  const guestToken = getOrCreateGuestToken();
  const nowIso = new Date().toISOString();
  const db = readLocalDb();

  if (userId && !input.ownerIsVip) {
    const thirtyDaysAgo = Date.now() - 30 * 86_400_000;
    const owned = db.filter((c) => c.ownerUserId === userId);
    const monthlyUsed = owned.filter(
      (c) => c.status !== 'cancelled' && new Date(c.createdAt).getTime() >= thirtyDaysAgo
    ).length;
    const activeOwned = owned.filter((c) => c.status === 'active' || c.status === 'paused').length;
    if (monthlyUsed >= KHATM_FREE_MONTHLY_LIMIT || activeOwned >= KHATM_FREE_ACTIVE_LIMIT) {
      throw new Error('KHATM_QUOTA_EXCEEDED');
    }
  }
  let code = generateInviteCode();
  while (db.some((c) => c.inviteCode === code)) code = generateInviteCode();

  const ownerMemberId = generateId();
  const rec: LocalCircleRecord = {
    id: generateId(),
    inviteCode: code,
    ownerUserId: userId ?? null,
    title,
    intention: (input.intention || '').trim(),
    khatmType: input.khatmType,
    referenceId: input.referenceId ?? null,
    referenceLabel: (input.referenceLabel || '').trim(),
    targetCount,
    currentCount: 0,
    unitLabel,
    participationMode,
    privacyMode,
    status: 'active',
    endsAt: input.endsAt ?? null,
    completedAt: null,
    pinnedMessage: '',
    createdAt: nowIso,
    updatedAt: nowIso,
    members: [
      {
        id: ownerMemberId,
        userId: userId ?? null,
        guestToken: userId ? null : guestToken,
        displayName: ownerDisplayName,
        avatarId: sanitizeAvatarId(input.ownerAvatarId || getSavedAvatarId()),
        role: 'owner',
        hideCount: ownerHideCount,
        contributedCount: 0,
        assignedCount: ownerAssignedCount,
        status: 'active',
        joinedAt: nowIso,
      },
    ],
    contributions: [],
    notes: [
      {
        id: generateId(),
        authorName: ownerDisplayName,
        body: 'حلقه ختم با نیت خیر آغاز شد 🌱',
        noteType: 'system',
        createdAt: nowIso,
      },
    ],
  };

  db.unshift(rec);
  writeLocalDb(db);
  return buildLocalSnapshot(rec, userId ?? null, guestToken);
}

export async function getKhatmByInviteCode(
  inviteCode: string,
  userId?: string | null
): Promise<KhatmCircleSnapshot | null> {
  const cleanCode = inviteCode.trim().toUpperCase();
  if (!cleanCode) return null;
  const guestToken = getOrCreateGuestToken();

  if (await canUseCloudRpc(userId)) {
    try {
      const { data, error } = await supabase.rpc('noor_get_khatm_by_invite', {
        p_invite_code: cleanCode,
        p_guest_token: guestToken,
      });
      if (!error && data) {
        const snap = normalizeCloudSnapshot(data);
        if (snap) return snap;
      }
    } catch {}
  }

  const db = readLocalDb();
  const found = db.find((c) => c.inviteCode.toUpperCase() === cleanCode);
  return found ? buildLocalSnapshot(found, userId ?? null, guestToken) : null;
}

export async function joinKhatmByInviteCode(
  inviteCode: string,
  options: {
    displayName: string;
    avatarId?: string;
    hideCount?: boolean;
    assignedCount?: number;
    userId?: string | null;
  }
): Promise<KhatmCircleSnapshot> {
  const cleanCode = inviteCode.trim().toUpperCase();
  const displayName = options.displayName.trim() || 'همراه ختم';
  const guestToken = getOrCreateGuestToken();
  const settings = loadKhatmSettings();
  const hideCount = options.hideCount ?? settings.hideMyCountByDefault;
  const assignedCount = Math.max(0, Math.floor(options.assignedCount ?? 0));

  if (await canUseCloudRpc(options.userId)) {
    try {
      const { data, error } = await supabase.rpc('noor_join_khatm', {
        p_invite_code: cleanCode,
        p_display_name: displayName,
        p_guest_token: guestToken,
        p_hide_count: hideCount,
        p_assigned_count: assignedCount,
      });
      if (error) {
        const msg = String(error.message || '');
        if (msg.includes('AUTH_REQUIRED_TO_JOIN')) throw new Error('AUTH_REQUIRED_TO_JOIN');
        if (msg.includes('KHATM_FULL')) throw new Error('ظرفیت این حلقه تکمیل شده است.');
      } else {
        const snap = normalizeCloudSnapshot(data);
        if (snap) {
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
          return snap;
        }
      }
    } catch (err) {
      if (err instanceof Error && (err.message === 'AUTH_REQUIRED_TO_JOIN' || err.message.includes('ظرفیت'))) {
        throw err;
      }
    }
  }

  const db = readLocalDb();
  const rec = db.find((c) => c.inviteCode.toUpperCase() === cleanCode);
  if (!rec) throw new Error('لینک دعوت معتبر نیست یا منقضی شده است.');
  if (isExpiredActiveRecord(rec)) {
    rec.status = 'expired';
    writeLocalDb(db);
  }
  if (rec.status === 'cancelled' || rec.status === 'expired') {
    throw new Error('این حلقه ختم دیگر فعال نیست.');
  }

  const existing = rec.members.find(
    (m) =>
      m.status === 'active' &&
      ((options.userId && m.userId === options.userId) || m.guestToken === guestToken)
  );
  const nowIso = new Date().toISOString();

  const memberAvatar = sanitizeAvatarId(options.avatarId || getSavedAvatarId());
  if (existing) {
    existing.displayName = displayName;
    existing.avatarId = memberAvatar;
    existing.hideCount = hideCount;
  } else {
    const activeAssigned = rec.members
      .filter((m) => m.status === 'active')
      .reduce((s, m) => s + m.assignedCount, 0);
    const safeAssign =
      rec.participationMode === 'assigned'
        ? Math.min(assignedCount, Math.max(0, rec.targetCount - activeAssigned))
        : 0;

    rec.members.push({
      id: generateId(),
      userId: options.userId ?? null,
      guestToken: options.userId ? null : guestToken,
      displayName,
      avatarId: memberAvatar,
      role: 'member',
      hideCount,
      contributedCount: 0,
      assignedCount: safeAssign,
      status: 'active',
      joinedAt: nowIso,
    });
    rec.notes.unshift({
      id: generateId(),
      authorName: displayName,
      body: `${displayName} به حلقه ختم پیوست 🤲`,
      noteType: 'system',
      createdAt: nowIso,
    });
  }

  rec.updatedAt = nowIso;
  writeLocalDb(db);
  return buildLocalSnapshot(rec, options.userId ?? null, guestToken);
}

export async function recordKhatmContribution(
  khatmId: string,
  amount: number,
  options?: {
    idempotencyKey?: string;
    userId?: string | null;
    syncMode?: 'cloud' | 'local';
  }
): Promise<RecordContributionResult> {
  const safeAmount = Math.floor(Number(amount));
  if (!Number.isFinite(safeAmount) || safeAmount <= 0 || safeAmount > 1_000_000) {
    throw new Error('مقدار مشارکت معتبر نیست.');
  }
  const idempotencyKey = options?.idempotencyKey || makeIdempotencyKey('cnt');
  const guestToken = getOrCreateGuestToken();

  if (options?.syncMode !== 'local' && (await canUseCloudRpc(options?.userId))) {
    try {
      const { data, error } = await supabase.rpc('noor_record_khatm_contribution', {
        p_khatm_id: khatmId,
        p_amount: safeAmount,
        p_idempotency_key: idempotencyKey,
        p_guest_token: guestToken,
      });
      if (!error && data && typeof data === 'object') {
        const res = data as {
          contributionId: string;
          duplicate: boolean;
          milestoneReached: 25 | 50 | 75 | 100 | null;
          khatm: unknown;
        };
        const snap = normalizeCloudSnapshot(res.khatm);
        if (snap) {
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
          return {
            contributionId: res.contributionId,
            duplicate: Boolean(res.duplicate),
            milestoneReached: res.milestoneReached ?? null,
            khatm: snap,
          };
        }
      }
    } catch {}
  }

  const db = readLocalDb();
  const rec = db.find((c) => c.id === khatmId);
  if (!rec) throw new Error('حلقه ختم پیدا نشد.');
  if (isExpiredActiveRecord(rec)) {
    rec.status = 'expired';
    writeLocalDb(db);
  }
  if (rec.status !== 'active') throw new Error('این حلقه ختم در حال اجرا نیست.');

  const member = rec.members.find(
    (m) =>
      m.status === 'active' &&
      ((options?.userId && m.userId === options.userId) || m.guestToken === guestToken)
  );
  if (!member) throw new Error('ابتدا به حلقه بپیوندید.');

  const duplicate = rec.contributions.find((c) => c.idempotencyKey === idempotencyKey);
  if (duplicate) {
    return {
      contributionId: duplicate.id,
      duplicate: true,
      milestoneReached: null,
      khatm: buildLocalSnapshot(rec, options?.userId ?? null, guestToken),
    };
  }

  const prevPct = (rec.currentCount / Math.max(1, rec.targetCount)) * 100;
  const nextCount = rec.currentCount + safeAmount;
  const nextPct = (nextCount / Math.max(1, rec.targetCount)) * 100;
  const nowIso = new Date().toISOString();
  const contribId = generateId();

  rec.contributions.unshift({
    id: contribId,
    memberId: member.id,
    amount: safeAmount,
    idempotencyKey,
    createdAt: nowIso,
    revertedAt: null,
  });

  member.contributedCount += safeAmount;
  rec.currentCount = nextCount;
  rec.updatedAt = nowIso;

  let milestoneReached: 25 | 50 | 75 | 100 | null = null;
  if (nextCount >= rec.targetCount) {
    rec.status = 'completed';
    if (!rec.completedAt) rec.completedAt = nowIso;
  }

  if (prevPct < 100 && nextPct >= 100) {
    milestoneReached = 100;
    rec.notes.unshift({
      id: generateId(),
      authorName: 'وقت سحر',
      body: 'الحمدلله! حلقه ختم به ۱۰۰٪ رسید و با همراهی خانواده تکمیل شد ✨',
      noteType: 'milestone',
      createdAt: nowIso,
    });
  } else if (prevPct < 75 && nextPct >= 75) {
    milestoneReached = 75;
    rec.notes.unshift({
      id: generateId(),
      authorName: 'وقت سحر',
      body: 'با همراهی عزیزان، ۷۵٪ مسیر ختم طی شد 🌟',
      noteType: 'milestone',
      createdAt: nowIso,
    });
  } else if (prevPct < 50 && nextPct >= 50) {
    milestoneReached = 50;
    rec.notes.unshift({
      id: generateId(),
      authorName: 'وقت سحر',
      body: 'چه زیبا! نیمی از مسیر ختم (۵۰٪) طی شد 🌱',
      noteType: 'milestone',
      createdAt: nowIso,
    });
  } else if (prevPct < 25 && nextPct >= 25) {
    milestoneReached = 25;
    rec.notes.unshift({
      id: generateId(),
      authorName: 'وقت سحر',
      body: 'یک‌چهارم مسیر ختم (۲۵٪) با خیر و برکت انجام شد 🤲',
      noteType: 'milestone',
      createdAt: nowIso,
    });
  }

  writeLocalDb(db);
  return {
    contributionId: contribId,
    duplicate: false,
    milestoneReached,
    khatm: buildLocalSnapshot(rec, options?.userId ?? null, guestToken),
  };
}

export async function undoKhatmContribution(
  khatmId: string,
  contributionId: string,
  options?: { userId?: string | null; syncMode?: 'cloud' | 'local' }
): Promise<KhatmCircleSnapshot> {
  const guestToken = getOrCreateGuestToken();

  if (options?.syncMode !== 'local' && (await canUseCloudRpc(options?.userId))) {
    try {
      const { data, error } = await supabase.rpc('noor_undo_khatm_contribution', {
        p_contribution_id: contributionId,
        p_guest_token: guestToken,
      });
      if (!error) {
        const snap = normalizeCloudSnapshot(data);
        if (snap) {
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
          return snap;
        }
      }
    } catch {}
  }

  const db = readLocalDb();
  const rec = db.find((c) => c.id === khatmId);
  if (!rec) throw new Error('حلقه ختم پیدا نشد.');
  const entry = rec.contributions.find((c) => c.id === contributionId && !c.revertedAt);
  if (!entry) throw new Error('این ثبت قبلاً بازگردانی شده است.');
  if (Date.now() - new Date(entry.createdAt).getTime() > UNDO_WINDOW_MS) {
    throw new Error('مهلت بازگشت فوری گذشته است.');
  }

  const member = rec.members.find((m) => m.id === entry.memberId);
  if (!member) throw new Error('عضو پیدا نشد.');

  entry.revertedAt = new Date().toISOString();
  member.contributedCount = Math.max(0, member.contributedCount - entry.amount);
  rec.currentCount = Math.max(0, rec.currentCount - entry.amount);
  if (rec.status === 'completed' && rec.currentCount < rec.targetCount) {
    rec.status = 'active';
    rec.completedAt = null;
  }
  rec.updatedAt = new Date().toISOString();
  writeLocalDb(db);
  return buildLocalSnapshot(rec, options?.userId ?? null, guestToken);
}

export async function releaseRemainingShare(
  khatmId: string,
  options?: { userId?: string | null; syncMode?: 'cloud' | 'local' }
): Promise<KhatmCircleSnapshot> {
  const guestToken = getOrCreateGuestToken();

  if (options?.syncMode !== 'local' && (await canUseCloudRpc(options?.userId))) {
    try {
      const { data, error } = await supabase.rpc('noor_release_khatm_share', {
        p_khatm_id: khatmId,
        p_guest_token: guestToken,
      });
      if (!error) {
        const snap = normalizeCloudSnapshot(data);
        if (snap) {
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
          return snap;
        }
      }
    } catch {}
  }

  const db = readLocalDb();
  const rec = db.find((c) => c.id === khatmId);
  if (!rec) throw new Error('حلقه ختم پیدا نشد.');
  const member = rec.members.find(
    (m) =>
      m.status === 'active' &&
      ((options?.userId && m.userId === options.userId) || m.guestToken === guestToken)
  );
  if (!member) throw new Error('عضو حلقه نیستید.');

  const released = Math.max(0, member.assignedCount - member.contributedCount);
  if (released > 0) {
    member.assignedCount = member.contributedCount;
    const nowIso = new Date().toISOString();
    rec.notes.unshift({
      id: generateId(),
      authorName: member.displayName,
      body: `${member.displayName} باقی‌مانده سهم خود را با احترام برای همراهی دیگر عزیزان به حلقه سپرد 🌿`,
      noteType: 'system',
      createdAt: nowIso,
    });
    rec.updatedAt = nowIso;
    writeLocalDb(db);
  }
  return buildLocalSnapshot(rec, options?.userId ?? null, guestToken);
}

export async function postKhatmNote(
  khatmId: string,
  body: string,
  noteType: 'quick' | 'memorial' | 'owner' = 'quick',
  options?: { userId?: string | null; syncMode?: 'cloud' | 'local' }
): Promise<KhatmCircleSnapshot> {
  const clean = body.trim().slice(0, 240);
  if (!clean) throw new Error('متن پیام خالی است.');
  const guestToken = getOrCreateGuestToken();

  if (options?.syncMode !== 'local' && (await canUseCloudRpc(options?.userId))) {
    try {
      const { data, error } = await supabase.rpc('noor_post_khatm_note', {
        p_khatm_id: khatmId,
        p_body: clean,
        p_note_type: noteType,
        p_guest_token: guestToken,
      });
      if (!error) {
        const snap = normalizeCloudSnapshot(data);
        if (snap) {
          if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('noor-khatm-updated'));
          return snap;
        }
      }
    } catch {}
  }

  const db = readLocalDb();
  const rec = db.find((c) => c.id === khatmId);
  if (!rec) throw new Error('حلقه ختم پیدا نشد.');
  const member = rec.members.find(
    (m) =>
      m.status === 'active' &&
      ((options?.userId && m.userId === options.userId) || m.guestToken === guestToken)
  );
  if (!member) throw new Error('عضو حلقه نیستید.');

  const nowIso = new Date().toISOString();
  if (noteType === 'owner' && member.role === 'owner') {
    rec.pinnedMessage = clean;
  }
  rec.notes.unshift({
    id: generateId(),
    authorName: member.displayName,
    body: clean,
    noteType,
    createdAt: nowIso,
  });
  rec.updatedAt = nowIso;
  writeLocalDb(db);
  return buildLocalSnapshot(rec, options?.userId ?? null, guestToken);
}

export async function claimGuestKhatmsForUser(userId: string): Promise<number> {
  if (!userId) return 0;
  const guestToken = getOrCreateGuestToken();
  let claimed = 0;

  if (await canUseCloudRpc(userId)) {
    try {
      const { data, error } = await supabase.rpc('noor_claim_guest_khatms', {
        p_guest_token: guestToken,
      });
      if (!error && typeof data === 'number') claimed += data;
    } catch {}
  }

  const db = readLocalDb();
  let changed = false;
  for (const rec of db) {
    const guestMember = rec.members.find(
      (m) => m.guestToken === guestToken && !m.userId && m.status === 'active'
    );
    if (!guestMember) continue;
    const existingUserMember = rec.members.find(
      (m) => m.userId === userId && m.status === 'active'
    );
    if (existingUserMember) {
      existingUserMember.contributedCount += guestMember.contributedCount;
      existingUserMember.assignedCount += guestMember.assignedCount;
      rec.contributions.forEach((c) => {
        if (c.memberId === guestMember.id) c.memberId = existingUserMember.id;
      });
      rec.members = rec.members.filter((m) => m.id !== guestMember.id);
    } else {
      guestMember.userId = userId;
      guestMember.guestToken = null;
      if (guestMember.role === 'owner' && !rec.ownerUserId) {
        rec.ownerUserId = userId;
      }
    }
    claimed += 1;
    changed = true;
  }
  if (changed) writeLocalDb(db);
  return claimed;
}

export async function rotateKhatmInviteCode(
  khatmId: string,
  options?: { userId?: string | null; syncMode?: 'cloud' | 'local' }
): Promise<KhatmCircleSnapshot> {
  const guestToken = getOrCreateGuestToken();

  if (options?.syncMode !== 'local' && (await canUseCloudRpc(options?.userId))) {
    try {
      const { data, error } = await supabase.rpc('noor_rotate_khatm_invite', {
        p_khatm_id: khatmId,
      });
      if (!error) {
        const snap = normalizeCloudSnapshot(data);
        if (snap) return snap;
      }
    } catch {}
  }

  const db = readLocalDb();
  const rec = db.find((c) => c.id === khatmId);
  if (!rec) throw new Error('حلقه ختم پیدا نشد.');
  let nextCode = generateInviteCode();
  while (db.some((c) => c.inviteCode === nextCode)) nextCode = generateInviteCode();
  rec.inviteCode = nextCode;
  rec.updatedAt = new Date().toISOString();
  writeLocalDb(db);
  return buildLocalSnapshot(rec, options?.userId ?? null, guestToken);
}

export async function updateKhatmStatus(
  khatmId: string,
  status: KhatmStatus,
  options?: { endsAt?: string | null; userId?: string | null; syncMode?: 'cloud' | 'local' }
): Promise<KhatmCircleSnapshot> {
  const guestToken = getOrCreateGuestToken();

  if (options?.syncMode !== 'local' && (await canUseCloudRpc(options?.userId))) {
    try {
      const { data, error } = await supabase.rpc('noor_update_khatm_status', {
        p_khatm_id: khatmId,
        p_status: status,
        p_ends_at: options?.endsAt ?? null,
      });
      if (!error) {
        const snap = normalizeCloudSnapshot(data);
        if (snap) return snap;
      }
    } catch {}
  }

  const db = readLocalDb();
  const rec = db.find((c) => c.id === khatmId);
  if (!rec) throw new Error('حلقه ختم پیدا نشد.');
  rec.status = status;
  if (options?.endsAt !== undefined) rec.endsAt = options.endsAt;
  if (status === 'completed' && !rec.completedAt) rec.completedAt = new Date().toISOString();
  rec.updatedAt = new Date().toISOString();
  writeLocalDb(db);
  return buildLocalSnapshot(rec, options?.userId ?? null, guestToken);
}

export function subscribeKhatmLiveUpdates(
  khatmId: string,
  inviteCode: string,
  onChange: () => void
): () => void {
  const cleanups: Array<() => void> = [];

  if (typeof window !== 'undefined') {
    const onLocal = () => onChange();
    window.addEventListener('noor-khatm-updated', onLocal);
    cleanups.push(() => window.removeEventListener('noor-khatm-updated', onLocal));
  }

  if (isSupabaseConfigured && khatmId && !khatmId.startsWith('k_')) {
    try {
      const channel = supabase
        .channel(`khatm_live_${khatmId}_${inviteCode}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'khatms', filter: `id=eq.${khatmId}` },
          () => onChange()
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'khatm_notes', filter: `khatm_id=eq.${khatmId}` },
          () => onChange()
        )
        .subscribe();

      cleanups.push(() => {
        void supabase.removeChannel(channel);
      });
    } catch {}
  }

  return () => {
    for (const fn of cleanups) {
      try {
        fn();
      } catch {}
    }
  };
}