import { flushSync } from 'react-dom'
import { create } from 'zustand'
import { PRELUDIO_AO_LADO } from '../../lib/preparo/preludioAoLado'
import type { OndeEsta } from '../estado/lugar'
import type { FocoNoPreludio } from '../janela/portaDaJanela'

/**
 * O PRELÚDIO AO LADO DO MAPA (P7, 26/12/2026): se o painel está aberto. No
 * pacote principal, e pequeno de propósito: nada do Prelúdio baixa antes da
 * primeira abertura. Fechado depois de aberto, o painel fica montado e
 * escondido, para voltar com a câmera, a rolagem e o desfazer onde estavam.
 */
interface PainelAoLado {
  readonly aberto: boolean
  /** Já abriu uma vez neste editor: continua montado, mesmo escondido. */
  readonly montado: boolean
  /** Abriu ou fechou pelo teclado: aparece parado (ação de teclado não anima). */
  readonly peloTeclado: boolean
  /**
   * Um link do mapa pediu este lugar, ou a janela própria fechou nele; `vez` distingue dois pedidos iguais.
   * `cedeASessao` = se a sessão do mapa mudou até o painel abrir, ele abre nela.
   */
  readonly pedido: { readonly foco: FocoNoPreludio; readonly vez: number; readonly cedeASessao: boolean } | null
}

export const usePainelAoLado = create<PainelAoLado>()(() => ({ aberto: false, montado: false, peloTeclado: false, pedido: null }))

const CHAVE_DO_MODO = 'lb-preparo:onde-abre'
let vez = 0

/** Os links do mapa abrem onde o mestre usou o Prelúdio por último: ao lado, ou na janela (o de sempre). */
export function prefereAoLado(): boolean {
  if (!PRELUDIO_AO_LADO) return false
  if (usePainelAoLado.getState().aberto) return true
  try {
    return window.localStorage.getItem(CHAVE_DO_MODO) === 'lado'
  } catch {
    return false
  }
}

function guardarModo(modo: 'lado' | 'janela'): void {
  try {
    window.localStorage.setItem(CHAVE_DO_MODO, modo)
  } catch {
    // Sem armazenamento, os links voltam a abrir a janela.
  }
}

export function abrirAoLado({ foco = null, peloTeclado = false }: { foco?: FocoNoPreludio | null; peloTeclado?: boolean } = {}): void {
  if (!PRELUDIO_AO_LADO) return
  if (foco !== null) vez += 1
  guardarModo('lado')
  usePainelAoLado.setState((antes) => ({ aberto: true, montado: true, peloTeclado, pedido: foco === null ? antes.pedido : { foco, vez, cedeASessao: false } }))
}

/** O Prelúdio saiu da janela própria, que estava aqui: o painel à vista já abre neste lugar; o fechado, da próxima vez. */
export function receberDaJanela(onde: OndeEsta): void {
  if (!PRELUDIO_AO_LADO) return
  vez += 1
  usePainelAoLado.setState(({ aberto }) => ({ pedido: { foco: onde, vez, cedeASessao: !aberto } }))
}

export function fecharAoLado(peloTeclado = false): void {
  usePainelAoLado.setState({ aberto: false, peloTeclado })
}

let gravarTudo: (() => Promise<boolean>) | null = null

/** O conteúdo do painel diz como gravar o que falta; `null` = desmontou. */
export function definirGravacaoDoPainel(gravar: (() => Promise<boolean>) | null): void {
  gravarTudo = gravar
}

/**
 * A janela própria vai abrir: o painel grava, sai da tela e desmonta (dois
 * Prelúdios editariam o mesmo quadro, e o quadro não junta edições).
 * `false` = algo não gravou, e o painel ficou como estava.
 */
export async function darLugarAJanela(): Promise<boolean> {
  if (!PRELUDIO_AO_LADO) return true
  if (gravarTudo !== null && !(await gravarTudo())) return false
  guardarModo('janela')
  // Desmonta já: o que um editor ainda segurava entra na loja agora, e a janela só abre depois de isso ir ao disco (`mesaDoPreludio.abrir`).
  flushSync(() => usePainelAoLado.setState({ aberto: false, montado: false, peloTeclado: false, pedido: null }))
  return true
}

let elemento: HTMLElement | null = null

export function definirElementoDoPainel(novo: HTMLElement | null): void {
  elemento = novo
}

/** O painel na tela, para o "Ir lá" centrar o ponto no mapa que sobra; `null` = fechado. */
export function elementoDoPainel(): HTMLElement | null {
  return usePainelAoLado.getState().aberto ? elemento : null
}
