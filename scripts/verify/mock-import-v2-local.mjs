import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const app = new URL(process.argv[2] ?? "http://127.0.0.1:3172");
const api = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
const local = (url) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
assert(local(app) && local(api), "This probe only writes to a local development stack.");

const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const service = createClient(api.href, process.env.SUPABASE_SECRET_KEY);
const cookies = new Map();
const admin = createServerClient(api.href, publishable, {
  cookies: {
    getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
    setAll: (entries) => entries.forEach(({ name, value }) => cookies.set(name, value)),
  },
});

function checked({ data, error }) {
  assert.ifError(error);
  return data;
}

const stamp = randomUUID();
const email = `import-v2-${stamp}@example.test`;
const password = randomUUID();
const { user } = checked(await service.auth.admin.createUser({ email, password, email_confirm: true }));
assert.match(user.id, /^[0-9a-f-]{36}$/i);
execFileSync("docker", ["exec", "-i", "supabase_db_cospire", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1"], {
  input: `insert into public.profiles(id,email,name,org_id,role) values ('${user.id}','${email}','Local import verifier',1,'admin');`,
});
checked(await admin.auth.signInWithPassword({ email, password }));
const section = checked(await admin.from("question_sections").insert({ org_id: 1, name: `Probe ${stamp}` }).select("name").single());
const cookie = [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
const path = "/admin/mocks?panel=import-paper-v2";
const page = await fetch(new URL(path, app), { headers: { cookie }, redirect: "manual" });
assert.equal(page.status, 200);
assert.match(await page.text(), /Import paper V2/);

const require = createRequire(import.meta.url);
const { encodeReply } = require("next/dist/compiled/react-server-dom-webpack/client.node");
const manifest = JSON.parse(readFileSync(new URL("../../.next/server/server-reference-manifest.json", import.meta.url), "utf8"));

async function action(name, args) {
  const entry = Object.entries(manifest.node).find(([, value]) => value.exportedName === name);
  assert(entry, `Missing server action ${name}`);
  const response = await fetch(new URL(path, app), {
    method: "POST",
    headers: { cookie, "next-action": entry[0], accept: "text/x-component", origin: app.origin },
    body: await encodeReply(args),
  });
  assert.equal(response.status, 200);
  const lines = (await response.text()).split("\n");
  const result = lines.find((line) => /^\w+:\{"ok":|^\w+:\{"(?:approved|error|batch)":/.test(line));
  assert(result, `${name} returned no result`);
  return JSON.parse(result.slice(result.indexOf(":") + 1));
}

const form = new FormData();
const title = `V2 draft probe ${stamp}`;
form.set("documentName", title);
form.set("pasted", JSON.stringify({
  questions: [
    { type: "mcq", section: section.name, difficulty: "easy", topic: "Arithmetic", question: `What is 12 + 9? ${stamp}`, options: ["20", "21", "22"], answer: "B", marks: 3, solution: "12 + 9 = 21." },
    { type: "tita", section: section.name, difficulty: "easy", topic: "Arithmetic", question: `What is 8 squared? ${stamp}`, answer: "64", marks: 2 },
  ],
}));
const staged = await action("stagePaperAction", [form]);
assert.equal(staged.ok, true, staged.error);
const { batch } = staged;
assert.equal(batch.items.length, 2);
const input = { batchId: batch.batchId, newSections: [], items: batch.items.map(({ position, parsed }) => ({ position, parsed, decision: { kind: "add" } })) };
const settings = {
  title, durationMinutes: "45", maxAttempts: "1", negativeMarking: "0.5", negativeTypes: ["mcq"],
  allowMobile: true, instructions: "", proctoring: false, sectional: false, sectionMinutes: {},
};
const empty = await action("approveMockPaperAction", [{
  ...input, items: input.items.map((item) => ({ ...item, skipped: true })),
}, settings, true]);
assert.equal(empty.ok, false);
const pending = checked(await admin.from("question_imports").select("status").eq("batch_id", batch.batchId));
assert(pending.length === 2 && pending.every((row) => row.status === "pending_review"), "Empty save changed staged rows.");
const saved = await action("approveMockPaperAction", [input, settings, true]);
assert.equal(saved.ok, true, saved.error);
const retries = await Promise.all(Array.from({ length: 2 }, () =>
  action("approveMockPaperAction", [input, { ...settings, title: `${title} changed` }, true])));
assert(retries.every((retry) => retry.ok && retry.mockId === saved.mockId), "Concurrent retries returned a different draft.");
const drafts = checked(await admin.from("mocks").select("id,title,status,negative_marking,negative_marking_types").eq("import_batch_id", batch.batchId));
assert.equal(drafts.length, 1);
assert.equal(drafts[0].title, title);
assert.equal(drafts[0].status, "draft");
assert.equal(Number(drafts[0].negative_marking), 0.5);
assert.deepEqual(drafts[0].negative_marking_types, ["mcq"]);
const questions = checked(await admin.from("mock_questions").select("sort_order,questions(marks)").eq("mock_id", saved.mockId).order("sort_order"));
assert.deepEqual(questions.map(({ questions: question }) => Number(question.marks)), [3, 2]);
console.log("V2 route, staging, empty-save protection, draft save, concurrent retries and stored scoring settings passed.");

// ---- A grouped paper: structure edits, an interrupted save, two first saves
// at once, and a student attempt scored on the draft it made.
const grouped = new FormData();
const groupedTitle = `V2 grouped probe ${stamp}`;
grouped.set("documentName", groupedTitle);
const mcq = (question, answer, marks) => ({ type: "mcq", section: section.name, difficulty: "easy", topic: "Arithmetic", question: `${question} ${stamp}`, options: ["10", "20", "30", "40"], answer, marks });
grouped.set("pasted", JSON.stringify({ questions: [
  mcq("Which is twenty?", "B", 3),                                        // 0
  { type: "di set", section: section.name, topic: "Tables", difficulty: "medium", passage: `Sales table ${stamp}: 10, 20, 30.`, questions: [
    { type: "mcq", question: `Smallest sale? ${stamp}`, options: ["10", "20", "30", "40"], answer: "A", marks: 2 }, // 2
    { type: "tita", question: `Sum of sales? ${stamp}`, answer: "60", marks: 2 },                                    // 3
  ] },                                                                     // 1
  { type: "tita", section: section.name, difficulty: "easy", topic: "Tables", question: `Largest sale? ${stamp}`, answer: "30", marks: 1 }, // 4
  mcq("Which is forty?", "D", 3),                                         // 5
] }));
const stagedB = await action("stagePaperAction", [grouped]);
assert.equal(stagedB.ok, true, stagedB.error);
const itemsB = stagedB.batch.items;
assert.deepEqual(itemsB.map((item) => item.parsed.parentPosition), [null, null, 1, 1, null, null]);
const edited = itemsB.map(({ position, parsed }) => ({
  position, decision: { kind: "add" },
  parsed: position === 3 ? { ...parsed, parentPosition: null } : position === 4 ? { ...parsed, parentPosition: 1 } : parsed,
}));
const inputB = { batchId: stagedB.batch.batchId, newSections: [], items: edited };
const settingsB = { ...settings, title: groupedTitle, order: [5, 0, 1, 3] };

// Interrupted: the rows are approved, the draft never made.
const approvedOnly = await action("approvePaperAction", [inputB]);
assert.equal(approvedOnly.ok, true, JSON.stringify(approvedOnly));
assert.equal(checked(await admin.from("mocks").select("id").eq("import_batch_id", stagedB.batch.batchId)).length, 0);
// Then two first saves of the draft at once.
const firstSaves = await Promise.all([1, 2].map(() => action("approveMockPaperAction", [inputB, settingsB, true])));
assert(firstSaves.every((save) => save.ok), JSON.stringify(firstSaves));
assert.equal(firstSaves[0].mockId, firstSaves[1].mockId, "Two first saves made two drafts.");
const mockB = firstSaves[0].mockId;
assert.equal(checked(await admin.from("mocks").select("id").eq("import_batch_id", stagedB.batch.batchId)).length, 1);
const rowsB = checked(await admin.from("question_imports").select("position,question_id,status").eq("batch_id", stagedB.batch.batchId).order("position"));
assert(rowsB.every((row) => row.status === "approved"), "A row was left undecided.");
const idAt = Object.fromEntries(rowsB.map((row) => [row.position, row.question_id]));
assert.equal(new Set(rowsB.map((row) => row.question_id)).size, rowsB.length, "A question was added to the bank twice.");
const parents = Object.fromEntries(checked(await admin.from("questions").select("id,parent_id").in("id", Object.values(idAt))).map((row) => [row.id, row.parent_id]));
assert.equal(parents[idAt[3]], null, "The question taken out of the set is still in it.");
assert.equal(parents[idAt[4]], idAt[1], "The question added to the set is not in it.");
const orderB = checked(await admin.from("mock_questions").select("question_id,sort_order").eq("mock_id", mockB).order("sort_order")).map((row) => row.question_id);
assert.deepEqual(orderB, [idAt[5], idAt[0], idAt[1], idAt[2], idAt[4], idAt[3]], "The saved order is not the admin's order.");

// A student sits it: right 3, wrong MCQ -0.5, right 2, right 1 (TITA), one left blank.
checked(await admin.from("mocks").update({ status: "published" }).eq("id", mockB));
const studentEmail = `import-v2-student-${stamp}@example.test`;
const { user: student } = checked(await service.auth.admin.createUser({ email: studentEmail, password, email_confirm: true }));
execFileSync("docker", ["exec", "-i", "supabase_db_cospire", "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1"], {
  input: `insert into public.profiles(id,email,name,org_id,role) values ('${student.id}','${studentEmail}','Local import student',1,'student');`,
});
checked(await admin.from("content_access").insert({ org_id: 1, granted_by: user.id, student_id: student.id, resource_type: "mock", resource_id: mockB }));
const studentCookies = new Map();
const studentClient = createServerClient(api.href, publishable, {
  cookies: {
    getAll: () => [...studentCookies].map(([name, value]) => ({ name, value })),
    setAll: (entries) => entries.forEach(({ name, value }) => studentCookies.set(name, value)),
  },
});
checked(await studentClient.auth.signInWithPassword({ email: studentEmail, password }));
const studentCookie = () => [...studentCookies].map(([name, value]) => `${name}=${value}`).join("; ");
async function studentCall(name, args, at) {
  // A dev server compiles a page, and its actions, on first visit.
  await fetch(new URL(at, app), { headers: { cookie: studentCookie() }, redirect: "manual" });
  const current = JSON.parse(readFileSync(new URL("../../.next/server/server-reference-manifest.json", import.meta.url), "utf8"));
  const entry = Object.entries(current.node).find(([, value]) => value.exportedName === name);
  assert(entry, `Missing server action ${name}`);
  const response = await fetch(new URL(at, app), {
    method: "POST", redirect: "manual",
    headers: { cookie: studentCookie(), "next-action": entry[0], accept: "text/x-component", origin: app.origin },
    body: await encodeReply(args),
  });
  if (response.status >= 400) console.error(name, response.status, (await response.clone().text()).slice(0, 600));
  assert(response.status < 400, `${name} answered ${response.status}`);
  return response.text();
}
const start = new FormData();
start.set("mockId", String(mockB));
await studentCall("startAttemptAction", [start], `/student/mocks/${mockB}/start`);
const [attempt] = checked(await admin.from("attempts").select("id,status").eq("mock_id", mockB).eq("student_id", student.id));
assert.equal(attempt?.status, "in_progress", "The attempt did not start.");
const optionId = async (id, text) => checked(await admin.from("questions").select("options").eq("id", id).single()).options.find((option) => option.text === text).id;
const answers = [[idAt[5], [await optionId(idAt[5], "40")]], [idAt[0], [await optionId(idAt[0], "30")]], [idAt[2], [await optionId(idAt[2], "10")]], [idAt[4], ["30"]]];
for (const [questionId, values] of answers) {
  const saved = await studentCall("saveResponseAction", [attempt.id, questionId, values, false], `/student/attempts/${attempt.id}`);
  assert.match(saved, /"ok":true/, `Answer to ${questionId} was not saved: ${saved}`);
}
const submit = new FormData();
submit.set("attemptId", String(attempt.id));
await studentCall("submitAttemptAction", [submit], `/student/attempts/${attempt.id}`);
const scored = checked(await admin.from("attempts").select("status,score").eq("id", attempt.id).single());
assert.equal(scored.status, "submitted");
assert.equal(Number(scored.score), 5.5, `Expected 3 - 0.5 + 2 + 1 = 5.5, got ${scored.score}`);
console.log("Grouped paper: set edits, custom order, interrupted save, two first saves and a scored student attempt (5.5) passed.");
