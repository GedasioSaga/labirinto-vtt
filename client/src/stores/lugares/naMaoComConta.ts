/**
 * NA MÃO COM A CONTA FORA DA TELA: a base da Marinha e a megaestrutura só têm tamanho quando a planta volta do worker. A sombra é sempre a das
 * escolhas que foram medidas, e é essa que o clique põe, ainda que o mestre já tenha mudado outra no painel.
 */
import type { StoreApi } from 'zustand'
import { ENTRADAS_DO_LUGAR, type EntradaDoLugar } from '../../types/mapa/lugares'
import type { CantoDoMapa } from '../mapa/fatiaDosLugares'
import { useMapStore } from '../mapStore'
import { useSombraDoLugar, type LugarNaMao } from '../sombraDoLugarStore'

interface Ferramenta<E> {
  readonly escolhas: E
  readonly nome: string
  /** A que já está no mapa e é dona das escolhas agora. */
  readonly mudando: string | null
}
/** Onde ele clicou, e as escolhas da sombra que estava desenhada ali. */
export type PorComEstas<E> = (onde: CantoDoMapa, estas: E) => void

interface ComoSePega<E, M> {
  readonly dono: 'base' | 'mega'
  readonly ferramenta: Pick<StoreApi<Ferramenta<E>>, 'getState' | 'subscribe'>
  /** O que a planta diz e a entrada não muda. */
  readonly medir: (escolhas: E) => Promise<M>
  readonly sombraDe: (escolhas: E, medidas: M) => Pick<LugarNaMao, 'lados' | 'porta' | 'desniveis'>
  readonly nomeDe: (escolhas: E) => string
  readonly virarPara: (entrada: EntradaDoLugar) => void
}

const soGirou = (antes: object, agora: object): boolean => JSON.stringify({ ...antes, entrada: null }) === JSON.stringify({ ...agora, entrada: null })

/** O gesto de pegar: as escolhas da tela vão para a mão, e a sombra as segue enquanto elas mudam. */
export function criarPegada<E extends { readonly entrada: EntradaDoLugar }, M>({ dono, ferramenta, medir, sombraDe, nomeDe, virarPara }: ComoSePega<E, M>): (por: PorComEstas<E>) => Promise<void> {
  let desenhada: { readonly escolhas: E; readonly medidas: M; readonly por: PorComEstas<E> } | null = null
  const naMao = (): boolean => useSombraDoLugar.getState().naMao?.dono === dono

  function desenhar(escolhas: E, medidas: M, por: PorComEstas<E>): void {
    desenhada = { escolhas, medidas, por }
    const nome = ferramenta.getState().nome.trim()
    useSombraDoLugar.getState().pegar({
      dono, nome: nome === '' ? nomeDe(escolhas) : nome, ...sombraDe(escolhas, medidas), por: (onde) => por(onde, escolhas),
      girar: () => virarPara(ENTRADAS_DO_LUGAR[(ferramenta.getState().escolhas.entrada + 1) % ENTRADAS_DO_LUGAR.length]),
    })
  }

  async function pegar(por: PorComEstas<E>): Promise<void> {
    const { escolhas, mudando } = ferramenta.getState()
    const { map: { id: cena }, activeTool } = useMapStore.getState()
    const jaNaMao = naMao()
    const medidas = await medir(escolhas)
    const [pedido, agora] = [ferramenta.getState(), useMapStore.getState()]
    // No meio da conta ele desistiu, trocou de cena, mudou outra escolha ou foi mudar uma do mapa: a sombra de agora é outra.
    if (pedido.escolhas !== escolhas || pedido.mudando !== mudando || agora.map.id !== cena || agora.activeTool !== activeTool || (jaNaMao && !naMao())) return
    desenhar(escolhas, medidas, por)
  }

  ferramenta.subscribe((agora, antes) => {
    if (agora.escolhas === antes.escolhas || desenhada === null || !naMao()) return
    // "Mudar" numa que já está no mapa: as escolhas passam a ser dela, e a nova sai da mão.
    if (agora.mudando !== null && agora.mudando !== antes.mudando) return useSombraDoLugar.getState().largar()
    const { escolhas, medidas, por } = desenhada
    // Girar não muda a planta: a sombra vira na hora, e dois toques no R são dois giros.
    if (soGirou(escolhas, agora.escolhas)) desenhar(agora.escolhas, medidas, por)
    else void pegar(por)
  })
  return pegar
}
