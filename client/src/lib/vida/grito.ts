import type { MapData, Token } from '../../types/map'
import { estaCongelada } from '../../regras/congelado'
import { ALARME, type AjusteDoAlarme } from '../../regras/vida/alarme'
import { type CustosDoSom, ondaDoBarulhoNaCena, quemOuviu } from '../../regras/vida/onda'
import { pisoDe } from '../pisos'
import type { FichaComVida, FichasComVida } from './fichas'
import { ehGuarda, pontoPertoDoAlvo } from './guarda'
import { type AvisosDaCena, MARCA_DURA_MS, type MarcaDaVida, ONDA_DURA_MS } from './tiro'
import type { Ponto } from './tipos'

/**
 * O GRITO DO FLAGRA (R4.3, `DESENHO.md` §4 e §5; o `atenderGrito` do protótipo): quem flagra grita "Ei! Parado aí!", e
 * o grito é uma onda de 10 casas (`regras/vida/onda.ts`, a mesma do barulho, presa na sala secreta). Dos guardas que
 * ouvem CLARO e estão livres, os mais perto (no máximo 2) vão ver onde ela estava, sem saber quem é. Quem ouve de longe
 * não vem. A onda fica no ar para a tela de quem ouve; a marca "?" dos vizinhos leva a ficha dela como causa (só vai a
 * quem vê a ficha, `lib/nevoa/vidaParaJogador.ts`).
 */
export interface EntradaDoGrito {
  map: MapData
  fichas: FichasComVida
  /** O guarda que gritou e a ficha que ele flagrou. */
  quem: string
  alvo: string
  agora: number
  ondaId: number
  avisos: AvisosDaCena
  custos?: CustosDoSom
  secretaSegura?: boolean
  /** Fichas que não reagem agora (um jogador segura, o mestre arrasta). */
  paradas?: ReadonlySet<string>
  ajuste?: AjusteDoAlarme
}

export interface GritoNaCena {
  fichas: Map<string, FichaComVida>
  avisos: AvisosDaCena
  /** Os vizinhos que atenderam, do mais perto ao mais longe. */
  chamados: string[]
}

/** Livre para atender: na rotina, voltando ou só estranhando; nem parado pelo mestre, nem indo ver outra coisa. */
function livre(f: FichaComVida | undefined): f is FichaComVida {
  if (f === undefined || f.parado !== undefined || f.vaiVer !== undefined) return false
  return f.guarda === undefined || f.guarda.fase === 'volta' || f.guarda.fase === 'estranhou'
}

/** Manda o guarda ver `foco` (o ponto colado nele, que a ficha em si barra), com a ficha `alvo` na lembrança. */
export function mandarVer(map: MapData, f: FichaComVida, token: Token, foco: Ponto, alvo: string | undefined, agora: number): FichaComVida {
  const { vaiVer: _antes, ...resto } = f
  return { ...resto, vaiVer: pontoPertoDoAlvo(map, foco, token, pisoDe(token), 0), esperaAte: 0, noLugar: false, guarda: { fase: 'vaiVer', desde: agora, foco, ...(alvo === undefined ? {} : { alvo }) } }
}

export function gritoNaCena(e: EntradaDoGrito): GritoNaCena {
  const ajuste = e.ajuste ?? ALARME
  const fichas = new Map(e.fichas)
  const quem = e.map.tokens.find((t) => t.id === e.quem)
  const ela = e.map.tokens.find((t) => t.id === e.alvo)
  if (quem === undefined || ela === undefined) return { fichas, avisos: e.avisos, chamados: [] }
  const piso = pisoDe(quem)
  const naCena = ondaDoBarulhoNaCena({ map: e.map, origem: { x: quem.x, y: quem.y }, alcance: ajuste.gritoCasas, piso, ...(e.custos === undefined ? {} : { custos: e.custos }), ...(e.secretaSegura === undefined ? {} : { secretaSegura: e.secretaSegura }) })
  const ouvintes = e.map.tokens.filter((t) => t.id !== quem.id && ehGuarda(t) && pisoDe(t) === piso && !estaCongelada(t) && e.paradas?.has(t.id) !== true && livre(fichas.get(t.id)))
  const chamados = quemOuviu(naCena.onda, ouvintes, e.map.grid)
    .filter((o) => o.claro)
    .slice(0, ajuste.vizinhos)
    .map((o) => o.id)
  const marcas: MarcaDaVida[] = []
  for (const id of chamados) {
    const token = e.map.tokens.find((t) => t.id === id)
    const f = fichas.get(id)
    if (token === undefined || f === undefined) continue
    fichas.set(id, mandarVer(e.map, f, token, { x: ela.x, y: ela.y }, e.alvo, e.agora))
    marcas.push({ tokenId: id, sinal: '?', ate: e.agora + MARCA_DURA_MS, causa: { tipo: 'ficha', tokenId: e.alvo } })
  }
  const onda = { id: e.ondaId, onda: naCena.onda, piso, ate: e.agora + ONDA_DURA_MS, ...(naCena.presa === null ? {} : { presaEm: naCena.presa }) }
  return {
    fichas,
    avisos: { marcas: [...e.avisos.marcas.filter((m) => !chamados.includes(m.tokenId)), ...marcas], ondas: [...e.avisos.ondas, onda] },
    chamados,
  }
}
