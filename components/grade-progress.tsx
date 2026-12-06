import { Award, Check, LockKeyhole } from "lucide-react";
import { money } from "@/lib/catalog";
import { commissionTiers, grades, type Plan, type rank } from "@/lib/finance";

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
  const current = grades[level - 1];
  const percent = (bps: number) => (bps / 100).toLocaleString("pt-BR") + "%";
  return (
    <section className="card grade-progress" aria-labelledby="grade-title">
      <header className="grade-header">
        <div>
          <h2 id="grade-title">Graduação mensal e recompensas</h2>
          <p>
            <strong>{current}</strong> · {percent(tiers[level - 1].cumulative)}{" "}
            na soma dos níveis liberados
          </p>
        </div>
        <div className="grade-volume">
          <small>Vendas líquidas da equipe no mês</small>
          <strong>{money(volume)}</strong>
        </div>
      </header>
      {next !== undefined ? (
        <div className="grade-target">
          <div>
            <strong>
              Faltam {money(next - volume)} neste mês para {grades[level]}
            </strong>
            <span>Meta mensal: {money(next)}</span>
          </div>
          <progress
            value={volume}
            max={next}
            aria-label={`Progresso para ${grades[level]}`}
          />
          <p>
            Ao atingir {grades[level]}, a soma passa para{" "}
            {percent(tiers[level].cumulative)}. Você libera mais{" "}
            {percent(tiers[level].rate)} sobre as vendas elegíveis do{" "}
            {level + 1}º nível da rede.
          </p>
        </div>
      ) : (
        <p className="grade-complete">
          <Award size={18} /> Você atingiu a graduação máxima deste plano.
        </p>
      )}
      <ol className="grade-steps" aria-label="Etapas da graduação">
        {goals.map((goal, i) => {
          const active = i + 1 === level;
          const reached = i + 1 < level;
          const Icon = active ? Award : reached ? Check : LockKeyhole;
          return (
            <li key={grades[i]} aria-current={active ? "step" : undefined}>
              <div className="grade-step-label">
                <Icon size={15} />
                <small>
                  {active
                    ? "Atual"
                    : reached
                      ? "Atingida"
                      : i === level
                        ? "Próxima meta"
                        : "Bloqueada"}
                </small>
              </div>
              <strong>{grades[i]}</strong>
              <span>{goal ? money(goal) : "Sem mínimo"}</span>
              <small>
                {percent(tiers[i].cumulative)} acumulados nos níveis
              </small>
              <small>
                {percent(tiers[i].rate)} sobre vendas do {i + 1}º nível
              </small>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
