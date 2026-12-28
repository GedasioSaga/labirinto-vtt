/** As versões do FRADINHO (28/12/2026): a 1ª, de ferro, é o desenho de `../fradinho.ts`. */
import type { Rgb } from '../../../ruido'
import { comObra, entre, tinta } from '../apoioDaLoja'
import { G } from '../contexto'
import { cadeia, caixa } from '../formas'
import { CINTA, PEGADA_DO_FRADINHO, porFradinho } from '../fradinho'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

const CONCRETO: Rgb = [0xaa, 0xa8, 0xa0]

export const versoesDoFradinho = {
  // O bloco quadrado de concreto, chanfrado em cima.
  concreto: (c, cena) => comObra(c, cena, PEGADA_DO_FRADINHO, (o) => {
    const grao = (x: number, y: number, s: Float32Array): void => { s[3] += ruido(x * 0.5, y * 0.5) * 0.07 }
    o.sombra(caixa(-8.6, -8.6, 8.6, 8.6, 1.4), 30)
    o.bloco(caixa(-9, -9, 9, 9, 1.6), 0, 26, CONCRETO, 1, { pincel: (x, y, s, z) => { grao(x, y, s); if (entre(z, 17, 21)) tinta(s, CINTA) } })
    for (const [i, r] of [8.2, 7, 5.6].entries()) o.bloco(caixa(-r, -r, r, r, 1.2), 26 + i * 1.8, 27.8 + i * 1.8, CONCRETO, 2 + i, { bisel: i === 2 ? 1.6 : 0.4, contorno: i === 2 ? 0.14 : 0.08, pincel: grao })
  }),
  // Levou uma batida: tombado para o lado, com o calçamento rachado no pé.
  amassado: (c, cena) => comObra(c, cena, PEGADA_DO_FRADINHO, (raiz) => {
    const o = raiz.em(-3.4, 0.6, -0.3)
    for (const [i, risco] of ([[[-3, -4], [-6.6, -7.4], [-5.8, -10]], [[-4, 4], [-6.4, 7.4], [-4.6, 10]]] as const).entries()) o.chapa(cadeia(risco, 0.6), 0.1, [0x5e, 0x58, 0x52], 20 + i, { camada: 0, contorno: 0 })
    porFradinho(o, c.m.pintura, 0.22)
  }),
  fileira: (c, cena) => comObra(c, cena, [1.5 * G, 0.2 * G], (o, a) => {
    for (let i = 0; i < 4; i += 1) porFradinho(o.em(-a + 11 + (i * (2 * a - 22)) / 3, 0), c.m.pintura, 0, 1 + i * 6)
  }),
} as const satisfies VersoesDesenhadas
