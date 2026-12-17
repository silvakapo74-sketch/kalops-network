import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

process.env.KALOPS_DATA_DIR = mkdtempSync(join(tmpdir(), "kalops-admin-"));
process.env.KALOPS_MODE = "sandbox";
const { run } = await import("../lib/db.ts");
const { directory, directoryLink, exportOrders, exportScope, timeSinceSale } =
  await import("../lib/admin-directory.ts");

const first = Date.UTC(2026, 11, 1, 3) / 1000;
const end = first + 1;

for (const [id, name] of [
  ["AG", "Ágata Gonçalves"],
  ["CA", "Camila Luz"],
  ["SU", "Conta suspensa"],
  ["ES", "Estorno total"],
  ["EP", "Estorno parcial"],
  ["ON", "Ontem"],
  ["AN", "Mês anterior"],
  ["AD", "Admin"],
]) {
  run(
    `INSERT INTO users(id, name, email, pass, coupon, role, status, terms, created)
     VALUES(?, ?, ?, '', ?, ?, ?, 'teste', ?)`,
    id,
    name,
    id + "@example.invalid",
    "KLP-" + id,
    id === "AD" ? "admin" : "reseller",
    id === "SU" ? "suspenso" : "ativo",
    first - 40 * 86400,
  );
}
run("UPDATE users SET sponsor='CA' WHERE id='EP'");
for (const [id, at, refunded] of [
  ["ON", first - 1, 0],
  ["AN", first - 31 * 86400, 0],
  ["ES", first, 100],
  ["EP", first, 40],
] as const) {
  run(
    `INSERT INTO orders(id, coupon, owner, base, refunded, items, created)
     VALUES(?, ?, ?, 100, ?, '[]', ?)`,
    id,
    "KLP-" + id,
    id,
    refunded,
    at,
  );
}

test("a busca ignora acentos e caixa, preserva a grafia e trata símbolos literalmente", () => {
  for (const q of [
    "Ágata",
    "ágata",
    "Agata",
    "GONÇALVES",
    "Gonçalves",
    "klp-ag",
  ]) {
    const { users, summary } = directory({ q }, end);
    assert.equal(summary.count, 1);
    assert.equal(users[0].name, "Ágata Gonçalves");
  }
  for (const q of ["%", "_", "'"]) {
    assert.equal(directory({ q }, end).summary.count, 0);
  }
});

test("cartão e seletor mantêm a mesma busca sem restringir os totais da rede", () => {
  const link = directoryLink("inicio", "Camila Luz");
  const url = new URL(link, "https://example.invalid");
  const fromCard = directory(Object.fromEntries(url.searchParams), end);
  const fromSelect = directory({ grupo: "inicio", q: "Camila Luz" }, end);
  assert.deepEqual(fromCard, fromSelect);
  assert.equal(url.hash, "#lista");
  assert.equal(fromCard.summary.count, 1);
  assert.equal(fromCard.summary.inicio, 4);
  assert.equal(fromCard.summary.total, 7);
  assert.equal(
    directoryLink("ativos", "A&B", 2),
    "?grupo=ativos&q=A%26B&p=2#lista",
  );
});

test("orientação exclui suspensos e estornos totais, sem tratar indicação como venda", () => {
  const { users } = directory({ grupo: "orientar" }, end);
  assert.deepEqual(
    users.map((u) => u.coupon),
    ["KLP-AG", "KLP-CA"],
  );
  const sales = directory({ grupo: "vendas" }, end);
  assert.equal(sales.summary.count, 1);
  assert.equal(sales.users[0].sales, 60);
});

test("a virada do mês em São Paulo preserva o intervalo real desde a última venda", () => {
  const { users, start } = directory({ grupo: "retomar" }, end);
  assert.equal(start, first);
  assert.deepEqual(
    users.map((u) => timeSinceSale(u.last_sale!, end)),
    ["Há 31 dias", "Há menos de 1 h"],
  );
});

test("a prévia do CSV inclui pedidos de outros meses e estornos totais", () => {
  assert.deepEqual(exportScope(), {
    count: 4,
    period: "31/10/2026 a 01/12/2026",
  });
  const all = exportOrders(new URLSearchParams(), end);
  assert.equal(all?.length, 4);
  assert.ok(all.some((row) => row.refunded === row.base));
  assert.deepEqual(Object.keys(all[0]), [
    "order_id",
    "coupon",
    "base",
    "refunded",
    "total",
    "plan",
    "seq",
  ]);
});

test("uma busca sem venda própria não exporta pedidos de indicados nem da rede", () => {
  const filter = { grupo: "inicio", q: "Camila" };
  assert.deepEqual(exportScope(filter, end), { count: 0, period: "" });
  const params = new URLSearchParams({ escopo: "lista", ...filter });
  assert.deepEqual(exportOrders(params, end), []);
  params.set("q", "inexistente");
  assert.deepEqual(exportOrders(params, end), []);
});

test("o CSV combina grupo e busca com as mesmas regras da lista", () => {
  const filter = { grupo: "retomar", q: "MES ANTERIOR" };
  const params = new URLSearchParams({ escopo: "lista", ...filter });
  assert.deepEqual(exportScope(filter, end), {
    count: 1,
    period: "31/10/2026",
  });
  const orders = exportOrders(params, end);
  assert.deepEqual(
    orders?.map((row) => row.coupon),
    directory(filter, end).users.map((user) => user.coupon),
  );
  params.set("grupo", "vendas");
  assert.deepEqual(exportOrders(params, end), []);
  assert.deepEqual(
    exportOrders(new URLSearchParams("escopo=lista&grupo=inicio"), end)?.map(
      (row) => row.order_id,
    ),
    ["ES"],
  );
});

test("escopos, grupos e filtros ambíguos não liberam a exportação completa", () => {
  for (const query of [
    "escopo=geral",
    "escopo=lista",
    "grupo=ativos",
    "q=Camila",
    "escopo=lista&grupo=todos&q=+",
    "escopo=lista&grupo=invalido&q=Camila",
    "escopo=lista&grupo=ativos&grupo=inicio",
    "escopo=lista&grupo=ativos&q=Camila&q=Ana",
    "escopo=lista&grupo=ativos&p=2",
    "escopo=lista&grupo=ativos&q=%00",
    "escopo=lista&q=" + "a".repeat(101),
  ]) {
    assert.equal(exportOrders(new URLSearchParams(query), end), null, query);
  }
  assert.equal(exportScope({}, end).count, 0);
  assert.equal(exportScope({ grupo: "invalido" }, end).count, 0);
});

test("o CSV inclui todas as páginas e pedidos anteriores pelo titular original", () => {
  run("SAVEPOINT paginas");
  try {
    for (let i = 0; i < 21; i++) {
      const id = "LOJA" + i;
      run(
        `INSERT INTO users(id, name, email, pass, coupon, terms, created)
         VALUES(?, ?, ?, '', ?, 'teste', ?)`,
        id,
        "Loja " + i,
        id + "@example.invalid",
        id,
        first - 86400,
      );
      run(
        `INSERT INTO orders(id, coupon, owner, base, items, created)
         VALUES(?, ?, ?, 100, '[]', ?)`,
        id,
        id,
        id,
        first,
      );
    }
    run(
      `INSERT INTO orders(id, coupon, owner, base, items, created)
       VALUES('antigo', 'CUPOM-ANTIGO', 'LOJA9', 100, '[]', ?)`,
      first - 1,
    );
    const filter = { grupo: "vendas", q: "Loja" };
    assert.equal(directory(filter, end).pages, 2);
    const params = new URLSearchParams({ escopo: "lista", ...filter });
    const orders = exportOrders(params, end);
    assert.equal(orders?.length, 22);
    assert.equal(orders.at(-1)?.order_id, "antigo");
    assert.deepEqual(exportScope(filter, end), {
      count: orders.length,
      period: "30/11/2026 a 01/12/2026",
    });
  } finally {
    run("ROLLBACK TO paginas");
    run("RELEASE paginas");
  }
});
