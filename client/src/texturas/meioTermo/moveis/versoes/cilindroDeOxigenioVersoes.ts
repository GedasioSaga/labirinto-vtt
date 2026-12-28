/** As versões do CILINDRO DE OXIGÊNIO (28/12/2026): a 1ª, de pé, é o desenho de `../cilindroDeOxigenio.ts`. */
import type { Rgb } from '../../../ruido'
import { BORRACHA, ESMALTE, naPegada, porTubo } from '../apoioDaCasaEDoHospital'
import { ACO, entre, PRETO_DE_PLASTICO, tinta } from '../apoioDaLoja'
import { porCilindro, porRelogio, VERDE_DO_CILINDRO } from '../cilindroDeOxigenio'
import { caixa, capsula, elipse } from '../formas'
import { alturas } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

const CINZA_DO_CILINDRO: Rgb = [0x8c, 0x98, 0xa0]

export const versoesDoCilindroDeOxigenio = {
  // Preso no carrinho de duas rodas, com a máscara pendurada.
  noCarrinho: naPegada(0.5, 0.5, (o, a, b) => {
    for (const lado of [-1, 1]) {
      o.sombra(caixa(lado * 11 - 1.4, -9, lado * 11 + 1.4, 1, 1), 10)
      for (const z of alturas(0.6, 10, 1.6)) o.chapa(caixa(lado * 11 - 1.6, -4 - Math.sqrt(25.5 - (z - 5) ** 2), lado * 11 + 1.6, -4 + Math.sqrt(25.5 - (z - 5) ** 2), 0.8), z, BORRACHA, 1, { camada: 1, contorno: 0.2 })
      o.bloco(caixa(lado * 7.6 - 1, -b + 1.4, lado * 7.6 + 1, -b + 3.4, 0.6), 3, 70, ACO, 3)
    }
    o.bloco(caixa(-8.6, -8, 8.6, 10.4, 2), 1, 3, ACO, 4)
    porCilindro(o, 0, 0.6, 8.6, VERDE_DO_CILINDRO, 6)
    o.bloco(capsula(-7.6, -b + 2.4, 7.6, -b + 2.4, 1.4), 69, 72, PRETO_DE_PLASTICO, 20, { camada: 4, contorno: 0.42 })
    porRelogio(o, 5, 6.6, 60, 22)
    porTubo(o, [[-1, 3], [-6, 6], [-9.4, 9.4], [-a + 3.4, 6]], 58, 26)
    o.bloco(elipse(-9.4, 9.6, 3.2, 2.6), 50, 53, [0xb0, 0xcc, 0xc8], 28, { camada: 5, contorno: 0.4 })
  }),
  par: naPegada(0.7, 0.4, (o) => {
    porCilindro(o, -9.4, -1, 8.6, VERDE_DO_CILINDRO, 1)
    porCilindro(o, 9.4, -0.4, 8.6, CINZA_DO_CILINDRO, 12)
    // A corrente que prende os dois.
    for (let i = 0; i < 9; i += 1) o.chapa(elipse(-12 + i * 3, 8.4 + Math.sin(i * 0.8) * 0.7, 1.5, 0.9), 34, ACO, 30 + i, { camada: 4, contorno: 0.44 })
  }),
  // Caído: rola no chão, com a válvula torta.
  caido: naPegada(1.3, 0.4, (o, a) => {
    const r = 8.8
    const [x0, x1] = [-a + 1.4, a - 22]
    o.sombra(caixa(x0, -r, x1 + 8, r, 6), 2 * r)
    for (const z of alturas(1, 2 * r, 1.2)) {
      const meia = Math.sqrt(Math.max(0.6, r * r - (z - r) ** 2))
      const t = (z - r) / r
      o.chapa(caixa(x0, -meia, x1 + 9 * Math.sqrt(1 - Math.min(1, t * t)) , meia, Math.min(meia, 3)), z, VERDE_DO_CILINDRO, 1, {
        camada: 1, bisel: 0, contorno: Math.abs(z - r) < 0.7 ? 0.36 : 0.05,
        pincel: (x, y, s) => { if (x > x1 - 5) tinta(s, ESMALTE); else if (entre(x, -14, -2) && Math.abs(y) < 5.6) tinta(s, [0xe2, 0xe0, 0xd4]); s[3] += 0.18 * Math.exp(-(((y + 3.6) / 2) ** 2)) - 0.026 * Math.max(0, Math.abs(y) - 3) - 0.02 * y },
      })
    }
    o.bloco(capsula(x1 + 8, 0, x1 + 14.4, 1.4, 1.9), r - 2, r + 1.6, [0xb8, 0x9a, 0x5e], 30, { camada: 2, contorno: 0.42 })
    o.bloco(capsula(x1 + 14.4, -2.4, x1 + 15, 4.6, 1.1), r - 1, r + 2, ACO, 31, { camada: 2, contorno: 0.42 })
    porRelogio(o, x1 + 10.4, 6, 3, 34, 3)
  }),
} as const satisfies VersoesDesenhadas
