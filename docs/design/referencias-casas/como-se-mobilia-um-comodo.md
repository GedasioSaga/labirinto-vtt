# Como se mobilia um cômodo

Para cada tipo de cômodo que o gerador tem: o que encosta na parede, o que fica no meio, as folgas e o que faz o cômodo parecer o que é. Moderno e medieval, pobre e rico. Até 12 regras por cômodo, cada uma com fonte (`[F..]`, no `README.md`) ou **PALPITE**. Folga em casas: 1 casa cobre a folga real de 0,75 a 1,1 m (ver `medidas-e-folgas.md` §0).

**Regra geral para todos os cômodos** (vale antes das de cada um):
- G1. Na frente de cada porta, 1 casa livre; a porta não bate em móvel nem em outra porta (NKBA cozinha, diretriz 2 [F2]; o gerador já tem `FAIXA_DA_PORTA`).
- G2. Entre duas portas do cômodo, um caminho de 1 casa (passagem de 0,914 m, NKBA diretriz 7 [F2]).
- G3. Móvel alto (armário, estante, guarda-roupa) só em parede de verdade (**PALPITE**; o gerador já tem `PAREDE_DE_VERDADE`).
- G4. Densidade: o cômodo de morar fica entre ~25% e ~45% do chão com móvel (**PALPITE** do gerador, `mobiliaDoComodo.ts:36-46`; nenhuma fonte aberta deu um número de ocupação).

## Sala de estar (moderno) e salão (medieval)
1. O cômodo comporta um giro livre de 1,5 m de diâmetro (ou elipse de 1,7 x 1,4 m) no meio dos móveis: **1 a 2 casas livres no centro** (Lifetime Homes, critério 7 [F6]).
2. **Moderno:** os assentos (sofá, poltronas) olham para um foco comum (TV ou lareira) e um para o outro; o tapete fica no meio deles (**PALPITE**, prática; o gerador já faz `defronte` e `sob`).
3. **Moderno:** o sofá pode ficar de costas no meio da sala para dividir a sala do jantar (**PALPITE**).
4. **Medieval:** no salão, o fogo fica no chão, no meio ou para a ponta de baixo, perto da passagem cruzada, para usar a corrente de ar entre as duas portas (Wikipedia, Hall house [F15]; Bayleaf, posição conjectural [F17]).
5. **Medieval:** a **mesa alta** fica na ponta de cima do salão, junto da porta que leva ao parlour e ao solar (Bayleaf [F17]). No rico, é o lugar do dono.
6. **Medieval:** o salão tem mesa com toalha, um **armário de mostrar o estanho** (cupboard) encostado, um banco (form) e banquinhos (Bayleaf, inventário de exemplo [F17]). Bancos de encosto alto encostam na parede (o banco do Met tem 1,83 m e encosto de 1,38 m [F12]).
7. **Medieval pobre:** a sala É a casa: o fogo, um banco, uma arca, os potes; dormir e guardar nos cantos (Dyer 2000 e Woolgar 2016, pela Wikipedia [F18]; Osgodby [F13]).
8. O meio do salão medieval fica livre em volta do fogo (**PALPITE**: o fogo aberto pede folga; sem número publicado lido).

## Cozinha
1. **Triângulo:** fogão, pia e geladeira (no medieval: fogo, bacia ou tina, e a despensa) a 1 a 2 casas um do outro, soma até 5 casas de caminho (NKBA diretriz 3 [F2]; o medieval é **PALPITE** por analogia).
2. A pia ao lado ou em frente do fogo (NKBA diretriz 10 [F2]; o gerador já faz `oposta`).
3. Bancada dos dois lados da pia (0,61 e 0,46 m) e dos dois lados do fogão (0,30 e 0,38 m): **o fogão nunca na ponta da linha nem colado na parede de lado** (NKBA diretrizes 11 e 17 [F2]).
4. Nada alto entre dois centros de trabalho (geladeira ou torre no fim da linha, não no meio) (NKBA diretriz 4 [F2]).
5. Nenhuma passagem principal corta o triângulo: a porta de passagem não fica entre o fogão e a pia (NKBA diretriz 5 [F2]).
6. Corredor de trabalho de 1 casa entre as frentes (1,07 a 1,22 m, NKBA diretriz 6 [F2]; 1,2 m, Lifetime Homes [F6]).
7. Formas: em linha, corredor (duas linhas frente a frente), L, U, ilha. A bancada é **contínua**: peça de trabalho encosta na outra (NKBA diretriz 12, área de preparo contínua [F2]; o gerador já faz `emLinha`).
8. Cozinha com mesa: 1 casa entre a beira da mesa e a parede atrás da cadeira; 1 a 2 casas se for passagem (NKBA diretriz 8 [F2]).
9. **Medieval:** grelha de ferro sobre o fogo a partir da 2ª metade do séc. XIV; potes de latão e barro, arcas, tinas; na casa maior, bacias, jarros, panelas grandes (Woolgar 2016, pela Wikipedia [F18]).
10. **Medieval rico:** forno, bancada de trabalho e o fogo grande na parede (**PALPITE**: nenhuma planta de cozinha medieval aberta lida).

## Quarto
1. **A cabeceira na parede:** o quarto principal tem 1 casa livre dos dois lados da cama e no pé (0,75 m, Lifetime Homes [F6]); os outros, 1 casa de um lado (e no pé, se for preciso passar). Folga em 3 lados só existe com a cabeceira encostada (a regra decorre da fonte).
2. O criado-mudo vai na casa da folga, ao lado da cabeceira (Lifetime Homes [F6]).
3. Guarda-roupa de abrir: 1 casa livre na frente (0,9 a 1,0 m, blogs de loja [F30], **segunda mão**). Ele pode dividir a folga do pé da cama (**PALPITE**).
4. Cama de casal nunca no meio da sala solta: uma por quarto, centrada numa parede (**PALPITE**; o gerador já faz `camaSozinha`).
5. Quarto de criança: duas camas de solteiro, cada uma com a cabeceira numa parede e 1 casa de um lado (Lifetime Homes [F6], aplicado a cada cama).
6. O tapete fica no pé ou embaixo da metade da cama (**PALPITE**; o gerador já faz `sob`).
7. **Medieval:** a roupa e o pano ficam em **arcas** (Woolgar 2016, "storage chests" [F18]); a arca do Met tem 1,78 a 1,88 m [F12]: no pé da cama ou contra a parede.
8. **Medieval rico:** o quarto é o solar, em cima (Wealden, Bayleaf [F14][F17]); a cama de dossel, a arca grande, um banco ou cadeira (**PALPITE**: nenhuma peça de cama medieval medida achada).
9. **Medieval pobre:** catre ou colchão no canto do cômodo único, sem quarto separado (Dyer 2000 [F18]; Osgodby [F13]).
10. Tamanho no catálogo: solteiro 2x2 a 2x3, casal 4x3 a 4x4, casal rico com dossel 5x4 a 6x5 (conta minha em `cotejo-com-o-gerador.md` §2).

## Banheiro
1. O vaso tem 1 casa de largura (0,38 m do eixo a cada lado, IRC [F4]; 0,46 m, NKBA por segunda mão [F3]) e 1 casa livre na frente (0,53 m, IRC [F4]).
2. Cada aparelho tem a sua casa livre na frente (0,76 x 1,22 m; podem se sobrepor) (NKBA 4ª ed. 1.5 [F3]).
3. Os aparelhos em linha numa parede e a faixa livre na frente: banheiro em linha = 2 casas de fundo (**PALPITE** de forma; os números das folgas acima têm fonte).
4. A banheira encosta no canto, de comprido na parede (**PALPITE**; o gerador já faz `noCanto`).
5. Duas pias: 0,76 m (0,91 m recomendado) de eixo a eixo (guia JLC, por segunda mão [F3]).
6. A porta não bate em aparelho nem tapa a área livre dele (NKBA 1.5: "não obstruída por porta" [F3]).
7. **Medieval:** banho de tina (tina de madeira portátil) e latrina de parede: **PALPITE** (nenhuma fonte aberta lida).

## Sala de jantar
1. A mesa no meio, com 1 casa livre entre a beira da mesa e a parede atrás das cadeiras (0,81 m sem passagem; 0,91 a 1,12 m com passagem) (NKBA diretriz 8 [F2]).
2. Cada lugar tem 0,61 m de beira de mesa (NKBA diretriz 9 [F2]): no catálogo, 2 cadeiras por casa de beira.
3. Aparador ou armário encostado numa parede, fora do caminho das cadeiras (**PALPITE**; o gerador já faz `mesaNoMeio`).
4. **Medieval:** mesa de cavalete (2,37 x 0,93 m, Met [F12]) com bancos dos lados, desmontável: o jantar medieval é o salão, não um cômodo à parte (Bayleaf: a mesa fica no salão [F17]). Sala de jantar separada no medieval é **PALPITE** (só no rico tardio).
5. **Medieval rico:** a mesa alta na ponta de cima (Bayleaf [F17]); as outras mesas ao longo das paredes compridas (**PALPITE**).

## Despensa, adega, depósito
1. **Medieval:** duas despensas: a de bebida (buttery: vasilhas e utensílios) e a de comida (pantry: comida, sobretudo farinha), cada uma com porta para o salão ou a passagem (Bayleaf [F17]; Wealden [F14]).
2. Ficam na ponta de baixo, logo depois da passagem cruzada, sem aquecimento (Wikipedia, Hall house [F15]).
3. Prateleiras nas paredes, barris no chão encostados, o meio livre para passar (**PALPITE**).
4. **Moderno:** o depósito embutido conta na área da casa (1,5 a 2,5 m² na NDSS [F1]): é pequeno, um cubículo de 1x2 a 2x2 casas (**a conversão é PALPITE**).
5. A adega é a despensa de bebida grande, com barris em fila (**PALPITE**).

## Oficina e ferraria
1. **Medieval:** oficina, padaria, cervejaria, celeiro e paiol ficavam **em prédios à parte** na casa maior (Wikipedia, Peasant homes [F18]). Dentro da casa, a oficina é **PALPITE**.
2. A forja longe da porta da casa e perto de uma porta para fora; a bigorna na frente da forja; a bancada na parede (**PALPITE**).
3. **Moderno:** oficina mecânica ou garagem: o carro no meio, a bancada e as prateleiras nas paredes (**PALPITE**).

## Loja
1. A loja fica na frente, aberta para a rua (**PALPITE com indício**: ver `como-se-divide-uma-casa.md` §2.4).
2. O balcão separa o cliente do lojista e da mercadoria; o lojista senta atrás dele (**PALPITE**; o gerador já faz).
3. Estantes e expositores nas paredes; o meio livre para o cliente (**PALPITE**).
4. O depósito da loja fica atrás dela, com porta para ela (**PALPITE**; é o que o plano diz).

## Taverna e estalagem
1. Duas partes: o salão de beber e a dormida (Wikipedia, Tavern [F23]).
2. O balcão de servir com os barris atrás; mesas com bancos no salão; o fogo numa parede ou no meio (**PALPITE**).
3. Estalagem: a taverna com quartos para hóspedes (Wikipedia, Tavern [F23]); os quartos ficam em cima ou nos fundos (**PALPITE**).

## Escritório, biblioteca, capela
1. A mesa de trabalho perto da luz (janela), com a cadeira de costas para a parede ou para o meio; estantes nas paredes (**PALPITE**).
2. Capela: o altar na parede oposta à porta, no eixo, e a nave livre (**PALPITE**; o gerador já faz).

## Anexos: estábulo, paiol, quintal
1. **Estábulo e casa longa:** o gado na ponta de baixo, com dreno e um furo de limpeza na parede do fim (Wikipedia, Longhouse [F16]).
2. A cocheira (baia) de costas para a parede do fundo, o cocho na frente, a porta larga para fora (**PALPITE**).
3. **Paiol e celeiro:** prédio à parte na casa maior (Wikipedia, Peasant homes [F18]); feno e sacos nos cantos (**PALPITE**).
4. **Quintal:** o lote camponês tinha a casa (toft) e a roça atrás (croft), com ~18 m de frente em Wharram Percy (Smith citando Hurst [F13]). Poço, horta, forno e varal: **PALPITE** de arrumação.

## Hall e corredor
1. Sem móvel; só passagem, 1 casa de largura (NKBA [F2]).
2. **Medieval:** não há corredor; a passagem cruzada com biombos curtos separa o salão da porta da rua (Bayleaf [F17]). O "hall" medieval é o salão (o cômodo maior), não a entrada.

## O que as plantas de RPG ensinam (só licença conferida, mapas não estudados)
- As licenças estão no `README.md` (Dyson Logos, Watabou, 2-Minute Tabletop, Role-arts). **Não abri nem estudei os mapas** nesta passada: nenhuma regra desta página vem deles. O próximo passo é olhar 5 a 10 plantas do Dyson Logos (licença comercial com crédito) e da saída do Watabou Dwellings (uso livre) para ver como leem cômodo, porta e móvel na grade de 5 pés.
