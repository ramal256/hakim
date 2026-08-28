export default async function run(page, ui) {
  // 1. Log in as Nakato Aisha
  await page.fill('#loginName', 'Nakato Aisha')
  await page.fill('#loginNum', 'MEM-0001')
  await page.click('button:has-text("Login to My Account")')
  await page.waitForTimeout(300)

  // 2. Check if Onboard button exists
  const onboardBtnExists = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button')).some(b => b.innerText.includes('Onboard'))
  })

  // 3. Check directory text - must NOT contain MEM-0002 or MEM-0003 or MEM-0004
  const dirText = await page.evaluate(() => document.getElementById('directoryList')?.innerText)
  const hasOtherMemIds = dirText.includes('MEM-0002') || dirText.includes('MEM-0003') || dirText.includes('MEM-0004')

  // 4. Click Kato James to open modal and inspect modal content
  await page.click('#directoryList .p-card:has-text("Kato James")')
  await page.waitForTimeout(300)
  const modalText = await page.evaluate(() => document.getElementById('memberInfoModal')?.innerText)
  const modalHasMemId = modalText.includes('MEM-0002')
  const modalHasPhone = modalText.includes('+256 701 884 933')
  const modalHasEmail = modalText.includes('kato@email.com')

  return {
    onboardBtnExists,
    hasOtherMemIdsInDirectory: hasOtherMemIds,
    modalHasMemId,
    modalHasPhone,
    modalHasEmail
  }
}
