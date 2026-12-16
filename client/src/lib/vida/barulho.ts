import type { MapData, Region } from '../../types/map'
import type { ModoDoBarulho } from '../../types/mapa/vida'
import { estaCongelada } from '../../regras/congelado'
import { type CustosDoSom, type OndaDoBarulho, type OuvidoDoGuarda, OUVIDO, ondaDoBarulhoNaCena, quemOuviu, type Reacao, reacaoAoBarulho } from '../../regras/vida/onda'
import type { FichaComVida, FichasComVida } from './fichas'
import { assustarGente } from './gente/susto'
import { type AvisosDaCena, MARCA_DURA_MS, type MarcaDaVida, ONDA_DURA_MS } from './tiro'
import type { Figurante, Ponto, Sorte } from './tipos'

/**
 * O BARULHO NUMA CENA (R3.1 da rotina de NPC, `DESENHO.md` §3 "Ouvidos"): o "Ruído do mestre" e, depois, todo barulho
 * que não é o tiro do R0.3. A onda (`regras/vida/onda.ts`, já presa na sala secreta) diz quem ouviu; a linha da Cena
 * (`ModoDoBarulho`) diz se os NPCs reagem:
 *
 * - `nao` e `avisa`: ninguém reage; a mancha e o som dos jogadores saem igual (o texto muda, em `components/vida/`);
 * - `ouvem`: dos guardas que ouviram, o mais perto que ouviu claro vai ver; os outros só olham; quem já foi ver dois
 *   barulhos no mesmo lugar não vai no terceiro e fica arisco (`reacaoAoBarulho`). Quem não é guarda só vira o rosto.
 *   A gente foge quando o barulho é forte (alcance de 18 casas ou mais), nunca de dentro da sala secreta presa.
 *
 * Barulho sozinho nunca flagra: só a marca "?" e o "vai ver". Nada começa luta nem causa dano.
 *
 * Reaproveita do R0.3 a onda, a lista de quem ouviu (`quemOuviu`), o susto da gente (`gente/susto.ts`) e as marcas e
 * ondas no ar (`tiro.ts`). O tiro (o pico da medida do R0.3) segue a regra dele. Puro: sai o estado novo.
 */

/** A gente foge de barulho com este alcance ou mais (o `gente.susto` do protótipo, em casas). */
export const ALCANCE_QUE_ASSUSTA = 18
/** Quem só virou o rosto fica olhando isto (ms): o "para e vira por 2,5 s" do protótipo. */
export const OLHANDO_O_BARULHO_MS = 2500

/** A memória de um guarda: o que ele ouviu e até quando está arisco (ms). Da sessão, nunca vai ao jogador. */
export interface OuvidosDoGuarda {
  ouvidos: readonly OuvidoDoGuarda[]
  ariscoAte: number
}

/** O guarda está arisco agora (soma na suspeita, `lib/vida/suspeita.ts`). */
export function estaArisco(o: OuvidosDoGuarda | undefined, agora: number): boolean {
  return o !== undefined && o.ariscoAte > agora
}

export interface EntradaDoBarulho {
  map: MapData
  origem: Ponto
  piso: number
  /** Alcance em casas: o MESMO que decide o som na tela dos jogadores. */
  alcance: number
  modo: ModoDoBarulho
  /** A sala secreta segura o som (`VidaDaCena.secretaSegura`). */
  secretaSegura: boolean
  /** "Deixar ouvirem": o som sai da sala secreta. */
  deixado: boolean
  custos: CustosDoSom
  fichas: FichasComVida
  ouvidos: ReadonlyMap<string, OuvidosDoGuarda>
  figurantes: readonly Figurante[]
  /** Fichas que não reagem agora (um jogador segura, o mestre arrasta). */
  paradas: ReadonlySet<string>
  /** Os NPCs estão pausados: ninguém reage (a mancha e o som saem igual). */
  pausado: boolean
  /** Os jogadores (id da sessão) que receberam o som na tela: a causa das marcas. */
  jogadoresQueOuviram: readonly string[]
  sustoMs: number
  agora: number
  sorte: Sorte
  ondaId: number
  avisos: AvisosDaCena
  /** O barulho é um passo de jogador: fica nos ouvidos, mas nunca deixa arisco (`reacaoAoBarulho`). Ausente = não. */
  passo?: boolean
}

/** O que um NPC com vida fez com o barulho (para o texto do mestre). */
export interface QuemReagiu {
  tokenId: string
  nome: string
  guarda: boolean
  reacao: Reacao
  claro: boolean
}

export interface BarulhoNaCena {
  onda: OndaDoBarulho
  presa: Region | null
  /** Os NPCs com vida que ouviram, do mais perto ao mais longe, e o que fizeram (vazio fora do modo `ouvem`). */
  reagiram: QuemReagiu[]
  fichas: Map<string, FichaComVida>
  ouvidos: Map<string, OuvidosDoGuarda>
  figurantes: Figurante[]
  avisos: AvisosDaCena
  fichasQueForamVer: string[]
  figurantesQueFugiram: number[]
}

export function barulhoNaCena(e: EntradaDoBarulho): BarulhoNaCena {
  const grid = e.map.grid
  const { onda, presa } = ondaDoBarulhoNaCena({ map: e.map, origem: e.origem, alcance: e.alcance, piso: e.piso, custos: e.custos, secretaSegura: e.secretaSegura, deixado: e.deixado })
  const ondaNoAr = { id: e.ondaId, onda, piso: e.piso, ate: e.agora + ONDA_DURA_MS, ...(presa === null ? {} : { presaEm: presa }) }
  const fichas = new Map(e.fichas)
  const ouvidos = new Map(e.ouvidos)
  const reagem = e.modo === 'ouvem' && !e.pausado
  const semReacao = { onda, presa, reagiram: [], fichas, ouvidos, figurantes: [...e.figurantes], avisos: { marcas: e.avisos.marcas, ondas: [...e.avisos.ondas, ondaNoAr] }, fichasQueForamVer: [], figurantesQueFugiram: [] }
  if (!reagem) return semReacao
  const tokens = e.map.tokens.filter((t) => t.vida !== undefined && fichas.has(t.id) && !e.paradas.has(t.id) && !estaCongelada(t))
  const ouviram = quemOuviu(onda, tokens.map((t) => ({ id: t.id, x: t.x, y: t.y })), grid)
  const marcas: MarcaDaVida[] = e.avisos.marcas.filter((m) => !ouviram.some((q) => q.id === m.tokenId))
  const causa = { tipo: 'barulho' as const, ouviram: e.jogadoresQueOuviram }
  const reagiram: QuemReagiu[] = []
  const fichasQueForamVer: string[] = []
  let alguemVai = false
  for (const q of ouviram) {
    const token = tokens.find((t) => t.id === q.id)
    const antes = fichas.get(q.id)
    if (token === undefined || antes === undefined) continue
    const olhar = Math.atan2(e.origem.y - token.y, e.origem.x - token.x)
    const guarda = token.vida?.jeito === 'guarda'
    if (!guarda) {
      fichas.set(q.id, { ...antes, esperaAte: Math.max(antes.esperaAte, e.agora + OLHANDO_O_BARULHO_MS), ang: olhar })
      reagiram.push({ tokenId: q.id, nome: token.name, guarda, reacao: 'olha', claro: q.claro })
      continue
    }
    const memoria = ouvidos.get(q.id) ?? { ouvidos: [], ariscoAte: 0 }
    const r = reacaoAoBarulho(memoria.ouvidos, e.origem, e.agora, q.claro, !alguemVai, grid, e.passo === true)
    ouvidos.set(q.id, { ouvidos: r.ouvidos, ariscoAte: r.reacao === 'arisco' ? e.agora + OUVIDO.ariscoMs : memoria.ariscoAte })
    if (r.reacao === 'vai') {
      alguemVai = true
      fichas.set(q.id, { ...antes, vaiVer: { x: e.origem.x, y: e.origem.y }, esperaAte: e.agora, ang: olhar, noLugar: false })
      fichasQueForamVer.push(q.id)
    } else fichas.set(q.id, { ...antes, esperaAte: Math.max(antes.esperaAte, e.agora + OLHANDO_O_BARULHO_MS), ang: olhar })
    marcas.push({ tokenId: q.id, sinal: '?', ate: e.agora + MARCA_DURA_MS, causa })
    reagiram.push({ tokenId: q.id, nome: token.name, guarda, reacao: r.reacao, claro: r.claro })
  }
  // A gente foge do barulho forte; de dentro da sala secreta presa, ninguém de fora sabe dele.
  let figurantes = [...e.figurantes]
  let figurantesQueFugiram: number[] = []
  if (e.alcance >= ALCANCE_QUE_ASSUSTA && presa === null && figurantes.length > 0) {
    const ouviuGente = new Set(quemOuviu(onda, e.figurantes, grid).map((q) => q.id))
    figurantes = assustarGente({ map: e.map, figurantes: e.figurantes, origem: e.origem, ouviram: ouviuGente, agora: e.agora, duracaoMs: e.sustoMs, sorte: e.sorte })
    figurantesQueFugiram = figurantes.filter((f, i) => f !== e.figurantes[i]).map((f) => f.id)
  }
  return { onda, presa, reagiram, fichas, ouvidos, figurantes, avisos: { marcas, ondas: [...e.avisos.ondas, ondaNoAr] }, fichasQueForamVer, figurantesQueFugiram }
}
