# Cavaleiro: cutscene renderizada no Blender

A cena sai inteira de script, sem abrir o Blender. A entrada é só o `.glb` do cavaleiro (créditos e licença em
`CREDITOS.md`). O arquivo foi baixado da internet: é dado não confiável e entra **só pelo importador glTF do Blender**.

| Etapa | Script | O que faz |
|---|---|---|
| B1 | `inspecionar.py` | Inventário do modelo: objetos, materiais e texturas, ossos, caixa do elmo, teste de armadura oca e mapa da fresta do visor por raios |
| B1 | `cena.py` | Monta a cena (fundo preto, recortes, metal escuro, olhos, aura de volume, pose) e renderiza os 6 quadros parados |
| B1 | `medir.py` | Medidas (cantos, região do olho), folha de contato 3x2 e folha ampliada dos olhos |
| B2 | `animar.py` | Anima a cena da B1 (câmera, giro, aura, olho, corte), renderiza os 570 PNG e monta o MP4 sem som |
| B2 | `medir.py --animacao` | Gráfico do movimento, medidas dos quadros do MP4 com `passou` e folha de contato 4x4 |
| B3 | `som.py` | Sintetiza o som a partir do `grafico.json` da B2, mede (LUFS, pico, cliques, casamento com a animação) e desenha a envoltória |

## Comandos, na ordem

Rode em `docs/design/cavaleiro`. `B` é o Blender sem janela.

```bash
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
M="C:/Users/gedasio.filho/Animações/referencias/cavaleiro/medieval_knight_armor_low-poly__rigged.glb"
S="C:/Users/gedasio.filho/Animações/saida/cavaleiro/b1"

# 1. inventário: inventario.json e inspecao/*.png (~17 s)
"$B" --background --factory-startup --python inspecionar.py -- "$M" "$S"
# 2. os 6 quadros 1920x1080: quadro-N.png e quadros.json (~1 min 10 s numa RTX 3050)
"$B" --background --factory-startup --python cena.py -- "$M" "$S"
# 3. medidas.json, folha.png e olhos.png
"$B" --background --factory-startup --python medir.py -- "$S"
```

Opções do `cena.py`:
- `--quadros 5,6` renderiza só esses quadros (o `quadros.json` mantém os outros);
- `--escala 50` renderiza com metade da resolução, para teste rápido;
- `--amostras 32` define as amostras do EEVEE (o padrão é 64);
- `--penacho` mostra o penacho vermelho, que vem escondido.

## B2: animação (`animar.py`) e medidas (`medir.py --animacao`)

O `animar.py` monta a mesma cena da B1 (importa as funções do `cena.py`, sem mudar material, luz nem bloom) e põe tempo
nela: cada parâmetro é função pura de t, e o quadro i (0 a 569) mostra t = i / 60. A linha do tempo está no topo do
script (`DOLLY`, `GIRO`, `AURA`, `OLHO`, `ESTOURO`, `CORTE`). Os quadros de 9,0 a 9,5 s são uma cópia de um PNG preto,
sem passar pelo render.

```bash
S2="C:/Users/gedasio.filho/Animações/saida/cavaleiro/b2"

# prévia: 960x540, 16 amostras, MP4 sem som (~6 min numa RTX 3050 dividida com outro trabalho)
"$B" --background --factory-startup --python animar.py -- "$M" "$S2" --escala 50 --amostras 16 --mp4 previa-540p60.mp4
python medir.py -- "$S2" --animacao      # grafico.png, folha-16.png, medidas.json; sai com 1 se algo falhar
```

**Render final (1920x1080, 60 fps, 64 amostras), numa pasta própria:**

```bash
F="C:/Users/gedasio.filho/Animações/saida/cavaleiro/final"
"$B" --background --factory-startup --python animar.py -- "$M" "$F" --escala 100 --amostras 64 --mp4 cavaleiro-1080p60-sem-som.mp4
python medir.py -- "$F" --animacao
```

Se o render parar no meio, rode o mesmo comando com `--pular-existentes`: ele refaz só os PNG que faltam e monta o
MP4 quando os 570 existem. `--de 300 --ate 400` ou `--quadros 486,500` renderizam só uma faixa ou uma lista.
`--so-grafico` grava `quadros.json` e `grafico.json` sem renderizar (~20 s).

Opções do `animar.py`: `--escala` (porcentagem de 1920x1080), `--amostras` (EEVEE), `--mp4` (nome do arquivo),
`--quadros`, `--de`, `--ate`, `--pular-existentes`, `--so-grafico`, `--penacho`.

O que o `medir.py --animacao` confere (roda com o Python do sistema; usa numpy, matplotlib e ffmpeg):
- **movimento**, no `grafico.json`, lido da cena avaliada sem render a cada 0,1 s: giro do osso da cabeça = 0 até
  3,5 s, nunca diminui, sobe a cada amostra entre 3,5 e 7,5 s e chega a 75 ±5; distância da câmera ao elmo cai a cada
  amostra de 0 a 3,5 s; `p_aura` sobe a cada amostra de 4 a 8,2 s;
- **quadros do MP4 decodificado** (o que o jogador vê): cantos ≤ 2/255; olho com luma_p95 < 0,05 antes de 7,5 s e
  > 0,5 com R > 2G depois de 8,1 s até o corte; pixels vermelhos na caixa da aura crescendo a cada janela de 0,5 s de
  4 a 8,2 s; no máximo 3 clarões em 1 s; luma ≤ 1/255 de 9,0 a 9,5 s; duração 9,5 ±0,1 s pelo `ffprobe`.
- A região do olho é exata, como um passe de ID de objeto: o `animar.py` dispara um raio pelo centro de cada pixel
  da caixa do olho e guarda os que batem primeiro nele (`pixels` no `quadros.json`, na resolução do render). O
  `medir.py` tira a borda de 1 px, onde o anti-serrilhado e o bloom misturam o friso claro do visor. Com discos em
  volta dos pontos, a região pegava esse friso de raspão e dava luma_p95 0,31 em 5,6 s com o olho apagado.
  O olho também é medido nos PNG do render, para separar o efeito da compressão.
- `python medir.py -- <pasta> --olho-png` mede só o olho nos PNG que existirem (conferência a 1080p de poucos quadros).
- Quando o olho está atrás do elmo (0 a ~5,5 s) ou aparece só de raspão (sem miolo depois de tirar a borda), a região
  são discos em volta dos pontos do olho projetados sobre o metal, que o recorte acende (luma_p95 até 0,098 na
  prévia). Isso é metal e não olho: o número sai em `metal_sobre_olho_oculto_luma_p95_max`, fora do critério.

Tempos medidos em 17/11, numa RTX 3050 6 GB dividida com outro trabalho: prévia 540p/16 amostras ~0,5 s por quadro
(4 min 36 s os 540 quadros, mais ~25 s de montagem e avaliação); 1080p/64 amostras com aura 11,5 a 14,3 s por quadro.
Estimativa do render final: 240 quadros sem aura a ~4 s (B1) e 300 com aura a ~12-14 s, ou seja **75 a 90 min**,
mais ~30 s de avaliação e ~1 min de ffmpeg.

**Mudança na cena da B1 feita na B2 (17/11):** o oco e a casca da aura agora giram com o osso da cabeça (empty
`elmo_da_aura` preso a `head_06`, usado só no raio horizontal do envelope; ruído e altura continuam no mundo). Na
B1 o oco ficava parado na pose de costas: com o giro, o visor saía dele e a chama aparecia dentro do elmo, acendendo a
fresta de vermelho antes do olho (luma_p95 até 0,31 em 5,6 s). Os quadros 1 e 2 da B1 (giro 0) não mudam; nos de giro
30 a 75 a casca acompanha o elmo.

## B3: som (`som.py`) e montagem

O `som.py` lê o `grafico.json` da B2 (giro, câmera, `p_aura`, `p_estouro`, olho, a cada 0,1 s, e as batidas de
`linha_do_tempo`) e sintetiza em numpy e scipy, com semente fixa (mesma semente, mesmo arquivo, byte a byte). Roda com
o Python do sistema; usa também o `node` (para a ferramenta de medida da casa) e o ffmpeg. Leva ~5 s.

| Camada | O que é | Guiada por |
|---|---|---|
| grave | ré grave (36,7 Hz) com quinta, oitava e ruído abaixo de 90 Hz, saturado de leve para caixa pequena ouvir; o mi bemol meio tom acima entra com a aura e bate devagar contra o ré | entra em 1,8 s e sobe com a câmera chegando perto; `p_aura` |
| rangido | trem de pulsos de cola e escorrega (9 a 55 por segundo) que excita 9 modos inarmônicos de metal, mais um arranhado em cada pulso | velocidade do giro (taxa e força) |
| fogo | ronco (60 a 500 Hz), chiado (2,5 a 10 kHz) e estalos de brasa; recua 0,1 s antes do olho para o estalo ter espaço | `p_aura`, e cresce mais com `p_estouro` |
| olho | estalo curto (1,5 a 6 kHz) e um brilho grave que desce de 98 para 65 Hz, com um reluzir em 1760 Hz | `linha_do_tempo.olho` (7,97 s) |
| estouro | inspiração de 0,15 s, baque de 110 para 34 Hz, rajada e labareda | `linha_do_tempo.estouro` (8,2 s) |

Rangido, fogo, olho e estouro passam por um reverb curto (1,6 s). A mixagem nivela cada camada pela janela de 0,1 s
mais alta dela (`GANHO_DB`, relativo ao estouro), normaliza a -20 LUFS (BS.1770) com teto de -1,5 dBTP (há um
limitador, que nesta mixagem não precisou agir) e aplica o corte: meio cosseno de 4 ms terminando em 9,0 s e silêncio
digital depois. Os botões para ajustar depois de ouvir ficam no topo do script: `GANHO_DB`, `REVERB`,
`MODOS_DO_METAL` e `--semente`.

```bash
S3="C:/Users/gedasio.filho/Animações/saida/cavaleiro/b3"

# 1. som.wav, medidas-som.json e envoltoria.png (~5 s); sai com 1 se algum critério falhar
python som.py -- "$S2/grafico.json" "$S3"
# 2. junta o som à prévia sem reencodar o vídeo (o vídeo é copiado; o áudio vira AAC)
ffmpeg -y -hide_banner -i "$S2/previa-540p60.mp4" -i "$S3/som.wav" -map 0:v:0 -map 1:a:0 \
  -c:v copy -c:a aac -b:a 256k -movflags +faststart "$S3/previa-540p60-com-som.mp4"
# 3. confere: uma faixa h264 e uma aac, 9,5 s cada
ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,duration -of compact \
  "$S3/previa-540p60-com-som.mp4"
```

**Medida pela ferramenta da casa.** O `som.py` roda sozinho o `docs/design/kirin/medir-som.cjs` numa cópia do wav em
`$S3/medir-som-kirin/kirin.wav` (o script lê um arquivo com esse nome na pasta do `--pasta`) e lê o `som.json` que ele
grava. À mão: `node ../kirin/medir-som.cjs --pasta "$S3/medir-som-kirin" --sem-grafico`. Ele imprime "NÃO PASSOU"
porque também confere o roteiro do Kirin (pico em 10,3 s, rugido, chuva), que não vale para esta cena; desses números o
`medidas-som.json` usa só os gerais: LUFS integrado e pico verdadeiro (`ebur128` do ffmpeg), cliques
(`detectarCliques`) e amostra no limite.

O que o `medidas-som.json` confere, cada um com `passou`:
- LUFS integrado entre -23 e -18; pico verdadeiro ≤ -1 dBTP; 0 cliques; nenhuma amostra no limite;
- 456.000 amostras por canal (9,5 s a 48 kHz) e silêncio digital (toda amostra 0) de 9,0 s até o fim;
- casamento com a animação: correlação ≥ 0,8 entre o RMS do rangido e a velocidade do giro (3,5 a 7,5 s) e entre o RMS
  do fogo e `p_aura` (4,0 s até 0,2 s antes do olho); a janela de 0,1 s mais alta da cena fica entre 8,2 e 8,5 s (o
  estouro); o olho sobe ≥ 3 dB sobre o trecho de 0,3 a 0,2 s antes dele.

O `envoltoria.png` desenha o RMS de cada camada em janelas de 0,1 s, na mesma linha do tempo do `grafico.json`, com os
parâmetros da animação embaixo (a cor segue a entidade: rangido e velocidade do giro, fogo e `p_aura`). **Medir não é
ouvir:** os números conferem volume, pico, cliques e o casamento com a animação; timbre e gosto só o ouvido decide.

**Som do render final.** O render final (`final/cavaleiro-1080p60-sem-som.mp4`) ainda não existe. Quando existir:

```bash
F="C:/Users/gedasio.filho/Animações/saida/cavaleiro/final"
# o grafico.json do final vem do mesmo animar.py (tudo é função de t): o wav deve sair igual ao da prévia (compare o
# sha256 nos dois medidas-som.json); se não sair, a linha do tempo mudou e o som acompanha
python som.py -- "$F/grafico.json" "$F"
ffmpeg -y -hide_banner -i "$F/cavaleiro-1080p60-sem-som.mp4" -i "$F/som.wav" -map 0:v:0 -map 1:a:0 \
  -c:v copy -c:a aac -b:a 256k -movflags +faststart "C:/Users/gedasio.filho/Animações/saida/cavaleiro/cavaleiro.mp4"
ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,duration \
  -of compact "C:/Users/gedasio.filho/Animações/saida/cavaleiro/cavaleiro.mp4"
```

## Ossos

O modelo tem 76 ossos, com nomes do Rigify exportado (`nome_NN`). Os que a cutscene usa:

```
_rootJoint
└─ spine_01 (quadril, z 0,84)
   └─ spine.001_02 ─ spine.002_03 ─ spine.003_04 (peito, z 1,25-1,35)
                                     └─ spine.004_05 = PESCOÇO (z 1,41-1,46)
                                        └─ head_06 = CABEÇA (z 1,46-1,52; o elmo pesa todo nele)
```

O giro (`girar_cabeca` no `cena.py`) é em torno do Z do mundo; positivo vira para a esquerda dele (lado +X), que é o
lado da câmera. Ele se divide assim, de baixo para cima: `spine.002_03` 5%, `spine.003_04` 7% (a coluna leva 12%),
`spine.004_05` 25% e `head_06` 63%. A inclinação para baixo vai até 8° quando o giro chega a 75°: 40% fica no pescoço
e 60% na cabeça.

## O que saber antes de animar (B2)

- **A pose da raiz do .glb não é a de repouso.** Em repouso a armadura fica em y≈6 m e em outra escala. Use sempre a
  posição posada (`pose.bones[...].matrix`) ou a malha avaliada, nunca `head_local` nem `vertex.co`.
- **A armadura é oca.** Não há corpo nem cabeça dentro dela: os raios disparados de dentro batem na face interna da
  cota de malha e do elmo. Dentro do elmo há só o forro (`Padding`).
- **O visor tem duas frestas**, achadas por raio: z = 1,553 m, 6 mm de altura, x de 17 a 59 mm para cada lado. O
  visor é em V e recua para os cantos, por isso cada olho fica inclinado ao longo da face (`angulo` no `quadros.json`).
  Com a câmera a 35° atrás, só o olho esquerdo dele aparece pela fresta, e só a partir de ~60° de giro (teste de raio
  `visivel`).
- **Parâmetros que a B2 anima:**
  - no material `aura`, os nós Value `p_aura` (0 a 1), `p_estouro` (0 a 1), `p_tempo` (segundos, faz o ruído subir)
    e `p_cam_x`/`p_cam_y` (câmera menos centro do elmo: **precisam seguir a câmera no dolly**);
  - a força da emissão do material `olho` e a energia de `luz_olho`;
  - as energias de `luz_aura` e `recorte_vermelho`, que estão em `aplicar_quadro`.
- **A aura fica no contorno.** A metade da casca virada para a câmera perde 92% da densidade abaixo do topo do elmo.
  Sem esse corte, a chama cobria a frente do metal e parecia névoa.
- **View transform é Standard, não AgX.** O AgX desbota vermelho forte para rosa.
- **O olho tem pouca folga.** No PNG o miolo precisa de G entre ~0,40 e 0,5 para ter luma > 0,5 e R > 2G ao mesmo
  tempo, porque vermelho puro tem luma 0,21. No quadro 6 deu R/G = 2,08. Se mexer no bloom ou na força do olho,
  meça de novo.
- **O pescoço aguenta 75°.** A pior razão de comprimento de aresta, entre o giro 0° e o de 75°, é 1,043 (cota de
  malha); elmo e gorjal giram rígidos (`pescoco` no `quadros.json`).

## Arquivos gerados (em `saida/cavaleiro/b1/`)

- `inventario.json` e `inspecao/*.png`: inventário e vistas Workbench do corpo e do elmo.
- `quadro-1.png` a `quadro-6.png`, em 1920x1080:
  1. costas aberta;
  2. nuca com aura leve;
  3. giro de 30°;
  4. giro de 60° com aura média;
  5. giro de 75° com aura forte;
  6. giro de 75° com o olho aceso e a aura no estouro.
- `quadros.json`: parâmetros de cada quadro, caixa e visibilidade dos olhos, tempo de render, frestas e medida do pescoço.
- `medidas.json`: cantos (≤ 2/255) e olho (quadro 1 com luma < 0,05; quadro 6 com luma > 0,5 e R > 2G), com `passou`.
- `folha.png` (os 6 quadros em 3x2, com legenda) e `olhos.png` (recorte ampliado da região do olho em cada quadro).

## Arquivos gerados na B3 (em `saida/cavaleiro/b3/`)

- `som.wav`: 48 kHz, estéreo, PCM de 16 bits, 9,5 s. É o arquivo para ouvir: medir não é ouvir.
- `medidas-som.json`: critérios com `passou`, números da ferramenta da casa, sha256 e semente do wav e a envoltória de
  cada camada.
- `envoltoria.png`: a envoltória por camada sobre a linha do tempo da animação.
- `previa-540p60-com-som.mp4`: a prévia da B2 com o som (vídeo copiado, áudio AAC 256 kb/s).
- `medir-som-kirin/`: `kirin.wav` (cópia do `som.wav`) e o `som.json` do `medir-som.cjs`.
