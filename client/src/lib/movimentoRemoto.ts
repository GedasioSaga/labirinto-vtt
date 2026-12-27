/**
 * FICHA MOVIDA PELO JOGADOR, NA TELA DO MESTRE — quais fichas o movimento que
 * acabou de chegar pela rede andou.
 *
 * O mapa não diz quem mexeu: para a store, a ficha que o jogador andou e a que
 * o mestre arrastou, desfez ou empurrou pelas setas mudam do mesmo jeito. Só a
 * do jogador desliza no editor (`pixi/tokensRenderer.ts`, com a conta do
 * deslize do jogador em `player/tokenGlide.ts`); a do mestre continua pulando
 * para o lugar, porque foi a mão dele que acabou de pô-la lá.
 *
 * A marca vive só enquanto a mudança é aplicada. O redraw das fichas roda
 * DENTRO do `set` da store (a assinatura do zustand é síncrona), então ele a
 * vê e a consome; depois disso ela não sobra para animar a próxima edição do
 * mestre — nem quando o movimento não mudou nada na tela (a ficha já estava
 * lá, ou o passo foi numa cena de fundo) e nenhum redraw chegou a consumi-la.
 */

import { passengerIdsOf } from './vehicle'
import type { Pose } from '../regras/veiculo/estrada'
import type { MapData } from '../types/map'

let marcadas = new Set<string>()
const NENHUMA: ReadonlySet<string> = new Set()
/** VEÍCULO COM CORPO (27/12/2026): por onde o passo sendo aplicado agora levou cada um. */
const caminhos = new Map<string, readonly Pose[]>()
const SEM_CAMINHO: readonly Pose[] = []

/** Aplica um movimento do jogador com `tokenId` marcado. Use em volta da mudança na store. `caminho`: as poses do veículo no arrasto dela. */
export function comMovimentoRemoto(tokenId: string, aplicar: () => void, caminho?: readonly Pose[]): void {
  marcadas.add(tokenId)
  if (caminho !== undefined) caminhos.set(tokenId, caminho)
  try {
    aplicar()
  } finally {
    marcadas.delete(tokenId)
    caminhos.delete(tokenId)
  }
}

/** Por onde o veículo `tokenId` andou no passo sendo aplicado agora; vazio = em linha reta. */
export function caminhoDoPassoAgora(tokenId: string): readonly Pose[] {
  return caminhos.get(tokenId) ?? SEM_CAMINHO
}

/**
 * As fichas marcadas agora, e as marcas saem: cada movimento vale para UM
 * redraw. Chamado pelo redraw das fichas do editor a cada vez que ele roda,
 * mesmo quando a ficha marcada não está na cena desenhada.
 */
export function consumirMovimentosRemotos(): ReadonlySet<string> {
  if (marcadas.size === 0) return NENHUMA
  const consumidas = marcadas
  marcadas = new Set()
  return consumidas
}

/**
 * Quem desliza com o passo marcado: a marca é do VEÍCULO, e quem vai a bordo anda com ele, na mesma curva e no mesmo tempo. Sem
 * isto as fichas pulavam para o destino e o carro vazio deslizava atrás. Nada marcado = o MESMO conjunto.
 */
export function comQuemVaiABordo(map: MapData, andaram: ReadonlySet<string>): ReadonlySet<string> {
  const aBordo = [...andaram].flatMap((id) => passengerIdsOf(map, id))
  return aBordo.length === 0 ? andaram : new Set([...andaram, ...aBordo])
}

/**
 * ESTÁTUAS NO MAPA (01/12): a estátua que o jogador empurrou (ou puxou), com a
 * ficha que empurra. Só a dele desliza no editor (`pixi/drawProps.ts`,
 * `deslocar`); a que o mestre mexeu (arrasto, Ctrl+Z, "Pôr no começo") pula,
 * como a ficha. Vive só enquanto a mudança é aplicada: o redraw dos objetos
 * e o das fichas rodam dentro do `set` da store e a leem ali.
 */
const empurradas = new Map<string, string>()

/** Aplica um empurrão do jogador com a estátua `propId` e a ficha `tokenId` marcadas. */
export function comEmpurraoRemoto(propId: string, tokenId: string, aplicar: () => void): void {
  empurradas.set(propId, tokenId)
  try {
    comMovimentoRemoto(tokenId, aplicar)
  } finally {
    empurradas.delete(propId)
  }
}

/** As estátuas empurradas pelo jogador na mudança sendo aplicada agora (estátua -> ficha que empurra). */
export function estatuasEmpurradasAgora(): ReadonlyMap<string, string> {
  return empurradas
}
