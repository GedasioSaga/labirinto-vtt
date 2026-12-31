/**
 * A LONA DE CIRCO como teto da Sala (30/12/2026), vista de cima: os gomos listrados, da cor escolhida e creme, descem do mastro até a beira, com a
 * costura clara, o pano que cede entre uma corda e outra, a sanefa em bicos na ponta e a flâmula no alto. Como a cúpula, já é a própria forma:
 * a sala redonda vira a tenda inteira, e na sala com canto as listras seguem até o canto. Pintada em linhas, como os outros telhados. Pura.
 */
import type { PontoDoTelhado } from '../lib/telhado/aguas'
import { corDoTetoOuPadrao } from '../lib/telhado/paletas'
import { hash, passoSuave, rgb } from './ruido'
import type { PinturaDoTelhado } from './telhado'
import { comecarTetoRedondo } from './telhadoCupula'

const LUZ: readonly [number, number] = [-0.912, -0.41]
const VOLTA = Math.PI * 2
const CREME: readonly [number, number, number] = [0xe2, 0xd6, 0xba]
/** O creme das listras, para o telhado de antes da textura. */
export const CREME_DA_LONA = 0xe2d6ba
const OURO: readonly [number, number, number] = [0xc4, 0x98, 0x4c]
const MASTRO: readonly [number, number, number] = [0x8a, 0x68, 0x44]
/** A largura de um gomo na beira, em px do mapa, e quantos cabem na volta (sempre par: cor, creme, cor). */
const GOMO_PX = 62
const GOMOS_MIN = 12
const GOMOS_MAX = 32
/** A sanefa: a altura da faixa e o quanto cada bico sobe. */
const SANEFA_PX = 15
const BICO_PX = 6
/** O pano dobrado em volta do mastro, em parte do raio, e a folga entre as cordas que o seguram por cima. */
const COROA = 0.085
const ENTRE_AS_CORDAS_PX = 96
const SEMENTE = 4409

/** A flâmula do alto: mede de -1 (fora) a 1 (dentro) numa bandeira de duas pontas soprada para a direita. `(x, y)` a partir do mastro, `k` = o tamanho. */
function naFlamula(x: number, y: number, k: number): boolean {
  const [u, v] = [x / (34 * k), (y + 3 * k * Math.sin(x / (7 * k))) / (9 * k)]
  if (u < 0 || u > 1) return false
  const meia = 1 - 0.36 * u
  return Math.abs(v) < meia && !(u > 0.74 && Math.abs(v) < (u - 0.74) * 2.2)
}

const quantosGomos = (raioPx: number): number => Math.max(GOMOS_MIN, Math.min(GOMOS_MAX, Math.round((VOLTA * raioPx) / GOMO_PX / 2) * 2))

/** O mastro e quantas listras a volta tem: a mesma conta da pintura. */
export function gomosDaLona(poligono: readonly PontoDoTelhado[]): { readonly cx: number; readonly cy: number; readonly gomos: number } {
  const [xs, ys] = [poligono.map((p) => p.x), poligono.map((p) => p.y)]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, gomos: quantosGomos(Math.min(x1 - x0, y1 - y0) / 2) }
}

export function comecarLona(poligono: readonly PontoDoTelhado[], corHex: string, escalaPara: (largura: number, altura: number) => number): PinturaDoTelhado {
  const daListra = rgb(corDoTetoOuPadrao('lona', corHex))
  const [xs, ys] = [poligono.map((p) => p.x), poligono.map((p) => p.y)]
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  return comecarTetoRedondo(poligono, escalaPara, (raioPx) => {
    const gomos = quantosGomos(raioPx)
    /** Quantos bicos a sanefa tem em cada gomo. */
    const bicos = 3
    const flamula = Math.max(0.5, Math.min(1.5, raioPx / 300))
    const bico = (ang: number): number => Math.abs(Math.sin(((ang / VOLTA) * gomos + gomos) * bicos * Math.PI))
    return {
      recuo: ({ ang }) => BICO_PX * (1 - bico(ang)),
      cor: ({ x, y, r, ux, uy, ang, d }, saida) => {
        const noGomo = ((ang / VOLTA) * gomos + gomos) % 1
        const gomo = Math.floor((ang / VOLTA) * gomos + gomos) % gomos
        const daCor = gomo % 2 === 0
        const lado = ux * LUZ[0] + uy * LUZ[1]
        const [dx, dy] = [x - cx, y - cy]
        const daBeira = d + 8
        // A sanefa troca as cores de lugar, com a fita dourada por cima dela.
        const naSanefa = daBeira < SANEFA_PX
        const naFita = !naSanefa && daBeira < SANEFA_PX + 3.4
        let cor = naFita ? OURO : daCor !== naSanefa ? daListra : CREME
        let luz: number
        if (naSanefa) {
          luz = -0.12 + 0.16 * lado - 0.12 * passoSuave(SANEFA_PX - 5, SANEFA_PX, daBeira) - (daBeira - BICO_PX * (1 - bico(ang)) < 1.8 ? 0.26 : 0)
        } else if (r < COROA) {
          // A coroa de pano franzido no alto, com a ponta do mastro.
          const k = r / COROA
          cor = k < 0.34 ? MASTRO : daListra
          luz = k < 0.34 ? 0.3 - 0.4 * k : 0.1 + 0.3 * lado * k + 0.1 * Math.sin(ang * 14) - (k > 0.88 ? 0.34 : 0)
        } else {
          const arco = Math.min(noGomo, 1 - noGomo) * ((VOLTA * r * raioPx) / gomos)
          // O pano cede no meio do gomo e entre uma corda e outra; a ladeira clareia para o lado da luz e escurece perto da beira.
          const naCorda = ((1 - r) * raioPx) / ENTRE_AS_CORDAS_PX
          luz = 0.36 * lado * (0.55 + 0.45 * r) + 0.1 * (1 - r) - 0.07 * Math.sin(noGomo * Math.PI) - 0.05 * Math.sin((naCorda % 1) * Math.PI)
          luz += 0.12 * (noGomo - 0.5) * (lado > 0 ? -1 : 1) * r
          luz += arco < 2.6 ? (noGomo < 0.5 ? 0.16 : -0.24) * (1 - passoSuave(0.9, 2.6, arco)) : 0
          luz -= 0.16 * passoSuave(26, 0, daBeira - SANEFA_PX - 3.4) + 0.2 * passoSuave(1.55, 1, r / COROA)
          if (naFita) luz = 0.1 + 0.24 * lado
        }
        // A sombra da flâmula cai na lona, embaixo e à direita dela; a bandeira vai por cima de tudo.
        if (naFlamula(dx - 7 * flamula, dy - 9 * flamula, flamula) && r > 0.02) luz -= 0.24
        if (naFlamula(dx, dy, flamula)) {
          cor = OURO
          luz = 0.12 + 0.18 * Math.sin(dx / (5.5 * flamula)) - (naFlamula(dx - 1.4, dy, flamula) && naFlamula(dx + 1.4, dy - 1.2, flamula) && naFlamula(dx, dy + 1.2, flamula) ? 0 : 0.42)
        }
        if (Math.hypot(dx, dy) < 5 * flamula) {
          cor = OURO
          luz = 0.34 - 0.06 * Math.hypot(dx + 1.5, dy + 1.5)
        }
        luz += 0.03 * (hash(Math.floor(x * 2), Math.floor(y * 2), SEMENTE) - 0.5)
        // O creme já é claro: do lado da luz ele sobe menos, para o pano não estourar em branco.
        const claro = cor === CREME && luz > 0 ? luz * 0.45 : luz
        for (let c = 0; c < 3; c += 1) saida[c] = cor[c] * (1 + claro) + 22 * Math.max(0, claro)
      },
    }
  })
}
