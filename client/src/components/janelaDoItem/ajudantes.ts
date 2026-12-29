import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import { ETIQUETA_DO_METAL, ETIQUETAS_MAX, temEtiqueta } from '../../lib/batalha/etiquetas'
import { ITEM_PRECO_MAX } from '../../lib/items'
import type { AlvoDoAcervo } from '../../lib/party'
import type { LuzDoItem, PecasDoEfeito } from '../../types/map'
import type { BalaDoItem, BonusDoEquipamento, TipoDoItem } from '../../lib/itens/modelo'
import { comOTipo, type OndeDaPeca } from '../../lib/itens/editorDoItem'
import { ehDeMetal } from '../../regras/metalNaMochila'

/* As contas pequenas da janela do item (ItemDoCatalogoDialog): sem React, sem store. */

export const FOCAVEIS = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

/** O preço digitado: vazio = sem preço; o resto, inteiro dentro do teto ou `undefined` (inválido). */
export function precoDoTexto(texto: string): number | null | undefined {
  const limpo = texto.trim()
  if (limpo === '') return null
  if (!/^\d+$/.test(limpo)) return undefined
  const valor = Number(limpo)
  return Number.isSafeInteger(valor) && valor <= ITEM_PRECO_MAX ? valor : undefined
}

/** O item com a luz; `undefined` tira o campo (ausente = não ilumina). */
export function comLuz(item: ItemDoCatalogo, luz: LuzDoItem | undefined): ItemDoCatalogo {
  const { luz: _antes, ...semLuz } = item
  return luz === undefined ? semLuz : { ...semLuz, luz }
}

/** O item com as peças de um bloco; `undefined` tira o bloco. */
export function comPecas(item: ItemDoCatalogo, onde: OndeDaPeca, pecas: PecasDoEfeito | undefined): ItemDoCatalogo {
  if (onde === 'uso') {
    // Tirar o último efeito do consumível tira também o efeito de antes, que o Usar de hoje ainda roda (senão ele seguiria curando).
    const { aoUsar: _antes, efeito: _efeitoAntes, ...sem } = item
    return pecas === undefined ? sem : { ...sem, aoUsar: pecas }
  }
  const { aoAcertar: _antes, ...sem } = item
  return pecas === undefined ? sem : { ...sem, aoAcertar: pecas }
}

/** Kit magnético (D5): os tipos que levam etiqueta (a arma, a munição e a roupa equipada; PLANO.md "Dados"). */
export const TIPOS_COM_ETIQUETA: ReadonlySet<TipoDoItem> = new Set(['corpo', 'fogo', 'hibrida', 'arremesso', 'municao', 'equipamento'])

/** O item com as etiquetas trocadas; nenhuma = sem o campo (como o leitor grava). */
export function comEtiquetas(item: ItemDoCatalogo, etiquetas: readonly string[]): ItemDoCatalogo {
  const { etiquetas: _antes, ...sem } = item
  return etiquetas.length === 0 ? sem : { ...sem, etiquetas: [...etiquetas] }
}

/**
 * "É de metal" ligado ou desligado. É a mesma marca da etiqueta "Metálico": nos tipos com etiqueta liga por ela, e a batalha também a
 * lê; nos outros, ou com as etiquetas cheias, pelo campo. Desligar tira as duas.
 */
export function comMetal(item: ItemDoCatalogo, metal: boolean): ItemDoCatalogo {
  const { metal: _antes, ...semCampo } = item
  const outras = (item.etiquetas ?? []).filter((etiqueta) => !temEtiqueta([etiqueta], ETIQUETA_DO_METAL))
  if (!metal) return comEtiquetas(semCampo, outras)
  const porEtiqueta = item.tipo !== undefined && TIPOS_COM_ETIQUETA.has(item.tipo) && outras.length < ETIQUETAS_MAX
  return porEtiqueta ? comEtiquetas(semCampo, [...outras, ETIQUETA_DO_METAL]) : { ...semCampo, metal: true }
}

/** O item com outro tipo. O que é de metal continua sendo, pela marca que o tipo novo usa. */
export function comOutroTipo(item: ItemDoCatalogo, tipo: TipoDoItem): ItemDoCatalogo {
  const trocado = comOTipo(item, tipo)
  return ehDeMetal(item) ? comMetal(trocado, true) : trocado
}

export function chaveDoAlvo(alvo: Pick<AlvoDoAcervo, 'tokenId' | 'sceneId'>): string {
  return `${alvo.sceneId ?? ''}|${alvo.tokenId}`
}

export const comoOpcoes = (lista: readonly string[]) => lista.map((valor) => ({ valor, rotulo: valor }))

export const MODOS_DA_BALA: readonly { modo: BalaDoItem['modo']; rotulo: string }[] = [
  { modo: 'soma', rotulo: 'Soma ao dano da arma' },
  { modo: 'troca', rotulo: 'Troca o dano da arma' },
  { modo: 'atributo', rotulo: 'Soma um atributo' },
]

export const CAMPOS_FIXOS_DO_BONUS: readonly Exclude<BonusDoEquipamento['campo'], 'atributo'>[] = ['ca', 'escudo', 'vantagem', 'desvantagem']
