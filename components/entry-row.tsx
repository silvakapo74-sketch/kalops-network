"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { useId, useState, type CSSProperties, type ReactNode } from "react";

export function EntryRow({
  orderId,
  columns,
  summary,
  entranceIndex,
  details,
  children,
}: {
  orderId: string;
  columns: number;
  summary?: ReactNode;
  entranceIndex?: number;
  details: ReactNode;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();
  const reduced = useReducedMotion();

  return (
    <>
      <tr
        className="entry-row"
        data-open={expanded || undefined}
        style={
          entranceIndex === undefined
            ? undefined
            : ({
                "--entry-delay": `${Math.min(entranceIndex, 7) * 52}ms`,
              } as CSSProperties)
        }
        onClick={() => setExpanded((value) => !value)}
      >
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
                transition={{
                  duration: reduced ? 0 : expanded ? 0.46 : 0.24,
                  ease: [0.22, 1, 0.36, 1],
                }}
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
