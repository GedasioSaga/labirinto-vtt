# Como se divide uma casa

Como casas reais (modernas e medievais) se dividem em cômodos: tamanhos, proporções, vizinhanças, circulação e hierarquia. As fontes `[F..]` estão no `README.md`. A conversão para casas segue `medidas-e-folgas.md` §0: **literal** (m² ÷ 2,25) e **no catálogo** (com o móvel do jogo, ~2,5 vezes a área literal; o fator é PALPITE derivado da minha conta).

## 1. Moderno

### 1.1 Quanto de casa cada família pede
O padrão inglês de área (NDSS, [F1]) dá a área interna mínima pelo número de quartos e de camas:

| Programa | Área mínima, 1 piso | Depósito embutido | Em casas, literal | Em casas, no catálogo (PALPITE do fator 2,5) |
|---|---|---|---|---|
| 1 quarto, 2 pessoas | 50 m² | 1,5 m² | 22 | ~55 |
| 2 quartos, 3 pessoas | 61 m² | 2,0 m² | 27 | ~68 |
| 2 quartos, 4 pessoas | 70 m² | 2,0 m² | 31 | ~78 |
| 3 quartos, 5 pessoas | 86 m² | 2,5 m² | 38 | ~96 |

Leitura: a casa cresce **cama por cama** (de 9 a 16 m² por pessoa a mais), não pela sobra do lote. Um lote de 10x8 casas (80) no catálogo é a casa de 2 quartos para 4 pessoas; o de 18x12 (216) e o de 31x15 (465) passam muito do maior programa da tabela (só as 4 linhas acima foram conferidas; a tabela do NDSS tem mais linhas, não lidas).

Quartos (NDSS [F1]): o de solteiro tem >= 7,5 m² e >= 2,15 m de largura; o de casal >= 11,5 m² e >= 2,75 m (o primeiro) ou 2,55 m (os outros). A NDSS não dá área mínima de sala, cozinha nem banheiro.

### 1.2 Que cômodos uma planta real tem
- **CubiCasa5K** (5.000 plantas, quase todas da Finlândia, [F7]): as 12 classes de cômodo do treino são Fundo, Exterior, Parede, Cozinha, Sala de estar, Quarto, Banho, Corredor (hallway), Guarda-corpo, Depósito, Garagem e Indefinido; as 11 de ícone são Vazio, Janela, Porta, Armário (closet), Eletrodoméstico, Vaso, Pia, Banco de sauna, Lareira, Banheira e Chaminé. O artigo não traz área média por cômodo.
- **ResPlan** (17.000 plantas do sul da Ásia, [F8]): quartos por planta: 1 (1.802), 2 (8.507), 3 (6.153), 4 (616), 5 ou mais (29). Banheiros: 1 (4.891), 2 (9.385), 3 (2.238), 4 (505), 5 ou mais (88). Quase metade das casas tem 2 quartos; o banheiro mais comum é 2. Os cômodos de base: quarto, banheiro, cozinha, sala; os secundários: varanda, depósito, garagem, piscina, escada.
- **Swiss Dwellings** (45.176 apartamentos, ~370 mil cômodos, [F9]): os tipos de área incluem `ROOM`, `LIVING_ROOM`, `LIVING_DINING` (sala e jantar juntos), `BATHROOM`, `KITCHEN`, `BALCONY`, `LOGGIA`. É a melhor fonte aberta (CC BY 4.0) para tirar estatística de área por tipo de cômodo, mas a página não traz o resumo: teria de baixar e medir (não feito: ver o README).

### 1.3 Vizinhança e circulação
- **O gradiente de intimidade** (Alexander et al., *A Pattern Language*, padrão 127, [F21]): a casa vai da rua para dentro em ordem: portão e varanda, entrada, o espaço comum ou a cozinha, e por fim os quartos e o jardim privado no fundo. A casa mais formal começa por uma sala de visitas (a *sala* peruana). É a mesma ideia do treemap de Marson e Musse (zona social, serviço, privada) que o plano já usa [F22].
- **Cozinha**: a pia fica ao lado ou em frente ao fogão e à geladeira; nenhuma passagem principal corta o triângulo; nenhum obstáculo alto separa dois centros de trabalho (NKBA, diretrizes 3, 4, 5 e 10, [F2]). A cozinha com mesa pede 0,8 a 1,1 m atrás de quem senta (diretriz 8).
- **Circulação**: a passagem tem 0,914 m; o corredor de trabalho da cozinha, 1,067 m; duas passagens que se cruzam, uma de 1,067 m (NKBA [F2]). O corredor de casa de 0,914 m do IRC (R311.6) é de memória: a busca não achou o texto (PALPITE); a passagem da NKBA dá o mesmo número.
- **Banheiro perto dos quartos e longe da cozinha**: é prática corrente, mas **não achei estatística aberta que conte isso** (o ResPlan e o Swiss Dwellings têm o grafo de vizinhança e dariam o número). Marcado como **PALPITE**.

## 2. Medieval

### 2.1 A casa do pobre: um ou dois cômodos
- Casas camponesas inglesas com "um ou dois cômodos para gente e bicho juntos" (Dyer 2000, p. 133, pela Wikipedia [F18]).
- O fogo era central (marcas de fuligem), sem chaminé nem andar de cima (Alcock 2014, p. 5, pela Wikipedia [F18]). Mas há exceção escavada: em Osgodby (Yorkshire), as casas tinham um cômodo só, de ~5,5 m de comprimento, e na única com a lareira achada ela ficava **na ponta oeste**, num canto de lareira (*inglenook*), não no meio (Smith 2006, citando Farmer 1968, [F13]).
- A casa de um cômodo costuma ser lida como casa de gente mais pobre ou de tradição antiga (Beresford 1975, Clarke 1984, citados por Smith [F13]); a autora contesta que isso seja regra.
- Na cozinha pequena do camponês havia potes de latão e de barro, uma grelha de ferro sobre o fogo (a partir da 2ª metade do séc. XIV), toalhas, arcas e tinas; na casa maior, mais toalhas, bacias, jarros e panelas maiores (Woolgar 2016, pela Wikipedia [F18]).

### 2.2 A casa longa (longhouse) e a divisão em três
- Casa longa: gente numa ponta, gado na outra, sob o mesmo telhado, com uma **passagem cruzada** de porta a porta entre as duas (Wikipedia, Longhouse, [F16]). Em Exmoor: 2 vãos de madeira curva (cruck), a passagem, mais 2 vãos; um piso, um cômodo de fundura, portas e janelas só na parede sul. O gado fica na ponta de baixo, com um furo de limpeza na parede do fim. O fogo, no meio da parte de morar.
- Comprimentos: Wharram Percy de ~12 a 27,5 m; Wawne a partir de 10 m (Smith 2006 [F13]). Hound Tor: a maior com quase 19 m (English Heritage, pelo trecho [F19]), largura de ~4 a 4,3 m em fontes locais fracas [F19].
- **A divisão em três** (área de gado ou depósito, o meio com o fogo, e um terceiro canto, talvez para dormir) é o que "a maioria dos autores supõe" (Grenville 1997, citado por Smith [F13]); a versão "câmara, salão e serviço" é a de Johnson 1993 (idem).
- Nas Midlands do oeste, de 1 a 5 vãos, a maioria com 2 ou 3 (Dyer, *Peasants Making History*, pelo trecho [F32]).

### 2.3 A casa de salão (hall house) e a Wealden
- **Wealden** (Kent e Sussex, séc. XIV a XVI, de lavradores ricos, [F14]): **4 vãos**. Os 2 do meio são o salão aberto até o telhado, com o fogo no meio do chão. Numa ponta do salão, a passagem cruzada (duas portas de fora, uma em frente da outra). Além dela, o vão do serviço com **2 cômodos: a despensa de bebida (buttery) e a de comida (pantry)**. Na outra ponta, o vão dos **cômodos de estar (parlours)**. Em cima das duas pontas, os quartos de cima (**solars**), que não se comunicam porque o salão sobe até o telhado no meio.
- **Bayleaf** (Weald and Downland Living Museum, c. 1405-30, [F17]): salão de 2 vãos; a porta da frente dá na passagem cruzada, separada do salão por biombos curtos; buttery e pantry na ponta de baixo, cada uma com porta em arco; uma porta junto da mesa alta leva ao parlour (térreo) e ao solar (em cima); **6 cômodos, 4 no térreo e 2 em cima**. Mobiliado como em 1540: no salão, mesa com toalha e um armário com estanho; um inventário de exemplo cita banco (form) e 3 banquinhos.
- A lareira fica de propósito na **ponta de baixo** do salão, para usar a corrente de ar entre as duas portas (Wikipedia, Hall house, [F15]).
- Hierarquia: com vãos iguais, o salão (2 vãos) tem **o dobro** do parlour (1 vão) e **4 vezes** cada despensa (meio vão). O salão de casa de senhor de Rufford Old Hall (c. 1530) mede 14,2 x 6,7 m, 5 vãos [F15].

### 2.4 A casa da cidade, com loja
- Lote de cidade (burgage): casa num lote **comprido e estreito**, com frente pequena para a rua (Wikipedia, Burgage, [F33]); a Wikipedia não dá medidas nem diz onde ficava a loja.
- **Lady Row** (York, 1316): fila de 11 vãos com 9 ou 10 moradias, cada uma ocupando os dois pisos (Wikipedia [F24]). A fila ganhou frente de loja no térreo só depois; o artigo não diz que havia loja em 1316.
- **Casa dupla de Montréale** (Yonne, início do séc. XIII, desenho de Viollet-le-Duc [F20], `imagens/viollet-le-duc-casa-dupla-montreale-sec13.png`): duas metades de ~5 m de frente cada; em cada uma, um cômodo grande da frente (~5 x 6,5 m) com a entrada por uma escadinha, um cômodo pequeno no fundo (~2,7 x 3,2 m) e a escada de subir no meio, entre as duas metades.
- **Casa da Borgonha** (séc. XIII, Viollet-le-Duc [F20], `imagens/viollet-le-duc-casa-borgonha-sec13.png`): ~9,5 x 6 m, dois cômodos iguais de ~3,3 x 4,7 m, cada um com lareira de parede, e uma passagem no meio da frente ao fundo com escada em caracol.
- **A loja na frente** é tradição conhecida da casa medieval de cidade, mas nenhuma fonte aberta que li aqui a prova com planta. Fica como **PALPITE com indício** (o verbete "Maison" de Viollet-le-Duc trata disso e é domínio público; ler é o próximo passo).

### 2.5 Taverna e estalagem
- A taverna-pouso tinha duas partes: a dormida e o bar (Wikipedia, Tavern, [F23]). A taverna servia vinho; a casa de cerveja (alehouse), cerveja; estalagem (inn) é a taverna com licença para hospedar. Na Inglaterra, "tavern" aparece desde o séc. XIII; na França, desde o séc. XIV taverna e estalagem eram onde se comia fora.
- Medidas e planta de taverna medieval: **não achei fonte aberta**. Tudo o que o gerador fizer de taverna é **PALPITE** até achar uma.

## 3. As regras que o gerador poderia usar

1. **Gradiente de intimidade.** Da porta para o fundo: entrada e sala, serviço, privado. Fontes: Alexander padrão 127 [F21]; Marson e Musse [F22]; a Wealden (ponta de baixo e ponta de cima) [F14].
2. **A sala (ou o salão) é o maior cômodo da casa.** Na Wealden e em Bayleaf o salão tem 2 vãos e o parlour 1: o salão é 2 vezes o maior cômodo privado [F14][F17]. No moderno, nenhuma fonte dá a área da sala; a conta da NDSS (70 m² menos 2 quartos de 11,5, depósito de 2, banheiro e circulação) deixa ~30 m² para sala, cozinha e jantar juntos, perto de 2,5 vezes um quarto de casal (**conta minha; banheiro e circulação são PALPITE**). Regra: a sala nunca menor que o maior quarto; no rico, perto de 2 vezes.
3. **O pobre tem poucos cômodos multiuso; o rico, muitos especializados.** Pobre: 1 ou 2 cômodos (Dyer 2000 [F18]; Osgodby [F13]). Rico: 6 cômodos com nome (salão, buttery, pantry, parlour, solar, câmara do serviço) em Bayleaf [F17].
4. **O quarto cresce com a riqueza, nunca ao contrário.** O quarto do pobre não passa do quarto do rico no mesmo lote. Mínimos reais: solteiro 7,5 m², casal 11,5 m² (NDSS [F1]); no catálogo, ver `cotejo-com-o-gerador.md` §2 (pobre 6 a 12 casas, média 12 a 20, rica 20 a 30).
5. **A casa cresce cama por cama, não pela sobra.** De 50 a 86 m² ao passar de 2 a 5 pessoas (NDSS [F1]). O lote maior que o programa da família vira quintal, horta, anexo ou outra casa: o lote de Wharram Percy tinha ~18 m de frente (o toft com a casa e o croft com a roça, Smith citando Hurst [F13]), e a casa longa ocupava só uma parte dele.
6. **Serviço junto da entrada e da cozinha.** As despensas (buttery e pantry) ficam na ponta de baixo, logo depois da passagem, longe do parlour [F14][F17]. No moderno: despensa e lavanderia junto da cozinha (**PALPITE**, sem fonte aberta).
7. **Quarto longe da entrada; no medieval rico, quarto em cima.** Os solars ficam no andar de cima das pontas [F14][F17]. Consequência: a casa rica medieval **térrea** tem menos quartos no chão do que o programa diz; o gerador sem andares deveria pôr os quartos do rico no fundo e aceitar menos deles (**a consequência é PALPITE meu**).
8. **Circulação mínima.** Moderno: corredor de 1 casa (0,914 m, NKBA [F2]). Medieval: **não há corredor**; a passagem cruzada atravessa a casa de porta a porta e separa o lado do serviço (ou do gado) do salão [F14][F16][F17]; os cômodos se abrem uns para os outros.
9. **A casa de um cômodo tem o fogo e os cantos.** O fogo no meio (Alcock 2014 [F18]) ou num canto de lareira na ponta (Osgodby [F13]); a dormida, a comida guardada e o trabalho em cantos. Não há parede interna.
10. **Casa longa = gente numa ponta, gado na outra, passagem no meio.** 2 vãos + passagem + 2 vãos, um cômodo de fundura, portas numa só parede comprida (Exmoor, Wikipedia [F16]).
11. **Casa de cidade: lote estreito, cômodo grande na frente, pequeno no fundo, escada entre os dois.** Montréale [F20]; burgage [F33]. A loja na frente é PALPITE com indício (§2.4).
12. **Taverna = salão de beber + dormida.** [F23]. Todo o resto da taverna é PALPITE.
13. **Proporção até ~2:1.** O salão de Rufford tem 14,2 x 6,7 m (2,1:1) [F15]; o cômodo da frente de Montréale, ~1,3:1 [F20]. O teto de 2:1 que o gerador usa bate.
14. **O banheiro moderno abre para a circulação; o da suíte, para o quarto.** **PALPITE** (prática comum, sem fonte aberta lida). A contagem do ResPlan (2 banheiros é o mais comum em casas de 2 e 3 quartos) [F8] diz que a casa média moderna tem banheiro, e muitas, dois.
