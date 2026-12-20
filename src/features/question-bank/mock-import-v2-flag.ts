// Server-side opt-in for Mock Import V2.

export const adminMocksV2Env = "ADMIN_MOCKS_V2";

export function parseAdminMocksV2Flag(value: string | undefined): boolean {
  const normalised = value?.trim().toLowerCase();
  return normalised === "1" || normalised === "true";
}

export function adminMocksV2Enabled(): boolean {
  return parseAdminMocksV2Flag(process.env[adminMocksV2Env]);
}
