import type { ActionState } from "@/shared/ui/action-state";

export interface ReviewSaveState extends ActionState {
  item?: string;
  note?: string;
  outcome?: string;
}
