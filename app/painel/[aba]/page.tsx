import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import {
  Statement,
  Network,
  Catalog,
  Withdrawals,
  type Query,
} from "@/components/panel";
import { Profile, OrderHistory } from "@/components/account";
import { Admin } from "@/components/admin";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ aba: string }>;
  searchParams: Promise<Query>;
}) {
  const u = await requireUser(),
    q = await searchParams;
  switch ((await params).aba) {
    case "extrato":
      return <Statement u={u} q={q} />;
    case "rede":
      return <Network u={u} q={q} />;
    case "catalogo":
      return <Catalog q={q} />;
    case "perfil":
      return <Profile u={u} q={q} />;
    case "pedidos":
      return <OrderHistory u={u} q={q} />;
    case "saques":
      return <Withdrawals u={u} q={q} />;
    case "admin":
      if (u.role === "admin") return <Admin q={q} />;
  }
  notFound();
}
