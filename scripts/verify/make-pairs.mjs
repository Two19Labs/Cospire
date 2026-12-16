// Writes coverage/compare/pairs.md: each prototype v9 screen beside the app
// route(s) that implement it, with both screenshot sets. Run after click-all.mjs
// and shoot-prototype.mjs:  node scripts/verify/make-pairs.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = "coverage/compare";
const pages = JSON.parse(readFileSync(`${OUT}/click-report.json`, "utf8")).pages;
const v9 = new Set(readdirSync(`${OUT}/v9`).filter((f) => f.endsWith("-1440.png") && !f.includes("--")).map((f) => f.slice(0, -9)));
// v9 id -> our route patterns (from the design brief). `:id` is any number.
const MAP = {
  "s-home": ["/student"], "s-courses": ["/student/programmes"], "s-explore": ["/student/explore"], "s-course": ["/student/programmes/:id"],
  "s-module": ["/student/programmes/:id/modules/:id"], "s-reading": ["/student/programmes/:id/items/:id"], "s-video": ["/student/programmes/:id/items/:id"],
  "s-pdf": ["/student/programmes/:id/items/:id"], "s-ars": ["/student/ars"], "s-ars-mu": ["/student/ars/:id"], "s-ars-mesa": ["/student/ars/:id"],
  "s-ars-ashoka": ["/student/ars/:id"], "s-sop": ["/student/ars/:id"], "s-report": ["/student/reports/:id"], "s-mocks": ["/student/mocks"],
  "s-instr": ["/student/mocks/:id"], "s-exam": ["/student/mocks/:id/start", "/student/attempts/:id"],
  "s-result": ["/student/attempts/:id", "/student/analytics/attempts/:id"], "s-analytics": ["/student/analytics", "/mentor/analytics", "/admin/analytics"],
  "s-docs": ["/student/documents"], "s-doc": ["/student/documents/:id"], "s-help": ["/student/help"],
  "m-inbox": ["/mentor"], "m-students": ["/mentor/students"], "m-student": ["/mentor/students/:id"], "m-reports": ["/mentor/reports"],
  "m-report": ["/mentor/reports/:id"], "m-questions": ["/mentor/questions", "/mentor/questions/:id", "/mentor/questions/new"], "m-help": ["/mentor/help"],
  "a-inbox": ["/admin"], "a-courses": ["/admin/courses"], "a-course": ["/admin/courses/:id"], "a-delete": ["/admin/delete", "/admin/delete/:x/:id"],
  "a-modules": ["/admin/modules"], "a-module": ["/admin/modules/:id"], "a-videos": ["/admin/videos", "/admin/videos/:id"], "a-docs": ["/admin/documents", "/admin/documents/:id"],
  "a-questions": ["/admin/questions"], "a-question": ["/admin/questions/:id", "/admin/questions/new"],
  "a-import": ["/admin/questions/import", "/admin/questions/import/:id", "/admin/questions/sections", "/admin/mocks/import", "/admin/mocks/import-paper"],
  "a-mocks": ["/admin/mocks"], "a-mock": ["/admin/mocks/:id", "/admin/mocks/new"], "a-ars": ["/admin/ars"], "a-ars-mu": ["/admin/ars/:id", "/admin/ars/:id/import"],
  "a-round": ["/admin/ars/:id/rounds/:id"], "a-subs": ["/admin/ars-submissions", "/admin/ars-submissions/:id"], "a-templates": ["/admin/report-templates"],
  "a-template": ["/admin/report-templates/:id", "/admin/report-templates/import"], "a-users": ["/admin/users", "/admin/users/new", "/admin/users/bulk"],
  "a-activity": ["/admin/activity"], "a-support": ["/admin/support"], "a-analytics": ["/admin/analytics", "/admin/analytics/mocks/:id", "/admin/analytics/students/:id", "/admin/analytics/attempts/:id"],
  signin: ["/login"], reset: ["/login/reset"], "set-password": ["/auth/set-password"],
};
const re = (p) => new RegExp(`^${p.replace(/:id/g, "\\d+|[0-9a-f-]{36}").replace(/:x/g, "[a-z-]+").replace(/\//g, "\\/")}$`.replace(/\\d\+\|\[0-9a-f-\]\{36\}/g, "(?:\\d+|[0-9a-f-]{36})"));
const shot = (p) => `${p.shots.replace("{1440,390}", "1440")}`;
const used = new Set();
const lines = ["# v9 to app pairing", "", "| v9 id | v9 screenshot | our route(s) | our screenshots (role/slug) |", "|---|---|---|---|"];
const acts = readdirSync(`${OUT}/v9`).filter((f) => f.includes("--"));
for (const id of [...v9].sort()) {
  const hits = pages.filter((p) => (MAP[id] ?? []).some((m) => re(m).test(p.path.split("?")[0])));
  hits.forEach((p) => used.add(`${p.role} ${p.path}`));
  const extra = acts.filter((f) => f.startsWith(`${id}--`)).length;
  lines.push(`| ${id} | v9/${id}-1440.png, -390.png${extra ? ` (+${extra} drawer/tab shots: v9/${id}--*)` : ""} | ${hits.length ? [...new Set(hits.map((h) => h.path.split("?")[0].replace(/\d+/g, ":id")))].join(", ") : "**no app screen**"} | ${hits.length ? hits.map((h) => shot(h).replace(/^app\//, "app/")).join("<br>") : ""} |`);
}
const orphans = pages.filter((p) => !used.has(`${p.role} ${p.path}`));
lines.push("", "## App screens with no v9 screen", "", "| role | path | screenshots |", "|---|---|---|", ...orphans.map((p) => `| ${p.role} | ${p.path} | ${shot(p)} |`));
writeFileSync(`${OUT}/pairs.md`, lines.join("\n"));
console.log(`v9 screens: ${v9.size}; app pages: ${pages.length}; unpaired app pages: ${orphans.length}; v9 with no app screen: ${[...v9].filter((id) => !pages.some((p) => (MAP[id] ?? []).some((m) => re(m).test(p.path.split("?")[0])))).join(" ")}`);
