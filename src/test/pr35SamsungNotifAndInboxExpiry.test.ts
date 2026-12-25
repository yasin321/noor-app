import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { filterActiveInboxMessages, type InboxMessage } from '@/lib/inboxService';

describe('PR #35: All-OEM Responsive Notification (EMUI + Samsung One UI + HyperOS) & Fresh-Install Stale Inbox Guard', () => {
  it('filters out expired occasion & old pre-install announcements on fresh install while keeping new messages', () => {
    const nowMs = Date.parse('2026-12-25T20:00:00Z');
    const installedAtMs = nowMs;
    const msgs: InboxMessage[] = [
      {
        id: 'etikaf-old',
        title_fa: 'میلاد حضرت علی و آغاز اعتکاف',
        body_fa: 'تبریک اعتکاف',
        category: 'occasion',
        priority: 'high',
        show_popup: true,
        action_label_fa: '',
        action_target: '',
        created_at: '2026-12-22T10:00:00Z',
      },
      {
        id: 'old-welcome',
        title_fa: 'خوش آمدید',
        body_fa: 'اطلاعیه قدیمی',
        category: 'news',
        priority: 'normal',
        show_popup: false,
        action_label_fa: '',
        action_target: '',
        created_at: '2026-11-20T10:00:00Z',
      },
      {
        id: 'fresh-new-msg',
        title_fa: 'اطلاعیه جدید پس از نصب',
        body_fa: 'پیام تازه',
        category: 'occasion',
        priority: 'high',
        show_popup: true,
        action_label_fa: '',
        action_target: '',
        created_at: '2026-12-25T21:00:00Z',
      },
      {
        id: 'explicitly-expired',
        title_fa: 'منقضی‌شده',
        body_fa: 'تست انقضا',
        category: 'news',
        priority: 'normal',
        show_popup: false,
        action_label_fa: '',
        action_target: '',
        created_at: '2026-12-25T19:00:00Z',
        expires_at: '2026-12-25T19:30:00Z',
      },
    ];

    const active = filterActiveInboxMessages(msgs, nowMs, installedAtMs);
    expect(active.map((m) => m.id)).toEqual(['fresh-new-msg']);
  });

  it('keeps API 24-30 (EMUI) full-bleed without corners, adds 14dp rounded corners in drawable-v31 (Samsung One UI / Android 12+), uses dp text sizes & wider midnight slot', () => {
    const baseBgXml = fs.readFileSync(
      path.resolve('android/app/src/main/res/drawable/noor_header_notif_bg.xml'),
      'utf8'
    );
    expect(baseBgXml).not.toContain('<corners');
    expect(baseBgXml).not.toContain('<stroke');

    const v31BgXml = fs.readFileSync(
      path.resolve('android/app/src/main/res/drawable-v31/noor_header_notif_bg.xml'),
      'utf8'
    );
    expect(v31BgXml).toContain('android:radius="14dp"');

    const colXml = fs.readFileSync(
      path.resolve('android/app/src/main/res/layout/noor_header_notif_collapsed.xml'),
      'utf8'
    );
    expect(colXml).not.toMatch(/textSize="[0-9.]+sp"/);

    const expXml = fs.readFileSync(
      path.resolve('android/app/src/main/res/layout/noor_header_notif_expanded.xml'),
      'utf8'
    );
    expect(expXml).not.toMatch(/textSize="[0-9.]+sp"/);
    expect(expXml).toContain('android:layout_weight="1.18"');

    const hdrJava = fs.readFileSync(
      path.resolve('android/app/src/main/java/com/noor/app/NoorPersistentHeaderManager.java'),
      'utf8'
    );
    expect(hdrJava).toContain('LABELS_FA_COMPACT');
  });
});