import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { Statement, Withdrawals, type Query } from "@/components/panel";
import { SalesGuide } from "@/components/sales-guide";
import { Network } from "@/components/network";
import { Catalog } from "@/components/catalog";
import { Profile, OrderHistory } from "@/components/account";
import { Admin } from "@/components/admin";
const titles: Record<string, string> = {
  rede: "Minha rede",
  catalogo: "Catálogo",
  extrato: "Extrato",
  perfil: "Meu perfil",
  guia: "Guia de vendas",
  pedidos: "Pedidos",
  saques: "Saques",
  admin: "Administração",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ aba: string }>;
}) {
  const { aba } = await params;
  return {
    title: Object.hasOwn(titles, aba)
      ? titles[aba] + " · Kalops Network"
      : "Kalops Network",
  };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ aba: string }>;
  searchParams: Promise<Query & { etapa?: string }>;
}) {
  const u = await requireUser(),
    q = await searchParams;
  switch ((await params).aba) {
    case "extrato":
      return <Statement u={u} q={q} />;
    case "rede":
      return <Network u={u} q={q} />;
    case "catalogo":
      return <Catalog u={u} q={q} />;
    case "guia":
      return <SalesGuide etapa={q.etapa} />;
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
