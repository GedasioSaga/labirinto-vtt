/**
 * O que a malha de caminho pergunta à faixa do barranco. Mora fora de `faixaDoBarranco.ts` porque a malha entra no
 * núcleo da nuvem do Lobby, que não pode puxar o mapa inteiro nem pelo tipo (`lib/nuvem/pureza.test.ts`).
 */
import type { RegionPoint } from '../../types/map'

export interface FaixaDoBarranco {
  /** Quanto o caminho guarda da linha do barranco (px). */
  readonly rente: number
  /** A parede deste id é uma linha do barranco (já vem afastada pelo corpo). */
  ehLinha(paredeId: string): boolean
  /** O ponto está na terra ou na margem dela (até a linha que segura quem anda, com o triz do `RENTE_AO_BARRANCO`). */
  dentro(p: RegionPoint): boolean
  /** O ponto está em cima da terra. */
  naTerra(p: RegionPoint): boolean
  /** A reta cruza a terra. Quem já está em cima dela (`de`) pode sair pelo lado mais perto, e só por ele. */
  cruzaATerra(de: RegionPoint, ate: RegionPoint): boolean
}
