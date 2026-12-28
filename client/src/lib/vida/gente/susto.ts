import type { MapData } from '../../../types/map'
import { folgaDaParede } from '../../caminhamento/malha'
import { alcanceDaCena, trechoDe } from '../assentosDaCena'
import { type SalaDaVida, salaDaVida, sortearPontoNaSala } from '../sala'
import { CORPO_DO_FIGURANTE, type Figurante, type Ponto, type Sorte } from '../tipos'
import { sustoDaArea } from './area'

/**
 * O SUSTO DA GENTE DE FUNDO (R0.3, o `Gente.assustar` do protótipo): quem ouviu um barulho forte (o tiro no pátio)
 * corre para o canto da sala mais longe dele, espera ali o susto passar e volta a passear. Puro: sai a lista nova; a
 * de entrada não muda. Quem chama larga os pedidos de caminho antigos de quem fugiu.
 */

/** Pontos sorteados para escolher o mais longe do barulho. */
const TENTATIVAS_DA_FUGA = 6

export interface EntradaDoSusto {
  map: MapData
  figurantes: readonly Figurante[]
  origem: Ponto
  /** Os ids de quem ouviu (a lista única do barulho, `ouvir.ts`). */
  ouviram: ReadonlySet<number>
  agora: number
  /** Quanto tempo dura o susto (ms): depois disso, quem fugiu volta a passear. */
  duracaoMs: number
  sorte: Sorte
  /**
   * R1.2, A VOLTA AOS POUCOS: cada um volta num instante sorteado entre `FRACAO_DA_PRIMEIRA_VOLTA` da duração e a
   * duração inteira, e no fim dela todos já voltaram. Ausente: todos voltam juntos (o tiro da medida do R0.3).
   */
  aosPoucos?: boolean
}

/** Na volta aos poucos, o primeiro volta a partir desta fração da duração. */
export const FRACAO_DA_PRIMEIRA_VOLTA = 0.3

export function assustarGente(e: EntradaDoSusto): Figurante[] {
  const salas = new Map<string, SalaDaVida | null>()
  const salaDe = (areaId: string): SalaDaVida | null => {
    const area = (e.map.gente ?? []).find((a) => a.id === areaId)
    // R1.2: a área com o susto desligado não foge (regra do dono: todo efeito liga e desliga).
    if (area === undefined || !sustoDaArea(area).ligado) return null
    if (!salas.has(area.sala)) salas.set(area.sala, salaDaVida(e.map, area.sala))
    return salas.get(area.sala) ?? null
  }
  const folga = folgaDaParede(CORPO_DO_FIGURANTE * e.map.grid, e.map.grid)
  return e.figurantes.map((f) => {
    if (!e.ouviram.has(f.id)) return f
    const sala = salaDe(f.area)
    if (sala === null) return f
    // Cidade viva, C3: o susto levanta na hora. Quem estava na cadeira sai da chegada dela, e o lugar fica livre.
    // Quem ia embora (B8) foge primeiro; passado o susto, o passo decide de novo.
    const { sentadoEm, vaiEmbora: _depois, dePassagem: _passagem, ...emPe } = f
    const de = sentadoEm !== undefined && sentadoEm.fase !== 'indo' ? sentadoEm.chegada : f
    // Parte 5: foge só para onde alcança dali (no quarto de porta fechada, fica no quarto).
    const trecho = trechoDe(alcanceDaCena(e.map, sala.sala.id), de)
    let longe: Ponto | null = null
    let maior = -1
    for (let i = 0; i < TENTATIVAS_DA_FUGA; i += 1) {
      const p = sortearPontoNaSala(sala, folga, e.sorte, trecho)
      if (p === null) continue
      const d = Math.hypot(p.x - e.origem.x, p.y - e.origem.y)
      if (d > maior) {
        maior = d
        longe = p
      }
    }
    if (longe === null) return f
    const duracao = e.aosPoucos === true ? e.duracaoMs * (FRACAO_DA_PRIMEIRA_VOLTA + e.sorte() * (1 - FRACAO_DA_PRIMEIRA_VOLTA)) : e.duracaoMs
    return { ...emPe, x: de.x, y: de.y, alvo: longe, caminho: null, proximo: 0, aguardando: false, esperaAte: e.agora, fogeAte: e.agora + duracao }
  })
}
