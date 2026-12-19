# Medidas e folgas

Números de móvel, folga e circulação, em metros e em casas do mapa. Cada número tem a fonte (os códigos `[F..]` são as linhas da tabela do `README.md`) ou a marca **PALPITE**.

## 0. A régua: 1 casa = 1,5 m, e o catálogo é maior que a vida

- **1 casa ≈ 1,5 m.** Fonte no repo: `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §2.1 ("1 casa ≈ 1,5 m") e `client/src/types/mapa/gradeEMedida.ts:27` (`unitsPerCell: 5 (ft) ou 1.5 (m)`; 5 pés = 1,524 m). Uma casa de área = 2,25 m².
- **O catálogo de móveis não está na escala real.** A pegada de cada peça mora em `client/src/lib/doMobilia/catalogo.ts:77-88` e `client/src/lib/mobilia/pecasNovas.ts`. Comparada à peça real, ela é de 2 a 6 vezes maior em área (a conta é minha, sobre as fontes abaixo):

| Peça | Real | Fonte do real | Catálogo (casas) | Catálogo (m) | Área catálogo / real |
|---|---|---|---|---|---|
| Cama de solteiro (`catre`) | 0,9 x 1,9 m | PALPITE (medida comercial comum) | 1 x 2 | 1,5 x 3,0 | 2,6x |
| Cama de casal (`camaDeCasal`) | 1,35-1,6 x 1,9-2,0 m | PALPITE (medida comercial comum) | 2 x 2 | 3,0 x 3,0 | 2,8 a 3,5x |
| Banheira (`banheira`, `banheiraModerna`) | ~1,7 x 0,7 m | PALPITE (medida comercial comum) | 2 x 1 | 3,0 x 1,5 | 3,8x |
| Fogão (`fogao`) | 0,6 x 0,6 m | PALPITE (medida comercial comum) | 1 x 1 | 1,5 x 1,5 | 6x |
| Arca medieval (`bau`) | 1,78-1,88 x 0,68-0,72 m | Met 463632, 464374 [F12] | 1 x 0,6 | 1,5 x 0,9 | ~1,05x |
| Banco medieval (`bancoCorrido`) | 1,83 x 0,58 m | Met 471240 [F12] | 2 x 0,45 | 3,0 x 0,68 | 1,9x |
| Mesa de cavalete (`mesa`) | 2,37 x 0,93 m | Met 208966 [F12] | 2 x 1 | 3,0 x 1,5 | 2,0x |

**Consequência para o gerador:** o tamanho do cômodo em casas não pode sair de m² real dividido por 2,25. Tem de sair da **pegada do catálogo mais a folga**, as duas em casas. A folga real (0,75 a 1,1 m) vira **1 casa** na grade inteira: o arranjo só trabalha com casas inteiras, e 0,75 m vezes o fator linear do catálogo (~1,6) dá ~1,2 m, perto de 1 casa. Nas tabelas abaixo, a coluna "casas" dá as duas leituras quando elas divergem: **literal** (m ÷ 1,5) e **no catálogo** (o que o móvel do jogo pede).

## 1. Moderno

### 1.1 Circulação, porta, escada

| O quê | Metros | Fonte | Casas |
|---|---|---|---|
| Vão livre de porta (recomendado) | 0,813 m (32 pol), folha de 0,864 m | NKBA cozinha, diretriz 1 [F2] | 1 (a porta ocupa 1 casa) |
| Vão livre de porta (acessível) | 0,864 m (34 pol), folha de 0,914 m | NKBA cozinha, diretriz 1 [F2]; NKBA 4ª ed., 1.1 [F3] | 1 |
| Altura mínima da porta | 1,98 m (78 pol) | NKBA 4ª ed., 1.1 [F3] | (vertical, fora do mapa) |
| Passagem (walkway) | 0,914 m (36 pol) | NKBA cozinha, diretriz 7 [F2]; NKBA 4ª ed. "passageway" [F3] | 1 |
| Duas passagens que se cruzam | uma delas com 1,067 m (42 pol) | NKBA cozinha, diretriz 7, padrão de acesso [F2] | 1 |
| Corredor de casa | 0,914 m (3 pés) | **PALPITE** (IRC R311.6, de memória: a busca não achou o texto nem em cópia [F4]); a passagem de 0,914 m da NKBA [F2] dá o mesmo número | 1 |
| Giro de cadeira de rodas | 1,524 m (60 pol) de diâmetro | ICC A117.1-2009 304.3, citado em NKBA cozinha, diretriz 6 [F2]/[F5] | 1 (literal); 2 se houver móvel em volta |
| Giro na sala e no jantar | 1,5 m de diâmetro ou elipse de 1,7 x 1,4 m | Lifetime Homes, critério 7 [F6] | 1 a 2 |
| Escada, largura | 0,914 m (36 pol) | IRC R311.7.1, por guias municipais [F4] | 1 |
| Escada, espelho máximo | 196 mm (7 3/4 pol) | IRC R311.7.5.1, por guias municipais [F4] | (vertical) |
| Escada, piso mínimo | 254 mm (10 pol) | IRC, por guia municipal [F4] | um lance de 2,7 m de pé-direito: ~14 degraus x 0,254 = 3,6 m = **2,4 casas**, mais o patamar: **PALPITE de 3 a 4 casas de comprimento** |
| Pé-direito de cômodo | 2,134 m (7 pés); banheiro 2,03 m (6 pés 8 pol) | IRC R305.1, por cópias municipais [F4] | (vertical) |
| Pé-direito (Inglaterra) | 2,3 m em 75% da área | NDSS, parágrafo 10i [F1] | (vertical) |

### 1.2 Quarto

| O quê | Metros | Fonte | Casas |
|---|---|---|---|
| Quarto de solteiro, área mínima | 7,5 m², largura >= 2,15 m | NDSS, parágrafo 10 [F1] | literal 3,3 casas; **no catálogo 2x2 a 2x3** (catre 1x2 + 1 casa ao lado; + 1 casa no pé para o baú) |
| Quarto de casal, área mínima | 11,5 m²; largura >= 2,75 m (o 1º), >= 2,55 m (os outros) | NDSS, parágrafo 10 [F1] | literal 5,1 casas; **no catálogo 4x3 a 4x4** (cama 2x2 + 1 casa de cada lado + 1 no pé; + a fileira do guarda-roupa) |
| Cômodo de morar, área mínima (EUA) | 6,5 m² (70 pés²), nenhum lado < 2,134 m (7 pés); cozinha fora | IRC R304.1 e R304.2, por cópias secundárias [F4] | literal 2,9 casas, lado >= 1,4 casa |
| Folga em volta da cama de casal (quarto principal) | 0,75 m dos dois lados e no pé | Lifetime Homes, critério 7 [F6] | 1 casa em cada um dos 3 lados |
| Folga dos outros quartos | 0,75 m de um lado; no pé, se for preciso passar (para a janela) | Lifetime Homes, critério 7 [F6] | 1 casa de um lado |
| Criado-mudo dentro da folga | permitido | Lifetime Homes, critério 7 [F6] | pode ocupar a casa da folga ao lado da cabeceira |
| Folga ao lado da cama (blog) | 0,6 m mínima, 0,7-0,8 m confortável | blog de loja (umebluje.pl) [F30]: **segunda mão; o "75 cm do Neufert" NÃO foi conferido** | 1 |
| Frente do guarda-roupa de abrir | 0,9-1,0 m | blogs de loja (IKEA ID, umebluje.pl) [F30]: **segunda mão; o "1 m do Neufert" NÃO foi conferido** | 1 |
| Armário embutido no quarto | o que passa de 0,72 m² (casal) ou 0,36 m² (solteiro) conta como depósito | NDSS, parágrafo 10 [F1] | o guarda-roupa do catálogo (1,5 x 0,6 casa) é ~2 m² |

### 1.3 Cozinha (NKBA, diretrizes de planejamento)

| O quê | Metros | Fonte | Casas |
|---|---|---|---|
| Triângulo fogão-pia-geladeira, soma | <= 7,9 m (26 pés) | NKBA cozinha, diretriz 3 [F2] | <= 5 casas de caminho |
| Cada perna do triângulo | 1,2 a 2,7 m (4 a 9 pés), do centro da frente de cada peça | NKBA cozinha, diretriz 3 [F2] | 1 a 2 casas |
| Passagem de gente pelo triângulo | nenhuma passagem principal atravessa | NKBA cozinha, diretriz 5 [F2] | regra de lugar, sem número |
| Corredor de trabalho (entre frentes) | 1,067 m (42 pol) para 1 cozinheiro; 1,219 m (48 pol) para mais | NKBA cozinha, diretriz 6 [F2] | 1 casa (literal); no catálogo 1 casa |
| Corredor entre os braços do U (acessível) | 1,524 m (60 pol) | ICC A117.1 804.2, em NKBA diretriz 6 [F2] | 1 a 2 |
| Frente livre da bancada até o obstáculo | 1,2 m | Lifetime Homes, critério 7 [F6] | 1 |
| Bancada de apoio da pia | 0,61 m de um lado e 0,457 m do outro | NKBA cozinha, diretriz 11 [F2] | 1 casa de bancada ao lado da pia (`balcao` tem 2 x 0,6) |
| Área de preparo | 0,914 x 0,61 m contínua, colada à pia | NKBA cozinha, diretriz 12 [F2] | 1 casa de bancada |
| Bancada de apoio do fogão | 0,305 m de um lado e 0,381 m do outro | NKBA cozinha, diretriz 17 [F2] | o fogão não fica no fim da linha nem colado na parede de lado |
| Apoio da geladeira | 0,381 m do lado da maçaneta | NKBA cozinha, diretriz 16 [F2] | 1 casa de bancada |
| Lava-louça | até 0,914 m da pia | NKBA cozinha, diretriz 13 [F2] | colada à pia |
| Pia única | ao lado ou em frente do fogão e da geladeira | NKBA cozinha, diretriz 10 [F2] | regra `oposta`/`junto` (já existe) |
| Obstáculo alto (geladeira, torre de forno) | não separa dois centros de trabalho | NKBA cozinha, diretriz 4 [F2] | regra de lugar |
| Atrás de quem senta, sem passagem | 0,813 m (32 pol) da beira da mesa à parede | NKBA cozinha, diretriz 8 [F2] | 1 casa |
| Atrás de quem senta, com passagem | 0,914 m (espremer) a 1,118 m (andar) | NKBA cozinha, diretriz 8 [F2] | 1 casa (literal); **2 casas se for corredor de verdade: PALPITE** |
| Lugar à mesa por pessoa | 0,61 m de largura x 0,457 m de fundo para os joelhos (mesa de 0,76 m de altura) | NKBA cozinha, diretriz 9 [F2] | a cadeira do catálogo (0,5 x 0,5 casa) cabe 2 por casa de beira |
| Espaço livre na frente de cada eletrodoméstico | 0,76 x 1,22 m (podem se sobrepor) | ICC A117.1 305.3, em NKBA diretriz 6 [F2] | 1 casa na frente |

### 1.4 Banheiro

| O quê | Metros | Fonte | Casas |
|---|---|---|---|
| Vaso: do eixo à parede de lado | >= 0,381 m (15 pol) | IRC R307.1/P2705.1, por cópias de condado [F4]: a numeração muda entre edições | o vaso (0,5 x 0,6 casa) precisa de 1 casa de largura |
| Vaso: do eixo à parede (recomendado) | 0,457 m (18 pol) | NKBA, por sites secundários (Hunker) [F3]: **não conferido no texto da NKBA** | 1 casa |
| Frente livre do vaso, pia e bidê | >= 0,533 m (21 pol) | IRC R307.1, cópia da Carolina do Sul e outras [F4] | 1 casa na frente |
| Espaço livre em cada aparelho | 0,76-0,815 x 1,22-1,32 m | NKBA 4ª ed., 1.5 [F3] | 1 casa na frente de cada um |
| Box de chuveiro mínimo | 0,76 x 0,76 m (30 x 30 pol) | IRC P2708.1, **PALPITE (de memória, não conferido)** | 1 x 1 |
| Banheiro completo de 1,5 x 2,4 m (5 x 8 pés) | o "banheiro americano padrão" | **PALPITE (muito citado, não conferido)** | literal 1 x 1,6 casa; **no catálogo 2 x 3 (com chuveiro) a 2 x 4 (com banheira em linha)** |
| Lavabo (vaso e pia) | — | **PALPITE (conta minha: vaso + pia lado a lado = 1 casa e meia de parede, + 1 casa de frente)** | 2 x 2 |

## 2. Medieval

### 2.1 Móveis históricos (peças de museu, medidas na ficha do Met, domínio público)

| Peça | Medida (A x L x P) | Fonte | Em casas (literal, planta) | No catálogo de hoje |
|---|---|---|---|---|
| Arca com cintas de ferro, alemã, séc. XV | 76,8 x 188 x 68,3 cm | Met 463632 [F12] | 1,25 x 0,45 | `bau` 1 x 0,6: **bate** |
| Arca com brasões, francesa, início do séc. XVI | 83,2 x 178,4 x 71,8 cm | Met 464374 [F12] | 1,2 x 0,5 | `bau`: bate |
| Arca de casamento (cassone), italiana, c. 1480-95 | 97,8 x 205,7 x 81,3 cm | Met 193335 [F12] | 1,4 x 0,55 | a arca rica é maior |
| Mesa de cavalete, séc. XVI | 76,2 x 237,5 x 92,7 cm | Met 208966 [F12] | 1,6 x 0,6 | `mesa` 2 x 1 (o dobro) |
| Mesa, séc. XVI (com peças trocadas depois) | 63,8 x 198,8 x 110,5 cm | Met 191124 [F12] | 1,3 x 0,75 | `mesa` 2 x 1 |
| Mesa de abas, 1560-90 | 87,6 x 147,3 x 81,3 cm | Met 197166 [F12] | 1 x 0,55 | `mesa` 2 x 1 |
| Banco de encosto alto, Países Baixos do Sul, séc. XV | 138,4 x 182,9 x 57,8 cm | Met 471240 [F12] | 1,2 x 0,4 | `bancoCorrido` 2 x 0,45 |
| Banquinho, francês ou flamengo, séc. XV | 92,7 x 31,1 x 53,3 cm | Met 471300 [F12] | 0,2 x 0,35 | a cadeira de 0,5 x 0,5 |
| Cama de camponês | — | **PALPITE**: catre ou colchão de palha no chão, ~0,9 x 1,9 m (sem peça de museu achada) | 0,6 x 1,3 | `catre` 1 x 2 |
| Cama do senhor, com dossel | — | **PALPITE** (não achei peça medieval medida; a "Great Bed of Ware" é de 1590, fora do período) | — | `camaDeDossel` 2,2 x 2,6 |
| Lareira central (fogo no chão) | — | **PALPITE**: lareira aberta no meio do salão, posição conjectural até no museu (Bayleaf, [F17]) | 1 x 1 de fogo + 1 casa de folga em volta (PALPITE) | `fogueira` 1 x 1 |
| Lareira de parede (chaminé) | — | Bayleaf ganhou a chaminé de tijolo em 1636 [F17]; Viollet-le-Duc desenha lareiras de parede numa casa da Borgonha do séc. XIII [F20] | **PALPITE**: 2 x 1 encostada | `lareira` 2 x 1 |

### 2.2 Casas e cômodos medievais (tamanho de planta)

| O quê | Metros | Fonte | Casas literal | Casas no catálogo (x1,6 linear, PALPITE do fator) |
|---|---|---|---|---|
| Casa longa (longhouse), comprimento, Wharram Percy | ~12 a 27,5 m | Smith 2006, citando Andrews e Milne 1979 e Wrathmell 1989 [F13] | 8 a 18 | 13 a 29 |
| Casa longa tipo C, Wawne | >= 10 m | Smith 2006, citando Hayfield 1984 [F13] | >= 7 | >= 11 |
| Casa de um cômodo só, Osgodby | ~5,5 m de comprimento | Smith 2006, citando Farmer 1968 [F13] | ~4 | ~6 |
| Maior casa longa de Hound Tor | quase 19 m | English Heritage, pelo trecho da busca (a página recusou a leitura) [F19] | ~13 | ~20 |
| Largura de casa longa, Hound Tor | ~4 a 4,3 m | sites locais (Legendary Dartmoor, Dartmoor Explorations) [F19]: **baixa confiança, interno ou externo não dito** | ~3 | ~5 |
| Parte de morar de uma casa longa de Hound Tor | ~6 x 4 m | Legendary Dartmoor [F19]: baixa | 4 x 3 | 6 x 4 |
| Lote de casa (toft e croft), Wharram Percy | ~18 m de frente (2 faixas de arado) | Smith 2006, citando Hurst 1983 [F13] | 12 | — |
| Casas camponesas nas Midlands do oeste | 1 a 5 vãos, a maioria 2 ou 3 | Dyer, *Peasants Making History*, por trecho de busca [F32] | — | — |
| Vão (bay) de casa de madeira | — | **PALPITE: ~4,5 a 5 m** (o número de 16 pés é muito repetido; a Wikipedia não o traz) | ~3 | ~5 |
| Salão grande de casa de senhor (Rufford Old Hall, c. 1530) | 14,2 x 6,7 m, 5 vãos | Wikipedia, Hall house [F15] | 9,5 x 4,5 | 15 x 7 |
| Casa urbana dupla, Montréale (Yonne), início do séc. XIII | cada metade ~5 m de frente; o cômodo da frente ~5 x 6,5 m, o dos fundos ~2,7 x 3,2 m | medido por mim na escala gráfica do desenho de Viollet-le-Duc [F20]; erro de uns 10% | frente 3,3; cômodo 3,3 x 4,3 | frente 5; cômodo 5 x 7 |
| Casa da Borgonha, séc. XIII | ~9,5 x 6 m por fora, 2 cômodos de ~3,3 x 4,7 m com lareira de parede e passagem no meio com escada em caracol | medido por mim na escala gráfica do desenho de Viollet-le-Duc [F20]; erro de uns 10% | 6,3 x 4; cômodo 2,2 x 3,1 | 10 x 6,5; cômodo 3,5 x 5 |
| Parede baixa de pedra sob madeira, Wharram Percy, séc. XIV | 46 cm (18 pol) | Hurst 1961, repostado em medievalists.net [F13 nota] | — | — |

## 3. O que é PALPITE nesta página

- As medidas comerciais de cama, banheira e fogão modernos da tabela 0 (sem fonte aberta conferida; o Neufert e o Panero-Zelnik não foram abertos).
- O vão de 4,5 a 5 m da casa de madeira medieval.
- O fator linear de 1,6 do catálogo (é a média da minha conta, não uma regra).
- O box de 0,76 x 0,76 m e o banheiro de 1,5 x 2,4 m.
- A cama medieval (camponês e senhor) e o tamanho da lareira.
- O comprimento da escada em casas.
- As medidas tiradas dos desenhos de Viollet-le-Duc são medição minha na escala gráfica do desenho, não um número publicado.
