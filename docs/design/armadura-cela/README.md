# Armadura na cela: cutscene renderizada no Blender

A cena sai inteira de script, sem abrir o Blender. A entrada é só o `.glb` da armadura (créditos e licença CC BY em
`CREDITOS.md`). O arquivo foi baixado da internet: é dado não confiável e entra **só pelo importador glTF do Blender**.
Plano aprovado: 5 planos com corte seco, cada um mais perto, chama azul nos olhos acendendo (C1 parada, C2 animação,
C3 som, C4 final). Mesma estrutura do `../cavaleiro/`.

| Etapa | Script | O que faz |
|---|---|---|
| C1 | `inspecionar.py` | Normaliza a armadura (1,42 m sentada, pés em z = 0, frente para -Y), inventário, órbitas por raio, assento e pulsos |
| C1 | `cena.py` | Monta a cela e renderiza os 5 quadros parados (um por plano) |
| C1 | `medir.py` | `medidas.json` com `passou`, `folha.png` e `olhos.png`; sai com 1 se algo falhar |
| C3 | `som.py` | Sintetiza o som a partir do `grafico.json` da C2, mede (LUFS, pico, cliques, cada evento a ±1 quadro) e desenha a envoltória; sai com 1 se algo falhar |

## Comandos, na ordem

Rode em `docs/design/armadura-cela`. `B` é o Blender sem janela.

```bash
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"
M="C:/Users/gedasio.filho/Animações/referencias/armadura-cela/berserk_armor_skull_pose.glb"
S="C:/Users/gedasio.filho/Animações/saida/armadura-cela/c1"

# 1. inventario.json e inspecao/*.png (~3 s)
"$B" --background --factory-startup --python inspecionar.py -- "$M" "$S"
# 2. os 5 quadros 1920x1080, 64 amostras: quadro-N.png e quadros.json (~47 s numa RTX 3050)
"$B" --background --factory-startup --python cena.py -- "$M" "$S"
# 3. medidas.json, folha.png e olhos.png
"$B" --background --factory-startup --python medir.py -- "$S"
```

Opções do `cena.py`: `--quadros 4,5` (só esses; o `quadros.json` mantém os outros), `--escala 50` (metade da
resolução, ~1 s por quadro com `--amostras 16`), `--amostras 32` (EEVEE; padrão 64).

### C2: a animação de 20 s (histórico; o `animar.py` atual é o da C2b, abaixo)

```bash
S2="C:/Users/gedasio.filho/Animações/saida/armadura-cela/c2"
# os 5 quadros parados com as correções da C2 (fixos/quadro-N.png, folha.png)
"$B" --background --factory-startup --python cena.py -- "$M" "$S2/fixos"
"$B" --background --factory-startup --python medir.py -- "$S2/fixos"
# só a cena avaliada, sem render: quadros.json e grafico.json (curvas a cada 0,1 s e os eventos para o som)
"$B" --background --factory-startup --python animar.py -- "$M" "$S2" --escala 50 --amostras 16 --so-grafico
# prévia completa 960x540, 16 amostras, MP4 a 60 fps
"$B" --background --factory-startup --python animar.py -- "$M" "$S2" --escala 50 --amostras 16 --mp4 previa-540p60.mp4
# critérios da animação (Python do sistema): medidas.json, grafico.png, folha-16.png; sai com 1 se falhar
python medir.py "$S2" --animacao
```

Opções do `animar.py`: `--quadros 360,1152` (só esses), `--de`/`--ate` (faixa), `--passo 2` (só os pares, MP4 a 30 fps
com os mesmos 20 s: rascunho), `--pular-existentes` (retoma um render cortado), `--so-grafico`, `--mp4 nome.mp4`.
A explosão (19,2 a 19,7 s) sai de dois renders da câmera parada no fim do P5, guardados em `explosao/`: `base.png`
(sem clarão) e `mascara.png` (alfa de um render só com a armadura, sem desfoque). O clarão é a base com azul em tela;
os impactos de mangá (branco, negativo com linhas, linhas) e a brasa dos olhos são pós-processo numpy sobre elas.

Tempo medido (RTX 3050, 20/11/2026), 960x540 com 16 amostras: P1 a P3 0,6-0,7 s por quadro, P4/P5 2,4-3,3 s (volume com
ladrilho de 1 px nos closes), impactos e preto ~0. A prévia inteira dá ~23 min, mais ~45 s de montagem e avaliação.
A 480x270 com 8 amostras e `--passo 2` (rascunho): 0,24 s por quadro, 161 s no total. A 1080p os closes usam
ladrilho 2 (com 1 eram 150 s por quadro), ~10 s por quadro com 64 amostras.

O que mudou da C1 para a C2 (`cena.py`): P4/P5 de frente para o rosto curvado e mirando acima dos olhos (a crista
fica atrás), f/8 e f/11; chama mais baixa (9 cm), com borda curta e veios escuros por dentro; banco de três lajes
talhadas sobre duas fiadas recuadas, com tom por pedra, encardido e topo mais escuro, fora do recorte de cima;
recortes a 20%/15% nos closes (sem o branco na ponta da ombreira); P2 a 0,4 m da grade com duas barras desfocadas na
frente da parede, que o `rebate` (9 W, ligado só às paredes, só no P2 e a 25% no P3) acende.

### C2b: a animação de 16 s (`animar.py` atual)

Pedido do usuário depois da prévia da C2 (21/11/2026), só três mudanças: o P3 saiu ("do nada tá se aproximando e
troca de ângulo") e o vídeo encurtou para 16 s; a névoa azul já rasteja no chão desde o P1; os olhos acendem como
brasa respirando ("muito tosca, dá para ser mais sutil").

| Trecho | Tempo | Quadros |
|---|---|---|
| P1 corredor pela grade | 0-6 s | 0-359 |
| P2 colado na grade | 6-11 s | 360-659 |
| P4 close no elmo | 11-14 s | 660-839 |
| P5 close nos olhos | 14-15,2 s | 840-911 |
| Explosão (clarão, branco, negativo, linhas, rescaldo) | 15,2-15,7 s | 912-941 |
| Preto | 15,7-16 s | 942-959 |

- **Brasa** (`p_brasa`, pode subir e descer): de 8,0 a 10,2 s, 3 pulsos de seno ao quadrado de ~0,73 s, com envelope
  de 0,5 a 1,0 e vale em 8% do envelope. É só a luz da órbita (`LUZ_BRASA_W` 0,025 W, raio 1,2 cm), sem núcleo e sem
  chama: com 0,3 W o pixel mais claro da órbita ia a 0,94.
- **Chama** (`p_chama`, nunca cai): 0 até 10,2 s, depois de 0,03 a 1 em 15,2 s (potência 1,8). O núcleo nítido entra
  em 0,8 s e a luz da órbita passa a ser a mais forte entre brasa e chama, sem salto.
- **Névoa**: `p_aura` sobe de 0 a 1 de 0 a 15,2 s (potência 1,3). Com aura 0 ela já tem 35% do azul, 60% da
  densidade e emissão de base 0,06 (`NEVOA_*_BASE` no `cena.py`).

```bash
S2B="C:/Users/gedasio.filho/Animações/saida/armadura-cela/c2b"
# rascunho: 480x270, 8 amostras, só os pares, MP4 a 30 fps (~130 s)
"$B" --background --factory-startup --python animar.py -- "$M" "$S2B/rascunho" --escala 25 --amostras 8 --passo 2 --mp4 rascunho.mp4
# só a cena avaliada, sem render: quadros.json e grafico.json com os eventos para o som (pulsos da brasa, nascimento)
"$B" --background --factory-startup --python animar.py -- "$M" "$S2B" --escala 50 --amostras 16 --so-grafico
# prévia completa 960x540, 16 amostras, MP4 a 60 fps
"$B" --background --factory-startup --python animar.py -- "$M" "$S2B" --escala 50 --amostras 16 --mp4 previa-540p60.mp4
# critérios (CRITERIOS_C2B no medir.py): medidas.json, grafico.png, folha-16.png; sai com 1 se falhar
python medir.py "$S2B" --animacao
```

Tempo medido a 960x540 com 16 amostras: P1 e P2 0,6 s por quadro, P4 1,7-2,9 s, P5 e clarão 3,2-3,3 s. A prévia
inteira dá ~18 min (360x0,6 + 300x0,62 + 180x2,2 + 72x3,25 s), mais ~30 s de montagem e avaliação.

### C3: o som (`som.py`)

O `som.py` lê do `grafico.json` da C2 **tudo** o que depende do tempo: duração, planos (nome, quadro de início e
distância mediana da câmera aos olhos), pulsos da brasa (`brasa_inicio_s`, `brasa_pulsos`, `p_brasa`), ignição
(`chama_nasce_s` na C2b, `chama_acende_s` na C2), névoa (`aura_s`), clarão, os 3 impactos, rescaldo (`rescaldo` na
C2b, `brasa` na C2), preto, `p_chama` e `p_aura`. Nenhum instante de evento fica no código: se a C2 mudar (um plano a
menos, cortes em outro lugar), basta rodar de novo. O ambiente de cada plano vem da distância da câmera (interpolado
entre 5 âncoras, os planos de 20/11/2026), não do nome do plano. O método de medida de cada evento sai do prefixo do
nome (`corte para`, `brasa pulso`, `chama nasce`/`faisca`, `nevoa`, `explosao`, `impacto`, `olhos apagando`/`brasa`,
`preto`; `brasa comeca` e `brasa vale` entram na medida do pulso); evento com nome novo faz o script parar com erro,
para não passar calado. Roda com o Python do sistema (numpy, scipy, matplotlib), mais o `node` (ferramenta de medida
da casa) e o ffmpeg. Leva ~15 s; mesma semente, mesmo wav byte a byte. Com o `grafico.json` da C2 o wav sai idêntico
ao da C3 aprovada (sha256 `63be7146…`, conferido em 21/11/2026).

| Camada | O que é | Guiada por |
|---|---|---|
| ambiente | room tone grave (3 faixas), goteira com eco de pedra, rangido de corrente; troca seca (5 ms) no corte, mais perto e mais seco a cada plano (reverb de 2,2 s com ecos no corredor, 0,7 s no close) | planos e distância da câmera |
| respiro (C2b) | a brasa respirando: um sopro grave e muito baixo (100 a 450 Hz, um fio de ar até 1,4 kHz no pico) por pulso, meio cosseno do vale ao pico e ao vale, no nível `p_brasa`² do pico (cresce do 1º ao 3º); some em 0,12 s depois do último vale | `brasa_inicio_s`, `brasa_pulsos`, `p_brasa` |
| zumbido | 49 Hz com 8 harmônicos, sobe uma quinta e cresce; degrau de perto em cada corte | ignição, `p_chama` |
| chama | crepitar macio (1,2 a 4,5 kHz, grade com jitter) desde o primeiro corte depois da ignição, sobre um chiado fino, mais a névoa | cortes, `p_chama`, `p_aura` |
| faísca | estalo agudo e vítreo de ignição, no nascimento da chama | ignição |
| explosão | sopro que sobe até o clarão; vácuo com apito fino no clarão; estouro grave no 1º impacto; tapa seco e agudo no 2º; baque com anel de armadura no 3º; na brasa, só o chiado, que morre | `clarao`, `impactos`, `brasa`, `preto` |

```bash
S2="C:/Users/gedasio.filho/Animações/saida/armadura-cela/c2"
S3="C:/Users/gedasio.filho/Animações/saida/armadura-cela/c3"
# 1. som.wav, medidas-som.json e som-envoltoria.png; sai com 1 se algum critério falhar
python som.py -- "$S2/grafico.json" "$S3"
# 2. junta o som ao rascunho (vídeo copiado, áudio AAC)
ffmpeg -y -hide_banner -i "$S2/rascunho/rascunho.mp4" -i "$S3/som.wav" -map 0:v:0 -map 1:a:0 \
  -c:v copy -c:a aac -b:a 256k -movflags +faststart "$S3/rascunho-com-som.mp4"
# 3. quando a prévia boa existir (rode o passo 1 de novo se o grafico.json mudou junto com ela)
ffmpeg -y -hide_banner -i "$S2/previa-540p60.mp4" -i "$S3/som.wav" -map 0:v:0 -map 1:a:0 \
  -c:v copy -c:a aac -b:a 256k -movflags +faststart "$S3/previa-540p60-som.mp4"
# 4. confere: uma faixa h264 e uma aac, com a mesma duração
ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,duration -of compact "$S3/previa-540p60-som.mp4"
```

O que o `medidas-som.json` confere, cada um com `passou` (LUFS, pico, cliques e amostra no limite vêm do
`../kirin/medir-som.cjs`, que o script roda sozinho numa cópia `medir-som-kirin/kirin.wav`; ele imprime "NÃO PASSOU"
pelos critérios de roteiro do Kirin, que não valem aqui):
- LUFS integrado entre -23 e -18 (alvo -20); pico verdadeiro ≤ -1 dBTP (teto do limitador -1,5); 0 cliques; nenhuma
  amostra no limite; amostras = duração x 48 kHz;
- corte para o preto: meio cosseno de 4 ms terminando no quadro do preto, silêncio digital depois, e o nível 10 a 5 ms
  antes ≥ -60 dBFS (é corte, não fade);
- **cada evento do `grafico.json` achado no som final a ±16,7 ms (1 quadro)**: troca de ambiente nos cortes (soma do t
  de Welch em 3 faixas até 1 kHz, blocos de 20 ms; acima de 1 kHz o crepitar é textura esparsa e puxava a medida),
  ataque na faísca, impactos e brasa (energia de 4 ms sobre a dos 20 ms anteriores), queda no clarão, última amostra
  não nula no preto; cada detecção também exige força mínima (6 dB no ataque e na queda, 4 dB na troca);
- **C2b, pulsos da brasa**: cada pulso casado pela forma inteira (correlação da envoltória de 120 a 450 Hz com a do
  respiro, do vale anterior ao seguinte, ±100 ms em passos de 0,5 ms; o topo de um sopro é chato e o máximo dele anda
  ao acaso), a ±16,7 ms, com o pico ≥ 6 dB acima do vale; e cada pulso ≥ 1 dB acima do anterior. Para a C3b:
  `python som.py -- "$S/c2b/rascunho/grafico.json" "$S/c3b"` e o mux do passo 2 com `c2b/rascunho/rascunho.mp4`;
- a janela de 0,1 s mais alta fica na explosão, e a mais alta antes do clarão fica ≥ 6 dB abaixo dela; o zumbido segue
  `p_chama` (correlação ≥ 0,8) e a fundamental sobe ≥ 1,3x; a faísca sobe ≥ 6 dB; os golpes são diferentes (centróide
  ≥ 1,5x); na brasa só o chiado (≥ 10 dB acima do grave) e ele morre ≥ 6 dB; o 1º plano fica ≤ -40 dBFS.

Os botões para ajustar depois de ouvir ficam no topo do script: `GANHO_DB`, `ANCORAS_DO_AMBIENTE`, `CELA`,
`GOTEIRAS`, `ZUMBIDO_HZ`, `SOPRO_S` e `--semente`. O `som-envoltoria.png` desenha o RMS de cada grupo na linha do tempo
do `grafico.json`, as curvas da animação embaixo (a cor segue a entidade) e um zoom da explosão com o quadro marcado e
o instante medido de cada evento. **Medir não é ouvir:** os números conferem volume, pico, cliques e o casamento com a
animação; timbre e gosto só o ouvido decide.

## Os 5 quadros (`QUADROS` e `CAMERAS` no topo do `cena.py`)

| Quadro | Plano | Câmera | p_chama | p_aura | Render 1080p/64 |
|---|---|---|---|---|---|
| 1 | P1 corredor, grade no meio do quadro | 4,2 m dos olhos, 32 mm | 0 | 0 | 7,2 s |
| 2 | P2 colado nas barras (barra desfocada na frente, f/2) | 2,4 m, 50 mm | 0,08 | 0 | 6,7 s |
| 3 | P3 plano médio: banco, correntes, armadura inteira | 1,9 m, 21 mm | 0,3 | 0,3 | 7,6 s |
| 4 | P4 close no elmo | 0,58 m, 50 mm, f/4 | 0,65 | 0,7 | 10,0 s |
| 5 | P5 close nos olhos | 0,30 m, 50 mm, f/5,6 | 0,95 | 1 | 10,5 s |

## O que a inspeção achou (e o que saber antes da C2)

- **Malha estática, já sentada, sem rig.** Escala aplicada 0,010185 (o .glb vem em ~cm). Tudo fica sob o empty
  `armadura`.
- **`Object_10` tem 24 vértices** (cubo com normais separadas), não 8: o filtro de sobra é `<= 24`. Fica com
  `hide_render` e `hide_viewport` (fora do raio também).
- **A cabeça está curvada: o rosto olha 30° para baixo.** Raio reto em +Y bate no topo do elmo. A busca testa 0 a 45° e
  fica com o par de órbitas mais fundo com a boca na frente do elmo (acima de ~50° o raio acha o vão do queixo).
  `inspecao/rosto.png` mostra o elmo nesse ângulo com uma bolinha em cada órbita achada.
- **As órbitas são rasas** (~3,7 cm atrás da testa, sem fenda vazada): o critério é o par simétrico mais fundo, não
  limiar por componente (que pegava sulco da crista ou o vão do queixo). Bocas: (-0,038; 0,002; 1,268) e
  (0,050; 0,008; 1,272) m; o modelo não é simétrico.
- **Assento:** o ponto mais baixo do corpo sobre o banco fica em z = 0,426 m; o banco tem topo em 0,430 (4 mm de
  contato, 132 cm² a menos de 1 cm). A frente do banco fica 3 cm atrás da panturrilha (y = -0,02); parede do fundo 3 cm
  atrás das costas.
- **Pulsos:** boca da manopla (`Object_7`, topo de cada lado); eixo do antebraço pela linha da frente, achada por raio.
  As correntes escolhem âncora (x 0,75 a 1,0) e queda com menos elos encostando na malha (0 nos dois lados); com âncora
  atrás do ombro elas sumiam atrás do braço.
- **Luz ligada a objeto (light linking):** os recortes acendem só armadura, correntes e banco (o de cima pega o elmo, os
  de lado não, senão o rosto acende com o olho apagado); a luz do corredor acende só a grade. Sem isso a luz de
  recorte acendia a parede, a 3 cm das costas.
- **Parâmetros que a C2 anima** (todos em `aplicar_quadro`): nós Value `p_chama` e `p_tempo` no material `chama`;
  `p_aura` e `p_tempo` no `nevoa`; `p_chama` no material do elmo (`surface_004`); `p_nucleo` no `nucleo`; energia de
  `luz_olho_0` e `luz_olho_1`; `hide_render` dos domínios `chama_0`/`chama_1` (escondidos com p_chama = 0). O elmo
  emite no máximo `FRACAO_ELMO` = 12% do brilho da chama (força x espessura típica).
- **View transform Standard** (como no cavaleiro). Volume do EEVEE com início e fim por plano (`vol` em `CAMERAS`):
  apertado em volta do assunto para a chama de 1-2 cm ter resolução.

## O que o `medir.py` confere (`medidas.json`)

- **escuro:** luma média (Rec.709 sobre o PNG) <= 0,06 nos quadros 1 a 3;
- **olho apagado no P1:** luma_p95 da região das órbitas < 0,05;
- **chama crescendo:** fração azul na região da chama sobe P2 < P3 < P4 < P5. Azul = B > 1,5R **e B > 0,08**: sem
  o piso, o metal preto com reflexo frio contava como azul com a chama apagada (a fração só com B > 1,5R vai junto);
- **folga com o banco:** vão <= 1 cm e interpenetração <= 1 cm, por raio na cena montada (banco tirado do raio);
- **Object_10:** `hide_render` em todos os quadros.

As regiões são por raio, como no cavaleiro: pixel cujo raio da câmera entra na caixa antes de bater em algo opaco
(barra, mão, metal). A **região da chama** é o domínio da chama (sobe 13 cm); a **região da órbita** é uma caixa de
4,4 x 4 cm na boca da órbita. O "olho apagado" usa a órbita porque o domínio da chama cobre a crista, que o recorte de
cima acende (luma_p95 0,12 no P1 sem chama).

## Arquivos gerados (em `saida/armadura-cela/c1/`)

- `inventario.json`, `inspecao/objetos.png` (frente e lado, uma cor por objeto), `inspecao/visor.png` (profundidade do
  rosto com as órbitas), `inspecao/rosto.png`;
- `quadro-1.png` a `quadro-5.png` (1920x1080) e `quadros.json` (parâmetros, câmera, regiões por raio, folga, correntes,
  tempos);
- `medidas.json`, `folha.png` (3x2 com legenda) e `olhos.png` (recorte ampliado da região dos olhos).
