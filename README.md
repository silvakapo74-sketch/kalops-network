# Kalops Network

Aplicação de revenda da Kalops Cosméticos desenvolvida do zero. Inclui cadastro com indicação, cupom individual, dashboard, extrato financeiro, pedidos, equipe, catálogo, perfil e solicitações de saque via Pix com processamento manual. O site de atacado continua operando separadamente.

## Testar o sistema

Requer Node.js 24.12 ou superior, npm e um diretório persistente com permissão de escrita.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Abra http://localhost:3000 e clique em **Explorar demonstração**. Cada visita por esse botão cria uma conta independente, com vendas fictícias e oito pessoas distribuídas em cinco níveis. Para testar desde o primeiro acesso, use **Quero ser revendedor**. O cadastro inicia com saldo zero e abre o painel. Acesso por senha e código do autenticador está disponível para administradores.

1. Em **Catálogo**, selecione **Pomada Efeito Seco**, quantidade 1, e confirme a compra de teste. O simulador usa o cupom da conta atual.
2. No plano inicial do sandbox, R$ 34,00 × 7% geram **R$ 2,38** para o revendedor direto. Confira o pedido no dashboard e o lançamento no extrato. Uma aba já aberta atualiza os dados em até 20 segundos enquanto estiver visível.
3. Em **Saques**, informe o valor e uma chave Pix fictícia. O pedido reserva o valor disponível. O histórico distingue solicitação, aprovação, pagamento e cancelamento.
4. Para testar a equipe, copie o link em **Minha rede** e cadastre outro revendedor em uma janela privativa.
5. Para testar a administração, configure um administrador local no mesmo modo e diretório de dados. Em um terminal privado, defina ADMIN_EMAIL e ADMIN_PASSWORD (12 caracteres ou mais) e execute `npm run admin`. Guarde a chave TOTP exibida no seu autenticador e remova a senha do ambiente após o cadastro. Entre em **Acessar painel → Acesso administrativo** e abra **Administração**.
6. No sandbox, aprove a solicitação e registre o pagamento **simulado** com uma referência fictícia. O CSV de conciliação discrimina o total líquido de comissões e os estornos por pedido.

## Prévia da rede

- **Visão geral** separa comissões do próprio cupom e da rede. Toque no gráfico para consultar um dia ou abra **Valores por dia**. Em **Ver composição**, confira o volume líquido do mês e abra somente os pedidos do seu cupom que entram na graduação. Equipes com uma ou duas pessoas nos níveis elegíveis veem apenas o total no detalhe do volume.
- **Minha rede** exibe até cinco níveis abaixo do titular. O volume para graduação segue o cálculo existente, que inclui o titular e as quatro primeiras gerações abaixo dele. No plano de demonstração, apenas as vendas elegíveis dos indicados diretos geram a comissão de indicação.
- **Catálogo** permite baixar a foto disponível e preparar uma mensagem com um cupom KLP. Use **+** para reunir vários itens. O catálogo mantém em memória a edição de cada seleção até sair da página ou recarregá-la. Fechar e reabrir o diálogo preserva o texto. O convite REV fica em **Minha rede**.
- **Guia de vendas** traz sugestões para apresentar um produto à barbearia, acompanhar o pedido e propor reposição. Em **Minha rede**, abra **Orientar a primeira venda** para ensaiar uma apresentação em dupla.
- **Administração** separa a situação da conta da atividade de vendas. A busca aceita nomes com ou sem acentos. Use **Ativas sem pedido** para encontrar revendedores ativos sem nenhum pedido próprio. **Sem primeira venda** também pode incluir perfis suspensos e vendas totalmente estornadas. Em **Sem novas vendas**, confira há quanto tempo ocorreu a última venda.
- **Exportar pedidos** abre a conferência de quantidade e período. Com filtros aplicados, **Lista filtrada** inclui todo o histórico dos revendedores correspondentes em todas as páginas. **Toda a rede** inclui todos os pedidos. A seleção é recalculada ao baixar. A exportação continua restrita ao administrador.

As [referências de venda direta e recomendações de avaliação](docs/referencias-rede.md) registram as fontes e os critérios sugeridos para um futuro piloto.

## Integração com o checkout

A URL pública de atacado entrega um catálogo e um fluxo próprio de pedido. O código deste projeto implementa **o destino dos eventos**, sem modificar a loja externa. O conector do checkout deve capturar o cupom, consultar o pedido no backend do provedor e emitir um evento após a confirmação do pagamento. A liberação real depende da configuração e validação desse emissor com acesso ao checkout. O simulador local é exclusivo do sandbox.

Configure KALOPS_WEBHOOK_SECRET com um segredo privado de pelo menos 32 caracteres, compartilhado apenas entre os servidores. Envie POST /api/pedidos com JSON UTF-8, Content-Type application/json e os cabeçalhos abaixo.

| Cabeçalho | Valor |
| --- | --- |
| x-kalops-timestamp | Timestamp Unix em segundos da tentativa de entrega, com tolerância de cinco minutos |
| x-kalops-signature | HMAC SHA-256 hexadecimal de timestamp + ponto + bytes exatos do corpo, com o segredo compartilhado |

Exemplo de corpo de pagamento, com cupom real da conta de teste e paidAt correspondente ao horário efetivo de pagamento em segundos:

```json
{"type":"order.paid","eventId":"evento-unico-1","orderId":"pedido-1001","coupon":"KLP-SEUCUPOM","paidAt":1796562000,"buyerEmail":"cliente@example.com","items":[{"sku":"seco","quantity":1,"netCents":3400}]}
```

netCents é o **total da linha**, já multiplicado pela quantidade e líquido de descontos, em centavos. O emissor deve excluir frete e itens inelegíveis, ratear descontos do pedido e enviar apenas pedidos elegíveis em BRL. O catálogo do painel é informativo. O backend usa o valor efetivamente pago que veio da integração. O e-mail serve para identificar compra própria e evitar comissão ao próprio comprador.

Exemplo de devolução parcial da base elegível:

```json
{"type":"order.refunded","eventId":"estorno-unico-1","orderId":"pedido-1001","refundedCents":1700}
```

Para chargeback, use order.chargeback. refundedCents é o **incremento** da devolução, não o acumulado. O emissor conserva um eventId estável por operação financeira e gera uma assinatura nova a cada tentativa. Eventos repetidos respondem 200 sem duplicar lançamentos. O sistema rejeita reuso conflitante e devolução que exceda a base. Envie o pagamento antes dos estornos e reconcilie as respostas 422 com o pedido na origem.

## Política de teste e saldo

O plano atual do sandbox possui quatro graduações mensais: Revendedor (7%, sem mínimo), Bronze (8% a partir de R$ 5.000), Prata (12% a partir de R$ 15.000) e Ouro (15% a partir de R$ 50.000). A taxa incide integralmente sobre as vendas elegíveis do cupom do vendedor. O indicador direto ativo recebe 2,5% adicionais sobre a mesma base, independentemente da graduação dele. O comprador não recebe comissão da própria compra. As metas usam o volume líquido mensal de equipe já adotado no painel, em São Paulo. O pedido que cruza a meta usa a graduação alcançada; os anteriores mantêm seus lançamentos.

O cupom KLP identifica compras. O cupom REV vincula um novo revendedor a quem o convidou durante o cadastro. Abrir o link de indicação preenche o campo; o vínculo só é criado ao concluir o cadastro. A indicação sozinha não gera pagamento. Pedidos anteriores à troca de plano conservam suas taxas e regras de estorno. O administrador pode programar novas versões para datas futuras.

Comissões são arredondadas por beneficiário. A devolução estorna proporcionalmente a comissão original, pela diferença entre o total acumulado antes e depois da devolução. O histórico conserva créditos e débitos. O saldo disponível desconta reservas e pagamentos. Estornos após um saque aparecem em conciliação. Cada solicitação e mudança de estado gera um registro auditável. O financeiro verifica titularidade e comprovante antes de registrar o Pix manual. A API de transferência automática fica para uma fase futura.

## Operação

- Next.js App Router, React, TypeScript, Tailwind CSS, componente de botão no padrão shadcn/ui, Motion e Lucide. Inter, Plus Jakarta Sans, IBM Plex Mono e Bodoni Moda são servidas localmente. A interface usa preto, marfim, branco e tons de areia, com temas claro e escuro no painel. SQLite via node:sqlite com WAL e transações de escrita. Uma instância Node com volume persistente. Hospedagem com filesystem efêmero requer outra camada de persistência.
- `npm test` valida o ciclo financeiro, arredondamento, idempotência, reservas e cenários multinível. `npm run check` verifica os tipos. `npm run build && npm start` gera e executa a versão otimizada.
- O banco é inicializado na primeira operação de dados. O esquema desta primeira versão está em lib/db.ts. KALOPS_DATA_DIR separa as subpastas sandbox e live. O arquivo private.key protege as chaves Pix e os segredos TOTP com AES-256-GCM. O usuário do serviço precisa manter esse arquivo entre reinícios.
- Para backup consistente desta versão, interrompa o processo e faça o backup protegido da pasta do modo inteiro (incluindo a chave e os arquivos SQLite auxiliares). Para restaurar, pare a aplicação, restaure a pasta e suas permissões para o mesmo usuário, reinicie e confira o CSV de conciliação e o histórico de saques. Teste restaurações em uma cópia privada.
- O modo live usa banco separado, exige HTTPS para o cookie e começa sem plano de comissão. Configure um plano aprovado antes de receber pagamentos. A borda HTTPS deve substituir os cabeçalhos de IP/protocolo encaminhados pelo proxy. Armazene segredo do webhook e backups em infraestrutura controlada. Nunca versione dados, .env.local, comprovantes ou chaves.
- Antes da operação real, validar o emissor do checkout, o cadastro/mapeamento dos cupons na loja, pedidos pagos e devoluções, os acessos da equipe, a tabela de preços, as regras de retenção/recuperação, os termos, a política de privacidade e o procedimento financeiro. As regras de piloto exibidas em /regras devem receber o texto aprovado da empresa para produção.
- A confirmação do pagamento real depende da conferência humana do comprovante. A conciliação com o banco, análise de contas relacionadas, revisão de devoluções atípicas e atendimento ficam com a operação.

## Marca e catálogo

O logotipo e o K com a calopsita em `public/brand/kalops.svg` e `public/brand/k.svg` preservam os traçados do manual fornecido, páginas 13 e 15. A foto em `ritual.jpg` vem da página 2. As quatro imagens de `public/campanha` vêm do pacote **Kalops-Suspensos-PNG** da marca. Para novas peças, use os originais e mantenha as proporções do símbolo.

O símbolo oval e as imagens editoriais de produto e barbearia foram extraídos do manual **New Brand Kalops Cosméticos**, fornecido pelo responsável, com crédito de design a Adriano Zuconelli. As cinco fotografias de produto são da própria Kalops, em https://revenda.kalopscosmeticos.com.br/products/originals/ (leave.webp, stone.jpg, oleo.jpg, ice.jpg, orion.webp). O catálogo de atacado consultado apresenta Leave-in R$ 19, Stone Hold R$ 25, Óleo para Barba R$ 38, Shampoo Ice Fresh R$ 32 e Orion R$ 25. São valores de referência desta versão, consultados em 06/12/2026. A **Pomada Efeito Seco é um item separado, com preço de atacado confirmado de R$ 34,00**. A ficha aguarda foto oficial identificada desse produto. As imagens e a marca pertencem aos respectivos titulares.

## Domínio e atualização automática

O arquivo `render.yaml` prepara o Render para servir o Network em **network.kalopscosmeticos.com.br** a partir da branch `main`. A configuração inicial usa sandbox e disco persistente para conservar o SQLite e a chave privada entre versões. O serviço e o disco são pagos. Confira o preço apresentado antes de criar os recursos.

1. No Render, conecte sua conta GitHub, escolha **New → Blueprint** e selecione este repositório e a branch `main`. Revise os recursos e aplique o Blueprint.
2. No serviço criado, abra **Settings → Custom Domains** e copie o destino DNS indicado para o subdomínio.
3. No provedor que administra a zona de `kalopscosmeticos.com.br`, crie o CNAME de nome `network` com esse destino. Se o Render solicitar verificação adicional, use o registro exato mostrado pelo serviço. O domínio raiz e o www continuam apontando para a loja.
4. Verifique o domínio no Render e aguarde a emissão do HTTPS. Os próximos pushes na `main` iniciarão testes e build. Cada versão compilada com sucesso será disponibilizada no mesmo endereço, sem editar o DNS novamente.

Antes da ativação comercial, conclua os passos de operação descritos acima. Os ambientes sandbox e live usam bancos separados no disco.
