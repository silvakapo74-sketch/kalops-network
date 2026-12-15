import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/ibm-plex-mono/latin-400.css";
import Link from "next/link";
import { LogOut, BookOpen } from "lucide-react";
import { Brand } from "@/components/brand";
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
  return (
    <div className="shell mongarde-panel">
      <a className="skip" href="#conteudo">
        Pular para conteúdo
      </a>
      <aside className="sidebar">
        <Link href="/painel">
          <Brand />
        </Link>
        <div className="nav-label">Navegação</div>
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
          <span>
            Kalops Network <b>/</b> Área do revendedor
          </span>
          <div>
            {sandbox && <small className="mode">Ambiente de teste</small>}
            <PanelTheme />
            <span className="avatar">
              {u.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")}
            </span>
          </div>
        </header>
        <main id="conteudo" className="content">
          <AutoRefresh />
          {children}
        </main>
      </div>
    </div>
  );
}
