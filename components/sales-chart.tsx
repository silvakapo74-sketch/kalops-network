"use client";

import { useState, type ReactNode } from "react";
import { date, money } from "@/lib/catalog";
import { DayRange, DailyValues } from "./daily-chart";
import admin from "./admin.module.css";
import styles from "./daily-chart.module.css";

export function SalesChart({
  start,
  values,
  children,
}: {
  start: number;
  values: number[];
  children: ReactNode;
}) {
  const [day, setDay] = useState<number>();
  const max = Math.max(1, ...values);
  const selected = day ?? values.length - 1;
  return (
    <section
      className={`${admin.sales} ${styles.sales}`}
      aria-label="Vendas líquidas da rede"
    >
      {children}
      <div className={`${admin.bars} ${styles.bars}`}>
        {values.map((value, index) => (
          <span
            key={index}
            aria-hidden="true"
            data-selected={index === selected}
          >
            <i style={{ height: (value / max) * 100 + "%" }} />
          </span>
        ))}
        <DayRange
          bars
          label="Consultar vendas líquidas da rede por dia"
          values={values}
          start={start}
          selected={selected}
          onSelect={setDay}
        />
      </div>
      <DailyValues start={start} values={values} selected={selected}>
        <output aria-live="off">
          {date(start + selected * 86400).slice(0, 5)} ·{" "}
          {money(values[selected])}
        </output>
      </DailyValues>
    </section>
  );
}
