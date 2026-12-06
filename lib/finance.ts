import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  one,
  rows,
  run,
  now,
  tx,
  UserError,
  audit,
  seal,
  type User,
} from "./db.ts";

const id = z.string().trim().min(1).max(120);
const cents = z.number().int().positive().max(100000000);
export const eventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("order.paid"),
    eventId: id,
    orderId: id,
    coupon: id,
    paidAt: z.number().int().positive(),
    buyerEmail: z.email(),
    items: z
      .array(
        z.object({
          sku: id,
          quantity: z.number().int().min(1).max(10000),
          netCents: cents,
        }),
      )
      .min(1)
      .max(100),
  }),
  z.object({
    type: z.enum(["order.refunded", "order.chargeback"]),
    eventId: id,
    orderId: id,
    refundedCents: cents,
  }),
]);
type Event = z.infer<typeof eventSchema>;
export type Plan = {
  id: number;
  starts: number;
  rates: string;
  goals: string;
  hold: number;
  inviter_bps: number | null;
};
export const grades = ["Revendedor", "Bronze", "Prata", "Ouro", "Diamante"];
export function commissionTiers(plan: Plan) {
  const rates: number[] = JSON.parse(plan.rates);
  let cumulative = 0;
  return rates.map((rate) => {
    cumulative += rate;
    return { rate, cumulative };
  });
}
export const planAt = (time = now()) =>
  one<Plan>(
    "SELECT * FROM plans WHERE starts<=? ORDER BY starts DESC LIMIT 1",
    time,
  );
export function team(user: string) {
  return rows<User & { depth: number }>(
    `WITH RECURSIVE team(id,depth) AS (
    SELECT id,1 FROM users WHERE sponsor=? UNION ALL SELECT u.id,t.depth+1 FROM users u JOIN team t ON u.sponsor=t.id WHERE t.depth<5)
    SELECT u.id,u.name,u.status,u.created,t.depth FROM team t JOIN users u ON u.id=t.id ORDER BY depth,name`,
    user,
  );
}
export function volume(user: string, time = now()) {
  const month = new Date(time * 1000 - 3 * 3600000);
  const start =
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1, 3) / 1000;
  return one<{ v: number }>(
    `WITH RECURSIVE team(id,d) AS (SELECT ?,1 UNION ALL SELECT u.id,d+1 FROM users u JOIN team t ON u.sponsor=t.id WHERE d<5)
    SELECT coalesce(sum(base-refunded),0) v FROM orders WHERE owner IN (SELECT id FROM team) AND created BETWEEN ? AND ?`,
    user,
    start,
    time,
  ).v;
}
export function rank(user: string, plan: Plan, time = now()) {
  const v = volume(user, time),
    goals: number[] = JSON.parse(plan.goals);
  return {
    volume: v,
    level: goals.filter((g) => v >= g).length,
    next: goals.find((g) => v < g),
  };
}
export function wallet(user: string) {
  const e = one<{ released: number; pending: number; total: number }>(
    "SELECT coalesce(sum(CASE WHEN available<=? THEN value ELSE 0 END),0) released,coalesce(sum(CASE WHEN available>? THEN value ELSE 0 END),0) pending,coalesce(sum(value),0) total FROM entries WHERE user_id=?",
    now(),
    now(),
    user,
  );
  const p = one<{ reserved: number; paid: number }>(
    "SELECT coalesce(sum(CASE WHEN state IN ('Solicitado','Aprovado') THEN amount ELSE 0 END),0) reserved,coalesce(sum(CASE WHEN state='Pago' THEN amount ELSE 0 END),0) paid FROM payouts WHERE user_id=?",
    user,
  );
  const net = e.released - p.reserved - p.paid;
  return {
    ...e,
    ...p,
    available: Math.max(0, net),
    adjustment: Math.max(0, -net),
  };
}
function recordPaid(e: Extract<Event, { type: "order.paid" }>) {
  const owner = one<User>(
    "SELECT * FROM users WHERE coupon=?",
    e.coupon.toUpperCase(),
  );
  if (
    !owner ||
    owner.status !== "ativo" ||
    owner.email === e.buyerEmail.trim().toLowerCase()
  )
    throw new UserError("Cupom inelegível para esta compra.");
  if (e.paidAt > now() + 60 || (e.paidAt < owner.created && !owner.demo))
    throw new UserError("Data de pagamento inválida.");
  const plan = planAt(e.paidAt);
  if (!plan) throw new UserError("Cadastre um plano vigente para o pagamento.");
  const base = e.items.reduce((sum, item) => sum + item.netCents, 0);
  if (base > 100000000) throw new UserError("Total fora do limite do pedido.");
  const items = JSON.stringify(e.items);
  const existing = one<{
    owner: string;
    base: number;
    items: string;
    created: number;
  }>("SELECT * FROM orders WHERE id=?", e.orderId);
  if (existing) {
    if (
      existing.owner !== owner.id ||
      existing.base !== base ||
      existing.items !== items ||
      existing.created !== e.paidAt
    )
      throw new UserError("Pedido já registrado com dados diferentes.");
    return;
  }
  run(
    "INSERT INTO orders(id,coupon,owner,base,items,created,plan) VALUES(?,?,?,?,?,?,?)",
    e.orderId,
    owner.coupon,
    owner.id,
    base,
    items,
    e.paidAt,
    plan.id,
  );
  const buyer = one<{ id: string }>(
    "SELECT id FROM users WHERE email=?",
    e.buyerEmail.trim().toLowerCase(),
  );
  if (buyer) run("INSERT INTO order_buyers VALUES(?,?)", e.orderId, buyer.id);
  const rates: number[] = JSON.parse(plan.rates);
  const credit = (beneficiary: User, depth: number, bps: number) => {
    if (
      beneficiary.status !== "ativo" ||
      beneficiary.email === e.buyerEmail.toLowerCase()
    )
      return;
    const amount = Math.round((base * bps) / 10000);
    if (amount)
      run(
        "INSERT INTO entries(order_id,user_id,level,bps,value,kind,available,created) VALUES(?,?,?,?,?,'Venda',?,?)",
        e.orderId,
        beneficiary.id,
        depth,
        bps,
        amount,
        e.paidAt + plan.hold * 86400,
        e.paidAt,
      );
  };
  if (plan.inviter_bps !== null) {
    credit(owner, 1, rates[rank(owner.id, plan, e.paidAt).level - 1]);
    const inviter =
      owner.sponsor &&
      one<User>("SELECT * FROM users WHERE id=?", owner.sponsor);
    if (inviter) credit(inviter, 2, plan.inviter_bps);
    return;
  }
  // Eventos antigos seguem a política vigente no momento do pagamento.
  let u: User | undefined = owner;
  for (let i = 0; u && i < rates.length; i++) {
    if (rank(u.id, plan, e.paidAt).level >= i + 1) credit(u, i + 1, rates[i]);
    u = u.sponsor
      ? one<User>("SELECT * FROM users WHERE id=?", u.sponsor)
      : undefined;
  }
}
function refund(e: Exclude<Event, { type: "order.paid" }>) {
  const order = one<{ base: number; refunded: number }>(
    "SELECT base,refunded FROM orders WHERE id=?",
    e.orderId,
  );
  if (!order || order.refunded + e.refundedCents > order.base)
    throw new UserError("Estorno excede a base ou pedido inexistente.");
  const updated = order.refunded + e.refundedCents;
  for (const c of rows<{
    user_id: string;
    bps: number;
    level: number;
    value: number;
    available: number;
  }>("SELECT * FROM entries WHERE order_id=? AND kind='Venda'", e.orderId)) {
    const roundedShare = (refunded: number) =>
      Number(
        (2n * BigInt(c.value) * BigInt(refunded) + BigInt(order.base)) /
          (2n * BigInt(order.base)),
      );
    const debit = roundedShare(updated) - roundedShare(order.refunded);
    if (debit)
      run(
        "INSERT INTO entries(order_id,user_id,level,bps,value,kind,available,created) VALUES(?,?,?,?,?,'Estorno',?,?)",
        e.orderId,
        c.user_id,
        c.level,
        c.bps,
        -debit,
        c.available,
        now(),
      );
  }
  run("UPDATE orders SET refunded=? WHERE id=?", updated, e.orderId);
}
export function processEvent(raw: unknown) {
  const e = eventSchema.parse(raw),
    hash = createHash("sha256").update(JSON.stringify(e)).digest("hex");
  return tx(() => {
    const prior = one<{ payload: string }>(
      "SELECT payload FROM events WHERE id=?",
      e.eventId,
    );
    if (prior && prior.payload !== hash)
      throw new UserError("Identificador reutilizado com conteúdo diferente.");
    if (prior) return "repetido";
    if (e.type === "order.paid") recordPaid(e);
    else refund(e);
    run("INSERT INTO events VALUES(?,?)", e.eventId, hash);
    audit("pedidos", e.type, e.orderId, e.eventId);
    return "registrado";
  });
}
export function requestPayout(
  user: User,
  amount: number,
  pix: string,
  nonce: string,
) {
  const key = pix.trim();
  if (
    !/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\d{11}|\d{14}|\+\d{10,15}|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i.test(
      key,
    ) ||
    key.length > 120
  )
    throw new UserError("Confira a chave Pix informada.");
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw new UserError("Informe um valor válido.");
  return tx(() => {
    if (
      one(
        "SELECT id FROM audit WHERE actor=? AND action='saque.form' AND ref=?",
        user.id,
        nonce,
      )
    )
      return;
    if (user.status !== "ativo" || amount > wallet(user.id).available)
      throw new UserError("Saldo disponível insuficiente ou conta suspensa.");
    const ref = randomUUID();
    run(
      "INSERT INTO payouts VALUES(?,?,?,?,?,'Solicitado',NULL,?)",
      ref,
      user.id,
      amount,
      seal(key),
      "••••" + key.slice(-4),
      now(),
    );
    audit(user.id, "saque.solicitado", ref);
    audit(user.id, "saque.form", nonce);
  });
}
export function settle(
  actor: string,
  ref: string,
  state: string,
  receipt: string,
) {
  tx(() => {
    const p = one<{ state: string; user_id: string }>(
      "SELECT state,user_id FROM payouts WHERE id=?",
      ref,
    );
    if (!p || !["Aprovado", "Pago", "Cancelado"].includes(state))
      throw new UserError("Solicitação inválida.");
    if (p.state === state) return;
    if (
      !["Solicitado", "Aprovado"].includes(p.state) ||
      (state === "Pago" && (p.state !== "Aprovado" || receipt.length < 4))
    )
      throw new UserError(
        "Aprove o saque e informe a referência do comprovante.",
      );
    if (
      state !== "Cancelado" &&
      (wallet(p.user_id).adjustment ||
        one<User>("SELECT status FROM users WHERE id=?", p.user_id).status !==
          "ativo")
    )
      throw new UserError("Saldo ou conta exige análise.");
    run("UPDATE payouts SET state=?,receipt=? WHERE id=?", state, receipt, ref);
    audit(actor, "saque." + state, ref, receipt);
  });
}
