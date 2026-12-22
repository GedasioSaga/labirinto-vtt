/**
 * A IMAGEM DE FUNDO DO MESTRE na tela do jogador (22/12/2026, item 27b): por cima da cor do mapa e embaixo de todo o
 * resto, só os pedaços que chegaram. VAZIO até a frente E2 encher: fica a cor, como sempre.
 */
import { Container, type Graphics } from 'pixi.js'
import type { FundoRecebido } from '../conexao/despachoDoFundo'

/** A faixa `mapBackground` (`lib/camadas/ordem.ts`): a cor do mapa e, por cima dela, a imagem. */
export function criarFaixaDoFundo(cor: Graphics): Container {
  const faixa = new Container()
  faixa.label = 'mapBackground'
  faixa.eventMode = 'none'
  faixa.addChild(cor)
  return faixa
}

export interface FundoNaCena {
  mostrar: (fundo: FundoRecebido | undefined, grid: number) => void
  destruir: () => void
}

export function criarFundoNaCena(_palco: { readonly pai: Container; readonly el: HTMLElement }): FundoNaCena {
  return { mostrar: () => undefined, destruir: () => undefined }
}
