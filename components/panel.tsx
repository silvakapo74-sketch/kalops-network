import Image from "next/image";
import Link from "next/link";
import { orderCode } from "@/lib/order-code";
import {
  ArrowUpRight,
  ArrowRight,
  TicketPercent,
  Wallet,
  Clock3,
  CircleDollarSign,
  Package,
  ChartNoAxesCombined,
  ListOrdered,
} from "lucide-react";
import { randomUUID } from "node:crypto";
import { Copy, Reveal } from "./client";
import { GradeProgress } from "./grade-progress";
import { EntryRow } from "./entry-row";
import { Button } from "./ui/button";
import { type User, rows, now, sandbox } from "@/lib/db";
import { date, money, products, store } from "@/lib/catalog";
import { wallet, planAt, rank, team } from "@/lib/finance";
import { simulate, withdraw } from "@/lib/actions";

export type Query = {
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
function ledger(user: string, days: number, limit: number, offset = 0) {
  return rows<Entry>(
    `SELECT e.*,o.base,o.plan,o.items,n.seq,p.inviter_bps FROM entries e JOIN orders o ON o.id=e.order_id JOIN order_numbers n ON n.order_id=o.id JOIN plans p ON p.id=o.plan WHERE e.user_id=? AND e.created>=? ORDER BY e.created DESC,e.id DESC LIMIT ? OFFSET ?`,
    user,
    now() - days * 86400,
    limit,
    offset,
  );
}
type OrderItem = { sku: string; quantity: number; netCents: number };

function ProductThumb({ sku }: { sku: string }) {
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
  const today = Math.floor((now() - 10800) / 86400),
    start = (today - days + 1) * 86400 + 10800;
  const data = rows<{ day: number; v: number }>(
    "SELECT CAST((created-10800)/86400 AS INTEGER) day,sum(value) v FROM entries WHERE user_id=? AND created>=? GROUP BY day",
    id,
    start,
  );
  const values = Array.from(
    { length: days },
    (_, i) => data.find((d) => d.day === today - days + 1 + i)?.v || 0,
  );
  const ceiling = Math.max(...values, 100),
    floor = Math.min(...values, 0),
    range = ceiling - floor;
  const points = values.map((v, i) => [
    (i * 600) / (days - 1),
    100 - ((v - floor) * 92) / range,
  ]);
  const line = points
    .map(([x, y]) => x.toFixed(2) + "," + y.toFixed(2))
    .join(" ");
  return (
    <div className="chart">
      <div className="chart-total">
        {money(values.reduce((a, b) => a + b, 0))} <small>no período</small>
      </div>
      <div className="plot">
        <div className="axis">
          <span>{money(ceiling)}</span>
          <span>{money(floor)}</span>
        </div>
        <svg
          viewBox="0 0 600 110"
          preserveAspectRatio="none"
          role="img"
          aria-label="Evolução diária da comissão líquida em reais"
        >
          <defs>
            <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--chart-ink)" stopOpacity=".26" />
              <stop offset="1" stopColor="var(--chart-ink)" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {[8, 54, 100].map((y) => (
            <path
              key={y}
              d={`M0 ${y} H600`}
              stroke="var(--line)"
              strokeDasharray="3 4"
            />
          ))}
          <polygon points={`0,106 ${line} 600,106`} fill="url(#fill)" />
          <polyline
            points={line}
            fill="none"
            stroke="var(--chart-ink)"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2.2"
          />
        </svg>
      </div>
      <div className="dates">
        <span>{date(start)}</span>
        <span>{date(now())}</span>
      </div>
      <details className="sr-data">
        <summary>Valores por dia</summary>
        <ul>
          {values.map((v, i) => (
            <li key={i}>
              {date(start + i * 86400)} · {money(v)}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
export function Overview({ u, q }: { u: User; q: Query }) {
  const w = wallet(u.id),
    plan = planAt(),
    r = plan ? rank(u.id, plan) : null,
    d = period(q);
  return (
    <Reveal>
      <Notice q={q} />
      <div className="page-title">
        <Title
          title="Visão geral"
          sub={`Olá, ${u.name.split(" ")[0]}. Acompanhe o desempenho da sua revenda.`}
        />
        <Link className="btn outline" href="/painel/catalogo">
          Ver catálogo <ArrowUpRight size={15} />
        </Link>
      </div>
      <section className="balance-row">
        <div className="balance">
          <div className="metric-label">
            <Wallet size={18} /> Saldo disponível
          </div>
          <strong>{money(w.available)}</strong>
          <Link href="/painel/saques">
            Solicitar saque <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="card stat">
          <div className="metric-label">
            <Clock3 size={18} /> A liberar
          </div>
          <strong>{money(w.pending)}</strong>
          <small>Comissões em retenção</small>
        </div>
        <div className="card stat">
          <div className="metric-label">
            <CircleDollarSign size={18} /> Total recebido
          </div>
          <strong>{money(w.paid)}</strong>
          <small>Saques pagos por Pix</small>
        </div>
      </section>
      {plan && r && <GradeProgress plan={plan} progress={r} />}
      <div className="middle-row">
        <section className="card chart-card">
          <div className="card-top">
            <h2 className="network-section-title"><ChartNoAxesCombined size={19} aria-hidden="true" /> Comissões</h2>
            <Filter days={d} />
          </div>
          <Trend id={u.id} days={d} />
        </section>
        <section className="card coupon">
          <h2 className="network-section-title"><TicketPercent size={19} aria-hidden="true" /> Cupons da revenda</h2>
          <p>Cupom de compra · para a barbearia usar no pedido.</p>
          <div className="coupon-code">
            {u.coupon}
            <Copy text={u.coupon} />
          </div>
          <p>Cupom de indicação · para outro revendedor se cadastrar.</p>
          <div className="coupon-code">
            {u.invite_code}
            <Copy text={u.invite_code} />
          </div>
          <Link className="text-link" href="/painel/rede">
            Minha rede <ArrowRight size={14} />
          </Link>
        </section>
      </div>
      <section className="card">
        <div className="card-top">
          <h2 className="network-section-title"><ListOrdered size={19} aria-hidden="true" /> Últimos lançamentos</h2>
          <Link className="text-link" href="/painel/extrato">
            Ver extrato <ArrowRight size={14} />
          </Link>
        </div>
        <Entries data={ledger(u.id, d, 5)} />
      </section>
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
export function Network({ u, q }: { u: User; q: Query }) {
  const all = team(u.id),
    level = Number(q.nivel) || 0,
    p = Math.max(1, parseInt(q.p || "1") || 1),
    list = all.filter(
      (v) =>
        (!level || v.depth === level) &&
        v.name
          .split(" ")[0]
          .toLowerCase()
          .includes((q.q || "").toLowerCase()),
    ),
    url = "/cadastro?convite=" + u.invite_code;
  return (
    <>
      <Title
        title="Minha rede"
        sub="Convide revendedores e acompanhe sua equipe em até cinco níveis."
      />
      <section className="card section">
        <h2>Link de indicação</h2>
        <div className="inline">
          <code>{url}</code>
          <Copy text={url} label="Copiar link" />
        </div>
      </section>
      <section className="card section">
        <div className="card-top">
          <h2>Equipe · {all.length}</h2>
          <form className="filter">
            <input
              aria-label="Buscar por primeiro nome"
              name="q"
              placeholder="Buscar nome"
              defaultValue={q.q}
            />
            <select name="nivel" aria-label="Nível" defaultValue={level}>
              <option value="0">Todos os níveis</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}º nível
                </option>
              ))}
            </select>
            <button>Filtrar</button>
          </form>
        </div>
        {list.slice((p - 1) * 25, p * 25).map((v) => (
          <div className="list-row" key={v.id}>
            <b>{v.name.split(" ")[0]}</b>
            <span>
              {v.depth}º nível · {v.status}
            </span>
          </div>
        ))}
        {!list.length && <p className="empty">Nenhum revendedor encontrado.</p>}
        <div className="pager">
          {[p - 1, p + 1]
            .filter((n) => n >= 1 && (n - 1) * 25 < list.length)
            .map((n) => (
              <Link
                key={n}
                href={`?q=${encodeURIComponent(q.q || "")}&nivel=${level}&p=${n}`}
              >
                Página {n}
              </Link>
            ))}
        </div>
      </section>
    </>
  );
}
export function Catalog({ q }: { q: Query }) {
  return (
    <>
      <Notice q={q} />
      <Title
        title="Catálogo de atacado"
        sub="Produtos Kalops para sua revenda."
      />
      <div className="product-grid">
        {products.map((p) => (
          <article key={p.id} className="card product">
            {p.photo ? (
              <img src={"/produtos/" + p.photo} alt={p.name} />
            ) : (
              <div className="no-photo">
                <Package size={29} />
                <span>Foto em breve</span>
              </div>
            )}
            <div>
              <small>{p.category}</small>
              <h2>{p.name}</h2>
              <b>{money(p.price)}</b>
              {p.path && (
                <a
                  className="text-link"
                  href={store + p.path}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver na loja <ArrowUpRight size={14} />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
      {sandbox && (
        <section className="card section">
          <h2>Simular venda com meu cupom</h2>
          <p>
            Este pedido de teste usa o preço do catálogo e aparece no seu
            dashboard.
          </p>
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
