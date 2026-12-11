---
name: gravar-trailer
description: Grava uma cena do pacote de animações quadro a quadro e exporta MP4, GIF, WAV e folha de contato para trailer (scripts/gravar-cena.cjs).
disable-model-invocation: true
---

# Gravar trailer de uma cena

Transforma uma cena 3D do pacote (`client/src/animacoes/<tipo>/<id>.ts`) em vídeo, GIF e som,
**sem perder quadro**: o tempo não vem do relógio. Cada quadro é desenhado na hora certa
(quadro 0 = 0 s, quadro 1 = 1/60 s...) com a placa de vídeo, como no jogo.

## O comando

Rode da raiz do repo (`C:/dev/labirinto`):

```
node scripts/gravar-cena.cjs <tipo>/<id> --saida "C:/Users/gedasio.filho/Animações/saida/<id>"
```

Exemplos:

```
node scripts/gravar-cena.cjs logo/dragao-chamas-negras --saida "C:/Users/gedasio.filho/Animações/saida/dragao-chamas-negras"
node scripts/gravar-cena.cjs batalha/espadas-cruzadas --saida "C:/Users/gedasio.filho/Animações/saida/espadas-cruzadas"
```

**Use sempre o `--saida` acima para o usuário.** Sem ele, a gravação cai em `client/dist-cena/<id>/`,
dentro do repo (essa pasta ainda não está no `.gitignore`).

Também aceita o caminho do `.ts` no lugar de `<tipo>/<id>`. O `.json` ao lado da cena precisa ter
`duracaoNaturalS`; se a cena fica em loop, também `loopInicioS` e `loopPeriodoS`.

## Opções

| Opção | O que faz | Padrão |
|---|---|---|
| `--saida <pasta>` | onde salvar | `client/dist-cena/<id>/` |
| `--fps <n>` | quadros por segundo do vídeo | 60 |
| `--largura <px>` / `--altura <px>` | tamanho do vídeo (números pares) | 1920 x 1080 |
| `--duracao <s>` | quanto tempo gravar | com loop: início do loop + 2 voltas; sem loop: a duração natural |
| `--sem-som` | grava só a imagem | com som |
| `--reduzir-movimento` | grava a versão calma da cena (para quem pede menos movimento) | desligado |
| `--nome <texto>` | o nome que a cena escreve na tela (aberturas de batalha) | sem nome |
| `--permitir-software` | grava mesmo sem a placa de vídeo (fica mais lento e pode sair diferente) | para com erro |

## O que sai na pasta

| Arquivo | O que é |
|---|---|
| `<id>.mp4` | o vídeo para o trailer: H.264, qualidade alta (crf 18), cores BT.709, com o som em AAC |
| `<id>.gif` | GIF de 960 px a 30 fps para redes e README. Se a cena tem loop, é **uma volta só**, que emenda sem tranco quando repete |
| `<id>.wav` | o som puro, 48 kHz estéreo, para mixar na edição |
| `folha-de-contato.png` | 16 quadros espalhados pela cena, com o tempo embaixo de cada um: confere o ritmo num olhar só |
| `quadros/0000.png ...` | cada quadro em PNG no tamanho cheio, para editor de vídeo. **Ocupa espaço**: ~1,4 MB por quadro em 1080p (12,5 s a 60 fps passam de 1 GB) |
| `medidas.json` | números da gravação: quadros, duração, tempo de desenho por quadro (p50/p95), placa de vídeo usada, pico do som em dBFS e se alguma amostra cortou |

## Para conferir depois de gravar

1. Abra a `folha-de-contato.png`: os 16 quadros contam a história da cena? Início e fim pretos são o fade da própria cena.
2. No `medidas.json`, `som.houveCorte` precisa ser `false` e `webglPorSoftware` também.
3. Assista ao `.mp4`. Medir não é ouvir: o som precisa de ouvido humano.

## Avisos que podem aparecer

- **"gifski de linha de comando não encontrado"**: o gifski que o winget instala é o aplicativo de janela, que não roda por
  comando. O GIF sai assim mesmo, feito pelo ffmpeg, com cores um pouco piores. Para o gifski de verdade: baixe o zip do
  CLI em github.com/ImageOptim/gifski/releases (ou `cargo install gifski`) e ponha no PATH.
- **"o WebGL veio POR SOFTWARE"**: o navegador não pegou a placa de vídeo. Confira o driver; só use `--permitir-software` se aceitar o resultado.
- **"ffmpeg não está no PATH"**: `winget install Gyan.FFmpeg` e abra um terminal novo.
