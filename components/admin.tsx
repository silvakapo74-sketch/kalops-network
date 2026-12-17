import Link from "next/link";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Layers3,
  Search,
  UsersRound,
  Wallet,
} from "lucide-react";
import {
  sellerRates,
  qualificationGoals,
  inviterRate,
  percent,
} from "@/lib/policy";
import { manage } from "@/lib/actions";
import { now, one, rows, unseal } from "@/lib/db";
import { date, money } from "@/lib/catalog";
import { planAt, type Plan } from "@/lib/finance";
import { Title, Notice, type Query } from "./panel";
import { Button } from "./ui/button";
import styles from "./admin.module.css";

const sections = [
  ["equipe", "Equipe", UsersRound],
  ["saques", "Saques", Wallet],
  ["planos", "Planos", Layers3],
  ["auditoria", "Auditoria", History],
] as const;

// Somente as condições fixas desta lista entram na consulta SQL.
const filters = [
  { key: "todos", label: "Todos", test: "1" },
  { key: "ativos", label: "Contas ativas", test: "status = 'ativo'" },
  { key: "vendas", label: "Com vendas no mês", test: "sales > 0" },
  { key: "inicio", label: "Sem primeira venda", test: "last_sale IS NULL" },
  {
    key: "retomar",
    label: "Sem novas vendas",
    test: "last_sale IS NOT NULL AND sales = 0",
  },
  { key: "suspensos", label: "Contas suspensas", test: "status = 'suspenso'" },
];

type AdminQuery = Query & { secao?: string; grupo?: string };

export function Admin({ q }: { q: AdminQuery }) {
  const section = sections.find(([id]) => q.secao === id)?.[0] ?? "equipe";
  const pending = one<{ n: number }>(
    "SELECT count(*) n FROM payouts WHERE state IN ('Solicitado','Aprovado')",
  ).n;
  return (
    <div className={styles.admin}>
      <Notice q={q} />
      <header className={styles.header}>
        <Title title="Administração" />
        <a
          href="/api/relatorio"
          className={styles.export}
          aria-label="Exportar pedidos em CSV"
        >
          <Download size={16} aria-hidden="true" />
          <span>Exportar pedidos em</span> CSV
        </a>
      </header>
      <nav className={styles.nav} aria-label="Administração">
        {sections.map(([id, label, Icon]) => (
          <Link
            href={"?secao=" + id}
            key={id}
            prefetch={false}
            aria-current={section === id ? "page" : undefined}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
            {id === "saques" && pending > 0 && (
              <span aria-label={pending + " pendentes"}>{pending}</span>
            )}
          </Link>
        ))}
      </nav>
      {section === "equipe" && <Resellers q={q} />}
      {section === "saques" && <Payouts />}
      {section === "planos" && <Plans />}
      {section === "auditoria" && <Audit />}
    </div>
  );
}

// Mesmo início de mês do plano Kalops (São Paulo, UTC-3).
// Cada venda conta uma vez, independentemente dos lançamentos de comissão.
const activity = `
  WITH sales_by_owner AS (
    SELECT owner, MAX(created) last_sale,
      SUM(CASE WHEN created >= ? THEN base - refunded ELSE 0 END) sales
    FROM orders WHERE created <= ? AND base > refunded GROUP BY owner
  ), resellers AS (
    SELECT u.name, u.coupon, u.status, u.created, u.sponsor, s.last_sale,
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
  sales: number;
};

function Resellers({ q }: { q: AdminQuery }) {
  const end = now();
  const today = new Date((end - 10800) * 1000);
  const start =
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1, 3) / 1000;
  const group = filters.find((f) => f.key === q.grupo) ?? filters[0];
  const search = typeof q.q === "string" ? q.q.trim().slice(0, 100) : "";
  const matches = `${group.test} AND
    (instr(lower(name), lower(?)) > 0 OR instr(lower(coupon), lower(?)) > 0)`;
  const args = [start, end, search, search];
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

  const pageLink = (p: number) =>
    "?" +
    new URLSearchParams({ grupo: group.key, q: search, p: String(p) }) +
    "#lista";
  const metrics = [
    ["ativos", "Contas ativas"],
    ["vendas", "Com vendas no mês"],
    ["inicio", "Sem primeira venda"],
  ] as const;

  return (
    <>
      <div className={styles.overview}>
        <Sales start={start} end={end} />
        <div className={styles.metrics}>
          {metrics.map(([id, label]) => (
            <Link
              key={id}
              href={"?grupo=" + id + "#lista"}
              aria-current={group.key === id ? "true" : undefined}
              prefetch={false}
            >
              <span>{label}</span>
              <ArrowUpRight size={15} aria-hidden="true" />
              <strong>{summary[id]}</strong>
              <small>de {summary.total}</small>
            </Link>
          ))}
        </div>
      </div>
      <section id="lista" className={styles.directory}>
        <div className={styles.toolbar}>
          <h2>
            Revendedores <span>{summary.count}</span>
          </h2>
          <form role="search" action="#lista" key={group.key + ":" + search}>
            <input
              type="search"
              name="q"
              defaultValue={search}
              aria-label="Nome ou cupom"
              maxLength={100}
              placeholder="Nome ou cupom"
            />
            <select
              name="grupo"
              defaultValue={group.key}
              aria-label="Filtrar revendedores"
            >
              {filters.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
            <Button>
              <Search size={15} aria-hidden="true" /> Buscar
            </Button>
          </form>
        </div>
        <div className={styles.criteria}>
          <details>
            <summary>Como os indicadores são calculados</summary>
            <p>
              Contas ativas têm acesso liberado, mesmo sem vendas. Contamos as
              vendas de cada cupom pelo valor pago, descontando devoluções.
              Pedidos totalmente estornados ficam de fora. A primeira venda
              considera todo o histórico. O mês segue o horário de São Paulo.
            </p>
          </details>
          {(search || group.key !== "todos") && (
            <Link href="?secao=equipe#lista">Limpar filtros</Link>
          )}
        </div>
        {summary.count > 0 && group.key === "inicio" && (
          <p className={styles.tip}>
            Ajude quem está começando a escolher um produto, apresentar o preço
            e enviar o cupom de compra a um cliente.
          </p>
        )}
        {summary.count > 0 && group.key === "retomar" && (
          <p className={styles.tip}>
            Estes revendedores já venderam em meses anteriores. Use a data da
            última venda para organizar o acompanhamento.
          </p>
        )}
        {users.length > 0 ? (
          <ul className={styles.list} aria-label="Revendedores">
            <li className={styles.columns} aria-hidden="true">
              <span>Revendedor</span>
              <span>Indicado por</span>
              <span>Conta</span>
              <span>Última venda</span>
              <span>Vendas no mês</span>
            </li>
            {users.map((u) => (
              <li className={styles.row} key={u.coupon}>
                <div className={styles.identity}>
                  <b>{u.name}</b>
                  <code>{u.coupon}</code>
                </div>
                <span className={styles.sponsor}>
                  <small>Indicado por</small>
                  {u.sponsor_name ?? "Sem indicação"}
                </span>
                <span className={styles.status} data-status={u.status}>
                  {u.status === "ativo" ? "Ativa" : "Suspensa"}
                </span>
                <span className={styles.lastSale}>
                  <small>Última venda</small>
                  {u.last_sale ? date(u.last_sale) : "Sem vendas"}
                </span>
                <span className={styles.amount}>
                  <small>Vendas no mês</small>
                  {money(u.sales)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            {summary.total
              ? "Nenhum resultado para estes filtros."
              : "Ainda não há revendedores cadastrados."}
          </p>
        )}
        {pages > 1 && (
          <nav className={styles.pages} aria-label="Páginas de revendedores">
            {page > 1 && (
              <Link href={pageLink(page - 1)}>
                <ChevronLeft size={16} />
                Anterior
              </Link>
            )}
            <span>
              {page} de {pages}
            </span>
            {page < pages && (
              <Link href={pageLink(page + 1)}>
                Próxima
                <ChevronRight size={16} />
              </Link>
            )}
          </nav>
        )}
        <details>
          <summary>Alterar conta ou indicação</summary>
          <form className="fields" action={manage}>
            <label>
              Cupom do revendedor
              <input required name="ref" />
            </label>
            <label>
              Alteração
              <select name="task">
                <option value="account">Situação da conta</option>
                <option value="sponsor">Corrigir patrocinador</option>
              </select>
            </label>
            <label>
              Situação da conta
              <select name="state">
                <option value="ativo">Ativar</option>
                <option value="suspenso">Suspender e pausar saques</option>
              </select>
            </label>
            <label>
              Cupom do novo patrocinador (vazio remove o vínculo)
              <input name="sponsor" />
            </label>
            <label>
              Justificativa
              <input required name="reason" minLength={4} />
            </label>
            <Button>Salvar alteração</Button>
          </form>
        </details>
      </section>
    </>
  );
}

function Sales({ start, end }: { start: number; end: number }) {
  const daily = rows<{ day: number; value: number; orders: number }>(
    `SELECT CAST((o.created - ?) / 86400 AS INTEGER) AS day,
       SUM(o.base - o.refunded) value, COUNT(*) orders
     FROM orders o JOIN users u ON u.id = o.owner
     WHERE u.role = 'reseller' AND o.created BETWEEN ? AND ? AND o.base > o.refunded
     GROUP BY day`,
    start,
    start,
    end,
  );
  const total = daily.reduce((sum, d) => sum + d.value, 0);
  const orders = daily.reduce((sum, d) => sum + d.orders, 0);
  const max = Math.max(1, ...daily.map((d) => d.value));
  const days = Math.floor((end - start) / 86400) + 1;
  return (
    <section className={styles.sales} aria-label="Vendas líquidas da rede">
      <div>
        <span>Vendas líquidas da rede</span>
        <strong>{money(total)}</strong>
        <small>
          {orders} {orders === 1 ? "pedido" : "pedidos"} ·{" "}
          {date(start).slice(0, 5)} a {date(end).slice(0, 5)}
        </small>
      </div>
      {total > 0 && (
        <div className={styles.bars} aria-hidden="true">
          {Array.from({ length: days }, (_, i) => {
            const v = daily.find((d) => d.day === i)?.value || 0;
            return (
              <span key={i} title={date(start + i * 86400) + " · " + money(v)}>
                <i style={{ height: (v / max) * 100 + "%" }} />
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Payouts() {
  const payouts = rows<{
    id: string;
    name: string;
    pix: string;
    mask: string;
    amount: number;
    state: string;
    receipt: string;
    created: number;
  }>(
    "SELECT p.*,u.name FROM payouts p JOIN users u ON u.id=p.user_id ORDER BY CASE WHEN state IN ('Solicitado','Aprovado') THEN 0 ELSE 1 END, p.created DESC LIMIT 200",
  );
  return (
    <section className="card section">
      <h2>Solicitações de saque</h2>
      {!payouts.length && <p className="empty">Nenhum saque solicitado.</p>}
      {payouts.map((p) => (
        <article key={p.id} className="admin-row">
          <b>
            {p.name} · {money(p.amount)}
          </b>
          <small>
            {date(p.created)} · {p.state} · {p.mask}
          </small>
          {["Solicitado", "Aprovado"].includes(p.state) ? (
            <>
              <details>
                <summary>Conferir chave Pix</summary>
                <code>{unseal(p.pix)}</code>
              </details>
              <form action={manage} className="inline">
                <input type="hidden" name="task" value="payout" />
                <input type="hidden" name="ref" value={p.id} />
                <label>
                  Ação
                  <select name="state">
                    <option>
                      {p.state === "Solicitado" ? "Aprovado" : "Pago"}
                    </option>
                    <option>Cancelado</option>
                  </select>
                </label>
                <label>
                  Justificativa ou referência do comprovante
                  <input required minLength={4} name="reason" maxLength={160} />
                </label>
                <Button>Registrar</Button>
              </form>
            </>
          ) : (
            <span>{p.receipt}</span>
          )}
        </article>
      ))}
    </section>
  );
}

function Plans() {
  const plan = planAt(),
    plans = rows<Plan>("SELECT * FROM plans ORDER BY starts DESC LIMIT 10");
  return (
    <section className="card section">
      <h2>Planos de comissão</h2>
      {plans.map((v) => (
        <div className="list-row" key={v.id}>
          <b>Versão {v.id}</b>
          <span>
            {v.starts ? date(v.starts) : "Inicial"} ·{" "}
            {(JSON.parse(v.rates) as number[])
              .map((r) => r / 100 + "%")
              .join(" / ")}{" "}
            ·{" "}
            {v.inviter_bps === null
              ? "Plano por profundidade"
              : "Convite direto " + percent(v.inviter_bps)}{" "}
            · {v.hold} dias
          </span>
        </div>
      ))}
      <details>
        <summary>Programar nova versão</summary>
        <p>
          Quem convidou o vendedor recebe {percent(inviterRate)} nas vendas
          elegíveis dele.
        </p>
        <form className="fields" action={manage}>
          <input type="hidden" name="task" value="plan" />
          <label>
            Comissão própria por graduação, quatro percentuais separados por
            vírgula
            <input
              name="rates"
              defaultValue={
                plan && plan.inviter_bps !== null
                  ? JSON.parse(plan.rates)
                      .map((n: number) => n / 100)
                      .join(",")
                  : sellerRates.map((n) => n / 100).join(",")
              }
              required
            />
          </label>
          <label>
            Metas de volume em reais, separadas por vírgula
            <input
              name="goals"
              defaultValue={
                plan && plan.inviter_bps !== null
                  ? JSON.parse(plan.goals)
                      .map((n: number) => n / 100)
                      .join(",")
                  : qualificationGoals.map((n) => n / 100).join(",")
              }
              required
            />
          </label>
          <label>
            Retenção em dias
            <input
              name="hold"
              type="number"
              min="0"
              max="365"
              required
              defaultValue={plan?.hold}
            />
          </label>
          <label>
            Início da vigência (São Paulo)
            <input name="start" type="date" required />
          </label>
          <Button>Programar plano</Button>
        </form>
      </details>
    </section>
  );
}

function Audit() {
  const logs = rows<{
    action: string;
    ref: string;
    detail: string;
    created: number;
  }>("SELECT action,ref,detail,created FROM audit ORDER BY id DESC LIMIT 40");
  return (
    <section className="card section">
      <h2>Auditoria recente</h2>
      {!logs.length && <p className="empty">Nenhum registro de auditoria.</p>}
      {logs.map((l, i) => (
        <div key={i} className="list-row">
          <b>{l.action}</b>
          <span>
            {date(l.created)} · {l.ref} {l.detail}
          </span>
        </div>
      ))}
    </section>
  );
}
