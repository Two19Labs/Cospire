// Screenshots of every step of the paper import, for a design brief.
//
// Drives the "Import a paper as a mock" pop-up in headless Chrome as a throwaway
// admin: empty Choose, paper loaded, a cut-off answer (the error the owner hits),
// a full answer, then each step after reading (details, a few flagged questions,
// review, settings). It never approves, so nothing reaches the bank.
//
//   node --env-file=.env.local scripts/verify/import-flow-shots.mjs <baseUrl> <paper.pdf> <answer.txt> <outDir>
//
// Paper, answer and screenshots hold private papers: keep them outside the repo.
// Cleanup removes the staged import rows, the pictures the run uploaded, and the admin.

import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

import { launch } from "./ui-audit-cdp.mjs";

const [BASE, PAPER, ANSWER, OUT] = process.argv.slice(2);
if (!BASE || !PAPER || !ANSWER || !OUT) throw new Error("usage: import-flow-shots.mjs <baseUrl> <paper.pdf> <answer.txt> <outDir>");
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!URL_ || !PUB || !SECRET) throw new Error("missing supabase env");
const service = createClient(URL_, SECRET, { auth: { autoRefreshToken: false, persistSession: false } });

const ORG = 1;
const FOLDER = `org/${ORG}/questions`;
const stamp = Date.now();
const email = `shots-admin-${stamp}@example.com`;
const password = `Shots${stamp}x`;
const answer = readFileSync(ANSWER, "utf8");
mkdirSync(OUT, { recursive: true });

async function listFolder() {
  const names = new Set();
  for (let offset = 0; ; offset += 1000) {
    const { data } = await service.storage.from("question-images").list(FOLDER, { limit: 1000, offset });
    for (const item of data ?? []) names.add(item.name);
    if (!data || data.length < 1000) return names;
  }
}

let browser = null;
let userId = null;
let n = 0;
const before = await listFolder();

// Long steps scroll inside the pop-up, so they are shot in a taller window.
const shot = async (name) => {
  const tall = /^(\d+-)?(fix|choose|settings)/.test(name) ? (name.startsWith("fix") ? 2500 : 1700) : 0;
  if (tall) await browser.viewport(1440, tall);
  await browser.sleep(600);
  const file = resolve(OUT, `${String(++n).padStart(2, "0")}-${name}.png`);
  await browser.screenshot(file);
  console.log(`saved ${file}`);
  if (tall) await browser.viewport(1440, 1000);
};
const heading = () => browser.evaluate(`document.querySelector('[role="dialog"] h3')?.textContent?.trim() ?? ""`);
// Click the first enabled button whose text matches, inside the pop-up.
const click = (pattern) =>
  browser.evaluate(`(() => {
    const re = new RegExp(${JSON.stringify(pattern)}, "i");
    const b = [...document.querySelectorAll('[role="dialog"] button')].find((x) => re.test(x.textContent.trim()) && !x.disabled);
    if (b) b.click();
    return Boolean(b);
  })()`);
const waitFor = async (expression, ms = 90000) => {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await browser.evaluate(expression)) return true;
    await browser.sleep(300);
  }
  return false;
};
// Type into a React-controlled textarea: the native setter, then an input event.
const fill = (selector, text) =>
  browser.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  })()`);

try {
  const { data, error } = await service.auth.admin.createUser({ email, email_confirm: true, password });
  if (error) throw new Error(error.message);
  userId = data.user.id;
  const { error: pe } = await service.from("profiles").insert({ email, id: userId, name: "Cospire Admin", org_id: ORG, role: "admin" });
  if (pe) throw new Error(pe.message);
  const jar = [];
  const ssr = createServerClient(URL_, PUB, { cookies: { getAll: () => [], setAll: (list) => jar.push(...list) } });
  const { error: se } = await ssr.auth.signInWithPassword({ email, password });
  if (se) throw new Error(se.message);

  browser = await launch({ port: 9335, profileRoot: "coverage/import-flow-shots" });
  await browser.viewport(1440, 1000);
  await browser.setCookies(BASE, jar.map((c) => `${c.name}=${c.value}`).join("; "));
  await browser.navigate(`${BASE}/admin/mocks?panel=import-paper`, BASE);
  await shot("choose-empty");

  const { root } = await browser.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await browser.send("DOM.querySelector", { nodeId: root.nodeId, selector: 'input[type="file"]' });
  await browser.send("DOM.setFileInputFiles", { files: [resolve(PAPER)], nodeId });
  if (!(await waitFor(`/pictures? taken out|No pictures in it|none of which/.test(document.querySelector('[role="dialog"]')?.textContent ?? "")`, 150000))) throw new Error("paper never loaded");
  await shot("load-paper-loaded");
  await click("^Continue$");
  if (!(await waitFor(`document.querySelectorAll('[role="dialog"] textarea').length > 0`, 30000))) throw new Error("no parts");
  await shot("copy-paste-parts");
  console.log("parts:", await browser.evaluate(`document.querySelectorAll('[role="dialog"] textarea').length`));

  // A cut-off answer in part 1 shows its error in place.
  await fill('[role="dialog"] textarea', answer.slice(0, Math.floor(answer.length * 0.3)));
  await browser.sleep(800);
  await shot("part-cut-off-error");

  // The rest of the flow on the same paper: the whole answer in the same box.
  if (!(await waitFor(`!!document.querySelector('[role="dialog"] textarea')`, 20000))) throw new Error("no paste box");
  await fill('[role="dialog"] textarea', answer);
  await browser.sleep(800);
  await shot("single-paste-read");
  await click("^Continue$");
  await waitFor(`!/Copy and paste/.test(document.querySelector('[role="dialog"] h3')?.textContent ?? "")`, 150000);
  await browser.sleep(1500);

  // Walk forward. A shot of each distinct kind of flagged question; never approve.
  const seen = new Map();
  let fixes = 0;
  let added = 0;
  let placedLoose = 0;
  for (let guard = 0; guard < 120; guard += 1) {
    const step = await heading();
    if (/approve/i.test(step)) { await shot("approve"); break; }
    if (/fix/i.test(step)) {
      const reason = await browser.evaluate(`document.querySelector('[role="dialog"] p[tabindex="-1"]')?.textContent ?? ""`);
      const kind = reason.replace(/^[^:]*:\s*/, "").replace(/Q\d+|\d+/g, "#").slice(0, 40);
      if (seen.size === 0) console.log("queue:", await browser.evaluate(`[...document.querySelectorAll('[role="dialog"] nav li')].map((li) => li.textContent).join(" | ")`));
      const times = seen.get(kind) ?? 0;
      if (times < 2 && fixes < 8) {
        seen.set(kind, times + 1);
        await shot(`fix-${++fixes}`);
        console.log(`fix kind: ${reason}`);
      }
      // A possible duplicate: say "a different question" for the first few, which
      // shows what that question still needs (a missing answer, a figure...).
      if (/Might be the same/.test(reason) && added < 5 && (await click("^A different (question|set): add it$"))) { added += 1; await browser.sleep(900); continue; }
      // A picture no question holds: place the first on the first question, mark the rest not needed.
      if (/was not placed on a question/.test(reason)) {
        if (placedLoose === 0) {
          await browser.evaluate(`(() => {
            const el = document.querySelector('[role="dialog"] select');
            Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(el, el.options[1].value);
            el.dispatchEvent(new Event("change", { bubbles: true }));
          })()`);
          await browser.sleep(400);
          await shot("fix-picture-chosen");
          placedLoose += 1;
          await click("^Place it$");
        } else await click("^Not needed$");
        await browser.sleep(700);
        continue;
      }
      if (/placed here by its position/.test(reason) && (await click("^Looks right$"))) { await browser.sleep(700); continue; }
      if (!(await click("^Leave it out$"))) break;
      await browser.sleep(700);
      continue;
    }
    if (/details/i.test(step)) {
      await shot("missing-details");
      await browser.evaluate(`(() => {
        const el = document.querySelector('[role="dialog"] input[type="number"]');
        if (el) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "1"); el.dispatchEvent(new Event("input", { bubbles: true })); }
      })()`);
      await click("^Continue$");
      await browser.sleep(900);
      continue;
    }
    await shot(step.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "") || "step");
    if (!(await click("^(Continue|Done|Next|Use these|Save)"))) break;
    await browser.sleep(900);
  }
} catch (error) {
  console.error(`stopped: ${error}`);
  if (browser) await shot("where-it-stopped").catch(() => {});
} finally {
  if (browser) await browser.close();
  if (userId) {
    const { count } = await service.from("question_imports").delete({ count: "exact" }).eq("created_by", userId);
    console.log(`removed ${count ?? 0} staged import rows`);
  }
  const added = [...(await listFolder())].filter((name) => !before.has(name)).map((name) => `${FOLDER}/${name}`);
  if (added.length) await service.storage.from("question-images").remove(added);
  if (userId) {
    await service.from("profiles").delete().eq("id", userId);
    await service.auth.admin.deleteUser(userId);
  }
  console.log(`removed ${added.length} pictures and the throwaway admin`);
}
