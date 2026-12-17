import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

process.env.KALOPS_MODE = "sandbox";
process.env.KALOPS_DATA_DIR = mkdtempSync(join(tmpdir(), "kalops-volume-"));
const { run, rows } = await import("../lib/db.ts");
const { team, volume } = await import("../lib/finance.ts");
const { couponSalesWindow, volumeBreakdown } =
  await import("../lib/monthly-sales.ts");

const first = Date.UTC(2026, 11, 1, 3) / 1000;
const end = first + 9000;
for (const [id, sponsor] of [
  ["a", null],
  ["b", "a"],
  ["c", "b"],
  ["d", "c"],
  ["e", "d"],
  ["f", "e"],
  ["outra", null],
] as const) {
  run(
    `INSERT INTO users(id,name,email,pass,coupon,sponsor,terms,created)
     VALUES(?,?,?,'',?,?,'teste',?)`,
    id,
    id,
    id + "@example.invalid",
    "KLP-" + id,
    sponsor,
    first - 86400,
  );
}
for (const [id, owner, base, refunded, created] of [
  ["anterior", "a", 1000, 0, first - 1],
  ["parcial", "a", 1000, 250, first],
  ["total", "a", 2000, 2000, first],
  ["agora", "a", 2000, 0, end],
  ["futuro", "a", 5000, 0, end + 1],
  ["direta", "b", 500, 0, first],
  ["quarta", "e", 900, 100, end],
  ["quinta", "f", 3000, 0, end],
  ["externa", "outra", 12000, 0, end],
] as const) {
  run(
    `INSERT INTO orders(id,coupon,owner,base,refunded,items,created)
     VALUES(?,?,?,?,?,'[]',?)`,
    id,
    "KLP-" + owner,
    owner,
    base,
    refunded,
    created,
  );
}
run("INSERT INTO order_buyers(order_id,user_id) VALUES('externa','a')");

test("a composição usa o valor da graduação e exclui o quinto nível e outras redes", () => {
  const total = volume("a", end);
  assert.equal(total, 4050);
  assert.deepEqual(volumeBreakdown("a", end, total, team("a")), {
    personal: 2750,
    team: 1300,
    orders: 2,
  });
});

test("meu cupom respeita a virada em São Paulo, desconta estornos e ignora compras próprias", () => {
  const { where, params } = couponSalesWindow("a", end);
  const orders = rows<{ id: string }>(
    `SELECT o.id FROM orders o WHERE ${where} ORDER BY o.created`,
    ...params,
  );
  assert.deepEqual(
    orders.map((o) => o.id),
    ["parcial", "agora"],
  );
});

test("equipes de uma ou duas pessoas não recebem valores separados", () => {
  for (const user of ["d", "e"]) {
    assert.equal(
      volumeBreakdown(user, end, volume(user, end), team(user)),
      null,
    );
  }
});

test("quem está sem equipe ou sem vendas vê zero nas parcelas correspondentes", () => {
  assert.deepEqual(volumeBreakdown("f", first, volume("f", first), team("f")), {
    personal: 0,
    team: 0,
    orders: 0,
  });
  assert.deepEqual(volumeBreakdown("f", end, volume("f", end), team("f")), {
    personal: 3000,
    team: 0,
    orders: 1,
  });
});
