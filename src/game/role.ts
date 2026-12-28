/**
 * Signed-in role of this device: «player» or the club's designated «admin».
 * The admin account is created by the management system (پنل مدیریت → حساب مدیر);
 * signing in as that account grants limited-access admin rights:
 * the admin center unlocks and the profile name gets the purple tick (تیک بنفش).
 */
export type Role = "player" | "admin";

const KEY = "bombclub-role-v1";
const NAME_KEY = "bombclub-admin-name";

export function loadRole(): Role {
  try {
    return localStorage.getItem(KEY) === "admin" ? "admin" : "player";
  } catch {
    return "player";
  }
}

export function saveRole(r: Role) {
  try {
    localStorage.setItem(KEY, r);
  } catch {
    /* noop */
  }
}

export function clearRole() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(NAME_KEY);
  } catch {
    /* noop */
  }
}

/** the admin account name remembered on this device (for re-login hints) */
export function loadAdminAccountName(): string {
  try {
    return localStorage.getItem(NAME_KEY) || "";
  } catch {
    return "";
  }
}

export function saveAdminAccountName(n: string) {
  try {
    localStorage.setItem(NAME_KEY, n);
  } catch {
    /* noop */
  }
}
