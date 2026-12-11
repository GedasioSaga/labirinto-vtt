# Máscara e caveira (logo animada)

Pedido de 06/11/2026: uma máscara com uma pá inclinada apoiada nela; a máscara vibra e saem várias almas de dentro; no final, vários impact frames formam uma caveira ("o que eu quero é a caveira, não o personagem"). Depois do grilling: a caveira engole a máscara e a pá, e os impact frames mostram a caveira passando de 3D para 2D.

**Ajuste aceito da v2 (06/11/2026): caveira de fumaça na frente.** Antes ela se formava atrás da máscara (de ~2,8 a 3,58 s parecia um capacete cinza) e passava para a frente num corte seco de 1 quadro em 3,6 s; agora nasce de fumaça violeta translúcida NA FRENTE da máscara (que aparece através dela), endurece em nanquim de 2,95 a 3,55 s e morde como antes, sem troca de ordem. Backup da v2 antes do ajuste: `%USERPROFILE%\Animações\saida\mascara-caveira-v2\`.

**v2 (06/11/2026).** A v1 foi reprovada ("extremamente horrível... o pior de todos"; "a logo tem que ser em 2d"). Na v2 todas as peças são ilustrações 2D (a máscara vem da própria foto da ref-01; o resto, do SDXL local, sem custo) e a cena só as anima. Backup da v1, só para leitura: `%USERPROFILE%\Animações\saida\mascara-caveira-v1\`.

- Cena: `client/src/animacoes/logo/mascara-caveira.ts` (+ `.json`, + `.test.ts`); as peças prontas ficam em `client/src/animacoes/logo/mascara-caveira/` (`*.webp` + `pecas.json`)
- Peças: `docs/design/logo-mascara-caveira/ia/` (brutos, prompts, `escolhas.json` e `montar_pecas.py`; ver "Imagens e prompts")
- Protótipo: `prototipo.html` (gerado por `montar.cjs` a partir de `fonte.html`; three@0.186.1 da CDN)
- Medidas: `medir.cjs` grava as provas em `%USERPROFILE%\Animações\saida\mascara-caveira\`
- Referências e decisões do grilling: `%USERPROFILE%\Animações\referencias\mascara-caveira\notas.md`
- Os vetores da v1 (`docs/design/logo-mascara-caveira/*.svg` e `desenhar.cjs`) não entram mais na cena; da v1 só sobrou a pá, como imagem.

## O que mudou da v1

| Peça | v1 (reprovada) | v2 |
|---|---|---|
| Máscara | vetor desenhado em coordenadas, com presas em zigue-zague fino, longe da ref-01 | a própria foto da ref-01, recortada e repintada por `mascara.py`: preto arroxeado por dentro, fio violeta nos vincos e na borda, 60% da altura do quadro |
| Pá | punho encostado na têmpora, inclinada 25° | o mesmo desenho ("a pá está boa"); agora a lâmina encosta na lateral direita da máscara e o cabo desce para baixo à direita; continua firme |
| Almas | fitas de fumaça em shader, todas indo para a caveira | 18 fantasmas violetas de rosto gritando (6 ilustrações), rápidos, girando em volta da máscara; 4 fogem da tela, 7 formam a caveira e 7 rodam até a mordida |
| Caveira da abertura | caveira 3D por raymarch de SDF | a ilustração de nanquim do painel 6, cortada em crânio e mandíbula; forma-se de fumaça na frente e em volta da máscara, maior que ela, endurece em nanquim e morde |
| Painéis | nanquim procedural, posterizado | 5 ilustrações de mangá (órbita, dentes, nariz de baixo, perfil, órbitas) e o painel 6, que é a caveira no papel |
| Final | `caveira.svg` 2D, que virou cartoon/emoji | a caveira da mordida, inteira e de frente, com borda violeta, sobre uma nuvem de nanquim desenhada pelo SDXL, sem retângulo |

## Imagens e prompts

Tudo em `docs/design/logo-mascara-caveira/ia/`. Gerador: `%USERPROFILE%\Animações\ferramentas\ia-local\gerar.py` (SDXL local); `lote.py` roda uma lista de pedidos com o modelo carregado uma vez. O pedido de cada lote (prompt, negativo, semente, modo, força) fica no `.txt` (JSON) ao lado das imagens; o `-sNNN` do nome é a semente. `escolhas.json` diz qual bruto vira cada peça, e `python montar_pecas.py escolhas.json` refaz as `.webp` e o `pecas.json` da cena (só recorta, recolore, mede e comprime: nada ali desenha forma).

| Peça | Imagem usada | Como | Prompt |
|---|---|---|---|
| Máscara | `mascara/mascara-base.png` | sem IA: `mascara.py` sobre a foto `ref-01-mascara.png` (recorte por Otsu; o branco vira `#120a18`; vincos e bordas viram fio violeta) | nenhum |
| Pá | `pa-2048.png` da v1 (`saida/mascara-caveira-v1/fonte/logo-mascara-caveira/`) | `montar_pecas.py` corta as laterais vazias | nenhum |
| Almas 0 a 5 | `almas/alma-gritando-s201.png`, `alma-de-lado-s211.png`, `alma-espiral-s223.png`, `alma-de-lado-s213.png`, `alma-espiral-s222.png`, `alma-espiral-s221.png` | txt2img 1024x1024 | `almas/alma-gritando.txt`: "a screaming ghost soul with an anguished face, hollow black eyes, wide open howling mouth, body trailing into a long spiral tail of wispy smoke, glowing violet ectoplasm, pure black background, dark fantasy art, isolated"; `alma-de-lado.txt` (de perfil, voando para a esquerda); `alma-espiral.txt` (rosto no meio de um vórtice) |
| Caveira (abertura, painel 6 e final) | `caveira/p6-limpa-s492.png` | img2img 0,58 sobre `caveira/guia-p6-limpo.png` (896x1152); retoques em `escolhas.json` (`apagar`) | `caveira/p6-limpa.txt`: "front view of a whole human skull with the complete rounded cranium and the full lower jaw and chin, flat graphic black and white manga ink drawing, bold flat black shapes in the eye sockets and nose, clean ink outline, torn ragged brush edges, high contrast graphic manga panel, centered, plain white paper background" |
| Nuvem do final | `final/nuvem-guiada2-s722.png` | img2img 0,7 sobre `final/guia-final-2.png` (1344x768) | `final/nuvem-guiada2.txt`: "black and white manga ink illustration, a front view skull engulfed by an explosion of black sumi ink smoke, crisp sharp ragged torn edges, dry brush texture, white spray splatter specks inside the black ink, thin ink drips, stark high contrast, screentone, white paper background" |
| Painel 1 (órbita) | `paineis/p1-orbita-s402.png` | txt2img 1344x768 | `paineis/p1-orbita.txt`: "extreme close-up of a skull eye socket, deep black orbit, cracked bone rim, dramatic volume and deep shading, black and white manga ink illustration, heavy hatching, screentone..." |
| Painel 2 (dentes) | `paineis/p2-dentes-s413.png` | txt2img 1344x768 | `paineis/p2-dentes.txt`: "extreme close-up of a skull's teeth and jawbone, long sharp clenched teeth, cracked enamel..." |
| Painel 3 (nariz de baixo) | `paineis/p3-nariz-s422.png` | txt2img 1344x768 | `paineis/p3-nariz.txt`: "worm's eye view from below of a human skull, looking up at the nasal cavity, upper teeth and cheekbones..." |
| Painel 4 (perfil) | `paineis/p4-perfil-s432.png` | txt2img 1344x768 | `paineis/p4-perfil.txt`: "side profile view of a human skull facing left..." |
| Painel 5 (órbitas chapadas) | `paineis/p5-orbitas-s443.png` | txt2img 1344x768 | `paineis/p5-orbitas.txt`: "front view close-up of a skull's two eye sockets and nose cavity, flat graphic black and white manga ink, bold flat black shapes, minimal shading..." |

O negativo de cada lote (sem cinza, sem personagem, sem texto, sem cartoon/emoji) está no mesmo `.txt`. Ficaram na pasta brutos e guias que não entram na cena (por exemplo `caveira/guia-queixo-s491.png`, os `p6-canny`, `final/guia-final.png`, `final/nuvem-tinta-s70*`, `final/nuvem-guiada-s71*`): servem de histórico e podem ser apagados.

## Linha do tempo (constantes em `ROTEIRO_DA_MASCARA`)

| Tempo (s) | O que acontece |
|---|---|
| 0 a 0,6 | máscara (60% da altura do quadro, centro a 53% de cima) e pá surgem do escuro; o fio violeta acende de baixo para cima e fecha a volta até ~0,4 s, já com o poço violeta atrás e luz nas fendas |
| 0,6 a 3,74 | a máscara vibra inteira, cada vez mais forte até 2,4 s e um pouco mais enquanto a caveira se forma; para na mordida; a pá não se mexe; zumbido grave crescendo |
| 1,0 a 3,74 | 18 almas saem de trás da máscara, uma a cada ~82 ms (até ~2,4 s), e giram em volta dela; 4 fogem da tela (de 1,9 s em diante); 7 convergem e formam a caveira (2,4 a 3,3 s); as 7 que sobram rodam até a boca sugá-las (3,56 a 3,74); sussurros e um grito por alma |
| 2,4 a 3,6 | a caveira (o desenho do painel 6, completado com cúpula e queixo) brota onde as almas entram como fumaça violeta translúcida, na frente e em volta da máscara (que aparece através dela), maior que ela e inteira no quadro (folga de 4% ou mais); de 2,95 a 3,55 endurece em nanquim em manchas, o preto antes do osso, até ficar sólida (osso claro, massas pretas, borda violeta); a mandíbula abre a partir de 3,0 |
| 3,6 a 3,74 | a caveira, já sólida e sem trocar de lugar, cresce um pouco e acende; a mandíbula fecha (3,66 a 3,74) e engole a máscara; máscara e pá esfarelam (opacidade 0 a partir de 3,74) |
| 3,74 a 4,0 | no estalo da mordida a tinta jorra da boca e cobre a tela até 3,98; o preto que fica até 4,0 é a batida antes do primeiro impacto |
| 4,0 a 6,4 | 6 painéis de mangá a 0,4 s um do outro: órbita em close, dentes e mandíbula, nariz visto de baixo, perfil, órbitas quase chapadas, caveira 2D inteira |
| 6,4 a 7,0 | a caveira final (a mesma da mordida) acende por cima do mesmo desenho do painel 6 em 0,18 s, com a borda violeta forte; a página queima das beiradas para o meio com fogo violeta (0,5 s; a frente anda mais devagar quando come o papel branco dos lados, para a luma não despencar) e sobram a nuvem de nanquim e a caveira no lugar; a moldura, a chuva e os respingos do painel 6 apagam junto com a queima, sem degrau; a borda assenta até 6,95 s; baque final |
| 7,0 a 10,0 | loop exato de 3 s: borda violeta pulsando, fumaça e respingos da nuvem ondulando de leve, tinta escorrendo do queixo e das órbitas, respiração de 0,8%, chuva diagonal; pad sombrio periódico em 3 s |

Cada impact frame: 0,042 s de quadro branco com a silhueta preta (3 quadros a 60 fps), 0,066 s de negativo com contorno branco e linhas de velocidade (4 quadros), depois o painel em repouso.

## Decisões (v2)

- **Máscara**: a foto da ref-01, sem redesenho, para ficar fiel (oval alongada, fendas inclinadas para fora, crista da testa ao nariz, duas fileiras de presas longas, queixo em ponta). Preto arroxeado por dentro; a luz fica no fio violeta, na luz que vaza pelas fendas e no poço violeta atrás, que é o que faz o preto se ler. Fica à esquerda do meio (centro em x = -0,45) para a pá caber à direita.
- **Pá**: deslocamento zero o tempo todo (o teste confere posição, rotação e escala de 0 a 10 s em passos de 0,01 s). Na mordida ela não entra na boca: fica ao lado da face direita, com a lâmina em parte atrás da caveira, e esfarela no lugar.
- **Almas**: nascem dentro da silhueta, atrás da máscara (`renderOrder` e `z` menores), e escapam pela borda em ~0,38 s; a órbita é inclinada, então o lado de baixo passa na frente da máscara; dois rastros (35 e 70 ms) dão o borrão de velocidade; as de perfil se alinham com o voo. O grito de cada uma nasce com ela.
- **Caveira da abertura**: crânio e mandíbula são recortes do mesmo desenho; a fumaça brota dos 7 pontos onde as almas entram. Fica na frente da máscara e da pá do começo ao fim (ordem de render fixa; as almas da frente passam por cima dela). Na fumaça o osso brilha violeta e o nanquim fica escuro, então o rosto já se lê e a máscara aparece através dela; o shader endurece em manchas (`uSolido`), o preto antes do osso; o breu da boca condensa junto. Escolha do usuário entre as opções para o "capacete" e o corte seco de 3,6 s.
- **Painéis 1 a 5**: as ilustrações em tela cheia, com o impacto (branco com silhueta preta, depois o negativo), uma aproximação lenta (zoom de 1,07 a 1,01 em 0,4 s) e um leve deslizar; por cima, moldura inclinada, chuva diagonal, respingos e linhas de velocidade. **Painel 6**: a caveira no papel, parada, porque ela vira o final no mesmo lugar.
- **Final**: a caveira da mordida (`caveira/p6-limpa-s492.png`, com o mesmo retoque e mais um, a teia do lado direito da mandíbula) inteira e de frente, osso claro com o nanquim preto nas órbitas, no nariz, entre os dentes e nas rachaduras, e borda violeta pelo alfa borrado; atrás, a nuvem de nanquim pintada pela cena: preto arroxeado por dentro e violeta só na beira, rasgada antes da beira da página, sem retângulo. O painel 6 é a mesma página em papel (as duas camadas no mesmo lugar). O desenho ocupa ~81% da altura em 16:9; em tela estreita caveira e nuvem encolhem juntas até caber com 6% de folga. Não volta à máscara. No loop só variam grandezas periódicas de 3 s (o ciclo vai como cosseno e seno), então o quadro de 7,0 s é o de 10,0 s.
- **Som** (WebAudio): surgimento, zumbido em quinta com tremolo que acompanha a vibração, sussurros, um grito por alma, convergência, rangido da mandíbula, mordida (baque grave + osso abafado, ataques de 2 a 4 ms), jorro de tinta em 3,74 s, junto com a mordida, 6 pancadas diferentes, baque final seco que acaba antes do loop. Pad do loop: senos em 55, 82,33, 110, 110,33, 130,67 e 164,67 Hz (f x 3 inteiro), ruído de buffer de 3 s em laço e um LFO de 1/3 Hz em cosseno no volume; vai direto para a saída, sem o limitador da ação.
- **Movimento reduzido**: sem vibração, sem tremor de câmera, sem impact frames nem linhas de velocidade; as almas não giram: aparecem já fora da borda, derivam devagar e esmaecem; a caveira entra por esmaecer na frente da máscara e endurece de fumaça em nanquim (cor e opacidade, sem a fumaça ondular), de boca entreaberta, sem avanço nem mordida; a máscara e a pá esmaecem; a tinta esmaece em vez de se abrir; os painéis viram cortes, parados, sem inversão; a página do painel 6 esmaece em vez de queimar; as escorridas já vêm prontas.
- **Fotossensibilidade**: no máximo 3 flashes de tela cheia em qualquer janela de 1 s (impactos a 0,4 s um do outro).
- **A cena espera as imagens**: ela promete `pronta` (opcional em `CenaTransicao`); o motor espera até 4 s antes de compilar e ligar o relógio e, se a imagem falhar ou demorar, toca assim mesmo. O gravador para com erro, porque vídeo com peça faltando não serve. Cena sem `pronta` segue como antes.

## Medidas

Medidas de 06/11/2026, Windows 11, RTX 3050 Laptop, Edge 156, gravação da v2 depois do último ajuste da cena.

| O quê | Comando | Resultado |
|---|---|---|
| Testes da cena e do motor | `npx vitest run src/animacoes/logo/mascara-caveira.test.ts src/transicoes` (em `client/`) | 68 de 68 em 9 arquivos (a cena tem 24, com o teste novo da caveira de fumaça: na frente desde 2,4 s com ordem fixa, só fumaça até 2,8 s, sólida antes da mordida, nenhum parâmetro mudando mais de 0,12 por quadro a 60 fps). `npx vitest run src/transicoes src/animacoes/logo`: 133 de 133 em 13 arquivos |
| Tipos | `rtk proxy npx tsc --noEmit` (em `client/`) | zero erro no projeto inteiro (saída vazia) |
| Gravação | `node scripts/gravar-cena.cjs logo/mascara-caveira --saida %USERPROFILE%/Animações/saida/mascara-caveira` | 780 quadros 1920x1080 a 60 fps (13 s); render por quadro p50 10,0 ms, p95 27,2 ms (gravação offline, não é tempo real; antes do ajuste era 5,9 e 19,5, causa da diferença não verificada: a mediana subiu junto e a caveira de fumaça só aparece em 12% dos quadros; o tempo real é o do protótipo, abaixo) |
| ffprobe | `medir.cjs` | h264 1920x1080 60/1 + aac 48 kHz |
| Suavidade | `suavidade.json` | maior salto de YAVG fora das janelas de impacto 5,18 (em 6,55 s, na queima), limite 7,65; com a queima em ritmo linear era 8,95 em 6,62 s (reprovava); dentro das janelas 104,8 (cortes de propósito). Caveira de fumaça: de 2,3 a 3,7 s nenhum salto passa de 1,97; em 3,6 s, -0,45 (o corte antigo caía na janela da mordida e não era medido) |
| Emenda do loop (imagem) | `suavidade.json` | quadro de 7,0 s contra o último: 0,068% (limite 2%) |
| Flashes | `flashes.json` | 2 variações de luma acima de 20% no vídeo inteiro; pior janela de 1 s: 1 flash (limite 3); no máximo 1 pico claro por segundo |
| Som | `som.json` | -20,7 LUFS integrado (meta -22 a -18), true peak -3,6 dBTP (meta -1,5 ou menos), 0 cliques |
| Emenda do loop (som) | `som.json` | 7 a 10 s colado duas vezes: 0 cliques; salto na costura 0,0007, menor que o maior salto dentro do trecho (0,0042); as duas voltas gravadas diferem no máximo 0,00003 |
| Protótipo | `prototipo.json` | Edge headless com GPU (ANGLE D3D11): quadro p50 16,7 ms, p95 16,8 ms, máx 16,9 ms (com a caveira de fumaça); nenhuma tarefa longa depois de compilado; 7,0 s contra 10,0 s no próprio protótipo: diferença 0; em 390 px a página não rola na horizontal |
| Prints | `prints/` | 1920x1080 em 2,6 s, 4,3 s e 8,0 s; 390x844 em 1,0 s e 8,0 s |

Como medir de novo, da raiz do repo: `node docs/design/mascara-caveira/montar.cjs`, a gravação acima e `node docs/design/mascara-caveira/medir.cjs` (`--so video|som|prototipo`; `--apagar-quadros` remove só a subpasta `quadros/` da saída, depois de medir).

Sobre o flash: cada variação conta no quadro em que passou de 20% (a batida), não no extremo.

## O que não foi feito

- A cena não está no app: `aprovadas.json` ficou intocado de propósito, e o motor só ganhou a espera opcional `pronta`. Ela entra quando o usuário aprovar.
- Medir não é ouvir: o som foi medido (LUFS, pico, cliques, emenda), não ouvido. O `.wav` está na pasta de saída.
- Ficam para o usuário decidir: a mandíbula que não fecha sobre a pá; a lateral esquerda reta da mandíbula (retoque do `apagar`); pouco spray branco dentro da tinta; a cúpula lisa, sem retícula.
