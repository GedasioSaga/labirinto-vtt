/**
 * O JEITO DE ANDAR (22/12/2026, item 30; `types/mapa/movimento.ts`): o que cada jeito atravessa. Pura, igual no mestre e no
 * jogador. NEUTRO até a frente F1 encher: toda ficha anda no chão.
 */
import type { Agua, MapData, Token } from '../../types/map'
import type { JeitoDeAndar } from '../../types/mapa/movimento'
import { lerMovimentoDaFicha } from './leitura'

export type FichaQueAnda = Pick<Token, 'id' | 'x' | 'y' | 'piso' | 'movimento'>

export function jeitoDe(_ficha: Pick<Token, 'movimento'>): JeitoDeAndar {
  return 'andar'
}

export function atravessaAAgua(_ficha: Pick<Token, 'movimento'>, _agua: Pick<Agua, 'liquido'>): boolean {
  return false
}

/** O abismo e o vão da plataforma. */
export function atravessaOBuraco(_ficha: Pick<Token, 'movimento'>): boolean {
  return false
}

/** Não deixa rastro, não pisa em armadilha de chão. */
export function naoPisaNoChao(_ficha: Pick<Token, 'movimento'>): boolean {
  return false
}

/** O mestre deixou a dona pôr a ficha neste jeito? Voltar a andar vale para quem pode trocar algum. */
export function aDonaPodeTrocarPara(ficha: Pick<Token, 'movimento'>, jeito: JeitoDeAndar): boolean {
  const deixados = ficha.movimento?.doDono ?? []
  return jeito === 'andar' ? deixados.length > 0 : deixados.includes(jeito)
}

/** A ficha no jeito que a dona pediu. O que ela pode ligar (`doDono`) é do mestre e fica; nada mudou = o MESMO mapa. */
export function mapaComJeito(map: MapData, tokenId: string, pedido: { jeito: JeitoDeAndar; altura?: number }): MapData {
  const ficha = map.tokens.find((t) => t.id === tokenId)
  if (ficha === undefined) return map
  const novo = lerMovimentoDaFicha({ jeito: pedido.jeito, altura: pedido.altura, doDono: ficha.movimento?.doDono })
  if (novo?.jeito === ficha.movimento?.jeito && novo?.altura === ficha.movimento?.altura) return map
  const { movimento: _deAntes, ...semMovimento } = ficha
  const trocada: Token = novo === undefined ? semMovimento : { ...semMovimento, movimento: novo }
  return { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? trocada : t)) }
}
