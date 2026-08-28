export default async function run(page, ui) {
  // Test 1: Check initial login snapshot
  const initialSnap = await ui.snapshot()

  // Test 2: Quick click demo chip
  await page.click('.chip:has-text("Nakato Aisha")')
  await page.waitForTimeout(300)

  // Verify dashboard is visible
  const memberName = await page.evaluate(() => document.getElementById('memberWelcomeName')?.innerText)
  const balance = await page.evaluate(() => document.getElementById('detBalance')?.innerText)

  // Test 3: Quick Amount + Submit Payment
  await page.click('.amt-chip:has-text("+150,000")')
  await page.waitForTimeout(100)

  // Choose Airtel
  await page.click('#memMth2')
  await page.waitForTimeout(100)

  // Click Submit
  page.on('dialog', dialog => dialog.accept())
  await page.click('button:has-text("Submit Payment for Admin Approval")')
  await page.waitForTimeout(300)

  const pendingBadge = await page.evaluate(() => document.getElementById('detPendingBalance')?.innerText)
  const historyHtml = await page.evaluate(() => document.getElementById('detHistory')?.innerText)

  return { memberName, balance, pendingBadge, hasPendingHistory: historyHtml.includes('Pending Approval') }
}
