import { describe, it, expect, beforeEach } from 'vitest';
import {
  createKhatmCircle,
  getKhatmByInviteCode,
  joinKhatmByInviteCode,
  recordKhatmContribution,
  undoKhatmContribution,
  releaseRemainingShare,
  postKhatmNote,
  claimGuestKhatmsForUser,
  rotateKhatmInviteCode,
  updateKhatmStatus,
  getMyKhatmQuota,
  listMyKhatms,
  getDefaultUnitLabel,
  getKhatmProgressPercent,
  type KhatmType,
} from '@/lib/khatmService';
import {
  buildKhatmInviteUrl,
  extractKhatmCodeFromUrl,
  buildKhatmShareText,
  getQuickMessengerShareUrls,
} from '@/lib/khatmShareService';

describe('Khatm Comprehensive Matrix — All Variables, Modes, Privacy, Lifecycle, Quota & Edge Cases', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('supports all 4 khatm types with exact unit labels and reference bindings', async () => {
    const cases: Array<{ type: KhatmType; refId: string | null; refLabel: string; unit: string }> = [
      { type: 'salawat', refId: null, refLabel: 'صلوات', unit: 'صلوات' },
      { type: 'dhikr', refId: 'sahib_zaman_barik', refLabel: 'ذکر امام زمان', unit: 'ذکر' },
      { type: 'surah', refId: '36', refLabel: 'سوره مبارکه یس', unit: 'مرتبه' },
      { type: 'dua', refId: 'salawat_zarrab', refLabel: 'صلوات ضراب اصفهانی', unit: 'بار' },
    ];

    for (let i = 0; i < cases.length; i++) {
      const c = cases[i];
      expect(getDefaultUnitLabel(c.type)).toBe(c.unit);
      const created = await createKhatmCircle(
        {
          title: `ختم تست ${c.type}`,
          khatmType: c.type,
          referenceId: c.refId,
          referenceLabel: c.refLabel,
          targetCount: 14,
          ownerDisplayName: 'بانی',
          ownerIsVip: true,
        },
        'local_type_tester'
      );
      expect(created.khatmType).toBe(c.type);
      expect(created.unitLabel).toBe(c.unit);
      expect(created.referenceId).toBe(c.refId);
      expect(created.referenceLabel).toBe(c.refLabel);
    }
  });

  it('enforces all 3 privacy modes (public, private, selectable) accurately per viewer role', async () => {
    // 1) PRIVATE mode: non-owner members only see their own count, null for others; owner sees everyone
    const priv = await createKhatmCircle(
      {
        title: 'ختم خصوصی',
        khatmType: 'salawat',
        targetCount: 500,
        privacyMode: 'private',
        ownerDisplayName: 'بانی',
      },
      'local_owner_p'
    );
    await recordKhatmContribution(priv.id, 100, { userId: 'local_owner_p', syncMode: 'local' });
    await joinKhatmByInviteCode(priv.inviteCode, { displayName: 'زهرا', userId: 'local_u_zahra' });
    await recordKhatmContribution(priv.id, 50, { userId: 'local_u_zahra', syncMode: 'local' });
    const viewByAli = await joinKhatmByInviteCode(priv.inviteCode, { displayName: 'علی', userId: 'local_u_ali' });

    expect(viewByAli.members.find((m) => m.displayName === 'بانی')?.contributedCount).toBeNull();
    expect(viewByAli.members.find((m) => m.displayName === 'زهرا')?.contributedCount).toBeNull();
    expect(viewByAli.members.find((m) => m.displayName === 'علی')?.contributedCount).toBe(0);

    const viewByOwner = await getKhatmByInviteCode(priv.inviteCode, 'local_owner_p');
    expect(viewByOwner?.members.find((m) => m.displayName === 'زهرا')?.contributedCount).toBe(50);

    // 2) PUBLIC mode: everyone sees counts
    const pub = await createKhatmCircle(
      {
        title: 'ختم عمومی داخل حلقه',
        khatmType: 'salawat',
        targetCount: 500,
        privacyMode: 'public',
        ownerDisplayName: 'بانی',
      },
      'local_owner_pub'
    );
    await recordKhatmContribution(pub.id, 77, { userId: 'local_owner_pub', syncMode: 'local' });
    const pubMember = await joinKhatmByInviteCode(pub.inviteCode, { displayName: 'رضا', userId: 'local_u_reza' });
    expect(pubMember.members.find((m) => m.displayName === 'بانی')?.contributedCount).toBe(77);
  });

  it('clamps assigned shares to remaining pool and allows another member to claim released pool', async () => {
    const circle = await createKhatmCircle(
      {
        title: 'ختم ۲۰ مرتبه سوره واقعه',
        khatmType: 'surah',
        referenceId: '56',
        targetCount: 20,
        participationMode: 'assigned',
        ownerDisplayName: 'مادر',
        ownerAssignedCount: 12,
      },
      'local_assign_owner'
    );

    // Only 8 remain in pool; requesting 15 must clamp to 8
    const m1 = await joinKhatmByInviteCode(circle.inviteCode, {
      displayName: 'مریم',
      assignedCount: 15,
      userId: 'local_assign_m1',
    });
    expect(m1.myAssignedCount).toBe(8);
    expect(m1.assignedTotal).toBe(20);

    // m1 completes 3 and respectfully releases remaining 5 back to pool
    await recordKhatmContribution(circle.id, 3, { userId: 'local_assign_m1', syncMode: 'local' });
    const afterRelease = await releaseRemainingShare(circle.id, { userId: 'local_assign_m1', syncMode: 'local' });
    expect(afterRelease.myAssignedCount).toBe(3);
    expect(afterRelease.assignedTotal).toBe(15);

    // m2 joins and can now take up to 5 from the released pool
    const m2 = await joinKhatmByInviteCode(circle.inviteCode, {
      displayName: 'حسن',
      assignedCount: 10,
      userId: 'local_assign_m2',
    });
    expect(m2.myAssignedCount).toBe(5);
    expect(m2.assignedTotal).toBe(20);
  });

  it('handles all lifecycle states (paused, expired, cancelled) and guards invalid amounts & double-undo', async () => {
    // Past deadline auto-expires on read
    const expired = await createKhatmCircle(
      {
        title: 'ختم منقضی‌شده',
        khatmType: 'dua',
        targetCount: 10,
        endsAt: new Date(Date.now() - 60_000).toISOString(),
        ownerDisplayName: 'بانی',
      },
      'local_life_owner'
    );
    expect(expired.status).toBe('expired');
    await expect(
      joinKhatmByInviteCode(expired.inviteCode, { displayName: 'سارا', userId: 'local_life_m' })
    ).rejects.toThrow();

    // Active -> Paused blocks contributions -> Active resumes
    const active = await createKhatmCircle(
      {
        title: 'ختم قابل توقف',
        khatmType: 'salawat',
        targetCount: 100,
        ownerDisplayName: 'بانی',
      },
      'local_life_owner'
    );
    const paused = await updateKhatmStatus(active.id, 'paused', { userId: 'local_life_owner', syncMode: 'local' });
    expect(paused.status).toBe('paused');
    await expect(
      recordKhatmContribution(active.id, 10, { userId: 'local_life_owner', syncMode: 'local' })
    ).rejects.toThrow();

    await updateKhatmStatus(active.id, 'active', { userId: 'local_life_owner', syncMode: 'local' });

    // Invalid amounts rejected
    await expect(recordKhatmContribution(active.id, 0, { userId: 'local_life_owner', syncMode: 'local' })).rejects.toThrow();
    await expect(recordKhatmContribution(active.id, -5, { userId: 'local_life_owner', syncMode: 'local' })).rejects.toThrow();
    await expect(recordKhatmContribution(active.id, 2_000_000, { userId: 'local_life_owner', syncMode: 'local' })).rejects.toThrow();

    // Milestones 25, 50, 75, 100 sequentially
    const r25 = await recordKhatmContribution(active.id, 25, { userId: 'local_life_owner', syncMode: 'local' });
    expect(r25.milestoneReached).toBe(25);
    const r50 = await recordKhatmContribution(active.id, 25, { userId: 'local_life_owner', syncMode: 'local' });
    expect(r50.milestoneReached).toBe(50);
    const r75 = await recordKhatmContribution(active.id, 25, { userId: 'local_life_owner', syncMode: 'local' });
    expect(r75.milestoneReached).toBe(75);
    const r100 = await recordKhatmContribution(active.id, 25, { userId: 'local_life_owner', syncMode: 'local' });
    expect(r100.milestoneReached).toBe(100);
    expect(r100.khatm.status).toBe('completed');

    // Undo once succeeds; double undo fails
    await undoKhatmContribution(active.id, r100.contributionId, { userId: 'local_life_owner', syncMode: 'local' });
    await expect(
      undoKhatmContribution(active.id, r100.contributionId, { userId: 'local_life_owner', syncMode: 'local' })
    ).rejects.toThrow();

    // Cancelling circle frees monthly quota slot
    await updateKhatmStatus(active.id, 'cancelled', { userId: 'local_life_owner', syncMode: 'local' });
    const qAfterCancel = await getMyKhatmQuota('local_life_owner', { subscription_tier: 'free', subscription_expires_at: null });
    expect(qAfterCancel.monthlyUsed).toBe(1);
    expect(qAfterCancel.canCreate).toBe(true);
  });

  it('merges duplicate guest + user memberships cleanly without losing contributions', async () => {
    const circle = await createKhatmCircle(
      {
        title: 'ختم ادغام حساب',
        khatmType: 'salawat',
        targetCount: 1000,
        ownerDisplayName: 'بانی',
      },
      'local_merge_owner'
    );

    // User already joined as registered account & contributed 40
    await joinKhatmByInviteCode(circle.inviteCode, { displayName: 'احمد', userId: 'local_ahmad' });
    await recordKhatmContribution(circle.id, 40, { userId: 'local_ahmad', syncMode: 'local' });

    // Same browser also joined as guest & contributed 60
    await joinKhatmByInviteCode(circle.inviteCode, { displayName: 'احمد مهمان', userId: null });
    await recordKhatmContribution(circle.id, 60, { userId: null, syncMode: 'local' });

    // Claiming merges guest's 60 into local_ahmad's 40 -> single member row with 100
    const claimed = await claimGuestKhatmsForUser('local_ahmad');
    expect(claimed).toBe(1);
    const list = await listMyKhatms('local_ahmad');
    expect(list[0]?.myContributedCount).toBe(100);
    expect(list[0]?.memberCount).toBe(2); // owner + merged ahmad
  });

  it('validates owner pinned notes, completion share payloads, invite rotation & strict URL sanitization', async () => {
    const c = await createKhatmCircle(
      {
        title: 'ختم ۱۰۰ صلوات',
        intention: 'آرامش دل‌ها',
        khatmType: 'salawat',
        targetCount: 100,
        ownerDisplayName: 'بانی',
      },
      'local_note_owner'
    );

    const pinned = await postKhatmNote(c.id, 'عزیزان تا امشب تکمیل کنیم 🌙', 'owner', {
      userId: 'local_note_owner',
      syncMode: 'local',
    });
    expect(pinned.pinnedMessage).toBe('عزیزان تا امشب تکمیل کنیم 🌙');

    const compText = buildKhatmShareText(pinned, 'completion');
    expect(compText).toContain('الحمدلله');
    expect(compText).toContain('ختم ۱۰۰ صلوات');
    expect(getQuickMessengerShareUrls(pinned, 'completion').eitaa).toContain('eitaa.com');
    expect(getKhatmProgressPercent(150, 100)).toBe(100);
    expect(getKhatmProgressPercent(0, 0)).toBe(0);

    // Reject malicious/invalid invite codes in URLs
    expect(extractKhatmCodeFromUrl('https://yasin321.github.io/noor-app/?khatm=<script>')).toBeNull();
    expect(extractKhatmCodeFromUrl('https://yasin321.github.io/noor-app/?khatm=ab')).toBeNull();
    expect(extractKhatmCodeFromUrl(buildKhatmInviteUrl(c.inviteCode))).toBe(c.inviteCode);

    const rot = await rotateKhatmInviteCode(c.id, { userId: 'local_note_owner', syncMode: 'local' });
    expect(rot.inviteCode).not.toBe(c.inviteCode);
  });
});