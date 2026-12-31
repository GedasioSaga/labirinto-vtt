/** O RISCO: as ruas da cidade enquanto a planta nasce, numa lista leve, com a água que elas atravessam. Quem ergue a cidade é a obra. Puro. */
import type { FeitioDoMestre, TravessiaDaRua } from '../../../types/mapa/cidadeDoMar'
import { curto, enxugar, medirLinha, pontoMaisPerto, type Ponto } from '../contas'
import { aguaEm, type CampoDoMar } from '../mar/campo'
import { curva } from '../mar/curvas'
import { FEITIOS_DO_CAIS, linhaDoPier } from '../mar/travessias'
import type { ChaoDaRua } from '../ruas'

const [ENXUGA_A_RUA, ENXUGA_O_PIER] = [0.6, 0.5]
const [MENOR_RUA, MENOR_PIER] = [4, 5]
/** A ponta da rua gruda na que passa a isto da beira dela. */
const GRUDA_NA_RUA = 2
const CHAO_DE_SEMPRE: ChaoDaRua = 'paralelepipedo'

export interface RuaDoRisco {
  readonly id: number
  readonly p: readonly Ponto[]
  /** Com a curva que a rua vai ter no mapa. */
  readonly linha: readonly Ponto[]
  readonly largura: number
  readonly chao: ChaoDaRua
  readonly reta?: true
  readonly travessia?: TravessiaDaRua
  readonly feitio?: FeitioDoMestre
  /** É a volta de uma praça ou do parque grande. */
  readonly largo?: 'praca' | 'parque'
}
export type JeitoDaRua = Pick<RuaDoRisco, 'largura' | 'reta' | 'largo'> & { readonly chao?: ChaoDaRua }

export interface Risco {
  readonly largura: number
  readonly altura: number
  readonly campo: CampoDoMar | null
  /** Quanto o ponto está dentro da água; sem água nenhuma, bem longe dela. */
  readonly naAgua: (x: number, y: number) => number
  ruas: readonly RuaDoRisco[]
  /** Com a curva do programa e as pontas grudadas; `null` = curta demais. */
  readonly por: (linha: readonly Ponto[], jeito: JeitoDaRua) => RuaDoRisco | null
  /** De ponto a ponto, sem curva e sem grudar. */
  readonly porReta: (linha: readonly Ponto[], jeito: JeitoDaRua) => RuaDoRisco | null
  readonly porPier: (linha: readonly Ponto[]) => void
}

export function novoRisco(largura: number, altura: number, campo: CampoDoMar | null): Risco {
  let proximo = 1
  const guardar = (rua: Omit<RuaDoRisco, 'id'>): RuaDoRisco => {
    const nova = { ...rua, id: proximo }
    proximo += 1
    risco.ruas = [...risco.ruas, nova]
    return nova
  }
  const grudar = ([x, y]: Ponto): Ponto => {
    let melhor: ReturnType<typeof pontoMaisPerto> | null = null
    for (const r of risco.ruas) {
      const p = pontoMaisPerto(r.linha, x, y)
      if (p.d <= r.largura / 2 + GRUDA_NA_RUA && (melhor === null || p.d < melhor.d)) melhor = p
    }
    return melhor === null ? [curto(x), curto(y)] : [curto(melhor.x), curto(melhor.y)]
  }
  const curtos = (p: readonly Ponto[]): Ponto[] => p.map(([x, y]): Ponto => [curto(x), curto(y)])
  const risco: Risco = {
    largura, altura, campo, ruas: [],
    naAgua: campo === null ? () => -99 : (x, y) => aguaEm(campo, x, y),
    por: (linha, { chao = CHAO_DE_SEMPRE, ...jeito }) => {
      const enxuto = enxugar(linha, ENXUGA_A_RUA)
      if (enxuto.length < 2 || medirLinha(enxuto).total < MENOR_RUA) return null
      const p = [grudar(enxuto[0]), ...curtos(enxuto.slice(1, -1)), grudar(enxuto[enxuto.length - 1])]
      return guardar({ ...jeito, p, linha: curva(p), chao })
    },
    porReta: (linha, { chao = CHAO_DE_SEMPRE, ...jeito }) => {
      const p = curtos(enxugar(linha, ENXUGA_A_RUA))
      return p.length < 2 ? null : guardar({ ...jeito, p, linha: p, chao, reta: true })
    },
    porPier: (linha) => {
      if (campo === null) return
      const enxuto = curtos(enxugar(linha, ENXUGA_O_PIER))
      if (enxuto.length < 2 || medirLinha(enxuto).total < MENOR_PIER) return
      const doPier = linhaDoPier(campo, enxuto)
      if (doPier === null) return
      const p = [grudar(doPier[0]), ...doPier.slice(1)]
      const { largura: larga, chao } = FEITIOS_DO_CAIS.pier
      guardar({ p, linha: curva(p), largura: larga, chao, feitio: 'pier' })
    },
  }
  return risco
}
