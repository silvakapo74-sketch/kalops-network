import { orderCode } from "@/lib/order-code";
import { current } from "@/lib/session";
import { audit } from "@/lib/db";
import { exportOrders } from "@/lib/admin-directory";

export async function GET(request: Request) {
  const a = await current();
  if (a?.role !== "admin") return new Response(null, { status: 403 });
  const { searchParams } = new URL(request.url);
  const data = exportOrders(searchParams);
  if (data === null) {
    return new Response("Filtros de exportação inválidos.", { status: 400 });
  }
  const filtered = searchParams.get("escopo") === "lista";
  if (filtered) audit(a.id, "exportacao", "pedidos", "Lista filtrada");
  else audit(a.id, "exportacao", "pedidos");
  const escape = (v: unknown) =>
    '"' +
    String(v)
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  return new Response(
    "\ufeffPedido;Cupom;Base centavos;Estorno centavos;Comissão líquida centavos;Plano;Código do pedido\r\n" +
      data
        .map(({ seq, ...row }) =>
          [...Object.values(row), orderCode(seq)].map(escape).join(";"),
        )
        .join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv;charset=utf-8",
        "Content-Disposition": filtered
          ? "attachment; filename=conciliacao-lista.csv"
          : "attachment; filename=conciliacao.csv",
        "Cache-Control": "private, no-store",
      },
    },
  );
}
