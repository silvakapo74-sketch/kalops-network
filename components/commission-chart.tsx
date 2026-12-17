"use client";
import { useState } from "react";
import { date, money } from "@/lib/catalog";
import { DayRange, DailyValues } from "./daily-chart";
import styles from "./overview.module.css";

export function CommissionChart({
  values,
  start,
  personal,
}: {
  values: number[];
  start: number;
  personal: number;
}) {
  const [day, setDay] = useState<number>();
  const last = values.length - 1;
  const top = Math.max(100, ...values);
  const bottom = Math.min(0, ...values);
  const y = (val: number) => 100 - ((val - bottom) * 100) / (top - bottom);
  const x = (index: number) => (100 * index) / last;
  const when = (index: number) => date(start + index * 86400);
  const selected = day !== undefined && day <= last ? day : undefined;
  const total = values.reduce((sum, n) => sum + n, 0);
  // As tangentes horizontais preservam os valores diários sem criar picos entre dias.
  const curve = values
    .map((value, i) => {
      if (!i) return `M0,${y(value)}`;
      const mid = (x(i - 1) + x(i)) / 2;
      return `C${mid},${y(values[i - 1])} ${mid},${y(value)} ${x(i)},${y(value)}`;
    })
    .join(" ");

  return (
    <div className={styles.trend}>
      <div className={styles.number}>{money(total)}</div>
      <div className={styles.split}>
        <span>
          Meu cupom <b>{money(personal)}</b>
        </span>
        <span>
          Rede <b>{money(total - personal)}</b>
        </span>
      </div>
      <div className={styles.plot}>
        <div className={styles.ticks} aria-hidden="true">
          {[top, (top + bottom) / 2, bottom].map((v) => (
            <span key={v}>{money(v)}</span>
          ))}
        </div>
        <div className={styles.canvas}>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="commission-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity=".21" />
                <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
              </linearGradient>
            </defs>
            {[0, 50, 100].map((at) => (
              <path
                key={at}
                d={`M0 ${at}H100`}
                stroke="var(--line)"
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {bottom < 0 && (
              <path
                d={`M0 ${y(0)}H100`}
                stroke="var(--muted)"
                vectorEffect="non-scaling-stroke"
              />
            )}
            <path
              d={`${curve} L100,${y(0)} H0 Z`}
              fill="url(#commission-fill)"
            />
            <path
              d={curve}
              fill="none"
              stroke="currentColor"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              strokeWidth="2.1"
            />
          </svg>
          {selected !== undefined && (
            <>
              <span
                className={styles.cursor}
                style={{ left: x(selected) + "%" }}
              />
              <output
                aria-live="off"
                className={styles.value}
                style={{ left: `clamp(57px, ${x(selected)}%, 100% - 57px)` }}
              >
                {when(selected).slice(0, 5)} · {money(values[selected])}
              </output>
            </>
          )}
          <i
            className={styles.dot}
            style={{
              left: x(selected ?? last) + "%",
              top: y(values[selected ?? last]) + "%",
            }}
          />
          <DayRange
            label="Consultar comissão líquida por dia"
            start={start}
            values={values}
            selected={selected}
            onSelect={setDay}
          />
          <div className={styles.dates} aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i}>
                {when(Math.round((i * last) / 4)).slice(0, 5)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <DailyValues start={start} values={values} selected={selected} />
    </div>
  );
}
