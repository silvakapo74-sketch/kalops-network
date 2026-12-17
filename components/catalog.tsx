import { randomUUID } from "node:crypto";
import { TicketPercent } from "lucide-react";
import { simulate } from "@/lib/actions";
import { products } from "@/lib/catalog";
import { sandbox, type User } from "@/lib/db";
import { Notice, Title, type Query } from "./panel";
import { Copy } from "./client";
import { Button } from "./ui/button";
import { CatalogShelf } from "./catalog-shelf";
import styles from "./catalog.module.css";

export function Catalog({ u, q }: { u: User; q: Query }) {
  return (
    <>
      <Notice q={q} />
      <div className={styles.header}>
        <Title
          title="Catálogo de atacado"
          sub="Use o + para reunir produtos em uma mensagem com seu cupom. Preços por unidade."
        />
        <div className={styles.coupon}>
          <TicketPercent size={18} aria-hidden="true" />
          <code>{u.coupon}</code>
          <Copy text={u.coupon} />
        </div>
      </div>
      <CatalogShelf key={u.coupon} coupon={u.coupon} demo={sandbox} />
      {sandbox && (
        <section id="simular" className={styles.simulator}>
          <h2>Simular venda com meu cupom</h2>
          <p>Esta compra de teste aparece no painel e não gera cobrança.</p>
          <form action={simulate} className="inline">
            <input type="hidden" name="nonce" value={randomUUID()} />
            <label>
              Produto
              <select name="sku">
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantidade
              <input
                name="quantity"
                type="number"
                min="1"
                max="500"
                required
                defaultValue="1"
              />
            </label>
            <Button>Confirmar compra de teste</Button>
          </form>
        </section>
      )}
    </>
  );
}
