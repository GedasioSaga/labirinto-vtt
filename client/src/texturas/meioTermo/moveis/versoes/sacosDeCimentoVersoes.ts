/** As versões dos SACOS DE CIMENTO (28/12/2026): a 1ª, a pilha, é o desenho de `../sacosDeCimento.ts`. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { tinta } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { acaso, CIMENTO, porMacio } from '../apoioDoLaboratorioEDaObra'
import { caixa, elipse, type Ponto } from '../formas'
import { ruido } from '../motor'
import { GORDURA, MEIO_SACO, porSacoDeCimento } from '../sacosDeCimento'
import type { VersoesDesenhadas } from '.'

const [MX, MY] = MEIO_SACO

export const versoesDosSacosDeCimento = {
  umSaco: naPegada(0.7, 0.5, (o) => {
    const s = o.em(0, 0, -0.08)
    s.sombra(caixa(-MX, -MY, MX, MY, 2.6), GORDURA)
    porSacoDeCimento(s, 0, 10)
  }),
  // Um saco furado: o pó cinza escorre e alguém pisou nele.
  rasgado: naPegada(1.1, 0.9, (o) => {
    const po = mancha([[-28, -2], [-20, -14], [-6, -18], [10, -16], [23, -8], [27, 6], [20, 18], [4, 22], [-12, 20], [-25, 12]] as readonly Ponto[])
    o.chapa(po, 0.3, CIMENTO, 1, { camada: 0, alfa: 0.55, bisel: 0, contorno: 0, suave: 4 })
    const monte = mancha([[-4, -4], [8, -8], [20, -3], [22, 8], [12, 15], [-2, 13], [-8, 5]] as readonly Ponto[])
    porMacio(o, monte, [0, 8], CIMENTO, 2, { encolhe: 9, curva: 1.1, pincel: (x, y, s) => { s[3] += ruido(x * 0.3, y * 0.3) * 0.1 + 0.04 } })
    const s = o.em(-11, -4, 0.24)
    s.sombra(caixa(-MX, -MY, MX, MY, 2.6), GORDURA)
    porSacoDeCimento(s, 0.4, 20)
    // O rasgo na ponta, com o papel aberto em dentes e o pó aparecendo.
    s.chapa(mancha([[5, -4.4], [9, -2.6], [13.6, -4], [14.4, 1], [13, 4.6], [8, 2.6], [4.4, 3.4], [6.6, -0.6]] as readonly Ponto[]), GORDURA + 1.4, CIMENTO, 30, { camada: 4, bisel: 1, contorno: 0.42, pincel: (x, y, t) => { if (x < 6.6) tinta(t, [0xd8, 0xc8, 0xa8]); t[3] += ruido(x, y) * 0.1 } })
    // As duas pegadas, do lado de quem saiu.
    for (const [i, [x, y]] of ([[8, 18.4], [18, 14.4]] as const).entries()) {
      const p = o.em(x, y, -0.5 + i * 0.1)
      p.chapa(elipse(1.6, 0, 3, 1.7), 0.6, [0x86, 0x82, 0x7c], 40 + i, { camada: 3, alfa: 0.7, bisel: 0, contorno: 0.1, suave: 0.8 })
      p.chapa(elipse(-3.4, 0, 1.5, 1.3), 0.6, [0x86, 0x82, 0x7c], 42 + i, { camada: 3, alfa: 0.7, bisel: 0, contorno: 0.1, suave: 0.8 })
    }
    for (let i = 0; i < 6; i += 1) o.chapa(elipse(-20 + acaso(i * 3) * 44, -14 + acaso(i * 5) * 30, 1.1, 0.9), 0.5, CIMENTO, 50 + i, { camada: 1, contorno: 0.2 })
  }),
} as const satisfies VersoesDesenhadas
