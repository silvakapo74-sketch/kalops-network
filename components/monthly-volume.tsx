"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, X } from "lucide-react";
import { money } from "@/lib/catalog";
import type { volumeBreakdown } from "@/lib/monthly-sales";
import s from "./monthly-volume.module.css";

export function MonthlyVolume({
  time,
  total,
  breakdown,
}: {
  time: number;
  total: number;
  breakdown: ReturnType<typeof volumeBreakdown>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const month = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(time * 1000);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Ver composição <ArrowRight size={15} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className={s.sheet} aria-labelledby="volume-title">
        <header>
          <div>
            <span>{month}</span>
            <h2 id="volume-title">Volume para graduação</h2>
          </div>
          <button type="button" aria-label="Fechar composição" onClick={close}>
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <strong className={s.total}>{money(total)}</strong>
        {breakdown ? (
          <>
            {total > 0 && (
              <div className={s.track} aria-hidden="true">
                <span
                  style={{ width: (breakdown.personal / total) * 100 + "%" }}
                />
              </div>
            )}
            <dl>
              <div>
                <dt>
                  Meu cupom{" "}
                  <small>
                    {breakdown.orders === 1
                      ? "1 pedido"
                      : breakdown.orders + " pedidos"}
                  </small>
                </dt>
                <dd>{money(breakdown.personal)}</dd>
              </div>
              <div>
                <dt>
                  Minha equipe <small>Do 1º ao 4º nível</small>
                </dt>
                <dd>{money(breakdown.team)}</dd>
              </div>
            </dl>
          </>
        ) : (
          <p>
            Para preservar a privacidade de equipes com menos de três pessoas,
            mostramos apenas o total.
          </p>
        )}
        <p>
          Somamos as vendas pagas do seu cupom e dos quatro primeiros níveis da
          equipe, descontando os estornos. O mês segue o horário de São Paulo.
        </p>
        <Link href="/painel/pedidos?periodo=mes" onClick={close}>
          Ver pedidos do meu cupom <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </dialog>
    </>
  );
}
