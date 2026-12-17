import "@fontsource-variable/bodoni-moda/wght-italic.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import { demo } from "@/lib/actions";
import { sandbox } from "@/lib/db";
import { Showcase } from "@/components/showcase";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

const steps = [
  [
    "Seu catálogo",
    "Escolha um produto e envie a apresentação para a barbearia com seu cupom de compra. O cliente usa o código KLP no pedido.",
  ],
  [
    "Sua equipe",
    "Envie o convite REV a quem quer revender. Acompanhe os primeiros pedidos e ajude sua equipe a conhecer os produtos.",
  ],
  [
    "Sua graduação",
    "Confira o volume mensal, acompanhe o avanço até a próxima meta e consulte cada comissão no extrato.",
  ],
];

const questions = [
  [
    "Quanto custa começar?",
    "O cadastro é gratuito. Depois de criar sua conta, você recebe o cupom de compra e um link pessoal para convidar revendedores.",
  ],
  [
    "Qual é a diferença entre os dois cupons?",
    "O cliente informa o código KLP ao comprar. O código REV é usado por outro revendedor no cadastro para entrar na sua equipe.",
  ],
  [
    "Recebo só por convidar alguém?",
    "Não. A remuneração depende de vendas elegíveis com pagamento confirmado. O número de níveis visíveis na rede não determina quantos níveis geram comissão. Confira o plano nas regras do programa.",
  ],
  [
    "Como acompanho uma venda?",
    "Em Pedidos, consulte o que foi vendido com seu cupom. Abra o lançamento no Extrato para conferir os produtos, a taxa aplicada e a situação do crédito.",
  ],
];

export default function Home() {
  return (
    <main className={styles.home}>
      <header className={styles.mast}>
        <a href="/" className={styles.logo}>
          <img
            src="/brand/kalops.svg"
            alt="Kalops Cosméticos"
            width="121"
            height="33"
          />
          <span>Network</span>
        </a>
        <nav aria-label="Programa de revenda">
          <a href="#programa">Como funciona</a>
          <a href="#duvidas">Dúvidas</a>
          <Link href="/regras">Regras</Link>
        </nav>
        <Link href="/entrar" className={styles.enter}>
          Acessar painel <ArrowUpRight size={17} />
        </Link>
      </header>
      <section className={styles.hero}>
        <div className={styles.copy}>
          <div className={styles.label}>
            <i /> Programa de revenda
          </div>
          <h1>
            Revenda Kalops.
            <br />
            <em>Cresça em rede.</em>
          </h1>
          <p>
            Leve a linha Kalops às barbearias. Venda com seu cupom, forme sua
            equipe e acompanhe cada pedido no painel.
          </p>
          <div className={styles.actions}>
            <Link href="/cadastro">
              Quero ser revendedor <ArrowRight size={18} />
            </Link>
            {sandbox && (
              <form action={demo}>
                <button>
                  Explorar demonstração <ArrowUpRight size={16} />
                </button>
              </form>
            )}
          </div>
        </div>
        <Showcase />
      </section>
      <section id="programa" className={styles.program}>
        <div className={styles.intro}>
          <h2>Como funciona</h2>
          <a href="#duvidas">
            Dúvidas frequentes <ArrowDown size={16} />
          </a>
        </div>
        <div className={styles.steps}>
          {steps.map(([title, copy], i) => (
            <article key={title}>
              <span>0{i + 1}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="duvidas" className={styles.faq}>
        <div className={styles.portrait} />
        <div className={styles.questions}>
          <h2>Dúvidas frequentes</h2>
          {questions.map(([title, copy]) => (
            <details name="perguntas" key={title}>
              <summary>
                {title}
                <Plus aria-hidden="true" size={18} />
              </summary>
              <p>{copy}</p>
            </details>
          ))}
          <Link href="/regras">
            Regras do programa <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
      <footer className={styles.footer}>
        <img
          src="/brand/kalops.svg"
          alt="Kalops Cosméticos"
          width="114"
          height="31"
        />
        <a href="https://kalopscosmeticos.com.br">
          Loja Kalops <ArrowUpRight size={14} />
        </a>
        <a href="https://www.instagram.com/kalopscosmeticos/">
          Instagram <ArrowUpRight size={14} />
        </a>
      </footer>
    </main>
  );
}
