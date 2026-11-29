# Fila de puzzles

Ordem saída de [REFERENCIAS.md](REFERENCIAS.md) (28/11/2026). Só a mecânica vem dos jogos; arte, nomes e textos são nossos.

## Feito

- **Painel em relevo** (28/11). Painel de metal com 3 a 6 placas faltando. As placas são itens do acervo (pasta "Peça de puzzle"); o mestre as espalha pelo mapa ou guarda num baú, e o jogador as leva na mochila até o painel. Cada vão só aceita a sua placa. A última placa destrava o desfecho de sempre (texto ou cena, item, moedas, documento) e pode abrir a porta ligada ao lugar. Seis cenas de fábrica (cavaleiro contra fera, dragão, navio na tempestade, leão coroado, serpente marinha, sol e lua) em bronze, ferro ou prata velha, ou uma imagem do mestre cortada nas mesmas placas.

- **Peças giratórias** (28/11). Um medalhão redondo na parede com 3 a 6 anéis, cada um um pedaço do mesmo desenho. O jogador gira os anéis (tocar gira um dente de 45 graus, arrastar gira para qualquer lado, a roda do mouse e as setas também) até o desenho fechar: uma das seis cenas do relevo, uma imagem do mestre ou, no modo Símbolos, o símbolo certo de cada anel sob a marca do aro. No modo difícil, cada anel leva os dois do lado no mesmo sentido. O começo é sorteado por giros de verdade, então sempre tem volta. Bronze, ferro, prata velha ou pedra. O último anel destrava o desfecho de sempre e pode abrir a porta ligada. Girar errado não castiga.

- **Interruptores com estado** (28/11). Um painel de latão ou ferro com 3 a 9 lampiões, cada um com a sua alavanca. Puxar uma alavanca vira o lampião dela e os ligados a ele. O mestre escolhe a ligação: os do lado, a linha e a coluna, ou a regra dele, clicando quem vira quem. O objetivo é todos acesos ou igual a um desenho, que pode ficar numa plaqueta do painel ou com o mestre, como pista. A alavanca desce e volta na mola; o lampião pisca, a chama pega e o clarão soma na chapa. O começo sai do alvo desfeito por puxadas de verdade, então sempre tem volta. O painel certo destrava o desfecho de sempre e pode abrir a porta ligada. Puxar não castiga. O fio leva só o estado dos lampiões (a regra e o começo ficam no mestre).

- **Cooperação em dois lugares** (28/11). Dois ou três pontos do mapa ligados ao mesmo puzzle. Em cada um há uma alavanca, uma placa de pressão ou o botão de um painel, de latão ou ferro, e um lampião. Acionar acende o lampião daquele ponto por uma janela que o mestre escolhe (2 a 30 s, padrão 5). Um anel em volta do mostrador esvazia com o tempo, e o puzzle cede quando todos os lampiões ficam acesos juntos. O ponto 1 é o lugar do desafio; os pontos 2 e 3 se marcam na ficha do desafio em Jogos (um ponto do mapa ou um objeto que já está lá) e viram selos próprios no mapa. O jogador entra pelo selo do ponto dele, e o host confere que a ficha alcança aquele selo, com a mesma régua do selo de sempre. O motor recusa outro ponto, e uma pessoa vale por um ponto só (acionar outro solta o de antes). Todos os que estão dentro veem os lampiões de todos os pontos e o nome de quem acionou, pela vista que o host já manda. No teste do editor, o mestre aciona todos. Acionar não castiga, e o desfecho é o de sempre, inclusive a porta ligada. Sem mexer no `net/protocol.ts`: o ponto viaja no id do selo (`<desafio>~p<n>`).

- **Mistura de líquidos** (28/11). Uma bancada com 2 a 5 jarras ou frascos de vidro numa prateleira, a torneira e a pia à esquerda e o receptáculo (funil, gargalo e visor) à direita, em latão ou ferro. Três modos: medir volumes (as jarras de 3 e 5 até 4 L), misturar cores (a tinta se mistura na proporção do que passou) e seguir a receita (itens do acervo que o grupo achou no mapa, num frasco de água). O jogador pega um recipiente (toque, arrasto ou Enter) e despeja noutro, na pia ou no receptáculo; Esc devolve. O alvo só se escolhe entre os que a busca do caminho mais curto alcança, então sempre tem solução, e o mestre vê o mínimo de passos e a solução passo a passo. Errar no receptáculo castiga e, pelo que o mestre escolher, derrama o que pôs ou faz a bancada recomeçar. Som de líquido sintetizado e uma inclinação curta ao verter, parada no movimento reduzido.

- **Sobrepor camadas** (28/11). Uma mesa de luz na parede: a figura se divide em 2 a 5 lâminas de vidro pintado, papel vegetal ou grade de ferro, e cada lâmina vira um item do acervo (pasta "Peça de puzzle", com o PNG dela) que o mestre espalha pelo mapa. O jogador leva as lâminas até a mesa (arrastar da mochila, com a mesa acesa na pausa, ou tocar na lâmina e depois na mesa), e a nova vai para o alto da pilha. Tocar num pedaço da figura escolhe a lâmina dele, e tocar de novo a gira; ao lado, a pilha lista as lâminas com Girar, Subir, Descer e Tirar (que devolve a quem pôs), e o teclado faz o mesmo (setas escolhem e giram, Alt com as setas muda a altura, Delete tira). O mestre escolhe a figura (farol, rosa dos ventos, chave, mariposa, um código de até 6 letras ou uma imagem dele), em quantas lâminas, e se a ordem e o giro importam. Quando a ordem importa, cada lâmina de baixo tem uma mancha que só a de cima certa cobre, então qualquer par trocado aparece. As lâminas pousam tortas (de 90 em 90 graus) e as marcas gravadas ficam em cantos sorteados, então nada entrega o giro. Tudo na mesa, de pé e na ordem sempre resolve; mexer não castiga. A figura fecha com um brilho e uma varredura de luz (só o brilho no movimento reduzido), e o desfecho é o de sempre, com a porta ligada. O fio leva a pilha e a forma do corte, nunca a semente nem os ids dos itens.

- **Peças deslizantes** (28/11). Um tabuleiro na parede, de madeira entalhada ou bronze, com a figura cortada numa grade de 3x3 a 5x5 e uma casa vazia. O jogador desliza a peça vizinha da vazia (tocar, arrastar com peteleco, ou Enter na peça com foco, com as setas andando pela grade) até a figura fechar. A figura é uma das quatro de fábrica das camadas (farol, rosa dos ventos, chave antiga, mariposa) ou uma imagem do mestre, cortada no quadrado do meio, e uma plaqueta ao lado mostra a figura pronta. No modo "peça-chave", a peça com a fechadura precisa chegar à saída que o mestre marca; o resto pode ficar fora do lugar. O começo sai de deslizadas de verdade a partir da figura pronta, então sempre tem volta. O mestre vê o mínimo de lances (exato na peça-chave; na figura, exato ou "pelo menos N" quando a busca passa do orçamento) e o contador, no editor e na ficha do desafio; o jogador vê só os lances. Vários jogadores deslizam juntos, e a última peça de cada outra pessoa fica acesa com o nome. A peça presa treme e não conta lance; deslizar não castiga. O tabuleiro certo destrava o desfecho de sempre e pode abrir a porta ligada. Som de madeira ou bronze sintetizado e um deslize curto, que o teclado e o movimento reduzido dispensam. O fio leva só as casas e os lances, nunca a semente nem o começo.

- **Sombra projetada** (28/11). Uma parede de pedra com uma moldura entalhada, um bilhete preso com a figura certa ("a sombra certa") e, embaixo, uma bancada de madeira com 1 a 4 recortes de madeira ou ferro batido, cada um no seu trilho, diante de um lampião de latão. Cada recorte é uma faixa em pé da figura e joga sombra na parede; quanto mais longe da parede, maior e mais borrada a sombra (a penumbra cresce com a distância). O jogador gira o recorte de 45 em 45 graus e o corre casa a casa no trilho (tocar escolhe e tocar de novo gira; arrastar corre durante o gesto; botões de 44 px ao lado; setas, Home, End, r e R no teclado). Se o mestre deixar, o lampião também corre no trilho dele, e mover a luz desloca cada sombra de um jeito diferente, conforme a fileira. A figura é uma das quatro de fábrica (corvo no galho, gato no muro, lobo uivando, chave antiga) ou uma imagem do mestre, cujo escuro vira sombra. O começo é sorteado com todos os recortes tortos e fora do lugar, e a solução é uma só e existe sempre: cada recorte em pé na casa dele e o lampião no lugar dele. A sombra fecha nítida na moldura, e o desfecho é o de sempre, com a porta ligada. Vários jogadores mexem juntos, e o último recorte de cada outra pessoa fica aceso com o nome. Som de madeira ou ferro sintetizado; o teclado e o movimento reduzido não animam (a chama para de tremular). O fio leva só o giro, a casa e o desvio de cada sombra, nunca a semente nem a casa certa.

- **Labirinto da bolinha** (28/11). Uma caixa de madeira entalhada ou de latão sobre a mesa, com um labirinto de paredes finas e uma bolinha de aço. O jogador inclina a caixa para um dos quatro lados (setas do teclado ou W, A, S e D; a cruz de botões de 44 px; arrastar ou dar um peteleco na caixa; ou tocar na caixa do lado para onde a bolinha deve ir) e a bolinha rola até encostar numa parede; caiu no copo de latão da saída, a caixa destrava a porta ligada ou o que o mestre escolher em Ao resolver. O mestre escolhe um dos cinco labirintos de fábrica (Primeiro declive 5x5 fácil, Claustro 6x6 e Relojoeiro 7x7 médios, Cripta das velas 8x8 difícil, Ninho da serpente 9x9 muito difícil) ou gera um (5x5 a 9x9, com semente e "Gerar outro"), o material, os buracos (liga e desliga; cair volta ao começo ou para onde estava), o tempo por tentativa (desligado, ou de 30 s a 5 min, contado da primeira inclinação) e se o jogador pode recomeçar. Toda caixa tem saída alcançável e nenhuma casa sem volta (busca em largura no leitor e no gerador); o editor traça a rota mais curta em Ver resolvido e a ficha mostra o mínimo de inclinações. A bolinha rola com física de passo fixo (1/240 s), pintada só por transform; o teclado e o movimento reduzido andam casa a casa, sem inclinar a caixa. Pelo fio vai só a inclinação (uma por rolagem; a próxima espera, e só a última), e a vista leva a casa, as contas e o relógio. A miniatura em Meus puzzles mostra a caixa sobre a mesa.

- **Espelhos e feixe de luz** (28/11). Uma grade lavrada na parede de pedra (5x5 a 9x9) com um lampião de latão, espelhos de bronze ou de prata velha, pedras e olhos de cristal. O lampião lança um feixe com brilho suave, e o jogador gira os espelhos de 45 em 45 graus (tocar gira; Enter, Espaço ou R também, Shift+R para trás, as setas, ou os botões de 44 px da caixa da peça) até o feixe acender todos os olhos. Prismas opcionais dividem o feixe (metade segue, metade reflete) e vidros de cor o tingem; com Cores ligado, cada olho só acende com a cor da gema dele. Com "As peças mudam de casa", o jogador também arrasta espelhos e prismas para casas livres: na pausa, a casa sob o dedo acende de bronze se cabe e de vermelho se não, e o feixe já mostra para onde iria; Esc desiste e as setas andam uma casa. Cinco tabuleiros de fábrica (Primeiro reflexo, Corredor das colunas, Dois olhos, Vitral com cores, Cripta do farol) ou montado pelo mestre na grade da ficha (Lampião, Espelho, Prisma, Pedra, Olho e Apagar; cada peça com giro, se o jogador mexe, se divide e a cor). O mestre monta o tabuleiro resolvido e o jogo embaralha o começo pela semente (nunca resolvido); a ficha confere por busca se há solução e quantos giros pede a mais curta, e Ver resolvido mostra. O fio leva o giro e a casa absolutos da peça (o último de uma rajada, depois de 140 ms), o host confere a casa livre, e o que cada outro jogador mexeu por último fica aceso com o nome. Som próprio (catraca do giro, pedra que raspa, sino de vidro quando um olho acende, acorde no fim); com movimento reduzido, nada gira animado e o feixe não respira. O desfecho é o de sempre e pode abrir a porta ligada. Prints: `docs/qualidade-de-vida/depois/puzzle-espelhos-01.png` a `03`.

- **Fios e conexões** (28/11). Um painel elétrico na parede de pedra, de latão escovado ou de ferro com ferrugem, cravado de rebites, com a placa de baquelite numa grade de 4x4 a 8x8 e um amperímetro ao lado, cujo ponteiro sobe conforme o circuito fecha. Dois modos, que o mestre escolhe. Girar peças: canos de cobre retos, em curva, em T e cruzes, que o jogador gira de 90 em 90 graus (tocar gira; Enter, Espaço ou R também, Shift+R para trás, ou os botões de 44 px da caixa; as setas andam de peça em peça) até a corrente da fonte chegar a todas as lâmpadas. Ligar pares: o jogador puxa com o dedo um fio com isolante de pano de cada terminal ao outro da mesma cor; voltar uma casa recolhe o fio, passar por cima dele corta ali, e a casa de outro fio acende de vermelho e não deixa passar; Esc desiste; pelo teclado, o terminal com o foco escolhe o par, as setas puxam e Delete apaga. A corrente corre pelos canos da fonte para fora e só passa quando a peça assenta no soquete; ao acender uma lâmpada ou ligar um par, um estalo de faísca. Com Cores, cada fonte tem a sua cor, cada lâmpada só acende com a dela e duas cores na mesma rede dão curto (o ponteiro bate no vermelho e treme, e a fonte solta faíscas). A placa: seis de fábrica (Caixa de força, Painel do elevador e Casa de máquinas no modo girar; Quadro de tomadas, Central da pensão e Mesa da telefonista no de pares), uma gerada (tamanho, fontes e lâmpadas, ou o número de pares, e Gerar outra) ou montada na grade da ficha (no girar, a placa resolvida, com cada peça girando ou cravada; no de pares, os terminais). Toda placa tem solução: a de fábrica e a gerada nascem da solução, a montada é conferida na ficha (que diz o que falta), e Ver resolvido mostra uma. Liga e desliga: Cores, Toda casa com fio (no de pares, terminar pede fio em todas as casas), Metal e Embaralhar de novo. Sons sintetizados (o estalo da baquelite ao girar, o pano raspando no ilhós, o relé que fecha, o chiado do curto e o acorde ao ligar tudo), com o mudo e o volume da mesa. O fio de rede leva só o giro absoluto de cada peça (uma rajada de toques vira um pedido) ou o fio inteiro do par ao soltar; o host confere e recusa o fio que cruza. O desfecho é o de sempre e pode abrir a porta ligada. Movimento reduzido: nada gira animado, a corrente fica acesa parada e as faíscas não piscam. Prints: `docs/qualidade-de-vida/depois/puzzle-fios-01.png` a `03`.

## Pendente nos fios

- **Montar direto no quadro grande.** A grade de montar fica na ficha; o quadro grande só mostra.
- **A cruz é junção, não ponte.** No modo girar, a cruz liga os quatro lados numa rede só; uma ponte que deixa dois canos se cruzarem sem se tocar não entrou.
- **Curto só com Cores.** Sem cores, duas fontes na mesma rede só somam.
- **A busca dos pares tem teto** (120 mil passos). Numa placa montada grande, com muitos terminais, a ficha pode dizer que não deu para conferir; aí vale testar como jogador.
- **O fio não cresce animado.** No modo pares o fio aparece na hora, casa a casa, sob o dedo. Escolha do Claude: é manipulação direta, e animar atrasaria o gesto.
- **Faísca só no estalo e no curto.** A ponta solta com corrente só brilha. Escolha do Claude: faísca constante em toda ponta solta viraria ruído na placa embaralhada.
- **Prova só na vitrine.** Os gestos foram provados no Edge do PC, no jogo local da vitrine. Numa sessão LAN com dois clientes, só pelo teste (a vista vai e volta pelo fio).

## Pendente nos espelhos

- **Montar direto no quadro grande.** A grade de montar fica na ficha (casas de uns 36 px no 9x9, como a grade das deslizantes); o quadro grande só mostra.
- **Misturar cores.** A luz tem 5 cores fixas e um vidro troca a cor, não soma. Vermelho com azul virar roxo, ou o prisma abrir a luz branca em várias cores, não entrou.
- **A busca da solução tem teto** (30 mil passos). Numa grade 9x9 muito aberta a ficha pode dizer que não deu para conferir; com "As peças mudam de casa", o mínimo conta só os giros, não as mudanças de casa.
- **O feixe aparece na hora**, sem correr pela grade. Escolha do Claude: girar é o gesto mais repetido, e o feixe correndo atrasaria a resposta.
- **Prova só na vitrine.** Os gestos foram provados no Edge do PC, no jogo local da vitrine. Numa sessão LAN com dois clientes, só pelo teste (a vista vai e volta pelo fio) e pela rajada contada no host.

## Pendente no labirinto da bolinha

- **O mestre desenhar o labirinto à mão.** Hoje é de fábrica ou gerado. O motor já lê um desenho em texto (`lerDesenho`); falta a ficha de pintar paredes, buracos, começo e saída.
- **Castigo por queda.** Cair só faz a bolinha voltar. Se quiser, entra como opção à parte ("castigo a cada queda", liga e desliga) usando o castigo que já existe.
- **O fim do tempo no host é preguiçoso.** A tela do jogador volta a bolinha ao começo na hora; o host só aplica na próxima inclinação, então a ficha do mestre mostra a bolinha onde parou até alguém inclinar de novo.
- **Duas bolinhas, portinholas dentro da caixa, inclinar na diagonal ou pelo giroscópio do celular:** não entraram (o pedido era uma bolinha e quatro lados; o foco é o PC, regra de 24/10).

## Pendente na sombra projetada

- **Faixa vazia na imagem do mestre.** Cada recorte leva uma faixa em pé da imagem; uma faixa sem escuro vira um recorte sem sombra. Decisão do Claude em 28/11: não bloquear, só avisar no editor (usar um desenho escuro que preencha o quadro).
- **Girar arrastando em círculo.** Hoje o giro é pelo segundo toque, pelos botões e pelo teclado; o arrasto só corre no trilho.
- **A distância da parede é fixa por fileira** (a sombra cresce 1,3x, 1,6x, 1,9x e 2,2x). O mestre não escolhe a profundidade.
- **A miniatura em Meus puzzles: resolvido em parte em 28/11.** Ela mostra a parede com a moldura e a bancada com os trilhos; os recortes e o bilhete ainda não (são desenhados pela camada da tela).

## Pendente nas peças deslizantes

- **As cenas do relevo como figura.** A fila falava em reaproveitar as cenas do relevo. Decisão do Claude em 28/11: ficaram de fora porque o filtro delas é pesado e arriscava tarefa longa ao cortar as peças; entram gerando o bitmap da cena fora do quadro, em ociosidade, como o conserto do raster das camadas.
- **Deslizar a fileira inteira de uma vez** (tocar numa peça a 2 ou 3 casas da vazia, na mesma linha ou coluna, e empurrar todas). Hoje só a vizinha anda.
- **5x5 em tela estreita:** a peça fica abaixo de 44 px. O foco hoje é o PC (decisão do dono, 24/10).
- **A miniatura em Meus puzzles** ainda mostra o visual de base, não o tabuleiro.

## Pendente nas camadas

- **Lâminas falsas** (uma a mais que não pertence à figura, para escolher). O pedido falava em "escolher e empilhar"; decisão do Claude em 28/11: ficou de fora para não haver lâmina que nunca serve no acervo; cabe como "lâminas a mais" no mesmo motor (a mesa recusaria a sobra).
- **Deslocar a lâmina** (transladar, além de girar). Hoje todas assentam no mesmo esquadro da mesa; só o giro e a ordem contam.
- **Reordenar arrastando na lista.** Hoje a ordem muda pelos botões Subir e Descer e por Alt com as setas.
- **O código e a imagem vão ao jogador.** A tela desenha a figura, então quem abrir as ferramentas do navegador consegue vê-la. Decisão do Claude em 28/11: é o mesmo caso da imagem do relevo; esconder pediria desenhar no host.
- **Itens novos a cada mudança.** Mudar a figura, o material, o corte ou as regras faz lâminas novas no acervo (as antigas ficam). Mesmo jeito do relevo.

## Pendente na mistura

- **Arrastar o item da mochila até o frasco.** Na receita, o item vai por toque (o item e depois o frasco) ou pelo teclado; o arrasto da mochila ainda só conhece encaixes e a bandeja.
- **A miniatura em Meus puzzles** ainda mostra o visual de base, não a bancada.
- **Despejar só um tanto** (meio a meio): hoje despejar vai até a origem esvaziar ou o destino encher, como no enigma clássico.

## Pendente na cooperação

- **A placa de pressão como presença contínua** (segura a porta enquanto a ficha está em cima). Hoje a placa é um gesto, como a alavanca: pisar acende o lampião pela janela. Decisão do Claude em 28/11: a presença contínua pede o host olhando a posição dos tokens a cada movimento, um caminho novo fora da tela do puzzle.
- **Arrastar os selos dos pontos 2 e 3 no mapa.** Hoje eles se marcam pela ficha ("Marcar no mapa" ou "Escolher objeto"). O selo do ponto 1 continua arrastável.
- **"Um lê o código num lugar, o outro digita noutro"** já dá para montar sem nada novo: um Documento no chão num lugar e uma Combinação no outro.

## Pendente nos interruptores

- **O fusível que falta como encaixe.** A ideia da fila juntava um encaixe ao painel. Decisão do Claude em 28/11: ficou de fora, porque o painel não usa a mochila. Hoje dá para encadear: um painel em relevo abre a porta e o painel de lampiões fica atrás dela.
- **Botões de apertar e disjuntores** no lugar das alavancas. O pedido dava os dois como exemplo; foram feitos alavanca e lampião. Cabem no mesmo motor, porque só a arte muda.
- **Castigo depois de N puxadas** e **o mestre montar o embaralho à mão.** Ficaram de fora pelo mesmo motivo das peças giratórias.

## Pendente nas peças giratórias

- **Alvo de toque com 5 e 6 anéis: resolvido em 28/11** sem mexer no desenho. Quando a faixa do anel medida na tela fica abaixo de 44 px, aparece ao lado do medalhão uma régua com dois botões de 44 px por anel. Apontar uma linha acende o anel dela.

- **Castigo depois de N giros.** Estava na ideia da fila; não entrou. Decisão do Claude em 28/11: o pedido do dono não pedia castigo e girar é tentativa e erro por natureza; se quiser, entra como "castigo a cada N giros" usando o castigo que já existe.
- **Grade de peças quadradas (2x2 a 4x4).** A fila falava de grade ou anéis; o pedido de 28/11 falava de anéis, discos e estátuas, e foram feitos os anéis. A grade cabe no mesmo motor (cada peça com 4 posições).
- **O mestre escolher o embaralho à mão.** Hoje o começo é sorteado (botão "Embaralhar de novo"); o quadro do editor mostra o começo e o resolvido.

## Pendente no painel em relevo

- **"Revela um pino" ao completar.** Hoje o painel abre a porta ligada, dá itens, moedas e documentos. Revelar um pino escondido precisa de um campo novo no Desafio (como o `portaLigada`) e de o host tirar o `hidden` do pino quando o puzzle resolve. Decisão do Claude em 28/11: ficou para depois, porque mexe no motor do host e no mapa, fora da tela do puzzle.
- **Placas de mesma cena e metal são as mesmas em todos os painéis.** Dois painéis do Dragão de bronze no mesmo mapa aceitam as placas um do outro. Decisão do Claude em 28/11: é o jeito mais simples para o mestre (uma pasta de placas por cena); se incomodar, o id da placa ganha o id do puzzle.

## Próximos (na ordem)

1. ~~Mistura de líquidos~~ ficou pronta em 28/11 (ver Feito).
2. ~~Sobrepor camadas~~ ficou pronta em 28/11 (ver Feito).
3. ~~Peças deslizantes~~ ficou pronta em 28/11 (ver Feito).
4. ~~Sombra projetada~~ ficou pronta em 28/11 (ver Feito).
5. ~~Labirinto da bolinha~~ ficou pronto em 28/11 (ver Feito).
6. ~~Espelhos e feixe de luz~~ ficou pronto em 28/11 (ver Feito).
7. ~~Fios e conexões~~ ficou pronto em 28/11 (ver Feito).
8. **Caixa de música (cilindro).** É o próximo: uma grade de pinos num cilindro que o jogador liga e desliga até a melodia bater com a partitura (RE3, Village); o som é sintetizado como o dos outros puzzles.
9. **Piano com som.** Depois da caixa de música (escolha do Claude em 28/11): a sequência musical, que hoje é uma sequência de botões sem som, vira um teclado de piano com as notas sintetizadas pela mesma voz da caixa de música (RE1/REmake, RE0, Village). É pequeno e aproveita o sintetizador que a caixa de música deixa pronto.

Ficam para depois: empurrar estátuas (colisão no mapa), xadrez com regras, revelar com luz (mexe na névoa). Reflexo e tempo real ficam fora (mesa de RPG é por turno).
