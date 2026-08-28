export default async function run(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('file:///C:/Users/smart%20axis/Miirax%20tech/hakim/h.html');
  await page.waitForTimeout(400);
  return page.evaluate(() => {
    const bad = [];
    document.querySelectorAll('*').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        bad.push(el.tagName + '.' + el.className + ' L' + Math.round(r.left) + ' R' + Math.round(r.right));
      }
    });
    return bad.slice(0, 15);
  });
}
