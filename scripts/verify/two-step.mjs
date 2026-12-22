// Two-step login for admins, end to end in headless Chrome: set-up, a wrong
// code, sign-in again, a password reset, and a password-only session refused by
// the database. Creates a throwaway admin and student and deletes them.
//
// Start the build under test with ADMIN_TWO_STEP=on.
// node --env-file=.env.local scripts/verify/two-step.mjs <baseUrl> <screenshotDir>
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { createClient } from "@supabase/supabase-js";

import { launch } from "./ui-audit-cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:3090";
const OUT = process.argv[3] ?? "coverage/two-step";
const [url, publishable, secretKey] = [process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, process.env.SUPABASE_SECRET_KEY];
const service = createClient(url, secretKey, { auth: { persistSession: false } });
const password = `Two${randomUUID()}`;
const people = [];
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}`); if (!ok) failed += 1; };

function totp(secret) {
  const bits = [...secret].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => Number.parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1e6).padStart(6, "0");
}
async function person(role) {
  const email = `twostep.${role}.${randomUUID().slice(0, 8)}@example.com`;
  const { data, error } = await service.auth.admin.createUser({ email, email_confirm: true, password });
  if (error) throw error;
  people.push(data.user.id);
  const { error: profileError } = await service.from("profiles").insert({ email, id: data.user.id, name: `Two-step ${role}`, org_id: 1, role });
  if (profileError) throw profileError;
  return email;
}

mkdirSync(OUT, { recursive: true });
const chrome = await launch({ port: 9377, profileRoot: OUT });
const go = async (path) => { await chrome.send("Page.navigate", { url: BASE + path }); await chrome.sleep(400); await chrome.idle(BASE); };
const path = () => chrome.evaluate("location.pathname");
const until = async (want) => { for (let i = 0; i < 60; i += 1) { if ((await path()) === want) return true; await chrome.sleep(250); } console.log("  at", await path()); return false; };
const waitFor = async (js) => { for (let i = 0; i < 60; i += 1) { if (await chrome.evaluate(js)) return true; await chrome.sleep(250); } return false; };
const submit = (fields) => chrome.evaluate(`(() => { const f = ${JSON.stringify(fields)}; let form; for (const [k, v] of Object.entries(f)) { const el = document.querySelector('[name="' + k + '"]:not([type=hidden])'); el.value = v; form = el.form; } form.requestSubmit(); })()`);
const shot = async (name) => writeFileSync(join(OUT, `${name}.png`), Buffer.from((await chrome.send("Page.captureScreenshot")).data, "base64"));
const signIn = async (email, pass = password) => { await chrome.send("Network.clearBrowserCookies"); await go("/login"); await submit({ email, password: pass }); };

try {
  await chrome.viewport(1280, 800);
  const email = await person("admin");
  const student = await person("student");

  await signIn(student);
  check(await until("/student"), "a student signs in with a password alone");

  await signIn(email);
  check(await until("/auth/two-step"), "an admin is sent to set up two-step login");
  await go("/admin/users");
  check((await path()) === "/auth/two-step", "no admin screen opens before that");
  await chrome.evaluate(`[...document.querySelectorAll("button")].find((b) => b.textContent === "Set it up").click()`);
  check(await waitFor(`!!document.querySelector("code") && document.querySelector('img[alt^="QR"]').naturalWidth > 0`), "the QR code and key are shown");
  const secret = await chrome.evaluate(`document.querySelector("code").textContent`);
  await shot("setup");
  await submit({ code: "000000" });
  check(await waitFor(`!!document.querySelector(".form-error") && !!document.querySelector("code")`), "a wrong code is refused and the QR code stays");
  await submit({ code: totp(secret) });
  check(await until("/admin"), "the right code opens the admin home");

  await signIn(email);
  check(await until("/auth/two-step") && await waitFor(`document.querySelector("h1").textContent === "Enter your code"`), "the next sign-in asks for the code");
  await shot("code");

  const direct = createClient(url, publishable, { auth: { persistSession: false } });
  await direct.auth.signInWithPassword({ email, password });
  const { data: seen } = await direct.from("profiles").select("id");
  check(seen?.length === 1, "the database shows a password-only admin session no one else's profile");
  const { data: videos } = await direct.from("videos").select("id").limit(1);
  check(videos?.length === 0, "and no library content");
  const { error: changed } = await direct.auth.updateUser({ password: `New${randomUUID()}` });
  check(changed !== null, "and it cannot change the password");

  await submit({ code: totp(secret) });
  check(await until("/admin"), "the code opens the admin home again");

  await chrome.send("Network.clearBrowserCookies");
  const { data: link } = await service.auth.admin.generateLink({ email, type: "recovery" });
  await go(`/auth/confirm?token_hash=${link.properties.hashed_token}&type=recovery`);
  await chrome.evaluate(`document.querySelector("form").requestSubmit()`);
  check(await until("/auth/two-step"), "a reset link still asks for the code");
  await waitFor(`!!document.querySelector('[name="code"]')`);
  await submit({ code: totp(secret) });
  check(await until("/auth/set-password"), "then lets the password be set");
  const fresh = `Two${randomUUID()}`;
  await waitFor(`!!document.querySelector('[name="repeat"]')`);
  await submit({ password: fresh, repeat: fresh });
  check(await until("/admin"), "and the new password is saved");
} finally {
  await chrome.close();
  for (const id of people) { const { error } = await service.auth.admin.deleteUser(id); if (error) console.log("NOT DELETED", id, error.message); }
}
console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
