# Objetos da Marinha: a base de comunicações (25/12/2026)

O dono: "Eu quero que você desenhe tambem alguns objetos que tenham haver com a Marinha, eu quero uma torre de comunicações pode ser estrutura, fios, paineis comunicadores. Com a opção de colocar a cor de branco e azul fora outras cores."

Desenho novo liberado por este pedido. Meio-Termo, sem contorno preto, visto de cima como os outros, com sombra própria. Referência real primeiro (torre de rádio naval, casa de rádio, mesa telegráfica, sinaleiro), guardando fonte e licença; a arte e o emblema são próprios.

## A cor

- Cada objeto deste lote tem a escolha **Cor** na ficha: **Branco e azul** (a de fábrica), Cinza naval, Azul-marinho e dourado, Verde militar, Vermelho e preto, Madeira e latão, e **Sua cor**, com duas cores à escolha do mestre (a do corpo e a da faixa).
- O metal, o vidro, os fios e as luzes não mudam de cor: só a pintura.
- Escolher a cor de um vale para o próximo que ele puser, e dá para mudar vários selecionados de uma vez.

## O lote

| # | Objeto | Tamanho | O que faz |
|---|---|---|---|
| 1 | Torre de comunicações | 3 x 3 | A peça principal: treliça em quatro pés, plataforma com guarda-corpo, antenas no alto e luz que pisca. Dá para passar por baixo ou barrar, à escolha |
| 2 | Torre de comunicações pequena | 2 x 2 | A mesma família, para barco e posto |
| 3 | Mastro de antena com estais | 1 x 1, e os cabos em volta | Os cabos presos no chão |
| 4 | Casa de rádio | 3 x 2 | Cabine com telhado, porta e janela; o telhado some quando alguém entra |
| 5 | Prato de sinal | 2 x 2 | Gira para o rumo que o mestre puser |
| 6 | Poste de fio | 1 x 1 | Com isoladores; o fio encaixa nele |
| 7 | Fio esticado | linha | Arrasta de um poste ao outro, com a barriga do peso |
| 8 | Fio no chão | linha | Cabo grosso que faz curva |
| 9 | Carretel de cabo | 1 x 1 | |
| 10 | Caixa de junção | 1 x 1 | Aberta e fechada |
| 11 | Painel comunicador de parede | 3 x 1 | Mostradores, chaves e luzes que piscam |
| 12 | Mesa de comunicações | 2 x 1 | Fones, manipulador e bloco de papel; o NPC senta |
| 13 | Painel de botões | 1 x 1 | |
| 14 | Mapa de parede com luzes | 2 x 1 | Rotas e pontos acesos |
| 15 | Lanterna de sinais | 1 x 1 | Com veneziana; tem luz própria, que pisca |
| 16 | Alto-falante no poste | 1 x 1 | Usa o som do objeto que já existe |
| 17 | Mastro com bandeira | 1 x 1 | A bandeira segue a cor escolhida |
| 18 | Boia de sinal | 1 x 1 | Na água, com luz |

Todos entram num grupo novo do catálogo, **Marinha**, junto da âncora, do timão, das bússolas e dos canhões que já existem (sem tirá-los de onde estão).

## Utilidade, sem inventar mecânica

O que o programa já sabe fazer vale aqui desde o começo: barrar a passagem, luz, som, alavanca (os painéis servem de acionador), puzzle (a central telefônica e o quadro de disjuntores combinam com a mesa e com a caixa), rótulo e imagem.

## Pronto quando

A folha numerada com os 18 nas cores de fábrica, uma folha da torre e do painel em todas as cores e uma cena montada (o posto da Marinha à noite, com as luzes) são lidas com olho de dono e abertas na tela dele. Mapa já feito não muda. Entra na versão depois de outro agente conferir.

## Como foi feito (frente 4)

### Como a cor funciona

- Uma solução para todos. A peça é uma imagem neutra com uma máscara: vermelho é o corpo, verde é a faixa. As duas tintas entram na hora de desenhar; metal, vidro, fio e luz não mudam.
- As duas moram em campos que o objeto já tinha (`mobiliaCor` e `mobiliaCorDaLinha`). Sem cor gravada vale Branco e azul. O formato do mapa e a rede não mudaram.
- Cores prontas: Branco e azul, Cinza naval, Azul-marinho e dourado, Verde militar, Vermelho e preto, Madeira e latão. "Sua cor" tem as duas tintas livres.
- Onde se escolhe: na ficha do objeto, na caixa de vários selecionados, e a última cor fica lembrada para o próximo objeto, neste computador.
- Outro objeto ganha a cor à escolha com a imagem neutra, a máscara e `pinta: true` no `.json` do estúdio.

### Decisões do Claude

- A Marinha é um grupo novo. As peças do mar que já existiam aparecem também nele, sem sair do grupo delas.
- A casa de rádio tem duas versões, com e sem telhado, trocadas na ficha ou por um acionador. O telhado que some sozinho quando alguém entra ficou de fora: exige que o desenho conheça as fichas nas duas telas.
- A caixa de junção tem as versões fechada e aberta.
- A torre joga a sombra mais longe, pela altura dela. A altura vale só para as peças novas.
- O prato de sinal e o mastro com bandeira da Marinha são peças novas do lote, com a cor à escolha. A antena parabólica e o mastro com bandeira que já existiam ficam como eram, no grupo deles, para o mapa antigo abrir igual.
- O pano da bandeira leva a cor do corpo; as duas listras e o emblema (uma torre com ondas, desenho próprio), a da faixa.

### Referências vistas

Só para olhar a forma e a proporção. Nenhuma imagem foi copiada, recortada nem usada como textura, e nenhuma está no repositório.

| Objeto | Referência | Autor e licença |
|---|---|---|
| Lanterna de sinais | Wikimedia Commons, "US Navy 020623-N-5329L-007 Signalman 2nd Class" | U.S. Navy, domínio público |
| Lanterna de sinais | Wikimedia Commons, "170619-N-PO203-050" | Office of Naval Research, CC BY 2.0 |
| Boia de sinal | Wikimedia Commons, "NS-01156 - Bell Buoy" e "NS-01152 - Bell Buoy" | Dennis G. Jarvis, CC BY-SA 2.0 |
| Mesa e painel comunicador | Wikimedia Commons, "Telefunken ship radio room 1919" | Rupert Stanley, domínio público |
| Mesa e painel comunicador | Wikimedia Commons, "Marconi spark transmitter on SS Minnetonka 1902" | H. C. Marillier, domínio público |
| Caixa de junção | Wikimedia Commons, "Eldre utvendig koblingsskap for strøminntak" | Fredrik Lindseth, CC BY-SA 4.0 |
| Caixa de junção | Wikimedia Commons, "002 2012 03 08 Stromerzeugung und Transport" | Friedrich Haag, CC BY-SA 4.0 |
| Carretel de cabo | Wikimedia Commons, "Construction site with large wooden cable drums" | Profpcde, CC0 |
| Mapa com luzes | Wikimedia Commons, "No 11 Fighter Group's Operations Room, Uxbridge (1943)" | Charles Cundall, domínio público |
| Casa de rádio | Wikimedia Commons, "Isfjord radio on Svalbard seen from west" | CC BY-SA 2.5 |
| Torre e mastro | Wikipedia, "Lattice tower" e "Radio masts and towers" (texto) | CC BY-SA |

Sem imagem consultada: poste de fio (só medidas da travessa em texto) e alto-falante no poste.
