/**
 * SONDA DO TRABALHO DO QUADRO (Cidade viva, `docs/planos/cidade-viva/PLANO.md`, "A cidade cheia"; 17/12/2026).
 *
 * O intervalo entre quadros do `requestAnimationFrame` fica preso aos 60 Hz da tela (16,7 ms) e não diz quanto do
 * quadro sobra. O que conta é o TRABALHO do quadro: o script e o desenho do Pixi, do primeiro ao último ouvinte do
 * ticker. Um ouvinte antes de todos marca o começo, e um depois de todos (o desenho sob pedido é LOW) grava a
 * `performance.measure` com o nome `MEDIDA_DO_QUADRO`. O harness lê por `PerformanceObserver` do tipo `measure`
 * (`client/desempenho/rotina-no-app/medir.ts`). O `long-animation-frame` não serve, porque só registra quadro acima
 * de 50 ms.
 *
 * Ligada só com a sonda (`SONDA_LIGADA`: o desenvolvimento e o build `VITE_LAB_SONDA=1`). No build do produto não põe
 * ouvinte nenhum. A medida sai da linha do tempo logo depois de gravada: o observador já a recebeu, e o app de prova
 * aberto por horas não junta milhões de entradas.
 */
import type { Application } from 'pixi.js'
import { SONDA_LIGADA } from '../lib/sondaDeDesempenho'

/** O nome da medida no `performance`. */
export const MEDIDA_DO_QUADRO = 'lab-quadro'

/** Acima e abaixo de toda prioridade do Pixi (`UPDATE_PRIORITY`: de INTERACTION, 50, a UTILITY, -50). */
const ANTES_DE_TODOS = 1_000_000
const DEPOIS_DE_TODOS = -1_000_000

/** Mede o trabalho de cada quadro do ticker do `app`. Chame depois do `criarDesenhoSobPedido`. */
export function ligarSondaDoQuadro(app: Application): void {
  if (!SONDA_LIGADA) return
  let comeco = 0
  app.ticker.add(() => {
    comeco = performance.now()
  }, undefined, ANTES_DE_TODOS)
  app.ticker.add(() => {
    performance.measure(MEDIDA_DO_QUADRO, { start: comeco })
    performance.clearMeasures(MEDIDA_DO_QUADRO)
  }, undefined, DEPOIS_DE_TODOS)
}
