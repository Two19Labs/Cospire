import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Track the routes that submit these actions. Cache invalidation targets may
// also include other pages, so revalidatePath calls cannot establish the origin.
const screens = [
  ["/admin/users", "admin/actions/assign-mentor", "assignMentorAction"],
  ["/admin/users", "admin/actions/bulk-create-students", "bulkCreateStudentsAction", "previewStudentSheetAction"],
  ["/admin/users", "admin/actions/create-user", "createUserAction"],
  ["/admin/users", "admin/actions/set-user-status", "setUserStatusAction"],
  ["/admin", "support/actions", "setReportStatusAction"],
  ["/admin", "auth/actions/logout", "logoutAction"],
  ["/admin/support", "support/actions", "setReportStatusAction"],
  ["/admin/support", "delete/actions/delete-actions", "retryInboxCleanupAction"],
  ["/admin/ars", "curriculum/actions/create-course", "saveCourseAction"],
  ["/admin/ars/[id]", "ars/actions/create-round", "createRoundAction"],
  ["/admin/ars/[id]", "ars/actions/delete-round", "deleteRoundAction"],
  ["/admin/ars/[id]", "ars/actions/reorder-rounds", "reorderRoundsAction"],
  ["/admin/ars/[id]", "curriculum/actions/set-course-kind", "setCourseKindAction"],
  ["/admin/ars/[id]/import", "ars/actions/import-process", "previewImportAction", "createImportedProcessAction"],
  ["/admin/ars/[id]/rounds/[roundId]", "ars/actions/round-mock-actions", "setRoundMockAction"],
  ["/admin/ars/[id]/rounds/[roundId]", "ars/actions/builder-actions",
    "addPageAction", "renamePageAction", "setPageSubtitleAction", "removePageAction",
    "addSectionAction", "renameSectionAction", "removeSectionAction", "addFieldAction",
    "editFieldAction", "removeFieldAction", "moveFieldAction", "reorderFieldsAction", "updateRoundSettingsAction"],
  ["/admin/ars/[id]", "curriculum/actions/set-course-access", "setCourseAccessAction"],
  ["/admin/courses", "curriculum/actions/create-course", "saveCourseAction"],
  ["/admin/courses/[id]", "curriculum/actions/set-course-access", "setCourseAccessAction", "grantBundleAction"],
  ["/admin/courses/[id]", "curriculum/actions/set-course-kind", "setCourseKindAction"],
  ["/admin/courses/[id]", "curriculum/actions/curriculum-builder",
    "addSectionAction", "removeSectionAction", "moveSectionAction", "addItemAction", "removeItemAction"],
  ["/admin/courses/[id]", "curriculum/actions/reorder", "reorderSectionItemsAction", "reorderSectionModulesAction"],
  ["/admin/courses/[id]", "modules/actions/attachment-actions", "attachModuleAction", "detachModuleAction", "addMocksSectionAction"],
  ["/admin/courses/[id]", "documents/actions/create-upload-ticket", "createDocumentUploadTicketAction"],
  ["/admin/courses/[id]", "documents/actions/record-document", "recordDocumentAction"],
  ["/admin/documents", "documents/actions/create-upload-ticket", "createDocumentUploadTicketAction"],
  ["/admin/documents", "documents/actions/record-document", "recordDocumentAction"],
  ["/admin/documents/[id]", "documents/actions/set-document-access", "setDocumentAccessAction"],
  ["/admin/mocks", "question-bank/actions/mock-actions", "saveMockAction"],
  ["/admin/mocks", "question-bank/actions/import-actions",
    "readPaperWithModelAction", "stagePaperAction", "approveMockPaperAction", "discardPaperAction"],
  ["/admin/mocks", "question-bank/actions/mock-document-actions", "previewMockDocumentAction", "saveMockDocumentAction"],
  ["/admin/mocks/[id]", "question-bank/actions/mock-actions", "saveMockPartAction", "setMockStatusAction"],
  ["/admin/mocks/[id]", "question-bank/actions/question-actions", "saveMockQuestionAction"],
  ["/admin/mocks/[id]", "test-engine/actions/set-mock-access", "saveMockAccessAction"],
  ["/admin/mocks/[id]/preview", "question-bank/actions/question-actions", "saveMockQuestionAction"],
  ["/admin/modules", "modules/actions/module-actions", "createModuleAction"],
  ["/admin/modules/[id]", "modules/actions/module-actions",
    "renameModuleAction", "duplicateModuleAction", "addModuleItemAction", "removeModuleItemAction"],
  ["/admin/modules/[id]", "modules/actions/reorder", "reorderModuleItemsAction"],
  ["/admin/questions", "question-bank/actions/import-actions",
    "readPaperWithModelAction", "stagePaperAction", "approvePaperAction", "discardPaperAction"],
  ["/admin/questions/new", "question-bank/actions/question-actions", "saveQuestionAction"],
  ["/admin/report-templates", "ars-report/actions/template-actions", "createTemplateAction"],
  ["/admin/report-templates/[id]", "ars-report/actions/template-actions",
    "updateTemplateAction", "addComponentAction", "removeComponentAction", "updateComponentRoundAction", "saveWeightagesAction"],
  ["/admin/report-templates/import", "ars-report/actions/template-import-actions", "previewTemplateImportAction", "createImportedTemplateAction"],
  ["/admin/videos", "video/actions/videos", "addVideoAction", "refreshVideoAction", "startVideoUploadAction"],
  ["/admin/videos/[id]", "video/actions/videos", "refreshVideoAction"],
  ["/admin/courses/[id]", "video/actions/videos", "startVideoUploadAction"],
  ["/auth/confirm", "auth/actions/account-link", "confirmEmailLinkAction"],
  ["/auth/set-password", "auth/actions/account-link", "setPasswordAction"],
  ["/feedback/[code]", "feedback/actions", "feedbackUploadTicketAction", "addThoughtAction", "answerThoughtAction"],
  ["/login", "auth/actions/login", "loginAction"],
  ["/login/reset", "auth/actions/account-link", "requestPasswordLinkAction"],
  ["/student", "auth/actions/logout", "logoutAction"],
  ["/student", "support/actions", "fileReportAction"],
  ["/student/ars/[id]", "ars/actions/submission-actions", "saveRoundAction"],
  ["/student/ars/[id]", "ars/actions/upload-actions", "prepareArsUploadAction", "recordArsUploadAction", "removeArsUploadAction"],
  ["/student/help", "support/actions", "fileReportAction"],
  ["/student/programmes/[id]", "curriculum/actions/record-progress", "openDocumentItemAction"],
  ["/student/programmes/[id]/modules/[moduleId]", "curriculum/actions/record-progress", "openDocumentItemAction"],
  ["/student/programmes/[id]/items/[itemId]", "curriculum/actions/record-progress", "markTextReadAction"],
  ["/student/programmes/[id]/items/[itemId]", "video/actions/record-video-progress", "recordVideoProgressAction"],
  ["/mentor", "auth/actions/logout", "logoutAction"],
  ["/mentor", "ars-review/actions/review-actions", "recordOfflineRoundAction"],
  ["/mentor/ars/[id]", "ars-review/actions/review-actions", "markSubmissionReviewedAction", "recordOfflineRoundAction"],
  ["/mentor/questions/new", "question-bank/actions/question-actions", "saveQuestionAction"],
  ["/mentor/reports", "ars-report/actions/report-actions", "createReportAction"],
  ["/mentor/reports/[id]", "ars-report/actions/report-actions", "saveReportComponentAction", "releaseReportAction"],
  ["/mentor/help", "support/actions", "fileMentorTicketAction"],
] as const;

type Bindings = ReadonlyMap<ts.Declaration, readonly string[]>;
type LocalFunction = ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction;

function isSameRoute(destination: string, origin: string) {
  if (destination.startsWith("?") || destination.startsWith("#")) return true;
  if (!destination.startsWith("/") || destination.startsWith("//")) return false;

  const segments = (path: string) => path.split(/[?#]/, 1)[0].replace(/\/+$/, "").split("/");
  const from = segments(origin);
  const to = segments(destination);
  return from.length === to.length
    && from.every((part, index) => part === to[index] || (/^\[[^\]]+\]$/.test(part) && to[index] !== ""));
}

function findRedirects(source: ts.SourceFile, checker: ts.TypeChecker, action: string, origin: string) {
  const start = source.statements.find((node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && node.name?.text === action
    && node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) === true);
  if (!start?.body) throw new Error(`Missing action ${action} in ${source.fileName}`);

  const findings: string[] = [];
  const declaration = (node: ts.Node) => checker.getSymbolAtLocation(node)?.declarations?.[0];
  const moduleName = (node: ts.Node) => {
    for (let parent: ts.Node | undefined = node; parent; parent = parent.parent) {
      if (ts.isImportDeclaration(parent) && ts.isStringLiteral(parent.moduleSpecifier)) {
        return parent.moduleSpecifier.text;
      }
    }
  };
  const isRedirectName = (name: string) => name === "redirect" || name === "permanentRedirect";

  function isRedirect(node: ts.Expression, seen = new Set<ts.Node>()): boolean {
    if (seen.has(node)) return false;
    seen.add(node);
    if (ts.isPropertyAccessExpression(node)) {
      const binding = declaration(node.expression);
      return !!binding && ts.isNamespaceImport(binding) && moduleName(binding) === "next/navigation"
        && isRedirectName(node.name.text);
    }
    const binding = declaration(node);
    if (!binding) return false;
    if (ts.isImportSpecifier(binding)) {
      return moduleName(binding) === "next/navigation" && isRedirectName((binding.propertyName ?? binding.name).text);
    }
    return ts.isVariableDeclaration(binding) && !!binding.initializer && isRedirect(binding.initializer, seen);
  }

  function localFunction(expression: ts.Expression): LocalFunction | undefined {
    const binding = declaration(expression);
    if (!binding || binding.getSourceFile() !== source) return;
    if (ts.isFunctionDeclaration(binding)) return binding;
    if (ts.isVariableDeclaration(binding) && binding.initializer
      && (ts.isArrowFunction(binding.initializer) || ts.isFunctionExpression(binding.initializer))) {
      return binding.initializer;
    }
  }

  function combine(left: readonly string[], right: readonly string[]) {
    return left.flatMap((prefix) => right.map((suffix) => prefix + suffix));
  }

  function bind(fn: LocalFunction, args: readonly ts.Expression[], bindings: Bindings, seen: ReadonlySet<ts.Node>) {
    const next = new Map(bindings);
    fn.parameters.forEach((parameter, index) => {
      next.set(parameter, values(args[index] ?? parameter.initializer, bindings, seen));
    });
    return next;
  }

  // Keep unknown interpolation values as a segment marker. A wholly unknown
  // destination cannot establish a match, and a marker cannot match a fixed
  // route segment. Conditional expressions contribute each possible branch.
  function values(node: ts.Expression | undefined, bindings: Bindings, seen: ReadonlySet<ts.Node>): readonly string[] {
    if (!node || seen.has(node)) return ["*"];
    const next = new Set(seen).add(node);
    if (ts.isStringLiteralLike(node)) return [node.text];
    if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)) {
      return values(node.expression, bindings, next);
    }
    if (ts.isConditionalExpression(node)) {
      return [...values(node.whenTrue, bindings, next), ...values(node.whenFalse, bindings, next)];
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      return combine(values(node.left, bindings, next), values(node.right, bindings, next));
    }
    if (ts.isTemplateExpression(node)) {
      let result = [node.head.text];
      for (const { expression, literal } of node.templateSpans) {
        result = combine(result, values(expression, bindings, next)).map((prefix) => prefix + literal.text);
      }
      return result;
    }
    if (ts.isIdentifier(node)) {
      const binding = declaration(node);
      if (binding) {
        if (bindings.has(binding)) return bindings.get(binding)!;
        if (ts.isVariableDeclaration(binding) && ts.isVariableDeclarationList(binding.parent)
          && (binding.parent.flags & ts.NodeFlags.Const)) {
          return values(binding.initializer, bindings, next);
        }
      }
    }
    if (ts.isCallExpression(node)) {
      const fn = localFunction(node.expression);
      if (fn?.body && !ts.isBlock(fn.body)) return values(fn.body, bind(fn, node.arguments, bindings, next), next);
      if (fn?.body && ts.isBlock(fn.body)) {
        const returns: string[] = [];
        const bound = bind(fn, node.arguments, bindings, next);
        function inspect(child: ts.Node) {
          if (ts.isFunctionLike(child)) return;
          if (ts.isReturnStatement(child)) returns.push(...values(child.expression, bound, next));
          ts.forEachChild(child, inspect);
        }
        inspect(fn.body);
        return returns;
      }
    }
    return ["*"];
  }

  function scan(node: ts.Node, bindings: Bindings, active: ReadonlySet<LocalFunction>) {
    if (ts.isFunctionLike(node)) return;
    if (ts.isCallExpression(node)) {
      if (isRedirect(node.expression)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
        for (const destination of new Set(values(node.arguments[0], bindings, new Set()))) {
          if (isSameRoute(destination, origin)) {
            findings.push(`${source.fileName}:${line + 1} ${action} on ${origin} redirects to ${destination}`);
          }
        }
      } else {
        const fn = localFunction(node.expression);
        if (fn?.body && !active.has(fn)) {
          scan(fn.body, bind(fn, node.arguments, bindings, new Set()), new Set(active).add(fn));
        }
      }
    }
    ts.forEachChild(node, (child) => scan(child, bindings, active));
  }

  scan(start.body, new Map(), new Set([start]));
  return findings;
}

function makeProgram(files: string[], sample?: string) {
  const options: ts.CompilerOptions = { noResolve: true, noLib: true, types: [] };
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile;
  host.readFile = (file) => file === "sample.ts" ? sample : readFile(file);
  return ts.createProgram(files, options, host);
}

describe("D7 same-screen Server Actions", () => {
  it.each([
    ["named and local aliases", 'import { redirect as go } from "next/navigation"; const jump = go;',
      'const back = "/admin/users"; jump(back + "?saved=1");', "/admin/users", true],
    ["dynamic route and namespace import", 'import * as nav from "next/navigation";',
      'nav.redirect(`/student/ars/${formData.get("id")}?saved=1#round`);', "/student/ars/[id]", true],
    ["query-only change", 'import { redirect } from "next/navigation";',
      'redirect("?panel=closed");', "/mentor/help", true],
    ["local helper and alternate branch", 'import { redirect } from "next/navigation"; const back = (id: string) => `/mentor/reports/${id}`; const finish = (url: string) => redirect(url);',
      'finish(formData.has("cancel") ? "/mentor/reports" : back("123"));', "/mentor/reports/[id]", true],
    ["real list-to-detail navigation", 'import { redirect } from "next/navigation";',
      'redirect(`/admin/users/${formData.get("id")}`);', "/admin/users", false],
    ["real detail-to-list navigation", 'import { redirect } from "next/navigation";',
      'redirect("/mentor/reports?notice=deleted");', "/mentor/reports/[id]", false],
    ["same-screen dynamic-route query-only redirect", 'import { redirect } from "next/navigation";',
      'redirect(`/admin/mocks/${formData.get("id")}?notice=saved`);', "/admin/mocks/[id]", true],
    ["same-screen static-route query-only redirect", 'import { redirect } from "next/navigation";',
      'redirect("/admin/mocks?notice=saved");', "/admin/mocks", true],
    ["external destination", 'import { redirect } from "next/navigation";',
      'redirect("https://example.com/admin/users");', "/admin/users", false],
    ["shadowed import", 'import { redirect } from "next/navigation";',
      'const redirect = (path: string) => path; redirect("/admin/users");', "/admin/users", false],
    ["unused helper", 'import { redirect } from "next/navigation"; const unused = () => redirect("/admin/users");',
      'return { notice: "Saved" };', "/admin/users", false],
  ] as const)("handles %s", (_name, imports, body, origin, blocked) => {
    const program = makeProgram(["sample.ts"], `${imports}
      export async function save(formData: FormData) { ${body} }`);
    const findings = findRedirects(program.getSourceFile("sample.ts")!, program.getTypeChecker(), "save", origin);
    expect(findings).toHaveLength(blocked ? 1 : 0);
  });

  it("keeps migrated actions on their calling screens", () => {
    const files = screens.map(([, module]) => join("src", "features", `${module}.ts`).replaceAll("\\", "/"));
    const program = makeProgram([...new Set(files)]);
    const checker = program.getTypeChecker();
    const findings = screens.flatMap(([origin, , ...actions], index) => {
      const source = program.getSourceFile(files[index]);
      if (!source) throw new Error(`Missing action source ${files[index]}`);
      return actions.flatMap((action) => findRedirects(source, checker, action, origin));
    });
    expect(findings, findings.join("\n")).toEqual([]);
  });
});
