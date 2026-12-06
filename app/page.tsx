import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  TicketPercent,
  ChartNoAxesCombined,
  Wallet,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { demo } from "@/lib/actions";
import { sandbox } from "@/lib/db";
export const dynamic = "force-dynamic";
export default function Home() {
  return (
    <main className="landing">
      <header>
        <Link href="/">
          <Brand />
        </Link>
        <Link className="nav-login" href="/entrar">
          Acessar painel <ArrowUpRight size={16} />
        </Link>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <div className="kicker">
            <i /> Programa de revenda
          </div>
          <h1>
            Revenda Kalops.
            <br />
            <em>Amplie sua rede.</em>
          </h1>
          <p>
            Venda com seu cupom, convide revendedores e acompanhe suas comissões
            em um só lugar.
          </p>
          <div className="actions">
            <Link className="btn light" href="/cadastro">
              Quero ser revendedor <ArrowRight size={17} />
            </Link>
            {sandbox && (
              <form action={demo}>
                <Button variant="outline">
                  Explorar demonstração <ArrowUpRight size={15} />
                </Button>
              </form>
            )}
          </div>
        </div>
        <div className="hero-photo">
          <Image
            fill
            priority
            sizes="(max-width:760px) 100vw, 70vw"
            src="/brand/pomada-editorial.jpg"
            alt="Pomada Kalops aberta sobre a bancada da barbearia"
          />
        </div>
      </section>
      <section className="steps">
        {(
          [
            [
              TicketPercent,
              "Seu cupom",
              "Cada revendedor recebe um cupom para compartilhar com seus clientes.",
            ],
            [
              ChartNoAxesCombined,
              "Suas comissões",
              "Acompanhe cada venda confirmada e o valor da comissão no painel.",
            ],
            [
              Wallet,
              "Seu saldo",
              "Solicite um saque por Pix quando o saldo estiver disponível.",
            ],
          ] as const
        ).map(([Icon, h, p]) => (
          <article key={h}>
            <Icon size={23} />
            <h2>{h}</h2>
            <p>{p}</p>
          </article>
        ))}
      </section>
      <footer>
        Kalops Cosméticos{" "}
        <Link href="/regras">
          Regras do programa <ArrowUpRight size={13} />
        </Link>
      </footer>
    </main>
  );
}
