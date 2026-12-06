import { current } from "@/lib/session";
import { audit, rows } from "@/lib/db";
export async function GET() {
  const a = await current();
  if (a?.role !== "admin") return new Response(null, { status: 403 });
  const data = rows<{
    order_id: string;
    coupon: string;
    base: number;
    refunded: number;
    total: number;
    plan: number;
  }>(
    `SELECT o.id order_id,o.coupon,o.base,o.refunded,coalesce(sum(e.value),0) total,o.plan FROM orders o LEFT JOIN entries e ON e.order_id=o.id GROUP BY o.id ORDER BY o.created DESC`,
  );
  audit(a.id, "exportacao", "pedidos");
  const escape = (v: unknown) =>
    '"' +
    String(v)
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  return new Response(
    "\ufeffPedido;Cupom;Base centavos;Estorno centavos;Comissão líquida centavos;Plano\r\n" +
      data.map((row) => Object.values(row).map(escape).join(";")).join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv;charset=utf-8",
        "Content-Disposition": "attachment; filename=conciliacao.csv",
        "Cache-Control": "private, no-store",
      },
    },
  );
}
