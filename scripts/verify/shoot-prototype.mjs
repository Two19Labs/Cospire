// Screenshots of the approved design, prototype v9, in headless Chrome.
//
//   node scripts/verify/shoot-prototype.mjs "C:\Cospire\Cospire prototype v9 (13 Dec meet).html"
//
// The prototype is a single-file SPA routed by location.hash. Every
// App.route('<id>') is shot at 1440x900 and 390x844 to coverage/compare/v9/
// <id>-<width>.png. Then, per screen, every distinct [data-act] control is
// clicked in a fresh load; if it opens a drawer or modal, or changes the screen
// in place (a tab, a chip, a step), that is shot as <id>--<act>-1440.png.
// Nothing is written to the prototype and nothing is copied into the repo.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { launch } from "./ui-audit-cdp.mjs";

const file = process.argv[2];
if (!file) throw new Error('usage: shoot-prototype.mjs "<path to prototype v9 .html>"');
const OUT = "coverage/compare/v9";
mkdirSync(OUT, { recursive: true });
const url = pathToFileURL(file).href;
const ids = [...readFileSync(file, "utf8").matchAll(/App\.route\('([a-z0-9-]+)'/g)].map((m) => m[1]).filter((id) => id !== "notfound");
const MAX_PER_ACT = 8;
const MAX_PER_SCREEN = 30;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60);

const b = await launch({ port: 9341, profileRoot: "coverage/compare" });
const log = { acts: [], screens: [] };
const open = async (id) => {
  await b.send("Page.navigate", { url: "about:blank" });
  await sleep(100);
  await b.send("Page.navigate", { url: `${url}#${id}` });
  await sleep(900);
};
// Distinct act controls on the rendered screen, in document order.
const LIST = `(() => { const seen = {}; return [...document.querySelectorAll("[data-act]")].filter((e) => { const a = e.dataset.act; const n = a.split(":")[0]; if (["close", "toast", "font", "signin"].includes(n)) return false; seen[a] = (seen[a] ?? 0) + 1; return seen[a] === 1; }).map((e) => ({ act: e.dataset.act, text: (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 40) })); })()`;
try {
  for (const id of ids) {
    await b.viewport(1440, 900);
    await open(id);
    const hasErr = await b.evaluate(`!!document.querySelector("#root")?.children.length`);
    await b.screenshot(`${OUT}/${id}-1440.png`);
    await b.viewport(390, 844, true);
    await sleep(400);
    await b.screenshot(`${OUT}/${id}-390.png`);
    await b.viewport(1440, 900);
    log.screens.push({ id, rendered: hasErr });
    console.error(`${id} ${hasErr ? "ok" : "EMPTY"}`);

    const acts = await b.evaluate(LIST);
    const per = {};
    let n = 0;
    for (const { act, text } of acts) {
      const name = act.split(":")[0];
      per[name] = (per[name] ?? 0) + 1;
      if (per[name] > MAX_PER_ACT || n >= MAX_PER_SCREEN) continue;
      await open(id);
      const baseline = await b.evaluate(`document.getElementById("root").innerHTML.length`);
      const result = await b.evaluate(`(() => { const e = [...document.querySelectorAll("[data-act]")].find((x) => x.dataset.act === ${JSON.stringify(act)}); if (!e) return "missing"; const h = location.hash; e.click(); return location.hash === h ? "same" : "navigated"; })()`);
      await sleep(350);
      const after = await b.evaluate(`({ scrim: !!document.querySelector("[data-scrim]"), len: document.getElementById("root").innerHTML.length, hash: location.hash })`);
      const changed = after.scrim || after.len !== baseline;
      if (result === "same" && changed) {
        const f = `${id}--${slug(act)}-1440.png`;
        await b.screenshot(`${OUT}/${f}`);
        n += 1;
        log.acts.push({ id, act, text, shot: f, kind: after.scrim ? "drawer/modal" : "in-place" });
      } else log.acts.push({ id, act, text, shot: null, kind: result === "navigated" ? `navigates to ${after.hash}` : result === "missing" ? "missing" : "no visible change" });
    }
  }
} finally {
  await b.close();
}
writeFileSync(`${OUT}/shots.json`, JSON.stringify(log, null, 2));
console.log(`routes shot: ${log.screens.length}; act shots: ${log.acts.filter((a) => a.shot).length}; acts without a shot: ${log.acts.filter((a) => !a.shot).length}`);
