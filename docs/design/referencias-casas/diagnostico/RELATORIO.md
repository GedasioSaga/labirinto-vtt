# Diagnóstico: objetos em lugares estranhos (19/12/2026, 23:35)

Queixa do dono (voz, 19/12): "os objetos ficam em lugares estranhos, alguns parecem até ficar dentro da parede. É como se você não visse onde tinha colocado."
Só leitura do app. Nenhum arquivo fora desta pasta mudou.

## 1. Como a mobília é posta hoje

Quem põe: `regras/interior/aplicar.ts:77` (`mobiliarSala`) → `gradeDaSala` → `arranjarNaSala` (Casa inteira ou modelo) → `pecaNoMundo` → `Prop`.

- **A sala vira casas inteiras.** O quadro começa no canto da caixa da sala e tem `floor(largura/64)` colunas (`gradeDaSala.ts:733-736`). Numa sala de 31,25 x 15,13 casas sobra uma tira de 0,25 e 0,13 casa a leste e ao sul que nenhuma peça usa.
- **A parede é a borda da casa.** Cada casa guarda `barra`/`encosto` por lado (bits). A parede de dentro só conta quando corta o segmento entre os centros de duas casas vizinhas (`gradeDaSala.ts:368-393`). Espessura não existe nessa conta.
- **A peça "encosta" na borda do bloco.** O bloco é `ceil` da pegada (`colocacao.ts:87-90`). A pegada abraça um lado do bloco (`retanguloNoQuadro`, `colocacao.ts:310-320`), então a beira de trás cai exatamente no EIXO da parede. `pecaNoMundo` (`colocacao.ts:369-376`) devolve centro, giro e `tamanhoPadrao`. Nada lê a espessura da parede: em `regras/interior/`, `thickness` só aparece em `planta/paredes.ts`, que copia o estilo da parede nova, e não no arranjo.
- **Colisão e porta, por casa.** `cabe` (`colocacao.ts:130-139`) proíbe casa ocupada, casa reservada da faixa da porta (`faixaLivre.ts`, 1 a 3 casas na frente) e casa de outra peça. Há também a ligação porta a porta (`tudoLigado`). Não há conta de arco de folha nem de sobreposição de retângulos reais, fora o `semSobrepor` do desvio.
- **Casa inteira.** `dividirEmZonas` (`zonas.ts:322-351`) corta a sala em faixas por ÁREA a partir da porta principal. Não olha as paredes de dentro que o mestre desenhou. `casaInteiraServe` (`casaInteira.ts:38-40`) só recusa sala com sub-sala, não sala com paredes de dentro.
- **Tamanho do rótulo x desenho.** O rótulo (`TAMANHO_EM_CASAS`, `lib/doMobilia/catalogo.ts:77-89`, mais as peças novas) é o mesmo `width/height` do `Prop`, e o desenho é esticado até ele (`pixi/rasterDosMoveis.ts:146-151`). Logo, rótulo e pegada BATEM. O que passa da pegada é a sombra projetada e, na vista 3/4, a altura (`limites` da imagem). Nada disso entra no arranjo. Pegadas pequenas por desenho: cadeira 0,5x0,5 e estante de livros 2x0,5 (`lib/mobilia/pecasNovas.ts:244`), por isso "pontinha" e "faixa fina".
- **Ordem de desenho no editor.** Objetos vão por cima das paredes: `wallsGraphics` em `lib/camadas/ordem.ts:107`, `propsContainer` em `:113`. A peça rente ao eixo cobre metade da parede, e a sombra cobre o resto.

## 2. Medição (`conferir-objetos.cjs`)

O script lê o contorno real de cada objeto (centro, largura x altura, `rotation` em volta do centro) e acusa: dentro da parede (> 1,5 px no corpo), cruza, na porta (quadrado de 1 folha nos 2 lados), sobre outro (> 2 px, sem os de cima da mesa), fora de sala, vaza, solto no meio, e quase encostado (folga de 0,1 a 0,9 casa até a parede paralela).

A espessura tem dois modos:
- a do arquivo: linha de 1/2/3 px, ou material de 12/20/32 px + 1,25 de contorno;
- `--parede-mt`: toda parede vale como madeira média, 20 px + 1,25 de contorno = 11,25 px de cada lado.

Mapas de prova: `--gerar` empacota o arranjo DE VERDADE com o esbuild do repo. São 8 salas sorteadas por modelo (quarto, taverna, depósito, loja, cozinha, sala) e as salas 31x15, 13x19 e 14x10 com Casa inteira, taverna, depósito e quarto. Total: 1.129 objetos em 10 mapas.

| Conjunto | Objetos | Dentro da parede | Cruza | Na porta | Sobre outro | Solto | Quase encostado |
|---|---|---|---|---|---|---|---|
| Prova, parede do arquivo (linha de 2 px) | 1.129 | 0 (602 rentes ao eixo, 1 px) | 0 | 0 | 0 | 10 | 93 |
| Prova, `--parede-mt` | 1.129 | **537 (11,25 px = 0,18 casa cada)** | 0 | 0 | 0 | 10 | 120 |
| Esgoto grande, parede do arquivo | 78 | 0 | 1 | 1 | 2 | 3 | 21 |
| Esgoto grande, `--parede-mt` | 78 | 13 | 0 | 1 | 2 | 3 | 30 |
| Esgoto fatia, parede do arquivo | 48 | 0 | 1 | 0 | 2 | 2 | 12 |
| Vila Tasmaturi (dado do app do dono, só lido) | 268 | 0 | 1 | 1 | 16 | 4 | 91 |
| Castelo: Dentro (dado do dono, 228 de 240 paredes com material) | 285 | 30 | 1 | 0 | 46 | 64 | 116 |

O que os números dizem:
- O arranjo nunca põe peça na porta nem sobre outra: 0 nas 1.129. Os acertos dos mapas do dono vêm de peça posta à mão ou de outra ferramenta (PALPITE: não dá para saber pelo arquivo quem pôs).
- Toda peça "de parede" fica com a beira de trás no eixo: 602 de 1.129. Com parede de madeira (MT), 537 entram 0,18 casa no corpo da parede.
- O "quase encostado" vem de duas fontes:
  - a sala que não tem tamanho inteiro em casas: as 10 salas mobiliadas da Vila, todas (31,25x15,13; 12,66x19,22...);
  - assento e peça pequena centrados num bloco de 1 casa perto da parede (banqueta e cadeira a 15 ou 31 px, prateleira de potes a 15 px).

Os 5 piores, com coordenadas em px de mundo e grade de 64:
1. Esgoto grande: `arquibancadaDePedra` 384x96 no centro (1536, 1267,2), casa (24; 19,8). Entra 35 px (0,55 casa) na zona da porta.
2. Esgoto grande: `feixeDeCanos` 256x64 em (2368; 2982,4), casa (37; 46,6). Cruza a parede em 6,4 px. A `manivelaDeValvula` em (2240; 2931,2) fica 12,8 px por cima dele.
3. Vila: `arcoDoPortao` 322,6x88,2 em (6433,6; 7381,8). Com parede MT, cruza a parede em 28,5 px.
4. Castelo: Dentro: `sucataChapas` 127x127 em (6372,8; 3296,3). Fica 123 px em cima de outra `sucataChapas` (posta à mão).
5. Prova Casa inteira 31x15: `lareira` 128x64, giro 180, em (1280, 1056). Com parede MT, entra 11,25 px na parede. O mesmo vale para `bancoCorrido` (832; 1073,6), `bau` (1120; 1068,8) e `fogao` (96, 1056).

## 3. O que vi nas imagens

`objetos-mal-postos.png` (parede MT) e `casa-31x15-parede-real.png` (parede do arquivo), feitas com o Chromium do Playwright a partir de HTML estático:
- Com parede de madeira, quase toda peça encostada fica vermelha. A faixa clara da parede passa por baixo de 1/5 da peça: é o "dentro da parede".
- Na casa 31x15 da Vila, as peças do sul e do leste ficam soltas a 7 a 15 px da parede externa. A sala tem 31,25x15,13 casas e a grade usa 31x15.
- As paredes de dentro que o dono desenhou não são as divisas das zonas. Dois baús e um banco corrido ficam de costas um para o outro, colados nos dois lados de um toco de parede no meio do salão. Há banco corrido sozinho no meio da sala grande.
- As zonas da porta (círculos laranja) ficam livres em todas as portas. O problema não é a porta.
- O meio das salas grandes fica vazio, com mesa e banquetas isoladas. As cadeiras e banquetas são quadradinhos de meia casa.

## 4. Causa raiz

1. **A beira de trás vai ao eixo da parede, não à face dela.** `colocacao.ts:314-317` abraça o lado do bloco e `pecaNoMundo` (`colocacao.ts:369-376`) não desconta a meia espessura que `lib/faixasDaParede.ts:48-74` já sabe calcular. Com o objeto desenhado por cima da parede (`lib/camadas/ordem.ts:107/113`), a peça come a parede.
2. **A grade é de casas inteiras e não acompanha a parede real.** `gradeDaSala.ts:733-734` faz `Math.floor` e cola o quadro no canto da caixa. Na sala de tamanho quebrado (todas as salas mobiliadas da Vila), a parede do leste e a do sul ficam de 0,1 a 0,9 casa além da última casa. "Encostado" vira "solto perto".
3. **A parede de dentro só barra o passo entre centros de casa** (`gradeDaSala.ts:386`). Sem espessura, a peça encosta nos dois lados do mesmo toco. Na Casa inteira, as zonas são faixas por área (`zonas.ts:322-351`) e ignoram as paredes que o mestre desenhou. `casaInteiraServe` (`casaInteira.ts:38-40`) aceita a casa com paredes de dentro, e o quarto cruza a parede para dentro da taverna.
4. **Peça menor que o bloco fica no meio do bloco.** `blocoDaPegada` (`colocacao.ts:87-90`) usa `ceil`, e cadeira, banqueta e barril ficam centrados ou de lado numa casa inteira. O resultado são "pontinhas" a 15 ou 31 px da parede e da mesa.
5. **Não há conferência final no mundo.** Ninguém confere o retângulo girado contra o corpo da parede, a folha da porta e os outros retângulos depois do `pecaNoMundo`. A conta toda é por casa.

## 5. Conserto proposto (não escrito)

- Criar `client/src/regras/posicaoValida.ts`, pura: `posicaoValida(peca: {x,y,largura,altura,giro}, mundo: {paredes com meia espessura, portas, salas, outras})`. Ela devolve `{ ok, motivo: 'parede'|'cruza'|'porta'|'sobre'|'fora', ajuste?: {dx,dy} }`. A meia espessura vem de `espessuraDoMaterial`/`wallWorldWidth`, levada para `regras/` como dado puro.
- `pecaNoMundo` passa a puxar a peça encostada para a FACE da parede: anda a meia espessura para dentro pela normal do lado que abraça, mais o recuo da tira que sobrou da grade, até 0,9 casa.
- Depois disso, todo gerador (`mobiliarSala`, Casa inteira, os do esgoto e da fábrica do mapa) chama `posicaoValida` e recusa ou ajusta.
- A Casa inteira deixa de servir, ou corta as zonas pelas paredes de dentro, quando a sala tem parede de dentro em casa inteira.
- O teste que prende, `posicaoValida.test.ts` mais o teste 1 de `arranjo.test.ts`: nas 200 sementes, com paredes de 12, 20 e 32 px e salas de tamanho quebrado (x,25 e x,6), 0 peças com o retângulo no corpo da parede, 0 sobre porta ou outra peça, e toda peça "de parede" a no máximo 2 px da face.

## Suposição (PALPITE) e limites

- A espessura de quem joga com parede sem material é a linha de 1 a 3 px na tela. Lá o "dentro da parede" do dono deve vir da peça e da sombra por cima da linha (ordem de desenho), não da pegada. Não medi a sombra nem a altura 3/4: os `limites` da imagem ficam fora do arquivo.
- O arco da porta foi aproximado pelo quadrado de 1 folha (até 64 px) nos dois lados, porque o lado da dobradiça não está no arquivo.
- Não sei se a mobília da Vila e do Castelo saiu do "Mobiliar" ou da mão do dono: os ids são UUID dos dois jeitos.
- Os prints do dono não estão no repo, e não casei nenhum deles com um mapa. A casa 31x15 da Vila (96 móveis, camas, taverna e barris) só bate com a descrição do print 1. A "Sala 1" de piso vermelho não foi achada.
- Uso: `node conferir-objetos.cjs <map.json|pasta> [--parede-mt] [--figura f.html --salas id1,id2]` e `node conferir-objetos.cjs --gerar <pasta>`.
