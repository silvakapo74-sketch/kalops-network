import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/ibm-plex-mono/latin-400.css";
import Link from "next/link";
import { LogOut, BookOpen, CalendarDays } from "lucide-react";
import { Nav, AutoRefresh, PanelTheme } from "@/components/client";
import { requireUser } from "@/lib/session";
import { logout } from "@/lib/actions";
import { sandbox } from "@/lib/db";
import "./mongarde.css";
export default async function Portal({
  children,
}: {
  children: React.ReactNode;
}) {
  const u = await requireUser();
  const initials = u.name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("");
  const today = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  return (
    <div className="shell mongarde-panel">
      <a className="skip" href="#conteudo">
        Pular para conteúdo
      </a>
      <aside className="sidebar">
        <Link href="/painel" className="panel-brand">
          <img
            src="/brand/kalops.svg"
            alt="Kalops Cosméticos"
            width="119"
            height="32"
          />
          <span>Network</span>
        </Link>
        <div className="nav-label">
          {u.role === "admin" ? "Administração" : "Área do revendedor"}
        </div>
        <Nav admin={u.role === "admin"} />
        <div className="side-bottom">
          <Link href="/regras">
            <BookOpen size={16} /> Regras do programa
          </Link>
          <form action={logout}>
            <button>
              <LogOut size={16} /> Sair da conta
            </button>
          </form>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="panel-date">
            <CalendarDays size={16} aria-hidden="true" />
            <span>{today}</span>
          </span>
          <div>
            {sandbox && <small className="mode">Demonstração</small>}
            <PanelTheme />
            <Link
              className="avatar"
              aria-label={`${initials} · Meu perfil`}
              href="/painel/perfil"
            >
              {initials}
            </Link>
          </div>
        </header>
        <main id="conteudo" className="content" tabIndex={-1}>
          <AutoRefresh />
          {children}
        </main>
      </div>
    </div>
  );
}
