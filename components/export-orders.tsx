"use client";

import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "./ui/button";
import styles from "./admin.module.css";

type Summary = { count: number; period: string };
type Selection = Summary & {
  group: string;
  search: string;
  label: string;
  people: number;
};

export function ExportOrders({
  all,
  selection,
}: {
  all: Summary;
  selection: Selection | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [showAll, setShowAll] = useState(false);
  const list = showAll ? null : selection;
  const { count, period } = list ?? all;
  const close = () => dialog.current?.close();
  const download = list
    ? "/api/relatorio?" +
      new URLSearchParams({
        escopo: "lista",
        grupo: list.group,
        q: list.search,
      })
    : "/api/relatorio";

  return (
    <>
      <button
        type="button"
        className={styles.export}
        aria-haspopup="dialog"
        onClick={() => {
          setShowAll(false);
          dialog.current?.showModal();
        }}
      >
        <Download size={16} aria-hidden="true" />
        {selection ? "Exportar pedidos" : "Exportar todos os pedidos"}
      </button>
      <dialog
        className={styles.exportDialog}
        ref={dialog}
        aria-labelledby="export-title"
        aria-describedby="export-scope"
      >
        <h2 id="export-title">
          {selection ? "Exportar pedidos" : "Pedidos de toda a rede"}
        </h2>
        {selection && (
          <div
            role="group"
            aria-label="Origem dos pedidos"
            className={styles.exportOptions}
          >
            <button
              type="button"
              aria-pressed={!showAll}
              onClick={() => setShowAll(false)}
            >
              Lista filtrada
            </button>
            <button
              type="button"
              aria-pressed={showAll}
              onClick={() => setShowAll(true)}
            >
              Toda a rede
            </button>
          </div>
        )}
        <div id="export-scope" aria-live="polite" aria-atomic="true">
          {list ? (
            <>
              <strong>
                {list.search && "“" + list.search + "” · "}
                {list.label}
              </strong>
              <p>
                {list.people === 0
                  ? "Nenhum revendedor corresponde aos filtros."
                  : list.people === 1
                    ? "Histórico completo de 1 revendedor."
                    : `Histórico completo de ${list.people} revendedores, incluindo todas as páginas da lista.`}
              </p>
            </>
          ) : (
            <p>
              O CSV inclui todo o histórico da rede, independentemente dos
              filtros da lista.
            </p>
          )}
          <div className={styles.exportSummary}>
            <strong>
              {count.toLocaleString("pt-BR")}{" "}
              {count === 1 ? "pedido" : "pedidos"}
            </strong>
            {period && <span>{period}</span>}
          </div>
          <small>
            {count
              ? "O arquivo é atualizado no momento do download."
              : "Não há pedidos para exportar nesta seleção."}
          </small>
        </div>
        <div className={styles.exportActions}>
          <Button type="button" variant="outline" onClick={close}>
            {count ? "Cancelar" : "Fechar"}
          </Button>
          {count > 0 && (
            <a href={download} download className="btn primary" onClick={close}>
              <Download size={16} aria-hidden="true" />
              Baixar CSV
            </a>
          )}
        </div>
      </dialog>
    </>
  );
}
