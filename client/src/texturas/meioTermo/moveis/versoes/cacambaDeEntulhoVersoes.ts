/** As versões da CAÇAMBA DE ENTULHO (28/12/2026): a 1ª, cheia, é o desenho de `../cacambaDeEntulho.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { ACO, tinta } from '../apoioDaLoja'
import { acaso, CIMENTO, porMacio, porTijolo } from '../apoioDoLaboratorioEDaObra'
import { ALTO_DA_CACAMBA, porCacamba, porPedaco } from '../cacambaDeEntulho'
import { caixa, capsula, elipse } from '../formas'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

const LONA: Rgb = [0x66, 0x84, 0x9e]
const CORDA: Rgb = [0xd4, 0xc8, 0xa8]

export const versoesDaCacambaDeEntulho = {
  // Vazia: as chapas descem até o fundo enferrujado, com o pó e os restos num canto.
  vazia: naPegada(2.8, 1.7, (o, a, b, c) => {
    porCacamba(o, a, b, c.m.pintura)
    const [mx, my] = [a - 6.6, b - 6.6]
    o.chapa(caixa(-mx, -my, mx, my, 1.4), ALTO_DA_CACAMBA - 3.6, c.m.pintura, 20, {
      camada: 2, bisel: 0, contorno: 0.3,
      pincel: (x, y, s) => {
        // As quatro chapas inclinadas: a de trás e a da esquerda na sombra, a da frente e a da direita na luz.
        const [px, py] = [mx - Math.abs(x), my - Math.abs(y)]
        const naParede = px * 0.62 < py ? px < 19 : py < 12
        if (naParede) { s[3] -= px * 0.62 < py ? (x < 0 ? 0.3 : 0.06) : y < 0 ? 0.34 : 0.02; if (Math.abs(px * 0.62 - py) < 0.6) s[3] -= 0.12 }
        else { tinta(s, ruido(x * 0.09, y * 0.11) > 0.1 ? [0x90, 0x76, 0x66] : [0x86, 0x80, 0x78]); s[3] -= 0.12 + (px < 21.5 || py < 14 ? 0.1 : 0) - ruido(x * 0.4, y * 0.4) * 0.08 }
      },
    })
    for (let i = 0; i < 9; i += 1) {
      const p = o.em(24 + (acaso(i * 3) - 0.5) * 36, 8 + (acaso(i * 5) - 0.5) * 26, acaso(i * 9) * 6)
      if (i % 3 === 0) porTijolo(p, ALTO_DA_CACAMBA - 3.4, 30 + i, 3)
      else porPedaco(p, 2.4 + acaso(i) * 3, ALTO_DA_CACAMBA - 3.4, 2.4, CIMENTO, 30 + i, 3)
    }
  }),
  // A lona azul amarrada, com as corcovas do entulho por baixo.
  coberta: naPegada(2.8, 1.7, (o, a, b, c) => {
    porCacamba(o, a, b, c.m.pintura)
    const lona = caixa(-a + 0.8, -b + 0.8, a - 0.8, b - 0.8, 5)
    porMacio(o, lona, [ALTO_DA_CACAMBA - 7, ALTO_DA_CACAMBA + 9], LONA, 20, {
      encolhe: 24, curva: 3.4, camada: 6,
      // As dobras correm de lado a lado, entre uma corda e a seguinte; a bainha é o risco da beira.
      pincel: (x, y, s) => { s[3] += ruido(x * 0.05 + y * 0.05, y * 0.09) * 0.3 + Math.sin(x * 0.36 + ruido(x * 0.06, y * 0.05) * 5) * 0.05; if (Math.abs(lona.d(x, y) + 3) < 0.5) s[3] -= 0.16 },
    })
    for (const [i, x] of [-52, -17, 17, 52].entries()) {
      const torto = (i % 2) * 5 - 2
      for (const [de, ate] of [[-b + 1, -b * 0.3], [-b * 0.3, b * 0.34], [b * 0.34, b - 1]] as const) o.bloco(capsula(x + torto * (de / b), de, x + torto * (ate / b), ate, 1.1), ALTO_DA_CACAMBA + (Math.abs(de + ate) > 30 ? 5 : 9), ALTO_DA_CACAMBA + (Math.abs(de + ate) > 30 ? 7 : 11), CORDA, 40 + i, { camada: 7, contorno: 0.42 })
      for (const lado of [-1, 1]) o.chapa(elipse(x + torto * lado, lado * (b - 4), 1.8, 1.8), ALTO_DA_CACAMBA + 4, ACO, 50 + i, { camada: 7, contorno: 0.42 })
    }
  }),
} as const satisfies VersoesDesenhadas
