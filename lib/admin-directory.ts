import { db, now, one, rows } from "./db.ts";
import { date } from "./catalog.ts";
import { normalizeSearch } from "./search.ts";

// Somente as condições fixas desta lista entram na consulta SQL.
export const filters = [
  { key: "todos", label: "Todos", test: "1" },
  { key: "ativos", label: "Contas ativas", test: "status = 'ativo'" },
  { key: "vendas", label: "Com vendas no mês", test: "sales > 0" },
  { key: "inicio", label: "Sem primeira venda", test: "last_sale IS NULL" },
  {
    key: "orientar",
    label: "Ativas sem pedido",
    test: "status = 'ativo' AND order_count = 0",
  },
  {
    key: "retomar",
    label: "Sem novas vendas",
    test: "last_sale IS NOT NULL AND sales = 0",
  },
  { key: "suspensos", label: "Contas suspensas", test: "status = 'suspenso'" },
];

// O lower() nativo do SQLite só converte caracteres ASCII. Normalizamos
// antes de paginar, mantendo a grafia original dos nomes exibidos.
const registered = new WeakSet<ReturnType<typeof db>>();

export function directoryLink(group: string, search: string, page = 1) {
  const params = new URLSearchParams({ grupo: group });
  if (search) params.set("q", search);
  if (page > 1) params.set("p", String(page));
  return `?${params}#lista`;
}

export function timeSinceSale(lastSale: number, end: number) {
  const hours = Math.floor((end - lastSale) / 3600);
  if (hours < 1) return "Há menos de 1 h";
  if (hours < 24) return `Há ${hours} h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Há 1 dia" : `Há ${days} dias`;
}

// Mesmo início de mês do plano Kalops (São Paulo, UTC-3).
// Cada venda conta uma vez, independentemente dos lançamentos de comissão.
const activity = `
  WITH sales_by_owner AS (
    SELECT owner, COUNT(*) order_count,
      MAX(created) FILTER (WHERE base > refunded) last_sale,
      SUM(base - refunded) FILTER (WHERE created >= ? AND base > refunded) sales
    FROM orders WHERE created <= ? GROUP BY owner
  ), resellers AS (
    SELECT u.id, u.name, u.coupon, u.status, u.created, u.sponsor, s.last_sale,
      COALESCE(s.order_count, 0) order_count,
      COALESCE(s.sales, 0) sales
    FROM users u LEFT JOIN sales_by_owner s ON s.owner = u.id
    WHERE u.role = 'reseller'
  )`;

type Reseller = {
  name: string;
  coupon: string;
  status: string;
  sponsor_name: string | null;
  last_sale: number | null;
  order_count: number;
  sales: number;
};

type Selection = { q?: string; grupo?: string };

function directoryConditions(q: Selection, end: number) {
  const today = new Date((end - 10800) * 1000);
  const start =
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1, 3) / 1000;
  const group = filters.find((f) => f.key === q.grupo) ?? filters[0];
  const search = typeof q.q === "string" ? q.q.trim().slice(0, 100) : "";
  let matches = group.test;
  const args: (number | string)[] = [start, end];
  if (search) {
    const connection = db();
    if (!registered.has(connection)) {
      connection.function("kalops_fold", { deterministic: true }, (name) =>
        normalizeSearch(String(name)),
      );
      registered.add(connection);
    }
    matches +=
      " AND (instr(kalops_fold(name), ?) > 0 OR instr(lower(coupon), ?) > 0)";
    args.push(normalizeSearch(search) || search, search.toLowerCase());
  }
  return { start, group, search, matches, args };
}

export function directory(q: Selection & { p?: string }, end = now()) {
  const { start, group, search, matches, args } = directoryConditions(q, end);
  const summary = one<{
    total: number;
    ativos: number;
    vendas: number;
    inicio: number;
    count: number;
  }>(
    `${activity}
     SELECT COUNT(*) total,
       COUNT(*) FILTER (WHERE status = 'ativo') ativos,
       COUNT(*) FILTER (WHERE sales > 0) vendas,
       COUNT(*) FILTER (WHERE last_sale IS NULL) inicio,
       COUNT(*) FILTER (WHERE ${matches}) count
     FROM resellers`,
    ...args,
  );

  const pageSize = 20;
  const pages = Math.max(1, Math.ceil(summary.count / pageSize));
  const page = Math.min(pages, Math.max(1, parseInt(q.p || "", 10) || 1));
  const users = rows<Reseller>(
    `${activity}
     SELECT r.*, (SELECT name FROM users WHERE id = r.sponsor) sponsor_name
     FROM resellers r WHERE ${matches}
     ORDER BY created DESC, coupon LIMIT ? OFFSET ?`,
    ...args,
    pageSize,
    (page - 1) * pageSize,
  );

  return { start, end, group, search, summary, page, pages, users };
}

// A seleção restringe revendedores, não o período dos pedidos. O vínculo é
// pelo titular, mesmo que o cupom de uma venda antiga tenha mudado.
function reportSource(selection: Selection | undefined, end: number) {
  const from = "FROM orders o JOIN order_numbers n ON n.order_id = o.id";
  if (selection === undefined) return { cte: "", from, args: [] };
  if (
    selection.q !== undefined &&
    (typeof selection.q !== "string" ||
      selection.q.trim().length > 100 ||
      selection.q.includes("\0"))
  )
    return null;
  const { group, search, matches, args } = directoryConditions(selection, end);
  // Na tela um grupo desconhecido volta para Todos. Na exportação, recusamos
  // qualquer seleção inválida ou vazia para não ampliar o arquivo por engano.
  if (
    (selection.grupo !== undefined && selection.grupo !== group.key) ||
    (group.key === "todos" && !search)
  )
    return null;
  return {
    cte: activity,
    from: `${from}
      JOIN (SELECT id FROM resellers WHERE ${matches}) selected
        ON selected.id = o.owner`,
    args,
  };
}

export function exportScope(selection?: Selection, end = now()) {
  const source = reportSource(selection, end);
  if (!source) return { count: 0, period: "" };
  const { count, first, last } = one<{
    count: number;
    first: number | null;
    last: number | null;
  }>(
    `${source.cte}
     SELECT COUNT(*) count, MIN(o.created) first, MAX(o.created) last
     ${source.from}`,
    ...source.args,
  );
  if (first === null || last === null) return { count, period: "" };
  const from = date(first);
  const to = date(last);
  return { count, period: from === to ? from : `${from} a ${to}` };
}

export function exportOrders(params: URLSearchParams, end = now()) {
  let selection: Selection | undefined;
  if (params.size) {
    if (params.get("escopo") !== "lista") return null;
    for (const key of params.keys()) {
      if (
        !["escopo", "grupo", "q"].includes(key) ||
        params.getAll(key).length !== 1
      )
        return null;
    }
    selection = {
      grupo: params.get("grupo") ?? undefined,
      q: params.get("q") ?? undefined,
    };
  }
  const source = reportSource(selection, end);
  if (!source) return null;
  return rows<{
    order_id: string;
    coupon: string;
    base: number;
    refunded: number;
    total: number;
    plan: number;
    seq: number;
  }>(
    `${source.cte}
     SELECT o.id order_id, o.coupon, o.base, o.refunded,
       COALESCE(SUM(e.value), 0) total, o.plan, n.seq
     ${source.from}
     LEFT JOIN entries e ON e.order_id = o.id
     GROUP BY o.id ORDER BY o.created DESC`,
    ...source.args,
  );
}
