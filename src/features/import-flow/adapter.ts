import type { ReactNode } from "react";

import type { ScrollPanelProps } from "@/shared/ui/scroll-panel";

import type { ImportPart, ImportResult } from "./flow-state";

type Task<T> = ImportResult<T> | Promise<ImportResult<T>>;
type ReportStage = (label: string) => void;

export type ImportFlag<Flag> = { id: string; reason: string; value: Flag };

type EditSlot<Data> = { data: Data; onChange: (data: Data) => void };

export interface ImportFlowAdapter<Source, Part, Value, Data, Flag, Receipt> {
  choose: (props: {
    source: Source | undefined;
    onChange: (source: Source | undefined) => void;
    // Continue to the read step with this source (the no-file paste route).
    onContinue: (source?: Source) => void;
  }) => ReactNode;
  reader: {
    prepare: (source: Source, reportStage: ReportStage) => Task<readonly ImportPart<Part>[]>;
    read: (source: Source, part: ImportPart<Part>, reportStage: ReportStage) => Task<Value>;
    paste?: (source: Source, part: ImportPart<Part>, text: string, reportStage: ReportStage) => Task<Value>;
    pasteHelp?: (source: Source, part: ImportPart<Part>) => ReactNode;
    finish: (source: Source, values: readonly Value[], reportStage: ReportStage) => Task<Data>;
    // The read step prepares the parts and waits for one pasted answer per
    // part, validating each as it is typed or pasted; `read` is not called.
    manual?: boolean;
    // Short instruction above the parts in a manual paste step.
    intro?: (source: Source) => string;
  };
  details?: {
    needed: (data: Data) => boolean;
    render: (props: { data: Data; onDone: (data: Data) => void }) => ReactNode;
  };
  correction?: {
    flags: (data: Data) => readonly ImportFlag<Flag>[];
    render: (props: EditSlot<Data> & { flag: ImportFlag<Flag> }) => ReactNode;
  };
  review: {
    render: (props: EditSlot<Data>) => ReactNode;
    panel?: (data: Data) => Pick<ScrollPanelProps, "header" | "index">;
  };
  settings?: {
    render: (props: EditSlot<Data>) => ReactNode;
    canContinue: (data: Data) => boolean;
  };
  approval: {
    mode: "draft" | "direct";
    approve: (data: Data, mode: "draft" | "direct") => Task<Receipt>;
    summary: (receipt: Receipt) => ReactNode;
  };
  preview?: (receipt: Receipt) => ReactNode;
}
