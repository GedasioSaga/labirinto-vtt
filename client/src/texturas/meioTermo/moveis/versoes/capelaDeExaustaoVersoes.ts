/** As versões da CAPELA DE EXAUSTÃO (28/12/2026): a 1ª, acesa, é o desenho de `../capelaDeExaustao.ts`. */
import type { Rgb } from '../../../ruido'
import { naPegada, VIDRO } from '../apoioDaCasaEDoHospital'
import type { Obra } from '../apoioDaLoja'
import { mancha } from '../apoioDosCaixotes'
import { acaso, porFrasco, porVidraria, VIDRARIA } from '../apoioDoLaboratorioEDaObra'
import { BANCADA, porCapela, porVidrariaDaCapela, porVidro } from '../capelaDeExaustao'
import { capsula, elipse, poligono, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const DERRAMADO: Rgb = [0x94, 0xb0, 0x6c]

/** Um copo tombado, com a boca virada para a poça. */
function porCopoCaido(o: Obra, x: number, y: number, ang: number, n: number): void {
  const c = o.em(x, y, ang)
  c.bloco(capsula(-4, 0, 4, 0, 4), BANCADA, BANCADA + 7, VIDRARIA, n, { camada: 4, alfa: 0.7, bisel: 2, contorno: 0.4 })
  c.chapa(elipse(6.4, 0, 1.7, 3.9), BANCADA + 5, [0xe4, 0xec, 0xea], n + 1, { camada: 4, alfa: 0.9, contorno: 0.44 })
}

export const versoesDaCapelaDeExaustao = {
  // O vidro embaixo: a vidraria aparece por trás dele.
  vidroFechado: naPegada(1.6, 0.9, (o, a, b) => {
    porCapela(o, a, b)
    porVidrariaDaCapela(o)
    porVidro(o, a, b, BANCADA + 1.6, b - 4)
  }),
  // A reação que virou: a poça verde escorre pela frente, com o copo caído e os cacos.
  derramada: naPegada(1.6, 0.9, (o, a, b) => {
    porCapela(o, a, b)
    const poca = mancha([[-27, 0], [-16, -6], [-2, -3], [8, -5], [15, 3], [12, 13], [3, 24], [-4, 18], [-14, 24], [-20, 14], [-29, 12]] as readonly Ponto[])
    o.chapa(poca, BANCADA + 0.4, DERRAMADO, 50, { camada: 3, bisel: 1.6, contorno: 0.3, pincel: (x, y, s) => { if (Math.hypot(x + 14, (y - 4) * 1.6) < 3 || Math.hypot(x - 3, (y - 6) * 1.4) < 2) s[3] += 0.24 } })
    for (const [i, [x, desce]] of ([[-14, 17], [-10.6, 9], [2.6, 24], [6, 12]] as const).entries()) o.bloco(capsula(x, b - 1.6, x, b - 0.9, 1.3), BANCADA - desce, BANCADA, DERRAMADO, 52 + i, { camada: 3, contorno: 0.2 })
    porCopoCaido(o, -20, 3, 0.3, 56)
    porCopoCaido(o, 12, 1, 2.6, 60)
    for (let i = 0; i < 7; i += 1) o.em(-7 + i * 3.4, 9 + (acaso(i) - 0.5) * 12, acaso(i + 5) * 3).chapa(poligono([[-2.4, -1.2], [2.6, -0.8], [0.4, 2.2]] as readonly Ponto[]), BANCADA + 1, VIDRO, 66 + i, { camada: 4, alfa: 0.9, contorno: 0.46 })
    porVidraria(o, -36, 2, BANCADA, 4.4, 9, [0xc2, 0xa2, 0x62], 74)
    porFrasco(o, 27, 11, BANCADA, 4, { r: 3.3 })
    porFrasco(o, 35, 5, BANCADA, 7, { r: 3.3, alto: 12 })
    porVidro(o, a, b, 60, -b + 24)
  }),
  // Limpa e sem uso, com o vidro a meio caminho.
  apagada: naPegada(1.6, 0.9, (o, a, b) => {
    porCapela(o, a, b)
    porVidraria(o, 32, 9, BANCADA, 4, 9, [0xc4, 0xd2, 0xd2], 50)
    porVidro(o, a, b, 48, 7)
  }),
} as const satisfies VersoesDesenhadas
