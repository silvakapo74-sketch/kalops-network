"use client";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import {
  UserRound,
  ClipboardList,
  LayoutDashboard,
  Layers3,
  Package,
  Wallet,
  Network,
  ShieldCheck,
  Check,
  Menu,
  X,
} from "lucide-react";
export function Reveal({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.22 }}
      layout={reduced ? false : "position"}
    >
      {children}
    </motion.div>
  );
}
export function Copy({
  text,
  label = "Copiar",
}: {
  text: string;
  label?: string;
}) {
  const [status, set] = useState("");
  return (
    <button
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
const items = [
  ["/painel", "Visão geral", LayoutDashboard],
  ["/painel/extrato", "Extrato", Layers3],
  ["/painel/rede", "Minha rede", Network],
  ["/painel/catalogo", "Catálogo", Package],
  ["/painel/pedidos", "Pedidos", ClipboardList],
  ["/painel/perfil", "Meu perfil", UserRound],
  ["/painel/saques", "Saques", Wallet],
  ["/painel/admin", "Administração", ShieldCheck],
] as const;
export function Nav({ admin }: { admin: boolean }) {
  const path = usePathname(),
    [open, set] = useState(false);
  return (
    <>
      <button
        className="mobile-toggle"
        aria-label="Abrir ou fechar menu"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <nav className={open ? "opened" : ""} aria-label="Painel do revendedor">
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
