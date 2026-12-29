/** As versões do TAPUME (28/12/2026): a 1ª, de madeira, é o desenho de `../tapume.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { ACO, entre, naRepeticao, tinta, type Obra } from '../apoioDaLoja'
import { GRAFITE } from '../apoioDaDelegacia'
import { acaso, MADEIRA_DE_OBRA, veio } from '../apoioDoLaboratorioEDaObra'
import { caixa, capsula, menos, poligono, type Ponto } from '../formas'
import { ruido } from '../motor'
import { ALTO_DO_TAPUME, emendas, MADEIRITE } from '../tapume'
import type { VersoesDesenhadas } from '.'

const TELHA: Rgb = [0xb4, 0xbe, 0xc2]
const FAIXA: Rgb = [0x6e, 0x8c, 0xa6]
const ONDA = 7

/** Uma chapa no chão, com o veio e a sujeira; `quebra` = o pedaço que falta na ponta. */
function porChapaCaida(o: Obra, meia: number, n: number, quebra: readonly Ponto[]): void {
  const inteira = caixa(-meia, -27, meia, 27, 0.6)
  const forma = quebra.length === 0 ? inteira : menos(inteira, poligono(quebra))
  const desenho = veio(n)
  o.sombra(inteira, 5)
  o.bloco(forma, 1, 4, MADEIRITE, n, { camada: 2, bisel: 0.9, contorno: 0.4, pincel: (x, y, s, z, topo) => { desenho(y * 0.5, x * 0.4, s, z, topo); s[3] += ruido(x * 0.08 + n, y * 0.08) * 0.1; if (Math.abs(Math.abs(x) - meia + 2.6) < 0.7 && naRepeticao(y, 13) < 1.4) s[3] -= 0.4 } })
}

export const versoesDoTapume = {
  // A telha de aço em ondas, com a faixa azul e os montantes de tubo.
  metalico: naPegada(2, 0.3, (o, a, b) => {
    o.sombra(caixa(-a + 0.6, -2, a - 0.6, 3, 0.4), ALTO_DO_TAPUME * 0.6)
    for (const [i, x] of emendas(a).entries()) {
      const xDaqui = Math.max(-a + 3, Math.min(a - 3, x))
      o.bloco(caixa(xDaqui - 1.8, -b + 1.4, xDaqui + 1.8, -2, 0.6), 0, ALTO_DO_TAPUME - 3, ACO, 4 + i, { contorno: 0.4 })
      o.bloco(caixa(xDaqui - 3.4, -b + 0.6, xDaqui + 3.4, 1, 0.6), 0, 2, GRAFITE, 5 + i, { camada: 0 })
    }
    o.bloco(caixa(-a + 0.6, -2, a - 0.6, 3.4, 0.6), 3, ALTO_DO_TAPUME, TELHA, 20, {
      camada: 2, bisel: 0.7, contorno: 0.42, frente: 0.98,
      pincel: (x, y, s, z, topo) => {
        const v = naRepeticao(x, ONDA)
        s[3] += v < 1.6 ? 0.12 : entre(v, 3, 4.6) ? -0.2 : 0
        if (topo) { if (Math.abs(y - 0.7 - Math.sin((x / ONDA) * 2 * Math.PI) * 1.4) < 0.7) s[3] -= 0.34; return }
        if (entre(z, 58, 70)) tinta(s, FAIXA)
        if (z < 9 && ruido(x * 0.2, z * 0.2) > 0.3) tinta(s, [0x96, 0x78, 0x66])
      },
    })
    o.bloco(caixa(-a + 0.6, -2.6, a - 0.6, 3.8, 0.8), ALTO_DO_TAPUME, ALTO_DO_TAPUME + 2, ACO, 30, { camada: 3, contorno: 0.42, pincel: (x, _y, s, _z, topo) => { if (topo && naRepeticao(x, ONDA * 2) < 1.2) s[3] -= 0.18 } })
  }),
  // Duas chapas no chão, uma quebrada, com os caibros por cima.
  derrubado: naPegada(2, 1.2, (o) => {
    porChapaCaida(o.em(-26, 2, 0.05), 25, 3, [[4, -30], [28, -30], [28, -8], [20, -13], [15, -6], [9, -16]])
    porChapaCaida(o.em(25, -1, -0.09), 25, 8, [])
    for (const [i, [x, y, ang, meia]] of ([[-6, -14, 0.24, 38], [10, 17, -0.12, 34]] as const).entries()) o.em(x, y, ang).bloco(caixa(-meia, -2.2, meia, 2.2, 0.4), 4 + i, 8 + i, MADEIRA_DE_OBRA, 30 + i, { camada: 3, contorno: 0.42, pincel: veio(i) })
    for (let i = 0; i < 7; i += 1) o.em(-14 + i * 6.4, -22 + acaso(i * 3) * 14, acaso(i * 5) * 3).bloco(capsula(-3.4, 0, 3.4, 0, 0.9), 0.4, 2, i % 2 === 0 ? MADEIRITE : MADEIRA_DE_OBRA, 40 + i, { camada: 3, contorno: 0.4 })
  }),
} as const satisfies VersoesDesenhadas
