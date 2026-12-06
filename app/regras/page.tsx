import { money } from "@/lib/catalog";
import { percent } from "@/lib/policy";
import Link from "next/link";
import { sandbox } from "@/lib/db";
import { planAt, grades, commissionTiers } from "@/lib/finance";
export const dynamic = "force-dynamic";
export default function Page() {
  const plan = planAt();
  return (
    <main className="rules">
      <Link href="/">← Kalops Network</Link>
      <h1>Regras do programa</h1>
      <p>
        O cadastro é gratuito. Revendedores podem compartilhar seu cupom e
        indicar outros revendedores. O programa remunera vendas elegíveis de
        produtos após a confirmação do pagamento. A renda depende das vendas e
        dos custos de cada participante.
      </p>
      <h2>Comissões e graduação mensal</h2>
      {plan ? (
        <>
          <p>
            {sandbox ? "Cenário de demonstração" : "Plano vigente"} · versão{" "}
            {plan.id}. A base é o total dos produtos após descontos, excluindo o
            frete. A graduação considera o volume líquido das vendas com cupom
            na equipe no mês de São Paulo, incluindo seu cupom. A graduação
            alcançada com o pedido define a taxa daquela venda.{" "}
            {plan.inviter_bps !== null
              ? "Quem vende com seu cupom recebe a taxa integral da graduação. Quem convidou diretamente esse revendedor recebe mais " +
                percent(plan.inviter_bps) +
                " sobre a mesma base. O cadastro, por si só, não gera comissão."
              : "Neste plano anterior, a comissão depende da profundidade da venda na rede."}
          </p>
          <table>
            <thead>
              <tr>
                <th>Graduação</th>
                <th>Meta mensal</th>
                <th>
                  {plan.inviter_bps === null
                    ? "Taxa do nível"
                    : "Comissão do vendedor"}
                </th>
                <th>
                  {plan.inviter_bps === null
                    ? "Soma dos níveis"
                    : "Convidou o vendedor"}
                </th>
              </tr>
            </thead>
            <tbody>
              {commissionTiers(plan).map(({ rate, cumulative }, i) => (
                <tr key={i}>
                  <td>{grades[i]}</td>
                  <td>{money(JSON.parse(plan.goals)[i])}</td>
                  <td>{rate / 100}%</td>
                  <td>{percent(plan.inviter_bps ?? cumulative)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p>Aguardando a configuração do plano comercial.</p>
      )}
      <h2>Devoluções e saques</h2>
      <p>
        Devoluções e cancelamentos reduzem a comissão proporcionalmente. O
        extrato conserva os lançamentos. Solicitações de saque reservam o saldo
        e seguem para conferência e pagamento manual por Pix.
      </p>
      <h2>Privacidade</h2>
      <p>
        O painel utiliza nome, e-mail e vínculo de indicação para registrar
        vendas e permitir acesso à rede. Outros revendedores veem apenas o
        primeiro nome e o nível da equipe. A chave Pix é protegida e acessível à
        administração financeira para processar o saque.
      </p>
      <p>
        Regras do piloto · versão 1.{" "}
        <a href="https://kalopscosmeticos.com.br">Contato com a Kalops ↗</a>
      </p>
    </main>
  );
}
