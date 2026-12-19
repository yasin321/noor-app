import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  createReminder,
  loadReminders,
  toggleReminder,
  deleteReminder,
  getDayLabel,
} from '@/lib/reminderService';
import {
  toggleReminderCompletionOnDate,
  isReminderCompletedOnDate,
  getReminderTotalCompletedDays,
} from '@/lib/reminderStorage';

describe('PR #24 Reminders Redesign, Saturday-First Calendar & Real Schedule Verification', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('orders weekdays Saturday-first (6,0,1,2,3,4,5) and fixes Thursday preset to day 4 (پنجشنبه)', () => {
    expect(getDayLabel(6)).toBe('شنبه');
    expect(getDayLabel(4)).toBe('پنجشنبه');
    expect(getDayLabel(5)).toBe('جمعه');

    const src = fs.readFileSync(path.resolve('src/components/RemindersScreen.tsx'), 'utf8');
    expect(src).toContain('const ALL_DAYS = [6, 0, 1, 2, 3, 4, 5];');
    expect(src).toContain('data-weekday-picker="saturday-first"');
    expect(src).toContain('data-reminders-redesign-2026="true"');
    expect(src).toContain('pb-36');
    expect(src.replace(/\r\n/g, '\n')).toContain("time: '16:30',\n    days: [4],");
  });

  it('creates, toggles, tracks daily completion, and deletes recurring reminders reliably', async () => {
    const created = await createReminder({
      title: 'تلاوت سوره مبارکه واقعه',
      body: 'هر شب پس از مغرب',
      time: '21:00',
      days: [6, 0, 1, 2, 3, 4, 5],
      dhikrId: 'surah_waqiah',
      type: 'recurring',
      notifEnabled: true,
    });
    expect(created.reminder.id).toBeTruthy();
    expect(loadReminders()).toHaveLength(1);
    expect(loadReminders()[0].enabled).toBe(true);

    // Toggle OFF then ON
    await toggleReminder(created.reminder.id, true);
    expect(loadReminders()[0].enabled).toBe(false);
    await toggleReminder(created.reminder.id, true);
    expect(loadReminders()[0].enabled).toBe(true);

    // Check off today completion
    expect(isReminderCompletedOnDate(created.reminder.id)).toBe(false);
    const done = toggleReminderCompletionOnDate(created.reminder.id);
    expect(done).toBe(true);
    expect(isReminderCompletedOnDate(created.reminder.id)).toBe(true);
    expect(getReminderTotalCompletedDays(created.reminder.id)).toBe(1);

    // Delete cleanly
    await deleteReminder(created.reminder.id);
    expect(loadReminders()).toHaveLength(0);
  });
});