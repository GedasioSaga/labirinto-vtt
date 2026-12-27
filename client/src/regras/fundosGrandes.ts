/**
 * A CHAVE DOS FUNDOS GRANDES (27/12/2026): o fundo da cena que cobre o mapa inteiro sem repetir o ladrilho. `false` = tudo como
 * na 0.6.64: o ladrilho, o retângulo do mapa sobre a margem escura e as miniaturas de antes. O arquivo do mapa é o mesmo com
 * ela ligada ou desligada. Onde ela corta: `pixi/fundo/criarDesenho.ts` (o desenho), `pixi/canvas/desenho/gradeDoMapa.ts` (a
 * borda) e `lib/vista/miniaturasDosFundos.ts`. Só se liga depois de visto na tela, no mestre e na jogadora.
 */
export const FUNDOS_GRANDES: boolean = false
