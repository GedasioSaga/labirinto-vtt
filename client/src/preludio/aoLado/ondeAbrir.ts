import { ehRegistro } from '../../lib/preparo/molde'
import { lerLugar } from '../estado/lugar'
import type { Lugar } from '../estado/preludio'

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

/** A sessão do mapa (ou a em jogo) mudou desde a última vez que o painel foi visto? */
export function trocouASessao(marcada: string | null, memoria: MemoriaDoPainel): boolean {
  return marcada !== null && marcada !== memoria.marcada
}

/** `null` = fica onde está. */
export function ondeAbrir({ agora, memoria, marcada, padrao, existe }: OndeAbrirArgs): Lugar | null {
  if (trocouASessao(marcada, memoria)) {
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

function texto(valor: unknown): string | null {
  return typeof valor === 'string' && valor !== '' ? valor : null
}

/** O Início não volta (é onde a loja começa) nem o ponto do quadro (`alvo`), que é de um clique só. */
function lugarGuardado(bruto: unknown): Lugar | null {
  const lugar = ehRegistro(bruto) ? lerLugar({ ...bruto, alvo: undefined }) : null
  return lugar?.secao === 'inicio' ? null : lugar
}

export function lerMemoria(bruto: unknown): MemoriaDoPainel {
  if (!ehRegistro(bruto)) return SEM_MEMORIA
  return { lugar: lugarGuardado(bruto.lugar), sessaoId: texto(bruto.sessaoId), marcada: texto(bruto.marcada) }
}
