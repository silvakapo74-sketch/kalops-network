import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { rows, type User } from "@/lib/db";
import { money, date, products } from "@/lib/catalog";
import { updateProfile } from "@/lib/actions";
import { Title, Notice, type Query } from "./panel";
import { Button } from "./ui/button";
export function Profile({ u, q }: { u: User; q: Query }) {
  return (
    <>
      <Notice q={q} />
      <Title
        title="Meu perfil"
        sub="Dados de acesso e identificação na rede."
      />
      <section className="card section">
        <form className="fields" action={updateProfile}>
          <label>
            Nome
            <input
              name="name"
              required
              maxLength={70}
              minLength={2}
              defaultValue={u.name}
            />
          </label>
          <label>
            E-mail de acesso
            <input readOnly value={u.email} />
          </label>
          <label>
            Cupom de compra
            <input readOnly value={u.coupon} />
          </label>
          <label>
            Cupom de indicação
            <input readOnly value={u.invite_code} />
          </label>
          <Button>Salvar nome</Button>
        </form>
      </section>
    </>
  );
}
export function OrderHistory({ u, q }: { u: User; q: Query }) {
  const p = Math.max(1, Math.min(100000, parseInt(q.p || "1") || 1));
  const data = rows<{
    seq: number;
    owner: string;
    base: number;
    items: string;
    refunded: number;
    created: number;
  }>(
    `SELECT o.*,n.seq FROM orders o JOIN order_numbers n ON n.order_id=o.id LEFT JOIN order_buyers b ON b.order_id=o.id WHERE o.owner=? OR b.user_id=? ORDER BY o.created DESC,o.rowid DESC LIMIT 26 OFFSET ?`,
    u.id,
    u.id,
    (p - 1) * 25,
  );
  return (
    <>
      <Title
        title="Pedidos"
        sub="Vendas identificadas com seu cupom e compras vinculadas à sua conta."
      />
      <section className="card section">
        <h2>Histórico</h2>
        {!data.length && (
          <p className="empty">Seus pedidos confirmados aparecerão aqui.</p>
        )}
        {data.slice(0, 25).map((o) => (
          <details key={o.seq} className="admin-row">
            <summary>
              {orderCode(o.seq)} · {date(o.created)} ·{" "}
              {o.owner === u.id ? "Venda com cupom" : "Compra própria"} ·{" "}
              {money(o.base - o.refunded)}
            </summary>
            <small>Estornado {money(o.refunded)}</small>
            {(
              JSON.parse(o.items) as {
                sku: string;
                quantity: number;
                netCents: number;
              }[]
            ).map((item, i) => (
              <div className="list-row" key={i}>
                <b>
                  {products.find((p) => p.id === item.sku)?.name || item.sku} ×{" "}
                  {item.quantity}
                </b>
                <span>{money(item.netCents)}</span>
              </div>
            ))}
          </details>
        ))}
        <div className="pager">
          {p > 1 && <Link href={`?p=${p - 1}`}>← Anterior</Link>}
          {data.length > 25 && <Link href={`?p=${p + 1}`}>Próxima →</Link>}
        </div>
      </section>
    </>
  );
}
