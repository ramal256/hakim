import path from 'path';
import { fileURLToPath } from 'url';

export default async function run(page, ui) {
  const fileUrl = 'file:///' + path.resolve('onboard.html').replace(/\\/g, '/');
  await page.goto(fileUrl);
  await page.waitForTimeout(400);

  // 1. Check title and tabs
  const title = await page.title();
  const initialMemCount = await page.evaluate(() => document.getElementById('statTotalMembers')?.innerText);

  // 2. Fill onboard form
  await page.fill('#obName', 'Nabakooza Grace');
  await page.fill('#obPhone', '+256 781 223 344');
  await page.fill('#obEmail', 'grace@email.com');
  await page.fill('#obPayAmount', '200000');
  await page.waitForTimeout(200);

  // 3. Verify live preview updated
  const prevName = await page.evaluate(() => document.getElementById('prevName')?.innerText);
  const prevDeposit = await page.evaluate(() => document.getElementById('prevDeposit')?.innerText);

  // 4. Submit onboarding
  await page.click('button:has-text("Complete Member Onboarding")');
  await page.waitForTimeout(400);

  // 5. Verify success modal
  const successModalVisible = await page.evaluate(() => {
    return document.getElementById('onboardSuccessModal')?.classList.contains('show');
  });
  const sucName = await page.evaluate(() => document.getElementById('sucName')?.innerText);
  const sucMemNo = await page.evaluate(() => document.getElementById('sucMemNo')?.innerText);

  // Close success modal
  await page.click('#onboardSuccessModal button:has-text("Done")');
  await page.waitForTimeout(300);

  // 6. Switch to Directory tab
  await page.click('#tabBtnDirectory');
  await page.waitForTimeout(300);

  const dirMemCount = await page.evaluate(() => document.getElementById('groupMembersList')?.children.length);

  // 7. Click on newly onboarded member Nabakooza Grace to inspect details and payment history
  await page.click('.member-item-card:has-text("Nabakooza Grace")');
  await page.waitForTimeout(300);

  const modalName = await page.evaluate(() => document.getElementById('mdName')?.innerText);
  const modalPaid = await page.evaluate(() => document.getElementById('mdTotalPaid')?.innerText);
  const modalHistoryHtml = await page.evaluate(() => document.getElementById('mdHistoryList')?.innerText);

  // Close member modal
  await page.click('#memberDetailsModal button:has-text("Close")');
  await page.waitForTimeout(200);

  // 8. Switch to Ledger tab
  await page.click('#tabBtnLedger');
  await page.waitForTimeout(300);
  const ledgerTotal = await page.evaluate(() => document.getElementById('ledTotalAmount')?.innerText);

  return {
    title,
    initialMemCount,
    prevName,
    prevDeposit,
    successModalVisible,
    sucName,
    sucMemNo,
    dirMemCount,
    modalName,
    modalPaid,
    hasGracePaymentInHistory: modalHistoryHtml.includes('200,000 UGX') || modalHistoryHtml.includes('200000'),
    ledgerTotal
  };
}
