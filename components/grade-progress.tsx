import { Check } from "lucide-react";
import { money } from "@/lib/catalog";
import { commissionTiers, grades, type Plan, type rank } from "@/lib/finance";
import { percent } from "@/lib/policy";
import s from "./overview.module.css";

export function GradeProgress({
  plan,
  progress,
}: {
  plan: Plan;
  progress: ReturnType<typeof rank>;
}) {
  const goals: number[] = JSON.parse(plan.goals);
  const tiers = commissionTiers(plan);
  const { level, volume, next } = progress;
  const direct = plan.inviter_bps !== null;
  const current = tiers[level - 1];
  return (
    <section className={`card ${s.grade}`} aria-labelledby="grade-title">
      <h2 id="grade-title">Graduação mensal</h2>
      <div className={s.rank}>
        <div className={s.medal}>
          <img src="/brand/k.svg" alt="" width="30" height="27" />
        </div>
        <div>
          <strong>{grades[level - 1]}</strong>
          <p>
            {direct
              ? percent(current.rate) + " nas suas vendas"
              : percent(current.cumulative) + " na soma dos níveis"}
          </p>
        </div>
      </div>
      {next !== undefined ? (
        <div className={s.next}>
          <div>
            <span>
              Rumo a <b>{grades[level]}</b>
            </span>
            <b>{Math.floor((volume / next) * 100)}%</b>
          </div>
          <progress
            value={volume}
            max={next}
            aria-label={`Progresso para ${grades[level]}`}
          />
          <p>
            Faltam <b>{money(next - volume)}</b> para a meta de {money(next)}.
          </p>
          {direct && (
            <p>
              Ao atingir {grades[level]}, sua taxa sobre vendas próprias passa a{" "}
              <b>{percent(tiers[level].rate)}</b>.
            </p>
          )}
        </div>
      ) : (
        <p>Você atingiu a graduação máxima do plano.</p>
      )}
      <details className={s.disclosure}>
        <summary>Metas e taxas</summary>
        <p>
          Volume líquido do mês em São Paulo, incluindo seu cupom e até quatro
          níveis de indicados.
        </p>
        <ol>
          {goals.map((goal, i) => (
            <li
              key={grades[i]}
              aria-current={i + 1 === level ? "step" : undefined}
            >
              <span>
                {i + 1 <= level && <Check size={14} aria-hidden="true" />}
                {grades[i]}
              </span>
              {goal ? money(goal) : "Sem mínimo"}
              <b>
                {percent(tiers[i].rate)}
                {!direct && " · " + (i + 1) + "º nível"}
              </b>
            </li>
          ))}
        </ol>
        {plan.inviter_bps !== null && (
          <p>
            Você recebe {percent(plan.inviter_bps)} nas vendas elegíveis de quem
            você convidou diretamente. O cadastro por si só não gera comissão.
          </p>
        )}
      </details>
    </section>
  );
}
