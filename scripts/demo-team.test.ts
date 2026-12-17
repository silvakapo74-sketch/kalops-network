import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

process.env.KALOPS_DATA_DIR = mkdtempSync(join(tmpdir(), "kalops-demo-"));
process.env.KALOPS_MODE = "sandbox";
const { db, newUser, one } = await import("../lib/db.ts");
const { seedDemoTeam } = await import("../lib/demo-team.ts");
const { team, wallet } = await import("../lib/finance.ts");

test("a equipe fictícia só é criada para uma conta de demonstração", () => {
  const user = newUser(
    "Conta",
    "conta@example.invalid",
    "senha-de-teste",
    null,
  );
  seedDemoTeam(user);
  seedDemoTeam({ ...user, demo: 1 });
  assert.equal(team(user.id).length, 0);
  assert.equal(wallet(user.id).total, 0);
});

test("a demonstração pode ser retomada sem repetir vendas e comissões", () => {
  const user = newUser(
    "Alex",
    "demo@example.invalid",
    "senha-de-teste",
    null,
    true,
  );
  db().exec(`
    CREATE TEMP TRIGGER interromper BEFORE INSERT ON orders
    WHEN EXISTS (SELECT 1 FROM orders)
    BEGIN SELECT RAISE(ABORT, 'interrupção simulada'); END;
  `);
  assert.throws(() => seedDemoTeam(user), /interrupção simulada/);
  db().exec("DROP TRIGGER interromper");
  seedDemoTeam(user);
  seedDemoTeam(user);

  const members = team(user.id);
  assert.deepEqual(
    members.map((m) => m.depth),
    [1, 1, 1, 2, 2, 3, 4, 5],
  );
  assert.equal(members.filter((m) => m.status === "suspenso").length, 1);
  const sales = one<{ orders: number; sellers: number; direct: number }>(
    `SELECT count(*) orders, count(DISTINCT o.owner) sellers,
      sum(CASE WHEN u.sponsor=? THEN round(o.base * 0.025) ELSE 0 END) direct
     FROM orders o JOIN users u ON u.id=o.owner
     WHERE u.demo=1 AND u.email LIKE '%@example.invalid' AND u.created <= o.created`,
    user.id,
  );
  assert.equal(sales.orders, 9);
  assert.equal(sales.sellers, 6);
  assert.ok(sales.direct > 0);
  assert.equal(wallet(user.id).total, sales.direct);
});
