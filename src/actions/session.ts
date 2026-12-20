"use server";

import { redirect } from "next/navigation";
import { destroyCurrentSession, getSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

export async function logoutAndRedirect(): Promise<void> {
  const session = await getSession();
  if (session) {
    await audit({ schoolId: session.schoolId, actorUserId: session.userId, action: "auth.logout" });
  }
  await destroyCurrentSession();
  redirect("/login");
}
