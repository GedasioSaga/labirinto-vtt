# Transição "Cabine" (subindo e descendo)

Item 3c de `docs/planos/mecanicas-novas/PLANO.md`. O pedido do dono, em PEDIDOS.md ("Ideias novas aceitas", item 5), é: "Elevadores e plataformas, seria legal ter animação subindo e descendo".

**Estado: rascunho para o dono aprovar.** As duas cenas não estão em `client/src/animacoes/aprovadas.json` e não foram para o pacote assinado (`scripts/pacote-animacoes.cjs` não rodou). O protótipo para olhar é `prototipo.html`. Ele é gerado por `montar-prototipo.cjs` a partir de `prototipo.modelo.html`, com o mesmo código que vai no pacote.

## Arquivos

| Onde | O quê |
|---|---|
| `client/src/animacoes/transicao/_cabine.ts` | a cena, o roteiro em funções puras do tempo e o som |
| `client/src/animacoes/transicao/cabine-subindo.ts` + `.json` | "Cabine subindo", 5 s |
| `client/src/animacoes/transicao/cabine-descendo.ts` + `.json` | "Cabine descendo", 5 s |
| `client/src/animacoes/transicao/cabine.test.ts` | o roteiro nos dois sentidos, o fade, o movimento reduzido e a ordem do som |
| `client/e2e/task-jornada-cabine.spec.ts` | a jornada só por gestos: o mestre escolhe no pino e a jogadora vê |

## Como o mestre escolhe

O mestre seleciona o pino de viagem da parada (ferramenta Pino e clique no pino) e abre "Mais da viagem". Na seção "Transição ao atravessar", ele escolhe "Cabine subindo" ou "Cabine descendo". A jogadora que tocar "Passar" vê a cabine antes de chegar à outra cena. As duas só aparecem na galeria quando o pacote assinado as trouxer.

## Roteiro (5 s)

- **0 a 0,6 s:** a cena entra do preto. De 0,15 a 0,95 s, a grade sanfonada fecha da direita para a esquerda e trava.
- **1,05 s:** o freio solta, a cabine dá uma folga de 1,2 cm e a lâmpada pisca.
- **1,15 a 4,05 s:** a viagem de um andar (3,4 m). A velocidade sobe em rampa de cosseno até 1,62 m/s e volta a zero. A laje passa pela grade no meio do caminho.
- **4,05 s:** o freio pega. O piso passa 1,2 cm do ponto e assenta no cabo.
- **4,35 a 5 s:** a cena volta ao preto.

Subindo, a cabine chega a um corredor mais quente e claro. Descendo, chega ao porão frio, com arandela azulada.

O movimento reduzido não mexe a câmera: sem tremor, sem aceno e sem piscada. A grade fecha igual. A troca de andar é um corte no meio da viagem, a 2,6 s, dentro de um mergulho de 0,25 s ao preto.

## Provas (`provas/`)

| Prova | Arquivo |
|---|---|
| Gráfico a cada 0,1 s (altura, velocidade, grade, lâmpada, cortina e som) | `grafico-movimento.png` |
| Folhas de contato de 12 quadros | `folha-de-contato-subindo.png`, `folha-de-contato-descendo.png` |
| Medidas (a cada 0,1 s e conferências finas a 0,01 s) | `medidas.json` |
| Som: `.wav`, espectrograma e medidas do `scripts/conferir-som.cjs` | `cabine-*.wav`, `cabine-*-espectrograma.png`, `cabine-*-medidas.json` |
| A jornada: prints e relato com p95 e tarefas longas | `../jornada-*.png`, `../jornada-relato.txt` |

Para gerar de novo:

1. Grave os quadros com `node scripts/gravar-cena.cjs client/src/animacoes/transicao/cabine-subindo.ts --fps 10 --largura 960 --altura 540 --saida <pasta>`, e o mesmo para `cabine-descendo.ts`.
2. Rode `node docs/design/mecanicas/cabine/gerar-provas.cjs <pasta da subida>/quadros <pasta da descida>/quadros`.

Som medido: -18,9 LUFS nos dois sentidos, contra -18,6 LUFS da mediana das aprovadas. O pico verdadeiro é -1,9 dBTP subindo e -3,2 dBTP descendo. Não há cliques nem cortes. Medir não é ouvir: o dono precisa ouvir os `.wav`.
