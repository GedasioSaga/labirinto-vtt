# Créditos dos móveis de imagem

Os PNG desta pasta vêm prontos do estúdio (`~/jogos/texturas-labirinto/exportado/<lote>/`). O app só encaixa:
cada arquivo leva o nome do tipo do catálogo (`lib/mobilia/moveisDeImagem.ts`). Arte feita por código no estúdio,
sem imagem de terceiros copiada.

## Taverna, lote 1 (aprovado pelo dono em 20/12/2026, 00:17)

| Arquivo no app | Arquivo do estúdio |
|---|---|
| `prateleiraDeGarrafas.png` | `prateleira-de-garrafas.png` |
| `bancoDeEncosto.png` | `banco-de-encosto-alto.png` |
| `barrilNoCavalete.png` | `barril-no-cavalete.png` |
| `lareiraDeCoifa.png` | `lareira-de-coifa.png` |
| `lareiraCentral.png` | `lareira-central.png` |
| `mesaRedondaDeSeis.png` | `mesa-redonda-de-seis.png` |

O README do estúdio, como veio (a linha "Nada disto está no app" era do rascunho, antes da aprovação):

---

Os 6 móveis de taverna que mais faltavam no Labirinto (lista de
`C:\dev\labirinto\docs\design\referencias-casas\taverna.md`, seção 4, itens 1, 2, 4, 6, 7 e 9).
É um rascunho para o dono aprovar. **Nada disto está no app.**

| Nº | Arquivo | Item da seção 4 | Pegada (casas) | Encosta |
|---|---|---|---|---|
| 1 | `prateleira-de-garrafas.png` | 1 | 3 x 0,5 | parede ao norte (em cima) |
| 2 | `banco-de-encosto-alto.png` | 2 | 2 x 0,5 | parede ao norte |
| 3 | `barril-no-cavalete.png` | 4 | 1,2 x 0,8 | parede ao norte (a torneira fica a leste) |
| 4 | `lareira-de-coifa.png` | 6 | 3 x 1,2 | parede ao norte |
| 5 | `lareira-central.png` | 7 | 2 x 2 (a imagem tem 3 x 3: o anel de lajes) | solta |
| 6 | `mesa-redonda-de-seis.png` | 9 | 2 x 2, com as 6 cadeiras | solta |

### Convenção

- PNG RGBA com alfa reto, a **128 px por casa**, com **0,125 casa de margem** em volta (a sombra
  de contato cabe nela). O pivô é o meio da imagem, que é o meio da pegada.
- Vista de cima com leve 3/4: a face sul de quem é alto aparece numa faixa fina. A luz vem de
  cima à esquerda, a mesma do estúdio.
- A cor já vem pintada. Estes móveis **não** tingem por parte como os da onda 4 do
  Desenhado. Se o app quiser trocar o material, cada um teria de virar valor + partes.
- A sombra é só a de contato, curta. A sombra longa fica com o app.
- Cada PNG tem um `.json` com nome, pegada, `casasDaImagem`, pivô e o lado que encosta.

### Como foi feito

Python (numpy e PIL), em `scripts/taverna_lote1/` (`base.py` é o pintor, `objetos.py` traz os 6,
`exportar.py`, `folhas.py`). Cada peça é um campo de distância com veio, pedra ou ferro, e a
luz sai do relevo de cada peça. O desenho sai a 2x e é reduzido por média. A semente é fixa, então
a mesma entrada dá a mesma imagem.

Comando: `cd scripts/taverna_lote1; python exportar.py`. Depois rode
`python folhas.py <pasta das referências de rascunho>`.

Provas: `prova/taverna-lote1-folha.png` (os 6 na grade e 2 móveis atuais na mesma escala, mais a faixa a 64 px por casa) e
`prova/taverna-lote1-comparacao.png` (referência x desenho novo x móvel atual parecido).

### Referências vistas (fonte e licença)

Do repo, em `docs/design/referencias-casas/imagens/` (as fontes estão no `ATRIBUICOES.md` de lá):

- David Teniers II, *Intérieur de cabaret*, c. 1660. Domínio público. Prateleira alta e barril deitado.
- David Teniers II, cena de dança, 1645. Domínio público. Prateleira de jarros, chapéu no prego.
- David Teniers II, *jogadores de cartas na cozinha*. Domínio público. Mesa e coifa ao fundo.
- Adriaen van Ostade, NG2540, 1653. Domínio público. A coifa caiada e o cesto do teto.
- Adriaen van Ostade, desenho, 1653. Domínio público. O banco de encosto.
- The Met 47.12.40, banco do séc. XV. CC0. O espaldar de pregas e os leões nas pontas.

Vistas fora do repo, só para olhar. Ficaram numa pasta de rascunho que foi apagada no fim.
As que entram na folha de comparação são recortes com crédito:

- Joos van Craesbeeck, *Interior of a Tavern*. Wikimedia Commons, domínio público. Barril deitado com os aros.
- Jack Boucher, HABS SC-344, Fort Hill, lareira de alvenaria. Wikimedia Commons, domínio público. Boca larga, cães de ferro e a soleira.
- LepoRello, *Bajuwarenhof Kirchheim Langhaus Feuerstelle 2012-08-05*. Wikimedia Commons, CC BY-SA 3.0. O fogo central de borda baixa.
- Beyond My Ken, *2014 Landis Valley Museum Building 17 The Tavern interior 1*. Wikimedia Commons, CC BY-SA 4.0. A mesa de tábua gasta e as cadeiras desiguais.
- Para olhar e descartadas: *Historisches Bierfass vor dem Kulmbacher Rathaus (EKU)* (CC BY 4.0, tampa de aduelas e aro grosso) e *Frankfurt-Stalburger Oede, Keller* (GFDL, adega). Nenhuma das duas entra em folha.

Nenhuma imagem de referência foi copiada para esta pasta.

<!-- GERADO por scripts/importar-moveis-de-imagem.cjs: daqui para baixo, não edite à mão -->

## As 8 salas, lotes 1 e 2 (encaixados em 20/12/2026)

Aprovação: o dono viu as 8 folhas do lote 2 e disse "gostei de tudo pode aplicar tudo" (20/12/2026). Os lotes 1 da
sala de estar, do quarto, da cozinha, do banheiro, da loja, da adega e da oficina o dono NÃO viu: entraram APROVADOS POR
DELEGAÇÃO dele ("o que falta para eu decidir faça o recomendado"). A taverna, lote 1, é a seção de cima.

A Marinha entrou em 25/12/2026, a pedido do dono (a torre, os fios e os painéis comunicadores), ainda sem a revisão dele.

O Cassino, lote 1, entrou em 26/12/2026, a pedido do dono ("você também faz objetos que teria em casinos, todos"), ainda
sem a revisão dele: a folha numerada espera o sim ou não de cada um.

Autoria e licença: desenhos feitos para este projeto no estúdio, por código, sem imagem de terceiros copiada (a mesma
regra da taverna, lote 1). As referências que cada lote OLHOU estão abaixo, como o README do estúdio as lista; nenhuma
imagem de referência, folha de prova ou recorte de comparação veio para o repo: só os PNG exportados.

Ficaram FORA (as notas do estúdio os apontam como os mais fracos; voltam quando o estúdio os refizer):

- `cozinha-lote1/armarioAlto`: o armário alto da cozinha (o nome casa com 2 versões; as duas fora)
- `cozinha-lote1/piaDePedra`: a pia de pedra da cozinha (o nome casa com 2 versões; as duas fora)
- `cozinha-lote2/armarioAlto_v2`: o armário alto da cozinha (o nome casa com 2 versões; as duas fora)
- `cozinha-lote2/piaDePedra_v2`: a pia de pedra da cozinha (o nome casa com 2 versões; as duas fora)
- `banheiro-lote1/cavaleteDeToalha`: o cavalete de toalha do banheiro
- `loja-lote1/caixaRegistradora`: as registradoras da loja
- `loja-lote1/caixaRegistradoraModerna`: as registradoras da loja
- `adega-lote1/estanteDeAnforas`: a estante de ânforas da adega (o nome casa com 3 versões; todas fora)
- `adega-lote2/estanteDeAnforas_v2`: a estante de ânforas da adega (o nome casa com 3 versões; todas fora)
- `adega-lote2/estanteDeAnforas_v2B`: a estante de ânforas da adega (o nome casa com 3 versões; todas fora)

Ignorados (PNG sem `.json` no estúdio, versões antigas):

- `sala-de-estar-lote1/cadeiraDeBalanco_v1.png`
- `sala-de-estar-lote1/mesinhaComAbajur_v1.png`

### Taverna, lote 2

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `bancoDeEncostoAltoV2.png` | `banco-de-encosto-alto-v2.png` | Banco de espaldar alto |
| `canecasEJarro.png` | `canecas-e-jarro.png` | Canecas e jarro |
| `cestoDoTeto.png` | `cesto-do-teto.png` | Cesto pendurado no teto |
| `chapeuECapaNoPrego.png` | `chapeu-e-capa-no-prego.png` | Chapéu e capa no prego |
| `estanteDeAdega.png` | `estante-de-adega.png` | Estante de barris em baias |
| `reservadoMedieval.png` | `reservado-medieval.png` | Reservado de taverna |
| `soleiraDeLareira.png` | `soleira-de-lareira.png` | Soleira de lareira |

Referências vistas pelo lote (do README de `taverna-lote2`):

Do repo, em `docs/design/referencias-casas/imagens/` (fontes no `ATRIBUICOES.md` de lá). Estas entram
recortadas na folha de comparação:

- David Teniers II, cena de dança, 1645. Domínio público. O chapéu no prego, o jarro de grés no chão, a caneca alta.
- David Teniers II, *jogadores de cartas na cozinha*. Domínio público. O chapéu no prego, o jarro de grés cinza, os jarros de barro.
- Adriaen van Ostade, NG2540, 1653. Domínio público. O cesto de vime em sino pendurado do teto.
- Adriaen van Ostade, desenho, 1653. Domínio público. O mesmo cesto em sino e o banco de encosto.
- The Met 47.12.40, banco do séc. XV. CC0. O espaldar de pregas de linho, os leões nas pontas, os braços.

Só olhadas, numa pasta de rascunho em `%TEMP%` que foi apagada no fim. **Não entram em imagem nenhuma**
(a licença das plantas não foi conferida); na folha aparecem como um quadro de texto com o que se viu:

- Dyson Logos, *Labhruinn's Downstairs Tavern* (R26), https://dysonlogos.blog/2019/11/11/labhruinn/ . Reservados.
- Dyson Logos, *The Lame Barghest* (R6), https://dysonlogos.blog/2024/01/16/the-lame-barghest-tavern/ . Reservados.
- Dyson Logos, *Random & Market Tavern* (R25), https://dysonlogos.blog/2024/07/10/random-market-tavern/ . Adega.
- Dyson Logos, *Twelve Goats Tavern* (R1), https://dysonlogos.blog/2019/05/06/12goats/ . Soleira.
- Dyson Logos, *The Raven's Rum & Roosts* (R3), https://dysonlogos.blog/2020/08/10/the-ravens-rum-roosts-tavern-inn/ . Soleira.

Nenhuma imagem de referência foi copiada para esta pasta.

### Sala de estar, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `aparadorDeBaixela.png` | `aparadorDeBaixela.png` | Aparador de baixela |
| `cadeiraDeBalanco.png` | `cadeiraDeBalanco.png` | Cadeira de balanço |
| `mesaComTapete.png` | `mesaComTapete.png` | Mesa com tapete turco |
| `mesaDeCentro.png` | `mesaDeCentro.png` | Mesa de centro |
| `mesinhaComAbajur.png` | `mesinhaComAbajur.png` | Mesinha com abajur |
| `paraFogo.png` | `paraFogo.png` | Para-fogo |
| `tvComRack.png` | `tvComRack.png` | TV com rack |

Referências vistas pelo lote (do README de `sala-de-estar-lote1`):

Do repo, em `docs/design/referencias-casas/imagens/` (fontes no `ATRIBUICOES.md` de lá). Entram
recortadas na folha de comparação:

- NARA, *Sala de Laurel Lodge, Camp David* (1975). Domínio público. Mesa de centro de vidro sobre pés
  torneados, cinzeiro e bandeja; mesinha redonda com telefone; abajur de cúpula clara. (1, 3)
- JIK-A-4, *MetroCity* (itch.io). CC0. Mesa de centro de madeira no meio do U; TV preta de borda fina
  sobre o móvel baixo de madeira. (1, 2)
- Kenney, *Furniture Kit* (OpenGameArt). CC0. TV fina num rack baixo de madeira, de frente para o sofá. (2)
- Foto de família, *Victorian Parlor* (c. 1900). Domínio público. Mesinha de franja de pés torneados. (3)
- Gabriel Metsu, *A visita ao quarto do bebê* (1661), Met. CC0. A mesa coberta com tapete turco
  vermelho de barra azul, caindo até o chão, com prataria; a cadeira de vime. (4, 7)
- Pieter de Hooch, *Interior com figuras* (1663-65). Domínio público. Mesa com tapete turco, franja na
  barra, castiçal e prato em cima. (4)
- Irmãos Limbourg, *Très Riches Heures*, Janeiro (1412-16). Domínio público. O aparador de baixela de
  ouro em degraus; o para-fogo redondo de vime atrás do duque. (5, 6)

Só olhadas, numa pasta de rascunho em `%TEMP%` que foi apagada no fim. São CC0 (Met Open Access), mas
**não entram em imagem nenhuma** (pasta só de olhar); na folha aparecem como um quadro de texto:

- MET 447570, tapete "Lotto" ornamental (séc. XVII). CC0. https://www.metmuseum.org/art/collection/search/447570 (4)
- MET 205595, *Court cupboard* (c. 1600). CC0. https://www.metmuseum.org/art/collection/search/205595 (5)
- MET 497147, *Fire screen* (c. 1909), ferro e cobre. CC0. https://www.metmuseum.org/art/collection/search/497147 (6)
- MET 203858, *Cheval fire screen* (c. 1755-60), tela bordada. CC0. https://www.metmuseum.org/art/collection/search/203858 (6)
- MET 6871, *Rocking Chair* Shaker (1820-50). CC0. https://www.metmuseum.org/art/collection/search/6871 (7)
- MET 223, *Rocking Chair* (c. 1823). CC0. https://www.metmuseum.org/art/collection/search/223 (7)

Nenhuma imagem de referência foi copiada para esta pasta.

### Sala de estar, lote 2

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `abajurDePe.png` | `abajurDePe.png` | Abajur de pé |
| `dosselDoSenhor.png` | `dosselDoSenhor.png` | Dossel do senhor |
| `espelhoDeParede.png` | `espelhoDeParede.png` | Espelho de parede |
| `pianoDeCauda.png` | `pianoDeCauda.png` | Piano de cauda |
| `radioComRetratos.png` | `radioComRetratos.png` | Rádio com porta-retratos |
| `sofaDeCanto.png` | `sofaDeCanto.png` | Sofá de canto |

Referências vistas pelo lote (do README de `sala-de-estar-lote2`):

Do repo, em `docs/design/referencias-casas/imagens/` (fontes no `ATRIBUICOES.md` de lá). Entram recortadas na
folha de comparação:

- Irmãos Limbourg, *Très Riches Heures*, Janeiro (1412-16). Domínio público. O dossel vermelho de rodelas azuis
  com lis de ouro e cisnes, a sanefa recortada, o duque sob ele. (1)
- Jan van Eyck, *Retrato Arnolfini* (1434). Domínio público. O espelho redondo de moldura entalhada. (3)
- Desenho anônimo, *Planta da sala F. W. Phillips* (1900-05), Cooper Hewitt. Domínio público. O piano de cauda
  na diagonal, com a banqueta. (5)
- Kenney, *Furniture Kit* (CC0): abajur de pé e de mesa; *Roguelike Indoor* (CC0): sofá em L, espelho de
  moldura dourada, piano de armário. (2, 3, 5, 6, A1)
- JIK-A-4, *MetroCity* (CC0): abajur de pé visto de cima e o U de sofás. (2, 6)
- NARA, *Sala de Laurel Lodge* (1975). Domínio público. O abajur na mesinha ao lado da poltrona. (A1)
- *Victorian Parlor* (c. 1900). Domínio público. A cadeira de balanço no canto. (A2)

Só olhadas, numa pasta de rascunho em `%TEMP%` apagada no fim; **não entram em imagem nenhuma** (na folha
aparecem como quadro de texto):

- Commons, *Family of Henry VIII* (c. 1545). Domínio público. Pano de honra e dossel com sanefa. (1)
- Commons, *Elizabeth I*, atrib. Steven van der Meulen. Domínio público. (1)
- Commons, *Cloth of Estate (James IV)*, dun_deagh. CC BY-SA 2.0 (só link). (1)
- Commons, *2026.11.15 Red drum shade floor lamp*, Agbarto. CC0. (2)
- Commons, *Floor Lamp MET ADA5713*, Tiffany. CC0; *Drawing, Floor Lamp, Henry J. Allen Residence* (1917),
  Cooper Hewitt. Domínio público; *Dogwood Shade... Tiffany Lamp*, Joyofmuseums. CC BY-SA 4.0 (só link). (2)
- MET 5613 *Pier glass* (1790-1805) e MET 3977 *Girandole* (1817). CC0.
  https://www.metmuseum.org/art/collection/search/5613 e /3977 (3)
- Commons, *Philco cathedral radio*, Gregory F. Maxwell. GFDL 1.2 (só link); *Philco radio - Bayernhof Museum*,
  Daderot. CC0; *Philco Model 84* e *Model 90*, Joe Haupt. CC BY-SA 2.0 (só link). (4)
- MET 503267 e 503448, *Grand Piano* (1868, c. 1893). CC0. (5)
- Commons, *Chopins piano*, Guillaume Speurt. CC BY-SA 2.0 (só link): o piano de cauda visto de cima.
  Commons, *Munich - A top view of the stage...* (8100 e 8078), Jorge Royan. CC BY-SA 3.0 (só link): a tampa
  aberta vista do alto. (5)
- Commons, *No. 4 Rocking Chair, ca. 1860* (Cooper Hewitt, Thonet). Domínio público. MET 223 *Rocking Chair*
  (c. 1823). CC0. (A2)

Sem imagem própria vista: o porta-retratos e a toalhinha de crochê do rádio saem da descrição de E14 (NARA,
1974, domínio público, só link) e E11 (FSA, 1939, com marca d'água, só link).

Nenhuma imagem de referência foi copiada para esta pasta.

### Quarto, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `bercoDeBalanco.png` | `bercoDeBalanco.png` | Berço de balanço |
| `cabideDeParede.png` | `cabideDeParede.png` | Cabide de parede |
| `camaArmario.png` | `camaArmario.png` | Cama-armário |
| `comoda.png` | `comoda.png` | Cômoda |
| `comodaComEspelho.png` | `comodaComEspelho.png` | Cômoda com espelho |
| `esquentadorDeCama.png` | `esquentadorDeCama.png` | Esquentador de cama |
| `mala.png` | `mala.png` | Mala de couro |
| `penteadeiraComBanquinho.png` | `penteadeiraComBanquinho.png` | Penteadeira com banquinho |

Referências vistas pelo lote (do README de `quarto-lote1`):

Do repo, em `docs/design/referencias-casas/imagens/` (fontes no `ATRIBUICOES.md` de lá). Entram recortadas
na folha de comparação:

- Q15 Russell Lee (FSA), *Filho de meeiro no quarto* (1938). Domínio público. Cômoda de 3 gavetas, pintura
  gasta, puxadores estampados, espelho de harpa, lamparinas, jornais; o baú de viagem ao lado; chapéus em
  pregos. (1, 1b, 5, 6)
- Q5 Pieter de Hooch, *Mãe ao lado do berço* (1659-60). Domínio público. A cama-armário com sanefa de franja
  e cortinas; o berço de vime com almofada vermelha; o esquentador de latão de cabo comprido na parede; a capa
  vermelha no pino; jarro e castiçal na mesa. (1, 3, 4, 5, 7)
- Q10 gravura flamenca, *Interior com cama-armário* (1849), Rijksmuseum. CC0. A caixa de madeira com cornija,
  a boca com o pano caindo, o armário ao lado. (3)
- Q13 Vincent van Gogh, *O quarto* (1888). Domínio público. A tábua de pinos com roupa acima da cama. (5)
- Q20 Gottscho-Schleisner, *Quarto na loja Quackenbush* (1945). Domínio público. Penteadeira com espelho
  redondo, gaveteiro, pufe de franja. (2)

Só olhadas, numa pasta de rascunho em `%TEMP%` que foi apagada; **não entram em imagem nenhuma** (na folha
aparecem como quadro de texto):

- Q8 The Met 57876, *Berço* (1762). CC0. https://commons.wikimedia.org/wiki/File:Cradle_MET_57876.jpg (4)
- Q18 Marjory Collins, *Professora no quarto* (1942). Domínio público.
  https://commons.wikimedia.org/wiki/File:Teacher_in_a_Negro_grammar_school_in_her_bedroom_at_home._8d20236v.jpg (2)

Nenhuma imagem de referência foi copiada para esta pasta.

### Quarto, lote 2

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `bercoDeVime.png` | `bercoDeVime.png` | Berço de vime |
| `closetEmbutido.png` | `closetEmbutido.png` | Closet embutido |
| `criadoMudoModerno.png` | `criadoMudoModerno.png` | Criado-mudo moderno |
| `criadoMudoModernoEspelhado.png` | `criadoMudoModernoEspelhado.png` | Criado-mudo moderno (espelhado) |
| `estradoDeDossel.png` | `estradoDeDossel.png` | Estrado de cama |
| `estradoDeDosselGrande.png` | `estradoDeDosselGrande.png` | Estrado de cama grande |
| `penico.png` | `penico.png` | Penico de louça |
| `penicoDeFerro.png` | `penicoDeFerro.png` | Penico de ferro |

Referências vistas pelo lote (do README de `quarto-lote2`):

Todas do repo, em `docs/design/referencias-casas/imagens/` (fontes no `ATRIBUICOES.md` de lá); abertas e ampliadas
num recorte. Entram recortadas na folha de comparação. Nenhuma foi baixada da internet nem copiada para esta pasta.

- Q4 Jan Steen, *Mulher na toalete* (1655-60), Rijksmuseum. Domínio público. O penico de cobre: barriga baixa e
  larga, lábio grosso virado para fora, a orelha da alça de um lado. (1, 1b: a forma)
- Q20 Gottscho-Schleisner, *Quarto na loja Quackenbush* (1945). Domínio público. O criado-mudo de madeira clara entre
  as camas: caixa de quina viva com o vão aberto embaixo, abajur de pé de louça branca canelada com cúpula de tambor
  e um pratinho em cima. (4, 4b)
- Q24 USDA, *3-Bedroom Farmhouse*, plano 7163 (1964). Domínio público. Os 2 criados-mudos colados na cabeceira; os
  closets como faixas de ~0,4 casa dentro das paredes entre os quartos. (2, 4)
- Q25 USDA, *3-Bedroom Tenant House* (c. 1966). Domínio público. Só texto: "um bom closet em cada quarto". (2)
- Q3 Vittore Carpaccio, *O sonho de Santa Úrsula* (1495). Domínio público. O estrado baixo sob a cama, que começa
  na parede e sobra em volta; a face dele pintada de escuro com ramos de ouro. (3, 3b)
- Q5 Pieter de Hooch, *Mãe ao lado do berço* (1659-60). Domínio público. O cesto de vime fundo, de fiadas deitadas
  e 2 cintas grossas embaixo, a capota coberta por um pano ocre que cai pela frente e a almofada vermelha. (5)
- Q6 *Quarto do Palácio Sagredo* (c. 1720), The Met. CC0. Olhada para o estrado: não tem estrado (a cama vai direto no
  parquete). Não entra na folha.

**Sem referência vista** (dito também na folha): o esmalte agateado do 1b e o lado de dentro de um closet dos anos
50-60 saíram de conhecimento geral do objeto, não de imagem aberta nesta rodada.

### Cozinha, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `bancadaDeCanto.png` | `bancadaDeCanto.png` | Bancada de canto |
| `bancadaModular.png` | `bancadaModular.png` | Bancada de cozinha |
| `bancadaModularB.png` | `bancadaModularB.png` | Bancada de cozinha (B) |
| `caixaDeLenha.png` | `caixaDeLenha.png` | Caixa de lenha |
| `fogaoAGas.png` | `fogaoAGas.png` | Fogão a gás |
| `fogaoALenhaDeFerro.png` | `fogaoALenhaDeFerro.png` | Fogão a lenha de ferro |
| `ilhaDeCozinha.png` | `ilhaDeCozinha.png` | Ilha de cozinha |
| `prateleiraDePratos.png` | `prateleiraDePratos.png` | Prateleira de pratos |

Referências vistas pelo lote (do README de `cozinha-lote1`):

Do repo, em `docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá. Elas entram
recortadas na folha de comparação.
- C3 P. C. van Rijck, *Cozinha com o rico e Lázaro* (1610-20), Rijksmuseum SK-A-868. CC0. 2 fileiras de pratos
  de estanho e jarros na parede, de ponta a ponta. (6)
- C4 D. Teniers II, *Interior de cozinha* (1644), Mauritshuis 260. Domínio público. Prateleira alta de faiança
  azul e branca; guarda-louça ao lado da lareira. (6, 5)
- C7 A. van Ostade, *Cozinha com mãe e filho* (1650). Domínio público. Armário alto de tábua com o jarro de grés
  e o prato de barro em cima e a cornija; banco na frente. (5)
- C10 M. Drolling, *Interior de cozinha* (1815), Louvre. Domínio público. Mesa baixa com bacia (a pia) na parede;
  prateleiras com panelas de cobre penduradas. (4)
- C20 USDA, *Easy-to-build Kitchen Cabinets* (1952). Domínio público. Bancada em linha com gavetas e portas, o
  fogão a lenha com a caixa de lenha colada e a planta do L. (1, 1c, 3, 3b)
- C25 NARA 513406, *Mulher cozinhando* (1920-54). Domínio público. Armários pintados de base, o tampo com a beira
  escura e o fogão a gás branco com os botões na frente. (1, 2)
- C26 Russell Lee, NARA 541190 (1946). Domínio público. Fogão a lenha de ferro com pés, chapa preta, espelho de
  trás com prateleira, panelas; o armário Hoosier. (3, 5)
- C32 Kenney, *Roguelike Indoor Pack*. CC0. Fogão de ferro visto de cima com 4 tampas e o cano até a parede;
  bancada em L. (3, 1c)

Só olhadas, numa pasta de rascunho em `%TEMP%` que foi apagada. **Não entram em imagem nenhuma** (na folha
aparecem como quadro de texto):
- C30 *Kitchen in a Sectional* (2009). CC BY-SA 3.0. https://commons.wikimedia.org/wiki/File:Kitchen_in_a_Sectional.jpg
  Ilha solta paralela à linha da pia; tampo claro com fruteira; base de carvalho; 2 banquetas de assento redondo
  branco e pés de tubo; fogão branco de 4 bocas. (7, 2)
- Winniepix, *Old water pump and stone sink at the bottom of the stairwell*. CC BY 2.0.
  https://commons.wikimedia.org/wiki/File:Old_water_pump_and_stone_sink_at_the_bottom_of_the_stairwell_(52886021414).jpg
  Bloco de pedra com bacia funda, borda grossa e rebaixo para escoar. (4)
- Art Anderson, *Stone Window Sill Sink* (panoramio). CC BY-SA 3.0.
  https://commons.wikimedia.org/wiki/File:Stone_Window_Sill_Sink_-_panoramio.jpg
  Laje de pedra sob a janela, com o escoadouro atravessando a parede; limo na pedra. (4)

Nenhuma imagem de referência foi copiada para esta pasta. Nenhuma página nem imagem trouxe instrução para o agente.

### Cozinha, lote 2

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `aroDeCaca.png` | `aroDeCaca.png` | Aro de caça do teto |
| `barraDePanelas.png` | `barraDePanelas.png` | Barra de panelas |
| `cadeiraDeBebe.png` | `cadeiraDeBebe.png` | Cadeira alta de bebê |
| `cepoDeCortar.png` | `cepoDeCortar.png` | Cepo de cortar |
| `espetoDaLareira.png` | `espetoDaLareira.png` | Espeto da lareira |
| `fogaoVitoriano.png` | `fogaoVitoriano.png` | Fogão vitoriano |
| `fornoDePaoDeParede.png` | `fornoDePaoDeParede.png` | Forno de pão de parede |
| `trempeComPanela.png` | `trempeComPanela.png` | Trempe com panela |

Referências vistas pelo lote (do README de `cozinha-lote2`):

Do repo, em `C:\dev\labirinto\docs\design\referencias-casas\imagens\` (atribuições no `ATRIBUICOES.md` de lá).
Elas entram recortadas na comparação:
- C4 D. Teniers II, *Interior de cozinha* (1644), Mauritshuis 260. Domínio público.
  - O aro de ferro em 3 correntes com o ganso, a galinha e o presunto pendurados pelos pés (6).
  - No fundo, os 3 espetos com aves na boca larga, a pingadeira embaixo, os cães de ferro de ganchos (2).
  - O guarda-louça ao lado da lareira (10).
- C6 I. van Ostade, *Camponês comendo numa cozinha*, Nationalmuseum. Domínio público. O caldeirão na corrente
  sobre o fogo de canto (3).
- C7 A. van Ostade, *Cozinha com mãe e filho* (1650). Domínio público. O armário alto de tábua com o jarro de grés
  e o prato de barro em cima (10).
- C9 J. S. Chardin, *A cozinheira* (1738), NGA. CC0. O cepo alto e claro, de casca escura, com o cutelo cravado
  de viés (4).
- C10 M. Drolling, *Interior de cozinha* (1815), Louvre. Domínio público.
  - As panelas de cobre penduradas pelo cabo em ganchos sob a prateleira, de tamanhos que descem (5).
  - A bacia de parede (9).
- C26 Russell Lee, NARA 541190 (1946). Domínio público. O fogão a lenha de pés, para comparar a altura e o
  tamanho (1).

Baixadas só para olhar, numa pasta nova em `%TEMP%`, apagada no fim. A assinatura JPEG foi conferida em todas.
As de domínio público entram recortadas na comparação (a folha foi gerada antes de apagar):
- C2 P. Aertsen, *Cena de cozinha* (1563), National Trust 493602. Domínio público. A frigideira sobre a trempe à
  esquerda e o cepo redondo baixo (3, 4).
- C27 Russell Lee, *Cozinha de Sam Lontine*, NARA 540363 (1946). Domínio público. A cadeira alta pintada de
  branco, com os pés bem abertos, o encosto de fusos e a bandeja (8).
- *A Habitant Bread Oven, Gaspé*, cartão-postal. Domínio público.
  https://commons.wikimedia.org/wiki/File:A_Habitant_Bread_Oven,_Gaspe.jpg
  A cúpula de barro sobre a base, a boca de tijolo em arco e a brasa dentro (7).
- C1 J. Beuckelaer (1566), Louvre RF 2659. Domínio público. Na cópia baixada o espeto do fundo é pequeno demais
  para recortar; entra só como texto.

Só olhadas, **sem imagem em nenhuma prova** (licença BY-SA; aparecem como quadro de texto):
- C28 *Victorian Range, Sudbury Hall Kitchen* (2015), geograph 4669656. CC BY-SA 2.0.
  https://commons.wikimedia.org/wiki/File:Victorian_Range,_Sudbury_Hall_Kitchen-geograph-4669656.jpg
  O range de ferro grafitado no nicho, ~1,6 m: 2 fornos de portas com dobradiças de aço, a fornalha de grelha no
  meio, a chapa com as bocas, o espelho de azulejo e a prateleira de panelas de cobre em cima (1, 5).
- *Bread oven, Callendar House* (geograph 1843500). CC BY-SA 2.0.
  https://commons.wikimedia.org/wiki/File:Bread_oven,_Callendar_House_(geograph_1843500).jpg
  Apesar do nome, é um fogão de ferro em meia-lua num nicho em arco, com painéis em relevo e panelas de cobre
  (1: a roseta das portas).
- *Bakoven bakkersmuseum*, CC BY-SA 4.0, https://commons.wikimedia.org/wiki/File:Bakoven_bakkersmuseum.jpg e
  *Bread oven, Conand*, CC BY-SA 3.0, https://commons.wikimedia.org/wiki/File:Bread_oven,_Conand.jpg
  O forno de tijolo em casinha própria, e uma abóbada de pedra (7).

- C29 *Tudor kitchen, Hampton Court Palace* (2026). CC BY 4.0.
  https://commons.wikimedia.org/wiki/File:Tudor_kitchen,_Hampton_Court_Palace_-_7.jpg
  O fogo de achas direto no chão do lar, a cinza clara e a placa de ferro no fundo (3: a cinza e as achas).

Sem referência vista: a pá de padeiro e o feixe de gravetos do forno (do costume, não de imagem), a grelha de pés
do espeto e o ferro de engomar do fogão. Nenhuma imagem de referência foi copiada para esta pasta. Nenhuma página
nem imagem trouxe instrução para o agente.

### Banheiro, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `aquecedorDeBanho.png` | `aquecedorDeBanho.png` | Aquecedor de banho |
| `baciaDePes.png` | `baciaDePes.png` | Bacia de louça |
| `baciaDePesDeZinco.png` | `baciaDePesDeZinco.png` | Bacia de zinco |
| `banheiraDePes.png` | `banheiraDePes.png` | Banheira de pés de garra |
| `caixaSanitaria.png` | `caixaSanitaria.png` | Caixa-sanitária |
| `caixaSanitariaAberta.png` | `caixaSanitariaAberta.png` | Caixa-sanitária aberta |
| `latrinaDeBanco.png` | `latrinaDeBanco.png` | Latrina coletiva |
| `piaDeColuna.png` | `piaDeColuna.png` | Pia de coluna |
| `piaDupla.png` | `piaDupla.png` | Bancada de duas cubas |

Referências vistas pelo lote (do README de `banheiro-lote1`):

**Do repo**, em `docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá. Elas entram
recortadas na comparação.
- B12 War Department, *Fort Apache* (1903). Domínio público. As pias vistas de cima (o quadrado, a cuba redonda e
  a seta da torneira) e o canto do aquecedor com o cano de fumaça. (b, f)
- B15 Viollet-le-Duc, latrina de Landsperg. Domínio público. O assento redondo. (e)
- B22 *Codex Manesse* (c. 1310). Domínio público. O caldeirão colado na tina, para a ideia de "o fogo na ponta do
  banho". Não entra na folha. (f)
- B30 P. Harnly (1935-42), NGA. Domínio público. A barra de toalhas e a banheira embutida. (g)
- B33 Standard Sanitary (1903). Sem restrição conhecida. A banheira de pés com os registros na cabeceira, a pia de
  pés oval com 2 registros, a banheira de pés pequena e o toalheiro. (a, b, g, h)
- B34 J. E. Boucher, Mark Twain House, HABS. Domínio público. A bancada de 2 cubas com tampo claro, gabinete de
  madeira almofadado e frascos. (c)
- B36 C. Michelides, Villa Tugendhat. CC0. A louça de 2 cubas e os registros de cruzeta. (c)
- B37 Lmqay, Karlsruhe. CC0. A pia pequena de parede. (b)
- B14 Viollet-le-Duc, latrina de canto. Domínio público. Aberta e não usada: a planta não mostra o banco.

**Baixadas só para olhar e para a comparação**, numa pasta nova em `%TEMP%`. A assinatura PNG/JPEG foi conferida, e
a pasta foi apagada no fim.
- B13 J. L. Mott, *Catálogo G*, p. 22 (NYPL). Domínio público. A planta da banheira de cima: a cabeceira dos
  registros quase quadrada e o pé redondo; 66 x 30 pol. (a)
  https://commons.wikimedia.org/wiki/File:Diagrams_showing_space_required_to_set_%27Imperial%27_baths_(NYPL_b15260162-487336).jpg
- B16 Viollet-le-Duc, *Latrines* fig. 4 (Pierrefonds). Domínio público. O banco L com 5 furos redondos em fila,
  colado na parede comum. (e)
  https://commons.wikimedia.org/wiki/File:Illustration_fig4_6_177.png
- B47 Rijksmuseum BK-1994-89, *Kamergemak*. CC0. A caixa de quina redonda, a tampa estofada e os pés de bolacha. (d)
  https://commons.wikimedia.org/wiki/File:Kamergemak_met_deksel_bekleed_met_stof,_BK-1994-89.jpg
- B49 Daderot, lavatório de Shugborough Hall. Domínio público. O cavalete de mogno torneado, com os pés de patim,
  colado no lavatório, com a toalha no varão. (g)
  https://commons.wikimedia.org/wiki/File:Bath_washstand_-_Shugborough_Hall_-_Staffordshire,_England_-_DSC00083.jpg
- B41 Château de Breteuil, *Baignoire et plan de toilette*. CC BY-SA 4.0. **Não entra em imagem nenhuma** (na
  comparação aparece como quadro de texto). O cilindro de cobre colado na cabeceira da banheira de zinco, a tampa
  em cúpula com botão, a porta redonda da fornalha embaixo, 3 pés curtos e o cano de água para a banheira. (f, h2)
  https://commons.wikimedia.org/wiki/File:Ch%C3%A2teau_de_Breteuil._Baignoire_et_plan_de_toilette.jpg
- B40 Château de Breteuil, *Salle de bain*. CC BY-SA 4.0. **Não entra em imagem nenhuma** (quadro de texto). A bacia
  de pés oval de faiança branca com barra azul e 2 alças, no chão junto da cadeira; o aquecedor na cabeceira. (h, f)
  https://commons.wikimedia.org/wiki/File:Ch%C3%A2teau_de_Breteuil._Salle_de_bain_18e_si%C3%A8cle.jpg

**Sem referência vista:** o cano de fumaça do aquecedor (do pedido) e a tampa com pegador e o feixe de musgo e
palha da latrina (escolha do Claude, para a fileira de furos não repetir). B42 e B43 (caixa-sanitária) não foram
abertos: só se sabe deles pelo .md.

Nenhuma imagem de referência foi copiada para esta pasta. Nenhuma página nem imagem trouxe instrução para o agente.
O desenho não tem pessoa nem nu.

### Banheiro, lote 2

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `baiaDePrivada.png` | `baiaDePrivada.png` | Baia de privada |
| `bancoDeSauna.png` | `bancoDeSauna.png` | Banco de sauna |
| `bancoDeSaunaComBetula.png` | `bancoDeSaunaComBetula.png` | Banco de sauna com bétula |
| `banheiraEmbutida.png` | `banheiraEmbutida.png` | Banheira embutida |
| `espelhoRedondo.png` | `espelhoRedondo.png` | Espelho redondo |
| `espelhoRetangular.png` | `espelhoRetangular.png` | Espelho de moldura entalhada |
| `fogaoDePedras.png` | `fogaoDePedras.png` | Fogão de sauna |
| `latrinaDeParede.png` | `latrinaDeParede.png` | Latrina de castelo |
| `mesaDeBanhoDoBebe.png` | `mesaDeBanhoDoBebe.png` | Mesa de banho do bebê |
| `mictorioDeCalha.png` | `mictorioDeCalha.png` | Mictório de calha |
| `tinaComDossel.png` | `tinaComDossel.png` | Tina com dossel |

Referências vistas pelo lote (do README de `banheiro-lote2`):

**Do repo**, em `docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá. Elas entram
recortadas na comparação.
- **B2 e B3**, USDA, *Planning the Bathroom* (1948). Domínio público. A banheira de parede a parede vista de cima
  (com o ralo reto e o pé redondo) e a "bath table" da fig. 34. (a, i)
- **B12**, War Department, Fort Apache (1903). Domínio público. As 6 baias com divisória de ferro e porta, e o
  mictório de calha com 4 lugares. (d, e)
- **B14 e B15**, Viollet-le-Duc, *Latrines* (fig. 1 e 2). Domínio público. O cubículo no muro, com o assento no
  fundo, e o corredor de ~0,8 m com o assento redondo. (c)
- **B22**, *Codex Manesse*. Domínio público. A tina de aduelas com arco (recortada só na tina e no fogo). (h)
- **B30**, P. Harnly, NGA. Domínio público. O espelho alto de moldura entalhada. (b2)
- **B34**, J. E. Boucher, HABS. Domínio público. A banheira embutida em madeira e o espelho redondo. (a, b)
- **B36**, C. Michelides, Villa Tugendhat. CC0. A banheira de parede a parede em azulejo, o registro de parede com
  a ducha e o espelho comprido. (a, b2)

**Baixadas só para olhar**, numa pasta nova em `%TEMP%`. A assinatura JPEG foi conferida, e a pasta foi apagada no
fim.
- **B29**, *Zlatá Koruna, casa de banhos* (fim do séc. XVIII). Domínio público. Os bancos de suar em degraus, a
  estufa de azulejo e a tina comprida de aduelas, com 3 arcos e forma de barco. Entra na comparação recortada, sem
  as pessoas. (f, h)
  https://commons.wikimedia.org/wiki/File:Zlata_Koruna_Bath.jpg
- **B46**, *Sauna, kiuas ja lauteet*, Helsinki (1952). CC BY 4.0. **Não entra em imagem nenhuma** (aparece como
  quadro de texto). O fogão de tambor com o cesto de pedras, os bancos em 2 degraus de ripas largas, o balde e a
  bétula. (f, f2, g)
  https://commons.wikimedia.org/wiki/File:Sauna,_kiuas_ja_lauteet,_Helsinki,_1952.jpg
- **B31**, J. L. Mott, *Catálogo G*, prancha 1-G (NYPL). Domínio público. As banheiras embutidas em gabinete de
  madeira, de costas na parede. Foi só olhada e não entra na folha. (a)
  https://commons.wikimedia.org/wiki/File:Bath_Room_Interior_by_the_J.L._Mott_Iron_Works_(NYPL_b15260162-487321).jpg

**Sem referência vista:**
- o dossel (B25 tem nus e não foi aberta);
- o lençol que forra a tina;
- o tampo e a bacia da mesa do bebê (B3 só dá a planta);
- o topo da moldura entalhada;
- o papel na baia;
- a palha da latrina.

Nenhuma imagem de referência foi copiada para esta pasta. Nenhuma página nem imagem trouxe instrução para o agente.
O desenho não tem pessoa nem nu.

### Loja, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `armarioVitrine.png` | `armarioVitrine.png` | Armário-vitrine |
| `balancaDeMostrador.png` | `balancaDeMostrador.png` | Balança de mostrador |
| `balcaoVitrine.png` | `balcaoVitrine.png` | Balcão-vitrine |
| `balcaoVitrineB.png` | `balcaoVitrineB.png` | Balcão-vitrine (B) |
| `gaveteiroDeBoticario.png` | `gaveteiroDeBoticario.png` | Gaveteiro de boticário |
| `gondola.png` | `gondola.png` | Gôndola de mercado |
| `gondolaB.png` | `gondolaB.png` | Gôndola de mercado (B) |
| `pontaDeGondola.png` | `pontaDeGondola.png` | Ponta de gôndola |
| `tabuaDeJanela.png` | `tabuaDeJanela.png` | Tábua de janela |
| `vitrineRefrigerada.png` | `vitrineRefrigerada.png` | Vitrine refrigerada |
| `vitrineRefrigeradaB.png` | `vitrineRefrigeradaB.png` | Vitrine refrigerada (B) |

Referências vistas pelo lote (do README de `loja-lote1`):

**Do repo**, em `docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá. Todas abertas com
o Read antes do desenho; entram recortadas na comparação.
- L42 Russell Lee, armazém de Gary (1946), NARA 540841. Domínio público. O balcão-vitrine comprido de vidro com
  moldura escura e as latas dentro. (a)
- L28 Randall's Drug Store (c. 1905). Domínio público. Os balcões-vitrine nas 2 paredes e os armários de vidro do
  chão ao teto. (a, e)
- L40 Unie-maatschappij, Tilburg (1921). Domínio público. A registradora de latão repuxado com o letreiro alto e a
  manivela, na ponta do balcão; a balança de mostrador com o prato ao lado. (b, g)
- L41 Russell Lee, Jarreau (1938). Domínio público. A balança grande de mostrador redondo branco. (g)
- L27 HABS HI-521-12, Honolua Store (2006). Domínio público. As gôndolas baixas cheias, a ponta, a refrigerada no
  fundo. (c, c3, d)
- L11 Willem Steelink, Rijksmuseum RP-P-2019-3370. CC0. O armário-vitrine alto junto da janela. (e)
- L37 Jost Amman, o boticário (1568). Domínio público. O balcão do boticário com os potes; não mostra gavetinhas. (f)
- L35 *Theatrum Sanitatis*, loja de velas (c. 1390). Domínio público. O peitoril largo que é o balcão, as caixas
  redondas empilhadas na ponta, a balança e o pote. (h)
- L02 Gerard Dou, *A mercearia* (1647). Domínio público. O peitoril de tábua com cenouras, o prato e o cesto. (h)
- L01 Petrus Christus (1449), MET. CC0. O peitoril com a balança e as moedas. Aberta, não entra na folha. (h)
- L06 Walker Evans (1936). Domínio público. A fileira de gavetinhas de etiqueta na estante. Aberta, não entra. (f)
- L13 Jelgerhuis, livraria Warnars (1820): **não foi aberta** neste lote.

**Baixadas só para olhar e para a comparação**, numa pasta nova em `%TEMP%`. A assinatura JPEG foi conferida
(`ff d8 ff`), e a pasta foi apagada no fim.
- L29 *Drug store interior* (DPLA, c. 1900). Domínio público. A parede de gavetinhas sob o tampo de mármore com os
  frascos em cima (f); os armários de portas de vidro com as gavetas-vitrine de tampa inclinada embaixo (e); o
  balcão-vitrine de moldura de madeira (a); a registradora no fundo (b).
  https://commons.wikimedia.org/wiki/File:Drug_store_interior_-_DPLA_-_c9d326a03d0e806115665ee1ffd0df7f.jpg
- L30 *Convenience store interior* (7-Eleven, Japão). CC BY-SA 3.0. **Não entra em imagem nenhuma** (quadro de texto
  na comparação). O expositor refrigerado aberto, sem porta, com a calha de luz e o interior branco; a gôndola baixa
  na frente. (d, c)
  https://commons.wikimedia.org/wiki/File:Convenience_store_interior.jpg

**Sem referência vista:** a caixa registradora moderna (L30 e L31 não mostram o caixa de perto; L31 nem foi aberta),
o toldo enrolado da tábua (L35 e L02 não têm toldo), o cartaz da ponta de gôndola, o almofariz e os pacotinhos do
gaveteiro (escolha do Claude). L34, L43 e I1 (gaveteiro de boticário) não foram abertas.

Nenhuma imagem de referência foi copiada para esta pasta. Nenhuma página nem imagem trouxe instrução para o agente.
O desenho não tem pessoa nem nu; a mercadoria não tem marca, logotipo nem texto legível.

### Loja, lote 2

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `almofarizDeChao.png` | `almofarizDeChao.png` | Almofariz de bronze |
| `balcaoDeSoda.png` | `balcaoDeSoda.png` | Balcão de soda |
| `banquetaDeSoda.png` | `banquetaDeSoda.png` | Banqueta de lanchonete |
| `banquetaDeSodaMadeira.png` | `banquetaDeSodaMadeira.png` | Banqueta de palhinha |
| `engradados.png` | `engradados.png` | Engradados |
| `escadaDeTrilho.png` | `escadaDeTrilho.png` | Escada de trilho |
| `escrivaninhaAlta.png` | `escrivaninhaAlta.png` | Escrivaninha do caixeiro |
| `expositorGiratorio.png` | `expositorGiratorio.png` | Expositor de cartões |
| `fatiador.png` | `fatiador.png` | Fatiador de frios |
| `geladeiraDePortaDeVidro.png` | `geladeiraDePortaDeVidro.png` | Geladeira de porta de vidro |
| `pontaDeBalcaoVitrineLeste.png` | `pontaDeBalcaoVitrineLeste.png` | Ponta do balcão-vitrine (leste) |
| `pontaDeBalcaoVitrineOeste.png` | `pontaDeBalcaoVitrineOeste.png` | Ponta do balcão-vitrine (oeste) |
| `pontaDeVitrineRefrigeradaLeste.png` | `pontaDeVitrineRefrigeradaLeste.png` | Ponta da vitrine refrigerada (leste) |
| `pontaDeVitrineRefrigeradaOeste.png` | `pontaDeVitrineRefrigeradaOeste.png` | Ponta da vitrine refrigerada (oeste) |
| `varaDePendurar.png` | `varaDePendurar.png` | Vara de pendurar |

Referências vistas pelo lote (do README de `loja-lote2`):

**Do repo**, em `docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá. Todas foram abertas
com o Read antes do desenho e entram recortadas na comparação.
- L28 Randall's Drug Store (c. 1905). Domínio público. A ponta da fila de balcões, com o consolo entalhado e a quina.
  (a)
- L42 Russell Lee, Gary (1946), NARA 540841. Domínio público. O balcão-vitrine. (a)
- L27 HABS HI-521-12, Honolua Store (2006). Domínio público. O painel lateral da refrigerada e as geladeiras de porta
  de vidro ao fundo, vistas de longe. (a3, j)
- L13 Jelgerhuis, livraria Warnars (1820), Rijksmuseum SK-A-662. Domínio público. A escrivaninha alta inclinada com o
  caixeiro no banquinho alto, perto da janela, e as escadas encostadas. (b, i)
- L41 Russell Lee, Jarreau (1938). Domínio público. O fatiador de manivela com a bandeja canelada e o salame. (f)
- L35 *Theatrum Sanitatis*, loja de velas (c. 1390). Domínio público. A vara sob o arco com os pares de velas e as
  bolsas vermelhas. (h)
- L02 Gerard Dou, *A mercearia* (1647). Domínio público. O presunto e a trança de cebolas pendurados. (h)

**Baixadas só para olhar e para a comparação**, numa pasta nova em `%TEMP%`. A assinatura JPEG foi conferida
(`ff d8 ff`; a 1ª tentativa da L45 voltou HTML e foi refeita com o nome certo), e a pasta foi **apagada** no fim.
- L29 *Drug store interior* (DPLA, c. 1900). Domínio público. O balcão de soda de mármore com as compoteiras, os copos e
  os banquinhos de palhinha; as torneiras na fonte da parede. (c, c3)
  https://commons.wikimedia.org/wiki/File:Drug_store_interior_-_DPLA_-_c9d326a03d0e806115665ee1ffd0df7f.jpg
- L45 Russell Lee, *Woman waiting for groceries*, Jarreau (1938). Domínio público. Os engradados de refrigerante
  empilhados com o barril e os sacos na ponta do balcão; os lampiões pendurados de um fio; as correias. (e, h)
  https://commons.wikimedia.org/wiki/File:Woman_waiting_for_groceries_in_general_store._Jarreau,_Louisiana,_October_1938_crop.jpg
- L43 Jan Luyken (1683), Rijksmuseum RP-P-OB-44.194. CC0. O almofariz de bronze de boca larga e cintas sobre o cepo
  quadrado. (g)
- L14 Jelgerhuis, *Stoockhuys* (1817), Rijksmuseum SK-A-2714. Domínio público. O almofariz escuro sobre o cepo redondo,
  no chão, com o pilão saindo. (g)
- L26 HABS HI-521-10, Honolua Store (2006). Domínio público. A escada pendurada no cano do teto com as rodinhas; o
  giratório de cartões perto da janela. (i, d)
- L31 Casey's, Farragut. CC BY 4.0. **Não entra em imagem** (é quadro de texto na comparação). A torre de cabos e
  óculos com chapéu. (d)
- L44, van den Eeckhout, Rijksmuseum RP-P-1911-443. CC0. **Foi baixada, mas não foi aberta.**

**Sem referência vista:**
- o banquinho de vinil e cromo dos anos 1950;
- a barra de bicos no próprio balcão, a misturadeira e a frente esmaltada do balcão de soda;
- a palha e o caixote de vinho dos engradados;
- o tampo, a caixa e o letreiro da geladeira (L27 só mostra a geladeira de longe);
- a janela de acrílico da ponta refrigerada.

Não foram abertas: L19, L32 (escrivaninha inclinada), L34 (BY-SA, almofariz no U), L10 (vara) e L30.

Nenhuma página nem imagem trouxe instrução para o agente. O desenho não tem pessoa nem nu. Nem a mercadoria, nem o
letreiro, nem os cartões, nem a marca do engradado têm texto legível, marca ou logotipo: L45 mostra "Dr Pepper"
estampado no engradado, e aqui ficou só uma mancha de tinta gasta.

### Adega, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `barrilMesa.png` | `barrilMesa.png` | Barril-mesa |
| `barrisEmDuasCamadas.png` | `barrisEmDuasCamadas.png` | Barris em duas camadas |
| `cadeiraDeBarril.png` | `cadeiraDeBarril.png` | Cadeira de barril |
| `cestoDeGarrafas.png` | `cestoDeGarrafas.png` | Cesto de garrafas |
| `garrafeira.png` | `garrafeira.png` | Garrafeira |
| `garrafeiraB.png` | `garrafeiraB.png` | Garrafeira (B) |
| `garrafeiraDupla.png` | `garrafeiraDupla.png` | Garrafeira dupla |
| `prensaDeVara.png` | `prensaDeVara.png` | Prensa de vara |

Referências vistas pelo lote (do README de `adega-lote1`):

**Do repo**, em `docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá. Todas abertas com
o Read antes do desenho; entram recortadas na comparação.
- A18 Thomas A. Picken, *The Lagar or Wine Press* (c. 1843), BNP. Domínio público. (c)
- A16 Anônimo, *Weinprobe* (séc. XIX). Domínio público. (c, a mesa comprida não foi desenhada)
- A01 Cibo/Cocharelli, *Tratado dos Vícios*, BL Add MS 27695 f.14 (fim do séc. XIV). CC0. (d)
- A17 *Cellar view of Anheuser-Busch* (c. 1880). Domínio público. (d)
- A13 Eduard von Grützner, *Besuch im Weinkeller* (1906). Domínio público. (e)
- F04 Sam Hood, adega da Buring, Sydney (1947), SLNSW 13805. Domínio público. (e, e2)
- A06 Eduard von Grützner, *Im Klosterkeller* (1878). Domínio público. (f)
- F02 Jebulon, *Amphoras storage Herculaneum* (2015). CC0. (g)
- P1 August Orth, *Palais Strousberg, Kellergeschoss* (1896). Domínio público. As baias da sala 16. (a, b)
- **Não abertas neste lote:** A04 Dou, A05 Apiarius, A07 CHS (as do repo que não se aplicam ao lote 1).

**Baixadas só para olhar e para a comparação**, numa pasta nova em `%TEMP%` (assinatura JPEG `ff d8 ff` conferida);
a pasta foi apagada no fim.
- *Norton Priory wine bins* (2010), Peter I. Vardy. Domínio público. As baias de tijolo em cruz. (a, b)
  https://commons.wikimedia.org/wiki/File:Norton_Priory_wine_bins.jpg
- *Wine bottles in a rack*, Jon Sullivan. Domínio público. A garrafa deitada com o gargalo para fora. Na comparação
  entra **recortada sem o rótulo** (o rótulo tem marca real legível). (a)
  https://commons.wikimedia.org/wiki/File:Wine_bottles_in_a_rack.jpg
- *WineRack.JPG*. CC0. A grade vazia: a garrafa deita de frente para trás, eixo perpendicular à parede. (b)
  https://commons.wikimedia.org/wiki/File:WineRack.JPG

**Sem referência vista:** D1 e D2 (Dyson Logos, só link no .md; a garrafeira dupla e a de parede de cima) não foram
abertos: a folha diz isso num quadro de texto. A gaiola de ripas da prensa, a tina com bica, a vela no barril e o
assento estofado visto de cima são escolha do Claude.

Nenhuma imagem de referência foi copiada para esta pasta. Nenhuma página nem imagem trouxe instrução para o agente.
O desenho não tem pessoa nem nu; garrafas e barris não têm rótulo legível nem marca (só papel em branco manchado e
risco de giz).

### Adega, lote 2

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `barrilNoCavaleteNS.png` | `barrilNoCavaleteNS.png` | Barril no cavalete (de frente) |
| `escadaDePedra.png` | `escadaDePedra.png` | Escada de pedra de porão |
| `garrafeiraC.png` | `garrafeiraC.png` | Garrafeira (C) |
| `moinhoDeMalte.png` | `moinhoDeMalte.png` | Moinho de malte |
| `nichoDeCopos.png` | `nichoDeCopos.png` | Nicho de copos |
| `suporteDeFunis.png` | `suporteDeFunis.png` | Suporte de funis do teto |

Referências vistas pelo lote (do README de `adega-lote2`):

**Do repo**, em `docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá. Todas foram abertas
com o Read antes do desenho e entram recortadas na comparação:
- F02 Jebulon, *Amphoras storage Herculaneum* (2015). CC0. (g2, g2b: as ânforas, os berços e a madeira)
- A01 Cibo/Cocharelli, *Tratado dos Vícios*, BL Add MS 27695 f.14 (fim do séc. XIV). CC0. (j: o nicho com os copos)
- A04 Gerrit Dou, *A adega* (1660). Domínio público. (l: o barril no calço e a torneira; j: o nicho ao fundo). Vista,
  mas não entra na comparação, porque o recorte pegaria as pessoas.
- A06 Eduard von Grützner, *Im Klosterkeller* (1878). Domínio público. (l: o barril no berço, de cabeça para o
  corredor)
- A13 Eduard von Grützner, *Besuch im Weinkeller* (1906). Domínio público. (k: a escada reta de costas na parede)
- P1 August Orth, *Palais Strousberg, Kellergeschoss* (1896). Domínio público. (a3: as baias)

**Baixadas só para olhar e para a comparação**, numa pasta nova em `%TEMP%` (assinatura JPEG `ff d8 ff` conferida).
A pasta foi apagada no fim. Os recortes da folha não têm pessoa:
- A10 Johann Michael Neder, *Weinausschenkerin im Kellergewölbe* (1857). Domínio público. (h: o suporte do teto com
  funis, jarro vidrado verde, caneca e jarro escuro; j: os nichos altos em arco)
  https://commons.wikimedia.org/wiki/File:Michael_Neder_Weinausschenkerin_im_Kellergew%C3%B6lbe.jpg
- A21 Léon Frédéric, *A velha cervejaria* (1895). Domínio público. (i: o moinho, com a moega em funil, a armação de
  ferro de pernas abertas, o volante e a saída para o saco)
  https://commons.wikimedia.org/wiki/File:L%C3%A9on_Fr%C3%A9d%C3%A9ric_-_The_Old_Brewery.jpg
- A09 Hermann Kern, *In the Wine Cellar* (1902). Domínio público. (l: o barril de cabeça para a frente, no cavalete
  alto; h: o funil de lata de bico comprido)
  https://commons.wikimedia.org/wiki/File:Hermann_Kern_-_In_the_Wine_Cellar.jpg

**Sem referência vista:**
- **Escada vista de cima:** nenhuma referência mostra a escada de cima. D1, D2 e D4 (Dyson Logos) só têm link no .md
  e não foram abertos. A folha diz isso num quadro de texto. O gasto, o musgo, o meio-fio e as lajes são escolha do
  Claude.
- **Moega de madeira:** na A21 a moega é escura, e não dá para saber se é de madeira ou de chapa. A de tábuas segue o
  pedido.
- **Funis de cobre:** os da A10 e da A09 são de lata ou estanho. O cobre segue o pedido, e a concha de pau e a caneca
  são escolha do Claude.

Nenhuma imagem de referência foi copiada para esta pasta. Nenhuma página nem imagem trouxe instrução para o agente.
O desenho não tem pessoa nem nu, e nada tem rótulo legível nem marca: os rótulos são papel em branco manchado e o
risco de giz.

### Oficina, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `bancaDeCarpinteiro.png` | `bancaDeCarpinteiro.png` | Banca de carpinteiro |
| `bancaDeCarpinteiroB.png` | `bancaDeCarpinteiroB.png` | Banca de carpinteiro (B) |
| `carrinhoDeFerramentas.png` | `carrinhoDeFerramentas.png` | Carrinho de ferramentas |
| `escaninhoDeBarras.png` | `escaninhoDeBarras.png` | Escaninho de barras |
| `furadeiraDeColuna.png` | `furadeiraDeColuna.png` | Furadeira de coluna |
| `morsaDePoste.png` | `morsaDePoste.png` | Morsa de poste |
| `painelDeCarpinteiro.png` | `painelDeCarpinteiro.png` | Painel de ferramentas de carpinteiro |
| `painelDeFerreiro.png` | `painelDeFerreiro.png` | Painel de ferraduras e tenazes |
| `suporteDeTenazes.png` | `suporteDeTenazes.png` | Suporte de tenazes |
| `tabuasEncostadas.png` | `tabuasEncostadas.png` | Tábuas encostadas |
| `tornoDeVolante.png` | `tornoDeVolante.png` | Torno de pedal |

Referências vistas pelo lote (do README de `oficina-lote1`):

Todas são do repo, em `docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá. Todas foram abertas com o Read antes do desenho, e todas entram recortadas na comparação.
- **F02** Jack Boucher, HABS NJ-52, Farley Blacksmith Shop (1960). Domínio público. As centenas de ferraduras penduradas nas vigas, a furadeira de manivela no meio, a bigorna no cepo e o barril. (a, d)
- **F03** Nathaniel Ewan, HABS NJ-264, Matlack (1936). Domínio público. As tenazes encostadas na forja de canto, a bigorna no toco. (i)
- **F06** HAER NE-8-30, Nebraska City. Domínio público. A morsa de perna presa no pé da banca na frente da forja, a furadeira de coluna na ponta da banca, a banca de gavetas. (b, d)
- **F07** HABS NY-5418-F, Dominy, carpintaria (1940). Domínio público. A banca comprida de tampo grosso sob a janela, a morsa de frente com o fuso de madeira, as ferramentas na parede dos 2 lados da janela, os retalhos de pé debaixo da banca. (a2, f, g)
- **F08** HABS NY-5418-G, Dominy, relojoaria (1940). Domínio público. Os formões em fileiras de suportes na parede, o torno sobre a banca com o volante grande embaixo. (a2, c)
- **A01** Bulloz / Encyclopédie, *Atelier du menuisier en meubles*. CC0. A banca grande do meio, as tábuas encostadas nas paredes. Não mostra torno. (f, g)
- **A14** Jost Amman, *Der Schlosser* (1568). Domínio público. As chaves e as ferragens penduradas acima da banca, a forja e a bigorna no cepo. (a, i)
- **G3** Whitehead Studios, Thorne Garage (c. 1950), SLQ. Domínio público. O carrinho de 2 bandejas de rodas solto perto dos carros. (h)
- **Abertas e não usadas:** a Fugal (planta), a Khunrath, a Bruegel e a Decker (o tear de A08 serviu só para a medida do tear).

**Sem referência vista:**
- o escaninho de barras (F11 só está descrita no .md);
- o suporte de barras do teto (não feito);
- a forma exata das 4 bocas de tenaz e do arco de pua (desenho do Claude pelo que se sabe da ferramenta);
- a lata de parafusos e o pano do carrinho.

Nada foi baixado de fora: nenhuma pasta em `%TEMP%` foi usada para referência. Nenhuma página nem imagem trouxe instrução para o agente. O desenho não tem pessoa nem nu, e as ferramentas não têm marca nem texto legível.

### Oficina, lote 2

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `cavaleteDeRasparCouro.png` | `cavaleteDeRasparCouro.png` | Cavalete de raspar couro |
| `eixoDeTransmissao.png` | `eixoDeTransmissao.png` | Eixo de transmissão |
| `estanteDePneus.png` | `estanteDePneus.png` | Estante de pneus |
| `fornalhaDeAlquimista.png` | `fornalhaDeAlquimista.png` | Fornalha de alquimista |
| `fornoDeOleiro.png` | `fornoDeOleiro.png` | Forno de oleiro |
| `guinchoDeMotor.png` | `guinchoDeMotor.png` | Guincho de motor |
| `pilhaDePneus.png` | `pilhaDePneus.png` | Pilha de pneus |
| `rodaDeOleiro.png` | `rodaDeOleiro.png` | Roda de oleiro |
| `suporteDeBarrasDoTeto.png` | `suporteDeBarrasDoTeto.png` | Suporte de barras do teto |
| `tearGrande.png` | `tearGrande.png` | Tear grande |

Referências vistas pelo lote (do README de `oficina-lote2`):

Todas foram abertas com o Read antes do desenho e entram recortadas na `prova/oficina-lote2-comparacao.png`.

**Do repo** (`docs/design/referencias-casas/imagens/`, com as fontes no `ATRIBUICOES.md` de lá):
- **A08** Cornelis Decker, *Weverswerkplaats* (1659), Rijksmuseum. Domínio público. (a)
- **A09** Philip Galle segundo Bruegel, *O alquimista* (c. 1558), NGA. CC0. (d)
- **A11** Vredeman de Vries para Khunrath, o laboratório (1595). Domínio público. (d)
- **G3** Whitehead Studios, Thorne Garage (c. 1950), SLQ. Domínio público. (h)

**Baixadas do Wikimedia Commons**, em miniatura pela API, numa pasta nova e vazia em `%TEMP%`. A assinatura JPEG (FF D8) foi conferida em cada uma, e a pasta foi apagada no fim.
- **F10** HABS WIS,59-HOWGR,1-8, Ferdinand Schulz Shop, *Interior of wheelwright shop*. Domínio público. (e)
- **F11** HABS WIS,59-HOWGR,1-7, idem, *Interior of blacksmith shop*. Domínio público. (j)
- **A12** Christoph Weigel, *Der Lederer* (1698), Deutsche Fotothek. Domínio público. (i)
- **G4** Visitor7, *Master Mechanics Garage-1.jpg* (2013). **CC BY-SA 3.0**: entra só na folha de comparação, com o crédito. (f, g)
- **USNM** *History of Inventions USNM 48 Potter's Wheel.jpg* (United States National Museum, 1922). Domínio público. (b)
- **PSM** *PSM V40 D178 Kick wheel for clay pottery spinning.jpg* (Popular Science Monthly, 1891). Domínio público. (b)
- **HABS PA-5381-18** Moravian Pottery and Tile Works, *Interior, second floor, showing tops of kilns*. Domínio público. (c)
- **Aberta e não usada:** *Master Mechanics Garage-2.jpg* (CC BY-SA 3.0): só prateleiras de peças.

**Não vistas:**
- D1 (Dyson Logos, a oficina do oleiro) não foi aberta: o lugar da roda e do forno sai do texto do .md;
- o elevador de 2 colunas: nenhuma referência.

**O que a F11 mostra a mais:** o escaninho de barras de lá é um **pombal de madeira em grade funda**. O lote 1 desenhou o OF5 como suportes de ferro em degraus, sem ter visto a F11. É **PALPITE** de revisão do lote 1, não feito aqui.

Nenhuma página nem imagem trouxe instrução para o agente. O desenho não tem pessoa nem nu, os pneus não têm letra nem marca, e o motor não tem marca.

### Marinha, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `torreDeComunicacoes.png` | `torreDeComunicacoes.png` | Torre de comunicações |
| `torrePequenaDeSinal.png` | `torrePequenaDeSinal.png` | Torre de comunicações pequena |
| `mastroDeAntena.png` | `mastroDeAntena.png` | Mastro de antena com estais |
| `casaDeRadio.png` | `casaDeRadio.png` | Casa de rádio |
| `posteDeFio.png` | `posteDeFio.png` | Poste de fio |
| `carretelDeCabo.png` | `carretelDeCabo.png` | Carretel de cabo |
| `caixaDeJuncao.png` | `caixaDeJuncao.png` | Caixa de junção |
| `painelComunicador.png` | `painelComunicador.png` | Painel comunicador |
| `mesaDeComunicacoes.png` | `mesaDeComunicacoes.png` | Mesa de comunicações |
| `painelDeBotoes.png` | `painelDeBotoes.png` | Painel de botões |
| `mapaComLuzes.png` | `mapaComLuzes.png` | Mapa de parede com luzes |
| `lanternaDeSinais.png` | `lanternaDeSinais.png` | Lanterna de sinais |
| `altoFalanteNoPoste.png` | `altoFalanteNoPoste.png` | Alto-falante no poste |
| `fioEsticado.png` | `fioEsticado.png` | Fio esticado |
| `fioNoChao.png` | `fioNoChao.png` | Fio no chão |
| `boiaDeSinal.png` | `boiaDeSinal.png` | Boia de sinal |
| `pratoDeSinal.png` | `pratoDeSinal.png` | Prato de sinal |
| `mastroComBandeiraDaMarinha.png` | `mastroComBandeiraDaMarinha.png` | Mastro com bandeira da Marinha |

Referências vistas pelo lote (do README de `marinha-lote1`):

Só para olhar a forma e a proporção. Nenhuma imagem foi copiada, recortada nem usada como textura.

- Lanterna de sinais (tambor, venezianas, alavanca, garfo): Wikimedia Commons, "US Navy 020623-N-5329L-007 Signalman 2nd Class ... USS Raven (MHC 61)", U.S. Navy, domínio público; "170619-N-PO203-050 (35482527691)", Office of Naval Research, CC BY 2.0.
- Boia de sinal (corpo achatado, gaiola que afunila, sino, luz no alto): Wikimedia Commons, "NS-01156 - Bell Buoy (52213322526)" e "NS-01152 - Bell Buoy (52213340428)", Dennis G. Jarvis, CC BY-SA 2.0.
- Mesa e painel comunicador (mostradores, chaves, fones, manipulador): Wikimedia Commons, "Telefunken ship radio room 1919", Rupert Stanley, domínio público; "Marconi spark transmitter on SS Minnetonka 1902", H. C. Marillier, domínio público.
- Caixa de junção (bornes, fios, tampa de abrir): Wikimedia Commons, "Eldre utvendig koblingsskap for strøminntak", Fredrik Lindseth, CC BY-SA 4.0; "002 2012 03 08 Stromerzeugung und Transport", Friedrich Haag, CC BY-SA 4.0.
- Carretel (rodas em pé, voltas do cabo, calços): Wikimedia Commons, "Construction site with large wooden cable drums ...", Profpcde, CC0.
- Mapa com luzes (parede com rota e marcas): Wikimedia Commons, "No 11 Fighter Group's Operations Room, Uxbridge (1943)", Charles Cundall, domínio público. O mapa desenhado é inventado.
- Casa de rádio: Wikimedia Commons, "Isfjord radio on Svalbard seen from west", CC BY-SA 2.5.
- Torre e mastro: Wikipedia, "Lattice tower" e "Radio masts and towers" (texto CC BY-SA): torre em pé sozinha, pés que afunilam, faixas alternadas; mastro preso por estais com isoladores.
- Poste de fio: tamanho da travessa e distância entre os pinos por descrição de linha aberta (travessa de 6 pés com pinos dos dois lados do poste), Wikipedia "Utility pole".
- Alto-falante no poste: sem imagem consultada; forma comum de corneta.

### Cassino, lote 1

| Arquivo no app | Arquivo do estúdio | Nome no painel |
|---|---|---|
| `cacaNiquelAntigo.png` | `cacaNiquelAntigo.png` | Caça-níquel antigo |
| `cacaNiquelModerno.png` | `cacaNiquelModerno.png` | Caça-níquel moderno |
| `cacaNiquelPirata.png` | `cacaNiquelPirata.png` | Caça-níquel pirata |
| `ilhaDeCacaNiqueis.png` | `ilhaDeCacaNiqueis.png` | Ilha de caça-níqueis |
| `maquinaDePachinko.png` | `maquinaDePachinko.png` | Máquina de pachinko |
| `fileiraDePachinko.png` | `fileiraDePachinko.png` | Fileira de pachinko |
| `painelDeKeno.png` | `painelDeKeno.png` | Painel de keno |
| `globoDeBingo.png` | `globoDeBingo.png` | Globo de bingo |
| `mesaDoCantador.png` | `mesaDoCantador.png` | Mesa do cantador |
| `painelDeBingo.png` | `painelDeBingo.png` | Painel de números do bingo |
| `mesaDePoquer.png` | `mesaDePoquer.png` | Mesa de pôquer |
| `mesaDeVinteEUm.png` | `mesaDeVinteEUm.png` | Mesa de vinte e um |
| `mesaDeRoleta.png` | `mesaDeRoleta.png` | Mesa de roleta |
| `mesaDeDados.png` | `mesaDeDados.png` | Mesa de dados |
| `mesaDeBacara.png` | `mesaDeBacara.png` | Mesa de bacará |
| `rodaDaFortuna.png` | `rodaDaFortuna.png` | Roda da fortuna |
| `balcaoDeFichas.png` | `balcaoDeFichas.png` | Balcão de fichas |
| `torreDeFichas.png` | `torreDeFichas.png` | Torre de fichas |
| `cadeiraDoCrupie.png` | `cadeiraDoCrupie.png` | Cadeira do crupiê |
| `banquetaAlta.png` | `banquetaAlta.png` | Banqueta alta |
| `cordaoDeVeludo.png` | `cordaoDeVeludo.png` | Cordão de veludo |
| `letreiroDeNeon.png` | `letreiroDeNeon.png` | Letreiro de néon |
| `tapeteDeCassino.png` | `tapeteDeCassino.png` | Tapete de cassino |

Referências vistas pelo lote (do README de `cassino-lote1`):

Só medida e descrição da forma, lidas em texto. Nenhuma imagem foi copiada, recortada nem usada como textura. Marcas, temas e nomes de máquina reais ficaram de fora.

- Caça-níquel moderno (cerca de 76 cm de fundo e 188 cm de alto): dimensions.com, "Casino Slot Machines"; largura de 26 a 27,75 polegadas: patente US 7985139.
- Caça-níquel antigo com alavanca (cerca de 40 x 38 x 61 cm e 50 x 30 x 36 cm): catálogo de leilão Morphy Auctions, máquinas de três rolos do começo do século XX.
- Pachinko (gabinete avulso de cerca de 69 x 86 x 28 cm com a moldura): anúncio de loja de colecionáveis. A medida oficial não foi achada.
- Mesa de pôquer oval (92 a 104 x 44 polegadas): guia de tamanho de loja. Fonte fraca.
- Vinte e um (210 x 110 cm) e roleta (265 x 145 cm): fabricante Royal Casino Company.
- Mesa de dados (12 a 14 pés): regulamento de jogos de New Jersey, biblioteca do estado.
- Bacará (2.800 a 3.200 x 1.600 a 1.800 mm): fabricante de mesas em Macau.
- Roda da fortuna (cinco pés de diâmetro no mínimo, 54 casas): N.J.A.C. 13:69E-1.13.
- Globo de bingo de mesa (18 x 16 x 21 polegadas): ficha de loja.
- Pedestal do cordão (90 cm de alto, base de 32 cm, corda de 1,5 m): ficha de loja.

As mesas foram arredondadas para cima na meia casa (cerca de 30% de folga) para as cartas e as fichas lerem no mapa.
