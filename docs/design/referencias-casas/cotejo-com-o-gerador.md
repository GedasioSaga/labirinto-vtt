# Cotejo com o gerador de hoje

O que o gerador faz hoje (lido em 19/12/2026, sem editar nada) contra a referência deste pacote. Fontes `[F..]` no `README.md`. "Catálogo" = a conta com a pegada dos móveis do jogo (`medidas-e-folgas.md` §0): é ela que vale para o tamanho em casas, porque a cama do jogo é ~3 vezes a real em área.

## 1. A régua de cada cômodo no catálogo (a conta que sustenta o resto)

A conta é minha: pegada do catálogo (`lib/doMobilia/catalogo.ts:77-88`, `lib/mobilia/pecasNovas.ts`) mais 1 casa de folga onde a fonte pede 0,75 a 1,1 m.

| Cômodo | Montagem mínima | Ideal no catálogo | Fonte das folgas |
|---|---|---|---|
| Quarto pobre de 1 catre | catre 1x2 + 1 casa ao lado + baú no pé | 2x3 = **6** | Lifetime Homes [F6] |
| Quarto pobre de 2 catres (crianças) | 2 catres, cada um com 1 casa de um lado | 3x3 a 4x3 = **9 a 12** | [F6] |
| Quarto médio de casal | cama 2x2 + 1 casa dos 2 lados e no pé + guarda-roupa | 4x4 a 5x4 = **16 a 20** | [F6]; guarda-roupa [F30] (segunda mão) |
| Quarto rico (dossel 2,2x2,6 = bloco 3x3) | + 1 casa dos 2 lados e no pé; + lareira oposta | 5x4 a 6x5 = **20 a 30** | [F6] |
| Câmara do nobre + banho (a "suíte") | 30 a 42 + banho de 12 a 20 | **42 a 62** | [F6], [F3] |
| Banheiro com chuveiro | chuveiro 1x1, vaso, pia numa parede + 1 casa de frente | 3x2 = **6** | IRC R307.1 [F4]; NKBA 1.5 [F3] |
| Banheiro com banheira | banheira 2x1, vaso, pia + 1 casa de frente | 4x2 = **8** | [F4], [F3] |
| Lavabo | vaso e pia + 1 casa de frente | 2x2 = **4** | [F4] |
| Cozinha corredor (sem mesa) | linha + corredor de 1 casa + linha | 3x5 a 3x6 = **15 a 18** | NKBA 3, 6, 11, 17 [F2] |
| Cozinha com mesa | L ou U + mesa 2x1 com cadeiras dos dois lados + 1 casa atrás de cada cadeira | 5x5 a 6x5 = **25 a 30** | NKBA 8 [F2] |
| Sala média | sofá e poltronas em volta de um foco + giro de 1,5 m no meio | 5x5 a 6x5 = **25 a 30** | Lifetime Homes [F6]; o resto PALPITE |

## 2. Os 5 pontos do conselho

### (a) A hierarquia dos quartos por riqueza na 31x15 medieval
- **Gerador:** os quartos da pobre saem de 8x5 e 9x5 (40 a 45 casas); os da rica de 5x3 e 6x4 (15 a 24) (volta 3 do conselho da folha, `PEDIDOS.md`, pendência (a)).
- **A causa no código:** a casa de família pobre usa a variante de base do Quarto para o quarto das crianças e para cada quarto a mais (`planta/programa.ts:198` e `:145`, `QUARTO_A_MAIS_POBRE`), e o ideal dela é 6x5 = 30 casas (`planta/tamanhos.ts:26`), com o teto de 1,5 vez = 45 (`limitesDaPlanta.ts:45`). A rica usa o Quarto de criança, 5x4 = 20 (`tamanhos.ts:30`), e o programa dela é muito mais longo (9 cômodos de base com 324 de ideal, mais o crescimento e a sobra até 6 privados, `programa.ts:244-264` e `:257`), então os quartos saem espremidos perto do mínimo. A causa exata da compressão no gerador (treemap, ordem do enchimento) não foi rastreada aqui. O mesmo erro existe no **Apartamento pobre** (`programa.ts:357`: o quarto é a base, 30, contra 25 do casal moderno da rica, `tamanhos.ts:31`).
- **Referência:** o pobre tem 1 ou 2 cômodos multiuso (Dyer 2000 [F18]; Osgodby [F13]); o rico tem cômodos especializados e maiores, com o quarto do dono em cima (Bayleaf [F17]). Mínimos reais: 7,5 m² solteiro, 11,5 m² casal (NDSS [F1]).
- **Veredito: o conselho está certo, com um ajuste.** Os números sugeridos (pobre ~12, média ~20, rica ~24, suíte ~48) caem dentro da régua do catálogo da §1 (pobre 6 a 12, média 16 a 20, rica 20 a 30, suíte 42 a 62). Ajuste: o quarto pobre de **um** catre é 6 a 9 (o `catreEBau` de 3x3 = 9, `tamanhos.ts:28`, já está certo); 12 é o quarto pobre de **duas** camas. O quarto de base de 30 é 2,5 a 5 vezes o certo para o pobre.

### (b) A sala menor que um quarto na pobre 31x15 (6x4 contra 9x5)
- **Gerador:** a sala pobre usa a Sala de base, 6x5 = 30 (`tamanhos.ts:14`), igual ao quarto de base (30). O `alvosNaArea` leva o quarto ao ideal antes da sala (P5.2), e o quarto estica até o teto (45) enquanto a sala fica em 24. O `salaAteOQuarto` (`limitesDaPlanta.ts:57`, padrão 2) só põe teto em cima da sala; não há piso.
- **Referência:** a sala (o salão) é o maior cômodo: 2 vãos contra 1 do parlour na Wealden e em Bayleaf [F14][F17]; na casa pobre, a sala É a casa [F18].
- **Veredito: divergência real.** O erro é o quarto grande, não a sala pequena: com o quarto pobre em 9 a 12 casas, a sala de 24 já é 2 vezes o quarto. A proposta do conselho (piso da sala = a área do maior quarto) bate com a referência.

### (c) A cozinha de 4x5 apertada
- **Gerador:** a média medieval usa a Cozinha de fazenda, 6x5 = 30 (`tamanhos.ts:25`); a de 4x5 da folha saiu espremida na casa cheia. A mínima é 3x3 (`limitesDaPlanta.ts:32`).
- **Referência:** a cozinha com mesa pede 1 casa atrás de cada cadeira (NKBA 8 [F2]) e o corredor de trabalho de 1 casa (NKBA 6 [F2]). Com a bancada em L num 4x5 sobra 3x4 de chão; a mesa com cadeiras dos dois lados e a folga pede 4 casas de largura.
- **Veredito: confirmado, mas só para cozinha com mesa.** 4x5 serve para a cozinha sem mesa (L, U ou corredor de 3x5). A cozinha com mesa precisa de 5x5 a 6x5. A mínima 3x3 só cabe uma linha e o corredor: é cozinha de apoio, não de família.

### (d) O banheiro de 3x2 como mínimo no moderno
- **Gerador:** o menor banheiro medido é 3x2 = 6 casas (`PEDIDOS.md`, volta 3); a mínima é 2x2 (`limitesDaPlanta.ts:29`) e o ideal do banheiro em linha 2x4 (`tamanhos.ts:33`).
- **Referência:** o vaso pede 1 casa de largura e 1 de frente (IRC [F4]); cada aparelho, a sua área livre na frente (NKBA [F3]). Em metros, 3x2 casas = 13,5 m²: grande para a vida real.
- **Veredito: 3x2 está certo como mínimo de banheiro com chuveiro.** Com banheira, o mínimo é 4x2 (o ideal de 2x4 já é isso). O 2x2 da mínima é um **lavabo** (vaso e pia), e o lavabo do Apartamento usa o banheiro em linha de 2x4 (`programa.ts:361`), o dobro do que precisa.

### (e) A casa de 10x8 com o mesmo esqueleto nas 3 riquezas
- **Gerador:** na folha, as casas 12, 13 e 15 (10x8) saem com o mesmo esqueleto; o plano deixou para o P3b (`PEDIDOS.md`, pendência (c)).
- **Referência:** 10x8 = 80 casas, no catálogo ~78 casas, é a casa de 2 quartos para 4 pessoas da NDSS (70 m², [F1]). No mesmo lote a casa rica não ganha mais cômodos: ganha cômodos maiores e mais especializados (Bayleaf [F17]; NDSS: a área sobe cama por cama [F1]).
- **Veredito: divergência real.** No lote pequeno, o esqueleto deveria mudar pela riqueza: o pobre com 1 a 2 cômodos (um cômodo com alcova, ou sala-cozinha e 1 quarto) e quintal; a média com sala, cozinha, 2 quartos e banheiro; a rica com **menos** quartos e maiores (sala grande, 1 quarto de casal com banho, 1 quarto). A forma exata é **PALPITE**; a direção tem fonte.

## 3. A tabela inteira (gerador x referência)

| # | O que | Gerador (arquivo:linha) | Referência | Bate? | Tamanho da divergência |
|---|---|---|---|---|---|
| 1 | Quarto pobre (2 camas) | base 6x5 = 30, teto 45 (`tamanhos.ts:26`, `programa.ts:145,198`) | 9 a 12 no catálogo (§1) | **Não** | 2,5 a 5x grande |
| 2 | Quarto pobre de 1 catre | 3x3 = 9 (`tamanhos.ts:28`) | 6 a 9 | Sim | 0 a +50% |
| 3 | Quarto de casal médio | 6x5 = 30 com lareira (`tamanhos.ts:27`); moderno 5x5 = 25 (`:31`) | 16 a 20 (25 a 30 com lareira e poltronas) | Quase | +25% no moderno |
| 4 | Quarto rico / câmara | 7x6 = 42 (`tamanhos.ts:29`) | 20 a 42 | Sim | — |
| 5 | Quarto do Apartamento pobre | base 30 (`programa.ts:357`) | 6 a 12 | **Não** | 2,5 a 5x |
| 6 | Sala x maior quarto | só teto: sala <= 2x o maior quarto (`limitesDaPlanta.ts:57`) | sala >= maior quarto; rico ~2x [F14][F17] | **Não** (falta o piso) | sala 24 x quarto 45 na folha |
| 7 | Cozinha com mesa | mínima 3x3 (`limitesDaPlanta.ts:32`); ideais 4x4 a 8x7 (`tamanhos.ts:19-25`) | 25 a 30 com mesa; 15 a 18 sem [F2] | Em parte | a 4x5 com mesa falta ~1 casa de largura |
| 8 | Banheiro com chuveiro / banheira / lavabo | mínima 2x2 (`limitesDaPlanta.ts:29`); em linha 2x4 (`tamanhos.ts:33`); lavabo usa 2x4 (`programa.ts:361`) | 3x2 / 4x2 / 2x2 [F3][F4] | Em parte | o lavabo é 2x o necessário; a mínima de 2x2 só serve ao lavabo |
| 9 | Lote de 31x15 para a família pobre | a casa pobre ocupa o lote até o teto e o resto vira quintal (P5.2, `programa.ts:174-182`) | casa longa de 12 a 27,5 m x ~4 m = 65 a 145 casas no catálogo, num lote com roça atrás [F13][F19] | Direção certa | a casa pobre ainda fica com 4 quartos e 2 despensas (`programa.ts:165-166`); a referência dá 1 a 3 cômodos |
| 10 | Corredor | 1 casa (`limitesDaPlanta.ts:62`) | 0,914 m = 1 casa [F2] (o IRC R311.6 não foi achado) | Sim | — |
| 11 | Porta | 1 casa, longe do canto (`limitesDaPlanta.ts:67,69`) | vão de 0,81 a 0,86 m [F2][F3] | Sim | — |
| 12 | Proporção do cômodo | até 2:1 (`limitesDaPlanta.ts:61`) | Rufford 2,1:1; Montréale 1,3:1 [F15][F20] | Sim | — |
| 13 | Gradiente (entrada, social, privado) | níveis 0/1/2 (`programa.ts:54-59`) | Alexander 127 [F21]; Wealden [F14] | Sim | — |
| 14 | Hall de entrada no medieval | Casa do senhor com HALL obrigatório (`programa.ts:328`) | o medieval tem a passagem cruzada de porta a porta, não um hall de entrada; o "hall" medieval é o salão [F14][F17] | **Não** | troca de conceito |
| 15 | Sala de jantar separada no medieval | média e rica com jantar na base (`programa.ts:227,253`) | o jantar medieval é o salão, com mesa de cavalete e mesa alta [F17] | **Não** | um cômodo a mais na casa |
| 16 | Banho de tina na base medieval rica | `programa.ts:251` | sem fonte aberta; banho era tina portátil (PALPITE) | Sem fonte | — |
| 17 | Quartos no térreo do rico medieval | todos no térreo (o gerador não tem andar) | os quartos (solars) ficam em cima [F14][F17] | **Não** (limite do térreo) | o térreo rico deveria ter menos quartos |
| 18 | Despensas | despensa e adega pela cozinha ou o corredor (`acesso.ts`, `ACESSO_DO_USO`) | buttery e pantry na ponta de baixo, abrindo para a passagem ou o salão [F14][F17] | Em parte | — |
| 19 | Densidade 25% a 45% | `mobiliaDoComodo.ts:36-46` | nenhuma fonte aberta dá ocupação de chão | Sem fonte | PALPITE do gerador |
| 20 | Teto de 1,5 vez o ideal | `limitesDaPlanta.ts:45,52` | nenhuma fonte; é regra de desenho | Sem fonte | — |
| 21 | Cabeceira na parede | encostado e `camaSozinha` (`arranjo.ts:306`) | folga de 1 casa nos 2 lados e no pé [F6] | Sim | o gerador não confere a folga do pé (não conferido no código) |
| 22 | Fogão com bancada | o fogão perde nota sem 2 casas de parede de **um** lado (`abreALinha`, `encostado.ts`) | bancada dos **dois** lados do fogão e da pia [F2 diretrizes 11 e 17] | Em parte | falta o segundo lado |
| 23 | Pia em frente ao fogão | `oposta` (`arranjo.ts:255-260`) | pia ao lado ou em frente [F2 diretriz 10] | Sim | — |
| 24 | Folga atrás da cadeira | `conjunto.ts` cola a cadeira na mesa; folga atrás não conferida no código | 1 casa (0,81 a 1,12 m) [F2 diretriz 8] | Não conferido | — |
| 25 | Frente da porta livre | `FAIXA_DA_PORTA` 1 a 3, padrão 1 (`faixaLivre.ts`) | 1 casa [F2 diretriz 2][F6] | Sim | — |

## 4. O que eu mudaria no gerador, em ordem de impacto (PROPOSTA, nada aplicado)

1. **Quarto pela riqueza e pelo número de camas, não pela variante de base.** Trocar o quarto de base (30) da pobre e do Apartamento pobre por um quarto pobre de 2 catres (ideal 3x3 a 4x3, 9 a 12) e o de 1 catre (o `catreEBau`, 9). Média: casal 4x4 a 5x4 (16 a 20; 25 com lareira). Rica: 5x4 a 6x5 (20 a 30). Suíte (câmara + banho): ~48. E a regra dura: o maior quarto da pobre não passa do menor quarto da rica no mesmo lote. Conserta (a), metade de (b) e o Apartamento.
2. **Piso da sala.** A sala nunca menor que o maior quarto; no rico, de 1,5 a 2 vezes. Hoje só existe o teto (`salaAteOQuarto`). Conserta o resto de (b).
3. **A casa pobre pequena de verdade.** Na 31x15 pobre, a casa fica em 1 a 3 cômodos (no catálogo, de ~65 a ~145 casas, como uma casa longa) e o resto do lote vira quintal, horta e anexo à parte. Hoje ela ainda cresce até 4 quartos e 2 despensas (`programa.ts:165-166`).
4. **Esqueleto por riqueza no lote pequeno (10x8).** Pobre: um cômodo com alcova, ou sala-cozinha e 1 quarto. Média: sala, cozinha, 2 quartos, banheiro. Rica: menos quartos e maiores, com suíte. É o (e).
5. **Banheiro e lavabo pelos aparelhos.** Mínima do banheiro com chuveiro 3x2; com banheira 4x2; o lavabo 2x2 com variante própria (hoje usa o banheiro em linha de 2x4).
6. **Cozinha com mesa só a partir de 5x5.** Abaixo disso, a variante sem mesa (corredor 3x5, L ou U 4x5). É o (c).
7. **Medieval sem conceitos modernos.** Trocar o hall de entrada do senhor medieval pela passagem cruzada (1 casa de largura, de porta a porta, separando o lado das despensas do salão); tirar a sala de jantar separada da média medieval (o jantar é o salão, com a mesa alta na ponta de cima); despensa e adega abrindo para a passagem.
8. **Fogão e pia com bancada dos dois lados** (NKBA 11 e 17) e 1 casa atrás das cadeiras da mesa (NKBA 8), se o código ainda não confere.
9. **Medir as variantes contra a régua da §1 e deixar a densidade de 25% a 45% como consequência**, não como alvo (não há fonte para ela). Se o tamanho do cômodo sair da pegada mais a folga, a densidade vem sozinha.
10. **Para depois (precisa de baixar dados):** tirar do Swiss Dwellings (CC BY 4.0) a mediana da área de cada tipo de cômodo e a frequência das vizinhanças (cozinha com sala, banheiro com quarto), e trocar os PALPITES desta página por números.
