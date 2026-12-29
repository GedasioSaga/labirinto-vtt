/**
 * ARMÁRIO DE REMÉDIOS visto de cima (lote M5 da Cidade viva, 28/12/2026): o armário alto de aço branco com duas portas de vidro. O
 * tampo leva o sinal da pílula, e na beira da frente aparece a fileira de frascos por trás do vidro.
 *
 * Como lê de longe: a caixa branca com a pílula de duas cores. Sem cruz. Material: nenhum. As outras três moram em
 * `versoes/armarioDeRemediosVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESMALTE, naPegada, porPilula } from './apoioDaCasaEDoHospital'
import { entre, naRepeticao, sorteado, tinta, type Obra } from './apoioDaLoja'
import { caixa } from './formas'

export const ALTO_DO_ARMARIO = 74
const RODAPE = 6
const PRATELEIRA = 17
const FRASCOS: readonly Rgb[] = [[0xb4, 0x7a, 0x4c], [0xe2, 0xde, 0xd0], [0x7e, 0xa4, 0xb4], [0x8e, 0xb0, 0x90], [0xc0, 0x6e, 0x60], [0xd4, 0xb8, 0x74]]

/** O frasco ou a caixinha que cai em `x`, até a altura `z` a partir da prateleira; `null` = o fundo. */
export function frasco(x: number, z: number, semente: number, cheio = 1): Rgb | null {
  const passo = 4.2
  const i = Math.floor(x / passo) + semente * 17
  if (naRepeticao(x, passo) < 0.7 || sorteado(i * 3 + 1) > cheio) return null
  const alto = 7 + 5 * sorteado(i)
  if (z > alto) return null
  if (z > alto - 2 && sorteado(i + 9) > 0.4) return [0xea, 0xe6, 0xdc]
  if (entre(z, 2.4, 5) && sorteado(i + 5) > 0.45) return [0xf0, 0xec, 0xe0]
  return FRASCOS[Math.floor(sorteado(i + 2) * FRASCOS.length)] ?? null
}

/** Como estão as portas: fechadas com o vidro, abertas (não se veem na frente) ou com o vidro quebrado. */
export type Portas = 'fechadas' | 'abertas' | 'quebradas'

/** O armário com o meio dele em `o` e a meia pegada `a` por `b`; `cheio` = quanto dos frascos ainda está lá. */
export function porArmarioDeRemedios(o: Obra, a: number, b: number, portas: Portas, cheio = 1): void {
  const frente = (x: number, s: Float32Array, z: number): void => {
    const noAlto = naRepeticao(z - RODAPE, PRATELEIRA)
    const [fora, noMeio] = [Math.abs(x) > a - 3, Math.abs(x) < 1.3]
    if (z < RODAPE || z > ALTO_DO_ARMARIO - 3 || fora || (noMeio && portas !== 'abertas')) { if (noMeio && entre(z, 32, 42)) tinta(s, [0x7c, 0x84, 0x88]); return }
    const cor = noAlto < 1.4 ? ([0xb8, 0xc0, 0xc0] as const) : frasco(x + 40, noAlto - 1.4, Math.floor((z - RODAPE) / PRATELEIRA), cheio)
    tinta(s, cor ?? [0x8c, 0x9c, 0x9e])
    if (portas === 'abertas') return
    // O vidro: o reflexo de viés; o quebrado tem um buraco de beira irregular no meio de cada folha.
    const buraco = portas === 'quebradas' && Math.hypot(Math.abs(x) - a * 0.5, (z - 44) * 0.62) < 7 + 2.4 * Math.sin(x * 2.1 + z)
    if (!buraco && entre(naRepeticao(x + z * 0.5, a), 2, 5.4)) s[3] += 0.24
    if (!buraco && portas === 'quebradas' && Math.abs(Math.sin(Math.atan2(z - 44, Math.abs(x) - a * 0.5) * 4)) < 0.1) s[3] += 0.3
  }
  o.sombra(caixa(-a + 0.8, -b + 0.8, a - 0.8, b - 0.8, 1), ALTO_DO_ARMARIO)
  o.bloco(caixa(-a + 0.8, -b + 0.8, a - 0.8, b - 0.8, 1), 0, ALTO_DO_ARMARIO - PRATELEIRA, ESMALTE, 1, { pincel: (x, _y, s, z, topo) => { if (!topo) frente(x, s, z) } })
  o.bloco(caixa(-a + 0.8, -b + 0.8, a - 0.8, b - 6, 1), ALTO_DO_ARMARIO - PRATELEIRA, ALTO_DO_ARMARIO, ESMALTE, 3, { camada: 2, contorno: 0.38, pincel: (x, _y, s, z, topo) => { if (!topo) frente(x, s, z) } })
  // A fileira de cima em volume, na frente do tampo: é o que se vê do alto.
  o.bloco(caixa(-a + 2, b - 6, a - 2, b - 1, 0.6), ALTO_DO_ARMARIO - PRATELEIRA, ALTO_DO_ARMARIO - 7, ESMALTE, 5, { camada: 3, contorno: 0.3, pincel: (x, _y, s, z) => frente(x, s, Math.min(z, ALTO_DO_ARMARIO - PRATELEIRA + 6)) })
  porPilula(o, 0, -3, ALTO_DO_ARMARIO + 0.4, 8, -0.5, 7)
}

export const montarArmarioDeRemedios = naPegada(0.9, 0.4, (o, a, b) => porArmarioDeRemedios(o, a, b, 'fechadas'))
