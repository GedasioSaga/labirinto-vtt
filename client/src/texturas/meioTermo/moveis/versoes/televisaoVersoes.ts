/** As versões da TELEVISÃO (28/12/2026): a 1ª, ligada, é o desenho de `../televisao.ts`. */
import type { Rgb } from '../../../ruido'
import { lisa } from '../apoioDasReferencias'
import { ALUMINIO, jornal, noAparelho, PLASTICO_ESCURO, porTela, semSinal, telaApagada, type Conteudo } from '../apoioDosAparelhos'
import { bloco } from '../apoioDosBlocos'
import { caixa, elipse, poligono } from '../formas'
import { telaPlana } from '../televisao'
import type { VersoesDesenhadas } from '.'

const MADEIRA_DA_CAIXA: Rgb = [0x92, 0x6e, 0x50]
const PAINEL: Rgb = [0xb2, 0xaa, 0x98]

/** A cara da TV de tubo: a tela de quina redonda e, à direita, os dois botões e a grelha do som. */
const caraDoTubo: Conteudo = (u, v, s) => {
  if (u < 0.75) {
    const [x, y] = [u / 0.75 - 0.5, v - 0.5]
    if (Math.abs(x) ** 4 + Math.abs(y) ** 4 < 0.052) jornal(x * 1.06 + 0.5, y * 1.06 + 0.5, s)
    else [s[0], s[1], s[2]] = PLASTICO_ESCURO
    return
  }
  ;[s[0], s[1], s[2]] = PAINEL
  const x = (u - 0.875) * 46
  if (Math.hypot(x, (v - 0.8) * 30) < 2.9 || Math.hypot(x, (v - 0.55) * 30) < 2.9) [s[0], s[1], s[2]] = PLASTICO_ESCURO
  else if (v < 0.36 && Math.abs(x) < 3.6 && (v * 14) % 1 < 0.45) s[3] -= 0.24
}

export const versoesDaTelevisao = {
  semSinal: (c, cena) => telaPlana(c, cena, semSinal, true),
  desligada: (c, cena) => telaPlana(c, cena, telaApagada, false),
  // 0,9 x 0,8 casa: a caixa de madeira que afina para trás e as duas antenas.
  deTubo: (c, cena) =>
    noAparelho(c, cena, [25.2, 22.4], (k) => caixa(-22 * k, -16 * k, 22 * k, 17 * k, 2 * k), 16, (f, k) => {
      for (let z = 1; z <= 34; z += 1.4) {
        const frente = 13.4 - (z / 34) * 13
        const fundo = -14 + z * 0.06
        const fatia = poligono([[-23.4 * k, frente * k], [23.4 * k, frente * k], [23.4 * k, (frente - 9) * k], [15 * k, fundo * k], [-15 * k, fundo * k], [-23.4 * k, (frente - 9) * k]])
        f.fatia(1, z * k, fatia, { classe: 'liso', rgb: MADEIRA_DA_CAIXA }, z > 33 ? { tabua: 0, bisel: 0.9 * k, contorno: 0.32, semente: 8410 } : lisa(0.92, undefined, 8411))
      }
      porTela(f, { x0: -23.4, x1: 23.4, y: 15.6, z0: 1, z1: 35, recuo: 14, espessura: 3, moldura: 1.6, corpo: MADEIRA_DA_CAIXA, mostra: caraDoTubo, semente: 8412 }, k)
      bloco(f, elipse(0, -6 * k, 4.4 * k, 2.6 * k), 35 * k, 37.4 * k, PLASTICO_ESCURO, k, 8416)
      for (const lado of [-1, 1]) {
        for (let i = 0; i < 20; i += 1) f.fatia(1, (37.4 + i * 0.9) * k, elipse(lado * (1.4 + i * 0.86) * k, (-6 - i * 0.62) * k, 0.7 * k, 0.7 * k), { classe: 'liso', rgb: ALUMINIO }, lisa(0.96, undefined, 8418))
        bloco(f, elipse(lado * 18.4 * k, -18.2 * k, 1.2 * k, 1.2 * k), 55 * k, 56 * k, ALUMINIO, k, 8420)
      }
    }),
} as const satisfies VersoesDesenhadas
