/**
 * RACK DE SERVIDOR (lote M9 da Cidade viva, 28/12/2026): o armário das máquinas: as duas grelhas de ventilação no teto, a calha
 * com os cabos de cor atrás e, na frente, as fileiras de luzinhas (a 3/4 mostra inteiras).
 *
 * As outras versões (aberto com a gaveta puxada, a fileira de três) moram em `versoes/rackDeServidorVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { AMBAR_LED, noAparelho, PLASTICO_ESCURO, porTela, VERDE_LED, type Conteudo } from './apoioDosAparelhos'
import { bloco } from './apoioDosBlocos'
import type { MontarMovel } from './contexto'
import { caixa, capsula, type Ponto } from './formas'
import type { Fatiador } from './pilhaDeFatias'

/** 0,8 x 1,1 casa. */
const PEGADA: Ponto = [22.4, 30.8]
export const PRETO_DO_RACK: Rgb = [0x56, 0x58, 0x5c]
export const CABOS: readonly Rgb[] = [[0x6a, 0x8e, 0xb4], [0xc0, 0x9a, 0x5a], [0x86, 0xa6, 0x7c]]
/** O alto do armário (px antes da escala). */
export const ALTO_DO_RACK = 78

/** A frente: doze gavetas de máquina, cada uma com a grelha e três luzinhas. */
const frenteDoRack: Conteudo = (u, v, s) => {
  const gaveta = Math.floor(v * 12)
  const dentro = (v * 12) % 1
  ;[s[0], s[1], s[2]] = dentro < 0.16 ? [0x3a, 0x3c, 0x40] : gaveta % 4 === 3 ? [0x6c, 0x70, 0x74] : PRETO_DO_RACK
  if (dentro < 0.3 || dentro > 0.86) return
  if (u < 0.6 && (u * 22) % 1 < 0.4) s[3] -= 0.14
  const luz = Math.floor((u - 0.68) / 0.1)
  if (luz < 0 || luz > 2 || ((u - 0.68) / 0.1) % 1 > 0.62) return
  const estado = (gaveta * 5 + luz * 3) % 7
  if (estado === 6) return
  ;[s[0], s[1], s[2]] = estado === 2 ? AMBAR_LED : VERDE_LED
  s[4] = 0.95
}

/** Um rack em volta de `x`, com a frente para baixo. */
export function rack(f: Fatiador, k: number, x: number, semente: number): void {
  bloco(f, caixa((x - 20) * k, -29 * k, (x + 20) * k, 9.6 * k, 1.4 * k), 0.6 * k, ALTO_DO_RACK * k, PRETO_DO_RACK, k, semente, (_u, _v, px, py, _p, s) => {
    const [tx, ty] = [Math.abs(px / k - x), py / k]
    // As duas grelhas de ventilação, ao comprido, com a travessa no meio. Ventilador redondo, não: de cima vira fogão.
    if (tx < 2 || tx > 16.6 || ty < -15 || ty > 6) return
    if (((ty + 15) / 2.7) % 1 < 0.56) [s[0], s[1], s[2]] = PLASTICO_ESCURO
    else s[3] += 0.12
  })
  // A calha dos cabos, atrás.
  for (const [i, cor] of CABOS.entries()) f.fatia(2, (ALTO_DO_RACK + 1) * k, capsula((x - 17) * k, (-26 + i * 3) * k, (x + 17) * k, (-26 + i * 3) * k, 1.3 * k), { classe: 'liso', rgb: cor }, { tabua: 0, bisel: 0.6 * k, contorno: 0.26, semente: semente + 3 })
  // A frente deita um pouco: de cima, as luzinhas aparecem na beira.
  porTela(f, { x0: x - 19, x1: x + 19, y: 28, z0: 2, z1: ALTO_DO_RACK - 1, recuo: 18, espessura: 10, moldura: 1.6, corpo: PRETO_DO_RACK, mostra: frenteDoRack, semente: semente + 5 }, k)
}

export const montarRackDeServidor: MontarMovel = (c, cena) => noAparelho(c, cena, PEGADA, (k) => caixa(-20 * k, -29 * k, 20 * k, 26 * k, 2 * k), 48, (f, k) => rack(f, k, 0, 8700))
