import type { MapData } from '../../types/map'
import { estaCongelada } from '../../regras/congelado'
import { ALARME, type AjusteDoAlarme, type AlarmeDaCena, tocar } from '../../regras/vida/alarme'
import { type CustosDoSom, ondaDoBarulhoNaCena, quemOuviu } from '../../regras/vida/onda'
import { pisoDe } from '../pisos'
import { alarmeDoMapa } from './alarmes'
import type { FichaComVida, FichasComVida } from './fichas'
import { assustarGente } from './gente/susto'
import { mandarVer } from './grito'
import { ehGuarda, FASES_ATIVAS } from './guarda'
import { type AvisosDaCena, type CausaDaMarca, MARCA_DURA_MS, type MarcaDaVida, ONDA_DURA_MS } from './tiro'
import type { Figurante, Ponto, Sorte } from './tipos'

/**
 * O ALARME QUE TOCA NA CENA (R4.3, `DESENHO.md` §6; o `tocarAlarme` e o `mudarNivel('cacada')` do protótipo): o toque
 * é uma onda do tamanho do alcance do alarme (a mesma do barulho, presa na sala secreta), a gente que ouve foge e volta
 * aos poucos, a cena vai à Caçada e até 4 guardas que ouviram vão ao último lugar visto (ou ao alarme). Puro.
 */

/** A Caçada chama: até `vaoVer` guardas livres, os mais perto de `alvo`, vão ver lá. `ouviram` = só esses podem ir. */
export function chamarACacada(map: MapData, fichas: FichasComVida, alvo: Ponto, agora: number, causa: CausaDaMarca, ouviram: ReadonlySet<string> | null, ajuste: AjusteDoAlarme = ALARME): { fichas: Map<string, FichaComVida>; marcas: MarcaDaVida[]; chamados: string[] } {
  const depois = new Map(fichas)
  const livres = map.tokens
    .filter((t) => ehGuarda(t) && !estaCongelada(t) && (ouviram === null || ouviram.has(t.id)))
    .filter((t) => {
      const f = fichas.get(t.id)
      return f !== undefined && f.parado === undefined && (f.guarda === undefined || !FASES_ATIVAS.has(f.guarda.fase))
    })
    .sort((a, b) => Math.hypot(a.x - alvo.x, a.y - alvo.y) - Math.hypot(b.x - alvo.x, b.y - alvo.y))
    .slice(0, ajuste.vaoVer)
  const marcas: MarcaDaVida[] = []
  for (const t of livres) {
    const f = depois.get(t.id)
    if (f === undefined) continue
    depois.set(t.id, mandarVer(map, f, t, alvo, causa.tipo === 'ficha' ? causa.tokenId : undefined, agora))
    marcas.push({ tokenId: t.id, sinal: '?', ate: agora + MARCA_DURA_MS, causa })
  }
  return { fichas: depois, marcas, chamados: livres.map((t) => t.id) }
}

export interface EntradaDoToque {
  map: MapData
  fichas: FichasComVida
  figurantes: readonly Figurante[]
  alarme: AlarmeDaCena
  /** O objeto que toca. */
  objeto: string
  /** O guarda que tocou; `null` = o mestre. */
  por: string | null
  /** A ficha que o guarda viu por último e onde (a Caçada vai lá); ausente = ao alarme. */
  ultimoVisto?: { readonly ficha: string; readonly x: number; readonly y: number }
  agora: number
  ondaId: number
  avisos: AvisosDaCena
  custos?: CustosDoSom
  secretaSegura?: boolean
  sustoMs: number
  sorte: Sorte
  ajuste?: AjusteDoAlarme
}

export interface ToqueNaCena {
  tocou: boolean
  alarme: AlarmeDaCena
  fichas: Map<string, FichaComVida>
  figurantes: readonly Figurante[]
  figurantesQueFugiram: number[]
  avisos: AvisosDaCena
  chamados: string[]
}

export function toqueNaCena(e: EntradaDoToque): ToqueNaCena {
  const ajuste = e.ajuste ?? ALARME
  const nada: ToqueNaCena = { tocou: false, alarme: e.alarme, fichas: new Map(e.fichas), figurantes: e.figurantes, figurantesQueFugiram: [], avisos: e.avisos, chamados: [] }
  const a = alarmeDoMapa(e.map, e.objeto)
  if (a === null) return nada
  const alarme = tocar(e.alarme, e.objeto, e.por, e.agora, ajuste)
  if (alarme === e.alarme) return nada
  const naCena = ondaDoBarulhoNaCena({ map: e.map, origem: a.centro, alcance: a.alcance, piso: a.piso, ...(e.custos === undefined ? {} : { custos: e.custos }), ...(e.secretaSegura === undefined ? {} : { secretaSegura: e.secretaSegura }) })
  const grid = e.map.grid
  // A gente que ouviu foge e volta aos poucos (o susto do alarme, `DESENHO.md` §6).
  const genteOuviu = new Set(quemOuviu(naCena.onda, e.figurantes, grid).map((o) => o.id))
  const figurantes = genteOuviu.size === 0 ? e.figurantes : assustarGente({ map: e.map, figurantes: e.figurantes, origem: a.centro, ouviram: genteOuviu, agora: e.agora, duracaoMs: e.sustoMs, sorte: e.sorte, aosPoucos: true })
  const figurantesQueFugiram = figurantes.flatMap((f, i) => (f === e.figurantes[i] ? [] : [f.id]))
  // A Caçada chama quem ouviu o toque (a sala secreta segura o som: de fora, ninguém vem).
  const guardasQueOuviram = new Set(quemOuviu(naCena.onda, e.map.tokens.filter((t) => ehGuarda(t) && pisoDe(t) === a.piso), grid).map((o) => o.id))
  const alvo = e.ultimoVisto === undefined ? a.centro : { x: e.ultimoVisto.x, y: e.ultimoVisto.y }
  const causa: CausaDaMarca = e.ultimoVisto === undefined ? { tipo: 'mestre' } : { tipo: 'ficha', tokenId: e.ultimoVisto.ficha }
  const cacada = chamarACacada(e.map, e.fichas, alvo, e.agora, causa, guardasQueOuviram, ajuste)
  const onda = { id: e.ondaId, onda: naCena.onda, piso: a.piso, ate: e.agora + ONDA_DURA_MS, ...(naCena.presa === null ? {} : { presaEm: naCena.presa }) }
  return {
    tocou: true,
    alarme,
    fichas: cacada.fichas,
    figurantes,
    figurantesQueFugiram,
    avisos: { marcas: [...e.avisos.marcas.filter((m) => !cacada.chamados.includes(m.tokenId)), ...cacada.marcas], ondas: [...e.avisos.ondas, onda] },
    chamados: cacada.chamados,
  }
}
