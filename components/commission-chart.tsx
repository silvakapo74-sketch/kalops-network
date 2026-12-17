"use client";
import { useState } from "react";
import { date, money } from "@/lib/catalog";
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
  const label = (index: number) => when(index) + " · " + money(values[index]);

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
        <div
          className={styles.canvas}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setDay(
              Math.max(
                0,
                Math.min(
                  last,
                  Math.round(((e.clientX - box.left) / box.width) * last),
                ),
              ),
            );
          }}
          onPointerLeave={() => setDay(undefined)}
        >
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
          <input
            type="range"
            min={0}
            max={last}
            value={selected ?? last}
            aria-label="Consultar comissão líquida por dia"
            aria-valuetext={label(selected ?? last)}
            onFocus={() => setDay((v) => v ?? last)}
            onBlur={() => setDay(undefined)}
            onChange={(e) => setDay(e.currentTarget.valueAsNumber)}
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
      <details className={styles.disclosure}>
        <summary>Valores por dia</summary>
        <ul>
          {values.map((v, i) => (
            <li key={i}>
              {when(i)} <b>{money(v)}</b>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
