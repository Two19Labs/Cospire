import type { SVGProps } from "react";

// Prototype v9's single-line drawings for empty and error moments: navy line
// art with one sky-blue accent, ported from its `ILL` set.
//
//   DeskDrawing   an empty list ("nothing here yet")
//   SentDrawing   something was sent ("check your inbox")
//   LostDrawing   not found ("this page wandered off")
//   ChatDrawing   a conversation, for help and support screens
//
// The navy lines take the surrounding text colour (`currentColor`, navy inside
// `.empty-state`); the sky accent is the `--sky` token's value written out,
// because an SVG attribute cannot read a CSS variable in every browser.

type DrawingProps = Omit<SVGProps<SVGSVGElement>, "children" | "viewBox">;

const line = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 2.2,
} as const;

const accent = { fill: "none", stroke: "#9dbcf0", strokeLinecap: "round", strokeWidth: 2.2 } as const;

export function DeskDrawing(props: DrawingProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 260 190" {...props}>
      <g {...line}>
        <path d="M18 150h224M44 150v34M216 150v34" />
        <path d="M128 148h82l-7-8h-68Z" />
        <path d="M137 140l7-44h56l-6 44" />
        <path d="M164 112c4-4 10-4 14 0" />
        <circle cx="86" cy="62" r="15" />
        <path d="M72 58c1-14 22-20 30-6" />
        <path d="M86 77c-14 8-18 30-16 71" />
        <path d="M86 77c14 4 22 18 24 30l26 14" />
        <path d="M78 100c10 14 30 20 52 24" />
        <path d="M58 110v62M58 172h40M98 150v22" />
        <path d="M104 148v-14h14v14" />
        <path d="M118 138c5 0 6 6 0 6" />
        <path d="M109 126c-3-4 3-6 0-10" />
      </g>
      <circle cx="226" cy="40" r="12" {...accent} />
      <path d="M226 18v-6M248 40h6M241 25l4-4" {...accent} />
    </svg>
  );
}

export function SentDrawing(props: DrawingProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 220 170" {...props}>
      <g {...line}>
        <circle cx="70" cy="50" r="14" />
        <path d="M58 46c2-12 20-16 26-4" />
        <path d="M70 64c-10 10-12 34-10 70M70 64c8 12 10 34 8 70" />
        <path d="M66 80c-14 6-22 16-28 28M74 80c14-4 26-14 34-26" />
        <path d="M60 134l-8 26M78 134l8 26" />
        <path d="M130 70l70-30-26 70-14-26Z" />
        <path d="M160 84l40-44" />
      </g>
      <path d="M110 60c6 2 10 6 12 10" {...accent} strokeDasharray="2 6" />
    </svg>
  );
}

export function LostDrawing(props: DrawingProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 220 170" {...props}>
      <g {...line}>
        <circle cx="80" cy="46" r="14" />
        <path d="M68 42c2-12 20-16 26-4" />
        <path d="M80 60c-8 14-10 40-8 74M80 60c6 14 8 40 6 74" />
        <path d="M74 134l-6 26M86 134l6 26" />
        <path d="M76 78l30 10M84 76l26 2" />
        <path d="M106 74l30-8 26 8 26-8v52l-26 8-26-8-30 8Z" />
        <path d="M136 66v52M162 74v52" />
      </g>
      <path d="M118 96l10-6 12 8 14-10" {...accent} strokeDasharray="3 5" />
    </svg>
  );
}

export function ChatDrawing(props: DrawingProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 220 170" {...props}>
      <g {...line}>
        <path d="M20 140h180" />
        <path d="M40 140v-40h140v40M40 112h140" />
        <circle cx="78" cy="60" r="12" />
        <circle cx="142" cy="60" r="12" />
        <path d="M78 72c-10 6-12 20-10 40M142 72c10 6 12 20 10 40" />
        <path d="M84 88l20 8M136 88l-20 8" />
      </g>
      <path d="M96 34h28v14h-18l-6 6v-6h-4Z" {...accent} strokeLinejoin="round" />
    </svg>
  );
}
