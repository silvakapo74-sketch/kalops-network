"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { randomUUID, randomBytes } from "node:crypto";
import { TOTP, Secret } from "otpauth";
import { z } from "zod";
import { seedDemoTeam } from "./demo-team";
import {
  now,
  one,
  rows,
  run,
  tx,
  limit,
  matches,
  newUser,
  UserError,
  sandbox,
  audit,
  unseal,
  type User,
} from "./db";
import {
  requireUser,
  adminUser,
  signIn,
  clearSession,
  digest,
} from "./session";
import { processEvent, requestPayout, settle } from "./finance";
import { inviterRate } from "./policy";
import { products } from "./catalog";

const field = (f: FormData, k: string) => String(f.get(k) || "").trim();
function message(e: unknown) {
  if (e instanceof UserError) return e.message;
  if (e instanceof z.ZodError) return "Confira os campos e tente novamente.";
  throw e;
}
function failure(path: string, e: unknown): never {
  redirect(path + "?erro=" + encodeURIComponent(message(e)));
}
async function throttle(group: string, max: number) {
  const h = await headers(),
    ip =
      h.get("x-real-ip") ||
      h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ||
      "local";
  limit(digest(group + ip), max, 900);
}
export async function register(f: FormData) {
  let u: User;
  try {
    await throttle("cadastro", 20);
    const name = z.string().min(2).max(70).parse(field(f, "name")),
      email = z.email().max(160).parse(field(f, "email").toLowerCase()),
      pass = z.string().min(10).max(128).parse(f.get("pass"));
    if (!f.get("terms"))
      throw new UserError("Leia e aceite as regras do programa.");
    const choice = z.enum(["sim", "nao"]).parse(f.get("hasInvite"));
    const code = choice === "sim" ? field(f, "ref").toUpperCase() : "",
      s = code
        ? one<User>(
            "SELECT id FROM users WHERE invite_code=? AND status='ativo'",
            code,
          )
        : undefined;
    if (choice === "sim" && !s)
      throw new UserError("Cupom de indicação inválido.");
    u = newUser(name, email, pass, s?.id || null);
  } catch (e) {
    const params = new URLSearchParams({ erro: message(e) });
    if (field(f, "hasInvite") === "sim")
      params.set("convite", field(f, "ref").slice(0, 24));
    redirect("/cadastro?" + params.toString());
  }
  await signIn(u);
  redirect("/painel");
}
export async function login(f: FormData) {
  let u: User;
  try {
    await throttle("login", 80);
    const email = field(f, "email").toLowerCase(),
      pass = String(f.get("pass") || "");
    limit(digest("login:" + email), 15, 900);
    const found = one<User & { pass: string; mfa: string; lastotp: number }>(
      "SELECT * FROM users WHERE email=?",
      email,
    );
    const good =
      pass.length <= 128 &&
      matches(pass, found?.pass || "0".repeat(32) + "." + "0".repeat(128));
    if (!good || !found || found.status !== "ativo")
      throw new UserError("Credenciais inválidas.");
    if (found.role === "admin") {
      const otp = new TOTP({ secret: Secret.fromBase32(unseal(found.mfa)) });
      const offset = otp.validate({ token: field(f, "otp"), window: 1 });
      if (offset === null)
        throw new UserError("Informe o código do aplicativo autenticador.");
      const step = Math.floor(now() / 30) + offset;
      if (
        !run(
          "UPDATE users SET lastotp=? WHERE id=? AND lastotp<?",
          step,
          found.id,
          step,
        ).changes
      )
        throw new UserError("Aguarde o próximo código.");
    }
    u = found;
  } catch (e) {
    failure("/entrar", e);
  }
  await signIn(u);
  redirect("/painel");
}
export async function logout() {
  await clearSession();
  redirect("/");
}
export async function demo() {
  if (!sandbox) redirect("/entrar");
  let u: User;
  try {
    await throttle("demo", 20);
    u = newUser(
      "Alex Oliveira",
      "demo-" + randomUUID() + "@example.invalid",
      randomBytes(32).toString("hex"),
      null,
      true,
    );
    for (const [i, days] of [
      26, 24, 20, 18, 14, 13, 11, 9, 7, 6, 4, 2, 1, 0,
    ].entries()) {
      const p = products[i % products.length],
        q = ((i % 5) + 1) * 3;
      processEvent({
        type: "order.paid",
        eventId: randomUUID(),
        orderId: "DEMO-" + randomUUID().slice(0, 8),
        coupon: u.coupon,
        buyerEmail: "comprador@example.invalid",
        paidAt: now() - days * 86400,
        items: [{ sku: p.id, quantity: q, netCents: q * p.price }],
      });
    }
    seedDemoTeam(u);
  } catch (e) {
    failure("/entrar", e);
  }
  await signIn(u);
  redirect("/painel");
}
export async function simulate(f: FormData) {
  const u = await requireUser();
  try {
    if (!sandbox)
      throw new UserError("Simulação exclusiva do ambiente de testes.");
    const p = products.find((p) => p.id === field(f, "sku")),
      q = z.coerce.number().int().min(1).max(500).parse(f.get("quantity"));
    if (!p) throw new UserError("Selecione um produto.");
    const id = z.uuid().parse(field(f, "nonce"));
    if (!one("SELECT 1 FROM events WHERE id=?", u.id + id))
      processEvent({
        type: "order.paid",
        eventId: u.id + id,
        orderId: "SIM-" + id,
        coupon: u.coupon,
        buyerEmail: "simulacao@example.invalid",
        paidAt: now(),
        items: [{ sku: p.id, quantity: q, netCents: p.price * q }],
      });
  } catch (e) {
    failure("/painel/catalogo", e);
  }
  revalidatePath("/painel", "layout");
  redirect("/painel?ok=Venda+de+teste+registrada");
}
export async function withdraw(f: FormData) {
  const u = await requireUser();
  try {
    const raw = field(f, "amount");
    if (!/^\d{1,8}(?:[,.]\d{1,2})?$/.test(raw))
      throw new UserError("Informe o valor em reais.");
    const nonce = z.uuid().parse(f.get("nonce"));
    requestPayout(
      u,
      Math.round(Number(raw.replace(",", ".")) * 100),
      field(f, "pix"),
      nonce,
    );
  } catch (e) {
    failure("/painel/saques", e);
  }
  revalidatePath("/painel", "layout");
  redirect("/painel/saques?ok=Saque+solicitado");
}
export async function manage(f: FormData) {
  const a = await adminUser(),
    task = field(f, "task"),
    ref = field(f, "ref"),
    reason = field(f, "reason").slice(0, 160);
  const section = task === "payout" ? "secao=saques&" : task === "plan" ? "secao=planos&" : "";
  try {
    if (task === "payout") settle(a.id, ref, field(f, "state"), reason);
    else if (task === "plan") {
      const rates = field(f, "rates").split(",").map(Number),
        goals = field(f, "goals").split(",").map(Number);
      const hold = z.coerce.number().int().min(0).max(365).parse(f.get("hold"));
      const start = Date.parse(field(f, "start") + "T00:00:00-03:00") / 1000;
      if (
        rates.length !== 4 ||
        rates.some(
          (n) => !Number.isFinite(n) || n < 0 || !Number.isInteger(n * 100),
        ) ||
        rates.some(
          (n, i) =>
            n * 100 + inviterRate > 10000 || (i > 0 && n < rates[i - 1]),
        ) ||
        goals.length !== 4 ||
        goals[0] !== 0 ||
        goals.some(
          (n, i) =>
            !Number.isSafeInteger(n) ||
            n > 100000000 ||
            (i > 0 && n <= goals[i - 1]),
        ) ||
        !Number.isFinite(start) ||
        start < now()
      )
        throw new UserError(
          "Confira percentuais, metas crescentes e data futura.",
        );
      tx(() => {
        if (one("SELECT 1 FROM plans WHERE starts=?", start))
          throw new UserError("Já existe uma versão nesta data.");
        run(
          "INSERT INTO plans(starts,rates,goals,hold,inviter_bps) VALUES(?,?,?,?,?)",
          start,
          JSON.stringify(rates.map((n) => Math.round(n * 100))),
          JSON.stringify(goals.map((n) => n * 100)),
          hold,
          inviterRate,
        );
        audit(a.id, "plano.criado", String(start));
      });
    } else if (task === "account" || task === "sponsor") {
      if (reason.length < 4) throw new UserError("Informe a justificativa.");
      tx(() => {
        const u = one<User>(
          "SELECT * FROM users WHERE coupon=?",
          ref.toUpperCase(),
        );
        if (!u || u.role === "admin")
          throw new UserError("Revendedor inválido.");
        if (task === "account") {
          const state = z.enum(["ativo", "suspenso"]).parse(field(f, "state"));
          run("UPDATE users SET status=? WHERE id=?", state, u.id);
          run("DELETE FROM sessions WHERE user_id=?", u.id);
        } else {
          const target = field(f, "sponsor").toUpperCase(),
            s = one<User>(
              "SELECT * FROM users WHERE coupon=? AND status='ativo'",
              target,
            );
          if (target && !s) throw new UserError("Patrocinador inválido.");
          if (
            s &&
            rows<{ id: string }>(
              "WITH RECURSIVE chain(id) AS (SELECT ? UNION SELECT u.sponsor FROM users u JOIN chain c ON u.id=c.id WHERE u.sponsor IS NOT NULL) SELECT id FROM chain",
              s.id,
            ).some((r) => r.id === u.id)
          )
            throw new UserError("Este vínculo criaria um ciclo.");
          run("UPDATE users SET sponsor=? WHERE id=?", s?.id || null, u.id);
          audit(
            a.id,
            "rede.alterada",
            u.id,
            JSON.stringify({ de: u.sponsor, para: s?.id || null }),
          );
        }
        audit(a.id, task, u.id, reason);
      });
    } else throw new UserError("Operação desconhecida.");
  } catch (e) {
    redirect("/painel/admin?" + section + "erro=" + encodeURIComponent(message(e)));
  }
  revalidatePath("/painel", "layout");
  redirect("/painel/admin?" + section + "ok=Alteração+registrada");
}

export async function updateProfile(f: FormData) {
  const u = await requireUser();
  try {
    const name = z.string().min(2).max(70).parse(field(f, "name"));
    tx(() => {
      run("UPDATE users SET name=? WHERE id=?", name, u.id);
      audit(u.id, "perfil.atualizado", u.id);
    });
  } catch (e) {
    failure("/painel/perfil", e);
  }
  revalidatePath("/painel", "layout");
  redirect("/painel/perfil?ok=Perfil+atualizado");
}
