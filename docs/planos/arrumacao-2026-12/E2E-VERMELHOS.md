# Testes de navegador vermelhos: o que sobrou

Fechado em 12/12/2026. A lista que a máquina lê é `client/e2e/vermelhas-conhecidas.json`.

## Resumo

- **Eram 147** testes vermelhos na lista (o arquivo dizia 155, mas o número estava errado).
- **Sobraram 6**: 4 são defeitos de verdade do app e 2 são testes de velocidade que só valem rodando sozinhos.
- Saíram 142: 134 consertados, 4 que já passavam sem mexer em nada e 4 apagados.
- Entrou 1 que não estava na lista e apareceu vermelho durante a triagem (a sala a 0%, na tabela abaixo). Outros 6 testes de fora da lista também estavam vermelhos e foram consertados.
- Quase todos os consertos foram no teste, não no app: a tela mudou (zoom de abertura, livro do mestre, pedido de passagem num toque só) e o teste ainda procurava a tela antiga.

Conferido no fim: rodei os 5 arquivos que ainda têm vermelho, e falharam exatamente estes 6, com 20 passando. Os 138 que saíram verdes (134 consertados e 4 que já passavam) foram vistos assim um arquivo por vez, por quem fez a triagem. Ainda não rodaram todos juntos depois disso; a próxima rodada completa é que confirma.

## Os 6 que sobraram

| Teste | O que ele confere | Por que está vermelho | O que fazer |
|---|---|---|---|
| **Segredo no tapete** (`task-jornada-zona-oculta-sem-buraco`, teste 2) | O jogador não percebe que há algo escondido na zona oculta | **Defeito do app.** O jogador vê um quadrado preto em cima do segredo, e o app ainda manda para o navegador dele o lugar exato | O mais sério, porque entrega o segredo. O conserto foi feito em 27/09 e ficou na branch `auto/f-zona-oculta-sem-buraco-3` (commit `32d59fb37`): trazer para a main. O teste do pincel de revelar (`task-jornada-pincel-revelar-esconder`) espera o preto e muda junto |
| **Viajar junto** (`task-jornada-viajar-junto`, teste 3) | Quem viaja junto com um colega lê "Você chegou" | **Defeito do app.** O companheiro lê "O mestre levou você para outro lugar". O app avisa a troca de cena antes de mover a ficha dele | Mover a ficha primeiro e avisar depois (`client/src/net/ponte/passagensNaPonte.ts`, `answerTravelTogether`) |
| **Parede que barrou a ficha** (`task-jornada-entrar-na-casa`, teste 1) | Ao arrastar a ficha para uma casa fechada, a tela explica e mostra a parede que barrou | **Defeito do app.** O aviso manda clicar "em cima do trecho realçado", mas nenhuma parede fica realçada | Fazer o realce da parede, ou tirar essa frase do aviso |
| **Sala a 0%** (`task-camadas-painel`, "opacidade 0 com o olho ligado") | Salas com opacidade 0% somem igual a salas escondidas pelo olho | **Defeito do app.** A cor da sala some, mas a grade escura do chão dela continua no mapa do mestre | Fazer a grade do chão seguir a opacidade da camada Salas |
| **Velocidade ao desenhar sala** (`task-jornada-portao-fluidez`, teste 1) | Desenhar uma sala não trava a tela | **Não é defeito.** O teste se reprova de propósito quando há outros rodando junto, porque a medida sairia errada. Sozinho passa: maior travada de 67 ms, e o limite é 200 | Nada no app. Rodar à parte: `node scripts/portao.cjs --so=jornada-fluidez` |
| **Velocidade ao navegar no mapa** (`task-jornada-portao-fluidez`, teste 2) | Aproximar e arrastar o mapa não trava | **Não é defeito.** Mesmo motivo. Sozinho passa, com zero travada | O mesmo comando acima |

## Os 4 apagados

| Teste | Por que saiu |
|---|---|
| `task-fluxo-consertos`, "2. Voltar do andar salva o que foi desenhado nele" | O botão "Entrar no andar" virou Cenas em 21/09. A troca de cena já é conferida em `adventureStore.test.ts` |
| `task-jornada-mapas-conectados`, os 3 testes (o arquivo inteiro) | Testavam uma passagem presa à parede que nunca existiu no app. Em 21/09 você escolheu o pino de viagem, que tem os testes dele |

## Achados no caminho (sem teste vermelho)

- **Raio de visão:** com uma ficha escolhida, mudar o "Raio de visão" pelas setas do teclado também empurra a ficha uma casa por toque. É defeito do app; o teste `task-jornada-visao-sala-inteira` contorna soltando a ficha com Esc.
- **Pergunta repetida (você decide):** ao sair sem salvar e criar outro mapa, o app pergunta das alterações duas vezes, mesmo depois de "Descartar e sair". Visto em `task-fluxo-consertos`, teste 1.
