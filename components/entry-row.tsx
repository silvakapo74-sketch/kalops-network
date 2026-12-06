"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

export function EntryRow({
  orderId,
  columns,
  details,
  children,
}: {
  orderId: string;
  columns: number;
  details: ReactNode;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();

  return (
    <>
      <tr className="entry-row" onClick={() => setExpanded(!expanded)}>
        <td className="ref">
          <button
            type="button"
            className="entry-toggle"
            aria-label={`Produtos do pedido ${orderId}`}
            aria-expanded={expanded}
            aria-controls={detailId}
            title={orderId}
          >
            <ChevronRight size={15} aria-hidden="true" />
            <span>{orderId}</span>
          </button>
        </td>
        {children}
      </tr>
      <tr id={detailId} hidden={!expanded}>
        <td colSpan={columns} className="entry-details">
          {expanded && details}
        </td>
      </tr>
    </>
  );
}
