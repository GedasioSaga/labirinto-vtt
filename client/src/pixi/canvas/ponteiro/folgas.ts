/**
 * AS FOLGAS DE CLIQUE do ponteiro do editor (`PixiCanvas.tsx`, Fase 3 da
 * arrumação): abaixo delas o gesto é clique, acima é arrasto. Saíram do topo do
 * canvas para o pointerdown, o pointerup e o pointermove lerem o mesmo número.
 */

// Abaixo disso (em unidades de mundo) o pointerup da ferramenta "Luz" trata
// como clique simples (sem arrasto de verdade) e usa o raio padrao do grid,
// em vez do raio arrastado — evita que um micro-tremor do mouse vire luz
// minuscula sem querer.
export const LIGHT_CLICK_THRESHOLD = 5

// Ferramenta Região: abaixo disto (px de mundo, do ponto bruto do pointerdown
// ao do pointerup) o gesto é um CLIQUE — mais um ponto do traçado ponto a
// ponto. Acima, é um ARRASTO e vira um retângulo inteiro, como Sala e Chão.
// Mesmo valor e mesma razão do LIGHT_CLICK_THRESHOLD acima: um micro-tremor
// de mão não pode mudar o significado do gesto.
export const REGION_DRAG_THRESHOLD = 5

/**
 * Pino de viagem com a Selecionar: até esta distância (px de TELA) entre
 * apertar e soltar, o gesto é CLIQUE e atravessa a passagem; passou disso, é
 * arrasto e move o pino. O mesmo limiar do arrasto de Região: a mão treme um
 * pouco no clique, e esse tremor não pode virar "mover o pino 2 px".
 */
export const TRAVEL_CLICK_SLOP_PX = REGION_DRAG_THRESHOLD

// Folga (px de mundo) para pegar o token JÁ selecionado errando por pouco.
// Passeio cego de 16/09/2026: pressionar poucos px fora do token virava
// arrasto da VISTA e ainda limpava a seleção — o castigo por errar a mira era
// perder de vista o que se estava fazendo. Dentro desta folga o gesto é o que
// a pessoa quis: arrastar o token que está destacado na tela.
export const SELECTED_TOKEN_GRAB_SLOP = 8
