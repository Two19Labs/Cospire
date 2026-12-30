// Pure display rules for the course page's subject blocks and Full mocks block.

export type BlockAction = "Continue" | "Review" | "Start";

export function blockAction(done: number, total: number): BlockAction {
  if (done === 0) return "Start";
  if (done === total) return "Review";
  return "Continue";
}

// Long module lists show the first six, then a count of the rest.
export const moduleLimit = 6;

export function firstModules<T>(modules: T[], limit = moduleLimit): { more: number; shown: T[] } {
  return {
    more: Math.max(0, modules.length - limit),
    shown: modules.slice(0, limit),
  };
}

export function moduleFinished(module: { complete: number; total: number }): boolean {
  return module.total > 0 && module.complete === module.total;
}
