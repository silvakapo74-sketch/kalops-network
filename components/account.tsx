import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import { now, rows, type User } from "@/lib/db";
import { couponSalesWindow } from "@/lib/monthly-sales";
import { money, date, products } from "@/lib/catalog";
import { updateProfile } from "@/lib/actions";
import { ChevronDown } from "lucide-react";
import { Title, Notice, ProductThumb, type Query } from "./panel";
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
  const monthly = q.periodo === "mes";
  const time = now();
  const { where, params } = monthly
    ? couponSalesWindow(u.id, time)
    : { where: "o.owner=? OR b.user_id=?", params: [u.id, u.id] };
  const pageLink = (page: number) =>
    `?${monthly ? "periodo=mes&" : ""}p=${page}`;
  const data = rows<{
    seq: number;
    owner: string;
    base: number;
    items: string;
    refunded: number;
    created: number;
  }>(
    `SELECT o.*,n.seq FROM orders o JOIN order_numbers n ON n.order_id=o.id LEFT JOIN order_buyers b ON b.order_id=o.id WHERE ${where} ORDER BY o.created DESC,o.rowid DESC LIMIT 26 OFFSET ?`,
    ...params,
    (p - 1) * 25,
  );
  return (
    <>
      <Title
        title="Pedidos"
        sub={
          monthly
            ? "Vendas do seu cupom que contam para a graduação neste mês, já descontados os estornos."
            : "Vendas identificadas com seu cupom e compras vinculadas à sua conta."
        }
      />
      <section className="card section">
        <div className="order-period">
          <h2>
            {monthly
              ? "Meu cupom · " +
                new Intl.DateTimeFormat("pt-BR", {
                  month: "long",
                  year: "numeric",
                  timeZone: "America/Sao_Paulo",
                }).format(time * 1000)
              : "Histórico"}
          </h2>
          <Link
            href={monthly ? "/painel/pedidos" : "/painel/pedidos?periodo=mes"}
          >
            {monthly ? "Ver histórico completo" : "Meu cupom neste mês"}
          </Link>
        </div>
        {!data.length && (
          <p className="empty">
            {monthly
              ? "Ainda não há vendas líquidas com seu cupom neste mês."
              : "Seus pedidos confirmados aparecerão aqui."}
          </p>
        )}
        {data.slice(0, 25).map((o) => {
          const items: { sku: string; quantity: number; netCents: number }[] =
            JSON.parse(o.items);
          const first = items[0];
          return (
            <details key={o.seq} className="order-card">
              <summary>
                <ProductThumb sku={first.sku} />
                <span>
                  <b>
                    {products.find((p) => p.id === first.sku)?.name ??
                      first.sku}
                    {items.length > 1 && " +" + (items.length - 1)}
                  </b>
                  <small>
                    {orderCode(o.seq)} · {date(o.created)} ·{" "}
                    {o.owner === u.id ? "Venda com cupom" : "Compra própria"}
                  </small>
                </span>
                <strong>{money(o.base - o.refunded)}</strong>
                <ChevronDown aria-hidden="true" size={16} />
              </summary>
              <small>Estornado {money(o.refunded)}</small>
              {items.map((item, i) => (
                <div className="list-row" key={i}>
                  <b>
                    {products.find((p) => p.id === item.sku)?.name || item.sku}{" "}
                    × {item.quantity}
                  </b>
                  <span>{money(item.netCents)}</span>
                </div>
              ))}
            </details>
          );
        })}
        <div className="pager">
          {p > 1 && <Link href={pageLink(p - 1)}>← Anterior</Link>}
          {data.length > 25 && <Link href={pageLink(p + 1)}>Próxima →</Link>}
        </div>
      </section>
    </>
  );
}
