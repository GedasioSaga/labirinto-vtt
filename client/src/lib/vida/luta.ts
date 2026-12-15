import type { MapData } from '../../types/map'
import { estaCongelada } from '../../regras/congelado'
import { type CustosDoSom, ondaDoBarulhoNaCena, quemOuviu } from '../../regras/vida/onda'
import type { FichaComVida, FichasComVida } from './fichas'
import { assustarGente } from './gente/susto'
import { ehGuarda, emVolta, FASES_ATIVAS } from './guarda'
import type { Figurante, Ponto, Sorte } from './tipos'

/**
 * A LUTA NA CENA (R4.4, `DESENHO.md` §6; o `naLuta` e o `chamarParaLuta` do protótipo). Nada aqui começa uma luta nem
 * causa dano: quem começa é o mestre ("Abrir batalha"), e a batalha que já existe faz o resto. Enquanto a luta dura, a
 * gente que ouve foge e volta aos poucos, os NPCs com vida da cena ficam parados onde estão, e os guardas que ouviram
 * esperam o mestre: "Entram" (correm ao ponto da luta) ou "Não entram". "A luta acabou" devolve todos à rotina. Puro.
 */

/** Até onde a luta se ouve (casas; o protótipo: 18). Opção da cena, com este valor de fábrica. */
export const LUTA_SE_OUVE_CASAS = 18

export interface LutaDaCena {
  readonly ponto: Ponto
  readonly piso: number
  readonly desde: number
  /** Os guardas que ouviram e esperam o mestre. */
  readonly ouviram: readonly string[]
  /** Os que o mestre mandou entrar. */
  readonly entraram: readonly string[]
}

export interface EntradaDaLuta {
  map: MapData
  figurantes: readonly Figurante[]
  ponto: Ponto
  piso: number
  agora: number
  /** Quem já está na luta (o guarda do "Abrir batalha"): não espera o mestre. */
  dentro?: readonly string[]
  alcanceCasas?: number
  custos?: CustosDoSom
  secretaSegura?: boolean
  sustoMs: number
  sorte: Sorte
}

/** A luta começa: a onda dela (sem marca nem onda para o jogador), a gente que ouve foge e os guardas que ouviram. */
export function comecarLuta(e: EntradaDaLuta): { luta: LutaDaCena; figurantes: readonly Figurante[]; figurantesQueFugiram: number[] } {
  const alcance = e.alcanceCasas ?? LUTA_SE_OUVE_CASAS
  const naCena = ondaDoBarulhoNaCena({ map: e.map, origem: e.ponto, alcance, piso: e.piso, ...(e.custos === undefined ? {} : { custos: e.custos }), ...(e.secretaSegura === undefined ? {} : { secretaSegura: e.secretaSegura }) })
  const genteOuviu = new Set(quemOuviu(naCena.onda, e.figurantes, e.map.grid).map((o) => o.id))
  const figurantes = genteOuviu.size === 0 ? e.figurantes : assustarGente({ map: e.map, figurantes: e.figurantes, origem: e.ponto, ouviram: genteOuviu, agora: e.agora, duracaoMs: e.sustoMs, sorte: e.sorte, aosPoucos: true })
  const dentro = new Set(e.dentro ?? [])
  const guardas = e.map.tokens.filter((t) => ehGuarda(t) && !dentro.has(t.id) && !estaCongelada(t))
  const ouviram = quemOuviu(naCena.onda, guardas, e.map.grid).map((o) => o.id)
  return {
    luta: { ponto: e.ponto, piso: e.piso, desde: e.agora, ouviram, entraram: [...dentro] },
    figurantes,
    figurantesQueFugiram: figurantes.flatMap((f, i) => (f === e.figurantes[i] ? [] : [f.id])),
  }
}

/**
 * Quem a luta para: todo NPC com vida da cena, menos os guardas que estão nela (entraram ou têm a ficha). O guarda que
 * ouviu e ainda espera o mestre também para.
 */
export function paradosPelaLuta(map: MapData, fichas: FichasComVida, luta: LutaDaCena): Set<string> {
  const entraram = new Set(luta.entraram)
  return new Set(map.tokens.flatMap((t) => (fichas.has(t.id) && !entraram.has(t.id) && fichas.get(t.id)?.guarda?.fase !== 'luta' ? [t.id] : [])))
}

/** "Entram": os guardas que ouviram correm ao ponto da luta (a fase `luta` sem ficha anda até o `foco`). */
export function guardasEntram(fichas: FichasComVida, luta: LutaDaCena, agora: number): { fichas: Map<string, FichaComVida>; luta: LutaDaCena } {
  const depois = new Map(fichas)
  for (const id of luta.ouviram) {
    const f = depois.get(id)
    if (f === undefined || (f.guarda !== undefined && FASES_ATIVAS.has(f.guarda.fase) && f.guarda.fase !== 'luta')) continue
    const { vaiVer: _v, ...resto } = f
    depois.set(id, { ...resto, esperaAte: 0, guarda: { fase: 'luta', desde: agora, foco: luta.ponto } })
  }
  return { fichas: depois, luta: { ...luta, ouviram: [], entraram: [...luta.entraram, ...luta.ouviram] } }
}

/** "Não entram": ficam onde estão até a luta acabar. */
export function guardasNaoEntram(luta: LutaDaCena): LutaDaCena {
  return luta.ouviram.length === 0 ? luta : { ...luta, ouviram: [] }
}

/** "A luta acabou": quem estava nela volta à rotina (os outros só deixam de estar parados). */
export function terminarLuta(fichas: FichasComVida, agora: number): Map<string, FichaComVida> {
  const depois = new Map<string, FichaComVida>()
  for (const [id, f] of fichas) depois.set(id, f.guarda?.fase === 'luta' ? emVolta(f, agora) : f)
  return depois
}
