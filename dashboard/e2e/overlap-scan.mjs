// 사용: node e2e/overlap-scan.mjs [baseUrl]  -- 텍스트 노드끼리 겹치는 곳과 가로 넘침을 찾는다
import { chromium } from "@playwright/test";
const base = process.argv[2] || "http://localhost:3100";
const slugs = ["disk-full","inode-exhaustion","memory-leak","service-down","cpu-runaway","firewall-block","time-drift","log-flood","ssh-bruteforce","backup-failure"];
const routes = ["/", "/inspections", "/incidents", ...slugs.map((s) => "/incidents/" + s)];
const widths = [375, 768, 1280, 1536];
const probe = () => {
  const out = [];
  const boxes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || el.closest(".sr-only")) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const rects = [...r.getClientRects()];
    if (!/\s/.test(t) && !t.includes("\u200b") && t.length >= 3 && new Set(rects.map((q) => Math.round(q.top / 4))).size > 1) out.push(`글자 쪼개짐: "${t.slice(0, 20)}"`);
    for (const b of rects) {
      if (b.width < 2 || b.height < 2) continue;
      boxes.push({ t: t.slice(0, 24), el, x: b.left, y: b.top + window.scrollY, w: b.width, h: b.height });
    }
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.el === b.el) continue;
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox > 3 && oy > 4 && ox * oy > 0.2 * Math.min(a.w * a.h, b.w * b.h)) out.push(`겹침: "${a.t}" × "${b.t}"`);
  }
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) out.push(`가로 넘침: scrollWidth ${de.scrollWidth} > ${de.clientWidth}`);
  // 상자 밖으로 잘리는 텍스트(overflow hidden)
  for (const el of document.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (el.closest(".sr-only")) continue;
    if ((cs.overflow === "hidden" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1 && el.children.length === 0 && el.textContent.trim())
      out.push(`잘림: "${el.textContent.trim().slice(0, 30)}"`);
  }
  return [...new Set(out)];
};
const browser = await chromium.launch();
let total = 0;
for (const w of widths) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 } });
  for (const r of routes) {
    await page.goto(base + r, { waitUntil: "networkidle" });
    const issues = await page.evaluate(probe);
    if (issues.length) { total += issues.length; console.log(`[${w}px] ${r}\n  - ` + issues.slice(0, 8).join("\n  - ")); }
  }
  await page.close();
}
await browser.close();
console.log(total ? `\n문제 ${total}건` : "\n겹침·넘침 없음");
process.exit(total ? 1 : 0);
