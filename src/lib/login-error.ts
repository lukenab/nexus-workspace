export const LOGIN_ERROR_DENIED = "Tài khoản này chưa được cấp quyền vào Nexus. Hãy thử lại bằng tài khoản Google khác.";
export const LOGIN_ERROR_GENERIC = "Không đăng nhập được. Hãy thử lại.";

/** Message for the `error` code Auth.js puts in /login?error=…; null when there is no error. */
export function loginErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return code === "AccessDenied" ? LOGIN_ERROR_DENIED : LOGIN_ERROR_GENERIC;
}
