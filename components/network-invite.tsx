"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import s from "./network.module.css";

export function NetworkInvite({
  code,
  sandbox,
}: {
  code: string;
  sandbox: boolean;
}) {
  const [native, setNative] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState("");
  const link = () =>
    new URL("/cadastro?convite=" + encodeURIComponent(code), location.origin)
      .href;

  useEffect(() => setNative(typeof navigator.share === "function"), []);
  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2800);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
      setManual("");
    } catch {
      setManual(link());
    }
  }
  async function share() {
    try {
      await navigator.share({
        title: "Kalops Network",
        text: sandbox
          ? "Demonstração Kalops. Convite de teste para uma equipe fictícia."
          : "Quer revender os produtos da Kalops? Este é meu convite para a equipe.",
        url: link(),
      });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError"))
        setManual(link());
    }
  }

  return (
    <>
      <code className={s.code}>{code}</code>
      <div className={s.buttons}>
        <button type="button" onClick={copy} aria-live="polite">
          {copied ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Copy size={16} aria-hidden="true" />
          )}
          {copied ? "Link copiado" : "Copiar link"}
        </button>
        {native && (
          <button
            type="button"
            onClick={share}
            aria-label="Compartilhar convite"
          >
            <Share2 size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {manual && (
        <label className={s.manual}>
          Selecione e copie o link
          <input
            readOnly
            value={manual}
            onFocus={(event) => event.target.select()}
          />
        </label>
      )}
    </>
  );
}
