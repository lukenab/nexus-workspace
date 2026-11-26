"use server";

import { signOut } from "@/auth";

/** Ends the session (clears the Auth.js cookie) and goes to /login. Called by "Đăng xuất" in the avatar menu and in Cài đặt. */
export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
