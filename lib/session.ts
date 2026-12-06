import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { run, one, now, UserError, type User } from "./db";
const key = "kalops_session";
export const digest = (v: string) =>
  createHash("sha256").update(v).digest("hex");
export async function current() {
  const token = (await cookies()).get(key)?.value;
  return token
    ? one<User>(
        "SELECT u.* FROM sessions s JOIN users u ON s.user_id=u.id WHERE token=? AND expires>? AND status='ativo'",
        digest(token),
        now(),
      )
    : undefined;
}
export async function requireUser() {
  const u = await current();
  if (!u) redirect("/entrar");
  return u;
}
export async function adminUser() {
  const u = await requireUser();
  if (u.role !== "admin")
    throw new UserError("Acesso restrito à administração.");
  return u;
}
export async function signIn(u: User) {
  const token = randomBytes(32).toString("hex"),
    jar = await cookies();
  const old = jar.get(key)?.value;
  if (old) run("DELETE FROM sessions WHERE token=?", digest(old));
  run("DELETE FROM sessions WHERE expires<=?", now());
  run(
    "INSERT INTO sessions VALUES(?,?,?)",
    digest(token),
    u.id,
    now() + 8 * 3600,
  );
  jar.set(key, token, {
    httpOnly: true,
    secure:
      process.env.KALOPS_MODE === "live" ||
      (await headers()).get("x-forwarded-proto") === "https",
    sameSite: "lax",
    maxAge: 8 * 3600,
    path: "/",
  });
}
export async function clearSession() {
  const jar = await cookies(),
    token = jar.get(key)?.value;
  if (token) run("DELETE FROM sessions WHERE token=?", digest(token));
  jar.delete(key);
}
