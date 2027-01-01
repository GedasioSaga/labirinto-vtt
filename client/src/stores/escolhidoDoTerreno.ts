/** AS SETAS DO TECLADO no que mora fora da seleção comum: a planta solta, a mancha pintada, a parte da caverna e a forma do relevo. */
import { CELULAS } from '../regras/caverna/malha'
import { gradeDaCaverna } from '../regras/caverna/noMapa'
import { cenaDoRelevo } from '../regras/relevo/noMapa'
import { useFerramentaDaCaverna } from './ferramentaDaCaverna'
import { formasEscolhidas, moverEscolhidas } from './formaEscolhida'
import { andarComAMancha, useManchaEscolhida } from './manchaEscolhida'
import { barradoPeloGesto, useMapStore } from './mapStore'
import { mudarAParte, parteEscolhida } from './parteEscolhida'
import { andarComASolta, useSoltaEscolhida } from './soltaEscolhida'

/** A parte da caverna anda de célula em célula: o passo miúdo é de uma. */
const emCelulas = (quadrados: number): number => (quadrados === 0 ? 0 : (Math.sign(quadrados) * Math.max(1, Math.round(Math.abs(quadrados) * CELULAS))) / CELULAS)

/** Em px do mapa. Cada tecla é um passo do Ctrl+Z. */
export function andarComOEscolhido(dx: number, dy: number): void {
  if (barradoPeloGesto()) return
  const { map, pisoAtivo, moverDaCaverna } = useMapStore.getState()
  if (useSoltaEscolhida.getState().natural !== null) andarComASolta(dx, dy)
  else if (useManchaEscolhida.getState().mancha !== null) andarComAMancha(dx, dy)
  else {
    const { tocada, dizer } = useFerramentaDaCaverna.getState()
    const daCaverna = gradeDaCaverna(map, pisoAtivo)
    if (parteEscolhida() !== null) mudarAParte({ como: 'mover', dx: emCelulas(dx / daCaverna), dy: emCelulas(dy / daCaverna) })
    else if (tocada !== null) dizer(moverDaCaverna(tocada, dx / daCaverna, dy / daCaverna))
    else if (formasEscolhidas().length > 0) {
      const { grade } = cenaDoRelevo(map, pisoAtivo).piso
      moverEscolhidas(dx / grade, dy / grade)
    }
  }
}
