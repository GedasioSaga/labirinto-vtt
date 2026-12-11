# Bola de raio (cena `golpe/kirin`, versão 2D)

Cena de 14 s para o trailer do RPG: tempestade, uma faísca acende no céu, os raios convergem para ela e ela cresce até virar uma BOLA MASSIVA DE ELETRICIDADE (núcleo preto, borda ciano, plasma correndo na superfície); carregada, ela pulsa cada vez mais rápido, recua, cai em linha e o impacto abre uma cratera; o céu abre e a cena some em preto.

Até 17/11/2026 esta cena era o Kirin (a fera de raio do Sasuke). O usuário trocou o bicho pela bola, com o mesmo roteiro e os mesmos tempos; plano em `~/.claude/plans/dreamy-giggling-owl.md` (Parte A, etapas A1, A2 e A3). A versão do Kirin aprovada, com o hash do `kirin.mp4`, fica intocada em `%USERPROFILE%\Animações\saida\kirin\` (cópia em `reserva-2026-11-17\`). Os nomes de arquivo, de export e das batidas do roteiro (`ROTEIRO_DO_KIRIN`, `rugidoInicio`, `mergulhoInicio`...) ficaram os do Kirin; o que mudou de nome foi o que se vê e o que se ouve.

**Estado (17/11/2026):** A1 (0 a 7 s) e A2 (7 a 14 s) prontas no visual; A3 trocou o som. **O visual ainda não foi aprovado pelo usuário** e a gravação final de 1080p60 não foi feita (comando abaixo).

- Cena: `client/src/animacoes/golpe/kirin.ts` (+ `kirin.json`, + `kirin.test.ts`)
- Protótipo: `prototipo.html` (gerado por `montar.cjs` a partir de `fonte.html`; three@0.186.1 da CDN, precisa de internet)
- Ferramentas desta pasta: `medir.cjs` (a medida final), `medir-quadros.cjs` (custo e luma quadro a quadro, sem gravar), `medir-som.cjs` (som), `medir-bola.cjs` (gráfico do movimento e luma do miolo e da borda), `tirar-quadros.cjs` (quadros soltos e folhas). `extrair-traco.py` é do Kirin: o `kirin/traco.json` só serve ao Kirin 3D arquivado (`_campoDoKirin.ts`).
- Diagrama: `linha-do-tempo.html` (ver `INDEX.md`)
- Saída da bola: `%USERPROFILE%\Animações\saida\bola-de-raio\` (prévias em `a1\`, `a2\` e `a3\`). **Nunca grave nem meça em `saida\kirin\`.**

## Linha do tempo (constantes em `ROTEIRO_DO_KIRIN`)

| Tempo (s) | Imagem | Som |
|---|---|---|
| 0 a 3,0 | **Tempestade.** Nuvem acende em 0,6; raios na nuvem em 1,4 e 2,1; ramo atrás da serra em 2,6 | chuva, trovão distante, estalidos, ramo e ribombo |
| 3,0 | o bolsão abre | sopro grave que puxa o ar |
| 3,5 | a faísca acende onde ficava o olho | **ignição**: estalo seco, "tsiu" subindo em 80 ms, grão fino e soco grave; some em menos de 0,5 s |
| 3,6 a 7,0 | os arcos convergem e a bola cresce sem pausa | **arcos convergindo**: um por arco que chega (`ARCOS_QUE_CONVERGEM` = `CHEGADAS_DOS_ARCOS`), zip subindo enquanto a ponta corre, estalo e baque na chegada, do lado de onde ele vem, mais fortes com o raio; zumbido elétrico crescendo |
| 7,0 a 9,5 | **Carga máxima.** O pulso acelera de 1,6 para 3,2 Hz, a bola crepita e 6 arcos descem até as serras | **zumbido de carga** subindo uma oitava, pulsando na mesma batida da borda (`batidaDaCarga`), **crepitar** com um grão por arco da beira (`ARCOS_NA_SUPERFICIE`), **pulso** grave em 7,56 · 8,04 · 8,45 · 8,83 · 9,18 s (`PULSOS_DA_CARGA`), rajadas |
| 7,3 · 7,75 · 8,2 | painéis de mangá: núcleo rachado, serra rachando, bola vista de baixo | golpe do painel (o mundo abaixa enquanto o quadro segura) |
| 9,5 a 9,8 | **Recuo.** A bola compacta, sobe e treme | **sucção** (a chuva quase some) |
| 9,8 a 10,3 | **Queda** acelerando, com estica e speed lines | **whoosh** subindo até o toque (ar largo dos dois lados + o rasgo e os ramos da coluna) |
| 10,3 | toque no chão | estrondo, o ponto mais alto |
| 10,3 a 10,85 | branco que segura | cauda do estrondo e zunido |
| depois | impact frame (10,85 a 10,958), anel, cratera, céu abrindo (11,5), estrelas (11,9), chuva zera (12,4), preto de 13,2 a 14,0 | onda de choque, respingos, pedras, ribombo, faíscas da cratera, apaga em 13,75 |

Clarões de tela cheia declarados: `JANELAS_DE_CLARAO_DO_KIRIN`. Movimento reduzido: sem painéis, sem impact frame, sem recuo; o som tira os golpes deles e a sucção, toca trovões, carga e estrondo a 60% e a carga respira pela metade, como a borda.

## Como montar, gravar e medir

Da raiz do repo. **Gravação final (só depois de o usuário aprovar o visual):**

```
node scripts/gravar-cena.cjs golpe/kirin --saida "C:/Users/gedasio.filho/Animações/saida/bola-de-raio"
node docs/design/kirin/medir-bola.cjs --grafico "C:/Users/gedasio.filho/Animações/saida/bola-de-raio"
node docs/design/kirin/medir-som.cjs --pasta "C:/Users/gedasio.filho/Animações/saida/bola-de-raio" --movimento "C:/Users/gedasio.filho/Animações/saida/bola-de-raio/grafico.svg"
node docs/design/kirin/medir.cjs --pasta "C:/Users/gedasio.filho/Animações/saida/bola-de-raio"
```

- `montar.cjs` gera o `prototipo.html` (Repetir, Som, Câmera lenta, Tela cheia, Movimento reduzido).
- `medir.cjs --pasta <pasta>` mede `kirin.mp4` e `kirin.wav` dessa pasta e grava as provas nela (`suavidade.json`, `flashes.json`, `som.json`, `envoltoria.png`, `prototipo.json`, `prints\`). Sem `--pasta` vale o padrão antigo, `saida\kirin`. Com `--so video` basta o MP4 (serve para uma prévia sem som).
- `medir-som.cjs --movimento <grafico.svg>` grava também `movimento-e-som.png`: a envoltória do som embaixo do gráfico do movimento, no mesmo eixo de tempo.
- Só o som, sem gravar vídeo de verdade (foi como a A3 mediu): `gravar-cena.cjs` com `--fps 2 --largura 320 --altura 180` numa pasta de teste gera o `kirin.wav` em segundos; o vídeo minúsculo que sai junto pode ir fora.

Testes e tipos, em `client/`: `npx vitest run src/animacoes/golpe/kirin.test.ts` e `rtk proxy npx tsc --noEmit`.

## Medidas do som (A3, 17/11/2026)

Sobre `saida\bola-de-raio\a3\kirin.wav` (48 kHz, 16 bits, estéreo, 14 s; render offline do `gravar-cena.cjs`, Edge 157). Tudo em `a3\som.json`.

| O quê | Valor | Meta | Passou |
|---|---|---|---|
| Volume integrado | −19,8 LUFS | −23 a −18 | sim |
| Pico verdadeiro | −2,2 dBTP; nenhuma amostra cortada | até −1 | sim |
| Cliques | 0 | 0 | sim |
| Pico da cena | janela mais alta em 10,37 s (−11,2 dBFS) | 10,3 a 10,45 s | sim |
| Carga abaixo do estrondo | 4,94 dB (carga −16,2 dBFS em 9,20 s) | 3 a 10 dB | sim |
| Tempestade abaixo da carga | 19,7 dB (0 a 3 s em −35,9 dBFS) | 10 dB ou mais | sim |
| Branco abaixo do estrondo | 10,25 dB | 8 dB ou mais | sim |
| Fim em silêncio | últimos 0,2 s em zero digital | abaixo de −60 dBFS | sim |
| Chuva some depois de 12,6 s | 39,6 dB abaixo do nível em 1,0 s | 20 dB ou mais | sim |

O gráfico `a3\movimento-e-som.png` põe a envoltória embaixo do raio, do centro e da carga da bola: o som cresce com o raio de 3,6 a 7 s, pulsa na carga e tem o pico no toque. `a3\previa-com-som.mp4` é o vídeo da prévia A2 (1280x720, 60 fps; o visual não mudou na A3) com este som. As medidas visuais da A2 estão em `a2\medir\` e `a2\medir-reduzido\`.

## Defeitos conhecidos (relatados na A2, ainda abertos)

- O close 1 (núcleo rachado) tem um Voronoi que lê como casco de tartaruga.
- A crista do close 2 (serra rachando) está plana.
- Na queda, em 10,28 s, a estica vira um ovo.
- Em 12,5 s a fumaça da cratera vira uma silhueta.
- Em 3,3 s aparece uma mancha.
- O protótipo trava ~2 s ao abrir, compilando os shaders, antes de a cena tocar.
- Os 6 arcos que descem até as serras (7,04 a 9,14 s) não têm som próprio: soam só as rajadas e o crepitar em volta.

## O que não foi verificado por máquina

- **Timbre do som.** Medir não é ouvir: os números dizem volume, pico, cliques e a ordem das batidas. Se a ignição, os arcos, o zumbido da carga e o whoosh soam bem, só o ouvido decide. Ninguém ouviu o `a3\kirin.wav` ainda.
- **Som do protótipo.** O medido foi o WAV gerado fora do tempo real; o som tocando ao vivo no navegador não foi medido nem ouvido.
- **A prévia com som** junta o vídeo da A2 com o som da A3 por ffmpeg; a gravação de verdade com os dois juntos é a final, ainda não feita.
- **A cena no app.** Nenhum outro arquivo de `client/src` usa esta cena: ela ainda não está ligada a nenhuma tela do jogo.
