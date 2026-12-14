// Click-through audit of the app against the throwaway ui-audit fixture.
//
//   node --env-file=.env.local scripts/verify/ui-audit-fixture.mjs setup coverage/compare/state.json http://127.0.0.1:3090
//   node --env-file=.env.local scripts/verify/click-all.mjs coverage/compare/state.json [--no-forms] [--max=3]
//   node --env-file=.env.local scripts/verify/ui-audit-fixture.mjs teardown coverage/compare/state.json
//
// For admin, mentor and student: breadth-first crawl of every same-origin link
// in the role's area (each route pattern capped), then every form button
// submitted over HTTP on fixture-owned records. Output under coverage/compare/
// (gitignored): click-report.md, click-report.json, app/<role>/<slug>-{1440,390}.png.
// Rows the forms create that fixture teardown does not know about are deleted
// again in `finally`. It writes nothing outside the fixture's own records.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";

import { launch } from "./ui-audit-cdp.mjs";
import { freshCookies } from "./ui-audit-routes.mjs";

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const STATE = args.find((a) => !a.startsWith("--")) ?? "coverage/compare/state.json";
const CAP = Number(args.find((a) => a.startsWith("--max="))?.slice(6) ?? 3);
const OUT = "coverage/compare";
const state = JSON.parse(readFileSync(STATE, "utf8"));
const BASE = state.base;
const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const checkUsage = async () => {
  const { spawnSync } = await import("node:child_process");
  return spawnSync("node", ["scripts/check-usage.mjs"], { encoding: "utf8" }).status === 1;
};

// ---- What the fixture owns: every id a page or form may legitimately name.
const F = new Set();
const addAll = (v) => { if (Array.isArray(v)) v.forEach(addAll); else if (v && typeof v === "object") Object.values(v).forEach(addAll); else if (v != null && v !== "") F.add(String(v)); };
addAll(state.ids); addAll(state.made); Object.values(state.people).forEach((p) => F.add(p.id));
const ids = (t, q) => q.then(({ data }) => (data ?? []).forEach((r) => F.add(String(r.id))));
const courses = state.made.courses;
await ids("sections", service.from("sections").select("id").in("course_id", courses));
await ids("rounds", service.from("ars_rounds").select("id").in("course_id", courses));
await ids("subs", service.from("ars_submissions").select("id").in("student_id", Object.values(state.people).map((p) => p.id)));
await ids("attempts", service.from("attempts").select("id").in("mock_id", state.made.mocks));
await ids("mocksec", service.from("mock_sections").select("id").in("mock_id", state.made.mocks));
await ids("comps", service.from("ars_report_template_components").select("id").in("template_id", state.made.templates));
{ const { data: secs } = await service.from("sections").select("id").in("course_id", courses);
  await ids("items", service.from("curriculum_items").select("id").in("section_id", (secs ?? []).map((s) => s.id))); }

// ---- Snapshot of tables forms may add rows to, to delete leftovers at the end.
const WATCH = ["courses", "sections", "curriculum_items", "modules", "section_modules", "mocks", "questions", "question_sections", "documents", "ars_rounds", "ars_report_templates", "support_reports", "question_imports", "feedback_thoughts", "content_access", "ars_attempt_grants", "profiles", "mentor_assignments", "ars_submissions", "attempts"];
async function snapshot() {
  const out = {};
  for (const t of WATCH) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await service.from(t).select("*").range(from, from + 999);
      if (error) { out[t] = null; break; }
      rows.push(...data);
      if (data.length < 1000) { out[t] = rows; break; }
    }
  }
  return out;
}
const key = (r) => r.id ?? JSON.stringify(r);
const before = await snapshot();

// ---- Rules.
const AREA = { admin: "/admin", mentor: "/mentor", student: "/student" };
const HOME = { admin: "/admin", mentor: "/mentor", student: "/student" };
const FINITE = new Set(["tab", "view", "kind", "status", "filter", "type", "mode", "range", "step", "stage", "scope", "section", "group", "state", "show", "period", "sort", "round", "folder", "role"]);
const CHECK = new Set(["tab", "view", "kind", "item", "status", "filter", "type", "mode", "range", "step", "stage", "scope", "section", "group", "state", "show", "period", "folder", "role"]);
const SKIP_PATH = /\.(pdf|csv|xlsx?|zip|docx?|png|jpe?g|mp4)$|^\/api\/|^\/auth\/|^\/logout|signout|^\/feedback\/|^\/dashboard/;
const idLike = (s) => /^\d+$/.test(s) || /^[0-9a-f]{8}-[0-9a-f]{4}-/.test(s);
const pattern = (u) => {
  const p = u.pathname.split("/").map((s) => (idLike(s) ? ":id" : s)).join("/");
  const q = [...u.searchParams.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => (FINITE.has(k) ? `${k}=${v}` : k));
  return q.length ? `${p}?${q.join("&")}` : p;
};
const owned = (u) => u.pathname.split("/").filter(idLike).every((s) => F.has(s));
const slugOf = (u) => (u.pathname.replace(/^\//, "").replace(/\//g, "-") + (u.search ? `--${u.search.slice(1).replace(/[^a-z0-9=._-]+/gi, "_")}` : "")).slice(0, 120) || "home";

// Never submitted, with the reason. Matched on path, button text and field names.
function denied(page, f, btn) {
  const t = `${btn.text} ${btn.name}=${btn.value}`;
  if (/sign.?out|log.?out/i.test(t)) return "sign-out";
  if (f.fields.some((x) => x.type === "file")) return "file upload (storage/VdoCipher)";
  if (/^\/admin\/users\/(new|bulk)/.test(page) || /^\/login|^\/auth/.test(page)) return "sends email (user creation / bulk / login)";
  if (/invit|resend|reset.?password|send (an? )?(email|link|invite|reminder|mail)|e-?mail (the|a) |bulk|notify|csv/i.test(t)) return "sends email";
  if (/^\/admin\/videos|\/import|import-paper/.test(page) || /import|upload|extract|parse|gemini|vdocipher|add video|generate/i.test(t)) return "import / upload / AI or VdoCipher call";
  return null;
}
const DESTRUCTIVE = /delete|remove|archive|disable|revoke|deactivate|withdraw|discard|clear/i;

// ---- Page script, run in the browser: everything the crawl and checks need.
const PAGE = String.raw`(() => {
  const txt = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
  const nav = performance.getEntriesByType("navigation")[0];
  const sp = new URLSearchParams(location.search);
  const CUR = '[aria-current]:not([aria-current="false"]),[aria-selected="true"],[class*="--current"],[class*="--active"],.is-active,.active,[data-state="active"]';
  const cur = [...document.querySelectorAll(CUR)].map((e) => {
    const a = e.closest("a,button") ?? e.querySelector("a,button");
    return { cls: String(e.className).slice(0, 40), href: a?.getAttribute?.("href") ?? a?.getAttribute?.("formaction") ?? "", text: txt(e).slice(0, 50), btn: a?.tagName === "BUTTON" ? a.name + "=" + a.value : "" };
  });
  const controls = (k) => [...document.querySelectorAll("a[href],button[name]")].some((a) => { const h = a.getAttribute("href") ?? ""; return new RegExp("[?&]" + k + "=").test(h) || a.name === k; }) || !!document.querySelector('select[name="' + k + '"],input[name="' + k + '"]');
  const forms = [...document.forms].map((f) => {
    const label = (el) => (el.labels?.[0] ? txt(el.labels[0]) : el.getAttribute("aria-label") ?? el.placeholder ?? el.name);
    const fields = [...f.elements].filter((e) => e.name && !e.disabled && e.type !== "submit" && e.type !== "button" && e.type !== "reset" && e.type !== "image" && e.tagName !== "BUTTON" && e.tagName !== "FIELDSET").map((e) => ({
      name: e.name, tag: e.tagName.toLowerCase(), type: e.type, value: e.type === "select-multiple" ? "" : e.value, checked: e.checked, required: e.required, label: label(e),
      min: e.min, max: e.max, step: e.step, maxLength: e.maxLength > 0 ? e.maxLength : 0, pattern: e.pattern, hidden: e.type === "hidden",
      options: e.tagName === "SELECT" ? [...e.options].map((o) => ({ v: o.value, t: txt(o), sel: o.selected })) : undefined,
    }));
    const buttons = [...f.querySelectorAll("button, input[type=submit]")].filter((b) => b.type === "submit").map((b) => ({ name: b.name, value: b.value, text: txt(b) || b.value, formaction: b.getAttribute("formaction") ?? "", disabled: b.disabled }));
    return { action: f.getAttribute("action") ?? "", method: (f.getAttribute("method") ?? "post").toLowerCase(), fields, buttons };
  });
  return {
    path: location.pathname + location.search, status: nav?.responseStatus ?? 0, title: document.title,
    h1: txt(document.querySelector("h1")), h1n: document.querySelectorAll("h1").length,
    errorNotice: txt(document.querySelector(".notice--error,[role=alert]")).slice(0, 200),
    mainText: txt(document.querySelector("main") ?? document.body).slice(0, 160),
    current: cur, params: [...sp.entries()].filter(([k]) => ${JSON.stringify([...CHECK])}.includes(k)).map(([k, v]) => ({ k, v, controls: controls(k), select: !!document.querySelector('select[name="' + k + '"]') && [...document.querySelectorAll('select[name="' + k + '"]')].some((s) => s.value === v), input: [...document.querySelectorAll('input[name="' + k + '"]')].some((i) => i.value === v && (i.checked || i.type === "text" || i.type === "hidden")) })),
    links: [...document.querySelectorAll("a[href]")].map((a) => ({ href: a.getAttribute("href"), text: (txt(a) || a.getAttribute("aria-label") || "").slice(0, 60), dl: a.hasAttribute("download"), target: a.getAttribute("target") })),
    forms,
  };
})()`;
const OVERFLOW = String.raw`(() => ({ over: document.documentElement.scrollWidth - innerWidth, wide: [...document.querySelectorAll("main *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 3).map((e) => e.tagName.toLowerCase() + "." + String(e.className).split(" ")[0]) }))()`;

const norm = (s) => s.toLowerCase().replace(/[-_]+/g, " ").trim();
function landed(info) {
  const bad = [];
  for (const p of info.params) {
    const hit = info.current.some((c) => {
      if (c.href) { try { if (new URL(c.href, "http://x").searchParams.get(p.k) === p.v) return true; } catch { /* odd href */ } }
      if (c.btn === `${p.k}=${p.v}`) return true;
      return !c.href && !c.btn && norm(c.text).includes(norm(p.v));
    });
    if (hit || p.select || p.input) continue;
    if (p.controls) bad.push(`?${p.k}=${p.v} is not marked current (current: ${info.current.map((c) => c.text || c.href).slice(0, 4).join(" | ") || "nothing marked"})`);
  }
  return bad;
}

// ---- HTTP helpers for forms (no JavaScript, as the fixture drives them).
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const strip = (s) => decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const stamp = state.stamp;
function fill(f, btn) {
  const body = new FormData();
  const seen = new Set();
  const today = new Date(Date.now() + 7 * 864e5);
  for (const x of f.fields) {
    if (x.hidden) { body.append(x.name, x.value); continue; }
    if (x.type === "checkbox" || x.type === "radio") {
      if (x.checked) body.append(x.name, x.value);
      else if (x.required && !seen.has(x.name)) { body.append(x.name, x.value); seen.add(x.name); }
      continue;
    }
    if (x.tag === "select") {
      const idish = /id$/i.test(x.name) || x.options.some((o) => idLike(o.v));
      const ok = x.options.filter((o) => o.v !== "");
      const pick = idish ? ok.find((o) => F.has(o.v)) : (x.options.find((o) => o.sel && o.v !== "") ?? ok[0]);
      if (!pick) { if (x.required || idish) throw new Error(`no fixture-owned option for select ${x.name}`); continue; }
      body.append(x.name, pick.v);
      continue;
    }
    if (x.value !== "" && x.value != null) { body.append(x.name, x.value); continue; }
    if (!x.required && !/title|name|body|note|message|summary|description|reason|feedback|answer|text/i.test(x.name)) continue;
    let v = `Click audit ${x.label || x.name} ${stamp}`;
    if (x.type === "email" || /email/i.test(x.name)) v = state.people.student.email;
    else if (x.type === "number") v = String(Math.max(Number(x.min) || 0, 1));
    else if (x.type === "date") v = today.toISOString().slice(0, 10);
    else if (x.type === "datetime-local") v = today.toISOString().slice(0, 16);
    else if (x.type === "time") v = "10:00";
    else if (x.type === "url") v = "https://example.com/click-audit";
    else if (x.tag === "textarea") v = `Click audit plain-text entry for ${x.label || x.name}. It is a few sentences long so that length checks pass. ${stamp}`;
    if (x.maxLength) v = v.slice(0, x.maxLength);
    body.append(x.name, v);
  }
  if (btn.name) body.append(btn.name, btn.value);
  return body;
}
async function submit(role, page, f, btn) {
  const cookie = state.people[role].cookie;
  const target = new URL(btn.formaction || (f.action && !f.action.startsWith("javascript") ? f.action : page), BASE).href;
  const body = fill(f, btn);
  const r = await fetch(target, { body, headers: { cookie, origin: BASE }, method: "POST", redirect: "manual" });
  let html = await r.text();
  let loc = r.headers.get("location") ?? "";
  let status = r.status;
  for (let i = 0; i < 3 && loc && status >= 300 && status < 400; i += 1) {
    const g = await fetch(new URL(loc, BASE), { headers: { cookie }, redirect: "manual" });
    html = await g.text(); status = g.status;
    const next = g.headers.get("location");
    if (g.status < 300 || g.status >= 400 || !next) { if (g.status < 300) loc = loc; break; }
    loc = next;
  }
  const err = html.match(/class="[^"]*notice--error[^"]*"[^>]*>([\s\S]*?)<\/(?:div|p|section|aside)>/)?.[1];
  const ok = html.match(/class="[^"]*notice--success[^"]*"[^>]*>([\s\S]*?)<\/(?:div|p|section|aside)>/)?.[1];
  const warn = html.match(/class="[^"]*notice--warn[^"]*"[^>]*>([\s\S]*?)<\/(?:div|p|section|aside)>/)?.[1];
  const q = new URL(loc || target, BASE).searchParams;
  return { code: r.status, loc, finalStatus: status, err: err ? strip(err).slice(0, 160) : q.get("error") ? `?error=${q.get("error")}` : "", ok: ok ? strip(ok).slice(0, 160) : q.get("notice") ? `?notice=${q.get("notice")}` : "", warn: warn ? strip(warn).slice(0, 120) : "" };
}

// ---- Crawl.
const rows = [];
const pages = [];
const formRuns = [];
const skippedForms = [];
const formQueue = [];
let stopped = false;
await freshCookies(state);
const b = await launch({ port: 9340, profileRoot: OUT });
try {
  for (const role of (process.env.ROLES?.split(",") ?? ["admin", "mentor", "student", "anon"])) {
    if (stopped) break;
    mkdirSync(`${OUT}/app/${role}`, { recursive: true });
    if (role === "anon") await b.send("Network.clearBrowserCookies"); else await b.setCookies(BASE, state.people[role].cookie);
    const start = role === "anon" ? ["/login", "/login/reset"] : [HOME[role]];
    const queue = start.map((p) => ({ url: new URL(p, BASE), from: "(start)", text: "start" }));
    const seen = new Set();
    const count = new Map();
    const linkRows = new Map();
    const addRow = (page, target, text, result, reason) => {
      const k = `${role} ${target}`;
      const r = linkRows.get(k);
      if (r) { r.sources += 1; return; }
      linkRows.set(k, { kind: "link", role, page, target, text, result, reason, sources: 1 });
    };
    while (queue.length) {
      if (pages.length % 25 === 24 && await checkUsage()) { stopped = true; break; }
      const i = Math.max(0, queue.findIndex((x) => owned(x.url)));
      const { url, from, text } = queue.splice(i, 1)[0];
      const href = url.pathname + url.search;
      if (seen.has(href)) continue;
      seen.add(href);
      const pat = pattern(url);
      const n = (count.get(pat) ?? 0) + 1;
      count.set(pat, n);
      if (n > CAP) { addRow(from, href, text, "skipped", `pattern cap (${CAP}): ${pat}`); continue; }
      await b.viewport(1440, 900);
      const mark = b.problems.length;
      await b.navigate(`${BASE}${href}`, BASE);
      const info = await b.evaluate(PAGE);
      const slug = slugOf(url);
      await b.screenshot(`${OUT}/app/${role}/${slug}-1440.png`);
      await b.viewport(390, 844, true);
      await sleep(350);
      const ov = await b.evaluate(OVERFLOW);
      await b.screenshot(`${OUT}/app/${role}/${slug}-390.png`);
      const problems = b.problems.slice(mark).filter((p) => !/favicon/.test(p.text));
      const finalUrl = new URL(info.path, BASE);
      const fails = [];
      if (info.status >= 400) fails.push(`HTTP ${info.status}`);
      if (/^(Page not found|Something went wrong|404)$/i.test(info.h1) || /application error|this page could not be found/i.test(info.mainText)) fails.push(`error page: "${info.h1}"`);
      if (finalUrl.pathname !== url.pathname && role !== "anon") fails.push(`redirected to ${info.path}`);
      for (const m of landed(info)) fails.push(m);
      if (info.errorNotice && /error/i.test(info.path)) fails.push(`error notice: ${info.errorNotice}`);
      if (info.h1n !== 1) fails.push(`${info.h1n} h1 elements`);
      const consoleErrs = problems.filter((p) => p.kind.startsWith("console.error") || p.kind === "exception" || p.kind === "log" || p.kind === "failed" || p.kind.startsWith("http"));
      if (consoleErrs.length) fails.push(`${consoleErrs.length} console/network problems: ${consoleErrs.slice(0, 3).map((p) => `${p.kind} ${p.text.slice(0, 90)}`).join(" ; ")}`);
      if (ov.over > 1) fails.push(`horizontal overflow ${ov.over}px at 390 (${ov.wide.join(", ")})`);
      pages.push({ role, path: href, status: info.status, h1: info.h1, fails, problems: problems.map((p) => `${p.kind} ${p.text}`).slice(0, 8), overflow: ov.over, shots: `app/${role}/${slug}-{1440,390}.png`, owned: owned(url) });
      addRow(from, href, text, fails.length ? "FAIL" : "ok", fails.join(" | "));
      console.error(`${role.padEnd(7)} ${href.slice(0, 70).padEnd(70)} ${info.status} ${fails.length ? "FAIL " + fails[0].slice(0, 60) : "ok"}`);
      // Links.
      for (const l of info.links) {
        let u;
        try { u = new URL(l.href, url); } catch { addRow(href, l.href, l.text, "skipped", "unparseable href"); continue; }
        u.hash = "";
        const t = u.pathname + u.search;
        if (u.origin !== new URL(BASE).origin) { addRow(href, l.href, l.text, "skipped", "external"); continue; }
        if (l.dl || SKIP_PATH.test(u.pathname)) { addRow(href, t, l.text, "skipped", "download / api / auth route"); continue; }
        const inArea = role === "anon" ? /^\/login/.test(u.pathname) : u.pathname === AREA[role] || u.pathname.startsWith(`${AREA[role]}/`) || u.pathname === "/login";
        if (!inArea) { addRow(href, t, l.text, "skipped", "outside the role's area"); continue; }
        if (u.pathname === "/login" && role !== "anon") { addRow(href, t, l.text, "skipped", "login page (covered under anon)"); continue; }
        if (!seen.has(t)) queue.push({ url: u, from: href, text: l.text });
        else addRow(href, t, l.text, "ok", "already visited");
      }
      // Forms: GET forms join the crawl; the rest wait for the submission pass.
      info.forms.forEach((f, idx) => {
        if (f.method === "get") {
          const u = new URL(f.action || href, url);
          for (const x of f.fields) { if (x.hidden || x.value) u.searchParams.set(x.name, x.value); else if (x.tag === "select") { const o = x.options.find((o) => o.v); if (o) u.searchParams.set(x.name, o.v); } else if (x.type === "text" || x.type === "search") u.searchParams.set(x.name, "a"); }
          if (!seen.has(u.pathname + u.search)) queue.push({ url: u, from: href, text: "GET form" });
        } else if (role !== "anon") formQueue.push({ role, page: href, idx, f, owned: owned(url) });
      });
    }
    for (const r of linkRows.values()) {
      // A link row inherits its target page's verdict when the target was visited.
      const p = pages.find((x) => x.role === role && x.path === r.target);
      if (p && r.result === "ok" && r.reason === "already visited") { r.result = p.fails.length ? "FAIL" : "ok"; r.reason = p.fails.join(" | "); }
      rows.push(r);
    }
  }

  writeFileSync(`${OUT}/forms-inventory.json`, JSON.stringify(formQueue.map((q) => ({ role: q.role, page: q.page, owned: q.owned, buttons: q.f.buttons.map((x) => x.text), fields: q.f.fields.filter((x) => !x.hidden || !/^\$ACTION/.test(x.name)).map((x) => x.name + ":" + x.type + (x.required ? "*" : "") + (x.hidden ? "=" + x.value : "")) })), null, 1));
  // ---- Forms: non-destructive first, destructive last.
  if (!flag("no-forms") && !stopped) {
    const done = new Set();
    const queueSorted = [...formQueue].sort((a, c) => a.f.buttons.some((x) => DESTRUCTIVE.test(x.text)) - c.f.buttons.some((x) => DESTRUCTIVE.test(x.text)));
    for (const fq of queueSorted) {
      for (const btn of fq.f.buttons) {
        const label = `${fq.page} [${btn.text || btn.name}]`;
        const sig = `${fq.role} ${fq.page.split("?")[0].replace(/\d+/g, ":id")} ${btn.text}|${btn.name}=${btn.value}|${fq.f.fields.map((x) => x.name).join(",")}`;
        const skip = (reason) => skippedForms.push({ kind: "form", role: fq.role, page: fq.page, target: btn.text || btn.name, result: "skipped", reason });
        if (btn.disabled) { skip("button disabled"); continue; }
        const why = denied(fq.page.split("?")[0], fq.f, btn);
        if (why) { skip(why); continue; }
        if (!fq.owned) { skip("page names records the fixture did not create"); continue; }
        const foreign = fq.f.fields.find((x) => x.hidden && (/(^|_)id$|Id$/.test(x.name) || x.name === "id") && x.value && !F.has(x.value));
        if (foreign) { skip(`hidden ${foreign.name}=${foreign.value} is not fixture-owned`); continue; }
        if (done.has(sig)) { skip("same form already submitted on a sibling page"); continue; }
        done.add(sig);
        try {
          const r = await submit(fq.role, fq.page, fq.f, btn);
          const bad = r.code >= 400 || r.finalStatus >= 400 || r.err;
          formRuns.push({ kind: "form", role: fq.role, page: fq.page, target: btn.text || btn.name, result: bad ? "FAIL" : "ok", reason: bad ? `${r.code}/${r.finalStatus} ${r.err}`.trim() : (r.ok || r.warn || (r.loc ? `redirect ${r.loc}` : "no notice")), detail: r });
          console.error(`FORM ${label} -> ${bad ? "FAIL " + r.err : "ok " + (r.ok || r.loc)}`);
        } catch (e) { skip(`could not fill: ${e.message}`); }
        await sleep(150);
      }
    }
  }
} finally {
  await b.close();
  // ---- Delete rows the forms created that fixture teardown would not know about.
  const after = await snapshot();
  const leftovers = [];
  for (const t of WATCH) {
    if (!before[t] || !after[t]) continue;
    const had = new Set(before[t].map(key));
    const fresh = after[t].filter((r) => !had.has(key(r)));
    if (fresh.length) leftovers.push([t, fresh]);
  }
  const order = ["support_reports", "feedback_thoughts", "question_imports", "section_modules", "curriculum_items", "sections", "ars_rounds", "ars_report_templates", "content_access", "ars_attempt_grants", "ars_submissions", "mentor_assignments", "courses", "modules", "mock_questions", "mocks", "questions", "question_sections", "documents"];
  const removed = [];
  for (let pass = 0; pass < 3; pass += 1) {
    for (const t of order) {
      const rows_ = leftovers.find(([n]) => n === t)?.[1];
      if (!rows_) continue;
      for (const r of rows_.filter((x) => !x.gone).sort((a, c) => (c.parent_id ? 1 : 0) - (a.parent_id ? 1 : 0))) {
        const q = r.id != null ? service.from(t).delete().eq("id", r.id) : service.from(t).delete().match(r);
        const { error } = await q;
        if (!error) { r.gone = true; removed.push(`${t}:${r.id ?? "row"}`); }
      }
    }
  }
  const stuck = leftovers.flatMap(([t, rs]) => rs.filter((r) => !r.gone).map((r) => `${t}:${r.id ?? JSON.stringify(r).slice(0, 80)}`));
  console.error(`leftover rows deleted: ${removed.length}; not deletable (teardown may cover): ${stuck.length} ${stuck.join(", ")}`);
  formRuns.leftovers = { removed, stuck };
}

// ---- Report.
const allRows = [...rows, ...formRuns, ...skippedForms];
const tally = (rs, k) => rs.filter((r) => r.result === k).length;
const summary = {
  pagesCrawled: pages.length, pagesFailed: pages.filter((p) => p.fails.length).length,
  linksChecked: rows.length, linksFailed: tally(rows, "FAIL"), linksSkipped: tally(rows, "skipped"),
  formsSubmitted: formRuns.length, formsFailed: tally(formRuns, "FAIL"), formsSkipped: skippedForms.length,
  leftovers: formRuns.leftovers, stoppedForUsage: stopped,
};
writeFileSync(`${OUT}/click-report.json`, JSON.stringify({ summary, pages, rows: allRows }, null, 2));
const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const md = [
  "# Click report", "", "```json", JSON.stringify(summary, null, 2), "```", "",
  "## Pages", "", "| role | page | status | h1 | result |", "|---|---|---|---|---|",
  ...pages.map((p) => `| ${p.role} | ${esc(p.path)} | ${p.status} | ${esc(p.h1)} | ${p.fails.length ? "FAIL: " + esc(p.fails.join(" ; ")) : "ok"} |`),
  "", "## Links and forms", "", "| role | page | target | result | reason |", "|---|---|---|---|---|",
  ...allRows.map((r) => `| ${r.role} | ${esc(r.page)} | ${r.kind === "form" ? "FORM " : ""}${esc(r.target)}${r.text ? ` (${esc(r.text)})` : ""}${r.sources > 1 ? ` x${r.sources}` : ""} | ${r.result} | ${esc(r.reason)} |`),
].join("\n");
writeFileSync(`${OUT}/click-report.md`, md);
console.log(JSON.stringify(summary, null, 2));
