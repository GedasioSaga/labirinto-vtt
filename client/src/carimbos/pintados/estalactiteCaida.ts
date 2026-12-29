/**
 * ESTALACTITE CAÍDA (29/12/2026, `docs/planos/subsolo/LISTA.md`): a ponta de pedra que despencou do teto e ficou deitada. Como lê a 25% de
 * zoom: um cone comprido no chão, grosso e quebrado numa ponta, fino na outra, com os anéis que a água fez em volta dele. Inteira ou partida
 * em três, com os cacos na emenda. A pedra é a parda da caverna.
 */
import { rgb } from '../../texturas/ruido'
import { MATERIAIS } from '../../texturas/meioTermo/materiais'
import { sorteado } from '../../texturas/meioTermo/moveis/apoioDaLoja'
import { contornoDaPedra, morroDaRocha, pincelDaRocha, tonsDaPedra } from '../../texturas/meioTermo/moveis/apoioDoSubsolo'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { escuroDaRocha, girar } from './_rochaGrande'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 2.6
const PEDRA = tonsDaPedra({ classe: 'pedra', rgb: rgb(MATERIAIS.rochaParda.tom) })

/** O meio comprimento e o raio da ponta grossa, em px. */
const MEIO = 62
const GROSSO = 17
const PONTA = 2.2
/** De quanto em quanto a água deixou um anel, em px. */
const ENTRE_ANEIS = 9

/** Um pedaço do cone: de `de` a `ate` do comprido (0 = a ponta grossa, 1 = a fina), fora do lugar por `dx`, `dy` e `ang`. */
interface Pedaco {
  readonly de: number
  readonly ate: number
  readonly dx?: number
  readonly dy?: number
  readonly ang?: number
}
const INTEIRA: readonly Pedaco[] = [{ de: 0, ate: 1 }]
const PARTIDA: readonly Pedaco[] = [{ de: 0, ate: 0.37, dx: -4, dy: 3, ang: -0.14 }, { de: 0.41, ate: 0.68, dx: 1, dy: -4, ang: 0.2 }, { de: 0.73, ate: 1, dx: 1, dy: 8, ang: -0.32 }]

/** O raio do cone no comprido `t`, com a barriga de cada anel. */
const raioEm = (t: number): number => (PONTA + (GROSSO - PONTA) * (1 - t) ** 0.8) * (1 + 0.05 * Math.sin((t * 2 * MEIO * 2 * Math.PI) / ENTRE_ANEIS))

function porPedaco(c: ContextoDoCarimbo, cena: Cena, { de, ate, dx = 0, dy = 0, ang = 0 }: Pedaco, k: number): void {
  const rumo = c.giro + ang
  const [mx, my] = girar(c.giro, [dx, dy])
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const [ini, fim] = [(de * 2 - 1) * MEIO, (ate * 2 - 1) * MEIO]
  const s = c.semente * 13 + k
  const noComprido = (x: number, y: number): readonly [number, number] => [(x - mx) * co + (y - my) * si, (y - my) * co - (x - mx) * si]
  const forma: Forma = {
    b: [mx - MEIO - GROSSO, my - MEIO - GROSSO, mx + MEIO + GROSSO, my + MEIO + GROSSO],
    d: (x, y) => {
      const [u, v] = noComprido(x, y)
      // A quebra é torta: cada ponta do pedaço tem os dentes dela.
      const dente = ruido(v * 0.22 + s, u * 0.02) * 5
      return Math.max(Math.abs(v + ruido(u * 0.05, s) * 2.4) - raioEm(Math.min(1, Math.max(0, (u / MEIO + 1) / 2))), ini + dente - u, u - fim - (ate < 1 ? dente : 0))
    },
  }
  const altoEm = (x: number, y: number): number => {
    const [u, v] = noComprido(x, y)
    const r = raioEm(Math.min(1, Math.max(0, (u / MEIO + 1) / 2)))
    return r * Math.sqrt(Math.max(0, 1 - (v / r) ** 2)) * 1.25
  }
  const pincel = pincelDaRocha(0, altoEm, { alto: GROSSO, escada: PEDRA, semente: s, miudo: 3.2, forca: 0.55 })
  cena.sombras.push(contato(forma, 0.34))
  cena.partes.push(
    c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: PEDRA[2] }, { bisel: 0, contorno: 0.32, semente: 1 + k, textura: (_u, _v, x, y, _p, t) => pincel(x, y, t, 0, true), projeta: { dist: 3, forca: 0.24 } }),
  )
}

/** Os cacos: poucos e no pé dela. */
function porCacos(c: ContextoDoCarimbo, cena: Cena, quantos: number): void {
  for (let i = 0; i < quantos; i += 1) {
    const sorte = (n: number): number => sorteado(c.semente * 31 + i * 7 + n)
    const [x, y] = girar(c.giro, [-MEIO * 0.9 + sorte(1) * MEIO * 1.5, (sorte(2) < 0.5 ? -1 : 1) * (19 + sorte(3) * 9)])
    const raio = 2.6 + sorte(4) * 3
    const forma = contornoDaPedra(x, y, raio, raio * 0.8, c.semente * 5 + i, 6, 0.4)
    const pincel = pincelDaRocha(0, morroDaRocha(forma, raio, raio * 0.8), { alto: raio, escada: PEDRA, semente: i, miudo: 4 })
    cena.sombras.push(contato(forma, 0.3))
    cena.partes.push(c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: PEDRA[2] }, { bisel: 0, contorno: 0.3, semente: 20 + i, textura: (_u, _v, px, py, _p, s) => pincel(px, py, s, 0, true) }))
  }
}

function caida(id: string, nome: string, pedacos: readonly Pedaco[], cacos: number): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDaRocha(PEDRA)
    porCacos(c, cena, cacos)
    pedacos.forEach((pedaco, k) => porPedaco(c, cena, pedaco, k))
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0.3, sombra: 'deitada', montar })
}

export const carimbo = caida('estalactite-caida', 'Estalactite caída', INTEIRA, 4)
export const partida = caida('estalactite-caida-partida', 'Estalactite caída e partida', PARTIDA, 8)
