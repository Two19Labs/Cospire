export type CollegeKey = "ashoka" | "mesa" | "mu" | "tetr";

// ponytail: keyword match on the title, so a renamed course loses its logo. An
// admin-set logo per course needs a column on courses; add it if ever wanted.
export function collegeKey(title: string): CollegeKey | null {
  if (/masters['’]?\s*union|\bMU\b/i.test(title)) return "mu";
  if (/mesa/i.test(title)) return "mesa";
  if (/tetr/i.test(title)) return "tetr";
  if (/ashoka/i.test(title)) return "ashoka";
  return null;
}
