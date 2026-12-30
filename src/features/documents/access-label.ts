// What the "who can read this" list says about one student. `through` is the
// programmes that give them the document, whatever their own grant says.
export function accessLabel({ granted, through }: { granted: boolean; through: string[] }): string {
  const courses = through.join(", ");
  if (granted) return courses ? `Granted, and through ${courses}` : "Granted";
  return courses ? `Can read it through ${courses}` : "No access";
}

export function canRead({ granted, through }: { granted: boolean; through: string[] }): boolean {
  return granted || through.length > 0;
}
