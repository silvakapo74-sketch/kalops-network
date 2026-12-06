"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

export function EntryRow({
  orderId,
  columns,
  summary,
  details,
  children,
}: {
  orderId: string;
  columns: number;
  summary?: ReactNode;
  details: ReactNode;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();
  const reduced = useReducedMotion();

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
            {summary ?? <span>{orderId}</span>}
          </button>
        </td>
        {children}
      </tr>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.tr
            id={detailId}
            key="detail"
            exit="closed"
            initial="closed"
            animate="open"
          >
            <td colSpan={columns} className="entry-details animated-details">
              <motion.div
                style={{ overflow: "hidden" }}
                variants={{
                  closed: { height: 0, opacity: 0 },
                  open: { height: "auto", opacity: 1 },
                }}
                transition={{ duration: reduced ? 0 : 0.28, ease: "easeOut" }}
              >
                <div className="detail-inset">{details}</div>
              </motion.div>
            </td>
          </motion.tr>
        )}
      </AnimatePresence>
    </>
  );
}
