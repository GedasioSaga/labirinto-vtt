import type { CarriedItem, DadosDoItem, MapData, Pin, PinItem, Prop, Token } from '../types/map'
import { tokenRadiusOf } from './doorReach'
import { cleanItemName, dadosDoItemLidos, ITEM_QUANTIDADE_MAX } from './leituraDoItem'
import { penteDaVagaLido } from './itens/leitura'
import { LOJA_ESTOQUE_MAX, LOJA_ITENS_MAX, reporItem, venderItem } from './loja'
import { ALCANCE_DE_TOQUE_CASAS } from '../regras/alcance'
import { mapaComColhido, type ColhidoNoObjeto } from '../regras/colheita/registro'
import { mapaComMexida, type MexidaNaLoja } from '../regras/loja/mexida'
import { mapaComCassino, type MudancaDoCassino } from '../regras/cassino/fichas'
import { mapaComBoatoOuvido } from '../regras/populacao/loja/boato'

// A leitura do item mora em `lib/leituraDoItem.ts` (a loja lê por lá sem ciclo); daqui ela segue exportada como antes.
export {
  cleanItemName,
  dadosDoItemLidos,
  ITEM_CATEGORIA_MAX,
  ITEM_DESCRICAO_MAX,
  ITEM_NAME_MAX_LENGTH,
  ITEM_PRECO_MAX,
  ITEM_QUANTIDADE_MAX,
  MUNICOES_POR_ARMA_MAX,
  type MunicaoDaVaga,
} from './leituraDoItem'

/**
 * ITEM PEGÁVEL — regras puras, compartilhadas pelo host (validar o "Pegar" e
 * o "Dar a…" do jogador), pelo integrador (aplicar na cena certa), pelo disco
 * e pelas telas. Sem DOM, sem store.
 */

/** Folga além da borda da ficha, em células: "o item está ao alcance da mão" (a régua única, `regras/alcance.ts`). */
export const ITEM_REACH_CELLS = ALCANCE_DE_TOQUE_CASAS

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * O item do pino, quando ele é pegável: nome não vazio e pino "!"/"?" (a
 * passagem, a alavanca e o minigame não vão para a mochila). `null` = pino que só se lê.
 * Sai numa cópia limpa, com os dados do acervo que estiverem bons
 * (`readPinItem`): o host decide e grava a partir dela, nunca do objeto cru.
 */
export function itemOfPin(pin: Pick<Pin, 'kind' | 'item'>): PinItem | null {
  if (pin.kind === 'viagem' || pin.kind === 'alavanca' || pin.kind === 'minigame' || pin.item === undefined) return null
  return readPinItem(pin.item) ?? null
}

/**
 * `Pin.item` (e `Prop.item`) como vem do disco. Forma errada (arquivo editado
 * à mão, versão futura) volta AUSENTE — o pino só deixa de ser pegável;
 * `livre` só vale `true`: na dúvida, o pino pede ao mestre. Os dados do acervo
 * passam pela mesma porta da mochila (`dadosDoItemLidos`): o pino "!" de
 * antes, só com o nome, volta igual.
 */
export function readPinItem(value: unknown): PinItem | undefined {
  if (!isRecord(value) || typeof value.nome !== 'string') return undefined
  const nome = cleanItemName(value.nome)
  if (nome === '') return undefined
  const item: PinItem = { nome, ...dadosDoItemLidos(value) }
  if (value.livre === true) item.livre = true
  return item
}

/** Um item da mochila lido de fora (disco, recorte): id e nome de texto, nome não vazio, e os dados do acervo que vierem bons (as munições inclusive). */
function readCarriedItem(value: unknown): CarriedItem | null {
  if (!isRecord(value) || typeof value.id !== 'string' || value.id === '' || typeof value.nome !== 'string') return null
  const nome = cleanItemName(value.nome)
  if (nome === '') return null
  const item: CarriedItem = { id: value.id, nome, ...dadosDoItemLidos(value) }
  // ITEM QUE ILUMINA: aceso só vale no item que tem luz.
  if (value.acesa === true && item.luz !== undefined) item.acesa = true
  // SISTEMA DE ITENS REFEITO (PLANO §1.3): o "em uso" e o pente da vaga, só se vierem bons.
  if (value.equipado === true) item.equipado = true
  // Rodada 3: a marca "Arma padrão" só vale na vaga equipada.
  if (value.armaPadrao === true && item.equipado === true) item.armaPadrao = true
  const pente = penteDaVagaLido(value.pente)
  if (pente !== undefined) item.pente = pente
  return item
}

/** Quantos a vaga tem: ausente é 1. */
export function quantidadeDe(item: Pick<CarriedItem, 'quantidade'>): number {
  return item.quantidade ?? 1
}

/** `Token.mochila` como vem do disco: só os itens bons; lista vazia ou lixo volta ausente (mochila vazia). */
export function readCarriedItems(value: unknown): CarriedItem[] | undefined {
  if (!Array.isArray(value)) return undefined
  const items = value.flatMap((item) => {
    const read = readCarriedItem(item)
    return read === null ? [] : [read]
  })
  return items.length === 0 ? undefined : items
}

/** A mochila da ficha; ausente é vazia. */
export function carriedItemsOf(token: Token): CarriedItem[] {
  return token.mochila ?? []
}

/** Duas fichas encostadas: entre as bordas cabe no máximo `ITEM_REACH_CELLS` célula. */
export function tokensTouch(a: Pick<Token, 'x' | 'y' | 'size'>, b: Pick<Token, 'x' | 'y' | 'size'>, grid: number): boolean {
  const reach = tokenRadiusOf(a, grid) + tokenRadiusOf(b, grid) + grid * ITEM_REACH_CELLS
  return Math.hypot(a.x - b.x, a.y - b.y) <= reach
}

/** A mochila nova de uma ficha. */
export interface BackpackUpdate {
  tokenId: string
  mochila: CarriedItem[]
}

/**
 * O que muda no mapa quando um item troca de lugar: o pino pego sai
 * (`removePinId`), o item devolvido ao chão vira pino (`addPin`) e cada ficha
 * envolvida recebe a mochila nova INTEIRA — quem decidiu já calculou, e o
 * integrador só grava. ITEM NO CHÃO (entrega 5): o mesmo para a imagem do
 * item deitada no mapa, que é um objeto (`removePropId`, `addProp`).
 */
export interface ItemChange {
  removePinId?: string
  addPin?: Pin
  removePropId?: string
  addProp?: Prop
  mochilas: BackpackUpdate[]
  /**
   * LOJA COM PREÇOS — "Vender": a mercadoria `itemId` da banca `pinId` perde
   * um do estoque (`venderItem`, `lib/loja.ts`), na MESMA mudança que põe a
   * mercadoria na mochila de quem comprou — um Ctrl+Z do mestre não desfaz um
   * lado sem o outro. A banca continua no mapa.
   */
  venda?: { pinId: string; itemId: string }
  /**
   * MOEDAS E TROCA: a bolsa nova INTEIRA de cada ficha envolvida, na MESMA
   * mudança das mochilas — pagar e trocar nunca gravam um lado sem o outro.
   * Zero tira o campo (ausente === bolsa vazia). Ausente = nenhuma bolsa muda.
   */
  bolsas?: BolsaUpdate[]
  /** O QUE SE COLHE AQUI: o que saiu do objeto, na MESMA mudança que o põe na mochila (`regras/colheita/registro.ts`). */
  colhido?: ColhidoNoObjeto
  /** O CASSINO: a conta e o prêmio que cresce, novos, na MESMA mudança da bolsa e da mochila (`regras/cassino/fichas.ts`). */
  cassino?: MudancaDoCassino
  /** O LOJISTA COMPRA (População, fatia 2): a mercadoria que ganha um no estoque, na MESMA mudança da mochila e da bolsa de quem vendeu. */
  reposta?: { pinId: string; itemId: string }
  /** A LOJA (30/12/2026): o estoque que saiu, voltou ou nasceu na mesma conta da mochila e da bolsa (`regras/loja/mexida.ts`). */
  loja?: MexidaNaLoja
  /** O BOATO DO LOJISTA: a loja da cena anota quem ouviu (`regras/populacao/loja/boato.ts`). */
  boatoOuvido?: { lojaId: string; quem: string }
}

/** A bolsa nova de uma ficha (MOEDAS E TROCA). */
export interface BolsaUpdate {
  tokenId: string
  moedas: number
}

/** "Tirar" do mestre: o item sai da mochila da ficha e some (a chave usada). `null` = a ficha não o tem. */
export function removeItemChange(token: Token, itemId: string): ItemChange | null {
  const mochila = carriedItemsOf(token)
  if (!mochila.some((item) => item.id === itemId)) return null
  return { mochilas: [{ tokenId: token.id, mochila: mochila.filter((item) => item.id !== itemId) }] }
}

/** "Dar" do mestre: um item NOVO, com o nome aparado, no fim da mochila da ficha. `null` = nome vazio. */
export function giveNewItemChange(token: Token, nome: string, itemId: string): ItemChange | null {
  const clean = cleanItemName(nome)
  if (clean === '') return null
  return { mochilas: [{ tokenId: token.id, mochila: [...carriedItemsOf(token), { id: itemId, nome: clean }] }] }
}

/** O item do acervo como ele é dado: o nome e os dados que vão para a mochila (a arma de fogo, com as munições que aceita). */
export type ItemParaDar = DadosDoItem & Pick<CarriedItem, 'nome' | 'municoes'>

/** A mochila depois de receber um item do acervo (`mochilaComItemDoAcervo`). */
export interface MochilaQueRecebeu {
  mochila: CarriedItem[]
  /** A vaga que recebeu: a da pilha que somou, ou a nova (`freshId`). */
  vagaId: string
  /** Quantos entraram de fato: a pilha para em `ITEM_QUANTIDADE_MAX`, então pode ser 0. */
  entraram: number
}

/**
 * A regra do "Dar a…" do ACERVO DE ITENS, sobre uma mochila qualquer — a do
 * boneco (`darDoAcervoChange`) ou a da ficha (`lib/mochila/darNaFicha.ts`):
 * uma regra só para os dois. Empilhável com o mesmo `itemId` já na mochila:
 * soma na vaga que existe (até `ITEM_QUANTIDADE_MAX`), com os dados de agora
 * do acervo. O resto abre vaga nova no fim, com `freshId`; o não empilhável
 * vai sempre um por vez. `null` = nome vazio.
 */
export function mochilaComItemDoAcervo(mochila: readonly CarriedItem[], item: ItemParaDar, quantidade: number, freshId: string): MochilaQueRecebeu | null {
  const nome = cleanItemName(item.nome)
  if (nome === '') return null
  const { nome: _nome, quantidade: _quantidade, ...dados } = item
  // As munições da arma vão junto (`dadosDoItemLidos`): a pilha que soma fica com a lista de agora do Acervo, como os outros dados.
  const lidos = dadosDoItemLidos(dados)
  const pedida = Number.isSafeInteger(quantidade) ? Math.min(Math.max(quantidade, 1), ITEM_QUANTIDADE_MAX) : 1
  // O "Item desconhecido" que empilha só soma em outro igual a ele: a pilha conhecida crescendo contaria o que ele é.
  const guardado = lidos.doVerbete?.guardado
  const { empilhavel, itemId } = guardado ?? lidos
  const mesmaPilha = (vaga: CarriedItem) => (guardado === undefined ? vaga.itemId === itemId : vaga.doVerbete?.verbeteId === lidos.doVerbete?.verbeteId && vaga.doVerbete?.guardado?.itemId === itemId)
  const existente = empilhavel === true && itemId !== undefined ? mochila.find(mesmaPilha) : undefined
  if (existente !== undefined) {
    const antes = quantidadeDe(existente)
    const soma = Math.min(antes + pedida, ITEM_QUANTIDADE_MAX)
    // A pilha acesa (as velas) continua acesa ao somar, se o item ainda ilumina.
    const acesa = existente.acesa === true && lidos.luz !== undefined ? { acesa: true as const } : {}
    // Itens refeitos (E3): a pilha equipada (as granadas na mão) segue equipada, e o pente da vaga não some ao somar.
    const posse = { ...(existente.equipado === true ? { equipado: true as const } : {}), ...(existente.pente !== undefined ? { pente: { ...existente.pente } } : {}) }
    const atualizado: CarriedItem = { id: existente.id, nome, ...lidos, ...(soma > 1 ? { quantidade: soma } : {}), ...acesa, ...posse }
    return { mochila: mochila.map((carried) => (carried === existente ? atualizado : carried)), vagaId: existente.id, entraram: soma - antes }
  }
  const quantos = empilhavel === true ? pedida : 1
  const novo: CarriedItem = { id: freshId, nome, ...lidos, ...(quantos > 1 ? { quantidade: quantos } : {}) }
  return { mochila: [...mochila, novo], vagaId: freshId, entraram: quantos }
}

/** Quantas vagas novas um achado abre de uma vez: três rubis que não empilham são três vagas, mil não. */
export const VAGAS_POR_ACHADO_MAX = 30

/**
 * O que um BAÚ ou um PUZZLE dá, de verdade: a pilha entra numa vaga, e o que não empilha abre uma vaga por unidade
 * (até `VAGAS_POR_ACHADO_MAX`). Antes entrava só uma, e o cartão dizia três. `entraram` é o que a tela pode contar.
 */
export function mochilaComAchado(mochila: readonly CarriedItem[], item: ItemParaDar, quantidade: number, novoId: () => string): { mochila: CarriedItem[]; entraram: number } {
  let atual = [...mochila]
  let entraram = 0
  for (let vez = 0; vez < VAGAS_POR_ACHADO_MAX && entraram < quantidade; vez += 1) {
    const recebeu = mochilaComItemDoAcervo(atual, item, quantidade - entraram, novoId())
    if (recebeu === null || recebeu.entraram === 0) break
    atual = recebeu.mochila
    entraram += recebeu.entraram
  }
  return { mochila: atual, entraram }
}

/**
 * "Dar a…" do ACERVO DE ITENS (o mestre dá um item do acervo a um
 * personagem): a regra de `mochilaComItemDoAcervo` na mochila do boneco.
 * `null` = nome vazio.
 */
export function darDoAcervoChange(token: Token, item: ItemParaDar, quantidade: number, freshId: string): ItemChange | null {
  const recebeu = mochilaComItemDoAcervo(carriedItemsOf(token), item, quantidade, freshId)
  return recebeu === null ? null : { mochilas: [{ tokenId: token.id, mochila: recebeu.mochila }] }
}

/** Uma ficha a quem o jogador pode dar um item. */
export interface GiveTarget {
  tokenId: string
  name: string
  /** TROCA COM NPC (N1, 02/12): ficha do mestre; dar ou pagar a ela vira pedido que o mestre aceita ou recusa. */
  npc?: true
}

/**
 * O "Dar a…" do jogador: as fichas de COLEGAS (`partyTokenIds`, que o host manda no snapshot) e, desde o pedido
 * do dono de 02/12 (N1, revoga a "decisão 2" de 12/11), os NPCs que ele vê, encostados numa ficha dele. Os
 * colegas primeiro; ao NPC o item só vai depois do "Aceitar" do mestre.
 */
export function giveTargets(map: MapData, ownTokenIds: readonly string[], partyTokenIds: readonly string[]): GiveTarget[] {
  const mine = map.tokens.filter((t) => ownTokenIds.includes(t.id))
  const encostados = map.tokens.filter((t) => !ownTokenIds.includes(t.id) && mine.some((m) => tokensTouch(m, t, map.grid)))
  const colegas = encostados.filter((t) => partyTokenIds.includes(t.id)).map((t): GiveTarget => ({ tokenId: t.id, name: t.name }))
  const npcs = encostados.filter((t) => !partyTokenIds.includes(t.id)).map((t): GiveTarget => ({ tokenId: t.id, name: t.name, npc: true }))
  return [...colegas, ...npcs]
}

/**
 * Aplica a mudança num mapa. Mochila vazia some do token (ausente === vazia,
 * o mapa gravado continua igual ao de antes do campo). Pino ou ficha que não
 * existem mais não mudam nada, pino devolvido que já está lá não duplica — e
 * nada mudando devolve o MESMO mapa.
 */
export function applyItemChange(map: MapData, change: ItemChange): MapData {
  const venda = change.venda
  const vendido = venda === undefined ? map : venderItem(map, venda.pinId, venda.itemId)
  const { reposta, boatoOuvido, loja } = change
  const reposto = reposta === undefined ? vendido : reporItem(vendido, reposta.pinId, reposta.itemId)
  const comReposta = loja === undefined ? reposto : mapaComMexida(reposto, loja, { estoque: LOJA_ESTOQUE_MAX, itens: LOJA_ITENS_MAX })
  const comBoato = boatoOuvido === undefined ? comReposta : mapaComBoatoOuvido(comReposta, boatoOuvido)
  const comColhido = change.colhido === undefined ? comBoato : mapaComColhido(comBoato, change.colhido)
  const comFichas = change.cassino === undefined ? comColhido : mapaComCassino(comColhido, change.cassino)
  return applyBackpacksAndPins(comFichas, change)
}

/** A ficha com a mochila nova; vazia tira o campo. */
function withBackpack(token: Token, mochila: CarriedItem[]): Token {
  if (mochila.length > 0) return { ...token, mochila }
  const { mochila: _vazia, ...semMochila } = token
  return semMochila
}

/** A ficha com a bolsa nova; zero (ou valor que não é moeda) tira o campo. */
function withPurse(token: Token, moedas: number): Token {
  if (Number.isInteger(moedas) && moedas > 0) return { ...token, moedas }
  const { moedas: _vazia, ...semBolsa } = token
  return semBolsa
}

/** As mochilas, as bolsas e o pino (ou o objeto no chão) que sai ou volta; nada mudando, o MESMO mapa. */
function applyBackpacksAndPins(map: MapData, change: ItemChange): MapData {
  const byToken = new Map(change.mochilas.map((update) => [update.tokenId, update.mochila]))
  const bolsaByToken = new Map((change.bolsas ?? []).map((update) => [update.tokenId, update.moedas]))
  let tokensChanged = false
  const tokens = map.tokens.map((token) => {
    const mochila = byToken.get(token.id)
    const moedas = bolsaByToken.get(token.id)
    if (mochila === undefined && moedas === undefined) return token
    tokensChanged = true
    const comMochila = mochila === undefined ? token : withBackpack(token, mochila)
    return moedas === undefined ? comMochila : withPurse(comMochila, moedas)
  })
  const removePinId = change.removePinId
  const pinGone = removePinId !== undefined && map.pins.some((p) => p.id === removePinId)
  const addPin = change.addPin
  const pinBack = addPin !== undefined && !map.pins.some((p) => p.id === addPin.id)
  const removePropId = change.removePropId
  const propGone = removePropId !== undefined && map.props.some((p) => p.id === removePropId)
  const addProp = change.addProp
  const propBack = addProp !== undefined && !map.props.some((p) => p.id === addProp.id)
  if (!tokensChanged && !pinGone && !pinBack && !propGone && !propBack) return map
  const keptPins = pinGone ? map.pins.filter((p) => p.id !== removePinId) : map.pins
  const keptProps = propGone ? map.props.filter((p) => p.id !== removePropId) : map.props
  return {
    ...map,
    tokens: tokensChanged ? tokens : map.tokens,
    pins: pinBack ? [...keptPins, addPin] : keptPins,
    props: propBack ? [...keptProps, addProp] : keptProps,
  }
}
