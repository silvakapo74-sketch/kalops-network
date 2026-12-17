import { one } from "./db.ts";

// Mesmo calendário de volume() em São Paulo. Este recorte serve apenas
// para conferir as vendas do titular, sem calcular graduação ou créditos.
export function couponSalesWindow(userId: string, time: number) {
  const local = new Date((time - 10800) * 1000);
  const start =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, 3) / 1000;
  return {
    where: "o.owner = ? AND o.created BETWEEN ? AND ? AND o.base > o.refunded",
    params: [userId, start, time] as const,
  };
}

export function volumeBreakdown(
  userId: string,
  time: number,
  total: number,
  members: { depth: number }[],
) {
  const eligible = members.filter((m) => m.depth <= 4).length;
  // Não individualizar a atividade de equipes pequenas, mesmo na resposta
  // enviada ao navegador. O total vem sempre do cálculo vigente do painel.
  if (eligible > 0 && eligible < 3) return null;

  const { where, params } = couponSalesWindow(userId, time);
  const { personal, orders } = one<{ personal: number; orders: number }>(
    `SELECT coalesce(sum(o.base - o.refunded), 0) personal, count(*) orders
     FROM orders o WHERE ${where}`,
    ...params,
  );
  return { personal, orders, team: total - personal };
}
