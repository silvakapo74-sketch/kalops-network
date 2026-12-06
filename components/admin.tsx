import {
  sellerRates,
  qualificationGoals,
  inviterRate,
  percent,
} from "@/lib/policy";
import { manage } from "@/lib/actions";
import { rows, unseal, type User } from "@/lib/db";
import { date, money } from "@/lib/catalog";
import { planAt, type Plan } from "@/lib/finance";
import { Title, Notice, type Query } from "./panel";
import { Button } from "./ui/button";
export function Admin({ q }: { q: Query }) {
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
  const users = rows<User>(
    "SELECT name,coupon,status,created FROM users WHERE role='reseller' AND (name LIKE ? OR coupon LIKE ?) ORDER BY created DESC LIMIT 100",
    "%" + (q.q || "") + "%",
    "%" + (q.q || "") + "%",
  );
  const plan = planAt(),
    plans = rows<Plan>("SELECT * FROM plans ORDER BY starts DESC LIMIT 10");
  const logs = rows<{
    action: string;
    ref: string;
    detail: string;
    created: number;
  }>("SELECT action,ref,detail,created FROM audit ORDER BY id DESC LIMIT 40");
  return (
    <>
      <Notice q={q} />
      <Title
        title="Administração"
        sub="Operações da rede e conciliação financeira."
      />
      <section className="card section">
        <div className="card-top">
          <h2>Solicitações de saque</h2>
          <a href="/api/relatorio" className="text-link">
            Exportar pedidos em CSV ↗
          </a>
        </div>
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
                    <input
                      required
                      minLength={4}
                      name="reason"
                      maxLength={160}
                    />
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
      <section className="card section">
        <div className="card-top">
          <h2>Revendedores</h2>
          <form className="filter">
            <input
              name="q"
              defaultValue={q.q}
              aria-label="Nome ou cupom"
              placeholder="Nome ou cupom"
            />
            <button>Buscar</button>
          </form>
        </div>
        {users.map((u) => (
          <div className="list-row" key={u.coupon}>
            <b>{u.name}</b>
            <span>
              {u.coupon} · {u.status}
            </span>
          </div>
        ))}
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
      <section className="card section">
        <h2>Auditoria recente</h2>
        {logs.map((l, i) => (
          <div key={i} className="list-row">
            <b>{l.action}</b>
            <span>
              {date(l.created)} · {l.ref} {l.detail}
            </span>
          </div>
        ))}
      </section>
    </>
  );
}
