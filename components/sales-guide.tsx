import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { Copy } from "./client";
import { Title } from "./panel";
import styles from "./sales-guide.module.css";

const playbook = [
  {
    id: "apresentacao",
    title: "Apresente a linha à barbearia",
    tip: "Pergunte o que sai mais na cadeira antes de enviar o catálogo. Para penteados com alta fixação, apresente a Stone Hold. Para finalizar cachos, mostre o Orion.",
    draft:
      "Oi! Que tipo de finalizador os clientes mais pedem por aí? Posso te mostrar uma opção da Kalops que combine com o trabalho da barbearia?",
    links: [{ label: "Escolher um produto", href: "/painel/catalogo" }],
  },
  {
    id: "pedido",
    title: "Acompanhe o primeiro pedido",
    tip: "No catálogo, toque em Compartilhar. Revise a mensagem e confira se o cliente usou seu cupom KLP. Depois do pagamento, procure a venda em Pedidos e consulte a comissão no Extrato.",
    draft:
      "Conseguiu usar o cupom ao fechar o pedido? Se precisar, posso ajudar com a escolha dos produtos para a barbearia.",
    links: [{ label: "Conferir pedidos", href: "/painel/pedidos" }],
  },
  {
    id: "reposicao",
    title: "Planeje a reposição",
    tip: "Pergunte quando a barbearia prefere receber um lembrete. Na data combinada, confira o produto que teve mais saída antes de sugerir novas quantidades.",
    draft:
      "Oi! Como foi a saída dos produtos da Kalops? Queria saber qual teve a melhor resposta dos clientes e se já faz sentido conferir a reposição.",
    links: [{ label: "Ver o catálogo", href: "/painel/catalogo" }],
  },
  {
    id: "orientacao",
    title: "Oriente um novo revendedor",
    tip: "O convite REV serve para o cadastro e por si só não gera comissão. Depois que a pessoa entrar na rede, ensaiem a primeira venda em dupla.",
    steps: [
      {
        title: "Faça uma demonstração",
        text: "No catálogo, escolha Barba e toque no + do Shampoo Ice Fresh e do Óleo para Barba. Toque em “Compartilhar 2 itens” para abrir o rascunho.",
      },
      {
        title: "Troquem de papel",
        text: "Peça à pessoa para repetir na conta dela, sem enviar a mensagem. Confiram se há dois links de atacado e se o cupom KLP dela aparece só uma vez.",
      },
      {
        title: "Confiram a primeira venda",
        text: "Após o pagamento da barbearia, peça ao novo revendedor que abra Pedidos e localize a venda com o próprio cupom.",
      },
    ],
    draft:
      "Oi! Como vocês finalizam a barba depois do corte? Posso mostrar o Shampoo Ice Fresh para a lavagem e o Óleo para Barba para o acabamento?",
    links: [
      { label: "Abrir meu catálogo", href: "/painel/catalogo" },
      { label: "Ver meus pedidos", href: "/painel/pedidos" },
      { label: "Minha rede", href: "/painel/rede#convite" },
    ],
  },
];

export function SalesGuide({ etapa }: { etapa?: string }) {
  const initial =
    playbook.find((chapter) => chapter.id === etapa) ?? playbook[0];
  return (
    <>
      <Title
        title="Guia de vendas"
        sub="Da primeira conversa com a barbearia ao acompanhamento da sua equipe."
      />
      <div className={styles.guide}>
        <div className={styles.image}>
          <img
            src="/brand/pomada-editorial.jpg"
            alt="Pomada Kalops na bancada da barbearia"
          />
        </div>
        <div className={styles.chapters}>
          {playbook.map((chapter, i) => (
            <details
              key={chapter.id}
              id={chapter.id}
              name="roteiro"
              open={chapter === initial}
            >
              <summary>
                <span>0{i + 1}</span>
                {chapter.title}
                <Plus size={18} aria-hidden="true" />
              </summary>
              <p>{chapter.tip}</p>
              {chapter.steps && (
                <ol className={styles.steps}>
                  {chapter.steps.map((step) => (
                    <li key={step.title}>
                      <strong>{step.title}</strong>
                      <p>{step.text}</p>
                    </li>
                  ))}
                </ol>
              )}
              <div className={styles.sample}>
                <blockquote>{chapter.draft}</blockquote>
                <Copy text={chapter.draft} label="Copiar sugestão" />
              </div>
              <div className={styles.actions}>
                {chapter.links.map(({ href, label }) => (
                  <Link key={href} href={href}>
                    {label}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}
