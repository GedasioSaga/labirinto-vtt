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
