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

/**
 * Traçado ponto a ponto — quanto tempo pode passar entre SOLTAR um toque e
 * APERTAR o seguinte para os dois ainda contarem como "duplo clique".
 *
 * O evento `dblclick` do navegador tem janela FIXA de ~500 ms e não consulta o
 * sistema operacional. No Windows a velocidade do duplo clique é uma régua do
 * usuário, de ~200 ms a ~900 ms: quem a deixou lenta — ou quem simplesmente
 * mira com calma no último vértice antes de bater de novo — batia dois toques
 * que o Windows chama de duplo clique, o Chromium não, e a forma não fechava
 * (passeio de 20/09/2026; medido de novo em 21/09/2026 com 700 ms). 900 ms é o
 * TETO dessa régua: é o gesto mais lento que o próprio sistema ainda chama de
 * duplo clique, e nada além disso — dois cliques mais espaçados continuam
 * sendo dois vértices, como sempre foram.
 *
 * A janela é medida do `pointerup` do primeiro toque ao `pointerdown` do
 * segundo, isto é, a PAUSA entre os toques. Quanto tempo o dedo ficou no botão
 * é outra coisa: quem mira com calma segura mais, e isso não transforma o
 * gesto em dois cliques separados.
 */
export const FECHAMENTO_DOIS_TOQUES_JANELA_MS = 900

/**
 * E os dois toques precisam cair no MESMO lugar, em px de TELA. Sem isto,
 * dois vértices cravados em sequência rápida — o gesto normal de quem desenha
 * — fechariam a forma sozinhos. 8 px é o dobro da folga que o Windows dá ao
 * duplo clique (`SM_CXDOUBLECLK`, 4 px por padrão) e continua muito menor que
 * a distância entre dois cantos que alguém quis desenhar de propósito.
 *
 * Em px de tela, e não de mundo, de propósito: a folga é da MÃO, e a mão não
 * fica mais firme porque o mapa está com zoom afastado.
 */
export const FECHAMENTO_DOIS_TOQUES_TOLERANCIA_PX = 8

/**
 * Abaixo disto (px de mundo) o passo é resto de ponto flutuante, não
 * movimento: presa no encaixe, a peça receberia um passo de 1e-13 a cada
 * pointermove, e cada um refaria o desenho do mapa à toa.
 */
export const GUIDE_MOVE_EPSILON = 1e-6

/** Folga de clique do pino, em px de TELA — o alvo do dedo não encolhe com o zoom. */
export const PIN_TAP_TOLERANCE_PX = 6

// Tolerância (em px de TELA) do "ímã" de vértice ao desenhar Parede, Linha e
// Escada e ao arrastar a ponta de uma parede: se o ponto cai dentro deste raio
// de um vértice já existente (ponta de outra parede, vértice de região, ponta
// de outra linha/curva — ver findNearestExistingVertex), gruda EXATAMENTE
// nesse vértice em vez de ficar solto perto dele. Em px de tela desde o pedido
// 3 (fatia 4), como a guia: em px de mundo o ímã ficava largo demais com o
// zoom afastado e sumia com o zoom próximo. O canvas converte pelo zoom de
// agora (`vertexMagnetTolerance`).
export const VERTEX_MAGNET_SCREEN_PX = 12
