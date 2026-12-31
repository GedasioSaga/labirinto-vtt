/**
 * O QUE DEFENDE (31/12/2026): as versões novas da casamata, da barreira e do elevador de grade. A casamata continua uma peça que se vê por cima;
 * o lugar em que se entra é o Bunker dos Lugares prontos.
 */
import { ACO, naRepeticao } from '../apoioDaLoja'
import { caixa, capsula, elipse, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import { FULIGEM, naMedida, porEstrado, porRachadura, porRebites, porRodinha, rebitesNaReta, type Desenho, type Estado, type VersoesDaMaquina } from '../vapor/apoio'
import { ACO_ESCURO, CONCRETO_SUJO, noConcreto, porCacos, porCorrimao, porFarol, porRombo } from './apoio'

/** O corpo da casamata: a quina de trás reta, a da frente em cunha, para a bala escorregar. */
const EM_CUNHA = (k: number): Forma => poligono([[-74 * k, -66 * k], [34 * k, -72 * k], [76 * k, -34 * k], [76 * k, 34 * k], [34 * k, 72 * k], [-74 * k, 66 * k]])
const casamata = (estado: Estado): Desenho => (o) => {
  o.sombra(EM_CUNHA(1), 26)
  o.bloco(EM_CUNHA(1), 0, 20, CONCRETO_SUJO, 1, { camada: 1, bisel: 3.4, contorno: 0.48, pincel: noConcreto(estado, 10) })
  // As seteiras: a fenda funda em cada face da frente, com o cano que mal aparece.
  for (const [i, [x, y, a]] of ([[72, 0, 0], [58, -50, -0.72], [58, 50, 0.72]] as const).entries()) {
    const q = o.em(x, y, a)
    q.chapa(poligono([[-8, -9], [5, -17], [5, 17], [-8, 9]]), 20.3, FULIGEM, 4 + i * 3, { camada: 2, contorno: 0.5 })
    if (estado === 'nova') q.bloco(capsula(-8, 0, 13, 0, 2.6), 14, 20, ACO_ESCURO, 5 + i * 3, { camada: 2, bisel: 1, contorno: 0.5, metal: 0.3 })
  }
  // A laje de cima, em degrau, com os respiros, a escotilha e o periscópio.
  o.sombra(EM_CUNHA(0.78), 10, 0.24)
  o.bloco(EM_CUNHA(0.78), 20, 32, CONCRETO_SUJO, 16, { camada: 3, bisel: 3, contorno: 0.5, pincel: noConcreto(estado, 12) })
  for (const y of [-30, 30]) { o.bloco(elipse(-38, y, 9, 9), 32, 40, ACO_ESCURO, 20, { camada: 4, bisel: 2.2, contorno: 0.5, metal: 0.26 }); o.bloco(elipse(-38, y, 12, 12), 38, 42, ACO_ESCURO, 21, { camada: 4, bisel: 2, contorno: 0.5, metal: 0.3 }) }
  o.bloco(caixa(-20, -17, 14, 17, 3), 32, 37, ACO_ESCURO, 24, { camada: 4, bisel: 1.8, contorno: 0.5, metal: 0.28 })
  porRebites(o, rebitesNaReta([-15, -12], [9, -12], 4, 1.6), 37, ACO, 26, 4)
  porRebites(o, rebitesNaReta([-15, 12], [9, 12], 4, 1.6), 37, ACO, 27, 4)
  porRodinha(o, -3, 0, 8, 1.9, 37, ACO, 28, { camada: 5, raios: 4 })
  o.bloco(elipse(36, -10, 4, 4), 32, 46, ACO_ESCURO, 32, { camada: 5, bisel: 1.4, contorno: 0.5, metal: 0.3 })
  porFarol(o, -58, 0, 4.4, 32, 34, 4, estado === 'nova')
  if (estado === 'nova') return
  porRombo(o, 34, 24, 24, 32, 40, 6, CONCRETO_SUJO)
  for (const [i, a] of [0.2, 1.1, 2.3].entries()) o.em(34, 24, a).bloco(capsula(10, 0, 24, 3, 1.1), 33, 35, [0x7c, 0x56, 0x42], 44 + i, { camada: 7, bisel: 0.5, contorno: 0.46 })
  porRachadura(o, [[-60, -44], [-40, -36], [-46, -20], [-26, -14]], 32.6, 50, { camada: 6, r: 1.8 })
  porCacos(o, [[70, 58], [58, 74], [78, 40], [36, 78], [80, 66]], CONCRETO_SUJO, 54, 6, 8)
}
export const casamatas: VersoesDaMaquina = { comSeteiras: naMedida(3, 3).versao(casamata('nova')), arrombado: naMedida(3, 3).versao(casamata('quebrada')) }

/** Os dentes: as pirâmides tortas de concreto, em duas fileiras desencontradas sobre a sapata. */
const DENTES: readonly (readonly [number, number, number, number])[] = [[-88, -14, 21, 0.04], [-34, -17, 20, -0.07], [22, -13, 22, 0.09], [78, -17, 20, -0.03], [-62, 17, 20, -0.1], [-6, 16, 21, 0.06], [50, 18, 20, -0.05]]
export const dentesDeConcreto: VersoesDaMaquina = {
  dentes: naMedida(4, 1.4).versao((o, a, b) => {
    o.bloco(caixa(-a + 4, -b + 6, a - 4, b - 6, 4), 0, 3, CONCRETO_SUJO, 1, { camada: 1, bisel: 1.4, contorno: 0.44, pincel: noConcreto('gasta', 14) })
    for (const [i, [x, y, r, ang]] of DENTES.entries()) {
      const q = o.em(x, y, ang)
      const base = caixa(-r, -r * 0.86, r, r * 0.86, 2)
      q.sombra(base, 22, 0.26)
      q.bloco(base, 3, 9, CONCRETO_SUJO, 4 + i * 3, { camada: 2, bisel: 1.6, contorno: 0.5, pincel: noConcreto('nova', 16 + i) })
      // As quatro faces, cada uma com a luz dela, e o topo cortado.
      q.bloco(caixa(-r + 2, -r * 0.86 + 2, r - 2, r * 0.86 - 2, 1.4), 9, 24, CONCRETO_SUJO, 5 + i * 3, { camada: 3, bisel: 0.6, contorno: 0.4, pincel: (px, py, s, _z, topo) => { if (!topo) return; const [u, v] = [px / r, py / (r * 0.86)]; s[3] += Math.abs(u) > Math.abs(v) ? (u < 0 ? 0.1 : -0.2) : v < 0 ? 0.2 : -0.3 } })
      q.bloco(caixa(-r * 0.32, -r * 0.28, r * 0.32, r * 0.28, 1.4), 24, 28, CONCRETO_SUJO, 6 + i * 3, { camada: 4, bisel: 1.6, contorno: 0.5, pincel: noConcreto('nova', 18 + i) })
    }
  }),
}

const M_ELEVADOR: Ponto = [3, 3]
/** O elevador de carga: o estrado grande entre os quatro trilhos, a grade de correr e a roldana no alto. */
export const elevadorDeCarga: VersoesDaMaquina = {
  deCarga: naMedida(...M_ELEVADOR).versao((o, a, b, { m }) => {
    porEstrado(o, a - 8, b - 8, m.corpo, 1, 7)
    o.chapa(menos(caixa(-60, -60, 60, 60, 3), caixa(-53, -53, 53, 53, 2)), 7.3, [0xb8, 0x92, 0x44], 6, { camada: 2, contorno: 0.3, pincel: (x, y, s) => { if (naRepeticao(x + y, 16) < 8) { s[0] = 62; s[1] = 58; s[2] = 56 } } })
    for (const [i, [x, y]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) { o.sombra(caixa(x * 73 - 7, y * 73 - 7, x * 73 + 7, y * 73 + 7, 1), 40, 0.24, true); o.bloco(caixa(x * 73 - 7, y * 73 - 7, x * 73 + 7, y * 73 + 7, 1), 0, 52, m.friso, 10 + i, { camada: 4, bisel: 1.8, contorno: 0.52, metal: 0.3 }) }
    // As travessas de cima com a roldana e os cabos.
    for (const y of [-73, 73]) o.bloco(caixa(-70, y - 4, 70, y + 4, 1), 48, 56, m.corpo, 16, { camada: 5, bisel: 1.4, contorno: 0.52, metal: 0.26 })
    o.bloco(caixa(-5, -73, 5, 73, 1), 50, 58, m.corpo, 20, { camada: 5, bisel: 1.4, contorno: 0.52, metal: 0.26 })
    porRodinha(o, 0, 0, 16, 2.6, 58, m.friso, 24, { camada: 6, raios: 5 })
    for (const x of [-3.4, 3.4]) o.bloco(uniao(capsula(x, -34, x, -20, 1), capsula(x, 20, x, 34, 1)), 58, 60, ACO, 28, { camada: 6, bisel: 0.4, contorno: 0.44, metal: 0.4 })
    // A grade sanfonada, aberta para a direita, e a caixa dos botões.
    porCorrimao(o, [[73, -58], [73, -30], [73, -4]], 22, 32, 4, m.friso)
    for (const [i, y] of [-52, -38, -24, -10].entries()) for (const lado of [-1, 1]) o.bloco(capsula(68, y - lado * 6, 78, y + lado * 6, 1), 14, 16, m.friso, 40 + i, { camada: 4, bisel: 0.5, contorno: 0.46, metal: 0.34 })
    o.bloco(caixa(62, 30, 72, 48, 2), 7, 34, ACO_ESCURO, 50, { camada: 4, bisel: 1.6, contorno: 0.5, metal: 0.26 })
    porFarol(o, 67, 36, 2.8, 34, 52, 5, true, [0xa6, 0xd2, 0x8e])
  }),
}
