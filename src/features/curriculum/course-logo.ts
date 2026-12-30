// A course's own logo (`courses.logo_path`, bucket `course-logos`). Pure, so
// the form, the action and a test share it.

export const courseLogoBucket = "course-logos";
export const courseLogoMaxBytes = 512 * 1024;
export const courseLogoTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const courseLogoErrors = {
  "logo-missing": "Choose an image first.",
  "logo-too-big": "That file is too big. Use one of up to 512 KB.",
  "logo-wrong-kind": "That kind of file will not work. Use a PNG, JPEG or WebP.",
  "logo-failed": "The logo could not be saved. Nothing changed.",
} as const;

export type CourseLogoError = keyof typeof courseLogoErrors;

export function checkLogo(file: { size: number; type: string }): CourseLogoError | null {
  if (file.size === 0) return "logo-missing";
  if (!Object.hasOwn(courseLogoTypes, file.type)) return "logo-wrong-kind";
  return file.size > courseLogoMaxBytes ? "logo-too-big" : null;
}

// What the file really is, from its first bytes: the type a browser sends with
// an upload is only a claim, and the bucket serves the file under it.
export function imageType(bytes: Uint8Array): string | null {
  const starts = (at: number, ...values: number[]) => values.every((value, index) => bytes[at + index] === value);
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  // "RIFF", four bytes of length, "WEBP".
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}

// Null when the course has no logo of its own, and `CollegeLogo` then matches
// one from the name.
export function courseLogoUrl(path: string | null): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return path && base ? `${base.replace(/\/$/, "")}/storage/v1/object/public/${courseLogoBucket}/${path}` : null;
}
