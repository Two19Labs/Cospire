import type { ActionState } from "@/shared/ui/action-state";

export interface RoundSaveState extends ActionState {
  step?: number;
  missingStep?: number;
  values?: Record<string, unknown>;
}
