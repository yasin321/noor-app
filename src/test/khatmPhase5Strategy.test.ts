import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  createKhatmCircle,
  getMyKhatmQuota,
  isProfileVip,
  KHATM_FREE_MONTHLY_LIMIT,
  REQUIRE_AUTH_FOR_KHATM_JOIN,
  syncMyAvatarAcrossKhatms,
  listMyKhatms,
} from '@/lib/khatmService';
import {
  NOOR_AVATAR_CATALOG,
  DEFAULT_AVATAR_ID,
  getSavedAvatarId,
  saveAvatarId,
  getAvatarSpec,
} from '@/lib/khatmAvatars';

describe('Khatm Phase 5 Strategy (2/mo Free Quota, VIP Bypass, Spiritual Avatars & Auth-First iOS/Android Join)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('enforces the 2/month free Khatm creation limit and unlocks unlimited creation for active VIP', async () => {
    expect(KHATM_FREE_MONTHLY_LIMIT).toBe(2);
    expect(REQUIRE_AUTH_FOR_KHATM_JOIN).toBe(true);

    const freeProfile = { subscription_tier: 'free' as const, subscription_expires_at: null };
    const activeVipProfile = {
      subscription_tier: 'plus' as const,
      subscription_expires_at: new Date(Date.now() + 10 * 86_400_000).toISOString(),
    };
    const expiredVipProfile = {
      subscription_tier: 'plus' as const,
      subscription_expires_at: new Date(Date.now() - 86_400_000).toISOString(),
    };

    expect(isProfileVip(freeProfile)).toBe(false);
    expect(isProfileVip(activeVipProfile)).toBe(true);
    expect(isProfileVip(expiredVipProfile)).toBe(false);

    // 1st and 2nd free circles succeed
    await createKhatmCircle(
      { title: 'ختم اول ماه', khatmType: 'salawat', targetCount: 1000, ownerDisplayName: 'مریم' },
      'local_user_quota'
    );
    await createKhatmCircle(
      { title: 'ختم دوم ماه', khatmType: 'salawat', targetCount: 1000, ownerDisplayName: 'مریم' },
      'local_user_quota'
    );

    const quotaAfterTwo = await getMyKhatmQuota('local_user_quota', freeProfile);
    expect(quotaAfterTwo.monthlyUsed).toBe(2);
    expect(quotaAfterTwo.canCreate).toBe(false);
    expect(quotaAfterTwo.maxMembersPerKhatm).toBe(25);

    // 3rd creation as free user throws KHATM_QUOTA_EXCEEDED
    await expect(
      createKhatmCircle(
        { title: 'ختم سوم ماه', khatmType: 'salawat', targetCount: 1000, ownerDisplayName: 'مریم' },
        'local_user_quota'
      )
    ).rejects.toThrow('KHATM_QUOTA_EXCEEDED');

    // Upgrading to active VIP unlocks 3rd creation & 200 members cap
    const vipQuota = await getMyKhatmQuota('local_user_quota', activeVipProfile);
    expect(vipQuota.isVip).toBe(true);
    expect(vipQuota.canCreate).toBe(true);
    expect(vipQuota.maxMembersPerKhatm).toBe(200);

    const thirdVip = await createKhatmCircle(
      {
        title: 'ختم سوم ویژه نور پلاس',
        khatmType: 'salawat',
        targetCount: 14000,
        ownerDisplayName: 'مریم',
        ownerIsVip: true,
      },
      'local_user_quota'
    );
    expect(thirdVip.title).toBe('ختم سوم ویژه نور پلاس');
  });

  it('persists and sanitizes spiritual avatars & monogram palettes cleanly', () => {
    expect(NOOR_AVATAR_CATALOG.length).toBeGreaterThanOrEqual(12);
    expect(getSavedAvatarId()).toBe(DEFAULT_AVATAR_ID);

    saveAvatarId('avatar_dome');
    expect(getSavedAvatarId()).toBe('avatar_dome');
    expect(getAvatarSpec('avatar_dome').glyph).toBe('🕌');

    saveAvatarId('invalid_avatar_xyz');
    expect(getSavedAvatarId()).toBe(DEFAULT_AVATAR_ID);
  });

  it('enforces server-side quota & AUTH_REQUIRED_TO_JOIN in SQL and keeps Paywall store-compliant', () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/20261201000000_khatm_quota_vip_avatar_auth.sql'),
      'utf8'
    );
    expect(sql).toContain('KHATM_QUOTA_EXCEEDED');
    expect(sql).toContain('AUTH_REQUIRED_TO_JOIN');
    expect(sql).toContain('noor_get_khatm_quota');
    expect(sql).toContain('subscription_tier');
    expect(sql).toContain('avatar_id');

    const joinGate = fs.readFileSync(path.join(process.cwd(), 'src/components/KhatmWebJoinGate.tsx'), 'utf8');
    expect(joinGate).toContain('REQUIRE_AUTH_FOR_KHATM_JOIN && !user');
    expect(joinGate).toContain('Add to Home Screen');

    const paywall = fs.readFileSync(path.join(process.cwd(), 'src/components/KhatmPlusPaywallModal.tsx'), 'utf8');
    expect(paywall).toContain('isMarketChannel');
    expect(paywall).not.toContain('zarinpal');
  });

  it('syncs updated profile avatar immediately across all existing circles and configures GitHub Pages SPA deploy', async () => {
    await createKhatmCircle(
      { title: 'ختم تست آواتار زنده', khatmType: 'salawat', targetCount: 100, ownerDisplayName: 'یاسین' },
      'local_avatar_user'
    );
    saveAvatarId('avatar_dome');
    await syncMyAvatarAcrossKhatms('avatar_dome', 'local_avatar_user');
    const circles = await listMyKhatms('local_avatar_user');
    expect(circles[0]?.members[0]?.avatarId).toBe('avatar_dome');

    const deployYml = fs.readFileSync(path.join(process.cwd(), '.github/workflows/deploy-web.yml'), 'utf8');
    expect(deployYml).toContain('VITE_BASE_PATH: /noor-app/');
    expect(deployYml).toContain('actions/deploy-pages@v4');
    expect(fs.existsSync(path.join(process.cwd(), 'public/404.html'))).toBe(true);
  });
});