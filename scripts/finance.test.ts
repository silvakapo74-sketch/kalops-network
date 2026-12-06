import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
process.env.KALOPS_DATA_DIR = mkdtempSync(join(tmpdir(), "kalops-test-"));
process.env.KALOPS_MODE = "sandbox";
const { newUser, one, run, now } = await import("../lib/db.ts");
const { processEvent, requestPayout, settle, wallet } =
  await import("../lib/finance.ts");
test("pagamento, idempotência, reserva, pagamento manual e estornos proporcionais", () => {
  const u = newUser(
    "Revenda",
    "qa@example.invalid",
    "exclusivo-para-teste",
    null,
  );
  const e = {
    type: "order.paid",
    orderId: "P-1",
    eventId: "E-1",
    coupon: u.coupon,
    paidAt: now(),
    buyerEmail: "cliente@example.invalid",
    items: [{ sku: "seco", quantity: 1, netCents: 3400 }],
  };
  assert.equal(processEvent(e), "registrado");
  assert.equal(processEvent(e), "repetido");
  processEvent({ ...e, eventId: "outra-entrega" });
  assert.equal(wallet(u.id).available, 238);
  assert.throws(() => processEvent({ ...e, orderId: "P-2" }));
  assert.throws(() =>
    processEvent({
      ...e,
      eventId: "self",
      orderId: "P-2",
      buyerEmail: u.email,
    }),
  );
  const nonce = randomUUID();
  requestPayout(u, 238, "qa@example.invalid", nonce);
  requestPayout(u, 238, "qa@example.invalid", nonce);
  assert.equal(wallet(u.id).reserved, 238);
  assert.equal(wallet(u.id).available, 0);
  assert.throws(() => requestPayout(u, 1, "qa@example.invalid", randomUUID()));
  const id = one<{ id: string }>(
    "SELECT id FROM payouts WHERE user_id=?",
    u.id,
  ).id;
  assert.throws(() => settle("admin", id, "Pago", "ref-1"));
  settle("admin", id, "Aprovado", "conferido");
  settle("admin", id, "Pago", "comprovante-1");
  assert.equal(wallet(u.id).paid, 238);
  const r = {
    type: "order.refunded",
    eventId: "R1",
    orderId: "P-1",
    refundedCents: 1100,
  };
  processEvent(r);
  processEvent(r);
  assert.equal(wallet(u.id).adjustment, 77);
  processEvent({
    ...r,
    type: "order.chargeback",
    eventId: "R2",
    refundedCents: 2300,
  });
  assert.equal(wallet(u.id).total, 0);
  assert.throws(() => processEvent({ ...r, eventId: "R3" }));
});
test("graduação desbloqueia nível e o plano fica associado ao pedido", () => {
  const s = newUser(
    "Equipe",
    "rede@example.invalid",
    "exclusivo-para-teste",
    null,
  );
  const u = newUser(
    "Indicado",
    "indicado@example.invalid",
    "exclusivo-para-teste",
    s.id,
  );
  const e = {
    type: "order.paid",
    orderId: "P-3",
    eventId: "E-3",
    coupon: u.coupon,
    paidAt: now(),
    buyerEmail: "outra@example.invalid",
    items: [{ sku: "seco", quantity: 150, netCents: 510000 }],
  };
  processEvent(e);
  assert.equal(wallet(s.id).total, 20400);
  assert.equal(wallet(u.id).total, 35700);
  run(
    "INSERT INTO plans(starts,rates,goals,hold) VALUES(?,?,?,?)",
    now() + 86400,
    "[100,0,0,0,0]",
    "[0,1,2,3,4]",
    10,
  );
  assert.equal(
    one<{ plan: number }>("SELECT plan FROM orders WHERE id=?", e.orderId).plan,
    1,
  );
});
