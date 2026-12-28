/** As versões do CARRO BATIDO (28/12/2026): a 1ª, batido de frente, é o desenho de `../carroBatido.ts`. */
import type { Rgb } from '../../../ruido'
import { ESCURO_NEUTRO } from '../apoioDaPericia'
import { lisa, luzDaNormal, sombraVarrida } from '../apoioDasReferencias'
import { cacos, NO_LUGAR_DO_BATIDO, PEGADA_DO_BATIDO, trinca } from '../carroBatido'
import { BORRACHA, carro, LIGA, pintar, PLASTICO, SEDA, VIDRO } from '../daCarroceria/carroceria'
import { capsula, caixa, elipse, menos } from '../formas'
import { contato, ruido, type MaterialDaPeca, type Textura } from '../motor'
import { alturas, novoFatiador } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

const ESCAPAMENTO: Rgb = [0x8c, 0x86, 0x80]
const FUNDO: Rgb = [0x70, 0x72, 0x74]

export const versoesDoCarroBatido = {
  // Outro carro entrou nas portas do lado de quem vai de carona.
  deLado: (c, cena) => {
    const k = Math.min(c.hw / PEGADA_DO_BATIDO[0], c.hh / PEGADA_DO_BATIDO[1])
    carro(c, cena, {
      ...SEDA,
      ganchos: {
        amassar: (forma) => menos(forma, elipse(-8 * k, 41 * k, 30 * k, 19 * k)),
        lado: ({ x, lado }, s) => {
          if (lado > 0) s[3] += 0.16 * Math.sin(x / k / 2.1)
        },
        capo: ({ x, y }, s) => {
          const longe = Math.hypot((x / k + 8) / 1.5, y / k - 34)
          if (longe < 26) s[3] += 0.15 * Math.sin(longe * 0.8 + ruido(x / k * 0.1, y / k * 0.1) * 4) * (1 - longe / 26)
        },
        teto: ({ x, y }, s) => {
          const longe = Math.hypot((x / k + 12) / 1.4, y / k - 27)
          if (longe < 20) s[3] += 0.17 * Math.sin(longe * 0.9) * (1 - longe / 20)
        },
        vidro: trinca(6, 16, 15, k),
        emVolta: (v) => cacos(v, [[-20, 33, 2.4], [-10, 37, 1.9], [2, 34, 2.6], [10, 39, 1.6], [-30, 38, 1.7], [-4, 42, 2.1], [18, 36, 1.8]]),
      },
    }, NO_LUGAR_DO_BATIDO)
  },
  // De rodas para o alto: o assoalho, o escapamento, os eixos e os pneus; a lataria aparece em volta.
  capotado: (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    const k = Math.min(c.hw / PEGADA_DO_BATIDO[0], c.hh / PEGADA_DO_BATIDO[1])
    const f = novoFatiador(c.peca, cena, c.giro)
    const q = f.q
    const pintura: MaterialDaPeca = { classe: 'liso', rgb: c.m.pintura.rgb }
    const [L, W, g] = [80 * k, 33 * k, c.g * k]
    // O teto esmagado embaixo, o vidro em volta e a lataria de ponta-cabeça.
    for (const z of alturas(1 * k, 0.2 * g, 1.2 * k)) f.fatia(1, z, caixa(-48 * k, -27 * k, 26 * k, 27 * k, 5 * k), z < 0.06 * g ? pintura : { classe: 'liso', rgb: VIDRO }, lisa(0.92, undefined, 8110))
    for (const z of alturas(0.2 * g, 0.62 * g, 1.2 * k)) {
      const t = (z - 0.2 * g) / (0.42 * g)
      const w = W - (t > 0.8 ? (t - 0.8) * 12 * k : 0)
      const lado: Textura = (_u, _v, x, y, _p, s) => {
        const n: readonly [number, number, number] = Math.abs(y) > w - 1.6 * k ? [0, Math.sign(y), 0] : x > 0 ? [1, 0, 0] : [-1, 0, 0]
        s[3] += luzDaNormal(n[0], n[1], n[2], q)
        if (t > 0.86) pintar(s, PLASTICO)
      }
      f.fatia(1, z, caixa(-L + t * 3 * k, -w, L - t * 5 * k, w, 6 * k), pintura, lisa(1, lado, 8112))
    }
    const zf = 0.62 * g
    const assoalho: Textura = (_u, _v, x, y, _p, s) => {
      const [px, py] = [x / k, Math.abs(y / k)]
      const beira = Math.min(W / k - py, L / k - Math.abs(px))
      if (beira < 6.4) {
        pintar(s, c.m.pintura.rgb)
        s[3] -= 0.05
      } else if (px > 38 && px < 66 && py < 17) {
        // O motor.
        pintar(s, [0x8c, 0x8c, 0x88])
        if (((px * 0.9) % 6 + 6) % 6 < 1.2 || (((y / k) * 0.9) % 7 + 7) % 7 < 1.2) s[3] -= 0.18
      } else if (px > -66 && px < -44 && py < 15) {
        // O tanque.
        pintar(s, [0x86, 0x82, 0x7c])
        s[3] += 0.05
      } else if (Math.abs(py - 20) < 1 || Math.abs(px - 8) < 1) s[3] -= 0.13
      s[3] += ruido(px * 0.12, y / k * 0.12) * 0.1
    }
    f.fatia(1, zf, caixa(-L + 3 * k, -W + 2.4 * k, L - 5 * k, W - 2.4 * k, 6 * k), { classe: 'liso', rgb: FUNDO }, { tabua: 0, bisel: 1.6 * k, contorno: 0.28, textura: assoalho, semente: 8114 })
    const cano = [capsula(40 * k, 6 * k, -14 * k, 6 * k, 1.5 * k), capsula(-14 * k, 6 * k, -40 * k, -17 * k, 1.5 * k), capsula(-40 * k, -17 * k, -78 * k, -17 * k, 1.5 * k)]
    for (const pedaco of cano) f.fatia(2, zf + 1.6 * k, pedaco, { classe: 'metal', rgb: ESCAPAMENTO }, { tabua: 0, bisel: 1 * k, contorno: 0.32, semente: 8116 })
    f.fatia(2, zf + 2.2 * k, caixa(-34 * k, -6 * k, -18 * k, 4 * k, 3.4 * k), { classe: 'metal', rgb: ESCAPAMENTO }, { tabua: 0, bisel: 1.8 * k, contorno: 0.32, semente: 8118 })
    for (const x of [-45 * k, 48 * k]) {
      f.fatia(2, zf + 1.8 * k, capsula(x, -W + 6 * k, x, W - 6 * k, 1.7 * k), { classe: 'liso', rgb: PLASTICO }, { tabua: 0, bisel: 1 * k, contorno: 0.3, semente: 8120 })
      for (const lado of [-1, 1]) {
        const y = lado * (W - 3 * k)
        for (const z of alturas(zf - 5 * k, zf + 9 * k, 1.6 * k)) {
          const h = (z - zf + 5 * k) / (14 * k)
          const meia = 12 * k * Math.sqrt(Math.max(0.1, 1 - h * h * 0.8))
          f.fatia(3, z, caixa(x - meia, y - 5 * k, x + meia, y + 5 * k, 1.8 * k), BORRACHA, z > zf + 8.8 * k ? { tabua: 2 * k, bisel: 1 * k, contorno: 0.3, eixo: Math.PI / 2, semente: 8122 } : lisa(1, undefined, 8123))
        }
        f.fatia(3, zf + 4 * k, elipse(x, y + lado * 5.2 * k, 6 * k, 1 * k), { classe: 'liso', rgb: LIGA }, { tabua: 0, bisel: 0.5 * k, contorno: 0.24, semente: 8124 })
      }
    }
    cacos({ f, k, L, W, zBase: 0, zCintura: 0, zTeto: 0, teto: { x0: 0, x1: 0, w: 0 } }, [[30, 40, 2.2], [-20, 42, 1.8], [56, -40, 2], [-50, -41, 2.4], [6, 44, 1.5], [82, 20, 1.7]], [44, 36, 12, 6])
    f.fechar()
    cena.sombras.push(sombraVarrida(-L, -W, L, W, 0.5 * g, q, 0.2, 3), contato(elipse(0, 0, L * 0.96, W * 0.94), 0.32))
  },
} as const satisfies VersoesDesenhadas
