/**
 * ONDE CABE UMA PRAIA: o pedaço em que a faixa de mar da planta cai na água de verdade e o resto em terra livre. A praia vira sozinha: a entrada
 * fica do lado da terra. O mapa sem beira que sirva ganha a praia com o mar dela. Pura.
 */
import { aguaNoPiso } from '../../lib/agua/regra'
import type { MapData } from '../../types/map'
import { ENTRADAS_DO_LUGAR, type EntradaDoLugar, type TamanhoDoLugar } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'
import { FAIXA_DE_MAR } from './praia'
import { contador, ocupacaoDoMapa, type Ocupacao } from './terrenoLivre'

/** Quanto da faixa tem de ser água, e quanto da areia pode estar molhado: a beira de verdade é torta. */
export const MAR_NA_FAIXA = 0.85
export const MAR_NA_AREIA = 0.05

type Retangulo = readonly [c: number, l: number, w: number, h: number]

/** O lugar partido em mar e terra: com a entrada embaixo, o mar fica em cima, e os dois viram juntos. */
export function marETerra(entrada: EntradaDoLugar, [c, l]: Ponto, [w, h]: Ponto, faixa: number): { readonly mar: Retangulo; readonly terra: Retangulo } {
  if (entrada === 0) return { mar: [c, l, w, faixa], terra: [c, l + faixa, w, h - faixa] }
  if (entrada === 1) return { mar: [c + w - faixa, l, faixa, h], terra: [c, l, w - faixa, h] }
  if (entrada === 2) return { mar: [c, l + h - faixa, w, faixa], terra: [c, l, w, h - faixa] }
  return { mar: [c, l, faixa, h], terra: [c + faixa, l, w - faixa, h] }
}

/** A conta de um canto: a parte de terra, se a praia cabe ali; `null` = não cabe. `ocupado` não conta a água. */
export function leitorDaBeira(ocupado: Ocupacao, agua: Uint8Array, tamanho: TamanhoDoLugar): (entrada: EntradaDoLugar, canto: Ponto, lados: Ponto) => { readonly terra: Retangulo; readonly livre: boolean } | null {
  const [tomadas, molhadas] = [contador(ocupado), contador({ ...ocupado, m: agua })]
  const faixa = FAIXA_DE_MAR[tamanho]
  return (entrada, canto, lados) => {
    const { mar, terra } = marETerra(entrada, canto, lados, faixa)
    if (molhadas(...mar) < mar[2] * mar[3] * MAR_NA_FAIXA || molhadas(...terra) > terra[2] * terra[3] * MAR_NA_AREIA || tomadas(...mar) > 0) return null
    return { terra, livre: tomadas(...terra) === 0 }
  }
}

/** Acima disto, em casas de lado, a busca anda de duas em duas. */
const MAPA_GRANDE = 160
/** Quanto a entrada que o mestre escolheu vale, em casas de distância. */
const PREFERE_A_ESCOLHIDA = 6

export interface NaBeira {
  readonly em: Ponto
  readonly entrada: EntradaDoLugar
}

/** A praia na beira mais perto de `alvo` (em casas); `null` = nenhuma beira do mapa serve. */
export function naBeiraDoMar(map: MapData, piso: number, tamanho: TamanhoDoLugar, ladosCom: (entrada: EntradaDoLugar) => Ponto, alvo: Ponto, escolhida: EntradaDoLugar): NaBeira | null {
  const molha = aguaNoPiso(map, piso)
  if (molha === null) return null
  const { aguas: _aguas, ...seco } = map
  const ocupado = ocupacaoDoMapa(seco, piso)
  const { colunas, linhas } = ocupado
  const agua = new Uint8Array(colunas * linhas)
  for (let q = 0; q < agua.length; q += 1) if (molha({ x: ((q % colunas) + 0.5) * map.grid, y: (Math.floor(q / colunas) + 0.5) * map.grid })) agua[q] = 1
  if (!agua.includes(1)) return null
  const cabe = leitorDaBeira(ocupado, agua, tamanho)
  const passo = Math.max(colunas, linhas) > MAPA_GRANDE ? 2 : 1
  let melhor: (NaBeira & { readonly d: number }) | null = null
  for (const entrada of ENTRADAS_DO_LUGAR) {
    const [w, h] = ladosCom(entrada)
    for (let l = 0; l + h <= linhas; l += passo) {
      for (let c = 0; c + w <= colunas; c += passo) {
        const d = Math.hypot(c + w / 2 - alvo[0], l + h / 2 - alvo[1]) - (entrada === escolhida ? PREFERE_A_ESCOLHIDA : 0)
        if ((melhor === null || d < melhor.d) && cabe(entrada, [c, l], [w, h])?.livre === true) melhor = { em: [c, l], entrada, d }
      }
    }
  }
  return melhor === null ? null : { em: melhor.em, entrada: melhor.entrada }
}
