import type { TipoDeVerbete } from '../../lib/preparo/tipos'
import type { AbaDaSessao, Lugar } from '../estado/preludio'

/**
 * ONDE O PAINEL AO LADO DO MAPA ABRE: exatamente onde estava. Só muda quando o
 * mestre trocou a sessão do mapa (ou passou a jogar outra) desde a última vez;
 * na primeira vez de todas, na sessão do mapa. Regras puras.
 */

/** O que o painel guarda neste computador para voltar amanhã. */
export interface MemoriaDoPainel {
  readonly lugar: Lugar | null
  /** A sessão que Roteiro, Quadro e Fluxo mostram quando a página aberta é outra (a Teia, um verbete). */
  readonly sessaoId: string | null
  /** A sessão guardada com o mapa (ou a em jogo) quando o painel foi visto. */
  readonly marcada: string | null
}

export const SEM_MEMORIA: MemoriaDoPainel = { lugar: null, sessaoId: null, marcada: null }

interface OndeAbrirArgs {
  /** O lugar em que a loja já está. O Início é onde ela começa: só conta se foi lá que o painel ficou. */
  readonly agora: Lugar
  readonly memoria: MemoriaDoPainel
  /** A guardada com o mapa, senão a em jogo; `null` = nenhuma das duas. */
  readonly marcada: string | null
  /** A sessão do mapa pela regra do Roteiro (guardada, em jogo, mais recente); `null` = não há sessão. */
  readonly padrao: string | null
  readonly existe: (lugar: Lugar) => boolean
}

/** `null` = fica onde está. */
export function ondeAbrir({ agora, memoria, marcada, padrao, existe }: OndeAbrirArgs): Lugar | null {
  if (marcada !== null && marcada !== memoria.marcada) {
    const aqui = agora.secao === 'sessoes' && agora.sessaoId === marcada
    return aqui ? null : { secao: 'sessoes', sessaoId: marcada }
  }
  if (agora.secao !== 'inicio' || memoria.lugar?.secao === 'inicio') return existe(agora) ? null : daSessao(padrao)
  if (memoria.lugar !== null && existe(memoria.lugar)) return memoria.lugar
  return daSessao(padrao)
}

function daSessao(sessaoId: string | null): Lugar {
  return { secao: 'sessoes', sessaoId }
}

const ABAS: readonly AbaDaSessao[] = ['roteiro', 'quadro', 'fluxo']

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor !== '' ? valor : null
}

/** O lugar que veio do localStorage, conferido; torto = `null`. O ponto do quadro (`alvo`) não volta: é de um clique só. */
export function lerLugar(bruto: unknown, tipos: readonly string[]): Lugar | null {
  if (typeof bruto !== 'object' || bruto === null) return null
  const um = bruto as Record<string, unknown>
  switch (um.secao) {
    case 'campanhas':
    case 'tempo':
    case 'teia':
      return { secao: um.secao }
    case 'enciclopedia': {
      const tipo = texto(um.tipo)
      if (tipo === null || (tipo !== 'todos' && !tipos.includes(tipo))) return null
      return { secao: 'enciclopedia', tipo: tipo as TipoDeVerbete | 'todos', verbeteId: texto(um.verbeteId) }
    }
    case 'escrita':
      return { secao: 'escrita', paginaId: texto(um.paginaId) }
    case 'sessoes': {
      const aba = ABAS.find((uma) => uma === um.aba)
      return { secao: 'sessoes', sessaoId: texto(um.sessaoId), ...(aba === undefined ? {} : { aba }) }
    }
    case 'quadros':
      return { secao: 'quadros', quadroId: texto(um.quadroId) }
    default:
      return null
  }
}

export function lerMemoria(bruto: unknown, tipos: readonly string[]): MemoriaDoPainel {
  if (typeof bruto !== 'object' || bruto === null) return SEM_MEMORIA
  const uma = bruto as Record<string, unknown>
  return { lugar: lerLugar(uma.lugar, tipos), sessaoId: texto(uma.sessaoId), marcada: texto(uma.marcada) }
}
