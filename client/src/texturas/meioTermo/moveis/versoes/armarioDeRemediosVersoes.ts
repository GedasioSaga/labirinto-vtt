/** As versões do ARMÁRIO DE REMÉDIOS (28/12/2026): a 1ª, fechado, é o desenho de `../armarioDeRemedios.ts`. */
import { ESMALTE, naPegada, porPilula, VIDRO } from '../apoioDaCasaEDoHospital'
import { entre, tinta, type Obra } from '../apoioDaLoja'
import { ALTO_DO_ARMARIO, porArmarioDeRemedios } from '../armarioDeRemedios'
import { caixa, poligono, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

/** Uma porta escancarada, vista de quina: a beira de aço com o vidro no meio. */
function porPorta(o: Obra, x: number, y: number, ang: number, n: number): void {
  const p = o.em(x, y, ang)
  p.sombra(caixa(-1.4, 0, 1.4, 21, 0.6), ALTO_DO_ARMARIO - 4, 0.2)
  p.bloco(caixa(-1.4, 0, 1.4, 21, 0.6), 5, ALTO_DO_ARMARIO - 3, ESMALTE, n, { camada: 3, contorno: 0.4, pincel: (_x, y0, s, z, topo) => { if (!topo && entre(y0, 2, 19) && entre(z, 9, ALTO_DO_ARMARIO - 8)) tinta(s, VIDRO) } })
}

export const versoesDoArmarioDeRemedios = {
  aberto: naPegada(0.9, 0.8, (o, a, b) => {
    porArmarioDeRemedios(o.em(0, -b + 11.2), a, 11.2, 'abertas')
    porPorta(o, -a + 2, -0.6, 0.08, 40)
    porPorta(o, a - 2, -0.6, -0.08, 44)
  }),
  // O vidro quebrado, os frascos que faltam e os cacos com duas pílulas na frente.
  arrombado: naPegada(0.9, 0.4, (o, a, b) => {
    porArmarioDeRemedios(o.em(0, -2.4), a, b - 2.4, 'quebradas', 0.45)
    const cacos = [[-16, 0.4], [-9, 2], [-2, 0.9], [5, 2.8], [11, 1.4], [18, 0.2]] as const
    for (const [i, [x, ang]] of cacos.entries()) o.em(x, b - 2.8 + (i % 2), ang).chapa(poligono([[-2.4, -1.4], [2.6, -0.6], [0.2, 2]] as readonly Ponto[]), 0.6, VIDRO, 40 + i, { camada: 4, alfa: 0.9, contorno: 0.44 })
    porPilula(o, 14.4, b - 2.2, 0.8, 50, 0.7, 2.6, 4)
    porPilula(o, -12.6, b - 2, 0.8, 52, -0.4, 2.6, 4)
  }),
  vazio: naPegada(0.9, 0.4, (o, a, b) => porArmarioDeRemedios(o, a, b, 'fechadas', 0)),
} as const satisfies VersoesDesenhadas
