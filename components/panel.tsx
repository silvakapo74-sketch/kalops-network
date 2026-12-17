import Image from "next/image";
import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import {
  ArrowUpRight,
  ArrowRight,
  ShoppingBag,
  Wallet,
  UsersRound,
  Package,
  ChartNoAxesCombined,
} from "lucide-react";
import { randomUUID } from "node:crypto";
import { Copy, Reveal } from "./client";
import { CommissionChart } from "./commission-chart";
import s from "./overview.module.css";
import { GradeProgress } from "./grade-progress";
import { MonthlyVolume } from "./monthly-volume";
import { volumeBreakdown } from "@/lib/monthly-sales";
import { EntryRow } from "./entry-row";
import { Button } from "./ui/button";
import { type User, rows, now } from "@/lib/db";
import { date, money, products } from "@/lib/catalog";
import { wallet, planAt, rank, team, volume } from "@/lib/finance";
import { withdraw } from "@/lib/actions";

export type Query = {
  periodo?: string;
  ok?: string;
  erro?: string;
  dias?: string;
  q?: string;
  nivel?: string;
  p?: string;
};
export function Notice({ q }: { q: Query }) {
  return q.erro || q.ok ? (
    <p role="status" className={"message " + (q.erro ? "error" : "")}>
      {q.erro || q.ok}
    </p>
  ) : null;
}
export function Title({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="heading">
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>
  );
}
type Entry = {
  id: number;
  seq: number;
  inviter_bps: number | null;
  items: string;
  kind: string;
  created: number;
  level: number;
  bps: number;
  value: number;
  available: number;
  base: number;
  plan: number;
};
// O gráfico e o extrato usam os mesmos dias de calendário de São Paulo.
function windowStart(days: number) {
  return (Math.floor((now() - 10800) / 86400) - days + 1) * 86400 + 10800;
}
function ledger(user: string, days: number, limit: number, offset = 0) {
  const start = windowStart(days);
  return rows<Entry>(
    `SELECT e.*,o.base,o.plan,o.items,n.seq,p.inviter_bps FROM entries e JOIN orders o ON o.id=e.order_id JOIN order_numbers n ON n.order_id=o.id JOIN plans p ON p.id=o.plan WHERE e.user_id=? AND e.created>=? AND e.created<? ORDER BY e.created DESC,e.id DESC LIMIT ? OFFSET ?`,
    user,
    start,
    start + days * 86400,
    limit,
    offset,
  );
}
type OrderItem = { sku: string; quantity: number; netCents: number };

export function ProductThumb({ sku }: { sku: string }) {
  const photo = products.find((p) => p.id === sku)?.photo;
  return (
    <span className="ledger-thumb" aria-hidden="true">
      {photo ? (
        <Image
          src={"/produtos/" + photo}
          alt=""
          width={48}
          height={56}
          sizes="48px"
        />
      ) : (
        <Package size={19} />
      )}
    </span>
  );
}
function EntryDetails({ entry, items }: { entry: Entry; items: OrderItem[] }) {
  // A comissão é arredondada por pedido. As diferenças entre os acumulados
  // distribuem os centavos entre os itens preservando o total da venda.
  let subtotal = 0;
  let allocated = 0;
  const lines = items.map((item) => {
    subtotal += item.netCents;
    const accrued = Math.round((subtotal * entry.bps) / 10000);
    const commission = accrued - allocated;
    allocated = accrued;
    return { ...item, commission };
  });
  const refund = entry.kind === "Estorno";
  return (
    <div className="entry-breakdown">
      <div className="breakdown-title">
        <h3>{refund ? "Produtos da venda original" : "Produtos vendidos"}</h3>
        <span>{items.length}</span>
      </div>
      <table className="line-items">
        <thead>
          <tr>
            <th scope="col">Produto</th>
            <th scope="col">Qtd.</th>
            <th scope="col">Valor unit.</th>
            <th scope="col">Subtotal</th>
            <th scope="col">Sua comissão</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((item, index) => (
            <tr key={index}>
              <th scope="row">
                <div className="line-product">
                  <ProductThumb sku={item.sku} />
                  <div>
                    <strong>
                      {products.find((p) => p.id === item.sku)?.name ??
                        item.sku}
                    </strong>
                    <small>SKU: {item.sku}</small>
                  </div>
                </div>
              </th>
              <td data-label="Qtd.">{item.quantity}</td>
              <td
                data-label="Valor unit."
                title="Subtotal líquido dividido pela quantidade"
              >
                {money(item.netCents / item.quantity)}
              </td>
              <td data-label="Subtotal">{money(item.netCents)}</td>
              <td data-label="Sua comissão">
                <strong>{money(item.commission)}</strong>
                <small>{(entry.bps / 100).toLocaleString("pt-BR")}%</small>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="entry-total">
        <span>Comissão total da venda</span>
        <strong>{money(allocated)}</strong>
      </div>
      {refund && (
        <div className="entry-total">
          <span>Estorno deste lançamento</span>
          <strong>{money(entry.value)}</strong>
        </div>
      )}
    </div>
  );
}
export function Entries({
  data,
  full = false,
}: {
  data: Entry[];
  full?: boolean;
}) {
  return data.length ? (
    <div className={full ? "scroller statement-ledger" : "scroller"}>
      <table>
        <thead>
          <tr>
            <th>{full ? "Produto / pedido" : "Pedido"}</th>
            <th>Data</th>
            {full && (
              <>
                <th>Base do pedido</th>
                <th>Origem / taxa</th>
                <th>Regra</th>
              </>
            )}
            <th>Estado do crédito</th>
            <th className="right">Comissão</th>
          </tr>
        </thead>
        <tbody>
          {data.map((e, index) => {
            const items: OrderItem[] = JSON.parse(e.items);
            const first = items[0];
            const code = orderCode(e.seq);
            const origin =
              e.inviter_bps === null
                ? e.level + "º nível"
                : e.level === 1
                  ? "Meu cupom"
                  : "Convite direto";
            const status =
              e.kind === "Estorno"
                ? "Estornado"
                : e.available <= now()
                  ? "Liberado"
                  : "Pendente";
            return (
              <EntryRow
                key={e.id}
                orderId={code}
                entranceIndex={full ? index : undefined}
                summary={
                  full && first ? (
                    <>
                      <ProductThumb sku={first.sku} />
                      <span className="ledger-identity">
                        <strong>
                          {products.find((p) => p.id === first.sku)?.name ??
                            first.sku}
                        </strong>
                        <small>
                          Pedido {code}
                          {items.length > 1 &&
                            ` · +${items.length - 1} ${items.length === 2 ? "item" : "itens"}`}
                        </small>
                      </span>
                    </>
                  ) : undefined
                }
                columns={full ? 7 : 4}
                details={
                  <>
                    {!full && (
                      <div className={s.compactDate}>
                        {date(e.created)} · {origin}
                      </div>
                    )}
                    {full && (
                      <div className="mobile-ledger-meta">
                        <span>
                          {date(e.created)} · {status}
                        </span>
                        <span>
                          Base: {money(e.base)} · {origin} · Regra v{e.plan}
                        </span>
                      </div>
                    )}
                    <EntryDetails entry={e} items={items} />
                  </>
                }
              >
                <td>{date(e.created)}</td>
                {full && (
                  <>
                    <td>{money(e.base)}</td>
                    <td>
                      {origin} · {(e.bps / 100).toLocaleString("pt-BR")}%
                    </td>
                    <td>v{e.plan}</td>
                  </>
                )}
                <td>
                  <span className="tag">{status}</span>
                </td>
                <td className="right amount">{money(e.value)}</td>
              </EntryRow>
            );
          })}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="empty">
      As comissões aparecerão aqui quando um pedido com seu cupom for
      confirmado.
    </p>
  );
}
const period = (q: Query) =>
  [7, 30, 90].includes(Number(q.dias)) ? Number(q.dias) : 30;
function Filter({ days }: { days: number }) {
  return (
    <form className="filter">
      <select aria-label="Período" name="dias" defaultValue={days}>
        {[7, 30, 90].map((n) => (
          <option key={n} value={n}>
            {n} dias
          </option>
        ))}
      </select>
      <button>Aplicar</button>
    </form>
  );
}
function Trend({ id, days }: { id: string; days: number }) {
  const start = windowStart(days),
    first = (start - 10800) / 86400;
  const data = rows<{ day: number; v: number; personal: number }>(
    `SELECT CAST((created-10800)/86400 AS INTEGER) day, sum(value) v,
       sum(CASE WHEN level=1 THEN value ELSE 0 END) personal
     FROM entries WHERE user_id=? AND created>=? AND created<? GROUP BY day`,
    id,
    start,
    start + days * 86400,
  );
  const values = Array.from(
    { length: days },
    (_, i) => data.find((d) => d.day === first + i)?.v || 0,
  );
  const personal = data.reduce((sum, item) => sum + item.personal, 0);
  return (
    <CommissionChart
      key={`${start}-${days}`}
      values={values}
      personal={personal}
      start={start}
    />
  );
}

export function Overview({ u, q }: { u: User; q: Query }) {
  const time = now(),
    w = wallet(u.id),
    plan = planAt(time),
    r = plan ? rank(u.id, plan, time) : null,
    total = r?.volume ?? volume(u.id, time),
    d = period(q);
  const members = team(u.id);
  const direct = members.filter((m) => m.depth === 1).length;

  return (
    <Reveal>
      <Notice q={q} />
      <div className={s.greeting}>
        <h1>Olá, {u.name.split(" ")[0]}.</h1>
        <Link className="btn primary" href="/painel/catalogo">
          <ShoppingBag size={16} /> Ver catálogo
        </Link>
      </div>
      <div className={s.overview}>
        <section className={s.wallet}>
          <div className={s.eyebrow}>
            <Wallet size={17} /> Saldo disponível
          </div>
          <strong className={s.number}>{money(w.available)}</strong>
          <Link href="/painel/saques">
            Solicitar saque <ArrowUpRight size={16} />
          </Link>
          <div className={s.extra}>
            <span>
              A liberar <b>{money(w.pending)}</b>
            </span>
            <span>
              Total recebido <b>{money(w.paid)}</b>
            </span>
          </div>
        </section>
        <section className={`card ${s.stat}`}>
          <div className={s.eyebrow}>
            <ChartNoAxesCombined size={18} /> Volume mensal
          </div>
          <strong className={s.number}>{money(total)}</strong>
          <p>Vendas líquidas para graduação</p>
          <MonthlyVolume
            time={time}
            total={total}
            breakdown={volumeBreakdown(u.id, time, total, members)}
          />
        </section>
        <section className={`card ${s.stat}`}>
          <div className={s.eyebrow}>
            <UsersRound size={18} /> Minha rede
          </div>
          <strong className={s.number}>
            {members.length}{" "}
            <small>{members.length === 1 ? "pessoa" : "pessoas"}</small>
          </strong>
          <p>
            {direct === 1
              ? "1 indicação direta"
              : direct + " indicações diretas"}
          </p>
          <Link href="/painel/rede">
            {members.length ? "Ver equipe" : "Convidar"}{" "}
            <ArrowRight size={15} />
          </Link>
        </section>
      </div>
      <div className={s.grid}>
        <section className={`card ${s.chart}`}>
          <div className={s.between}>
            <h2>Comissões líquidas</h2>
            <nav aria-label="Período das comissões">
              {[7, 30, 90].map((n) => (
                <Link
                  key={n}
                  href={`/painel?dias=${n}`}
                  scroll={false}
                  aria-current={d === n ? "page" : undefined}
                  aria-label={`${n}d · Últimos ${n} dias`}
                >
                  {n}d
                </Link>
              ))}
            </nav>
          </div>
          <Trend id={u.id} days={d} />
        </section>
        {plan && r && <GradeProgress plan={plan} progress={r} />}
      </div>
      <div className={s.grid}>
        <section className={`card ${s.latest}`}>
          <div className="card-top">
            <h2>Últimos lançamentos</h2>
            <Link className="text-link" href={`/painel/extrato?dias=${d}`}>
              Ver extrato <ArrowRight size={14} />
            </Link>
          </div>
          <Entries data={ledger(u.id, d, 5)} />
        </section>
        <section className={`card ${s.codes}`}>
          <h2>Meus cupons</h2>
          <p>Para o cliente comprar</p>
          <div>
            <code>{u.coupon}</code>
            <Copy text={u.coupon} label="Copiar cupom" />
          </div>
          <p>Para o revendedor se cadastrar</p>
          <div>
            <code>{u.invite_code}</code>
            <Copy text={u.invite_code} label="Copiar código" />
          </div>
          <Link href="/painel/rede#convite">
            Compartilhar convite <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
    </Reveal>
  );
}
export function Statement({ u, q }: { u: User; q: Query }) {
  const d = period(q),
    p = Math.min(100000, Math.max(1, parseInt(q.p || "1") || 1)),
    data = ledger(u.id, d, 26, (p - 1) * 25);
  return (
    <>
      <Title
        title="Extrato"
        sub="Consulte a origem, a regra e o valor de cada comissão."
      />
      <section className="card">
        <div className="card-top">
          <h2>Lançamentos</h2>
          <Filter days={d} />
        </div>
        <Entries data={data.slice(0, 25)} full />
        <div className="pager">
          {p > 1 && <Link href={`?dias=${d}&p=${p - 1}`}>← Anterior</Link>}
          {data.length > 25 && (
            <Link href={`?dias=${d}&p=${p + 1}`}>Próxima →</Link>
          )}
        </div>
      </section>
    </>
  );
}
export function Withdrawals({ u, q }: { u: User; q: Query }) {
  const w = wallet(u.id),
    history = rows<{
      id: string;
      amount: number;
      mask: string;
      state: string;
      created: number;
      receipt: string;
    }>(
      "SELECT id,amount,mask,state,created,receipt FROM payouts WHERE user_id=? ORDER BY created DESC",
      u.id,
    );
  return (
    <>
      <Notice q={q} />
      <Title
        title="Saques"
        sub="Solicite o recebimento das suas comissões por Pix."
      />
      <div className="withdraw-grid">
        <section className="card section">
          <div className="metric-label">
            <Wallet size={18} /> Saldo disponível
          </div>
          <strong className="big-money">{money(w.available)}</strong>
          <p>Reservado em solicitações · {money(w.reserved)}</p>
          {w.adjustment > 0 && (
            <p>Valor em conciliação após estornos · {money(w.adjustment)}</p>
          )}
          <form action={withdraw} className="fields">
            <input type="hidden" name="nonce" value={randomUUID()} />
            <label>
              Valor em reais
              <input
                name="amount"
                inputMode="decimal"
                placeholder="0,00"
                required
              />
            </label>
            <label>
              Sua chave Pix
              <input
                name="pix"
                autoComplete="off"
                placeholder="CPF, CNPJ, telefone com +55, e-mail ou EVP"
                required
                maxLength={120}
              />
            </label>
            <Button disabled={!w.available}>
              Solicitar saque <ArrowRight size={16} />
            </Button>
            <small>
              O financeiro confere a titularidade e processa o Pix manualmente.
            </small>
          </form>
        </section>
        <section className="card section">
          <h2>Histórico de saques</h2>
          {history.length ? (
            history.map((p) => (
              <div className="list-row" key={p.id}>
                <div>
                  <b>{money(p.amount)}</b>
                  <small>
                    {date(p.created)} · {p.mask}
                  </small>
                  {p.receipt && <small>Referência · {p.receipt}</small>}
                </div>
                <span className="tag">{p.state}</span>
              </div>
            ))
          ) : (
            <p className="empty">Suas solicitações de saque aparecerão aqui.</p>
          )}
        </section>
      </div>
    </>
  );
}
