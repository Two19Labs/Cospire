import { Icon, type IconName } from "@/features/auth/components/icon";

// v9's leading icon on a curriculum row: video blue, document green, test red,
// reading grey-blue. Styled in `src/app/admin/admin.css`.
const byType: Record<string, { icon: IconName; tone: string }> = {
  document: { icon: "file", tone: "doc" },
  test: { icon: "clock", tone: "test" },
  text: { icon: "read", tone: "text" },
  video: { icon: "play", tone: "video" },
};

export function ItemTypeIcon({ type }: { type: string }) {
  const entry = byType[type] ?? byType.text;
  return (
    <span aria-hidden="true" className={`admin-typ admin-typ--${entry.tone}`}>
      <Icon name={entry.icon} />
    </span>
  );
}
