import path from 'path';

export default async function run(page, ui) {
  const results = {};

  // ================= 1. TEST ONBOARD.HTML =================
  const onboardUrl = 'file:///' + path.resolve('onboard.html').replace(/\\/g, '/');
  await page.goto(onboardUrl);
  await page.waitForTimeout(400);

  // Check Onboarding
  await page.fill('#obName', 'Ssempa Ronald');
  await page.fill('#obPhone', '+256 702 334 556');
  await page.fill('#obEmail', 'ssempa@email.com');
  await page.fill('#obPayAmount', '250000');
  await page.click('#obMth2'); // Airtel
  await page.waitForTimeout(200);

  // Submit onboarding
  await page.click('button:has-text("Complete Member Onboarding")');
  await page.waitForTimeout(400);

  results.onboardSuccess = await page.evaluate(() => {
    return document.getElementById('onboardSuccessModal')?.classList.contains('show');
  });
  results.onboardedMemNo = await page.evaluate(() => document.getElementById('sucMemNo')?.innerText);

  // Close modal and switch to directory
  await page.click('#onboardSuccessModal button:has-text("Done")');
  await page.waitForTimeout(200);
  await page.click('#tabBtnDirectory');
  await page.waitForTimeout(300);

  // Inspect Ssempa Ronald
  await page.click('.member-item-card:has-text("Ssempa Ronald")');
  await page.waitForTimeout(300);

  results.memberModalName = await page.evaluate(() => document.getElementById('mdName')?.innerText);
  results.memberModalPaid = await page.evaluate(() => document.getElementById('mdTotalPaid')?.innerText);
  results.memberModalHistory = await page.evaluate(() => document.getElementById('mdHistoryList')?.innerText);

  await page.click('#memberDetailsModal button:has-text("Close")');
  await page.waitForTimeout(200);

  // ================= 2. TEST MEMBER.HTML =================
  const memberUrl = 'file:///' + path.resolve('member.html').replace(/\\/g, '/');
  await page.goto(memberUrl);
  await page.waitForTimeout(400);

  // Login as Ssempa Ronald
  await page.fill('#loginName', 'Ssempa Ronald');
  await page.click('button:has-text("Login to My Account")');
  await page.waitForTimeout(400);

  results.memberLoggedInName = await page.evaluate(() => document.getElementById('memberWelcomeName')?.innerText);
  results.hasOnboardNavBtn = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('a, button')).some(b => b.innerText.includes('Onboard'));
  });

  // Check All Members Directory in member.html
  await page.click('#directoryList .p-card:has-text("Nakato Aisha")');
  await page.waitForTimeout(300);

  results.nakatoDetailsName = await page.evaluate(() => document.getElementById('infoName')?.innerText);
  results.nakatoPaymentHistory = await page.evaluate(() => document.getElementById('infoPaymentHistory')?.innerText);

  await page.click('#memberInfoModal button:has-text("Close")');
  await page.waitForTimeout(200);

  // ================= 3. TEST H.HTML (ADMIN) =================
  const adminUrl = 'file:///' + path.resolve('h.html').replace(/\\/g, '/');
  await page.goto(adminUrl);
  await page.waitForTimeout(400);

  results.adminHasOnboardLink = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('a, button')).some(el => el.innerText.includes('Onboard'));
  });

  return results;
}
