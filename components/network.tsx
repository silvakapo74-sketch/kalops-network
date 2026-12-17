import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  BookOpenText,
  ChevronRight,
  Search,
  UsersRound,
} from "lucide-react";
import { now, rows, sandbox, type User } from "@/lib/db";
import { planAt, team } from "@/lib/finance";
import { percent } from "@/lib/policy";
import { normalizeSearch as normalize } from "@/lib/search";
import { type Query, Title } from "./panel";
import { NetworkInvite } from "./network-invite";
import s from "./network.module.css";

const levels = [1, 2, 3, 4, 5];
const pageSize = 25;
const firstName = (name: string) => name.trim().split(/\s+/)[0];

// Esta consulta descreve apenas a equipe visível. A graduação e as comissões
// têm critérios próprios e continuam calculadas em lib/finance.
function activity(members: ReturnType<typeof team>, time: number, owner: User) {
  if (!members.length) return { demo: false, stats: [] };
  const month = new Date(time * 1000 - 3 * 3600000);
  const start =
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), 1, 3) / 1000;
  const depths = Object.fromEntries(members.map((m) => [m.id, m.depth]));
  const sales = rows<{
    depth: number;
    sellers: number;
    orders: number;
    allDemo: number;
  }>(
    `SELECT m.value AS depth, count(DISTINCT o.owner) AS sellers,
            count(o.id) AS orders, min(u.demo IS 1) AS allDemo
     FROM json_each(?) m
     LEFT JOIN users u ON u.id = m.key
     LEFT JOIN orders o ON o.owner = m.key
       AND o.created BETWEEN ? AND ? AND o.base > o.refunded
     GROUP BY m.value`,
    JSON.stringify(depths),
    start,
    time,
  );
  // Um convite de demonstração pode receber uma conta real. Verifique a
  // equipe inteira, inclusive quem não vendeu e quem ficou fora dos filtros.
  const demo =
    sandbox && owner.demo === 1 && sales.every((s) => s.allDemo === 1);
  const stats = levels.map((depth) => {
    const stats = sales.find((item) => item.depth === depth);
    const count = members.filter((m) => m.depth === depth).length;
    return {
      depth,
      count,
      hidden: !demo && count > 0 && count < 3,
      sellers: stats?.sellers ?? 0,
      orders: stats?.orders ?? 0,
    };
  });
  return { demo, stats };
}

function teamLink(depth = 0, name = "", page = 1) {
  const params = new URLSearchParams();
  if (depth) params.set("nivel", String(depth));
  if (name) params.set("q", name);
  if (page > 1) params.set("p", String(page));
  return "/painel/rede" + (params.size ? "?" + params : "") + "#equipe";
}

export function Network({ u, q }: { u: User; q: Query }) {
  const members = team(u.id);
  const time = now();
  const { demo, stats } = activity(members, time, u);
  const inviterRate = planAt(time)?.inviter_bps;
  const level = levels.includes(Number(q.nivel)) ? Number(q.nivel) : 0;
  const search = typeof q.q === "string" ? q.q.trim().slice(0, 70) : "";
  const term = normalize(search);
  const filtered = members.filter(
    (m) =>
      (!level || m.depth === level) &&
      normalize(firstName(m.name)).includes(term),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(q.p)) || 1));
  const month = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(time * 1000);
  const hideSmallGroups = stats.some((row) => row.hidden);

  return (
    <>
      <Title
        title="Minha rede"
        sub="Acompanhe as vendas da equipe em até cinco níveis."
      />
      <div className={s.overview}>
        <section className={s.panel} aria-labelledby="activity-title">
          <div className={s.header}>
            <h2 id="activity-title">Atividade da equipe</h2>
            <span className={s.month}>{month}</span>
          </div>
          <dl className={s.numbers}>
            <div>
              <dt>Na rede</dt>
              <dd>{members.length}</dd>
            </div>
            {demo ? (
              <div>
                <dt>Contas ativas</dt>
                <dd>{members.filter((m) => m.status === "ativo").length}</dd>
              </div>
            ) : (
              <div>
                <dt>Níveis</dt>
                <dd>{stats.filter((item) => item.count > 0).length}</dd>
              </div>
            )}
            <div>
              <dt>Diretos</dt>
              <dd>{stats[0]?.count ?? 0}</dd>
            </div>
          </dl>
          {members.length === 0 ? (
            <div className={s.firstSteps}>
              <h3>O primeiro pedido da equipe</h3>
              <ol>
                <li>
                  Envie o convite de cadastro a quem deseja revender Kalops.
                </li>
                <li>
                  Escolham um produto e apresentem a linha a uma barbearia.
                </li>
                <li>
                  Oriente o cliente a usar o cupom de compra do novo revendedor
                  no pedido.
                </li>
              </ol>
              <Link href="/painel/catalogo">
                Conhecer os produtos{" "}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <>
              <div className={s.columns} aria-hidden="true">
                <span>Nível</span>
                <span>Com vendas</span>
                <span>Pedidos</span>
              </div>
              {stats.map(({ depth, sellers, count, orders, hidden }) => {
                const selected = level === depth;
                return (
                  <Link
                    key={depth}
                    href={teamLink(selected ? 0 : depth, search)}
                    className={s.level}
                    aria-current={selected ? "true" : undefined}
                  >
                    <span>{depth}º nível</span>
                    <span className={s.sales}>
                      <span className={s.track}>
                        {!hidden && count > 0 && (
                          <span
                            style={{ width: (sellers / count) * 100 + "%" }}
                          />
                        )}
                      </span>
                      <span>
                        <b>{hidden ? "–" : sellers}</b> de {count}
                      </span>
                    </span>
                    <b>{hidden ? "–" : orders}</b>
                    <span className="sr-only">
                      {hidden ? "Atividade protegida." : "pedidos no mês."}{" "}
                      {selected ? "Ver todos os níveis" : "Filtrar equipe"}
                    </span>
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                );
              })}
              <p className={s.note}>
                Pedidos pagos no mês, pelo horário de São Paulo. Estornos totais
                ficam fora da contagem.
                {hideSmallGroups &&
                  " A atividade de grupos com menos de três pessoas fica oculta por privacidade."}
              </p>
            </>
          )}
          <Link
            href="/painel/guia?etapa=orientacao#orientacao"
            className={s.training}
          >
            <BookOpenText size={17} aria-hidden="true" />
            Orientar a primeira venda
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </section>
        <section
          className={s.invite}
          aria-labelledby="invite-title"
          id="convite"
        >
          <Image
            src="/brand/barbearia.jpg"
            width={1100}
            height={619}
            alt=""
            sizes="(max-width: 760px) 100vw, 440px"
          />
          <div className={s.inviteBody}>
            <h2 id="invite-title">Convide um revendedor</h2>
            <p>
              Quem se cadastrar com seu link entra no primeiro nível da sua
              rede. O cadastro por si só não gera comissão.
            </p>
            <NetworkInvite code={u.invite_code} sandbox={sandbox} />
          </div>
        </section>
      </div>
      <section className={s.panel} id="equipe" aria-labelledby="team-title">
        <div className={s.header}>
          <h2 id="team-title">
            Revendedores{" "}
            <span className={s.resultCount}>{filtered.length}</span>
          </h2>
          <form className={s.search} action="/painel/rede#equipe" role="search">
            <label>
              <Search size={16} aria-hidden="true" />
              <input
                key={search}
                type="search"
                name="q"
                defaultValue={search}
                maxLength={70}
                aria-label="Buscar por primeiro nome"
                placeholder="Primeiro nome"
              />
            </label>
            <select
              key={level}
              name="nivel"
              defaultValue={level}
              aria-label="Nível"
            >
              <option value="0">Todos os níveis</option>
              {levels.map((n) => (
                <option value={n} key={n}>
                  {n}º nível
                </option>
              ))}
            </select>
            <button type="submit">Filtrar</button>
          </form>
        </div>
        {(level !== 0 || search) && (
          <Link href={teamLink()} className={s.clear}>
            Limpar filtros
          </Link>
        )}
        {filtered.length ? (
          <ul className={s.list}>
            {filtered
              .slice((page - 1) * pageSize, page * pageSize)
              .map((m, i) => {
                const name = firstName(m.name);
                return (
                  <li key={`${page}-${i}`}>
                    <span className={s.initial} aria-hidden="true">
                      {name.charAt(0)}
                    </span>
                    <b>{name}</b>
                    <span>{m.depth}º nível</span>
                    {demo && (
                      <span className={s.status}>
                        {m.status === "ativo" ? "Ativo" : "Suspenso"}
                      </span>
                    )}
                  </li>
                );
              })}
          </ul>
        ) : (
          <div className={s.empty}>
            <UsersRound size={26} aria-hidden="true" />
            {members.length
              ? "Nenhum revendedor corresponde aos filtros."
              : "Seu primeiro convidado aparecerá aqui assim que concluir o cadastro."}
          </div>
        )}
        {pages > 1 && (
          <nav className={s.pager} aria-label="Páginas da equipe">
            {page > 1 && (
              <Link href={teamLink(level, search, page - 1)}>Anterior</Link>
            )}
            <span>
              {page} de {pages}
            </span>
            {page < pages && (
              <Link href={teamLink(level, search, page + 1)}>Próxima</Link>
            )}
          </nav>
        )}
        <p className={s.terms}>
          {inviterRate != null
            ? `A comissão de indicação de ${percent(inviterRate)} vale apenas para vendas elegíveis dos seus convidados diretos.`
            : "Os níveis mostram a estrutura da equipe. As comissões dependem do plano vigente na data de cada venda."}{" "}
          <Link href="/regras">
            Ver regras <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </p>
      </section>
    </>
  );
}
