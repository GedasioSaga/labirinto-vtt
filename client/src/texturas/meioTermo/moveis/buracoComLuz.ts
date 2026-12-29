/**
 * BURACO COM LUZ visto de cima (29/12/2026): onde o teto da caverna caiu e o dia entra. No chão ficou o anel de pedras do que desabou, e no
 * meio dele, onde a luz bate, cresceu mato. O de luar e o sem luz moram em `versoes/buracoComLuzVersoes.ts`. Material: `pedra`.
 *
 * O clarão no escuro tem chave e força na ficha (`luzesDosModernos.ts`); aqui o mato só é mais claro onde a luz cai.
 */
import { misturar, type Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { sorteado, tinta } from './apoioDaLoja'
import { dentro } from './apoioDaTransmissao'
import { comMusgo, porPedra, porPedrinhas, tonsDaPedra } from './apoioDoSubsolo'
import type { MontarMovel } from './contexto'
import { elipse, poligono, type Ponto } from './formas'
import { ruido } from './motor'
import { quartosDoGiro } from './pipaDeitada'

const MATO_FUNDO: Rgb = [0x54, 0x68, 0x44]
const MATO: Rgb = [0x7c, 0x94, 0x5c]
const TERRA_DO_MEIO: Rgb = [0x8e, 0x7c, 0x5e]
const FLOR: Rgb = [0xec, 0xe2, 0xc6]
export const SOL_NO_MATO: Rgb = [0xea, 0xd8, 0x9a]
export const LUAR_NO_MATO: Rgb = [0xb6, 0xc6, 0xdc]

/** O raio do mato, em px. */
const RAIO = 50

/** As pedras do anel: o ângulo em graus, a distância do meio e o raio. O vão do sul é por onde se entra. */
const ANEL: readonly (readonly [number, number, number])[] = [[196, 51, 13], [222, 53, 10], [248, 52, 14], [278, 54, 10.6], [303, 52, 13], [332, 53, 10], [2, 52, 12.6], [30, 52, 9], [152, 54, 9.6], [126, 53, 7], [58, 54, 6.4]]

export const buracoDe = (luz: Rgb | null): MontarMovel => naPegada(2.4, 2.4, (o, _a, _b, c) => {
  const q = quartosDoGiro(c.giro)
  const escada = tonsDaPedra(c.m.pedra)
  o.chapa(elipse(0, 0, RAIO + 8, RAIO + 6), 0.3, MATO, 2, {
    camada: 0, bisel: 0, contorno: 0,
    pincel: (x, y, s) => {
      const d = Math.hypot(x, y) / RAIO
      const moita = ruido(x * 0.07, y * 0.07) + 0.5 * ruido(x * 0.17 + 3, y * 0.17)
      // O tufo: riscos curtos em vários rumos, que de longe viram textura de mato.
      const fio = ruido(x * 0.5 + ruido(x * 0.1, y * 0.1) * 3, y * 0.9) * 0.6 + ruido(x * 1.1, y * 0.44) * 0.4
      const verde = misturar(MATO_FUNDO, MATO, Math.min(1, Math.max(0, 0.55 + moita * 0.5 + fio * 0.7)))
      const terra = dentro(moita + 0.42, 0.24)
      const base = misturar(verde, TERRA_DO_MEIO, terra * 0.8)
      const pegaLuz = luz === null ? 0 : dentro(d - 0.62 - moita * 0.12, 0.6) * 0.46
      tinta(s, luz === null ? misturar(base, [0x5c, 0x5c, 0x58], 0.3) : misturar(base, luz, pegaLuz))
      s[3] = fio * 0.24
      s[5] = Math.min(1, Math.max(0, (1.05 - d + moita * 0.24) * 3.4))
    },
  })
  // Tufos altos e florzinhas, para o mato ter corpo.
  for (let i = 0; i < 15; i += 1) {
    const [ang, r] = [i * 2.4 + sorteado(i) * 0.8, 8 + sorteado(i * 3 + 1) * 34]
    const p = o.em(Math.cos(ang) * r, Math.sin(ang) * r * 0.9)
    const claro = luz === null ? 0 : 0.34 * (1 - r / 50)
    for (let k = 0; k < 5; k += 1) {
      const rumo = -1.57 + (k - 2) * 0.5 + (sorteado(i * 7 + k) - 0.5) * 0.4
      const ponta: Ponto = [Math.cos(rumo) * (7 + sorteado(i + k) * 3), Math.sin(rumo) * (7 + sorteado(i + k) * 3)]
      p.chapa(poligono([[-1.3, 0], ponta, [1.3, 0.4]]), 1 + k * 0.4, misturar(misturar(MATO_FUNDO, MATO, 0.4 + k * 0.14), luz ?? MATO, claro), 10 + k, { camada: 1, bisel: 0, contorno: 0.24 })
    }
    if (luz !== null && i % 3 === 0) p.chapa(elipse(3, -4, 1.9, 1.9), 4, FLOR, 20 + i, { camada: 2, bisel: 0.4, contorno: 0.36 })
  }
  ANEL.forEach(([graus, longe, raio], i) => {
    const ang = (graus * Math.PI) / 180
    porPedra(o, q, Math.cos(ang) * longe, Math.sin(ang) * longe, raio, escada, 40 + i, { porCima: comMusgo(luz === null ? 0.4 : 0.75, 40 + i), camada: 2 })
  })
  porPedrinhas(o, q, [[-22, 12, 4.4], [26, 25, 3.8], [15, -28, 3.4], [-36, 38, 3.2], [30, 50, 3.4]], escada, 70, 2)
})

export const montarBuracoComLuz = buracoDe(SOL_NO_MATO)
