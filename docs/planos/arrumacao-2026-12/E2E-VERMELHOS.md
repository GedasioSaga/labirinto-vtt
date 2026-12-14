# Testes de navegador vermelhos: o que sobrou

Fechado em 13/12/2026. A lista que a máquina lê é `client/e2e/vermelhas-conhecidas.json`.

## Resumo

- A lista antiga tinha **147** vermelhos e caiu para 6. Mas ela estava incompleta: nunca tinha vindo de uma rodada com todos os testes juntos.
- A rodada completa de 12/12 (19:29 a 21:42) achou mais **199**, em 103 arquivos. Todos foram julgados um a um:
  - 178 eram teste velho e foram consertados;
  - 7 passam sem mexer em nada (a página demorou a abrir com a máquina cheia);
  - 8 são medidas de velocidade que mudam com a carga da máquina;
  - 6 são defeitos do app, e todos já existiam na 0.6.35.
- **Nenhum defeito veio da arrumação**, e nada em `client/src` mudou nessa triagem.
- Em 13/12 a lista tinha **25 linhas**: 15 de 7 defeitos do app e 10 de velocidade. A 0.6.39 consertou 6 dos 7 defeitos e ela caiu para **16**: 6 das peças do Meio-Termo e 10 de velocidade. Um dos testes de velocidade das peças foi partido em 6, porque não cabia mais no tempo. Na noite de 13/12 saíram mais 9 de velocidade, que passaram nas duas suítes do dia, e ficaram **7**: as 6 partes das peças e o chão Meio-Termo.

**Conferido no fim (13/12, 02:26 a 03:06):** rodei de novo os 108 arquivos que tinham algum vermelho, com 4 navegadores juntos. Passaram 332 testes e falharam 27: 23 desta lista e 4 de velocidade que oscilam (abaixo). Os 4 passaram logo depois, rodando sozinhos.

**Suíte completa de 13/12 (03:43 a 05:31), sobre a 0.6.38: vermelha.** Navegador: 1.011 passaram e 31 falharam, 22 desta lista e 9 fora dela. Unidade: 4 de 23.377 estouraram o tempo. Nenhuma das 13 era defeito do app:

| O que falhou | Causa | Conserto |
|---|---|---|
| `task-jornada-caixa-de-pedidos` 4 | a cor de cada jogador sai do id sorteado, e 1 das 8 é verde-água como o chão: o teste contou o anel da Ana como chão | só conta área, não traço (vale para 3 arquivos) |
| `task-jornada-chegada-oculta` 4 | o arrasto começa na faixa que rola o mapa, e o mapa andava debaixo do mouse | o teste refaz a mira com a ficha na mão |
| `task-jornada-pesca` (a) | o robô joga em tempo real e não terminou em 180 s com 4 navegadores juntos; sozinho leva 2,1 min | roda sozinho |
| 6 de velocidade: camadas no caminho novo, chaminé, mesas, móveis (2) e peças do lote 2 | máquina cheia; sozinhos, os 6 passam | rodam sozinhos, com os mesmos limites |
| 4 de unidade | limite contra travamento apertado: já estavam a menos de 5% dele em 12/12, menos um | mais folga na suíte cheia |

Desde então a suíte roda os 53 testes que medem tempo numa etapa própria, `e2e-tempo`, um navegador por vez. A repetição das 4 jornadas mexidas foi interrompida por falta de memória: até ali 30 passaram e 1 falhou, a da lista (`viajar junto` 3).

**Suíte completa de 13/12 (18:56 a 21:13), sobre a 0.6.39.** Tipos: 0 erros. Etapa `e2e-tempo`: 124 passaram e 7 falharam, as 7 da lista de hoje. Desempenho de unidade: 210 de 210. Fora da lista falharam 11, todas por mudança desta versão:

| O que falhou | Causa | Conserto |
|---|---|---|
| 4 de unidade (`paredesPresas.jogador` 2, `hostSession.luzDeLonge`, `hostSession.exploracaoLonga`) | cobravam a regra antiga do que o jogador recebe | seguem a regra nova (`01a4429f0`) |
| 1 de unidade (`nuvem/pureza`) | defeito de verdade: o registro da batalha passou a puxar o Pixi para o núcleo da nuvem | o nome do vulto saiu para `lib/nomeDoVulto.ts` (`e15d4b976`) |
| `task-jornada-pino-de-viagem` 5 | a barra de ferramentas voltou a uma fileira e quebra em duas quando o livro da direita abre a 1280: a sombra dela mudava de lugar depois da foto da cena vazia | a foto sai com o livro já aberto, e o balão de dica não conta como mapa (`9bc85df03`) |
| `task-jornada-copiar-e-colar` 1 | comparava pixels entre duas cenas que abrem com zoom diferente | desconta o zoom mostrado na tela (`9bc85df03`) |

Nos 6 de navegador a causa foi conferida: com os estilos antigos da barra de volta, os testes sem mudança passaram, 11 de 11.

## Defeitos do app (7, todos antigos; 6 consertados na 0.6.39)

A Fase 3 só movia código, então nenhum foi consertado nela. **Consertados em 13/12/2026, na 0.6.39** (`docs/planos/consertos-0.6.39/PLANO.md`): segredo no tapete (`d1c78497d`, `875407876`, `c0fe73c1f`), viajar junto (`da3d3ef75`), parede que barrou a ficha (`d05f715a6`, pelo texto), sala a 0% (`65e410c37`), barra de ferramentas (`d95d49e28`) e movimento reduzido (`5609ba2eb`). Sobra o das peças do Meio-Termo em 3/4. A tabela abaixo é o retrato de antes.

| Teste | O que ele confere | Por que está vermelho | O que fazer |
|---|---|---|---|
| **Segredo no tapete** (`task-jornada-zona-oculta-sem-buraco`, teste 2) | O jogador não percebe que há algo escondido na zona oculta | **Defeito do app.** O jogador vê um quadrado preto em cima do segredo, e o app ainda manda para o navegador dele o lugar exato | O mais sério, porque entrega o segredo. O conserto foi feito em 27/09 e ficou na branch `auto/f-zona-oculta-sem-buraco-3` (commit `32d59fb37`): trazer para a main. O teste do pincel de revelar (`task-jornada-pincel-revelar-esconder`) espera o preto e muda junto |
| **Viajar junto** (`task-jornada-viajar-junto`, teste 3) | Quem viaja junto com um colega lê "Você chegou" | **Defeito do app.** O companheiro lê "O mestre levou você para outro lugar". O app avisa a troca de cena antes de mover a ficha dele | Mover a ficha primeiro e avisar depois (`client/src/net/ponte/passagensNaPonte.ts`, `answerTravelTogether`) |
| **Parede que barrou a ficha** (`task-jornada-entrar-na-casa`, teste 1) | Ao arrastar a ficha para uma casa fechada, a tela explica e mostra a parede que barrou | **Defeito do app.** O aviso manda clicar "em cima do trecho realçado", mas nenhuma parede fica realçada | Fazer o realce da parede, ou tirar essa frase do aviso |
| **Sala a 0%** (`task-camadas-painel`, "opacidade 0 com o olho ligado") | Salas com opacidade 0% somem igual a salas escondidas pelo olho | **Defeito do app.** A cor da sala some, mas a grade escura do chão dela continua no mapa do mestre | Fazer a grade do chão seguir a opacidade da camada Salas |
| **Barra de ferramentas** (`task-larguras-e-livros`, 4 testes: 1280, 1366, 1440 e 1530 px) | A barra do editor cabe numa fileira só, entre os livros | **Defeito do app.** Os tamanhos foram medidos para 19 botões, e desde 12/11 são 21. A barra quebra em duas fileiras | Medir de novo os degraus de largura em `client/src/main.css` |
| **Peças do Meio-Termo em 3/4** (`task-meio-termo-tres-quartos`, partes 1 a 6) | Cada peça do catálogo pinta em até 50 ms | **Defeito do app.** 129 das 479 peças passam do limite. A pior, `torreDePedra`, leva 464 ms. Não trava, mas a peça demora a aparecer | Você decide: otimizar as piores ou ter um limite por tamanho |
| **Movimento reduzido** (`task-movimento-reduzido`, jogador a 390) | Quem pede menos movimento não vê animação de posição | **Defeito do app.** A caixa de rolagens dos dados ainda desliza por 150 ms | Tirar a animação em `client/src/components/dados3d/dados3d.css` |

## Medidas de velocidade (eram 10; sobrou 1 na lista)

Os limites não foram mexidos. Com a suíte inteira junto, a medida saía errada. Desde que rodam um navegador por vez, 9 passaram nas duas suítes de 13/12 e **saíram da lista na noite desse dia**. Sobra o chão Meio-Termo, que passa do limite sempre. Se um dos 9 voltar a falhar, rode sozinho antes de procurar defeito.

| Teste | Na suíte cheia | Sozinho |
|---|---|---|
| Desenhar sala e navegar no mapa (`task-jornada-portao-fluidez`, 2 testes) | Reprovam de propósito quando há outros junto | Passam com `node scripts/portao.cjs --so=jornada-fluidez` |
| Empurrar estátuas (`estatuas-no-mapa-deslize`) | 33,5 ms, limite 33,4 | 17 ms |
| Camadas no mapa cheio (`task-camadas-desempenho`) | 30,7 ms, limite 30 | 17 ms |
| "Andar até aqui" no mapa grande (`task-caminhos-andar-ate-aqui`) | travada de 216 ms, limite 200 | nenhuma travada |
| Clicar para andar (`task-caminhos-clique-para-andar`) | acima de 20 ms | passou em 13 de 14 medidas (na 0.6.35, 12 de 12) |
| Números de espaçamento (`task-guias-espacamento`) | travada de 244 ms, limite 200 | 110 e 143 ms |
| Conferência longa do xadrez (`task-jornada-xadrez`) | travada de 227 ms, limite 200 | 115 e 168 ms |
| Telhado de palha (`task-meio-termo-telhado-palha`) | 57 ms, limite 50 | 40 ms |
| **Chão Meio-Termo** (`task-meio-termo-chao`) | abre 27% mais devagar, limite 10% | **13%, 19% e 18% (0.6.39): passa do limite sempre.** Está na fila |

## Os 4 que oscilam (fora da lista)

Passaram na rodada completa, falharam uma vez na rodada dos 108 arquivos com 4 navegadores juntos e passaram de novo sozinhos. Todos são de velocidade. Ficaram fora da lista de propósito: quem está nela é pulado nas rodadas pequenas, e estes também conferem se a tela funciona. Se um deles falhar, rode sozinho antes de procurar defeito.

| Teste | Com 4 juntos | Sozinho |
|---|---|---|
| Robô resolve os 7 tabuleiros de xadrez (`task-jornada-xadrez`) | travada de 1.552 ms | nenhuma travada |
| Camadas no caminho novo (`task-camadas-desempenho`) | 30,4 ms, limite 30 | passou |
| As 9 mesas (`task-meio-termo-mesas`) | travada de 228 ms, limite 200 | até 135 ms |
| Peças do lote 2 (`task-meio-termo-pecas-lote2`) | 57,9 ms, limite 50 | 34,2 ms |

## Os 4 apagados

| Teste | Por que saiu |
|---|---|
| `task-fluxo-consertos`, "2. Voltar do andar salva o que foi desenhado nele" | O botão "Entrar no andar" virou Cenas em 21/09. A troca de cena já é conferida em `adventureStore.test.ts` |
| `task-jornada-mapas-conectados`, os 3 testes (o arquivo inteiro) | Testavam uma passagem presa à parede que nunca existiu no app. Em 21/09 você escolheu o pino de viagem, que tem os testes dele |

## Achados no caminho (sem teste vermelho)

- **Raio de visão:** com uma ficha escolhida, mudar o "Raio de visão" pelas setas do teclado também empurra a ficha uma casa por toque. Consertado na 0.6.39 (`a179ff60e`); o teste `task-jornada-visao-sala-inteira` não contorna mais com Esc.
- **Pergunta repetida (você decide):** ao sair sem salvar e criar outro mapa, o app pergunta das alterações duas vezes, mesmo depois de "Descartar e sair". Visto em `task-fluxo-consertos`, teste 1.
