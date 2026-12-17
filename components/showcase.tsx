"use client";

import Image from "next/image";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import styles from "@/app/home.module.css";

const photos = [
  ["dupla", "Leave-in & Stone Hold"],
  ["stone", "Pomada Stone Hold"],
  ["leave", "Leave-in Kalops"],
  ["orion", "Ativador de cachos Orion"],
];

export function Showcase() {
  const [index, select] = useState(0);
  const [photo, name] = photos[index];
  function step(by: number) {
    select((n) => (n + by + photos.length) % photos.length);
  }
  return (
    <section
      className={styles.gallery}
      aria-label="Produtos em destaque"
      aria-roledescription="carrossel"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
    >
      <div className={styles.art}>
        <Image
          key={photo}
          src={`/campanha/${photo}.png`}
          alt={name}
          width={1254}
          height={1254}
          sizes="(max-width: 760px) 95vw, 52vw"
          preload={index === 0}
        />
      </div>
      <div className={styles.caption}>
        <span aria-live="polite" aria-atomic="true">
          <b>0{index + 1}</b> / 0{photos.length} <i /> {name}
        </span>
        <button
          type="button"
          aria-label="Produto anterior"
          onClick={() => step(-1)}
        >
          <ArrowLeft size={18} />
        </button>
        <button
          type="button"
          aria-label="Próximo produto"
          onClick={() => step(1)}
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </section>
  );
}
