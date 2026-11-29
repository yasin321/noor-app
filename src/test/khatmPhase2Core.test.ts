import fs from 'node:fs';
import path from 'node:path';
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
  listMyKhatms,
} from '@/lib/khatmService';
import {
  buildKhatmInviteUrl,
  extractKhatmCodeFromUrl,
  buildKhatmShareText,
  getQuickMessengerShareUrls,
} from '@/lib/khatmShareService';

describe('Khatm Phase 2 Core (Dual-Mode Engine, Atomic Idempotency, Privacy, Share & SQL/Java)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('creates circle, enforces idempotency, triggers 25/50/75/100% milestones & supports safe Undo', async () => {
    const circle = await createKhatmCircle(
      {
        title: 'ختم ۱۰۰۰ صلوات سلامتی خانواده',
        intention: 'سلامتی و عاقبت‌به‌خیری',
        khatmType: 'salawat',
        targetCount: 1000,
        ownerDisplayName: 'مریم',
      },
      'local_user_1'
    );

    expect(circle.status).toBe('active');
    expect(circle.inviteCode).toHaveLength(8);
    expect(circle.isOwner).toBe(true);

    const r1 = await recordKhatmContribution(circle.id, 300, {
      idempotencyKey: 'dup-key-1',
      userId: 'local_user_1',
      syncMode: 'local',
    });
    expect(r1.duplicate).toBe(false);
    expect(r1.milestoneReached).toBe(25);
    expect(r1.khatm.currentCount).toBe(300);

    const r1Dup = await recordKhatmContribution(circle.id, 300, {
      idempotencyKey: 'dup-key-1',
      userId: 'local_user_1',
      syncMode: 'local',
    });
    expect(r1Dup.duplicate).toBe(true);
    expect(r1Dup.khatm.currentCount).toBe(300);

    const r2 = await recordKhatmContribution(circle.id, 700, {
      userId: 'local_user_1',
      syncMode: 'local',
    });
    expect(r2.milestoneReached).toBe(100);
    expect(r2.khatm.status).toBe('completed');
    expect(r2.khatm.completedAt).toBeTruthy();

    const undone = await undoKhatmContribution(circle.id, r2.contributionId, {
      userId: 'local_user_1',
      syncMode: 'local',
    });
    expect(undone.currentCount).toBe(300);
    expect(undone.status).toBe('active');
    expect(undone.completedAt).toBeNull();
  });

  it('supports guest join, privacy masking, respectful share release, guest-to-user claim & invite rotation', async () => {
    const circle = await createKhatmCircle(
      {
        title: 'ختم ۴۰ مرتبه سوره یاسین',
        khatmType: 'surah',
        referenceId: '36',
        referenceLabel: 'سوره مبارکه یس',
        targetCount: 40,
        participationMode: 'assigned',
        privacyMode: 'selectable',
        ownerDisplayName: 'مادر',
        ownerHideCount: true,
        ownerAssignedCount: 10,
      },
      'local_owner'
    );

    const joined = await joinKhatmByInviteCode(circle.inviteCode, {
      displayName: 'علی (مهمان)',
      assignedCount: 10,
      hideCount: false,
      userId: null,
    });
    expect(joined.memberCount).toBe(2);
    expect(joined.myAssignedCount).toBe(10);

    const ownerRowFromGuestView = joined.members.find((m) => m.role === 'owner');
    expect(ownerRowFromGuestView?.contributedCount).toBeNull();

    await recordKhatmContribution(circle.id, 4, { userId: null, syncMode: 'local' });
    const afterRelease = await releaseRemainingShare(circle.id, { userId: null, syncMode: 'local' });
    expect(afterRelease.myContributedCount).toBe(4);
    expect(afterRelease.myAssignedCount).toBe(4);
    expect(afterRelease.notes[0]?.body).toContain('با احترام');

    const withNote = await postKhatmNote(circle.id, 'خدا قبول کنه 🌱', 'quick', {
      userId: null,
      syncMode: 'local',
    });
    expect(withNote.notes[0]?.body).toBe('خدا قبول کنه 🌱');

    const claimed = await claimGuestKhatmsForUser('local_ali_registered');
    expect(claimed).toBe(1);
    const aliCircles = await listMyKhatms('local_ali_registered');
    expect(aliCircles[0]?.myContributedCount).toBe(4);

    const rotated = await rotateKhatmInviteCode(circle.id, { userId: 'local_owner', syncMode: 'local' });
    expect(rotated.inviteCode).not.toBe(circle.inviteCode);
    expect(await getKhatmByInviteCode(circle.inviteCode, null)).toBeNull();
    expect((await getKhatmByInviteCode(rotated.inviteCode, null))?.id).toBe(circle.id);
  });

  it('builds universal invite URLs & Iranian/global messenger share payloads cleanly', async () => {
    const circle = await createKhatmCircle(
      {
        title: 'ختم ۱۴ هزار صلوات',
        intention: 'شفای بیماران',
        khatmType: 'salawat',
        targetCount: 14000,
        ownerDisplayName: 'سارا',
      },
      'local_sara'
    );

    const url = buildKhatmInviteUrl(circle.inviteCode);
    expect(url).toContain(`?khatm=${circle.inviteCode}`);
    expect(extractKhatmCodeFromUrl(url)).toBe(circle.inviteCode);
    expect(extractKhatmCodeFromUrl(`https://noor.app/join/${circle.inviteCode}`)).toBe(circle.inviteCode);

    const inviteText = buildKhatmShareText(circle, 'invite');
    expect(inviteText).toContain('ختم ۱۴ هزار صلوات');
    expect(inviteText).toContain('شفای بیماران');
    expect(inviteText).toContain(url);

    const links = getQuickMessengerShareUrls(circle, 'invite');
    expect(links.eitaa).toContain('eitaa.com/share');
    expect(links.bale).toContain('ble.ir/share');
    expect(links.telegram).toContain('t.me/share');
    expect(links.whatsapp).toContain('wa.me');
    expect(links.sms).toContain('sms:?body=');
  });

  it('includes hardened Supabase SQL migration and native Android FileProvider shareContent method', () => {
    const sql = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/20261130000000_create_khatm_circles.sql'),
      'utf8'
    );
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('noor_record_khatm_contribution');
    expect(sql).toContain('noor_claim_guest_khatms');
    expect(sql).toContain('noor_release_khatm_share');
    expect(sql).toContain('UNIQUE (khatm_id, idempotency_key)');

    const java = fs.readFileSync(
      path.join(process.cwd(), 'android/app/src/main/java/com/noor/app/NoorAlarmPlugin.java'),
      'utf8'
    );
    expect(java).toContain('public void shareContent(PluginCall call)');
    expect(java).toContain('FileProvider.getUriForFile');
    expect(java).toContain('FLAG_GRANT_READ_URI_PERMISSION');
  });
});