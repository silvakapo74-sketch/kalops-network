import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { Copy } from "./client";
import { Title } from "./panel";
import styles from "./sales-guide.module.css";

const playbook = [
  {
    title: "Apresente a linha à barbearia",
    tip: "Pergunte o que sai mais na cadeira antes de enviar o catálogo. Para penteados com alta fixação, apresente a Stone Hold. Para finalizar cachos, mostre o Orion.",
    draft:
      "Oi! Que tipo de finalizador os clientes mais pedem por aí? Posso te mostrar uma opção da Kalops que combine com o trabalho da barbearia?",
    next: "Escolher um produto",
    href: "/painel/catalogo",
  },
  {
    title: "Acompanhe o primeiro pedido",
    tip: "No catálogo, toque em Compartilhar. Revise a mensagem e confira se o cliente usou seu cupom KLP. Depois do pagamento, procure a venda em Pedidos e consulte a comissão no Extrato.",
    draft:
      "Conseguiu usar o cupom ao fechar o pedido? Se precisar, posso ajudar com a escolha dos produtos para a barbearia.",
    next: "Conferir pedidos",
    href: "/painel/pedidos",
  },
  {
    title: "Planeje a reposição",
    tip: "Pergunte quando a barbearia prefere receber um lembrete. Na data combinada, confira o produto que teve mais saída antes de sugerir novas quantidades.",
    draft:
      "Oi! Como foi a saída dos produtos da Kalops? Queria saber qual teve a melhor resposta dos clientes e se já faz sentido conferir a reposição.",
    next: "Ver o catálogo",
    href: "/painel/catalogo",
  },
  {
    title: "Oriente um novo revendedor",
    tip: "Se a pessoa quiser revender, envie o convite REV de Minha rede. Depois do cadastro, façam juntos a primeira apresentação usando o KLP dela. O convite sozinho não gera comissão.",
    draft:
      "Quer que eu te mostre como apresentar a linha Kalops para uma barbearia? Podemos escolher um produto juntos e preparar a sua primeira mensagem.",
    next: "Abrir minha rede",
    href: "/painel/rede#convite",
  },
];

export function SalesGuide() {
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
            <details key={chapter.title} name="roteiro" open={i === 0}>
              <summary>
                <span>0{i + 1}</span>
                {chapter.title}
                <Plus size={18} aria-hidden="true" />
              </summary>
              <p>{chapter.tip}</p>
              <div className={styles.sample}>
                <blockquote>{chapter.draft}</blockquote>
                <Copy text={chapter.draft} label="Copiar sugestão" />
              </div>
              <Link href={chapter.href}>
                {chapter.next}
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}
