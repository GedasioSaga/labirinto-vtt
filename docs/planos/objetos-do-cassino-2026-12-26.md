# Objetos do Cassino: lote 1 (26/12/2026)

O dono: "eu quero que você faça minigames de cassino [...] e você tambem faz objetos que teria em casinos, todos."

Fatia K0 do plano `cassino-2026-12-26.md`. Este registro é dos objetos; os jogos vêm depois. Mesmo caminho da Marinha: imagem pronta feita no estúdio, neutra, com a máscara das duas tintas.

## O lote

| # | Objeto | Tamanho em casas | O que faz |
|---|---|---|---|
| 1 | Caça-níquel antigo, de alavanca | 1 x 1 | Parado e jogando; jogando, a alavanca desce, os rolos correm e as luzes andam |
| 2 | Caça-níquel moderno | 1 x 1 | Parado e jogando |
| 3 | Caça-níquel pirata | 1 x 1 | Parado e jogando |
| 4 | Ilha de caça-níqueis | 3 x 2 | Seis máquinas, três de cada lado, com bancos |
| 5 | Máquina de pachinko | 1 x 1 | Parada e jogando |
| 6 | Fileira de pachinko | 4 x 1 | Seis máquinas com bancos |
| 7 | Painel de keno | 3 x 1 | Esperando e sorteando, 80 números |
| 8 | Globo de bingo | 1 x 1 | Parado e girando |
| 9 | Mesa do cantador do bingo | 2 x 1 | Cadeira, microfone, tabuleiro de bolas |
| 10 | Painel de números do bingo | 3 x 1 | Esperando e sorteando, 75 números |
| 11 | Mesa de pôquer | 2,5 x 1,5 | Oval, 9 lugares |
| 12 | Mesa de vinte e um (blackjack) | 2 x 1,5 | Meia-lua, 7 lugares |
| 13 | Mesa de roleta | 3 x 1,5 | Parada e girando, com a bolinha |
| 14 | Mesa de dados | 3 x 1,5 | |
| 15 | Mesa de bacará | 3 x 1,5 | 9 lugares |
| 16 | Roda da fortuna | 1,5 x 1,5 | Parada e girando |
| 17 | Balcão de fichas com grade | 3 x 1 | Três guichês |
| 18 | Torre de fichas | 0,75 x 0,75 | |
| 19 | Cadeira do crupiê | 1 x 1 | Senta um |
| 20 | Banqueta alta | 0,75 x 0,75 | Senta um |
| 21 | Cordão de veludo | do tamanho do traço | Traçado ponto a ponto, um poste em cada clique |
| 22 | Letreiro de néon | 3 x 1 | Aceso e apagado, com o texto do mestre |
| 23 | Tapete de cassino | 4 x 3 | Esticar repete o desenho, sem deformar |

Uma casa vale 1,5 m.

## Como funciona

- **Cor.** Duas famílias novas de cores prontas: a do salão (máquinas, cadeiras, balcão, tapete) e a do feltro (as mesas). "Sua cor" continua em todas. A última escolha fica lembrada por família.
- **Luzes.** As máquinas nascem paradas. Jogando, uma onda de luz corre pela beira, com liga e desliga e força na ficha. Cada lâmpada sobe e desce uma vez a cada 1,6 segundo. Com "menos movimento" elas ficam acesas e paradas.
- **Mestre e jogadora** veem a mesma máquina e a mesma onda. O campo novo do objeto é `luminoso` (texto, força, desligado); ausente, vale o de fábrica, e o mapa antigo abre igual.

## Decisões do Claude

- As mesas foram arredondadas para cima na meia casa, cerca de 30% maiores que as reais, para as cartas e as fichas lerem no mapa.
- As máquinas nascem paradas e o letreiro nasce aceso.
- A mesa do cantador não é mesa de jogo: é o posto de quem canta.
- O cordão não barra a passagem e só se traça ponto a ponto.
- A força vale para as lâmpadas. A bolinha da roleta só liga ou desliga.
- O letreiro e os painéis de número ficam na parede e não fazem sombra no chão. O cordão também não faz.
- A luz que as máquinas jogam no chão é fraca de nascença, para vinte delas juntas não pintarem o salão. Ela muda no controle de brilho que o objeto já tem.
- Uma peça com texto no mapa (letreiro, painéis) usa a fonte do próprio programa ou do estúdio; nenhuma marca real aparece.

## Referências consultadas

Só medida e descrição da forma, lidas em texto. Nenhuma imagem foi copiada, recortada nem usada como textura.

| Objeto | Medida | Fonte |
|---|---|---|
| Caça-níquel moderno | 76 cm de fundo, 188 cm de alto; 26 a 27,75 polegadas de largura | dimensions.com, "Casino Slot Machines"; patente US 7985139 |
| Caça-níquel antigo | cerca de 40 x 38 x 61 cm | catálogo de leilão, Morphy Auctions |
| Pachinko | cerca de 69 x 86 x 28 cm com a moldura | anúncio de loja de colecionáveis (fonte fraca) |
| Mesa de pôquer | 92 a 104 x 44 polegadas | guia de tamanho de loja (fonte fraca) |
| Vinte e um e roleta | 210 x 110 cm e 265 x 145 cm | fabricante Royal Casino Company |
| Mesa de dados | 12 a 14 pés | regulamento de jogos de New Jersey |
| Bacará | 2.800 a 3.200 x 1.600 a 1.800 mm | fabricante de mesas em Macau |
| Roda da fortuna | cinco pés no mínimo, 54 casas | N.J.A.C. 13:69E-1.13 |
| Globo de bingo de mesa | 18 x 16 x 21 polegadas | ficha de loja |
| Pedestal do cordão | 90 cm de alto, base de 32 cm, corda de 1,5 m | ficha de loja |

## Medidas

Num mapa de 44 x 26 casas, com 60 objetos do Cassino, 25 deles com a luz andando, e a câmera andando por 8 segundos:

| Cena | p95 do quadro | Pior quadro | Tarefas acima de 50 ms |
|---|---|---|---|
| Mapa vazio, de dia | 33,4 ms (com outras tarefas na máquina) | 66,8 ms | 10 |
| 60 objetos, de dia | 16,9 ms | 66,7 ms | 1 (57 ms) |
| 60 objetos, de noite | 16,9 ms | 66,6 ms | 2 (50 e 54 ms) |

As tarefas longas aparecem também no mapa vazio. A pintura de cada peça é feita em pedaços, em quadros diferentes. Nos 37 casos medidos, o maior pedaço é o do tapete, 19,5 ms, e o das outras peças fica em até 3,3 ms. Somando os pedaços, o tapete esticado em 14 x 8 casas leva 149 ms até aparecer pronto, e a segunda peça mais demorada é o tapete no tamanho de fábrica, com cerca de 37 ms.

Salvar e abrir de novo devolve os 60 objetos iguais. A versão de fábrica escrita por extenso é a única coisa que o programa tira do arquivo, porque ausente quer dizer a mesma coisa.

Provas: `docs/design/goal-22-12/provas/cassino-lote-1.jpg` e `cassino-salao.jpg`. A jornada por cliques, com a jogadora e o reabrir: `client/e2e/cassino-jornada.spec.ts`.

## Falta

O lote 2, depois da resposta do dono à folha numerada: máquina de trocar dinheiro, carrinho e bandeja de fichas, cofre do cassino, contador de notas, sapato de cartas, embaralhador, cadeira de jogador, placar do prêmio que cresce, lustre grande, palco, bar em curva, carro-prêmio, estátua dourada, fonte, porta giratória, câmera, mesa de monitores, guarita e a porta da sala dos fundos.
