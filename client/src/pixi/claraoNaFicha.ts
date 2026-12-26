import { Graphics } from 'pixi.js'
import { fichaNasTelas, tocar } from './impactoNasFichas'

/** O clarão sobre a ficha: papel quente, forte e curto; com movimento reduzido, mais fraco e mais lento. */
const COR_DO_CLARAO = 0xfffaeb
const CLARAO = { alfa: 0.8, ms: 260 } as const
const CLARAO_CALMO = { alfa: 0.45, ms: 420 } as const

/**
 * A ficha acende num disco claro do tamanho dela (`raio`, em px do mundo) e apaga. O disco vai junto no recuo. É para
 * quem não tem o clarão do DOM por cima: o tiro de canhão na página da jogadora. Fica fora de `impactoNasFichas.ts`
 * porque aquele entra no site do Lobby, que não pode levar o Pixi.
 */
export function clarearFicha(tokenId: string, raio: number, reduzido: boolean) {
  const { alfa, ms } = reduzido ? CLARAO_CALMO : CLARAO
  for (const { ficha, relogio } of fichaNasTelas(tokenId)) {
    const disco = new Graphics().circle(0, 0, raio).fill(COR_DO_CLARAO)
    disco.eventMode = 'none'
    disco.alpha = alfa
    ficha.addChild(disco)
    tocar(relogio, ms, (t) => {
      if (!disco.destroyed) disco.alpha = alfa * (1 - t) ** 2
    }, () => {
      if (!disco.destroyed) disco.destroy()
    })
  }
}
