# Logo do dragão em chamas negras (protótipo)

Cena da logo: uma cabeça de dragão tribal, frontal e de uma cor só, pega fogo em chamas negras. O desenho é original e não decalca a imagem de referência. A cena mora em `client/src/animacoes/logo/dragao-chamas-negras.ts`, com o `.json` e o `.test.ts` ao lado. **Ainda não está registrada no app.**

## O que acontece, segundo a segundo

| Tempo | O que se vê | O que se ouve |
|---|---|---|
| 0 a 0,8 s | Do preto, a logo surge em ardósia com contorno violeta, sobre um fundo escuro com poço violeta e névoa que gira devagar. | Ronco grave entrando. |
| 0,8 a 1,6 s | Brasas acendem no pé da logo, nos bigodes e no queixo. | O ronco cresce. |
| 1,6 a 3,2 s | Chamas negras sobem do pé ao topo: miolo preto, borda violeta e magenta, frente rasgada e fagulhas. A câmera dá um tranco curto. | Sopro de ignição em 1,6 s e estalos esparsos. |
| 3,2 a 4,5 s | A logo arde inteira, com distorção de calor e olhos acesos. | Ronco cheio, que desce para um vale em 4,5 s. |
| 4,5 s em diante | Volta de 4 s que se repete sem emenda: o quadro em 4,5 s é igual ao de 8,5 s, 12,5 s e assim por diante. | O ronco respira no mesmo período, com estalos. |

Com **movimento reduzido**, nada sobe nem treme e não há fagulhas: a logo escurece no lugar, com um brilho violeta parado.

## Como abrir e regenerar

- **Abrir:** `prototipo.html` direto no navegador. Precisa de internet, porque o three@0.186.1 vem da CDN jsdelivr. Os controles são Repetir, Som, Câmera lenta, Movimento reduzido e Tela cheia.
- **Remontar o protótipo** depois de mexer na cena: `node docs/design/logo-dragao-chamas-negras/montar.cjs`, rodado da raiz do repo.
- **Logo parada (SVG e PNG de 1024 px):** `node docs/design/logo-dragao/desenhar.cjs`. Lê o mesmo desenho da cena, grava em `docs/design/logo-dragao/` e copia para `%USERPROFILE%\Animações\logo\`. Com `--folha <png>` gera também uma folha com a logo em 1024, 128, 64 e 32 px.

## O que foi verificado (04/11/2026)

- `rtk proxy npx tsc --noEmit` passou sem erro no projeto inteiro.
- `npx vitest run src/animacoes/logo/dragao-chamas-negras.test.ts` deu 7 de 7 aprovados. Os testes cobrem:
  - determinismo;
  - fade sempre entre 0 e 1;
  - loop fechando com diferença abaixo de 1e-6;
  - nada salta de um quadro para o seguinte a 60 Hz;
  - frente das chamas amostrada a cada 0,1 s, subindo só entre 1,6 e 3,2 s;
  - movimento reduzido.
- Quadros vistos no Edge com GPU (RTX 3050 via ANGLE D3D11) em 0,5, 1,2, 2,4, 4,0 e 6,0 s, mais o reduzido em 4,0 s. Também foi conferido que 4,5 s e 8,5 s são iguais.
- Medição ao vivo com 390 quadros: p95 de 16,8 ms, nenhuma tarefa longa e nenhum erro no console.
- `node scripts/conferir-som.cjs` aprovou o som: -18,3 LUFS, pico verdadeiro de -3,6 dBTP e nenhum clique, inclusive no corte do app em 4,5 s.

## O que NÃO foi verificado

- **O som não foi ouvido, só medido.** Os estalos ficam baixos perto do ronco (cerca de -40 dB no espectrograma) e talvez peçam mais força.
- A emenda do áudio depois de 4,5 s não foi medida: a ferramenta só renderiza até a duração natural.
- Não foi testado em tela estreita (celular), GPU fraca, TV nem Safari.
- Não foi testado dentro do app, porque não está registrado. Lá o motor fecha o áudio em 4,5 s e o fade nunca volta ao preto. Para manter o loop, o app precisaria de um modo de repetição.
- Não foi gravado em MP4 nem GIF.
- As fendas tribais da logo somem em 32 px. Em 64 px a logo ainda lê.
