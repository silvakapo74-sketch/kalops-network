"use client";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import Link from "next/link";
import {
  UserRound,
  BookOpenText,
  ClipboardList,
  LayoutDashboard,
  Layers3,
  Package,
  Wallet,
  Network,
  ShieldCheck,
  Check,
  Menu,
  Sun,
  Moon,
  X,
} from "lucide-react";
export function Reveal({ children }: { children: React.ReactNode }) {
  return <div className="overview-reveal">{children}</div>;
}
export function Copy({
  text,
  label = "Copiar",
}: {
  text: string;
  label?: string;
}) {
  const [status, set] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => set(""), 3000);
    return () => clearTimeout(timer);
  }, [status]);
  return (
    <button
      type="button"
      className="copy"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(
            text.startsWith("/") ? location.origin + text : text,
          );
          set("Copiado");
        } catch {
          set("Selecione e copie o texto.");
        }
      }}
    >
      {status === "Copiado" ? <Check size={15} /> : <CopyIcon />}
      <span aria-live="polite">{status || label}</span>
    </button>
  );
}
function CopyIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <rect x="8" y="8" width="12" height="13" rx="2" />
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
    </svg>
  );
}
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 20000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
export function PanelTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [control, setControl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!control) return;
    const shell = control.closest<HTMLElement>(".mongarde-panel");
    if (!shell) return;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem("kalops-network-theme");
    } catch {}
    const next =
      stored === "dark" ||
      (stored !== "light" && matchMedia("(prefers-color-scheme: dark)").matches)
        ? "dark"
        : "light";
    shell.dataset.theme = next;
    setTheme(next);
  }, [control]);
  function select(next: "light" | "dark") {
    const shell = control?.closest<HTMLElement>(".mongarde-panel");
    if (shell) shell.dataset.theme = next;
    try {
      localStorage.setItem("kalops-network-theme", next);
    } catch {}
    setTheme(next);
  }
  return (
    <div
      ref={setControl}
      className="network-theme"
      role="group"
      aria-label="Tema do painel"
    >
      <button
        type="button"
        aria-label="Tema claro"
        aria-pressed={theme === "light"}
        onClick={() => select("light")}
      >
        <Sun size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Tema escuro"
        aria-pressed={theme === "dark"}
        onClick={() => select("dark")}
      >
        <Moon size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
const items = [
  ["/painel", "Visão geral", LayoutDashboard],
  ["/painel/rede", "Minha rede", Network],
  ["/painel/catalogo", "Catálogo", Package],
  ["/painel/pedidos", "Pedidos", ClipboardList],
  ["/painel/extrato", "Extrato", Layers3],
  ["/painel/saques", "Saques", Wallet],
  ["/painel/guia", "Guia de vendas", BookOpenText],
  ["/painel/perfil", "Meu perfil", UserRound],
  ["/painel/admin", "Administração", ShieldCheck],
] as const;
export function Nav({ admin }: { admin: boolean }) {
  const path = usePathname(),
    [open, set] = useState(false);
  useEffect(() => {
    if (!open) return;
    function closeOnExit(event: FocusEvent) {
      if (
        event.target instanceof Element &&
        !event.target.closest(".sidebar")
      ) {
        set(false);
      }
    }
    function close(event: KeyboardEvent) {
      if (event.key === "Escape") {
        set(false);
        document.querySelector<HTMLButtonElement>(".mobile-toggle")?.focus();
      }
    }
    document.addEventListener("keydown", close);
    document.addEventListener("focusin", closeOnExit);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("focusin", closeOnExit);
    };
  }, [open]);
  return (
    <>
      <button
        className="mobile-toggle"
        aria-label="Abrir ou fechar menu"
        aria-expanded={open}
        aria-controls="navigation"
        onClick={() => set(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav
        id="navigation"
        className={open ? "opened" : ""}
        aria-label="Painel do revendedor"
      >
        {items
          .filter(([url]) => admin || !url.endsWith("admin"))
          .map(([url, title, Icon]) => (
            <Link
              href={url}
              key={url}
              aria-current={path === url ? "page" : undefined}
              onClick={() => set(false)}
            >
              <Icon size={17} />
              {title}
            </Link>
          ))}
      </nav>
    </>
  );
}
