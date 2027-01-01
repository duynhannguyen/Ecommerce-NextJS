// Was this tab in the 3D town? sessionStorage: another tab was not there.
const KEY = "from-town";

export function rememberTown() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // Blocked storage: the way back to the town is just not offered.
  }
}

export function cameFromTown(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
