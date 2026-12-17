"use client";

import { useMemo, type PointerEvent, type ReactNode } from "react";
import { date, money } from "@/lib/catalog";
import styles from "./daily-chart.module.css";
import overview from "./overview.module.css";

type Series = {
  start: number;
  values: number[];
  selected?: number;
};

export function DayRange({
  start,
  values,
  selected,
  label,
  bars = false,
  onSelect,
}: Series & {
  label: string;
  bars?: boolean;
  onSelect: (day?: number) => void;
}) {
  const last = values.length - 1;
  const day = selected ?? last;
  function point(event: PointerEvent<HTMLInputElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    // Barras ocupam intervalos inteiros. Na curva, os extremos são pontos.
    const index = bars ? Math.floor(x * values.length) : Math.round(x * last);
    onSelect(Math.min(last, Math.max(0, index)));
  }

  return (
    <input
      type="range"
      className={styles.range}
      style={{ paddingInline: bars ? 50 / values.length + "%" : 0 }}
      min={0}
      max={last}
      value={day}
      aria-label={label}
      aria-valuetext={date(start + day * 86400) + " · " + money(values[day])}
      onPointerDown={point}
      onPointerMove={point}
      onPointerLeave={(event) => {
        // Telas táteis também emitem pointerleave ao soltar o dedo.
        if (
          event.pointerType === "mouse" &&
          !event.currentTarget.matches(":focus-visible")
        ) {
          onSelect(undefined);
        }
      }}
      onFocus={() => onSelect(day)}
      onChange={(event) => onSelect(event.currentTarget.valueAsNumber)}
    />
  );
}

export function DailyValues({
  start,
  values,
  selected,
  children,
}: Series & { children?: ReactNode }) {
  const days = useMemo(
    () =>
      values.map((value, i) => ({
        date: date(start + i * 86400),
        amount: money(value),
      })),
    [start, values],
  );
  return (
    <details className={overview.disclosure}>
      <summary>
        Valores por dia
        {children}
      </summary>
      <ul tabIndex={0} aria-label="Valores por dia">
        {days.map((day, i) => (
          <li key={day.date} aria-current={selected === i ? "true" : undefined}>
            {day.date} <b>{day.amount}</b>
          </li>
        ))}
      </ul>
    </details>
  );
}
