export default async function run(page, ui) {
  // Check initial state
  const initialSnap = await ui.snapshot()

  // Try logging in with demo user
  await page.fill('#loginName', 'Nakato Aisha')
  await page.fill('#loginNum', 'MEM-0001')
  await page.click('button:has-text("Login to My Account")')
  await page.waitForTimeout(500)

  // Get new snapshot after login
  const afterLoginSnap = await ui.snapshot()
  const memberAppDisplay = await page.evaluate(() => document.getElementById('memberApp')?.style.display)
  const loginScreenDisplay = await page.evaluate(() => document.getElementById('loginScreen')?.style.display)
  const welcomeText = await page.evaluate(() => document.getElementById('memberHomeName')?.innerText)

  return { memberAppDisplay, loginScreenDisplay, welcomeText, afterLoginSnap }
}
