# Logo da katana em chamas (protótipo)

Segunda logo do RPG, em série com o [dragão em chamas negras](../logo-dragao-chamas-negras/README.md). Uma katana **preta** (`#0b0b0d`), inclinada a 45° (cabo embaixo à esquerda, ponta em cima à direita), e uma **flecha** cruzada em X espelhado (ponta em cima à esquerda) surgem **juntas** no escuro. O emblema inteiro vibra e as duas pegam fogo no mesmo estouro, a flecha mais quente que tudo. Rasgos cortam a tela de ponta a ponta numa rajada que só acelera, e o rasgo final, colado no último, abre a tela inteira em luz laranja: **o vídeo termina no laranja.** São **4,3 s, sem loop.** O desenho é original. A cena mora em `client/src/animacoes/logo/katana-em-chamas.ts`, com o `.json` e o `.test.ts` ao lado. **Ainda não está registrada no app.**

## O que acontece, segundo a segundo (v3)

Os números são constantes nomeadas no topo da cena (`TEMPOS`, `CORTES_NA_RAJADA`, `INTERVALO_INICIAL_S`, `INTERVALO_FINAL_S`, `FOLGA_ANTES_DO_FINAL_S`). O começo e o fim da rajada (`ROTEIRO_DA_KATANA.rajadaInicio` e `rajadaFim`) saem deles. Para ajustar o tempo, mude-os ali.

| Tempo | O que se vê | O que se ouve |
|---|---|---|
| 0 a 0,4 s | Katana e flecha, pretas, surgem **juntas** do escuro, cada uma com um fio frio de luz no contorno. Um brilho frio corre pelo fio da lâmina e pela flecha, do pé à ponta. | Vento grave entrando e um "shiin" agudo do brilho. |
| 0,4 a 1,0 s | O **emblema inteiro** treme como um objeto só: lâmina, tsuba, cabo e flecha (cerca de 14 px no pico, em 1080p). O tremor cresce e a câmera treme junto. O contorno inteiro cintila frio, saem faíscas da lâmina e da flecha, e o fio esquenta. | Zumbido metálico subindo de tom, com tiques de faísca. |
| 1,0 a 1,3 s | **Ignição junta:** as duas pegam fogo no mesmo estouro. A flecha é a coisa mais quente da tela. O fogo dela chega a 1,75 em 0,07 s e assenta em 1,2; o da katana chega a 1,3 em 0,1 s e assenta em 1. A flecha tem chamas grandes ao longo da haste e da ponta, ponta incandescente quase branca e núcleo amarelo-branco. Um rastro de chama sai das penas e sobe em curva. Vêm o clarão forte, a onda de choque própria dela (uma elipse ao longo da flecha) e 60 fagulhas espirrando, além da onda de calor e das fagulhas da katana. A câmera dá um tranco. | Whoomp grave da katana. Por cima, a camada da flecha: o rugido de fogo corre da cauda à ponta, com o pan da direita para a esquerda, e há um estalo grave. Depois, 8 estalos crepitando. |
| 1,3 a 1,5 s | As duas em chamas; a flecha com o fogo mais forte em volta, mas o corpo dela segue preto (ajuste de 04/11/2026: "o interior da flecha tem que ser preto"). | Ronco do fogo e estalos. |
| 1,5 s | 1º rasgo: um corte grosso e serrilhado atravessa a tela de borda a borda. As duas metades da imagem deslizam ao longo da linha e voltam, com fenda brilhante, faíscas e tremor forte. | Rasgo pesado: "shing", tecido rasgando e impacto grave. |
| 1,8 s | 2º rasgo, cruzando o primeiro. | Outro rasgo, um pouco mais grave. |
| 2,02 a 3,47 s | **Rajada de 30 cortes que só acelera.** O intervalo cai em progressão geométrica, de 0,10 s a 0,02 s, sem nenhuma pausa. Os ângulos e as posições saem da semente 2311, e a tela vai enchendo de marcas. | Um grão curto por corte, cada vez mais curto, agudo e forte, com no máximo 4 vozes juntas. Por baixo, um vento que sobe de tom e de volume até o final. |
| 3,5 s | **Rasgo final**, 0,03 s depois do último corte rápido, sem respiro: um corte diagonal gigante abre a tela em luz. A frente laranja avança dos dois lados da linha, com borda serrilhada. | Rasgo grande por cima de tudo, impacto e um rugido de luz. O vento da rajada some embaixo dele. |
| 3,5 a 4,05 s | A luz laranja cobre 100% da tela. | O rugido decai. |
| 4,05 a 4,3 s | A tela fica parada no laranja quente até o fim (fade = 0 o tempo todo depois da entrada). | Tudo desce em rampa até perto do silêncio. |

A miniatura do app (`quadroDaMiniaturaS`) é o quadro de 1,38 s: as duas em chamas, antes do 1º rasgo.

O fogo é chapado em faixas, como a silhueta: miolo amarelo-claro, corpo laranja, pontas vermelho-escuras e fumaça que some por cima. O fogo da flecha queima mais quente: o corpo e o miolo começam mais cedo e há um núcleo branco. O rastro usa as mesmas faixas. A flecha tem um contorno escuro fino e uma folga no cruzamento, para não se perder no fogo da lâmina.

Com **movimento reduzido**, as duas surgem juntas e nada vibra, treme nem desliza. Elas acendem no lugar, sem estouro, e a flecha fica um pouco acima da katana (0,8 contra 0,75). Não há clarão nem onda de choque. Os 2 primeiros rasgos aparecem parados, sem rajada nem rasgo final, e a tela clareia suave até o laranja. O som é o mesmo, mais baixo e sem a rajada.

## A logo parada

`docs/design/logo-katana/katana.svg` e `katana.png` (1024 px, fundo transparente), copiadas para `%USERPROFILE%\Animações\logo\`. Silhueta preta numa cor só:

- a katana a 45°, com curvatura (sori), a tsuba como um disco oval inteiro com um sulco em anel, o cabo com a trama de losangos vazados e o kashira na ponta;
- a flecha em X espelhado: haste fina, ponta triangular afiada, penas em três línguas de chama e um rastro curto de chama;
- uma folga fina recortada na katana onde a flecha passa, para as duas peças lerem separadas.

O SVG sai do mesmo desenho da cena (`caminhoDaKatana`, `caminhoDaFlecha`), então a logo parada e a animada não divergem.

## Como abrir e regenerar

- **Abrir:** `prototipo.html` direto no navegador. Precisa de internet, porque o three@0.186.1 vem da CDN jsdelivr.
  - Os controles são Repetir, Som, Câmera lenta, Movimento reduzido e Tela cheia.
  - A página compila os shaders e faz o 1º render antes de ligar o relógio, para o começo não pular.
- **Remontar o protótipo** depois de mexer na cena: `node docs/design/katana-em-chamas/montar.cjs`, rodado da raiz do repo.
- **Logo parada (SVG e PNG de 1024 px):** `node docs/design/logo-katana/desenhar.cjs`.
  - Grava em `docs/design/logo-katana/` e copia para `%USERPROFILE%\Animações\logo\`.
  - Com `--folha <png>`, gera também uma folha com a logo sobre fundo claro e laranja, em 560, 128, 64 e 32 px.
- **Gravar vídeo, GIF e som:** `node scripts/gravar-cena.cjs logo/katana-em-chamas --saida <pasta>`.

## O que foi verificado (v3, 04/11/2026)

- **Tipos:** `rtk proxy npx tsc --noEmit` (em `client/`) passou sem erro no projeto inteiro.
- **Testes:** `npx vitest run src/animacoes/logo/katana-em-chamas.test.ts` deu 13 de 13 aprovados. Eles cobrem:
  - a duração entre 3,6 e 4,4 s, igual no `.json` e no roteiro, e a miniatura com as duas em chamas antes dos rasgos;
  - determinismo;
  - fade em [0, 1] e 0 da entrada até o fim;
  - ângulos de 45° (katana) e 135° (flecha), e o eixo da flecha passando pelo meio da lâmina;
  - katana e flecha com a mesma visibilidade em todo instante (no estado e nos uniforms `uAceso` e `uAcesoFlecha`);
  - a vibração leva o emblema inteiro: a ponta e o meio da lâmina, a tsuba, o cabo, a ponta da flecha e as penas andam igual, e mais de 0,02 no pico. O rastro e os brilhos estão no mesmo grupo. A amplitude é 0 antes de 0,4 s, só cresce entre 0,4 e 1,0 s, e a câmera treme junto, crescendo;
  - ignição junta: as duas apagadas até 1,0 s e acesas 0,02 s depois. Fogo da flecha >= fogo da katana de 1,0 s até o fim. O clarão, a onda de choque, a contraluz e o rastro da flecha aparecem no estouro;
  - o roteiro dos rasgos: intervalos sempre menores do 1º rasgo ao último da rajada (0,10 s a 0,02 s), 25 ou mais cortes antes do rasgo final, e folga de 0,03 s (no máximo 0,05) entre o último corte rápido e o final;
  - cada rasgo cruza a tela de borda a borda em 16:9 e em 390:844;
  - contagem de rasgos: 1, depois 2, depois 32 (no estado e nas malhas visíveis); a 2ª metade da rajada tem mais que 1,5 vez os cortes da 1ª;
  - cobertura da luz final: 0 antes, crescente, e no mínimo 0,999 no fim, com a malha cobrindo os cantos;
  - movimento reduzido.
- **Gravação:** 1920x1080, 60 fps, h264 + aac, com 4,300 s pelo `ffprobe`.
  - Feita no Edge 156 com uma RTX 3050 via ANGLE D3D11.
  - O render por quadro ficou em p50 de 4,5 ms, p95 de 10,3 ms e máximo de 26,9 ms.
  - O GIF saiu pelo gifski 1.34.0.
- **Último quadro:** laranja quente na tela inteira, com RGB mínimo de (237, 113, 26). Nenhum dos 2.073.600 pixels tem R abaixo de 200.
- **Folha de contato:**
  - 0,28 s: as duas surgem juntas;
  - 0,85 s: o contorno inteiro cintila, cabo incluído;
  - 1,15 s: o estouro, com a flecha branca e em chamas, o rastro e as duas ondas;
  - 1,72 e 2,00 s: rasgo e rasgo;
  - 2,28 a 3,43 s: a rajada enchendo a tela;
  - 3,72 s: o rasgo final;
  - 4,00 e 4,28 s: o laranja.
- **Vibração pela diferença entre quadros vizinhos:** em 0,50 s o contorno inteiro aparece fraco; em 0,95 s aparece forte, com cabo, tsuba, lâmina e flecha, e o fundo também se mexe (tremor de câmera).
- **Rasgo final colado:** nos quadros de 3,45 a 3,55 s, o último corte rápido entra em 3,483 s e o rasgo final já risca em 3,517 s, sem quadro parado.
- **Som renderizado offline:**
  - -19,1 LUFS integrado;
  - pico verdadeiro de -3,0 dBTP pelo `ffmpeg ebur128` e de -2,98 dBTP pelas medidas do repo;
  - `detectarCliques` achou 0 cliques (nenhum evento de nenhum tipo);
  - os últimos 50 ms ficam em -64,7 dBFS de pico;
  - RMS a cada 0,1 s: ignição em -12 dB, rajada subindo de -26 a -24 dB, rasgo final em -12 dB e queda até -54 dB no fim.
- **Protótipo ao vivo** no Edge headless com GPU:
  - 258 quadros da animação, com p95 de 16,8 ms por quadro e máximo de 17,0 ms;
  - nenhuma tarefa longa depois do relógio ligado;
  - o relógio começa em 0,0 e o maior passo entre quadros é 0,1 s, que é a resolução do texto do relógio.
- **Movimento reduzido**, gravado em 960x540: as duas surgem juntas, nada treme, as duas acendem no lugar, há 2 rasgos parados e o fim é laranja.
- **Prints de layout:** 5 prints em `%USERPROFILE%\Animações\saida\katana-em-chamas\prints\`:
  - a página em 1920x1080 na ignição e no fim da rajada;
  - a página em 390x844 no fim da rajada (largura do documento de 390, sem rolagem horizontal);
  - a cena gravada em 390x844 no fim da rajada e no quadro final.

## O que NÃO foi verificado

- **O som não foi ouvido, só medido.** A rajada tem 30 grãos; o limite de 4 vozes pode pular algum, e isso não foi contado.
- **Não foi visto por gente em tempo real.** Os quadros conferidos foram os gravados e os prints. Se a vibração parece tremor ou ruído só se decide vendo.
- **Fotossensibilidade não foi medida** (nenhuma ferramenta como o PEAT foi usada). Há o clarão da ignição, o do rasgo final e um brilho que sobe durante a rajada. O movimento reduzido não tem clarão.
- Antes do relógio ligar, a montagem tem 1 tarefa longa (380 ms medidos; eram 297 ms na v2): o desenho dos campos em canvas, agora com o fogo da flecha mais largo, e a compilação. No app, o motor monta a cena antes de tocar.
- Não foi testado em GPU fraca, Safari nem celular de verdade. A tela estreita só foi vista em print e gravação.
- Não foi testado dentro do app, porque a cena não está registrada.
- No protótipo, o palco é 16:9 mesmo no celular. A cena em 390x844 só foi vista na gravação.
- Em 32 px, o sulco da tsuba e os losangos do cabo somem. Em 64 px a logo ainda lê como katana cruzada com flecha.
- A gravação do movimento reduzido foi feita antes da última correção do shader. A correção é a que deixa o corpo da flecha laranja, e não bege, quando o fogo para em 0,8. O teste do reduzido passa com a correção, mas o vídeo do reduzido não foi gravado de novo.
- A vibração só aparece no vídeo e na diferença entre quadros. Um print parado não mostra se ela está forte demais.
- Na tela estreita, o rastro da flecha sai do quadro pelo lado direito. Não foi tratado porque a cena é desenhada para o palco 16:9.
