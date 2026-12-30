// The collapsed left bar. The choice is a cookie so that the server can draw the
// right width first time.
export const railCookie = "cospire-rail";

// With no choice made, the bar starts collapsed on the lesson screen only.
export function isRailCollapsed(choice: string | undefined, pathname: string): boolean {
  if (choice === "collapsed") return true;
  if (choice === "expanded") return false;
  return /^\/student\/programmes\/[^/]+\/subjects\//.test(pathname);
}
