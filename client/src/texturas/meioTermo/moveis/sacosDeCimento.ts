/**
 * SACOS DE CIMENTO vistos de cima (lote M10 da Cidade viva, 28/12/2026): o palete com os sacos de papel pardo em camadas cruzadas,
 * cada um com a faixa de cor no meio e as pontas costuradas. Como lê de longe: um monte de almofadas pardas de faixa azul.
 *
 * O que está impresso no saco é só faixa e bloco: nenhuma marca. Material: nenhum. Um saco e o rasgado moram em
 * `versoes/sacosDeCimentoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { entre, naRepeticao, tinta, type Obra } from './apoioDaLoja'
import { acaso, porMacio, porPalete } from './apoioDoLaboratorioEDaObra'
import { caixa } from './formas'
import { ruido } from './motor'

export const PARDO: Rgb = [0xc4, 0xae, 0x8a]
const FAIXA: Rgb = [0x72, 0x8e, 0xa6]
const VERMELHA: Rgb = [0xae, 0x68, 0x58]
export const MEIO_SACO = [14, 7.6] as const
export const GORDURA = 6.4

/** Um saco deitado, com o meio em `o`: mais gordo no meio, com a faixa, o bloco impresso e as costuras das pontas. */
export function porSacoDeCimento(o: Obra, z: number, n: number, camada = 3): void {
  const [mx, my] = MEIO_SACO
  const corpo = caixa(-mx, -my, mx, my, 2.6)
  porMacio(o, corpo, [z, z + GORDURA + 0.6], PARDO, n, {
    encolhe: 3, curva: 3, camada,
    pincel: (x, y, s) => {
      if (Math.abs(x + 1) < 5.4) tinta(s, FAIXA)
      if (Math.abs(x + 1) < 3.4 && Math.abs(y) < 3.4) tinta(s, [0xdc, 0xd6, 0xc6])
      if (Math.abs(x + 1) < 2 && Math.abs(y) < 1.6) tinta(s, VERMELHA)
      if (Math.abs(Math.abs(x) - mx + 3.6) < 0.4 && naRepeticao(y, 1.9) < 1.1) tinta(s, [0x8c, 0x78, 0x5c])
      if (entre(Math.abs(x), 7, 10) && Math.abs(y - Math.sin(x + n) * 2) < 0.4) s[3] -= 0.12
      // O vinco entre um saco e o vizinho, que visto de cima é o que separa os dois.
      s[3] += ruido(x * 0.24 + n, y * 0.3) * 0.12 - 0.3 * Math.max(0, 1 + corpo.d(x, y) / 1.8)
    },
  })
}

/** As camadas do palete: seis sacos em cada uma, e a de cima com um a menos e um torto. */
export function porPilhaDeSacos(o: Obra): void {
  const [mx, my] = MEIO_SACO
  o.sombra(caixa(-2 * mx, -3 * my, 2 * mx, 3 * my, 2), 7 + GORDURA * 3)
  for (let andar = 0; andar < 3; andar += 1) {
    for (let i = 0; i < 6; i += 1) {
      if (andar === 2 && i === 5) continue
      const torto = andar === 2 && i === 3 ? 0.1 : (acaso(i * 3 + andar * 7) - 0.5) * 0.05
      porSacoDeCimento(o.em((i % 2 === 0 ? -1 : 1) * (mx + 0.3), (Math.floor(i / 2) - 1) * (2 * my + 0.4), torto + (i % 3 === 0 ? Math.PI : 0)), 7 + andar * GORDURA, 10 + andar * 30 + i * 4, 2 + andar)
    }
  }
}

export const montarSacosDeCimento = naPegada(1.1, 0.9, (o, a, b) => {
  porPalete(o, a - 0.8, b - 0.8, 1, 8)
  porPilhaDeSacos(o)
})
