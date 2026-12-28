/**
 * CARRO BATIDO visto de cima (lote M8 da Cidade viva, 28/12/2026): o sedã depois da batida de frente num poste. O nariz afundou
 * em V, o capô dobrou em sanfona, o para-brisa trincou em teia e os cacos e o óleo ficaram no chão.
 *
 * Como lê de longe: um carro sem frente. A frente é a direita. Ninguém dirige este: não vira veículo. Material: `pintura`. As
 * outras versões (batido de lado, capotado) moram em `versoes/carroBatidoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import type { MontarMovel } from './contexto'
import { carro, FAROL, GRADE, pintar, PLASTICO, SEDA, type Ganchos, type Modelo, type NoVeiculo } from './daCarroceria/carroceria'
import { elipse, menos, poligono, uniao, type Ponto } from './formas'
import { ruido } from './motor'

/** 3,2 x 1,8 casas. */
export const PEGADA_DO_BATIDO: Ponto = [89.6, 50.4]
const TRINCA: Rgb = [0xb6, 0xc0, 0xc2]
const OLEO: Rgb = [0x4a, 0x44, 0x40]

/** A teia da trinca no vidro, a partir do ponto que bateu (px antes da escala), com o raio que ela alcança. */
export function trinca(px: number, py: number, alcance: number, k: number): NonNullable<Ganchos['vidro']> {
  return ({ x, y }, s) => {
    const [dx, dy] = [x / k - px, y / k - py]
    const longe = Math.hypot(dx, dy)
    if (longe > alcance) return
    const angulo = Math.atan2(dy, dx)
    const torto = ruido(px * 0.3 + dx * 0.16, dy * 0.16) * 0.5
    const raio = Math.abs((((angulo / (Math.PI / 4.5) + torto) % 1) + 1) % 1 - 0.5) * longe
    // Os anéis da trinca são quebrados: cada pedaço num raio, e nem todo pedaço existe.
    const pedaco = Math.floor((angulo / Math.PI + 1) * 4.5)
    const volta = Math.abs(longe - 5.4 - (pedaco % 3) * 2.6)
    if (raio < 0.4 || (volta < 0.36 && pedaco % 4 !== 1) || longe < 2.6) pintar(s, TRINCA)
  }
}

/** Os cacos de vidro e de farol no chão, e a poça de óleo. */
export function cacos({ f, k }: NoVeiculo, lista: readonly (readonly [x: number, y: number, tamanho: number])[], poca?: readonly [number, number, number, number]): void {
  if (poca !== undefined) {
    const [x, y, rx, ry] = poca
    f.fatia(0, 0.1 * k, uniao(elipse(x * k, y * k, rx * k, ry * k), elipse((x - rx * 0.6) * k, (y + ry * 0.5) * k, rx * 0.55 * k, ry * 0.6 * k)), { classe: 'liso', rgb: OLEO }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.5, suave: 1.4 * k, semente: 8090 })
  }
  lista.forEach(([x, y, t], i) => {
    const a = i * 2.4
    const canto = (n: number, r: number): Ponto => [(x + Math.cos(a + n) * r) * k, (y + Math.sin(a + n) * r) * k]
    f.fatia(0, 0.4 * k, poligono([canto(0, t), canto(2, t * 0.7), canto(4.1, t * 0.9)]), { classe: 'liso', rgb: i % 3 === 0 ? FAROL : i % 3 === 1 ? [0x9a, 0xaa, 0xae] : PLASTICO }, { tabua: 0, bisel: 0.3 * k, contorno: 0.24, semente: 8092 + i })
  })
}

const BATIDO: Modelo = {
  ...SEDA,
  frente: 0.88,
  nariz: 0.6,
  cintura: 0.62,
  rodas: [-0.54, 0.56],
}

/** O desenho gira, os cacos e o lugar da batida ficam no carro. */
export const NO_LUGAR_DO_BATIDO = { pegada: PEGADA_DO_BATIDO, meio: [-3, 0] } as const

export const montarCarroBatido: MontarMovel = (c, cena) => {
  const k = Math.min(c.hw / PEGADA_DO_BATIDO[0], c.hh / PEGADA_DO_BATIDO[1])
  carro(c, cena, {
    ...BATIDO,
    ganchos: {
      // O poste entrou no nariz: a frente some em V.
      amassar: (forma, z) => (z > 0.64 * c.g * k ? forma : menos(forma, uniao(elipse(78 * k, 5 * k, 19 * k, 12 * k), poligono([[82 * k, -33 * k], [82 * k, 36 * k], [70 * k, 27 * k], [57 * k, 6 * k], [69 * k, -20 * k]])))),
      capo: ({ x, y, fx }, s) => {
        if (fx < 0) return
        const [px, py] = [x / k, y / k]
        const longe = Math.hypot(px - 60, py - 5)
        // O capô dobrou em sanfona, de través: poucas quinas vivas, tortas; perto da pancada o motor aparece.
        const onda = (px + Math.abs(py - 5) * 0.42 + ruido(px * 0.07, py * 0.11) * 13) / 9.5
        const dobra = Math.abs((((onda % 1) + 1) % 1) - 0.5) * 2
        s[3] += (dobra - 0.55) * 0.5 * Math.max(0, 1 - (longe - 6) / 34)
        if (longe < 9 + ruido(px * 0.3, py * 0.3) * 6) pintar(s, GRADE)
      },
      vidro: trinca(20, 7, 17, k),
      emVolta: (v) => cacos(v, [[72, -12, 2.6], [78, 2, 2], [70, 18, 2.8], [82, 12, 1.7], [66, 5, 1.9], [80, -22, 1.8], [76, 26, 1.6], [84, -6, 1.4]], [70, 6, 14, 10]),
    },
  }, NO_LUGAR_DO_BATIDO)
}
