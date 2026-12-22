import { test, expect, type Page } from '@playwright/test';

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  });
  expect(overflow).toBe(false);
}

function buildSeededCircle(overrides: Record<string, unknown> = {}) {
  const now = new Date().toISOString();
  return {
    id: 'k_e2e_seed_1',
    inviteCode: 'E2EJOIN1',
    ownerUserId: 'local_e2e_owner',
    title: 'ختم ۱۰۰۰ صلوات سلامتی خانواده',
    intention: 'سلامتی و عاقبت‌به‌خیری همه عزیزان',
    khatmType: 'salawat',
    referenceId: null,
    referenceLabel: 'صلوات بر محمد و آل محمد (ص)',
    targetCount: 1000,
    currentCount: 0,
    unitLabel: 'صلوات',
    participationMode: 'free',
    privacyMode: 'selectable',
    status: 'active',
    endsAt: null,
    completedAt: null,
    pinnedMessage: '',
    createdAt: now,
    updatedAt: now,
    members: [
      {
        id: 'm_owner_1',
        userId: 'local_e2e_owner',
        guestToken: null,
        displayName: 'مامان',
        avatarId: 'avatar_dome',
        role: 'owner',
        hideCount: false,
        contributedCount: 0,
        assignedCount: 0,
        status: 'active',
        joinedAt: now,
      },
    ],
    contributions: [],
    notes: [
      {
        id: 'n_1',
        authorName: 'مامان',
        body: 'حلقه ختم با نیت خیر آغاز شد 🌱',
        noteType: 'system',
        createdAt: now,
      },
    ],
    ...overrides,
  };
}

async function signUpInAuthScreen(page: Page, name: string, phone: string, pass: string) {
  // Display name input (first text input inside form)
  const form = page.locator('form');
  await expect(form).toBeVisible();
  await form.locator('input[type="text"]').first().fill(name);
  await form.getByPlaceholder('0912 345 6789').fill(phone);
  const pwInputs = form.locator('input[type="password"]');
  await pwInputs.nth(0).fill(pass);
  await pwInputs.nth(1).fill(pass);
  await form.locator('button[type="submit"]').click();
}

test.describe('Family Khatm Continuous E2E Journeys', () => {
  test('1. Invite link -> Preview -> Forced Sign-Up -> Auto-Redirect & Auto-Join -> Contribute -> Undo -> Home Strip', async ({ page }) => {
    const seeded = buildSeededCircle({ inviteCode: 'E2EJOIN1', participationMode: 'free' });
    await page.addInitScript((circle) => {
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      // Intentionally do NOT set noor_tutorial_seen_v1 to verify invite link bypasses first-run tutorial!
      localStorage.setItem('noor_khatm_local_circles_v1', JSON.stringify([circle]));
    }, seeded);

    await page.goto('/?khatm=E2EJOIN1');

    // 1. Live preview visible & auth required gate shown (no guest form!)
    await expect(page.getByText('دعوت به حلقه ختم وقت سحر')).toBeVisible();
    await expect(page.getByText('ختم ۱۰۰۰ صلوات سلامتی خانواده')).toBeVisible();
    await expect(page.getByText('برای پیوستن به حلقه ابتدا ثبت‌نام یا ورود کنید')).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // 2. Click fast sign-up CTA -> lands on AuthScreen with invite context banner
    await page.getByRole('button', { name: /ثبت‌نام سریع و پیوستن به حلقه/ }).click();
    await expect(page.getByText(/پس از ثبت‌نام خودکار وارد این حلقه می‌شوید/)).toBeVisible();

    // 3. Complete sign-up -> automatically redirects AND auto-joins straight into KhatmHubModal detail!
    await signUpInAuthScreen(page, 'حسین تستی', '09123456789', 'Noor12345');

    await expect(page.getByRole('button', { name: /\+۱۰۰ صلوات/ })).toBeVisible({ timeout: 8000 });
    await expectNoHorizontalOverflow(page);

    // 4. Contribute +100 -> verify Undo snackbar -> Undo -> verify revert -> Contribute +33
    await page.getByRole('button', { name: /\+۱۰۰ صلوات/ }).click();
    await expect(page.getByText(/\+۱۰۰ صلوات ثبت شد/)).toBeVisible();
    await page.getByRole('button', { name: /بازگشت \(Undo\)/ }).click();
    await expect(page.getByText('ثبت قبلی با موفقیت بازگردانی شد.')).toBeVisible();

    await page.getByRole('button', { name: /\+۳۳ صلوات/ }).click();
    await expect(page.getByText(/مشارکت من: ۳۳/)).toBeVisible();

    // 5. Close modal and verify conditional HomeActiveKhatmStrip appears on Home tab
    await page.getByRole('button', { name: 'بستن' }).first().click();
    await expect(page.getByRole('button', { name: /حلقه ختم فعال ختم ۱۰۰۰ صلوات سلامتی خانواده/ })).toBeVisible();
  });

  test('2. Assigned circle -> Reload persistence (sessionStorage) -> Existing Sign-In -> Join & Respectful Share Release', async ({ page }) => {
    const seeded = buildSeededCircle({
      id: 'k_e2e_assigned',
      inviteCode: 'E2EASSGN',
      title: 'ختم ۴۰ مرتبه سوره یس',
      khatmType: 'surah',
      referenceId: '36',
      referenceLabel: 'سوره مبارکه یس',
      targetCount: 40,
      unitLabel: 'مرتبه',
      participationMode: 'assigned',
    });

    await page.addInitScript((circle) => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      localStorage.setItem('noor_khatm_local_circles_v1', JSON.stringify([circle]));
    }, seeded);

    // First register an existing account cleanly via Settings -> Auth, then sign out
    await page.goto('/');
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();
    await page.getByRole('button', { name: /ورود به حساب|ساخت حساب/ }).click();
    await page.getByRole('button', { name: /ثبت‌نام|حساب جدید/ }).first().click();
    await signUpInAuthScreen(page, 'زهرا کریمی', '09120001122', 'Noor12345');
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();
    await page.getByRole('button', { name: /خروج از حساب/ }).click();

    // Open assigned invite link while logged out
    await page.goto('/?khatm=E2EASSGN');
    await expect(page.getByText('ختم ۴۰ مرتبه سوره یس')).toBeVisible();

    // Simulate browser reload (e.g. Safari tab reload) AFTER URL query was cleaned
    await page.reload();
    await expect(page.getByText('ختم ۴۰ مرتبه سوره یس')).toBeVisible();

    // Sign in with existing account -> returns to assigned share picker with prefilled name
    await page.getByRole('button', { name: /قبلاً حساب وقت سحر دارم/ }).click();
    const form = page.locator('form');
    await form.getByPlaceholder('0912 345 6789').fill('09120001122');
    await form.locator('input[type="password"]').first().fill('Noor12345');
    await form.locator('button[type="submit"]').click();

    await expect(page.getByText('سهم پیشنهادی شما (مرتبه)')).toBeVisible({ timeout: 8000 });
    await page.getByRole('button', { name: '۵', exact: true }).click();
    await page.getByRole('button', { name: /پیوستن به حلقه و ثبت سهم/ }).click();

    // Inside circle detail: verify respectful share release button works
    await expect(page.getByRole('button', { name: 'واگذاری به حلقه' })).toBeVisible({ timeout: 8000 });
    await page.getByRole('button', { name: 'واگذاری به حلقه' }).click();
    await expect(page.getByText(/باقی‌مانده سهم با احترام/)).toBeVisible();
  });

  test('3. 3-step Wizard creation, 2/month Free Quota enforcement & Noor Plus Paywall modal', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
    });

    await page.goto('/');
    // Sign up first via Settings
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();
    await page.getByRole('button', { name: /ورود به حساب|ساخت حساب/ }).click();
    await page.getByRole('button', { name: /ثبت‌نام|حساب جدید/ }).first().click();
    await signUpInAuthScreen(page, 'مریم بانی', '09121112233', 'Noor12345');

    // Go to Reminders tab -> create Circle #1
    await page.getByRole('button', { name: 'یادآوری', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'حلقه ختم خانوادگی' })).toBeVisible();
    await page.getByRole('button', { name: 'ساخت ختم جدید' }).click();
    const dialog = page.getByRole('dialog', { name: 'حلقه‌های ختم خانوادگی' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: /مرحله بعد: هدف و نیت/ }).click();
    await dialog.getByRole('button', { name: /مرحله آخر: حریم خصوصی و تایید/ }).click();
    await dialog.getByRole('button', { name: /ساخت حلقه و تولید لینک دعوت/ }).click();

    // Verify Share tab opens with universal Iranian/global messengers & Story Poster
    await expect(dialog.getByRole('link', { name: 'ایتا', exact: true })).toBeVisible({ timeout: 8000 });
    await expect(dialog.getByRole('link', { name: 'بله', exact: true })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'تلگرام', exact: true })).toBeVisible();
    await expect(dialog.getByText(/پوستر استوری/)).toBeVisible();

    // Back to list -> create Circle #2
    await dialog.getByRole('button', { name: 'بازگشت' }).click();
    await expect(dialog.getByText(/۱ از ۲ ختم رایگان/)).toBeVisible();
    await dialog.getByRole('button', { name: 'ساخت ختم جدید' }).click();
    await dialog.getByRole('button', { name: /مرحله بعد: هدف و نیت/ }).click();
    await dialog.getByRole('button', { name: /مرحله آخر: حریم خصوصی و تایید/ }).click();
    await dialog.getByRole('button', { name: /ساخت حلقه و تولید لینک دعوت/ }).click();
    await expect(dialog.getByRole('link', { name: 'ایتا', exact: true })).toBeVisible({ timeout: 8000 });

    // Back to list -> 3rd attempt triggers Noor Plus Paywall modal!
    await dialog.getByRole('button', { name: 'بازگشت' }).click();
    await expect(dialog.getByText(/۲ از ۲ ختم رایگان/)).toBeVisible();
    await dialog.getByRole('button', { name: 'ساخت ختم جدید' }).click();
    await expect(page.getByText('اشتراک وقت سحر پلاس · حامی وقت سحر')).toBeVisible();
    await expect(page.getByText(/سهمیه رایگان این ماه شما تکمیل شده است/)).toBeVisible();
  });

  test('4. iPhone Safari PWA guidance on invite link + Spiritual Avatar persistence in Settings', async ({ page }) => {
    const seeded = buildSeededCircle({ inviteCode: 'E2EIOS99', title: 'ختم دعای فرج آیفون' });
    await page.addInitScript((circle) => {
      Object.defineProperty(navigator, 'userAgent', {
        get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
      });
      localStorage.setItem('noor_tutorial_seen_v1', '1'); localStorage.setItem('noor_last_seen_app_version_v1', '3.0.300');
      localStorage.setItem('noor_notif_onboarding_prompted_v1', 'true');
      localStorage.setItem('noor_khatm_local_circles_v1', JSON.stringify([circle]));
    }, seeded);

    await page.goto('/?khatm=E2EIOS99');
    await expect(page.getByText('ختم دعای فرج آیفون')).toBeVisible();
    await expect(page.getByText(/ویژه کاربران آیفون/)).toBeVisible();
    await expect(page.getByText(/Add to Home Screen/)).toBeVisible();

    await page.getByRole('button', { name: 'بستن' }).first().click();

    // Open sleek Khatm Settings modal in Settings, pick Spiritual Avatar & verify persistence
    await page.getByRole('button', { name: 'تنظیمات', exact: true }).click();
    await page.getByRole('button', { name: /تنظیمات حلقه ختم خانوادگی/ }).click();
    await page.getByTitle('گنبد سبز').click();
    const savedAvatar = await page.evaluate(() => localStorage.getItem('noor_profile_avatar_id_v1'));
    expect(savedAvatar).toBe('avatar_dome');
  });
});