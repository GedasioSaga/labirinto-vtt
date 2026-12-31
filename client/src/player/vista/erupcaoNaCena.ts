/**
 * O VULCÃO VIVO NA TELA DA JOGADORA (30/12/2026): o mesmo palco do mestre (`pixi/erupcao/erupcaoNoPalco.ts`) com o que o recorte dela trouxe,
 * cortado pela visão de agora. Só o clarão não tem máscara: ele cobre a tela toda por igual.
 */
import { Container, Graphics, type Ticker } from 'pixi.js'
import type { AbrigoDoAmbiente } from '../../lib/abrigoDoAmbiente'
import { criarErupcaoNoPalco } from '../../pixi/erupcao/erupcaoNoPalco'
import { SEM_ERUPCAO } from '../../regras/erupcao'
import type { MapData } from '../../types/map'
import { prefersReducedMotion } from './constantes'

export type FaixaDaErupcao = 'erupcaoNoChaoMask' | 'erupcaoNoChao' | 'erupcaoNoArMask' | 'erupcaoNoAr' | 'claraoDaErupcao'

export interface ErupcaoNaCena {
  /** `null` = nada se mexe nesta tela. `abrigo` só é contado com pedra para cair. */
  readonly atualizar: (recorte: Pick<MapData, 'erupcaoNaTela'> | null, abrigo: () => AbrigoDoAmbiente) => void
}

export function montarErupcaoNaCena(el: HTMLElement, visao: Graphics, { tela, relogio }: { readonly tela: HTMLElement; readonly relogio: Pick<Ticker, 'add' | 'remove'> }): { readonly erupcao: ErupcaoNaCena; readonly faixas: Readonly<Record<FaixaDaErupcao, Container>> } {
  const { chao, ar, clarao, definir, setAbrigo, destruir } = criarErupcaoNoPalco({ el, tela, relogio, semMovimento: prefersReducedMotion })
  const [erupcaoNoChaoMask, erupcaoNoArMask] = [new Graphics(visao.context), new Graphics(visao.context)]
  chao.mask = erupcaoNoChaoMask
  ar.mask = erupcaoNoArMask
  chao.on('destroyed', destruir)
  return {
    erupcao: {
      atualizar(recorte, abrigo) {
        const erupcoes = recorte?.erupcaoNaTela ?? SEM_ERUPCAO
        if (erupcoes.some((e) => e.pedras !== undefined)) setAbrigo(abrigo())
        definir(erupcoes)
      },
    },
    faixas: { erupcaoNoChaoMask, erupcaoNoChao: chao, erupcaoNoArMask, erupcaoNoAr: ar, claraoDaErupcao: clarao },
  }
}
