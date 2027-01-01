import type { CaminhosDaBatalha } from '../lib/batalha/caminhoAndado'
import { cacheDoRecorte } from '../lib/cacheDoRecorte'
import { blocosQueMudaram, comOsBlocosQueMudaram, tamanhoDosBlocos, type BlocoNoFio, type ExploredAntigo, type ExploredEmBlocos, type ExploredWire } from '../lib/exploration'
import type { OlharDaVisao } from '../lib/fogFilter'
import type { TerrenoAlto } from '../lib/terrenoAlto'
import type { AlturaDoPiso, MapData, RegionPoint, Token } from '../types/map'
import { type VidaNoFio, vidaVazia } from './protocoloDaVida'
import type { RastrosNoFio } from '../regras/rastrosNoFio'
import type { IdDoJogo } from '../lib/jogosDeMesa'

/**
 * SÓ O QUE MUDOU na tela do jogador. O host guarda, por conexão, a última tela
 * que mandou; no broadcast seguinte manda só a diferença (`patch`, em
 * `protocol.ts`), e o jogador a aplica em cima da última tela que recebeu.
 *
 * O grão é o que pesa: as fichas carregam a foto embutida (`imageData`,
 * centenas de KB), então ficha muda campo a campo — o passo manda `x`/`y`, não
 * a foto. O resto do mapa muda por campo de topo inteiro (paredes, chão...):
 * é texto pequeno e muda pouco durante o jogo.
 *
 * Função pura dos dois lados: `diffView` no host, `applyMapPatch` no jogador.
 * `applyMapPatch(prev, diffMap(prev, next))` é igual a `next` no JSON — é o
 * que os testes cobram, e é o que deixa o patch no lugar do snapshot.
 */

/** Ficha que mudou: só os campos novos (`set`), ou a ficha inteira quando ela é nova ou perdeu campo. */
export type TokenChange = { id: string; set: Partial<Token> } | { id: string; token: Token }

export interface TokenListPatch {
  change: TokenChange[]
  remove: string[]
  /**
   * Ordem final dos ids. Só vem quando aplicar (tira as removidas, troca no
   * lugar, novas no fim) não dá a ordem do mestre — a ordem é a de desenho.
   */
  order?: string[]
}

/** Item de uma lista com id (parede, desenho, sala...): vai inteiro quando é novo ou mudou. */
export type ListItem = { id: string } & Record<string, unknown>

/**
 * Lista com id que mudou ITEM A ITEM (F9 da otimização 200x200): a ficha do
 * jogador anda e uma parede nova entra na visão; antes ia a lista inteira de
 * paredes (dezenas de KB no mapa 200x200), agora vai a parede.
 */
export interface ItemListPatch {
  change: ListItem[]
  remove: string[]
  /** Ordem final dos ids, só quando aplicar (tira, troca no lugar, novos no fim) não dá a ordem. */
  order?: string[]
}

export interface MapPatch {
  /** Campos de topo que mudaram, inteiros. `tokens` nunca vem aqui (vem em `tokens`). */
  set: Partial<MapData>
  tokens?: TokenListPatch
  /** Listas com id que mudaram item a item (o campo não vem em `set`). */
  items?: Record<string, ItemListPatch>
}

/** Troca de um trecho do texto anterior: `[de, até (exclusivo), texto novo]`. */
export type StringEdit = [number, number, string]

interface TrechosDosContornos {
  rings: StringEdit[]
  ringsFar?: StringEdit[]
}

/** Os blocos que mudaram, inteiros, na ordem do mapa; sem texto = o bloco saiu da memória. */
export interface EditsDosBlocos extends TrechosDosContornos {
  blocos: BlocoNoFio[]
}

/** No formato de antes, os trechos do base64 do bitset. */
export interface EditsDoBitset extends TrechosDosContornos {
  bits: StringEdit[]
}

/**
 * O EXPLORADO que mudou pouco (F9): só os blocos (ou, no formato de antes, os
 * trechos do texto) que mudaram, e os trechos dos contornos, que só crescem no
 * fim. O jogador aplica em cima do último explorado que recebeu
 * (`applyExploredEdits`).
 */
export type ExploredEdits = EditsDosBlocos | EditsDoBitset

/** O que o jogador tem na tela: o snapshot sem `type` e `rev`. */
export interface PlayerViewContent {
  map: MapData
  vision: RegionPoint[][]
  explored: ExploredWire
  ownTokens: string[]
  concealed: RegionPoint[][]
  /**
   * GRUPO (`snapshot.partyTokens`): as fichas de colega com rosto, ausente = nenhuma. Antes ia nos "extras", e todo
   * colega que cruzava a metade do raio (vira vulto, volta a ter rosto) mandava a tela inteira a quem o via. É a lista
   * já filtrada do recorte; no patch ela só vai a quem avisou que a lê (`LeituraDoPatch.grupo`).
   */
  partyTokens?: string[]
  /**
   * PORTAS POR ATRAVESSAR (`snapshot.porAtravessar`), ausente = nenhuma. Caça 12/11 (O2): antes ia nos "extras" e
   * qualquer mudança mandava a tela inteira (~300 kB por passo na cidade); agora viaja no patch como os outros campos.
   */
  porAtravessar?: string[]
  /**
   * QUEDA DO ALCANCE (`snapshot.olhares`, peça D das sombras), ausente = nenhum. Muda a cada passo (o centro é o
   * da ficha): viaja no patch junto da visão, senão cada passo mandaria a tela inteira.
   */
  olhares?: OlharDaVisao[]
  /**
   * CEGUEIRA (`snapshot.ondas`), ausente = nenhuma. Muda a cada passo de quem é sentido: viaja no patch, como os
   * olhares. Só x/y; nunca id nem nome.
   */
  ondas?: RegionPoint[]
  /**
   * TERRENO ALTO (`snapshot.alto`), ausente = nada de outro piso. Antes ia nos "extras": cada passo de uma ficha
   * do piso de baixo mandava a tela inteira, com as fotos das fichas. Agora viaja no patch (`PatchDoAlto`).
   */
  alto?: TerrenoAlto
  /**
   * MODO BATALHA (`snapshot.caminhos`), ausente = nenhum caminho andado à vista. Antes ia nos "extras": cada passo
   * em batalha mudava o caminho e mandava a tela inteira, com as fotos, para cada jogador. Agora viaja no patch.
   */
  caminhos?: CaminhosDaBatalha
  /**
   * GENTE DE FUNDO (`snapshot.vida`, R0.2a), ausente = ninguém à vista. Muda a cada passo da gente: viaja no patch, e
   * só a quem avisou que lê (`LeituraDoPatch.vida`); a tela de quem não avisou nunca tem o campo.
   */
  vida?: VidaNoFio
  /**
   * RASTROS (`snapshot.rastros`, mecânica 1), ausente = nenhuma marca à vista. Muda a cada passo de quem anda: viaja
   * no patch, e só a quem avisou que lê (`LeituraDoPatch.rastros`); a tela de quem não avisou nunca tem o campo.
   */
  rastros?: RastrosNoFio
}

/**
 * TERRENO ALTO no patch. `inteiro` troca o campo todo (nasceu, sumiu = `{}`,
 * o piso de baixo apareceu ou sumiu, ou o mapa dele não cabe num patch); sem
 * ele vêm só os pedaços que mudaram: o passo de uma ficha de baixo manda `x`/`y`.
 */
export interface PatchDoAlto {
  inteiro?: TerrenoAlto
  /** O mapa do piso de baixo, só o que mudou (`diffMap`). */
  mapaDeBaixo?: MapPatch
  visaoDeBaixo?: RegionPoint[][]
  ocultoDeBaixo?: RegionPoint[][]
  altura?: AlturaDoPiso
  /** O que ela lembra do piso de baixo: inteiro, ou só os trechos que mudaram (como `explored` e `exploredEdits`; nunca os dois). */
  exploradoDeBaixo?: ExploredWire
  trechosDeBaixo?: ExploredEdits
  /** As fichas do piso de cima, ficha a ficha como as do mapa; aplicado sobre a lista de antes (ausente = nenhuma). */
  acima?: TokenListPatch
}

/**
 * O que uma conexão avisou que sabe ler no `patch` (`view.patches`). `grupo`: aplica o `partyTokens` dele. Página de
 * antes do campo não avisa, e a troca do grupo segue indo a ela na tela inteira: ela ignoraria o campo e continuaria
 * oferecendo o "Dar a…" ao colega que virou vulto.
 */
export interface LeituraDoPatch {
  grupo: boolean
  /**
   * VIDA (R0.2a): lê a gente de fundo (`snapshot.vida`, `patch.vida`). Só quem avisou recebe o campo: a página antiga
   * não recebe figurante nenhum, e o passo da gente não lhe manda nada (`net/vidaNoHost.ts`).
   */
  vida: boolean
  /**
   * RASTROS (mecânica 1): lê as marcas no chão (`snapshot.rastros`, `patch.rastros`). Terceiro campo com aviso, no
   * molde da vida: só quem avisou recebe; a página antiga não recebe marca nenhuma (`net/rastrosNoHost.ts`).
   * Ausente = não avisou.
   */
  rastros?: boolean
  /** JOGOS DE MESA: os que a página abre. Ausente = a de antes de contar (xadrez, damas e dominó). */
  jogosDeMesa?: readonly IdDoJogo[]
}

/** Só os pedaços da tela que mudaram; tudo ausente = a tela é a mesma. */
export interface ViewPatch {
  map?: MapPatch
  vision?: RegionPoint[][]
  explored?: ExploredWire
  /** No lugar de `explored`, quando só um pedaço mudou. Os dois nunca vêm juntos. */
  exploredEdits?: ExploredEdits
  ownTokens?: string[]
  concealed?: RegionPoint[][]
  /**
   * GRUPO: a lista inteira de agora; `[]` = nenhum colega com rosto (vazia viaja, ausente = a mesma de antes). Inteira,
   * e não "quem entrou, quem saiu": assim o patch não diz nenhum id que a tela inteira do mesmo passo não diria.
   */
  partyTokens?: string[]
  /** A lista inteira de agora; `[]` = nenhuma porta por atravessar (vazia viaja, ausente = a mesma de antes). */
  porAtravessar?: string[]
  /** A lista inteira de agora; `[]` = nenhum olhar (vazia viaja, ausente = a mesma de antes). */
  olhares?: OlharDaVisao[]
  /** A lista inteira de agora; `[]` = nenhuma onda (vazia viaja, ausente = a mesma de antes). */
  ondas?: RegionPoint[]
  /** Ausente = o mesmo terreno alto de antes. */
  alto?: PatchDoAlto
  /** O caminho andado inteiro de agora; `null` = nenhum (ausente = o mesmo de antes). */
  caminhos?: CaminhosDaBatalha | null
  /** GENTE DE FUNDO: a lista inteira de agora; `{ gente: [] }` = ninguém à vista (ausente = a mesma de antes). */
  vida?: VidaNoFio
  /** RASTROS: as marcas à vista de agora; `null` = nenhuma (ausente = as mesmas de antes). */
  rastros?: RastrosNoFio | null
}

/** A gente de uma tela sem ninguém à vista: é como a tela sem o campo `vida`. */
const SEM_VIDA: VidaNoFio = { gente: [] }

/**
 * Igualdade de valor do que viaja em JSON. Mesma referência sai de graça (o
 * host devolve o MESMO array quando os itens de um campo não mudaram, ver
 * `reuseUnchanged`). O resto anda pela estrutura e pára na primeira
 * diferença, sem montar o texto dos dois lados: com o mapa 200x200 eram
 * ~170 KB de JSON.stringify por passo de ficha.
 *
 * Mesma regra do JSON: campo `undefined` é campo ausente, e número que o JSON
 * vira `null` (NaN, Infinity) é igual a `null`. A ordem das chaves não conta
 * (o JSON contava: só mandava um patch a mais, nunca a menos).
 */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a === 'number' && typeof b === 'number') return !Number.isFinite(a) && !Number.isFinite(b)
  if (typeof a === 'number' && !Number.isFinite(a)) return b === null
  if (typeof b === 'number' && !Number.isFinite(b)) return a === null
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i += 1) {
      // No array, `undefined` vira `null` no JSON.
      const x: unknown = a[i] === undefined ? null : a[i]
      const y: unknown = b[i] === undefined ? null : b[i]
      if (!sameValue(x, y)) return false
    }
    return true
  }
  if (Array.isArray(b)) return false
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  let count = 0
  for (const key in left) {
    if (left[key] === undefined) continue
    count += 1
    if (!sameValue(left[key], right[key])) return false
  }
  for (const key in right) if (right[key] !== undefined) count -= 1
  return count === 0
}

/**
 * A tela de agora com os campos do mapa que não mudaram trocados pelo array
 * da tela ANTERIOR (mesmos itens, mesma ordem, por referência). O patch
 * seguinte resolve esses campos por identidade em `sameValue`. Não muda o
 * conteúdo: só troca array por outro com os mesmos itens.
 */
export function reuseUnchanged(prev: PlayerViewContent, next: PlayerViewContent): PlayerViewContent {
  if (!cacheDoRecorte.ligado) return next
  const map = reuseMapUnchanged(prev.map, next.map)
  // TERRENO ALTO: o mapa do piso de baixo passa pela mesma troca (o passo da ficha de baixo resolve o resto por identidade).
  const alto = reuseAltoUnchanged(prev.alto, next.alto)
  if (map === next.map && alto === next.alto) return next
  return alto === undefined ? { ...next, map } : { ...next, map, alto }
}

/** TERRENO ALTO: `next` com o mapa do piso de baixo passado por `reuseMapUnchanged`; o mesmo `next` quando nada troca. */
function reuseAltoUnchanged(prev: TerrenoAlto | undefined, next: TerrenoAlto | undefined): TerrenoAlto | undefined {
  const antes = prev?.abaixo
  const agora = next?.abaixo
  if (next === undefined || antes === undefined || agora === undefined) return next
  const map = reuseMapUnchanged(antes.map, agora.map)
  return map === agora.map ? next : { ...next, abaixo: { ...agora, map } }
}

/** `next` com cada campo de mesmos itens trocado pelo array de `prev`; o mesmo `next` quando nenhum troca. */
function reuseMapUnchanged(prev: MapData, next: MapData): MapData {
  if (prev === next) return next
  const before = prev as unknown as Record<string, unknown> // as: leitura genérica campo a campo de um objeto de JSON (veio de `reuseUnchanged`)
  const after = next as unknown as Record<string, unknown> // as: idem
  let map: Record<string, unknown> | null = null
  for (const key in after) {
    const old = before[key]
    const now = after[key]
    if (old === now || !Array.isArray(old) || !Array.isArray(now) || old.length !== now.length) continue
    let same = true
    for (let i = 0; i < now.length; i += 1) {
      if (old[i] !== now[i]) {
        same = false
        break
      }
    }
    if (!same) continue
    map ??= { ...after }
    map[key] = old
  }
  return map === null ? next : (map as unknown as MapData) // as: as mesmas chaves de `next`, cada array trocado por outro com os mesmos itens
}

/**
 * Os campos de `next` que diferem de `prev`. `null` quando um campo que
 * `prev` tinha sumiu de `next`: JSON não tem "apagar campo", e o patch não
 * saberia dizer isso.
 */
function changedFields<T extends object>(prev: T, next: T, skip: ReadonlySet<string>): Partial<T> | null {
  for (const key in prev) {
    if (!skip.has(key) && prev[key] !== undefined && next[key] === undefined) return null
  }
  const set: Partial<T> = {}
  for (const key in next) {
    if (skip.has(key) || next[key] === undefined || sameValue(prev[key], next[key])) continue
    set[key] = next[key]
  }
  return set
}

function uniqueIds(tokens: readonly Token[]): Map<string, Token> | null {
  const byId = new Map<string, Token>()
  for (const token of tokens) {
    if (byId.has(token.id)) return null
    byId.set(token.id, token)
  }
  return byId
}

const NO_SKIP: ReadonlySet<string> = new Set()
const TOKENS_SKIP: ReadonlySet<string> = new Set(['tokens'])

/** Aplica as fichas sem olhar a `order`: tira as removidas, troca no lugar, novas no fim. */
function applyTokenChanges(prev: readonly Token[], patch: TokenListPatch): Token[] | null {
  const removed = new Set(patch.remove)
  const changes = new Map(patch.change.map((change) => [change.id, change]))
  const result: Token[] = []
  for (const token of prev) {
    if (removed.has(token.id)) continue
    const change = changes.get(token.id)
    if (change === undefined) {
      result.push(token)
      continue
    }
    changes.delete(token.id)
    result.push('token' in change ? change.token : { ...token, ...change.set })
  }
  for (const change of changes.values()) {
    // Só campos de uma ficha que o jogador não tem: patch de outra tela.
    if (!('token' in change)) return null
    result.push(change.token)
  }
  return result
}

function sameOrder(tokens: readonly Token[], ids: readonly string[]): boolean {
  return tokens.length === ids.length && tokens.every((token, i) => token.id === ids[i])
}

/** Diferença das fichas; `undefined` = iguais; `null` = id repetido (vai inteiro). */
function diffTokens(prev: readonly Token[], next: readonly Token[]): TokenListPatch | undefined | null {
  const before = uniqueIds(prev)
  const after = uniqueIds(next)
  if (before === null || after === null) return null
  const change: TokenChange[] = []
  for (const token of next) {
    const old = before.get(token.id)
    if (old === undefined) {
      change.push({ id: token.id, token })
      continue
    }
    if (old === token) continue
    const set = changedFields(old, token, NO_SKIP)
    if (set === null) change.push({ id: token.id, token })
    else if (Object.keys(set).length > 0) change.push({ id: token.id, set })
  }
  const remove = prev.filter((token) => !after.has(token.id)).map((token) => token.id)
  const patch: TokenListPatch = { change, remove }
  const applied = applyTokenChanges(prev, patch)
  const order = next.map((token) => token.id)
  if (applied === null || !sameOrder(applied, order)) patch.order = order
  if (change.length === 0 && remove.length === 0 && patch.order === undefined) return undefined
  return patch
}


/** Ids únicos e string em todos os itens? Só então a lista pode ir item a item. */
function itemsById(list: readonly unknown[]): Map<string, ListItem> | null {
  const byId = new Map<string, ListItem>()
  for (const item of list) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return null
    const id = (item as { id?: unknown }).id
    if (typeof id !== 'string' || byId.has(id)) return null
    byId.set(id, item as ListItem)
  }
  return byId
}

/** Aplica sem olhar a `order`: tira os removidos, troca no lugar, novos no fim. */
function applyItemChanges(prev: readonly ListItem[], patch: ItemListPatch): ListItem[] {
  const removed = new Set(patch.remove)
  const changes = new Map(patch.change.map((item) => [item.id, item]))
  const result: ListItem[] = []
  for (const item of prev) {
    if (removed.has(item.id)) continue
    const change = changes.get(item.id)
    if (change === undefined) {
      result.push(item)
      continue
    }
    changes.delete(item.id)
    result.push(change)
  }
  for (const item of changes.values()) result.push(item)
  return result
}

function inOrder(list: readonly ListItem[], order: readonly string[]): ListItem[] | null {
  const byId = itemsById(list)
  if (byId === null || byId.size !== order.length) return null
  const ordered: ListItem[] = []
  for (const id of order) {
    const item = byId.get(id)
    if (item === undefined) return null
    ordered.push(item)
  }
  return ordered
}

/**
 * A lista item a item, ou `null` quando não vale: item sem id, id repetido,
 * ou mudou mais da metade (aí a lista inteira em `set` sai do mesmo tamanho).
 */
function diffItems(prev: readonly unknown[], next: readonly unknown[]): ItemListPatch | null {
  const before = itemsById(prev)
  const after = itemsById(next)
  if (before === null || after === null) return null
  const change: ListItem[] = []
  for (const item of after.values()) {
    const old = before.get(item.id)
    if (old === item || (old !== undefined && sameValue(old, item))) continue
    change.push(item)
    if (change.length * 2 > after.size) return null
  }
  const remove = [...before.keys()].filter((id) => !after.has(id))
  if ((change.length + remove.length) * 2 > Math.max(1, after.size)) return null
  const patch: ItemListPatch = { change, remove }
  const applied = applyItemChanges([...before.values()], patch)
  const order = [...after.keys()]
  if (applied.length !== order.length || applied.some((item, i) => item.id !== order[i])) patch.order = order
  return patch
}

/** Diferença do mapa. `null` = não cabe num patch (campo de topo sumiu): mande o mapa inteiro. */
export function diffMap(prev: MapData, next: MapData): MapPatch | null {
  if (prev === next) return { set: {} }
  const tokens = diffTokens(prev.tokens, next.tokens)
  const set = changedFields(prev, next, tokens === null ? NO_SKIP : TOKENS_SKIP)
  if (set === null) return null
  const patch: MapPatch = tokens === null || tokens === undefined ? { set } : { set, tokens }
  // Lista com id que mudou pouco vai item a item, e sai do `set`.
  const before = prev as unknown as Record<string, unknown>
  const fields = set as Record<string, unknown>
  for (const key of Object.keys(fields)) {
    const old = before[key]
    const now = fields[key]
    if (!Array.isArray(old) || !Array.isArray(now) || now.length === 0) continue
    const items = diffItems(old, now)
    if (items === null) continue
    patch.items ??= {}
    patch.items[key] = items
    delete fields[key]
  }
  return patch
}

export function isEmptyMapPatch(patch: MapPatch): boolean {
  return patch.tokens === undefined && patch.items === undefined && Object.keys(patch.set).length === 0
}

/**
 * Aplica o patch em cima do mapa que o jogador tem. `null` = o patch não é
 * deste mapa (campos de uma ficha que não existe aqui): a tela pede a inteira.
 * O que não mudou mantém a MESMA referência — a camada que não mudou nem
 * redesenha.
 */
export function applyMapPatch(prev: MapData, patch: MapPatch): MapData | null {
  const merged: MapData = { ...prev, ...patch.set }
  if (patch.items !== undefined) {
    const from = prev as unknown as Record<string, unknown>
    const into = merged as unknown as Record<string, unknown>
    for (const [key, items] of Object.entries(patch.items)) {
      const old = from[key]
      if (!Array.isArray(old) || itemsById(old) === null) return null
      const changed = applyItemChanges(old as ListItem[], items)
      const final = items.order === undefined ? changed : inOrder(changed, items.order)
      if (final === null) return null
      into[key] = final
    }
  }
  if (patch.tokens === undefined) return merged
  const tokens = applyTokenListPatch(prev.tokens, patch.tokens)
  return tokens === null ? null : { ...merged, tokens }
}

/** As fichas depois do patch delas, na ordem do mestre. `null` = o patch é de outra lista. */
function applyTokenListPatch(prev: readonly Token[], patch: TokenListPatch): Token[] | null {
  const changed = applyTokenChanges(prev, patch)
  if (changed === null) return null
  const { order } = patch
  if (order === undefined) return changed
  const byId = uniqueIds(changed)
  if (byId === null || byId.size !== order.length) return null
  const ordered: Token[] = []
  for (const id of order) {
    const token = byId.get(id)
    if (token === undefined) return null
    ordered.push(token)
  }
  return ordered
}

/** Bloco do base64 (4 letras = 3 bytes): a diferença anda de bloco em bloco. */
const BASE64_BLOCK = 4
/** Trechos mudados separados por menos que isto (em letras) viram um só: cada trecho custa ~16 letras de cabeçalho. */
const EDIT_MERGE_GAP = 32
/** Cabeçalho de um trecho no JSON (`[123456,123460,"..."],`), para estimar o tamanho. */
const EDIT_HEADER = 16

/** Os trechos de `prev` a trocar para virar `next`. Mesmo tamanho: bloco a bloco; tamanho outro: começo e fim comuns. */
export function stringEdits(prev: string, next: string): StringEdit[] {
  if (prev === next) return []
  if (prev.length === next.length) {
    const edits: StringEdit[] = []
    let start = -1
    let lastDiffEnd = -1
    for (let at = 0; at < next.length; at += BASE64_BLOCK) {
      const end = Math.min(next.length, at + BASE64_BLOCK)
      let differs = false
      for (let i = at; i < end; i += 1) {
        if (prev.charCodeAt(i) !== next.charCodeAt(i)) {
          differs = true
          break
        }
      }
      if (!differs) continue
      if (start >= 0 && at - lastDiffEnd > EDIT_MERGE_GAP) {
        edits.push([start, lastDiffEnd, next.slice(start, lastDiffEnd)])
        start = -1
      }
      if (start < 0) start = at
      lastDiffEnd = end
    }
    if (start >= 0) edits.push([start, lastDiffEnd, next.slice(start, lastDiffEnd)])
    return edits
  }
  const shorter = Math.min(prev.length, next.length)
  let head = 0
  while (head < shorter && prev.charCodeAt(head) === next.charCodeAt(head)) head += 1
  head -= head % BASE64_BLOCK
  let tail = 0
  while (tail < shorter - head && prev.charCodeAt(prev.length - 1 - tail) === next.charCodeAt(next.length - 1 - tail)) tail += 1
  return [[head, prev.length - tail, next.slice(head, next.length - tail)]]
}

/** Aplica os trechos (em ordem, sem se sobrepor). `null` = os trechos não são deste texto. */
export function applyStringEdits(prev: string, edits: readonly StringEdit[]): string | null {
  const parts: string[] = []
  let at = 0
  for (const edit of edits) {
    if (!Array.isArray(edit) || edit.length !== 3) return null
    const [from, to, text] = edit
    if (!Number.isInteger(from) || !Number.isInteger(to) || typeof text !== 'string' || from < at || to < from || to > prev.length) return null
    parts.push(prev.slice(at, from), text)
    at = to
  }
  parts.push(prev.slice(at))
  return parts.join('')
}

function editsLength(edits: readonly StringEdit[]): number {
  let total = 0
  for (const [, , text] of edits) total += text.length + EDIT_HEADER
  return total
}

/** O que mudou em blocos. `null` = a lista inteira é menor, ou o campo dos contornos longe sumiu. */
function diffDosBlocos(prev: ExploredEmBlocos, next: ExploredEmBlocos): EditsDosBlocos | null {
  if (prev.ringsFar !== undefined && next.ringsFar === undefined) return null
  const edits: EditsDosBlocos = { blocos: blocosQueMudaram(prev.blocos, next.blocos), rings: stringEdits(prev.rings, next.rings) }
  if (next.ringsFar !== undefined) edits.ringsFar = stringEdits(prev.ringsFar ?? '', next.ringsFar)
  const inteira = tamanhoDosBlocos(next.blocos) + next.rings.length + (next.ringsFar?.length ?? 0)
  return tamanhoDosBlocos(edits.blocos) + editsLength(edits.rings) + editsLength(edits.ringsFar ?? []) > inteira ? null : edits
}

/** O explorado como trechos, ou `null` quando não cabe (outra grade, outro formato, campo que apareceu ou sumiu, ou mudou demais). */
export function diffExplored(prev: ExploredWire, next: ExploredWire): ExploredEdits | null {
  if (prev.cell !== next.cell || prev.cols !== next.cols || prev.rows !== next.rows) return null
  if ('blocos' in prev && 'blocos' in next) return diffDosBlocos(prev, next)
  return 'bits' in prev && 'bits' in next ? diffDoBitset(prev, next) : null
}

function diffDoBitset(prev: ExploredAntigo, next: ExploredAntigo): EditsDoBitset | null {
  if ((prev.ringsFar === undefined) !== (next.ringsFar === undefined)) return null
  const edits: EditsDoBitset = { bits: stringEdits(prev.bits, next.bits), rings: stringEdits(prev.rings, next.rings) }
  if (prev.ringsFar !== undefined && next.ringsFar !== undefined) edits.ringsFar = stringEdits(prev.ringsFar, next.ringsFar)
  const full = next.bits.length + next.rings.length + (next.ringsFar?.length ?? 0)
  const size = editsLength(edits.bits) + editsLength(edits.rings) + editsLength(edits.ringsFar ?? [])
  return size * 2 > full ? null : edits
}

/** O explorado novo a partir do último que o jogador tem. `null` = não encaixa: a tela pede a inteira. */
export function applyExploredEdits(prev: ExploredWire, edits: ExploredEdits): ExploredWire | null {
  if ('blocos' in prev && 'blocos' in edits) return comOsEditsDosBlocos(prev, edits)
  return 'bits' in prev && 'bits' in edits ? comOsEditsDoBitset(prev, edits) : null
}

function comOsEditsDosBlocos(prev: ExploredEmBlocos, edits: EditsDosBlocos): ExploredEmBlocos | null {
  if (!Array.isArray(edits.blocos) || !Array.isArray(edits.rings)) return null
  const rings = applyStringEdits(prev.rings, edits.rings)
  const longe = edits.ringsFar === undefined ? prev.ringsFar : applyStringEdits(prev.ringsFar ?? '', edits.ringsFar)
  if (rings === null || longe === null) return null
  const wire: ExploredEmBlocos = { cell: prev.cell, cols: prev.cols, rows: prev.rows, blocos: comOsBlocosQueMudaram(prev.blocos, edits.blocos), rings }
  return longe === undefined ? wire : { ...wire, ringsFar: longe }
}

function comOsEditsDoBitset(prev: ExploredAntigo, edits: EditsDoBitset): ExploredAntigo | null {
  if (!Array.isArray(edits.bits) || !Array.isArray(edits.rings)) return null
  const bits = applyStringEdits(prev.bits, edits.bits)
  const rings = applyStringEdits(prev.rings, edits.rings)
  if (bits === null || rings === null) return null
  const wire: ExploredAntigo = { cell: prev.cell, cols: prev.cols, rows: prev.rows, bits, rings }
  if (prev.ringsFar === undefined) return edits.ringsFar === undefined ? wire : null
  if (!Array.isArray(edits.ringsFar)) return null
  const far = applyStringEdits(prev.ringsFar, edits.ringsFar)
  if (far === null) return null
  wire.ringsFar = far
  return wire
}

/**
 * O que mudou de uma tela para a outra. `null` = não cabe num patch: mande o
 * snapshot inteiro. Patch sem nenhum campo = a tela é a mesma.
 */
export function diffView(prev: PlayerViewContent, next: PlayerViewContent): ViewPatch | null {
  const map = diffMap(prev.map, next.map)
  if (map === null) return null
  const patch: ViewPatch = {}
  if (!isEmptyMapPatch(map)) patch.map = map
  if (!sameValue(prev.vision, next.vision)) patch.vision = next.vision
  if (!sameValue(prev.explored, next.explored)) {
    const edits = diffExplored(prev.explored, next.explored)
    if (edits === null) patch.explored = next.explored
    else patch.exploredEdits = edits
  }
  if (!sameValue(prev.ownTokens, next.ownTokens)) patch.ownTokens = next.ownTokens
  if (!sameValue(prev.concealed, next.concealed)) patch.concealed = next.concealed
  const partyTokens = next.partyTokens ?? []
  if (!sameValue(prev.partyTokens ?? [], partyTokens)) patch.partyTokens = partyTokens
  const porAtravessar = next.porAtravessar ?? []
  if (!sameValue(prev.porAtravessar ?? [], porAtravessar)) patch.porAtravessar = porAtravessar
  const olhares = next.olhares ?? []
  if (!sameValue(prev.olhares ?? [], olhares)) patch.olhares = olhares
  const ondas = next.ondas ?? []
  if (!sameValue(prev.ondas ?? [], ondas)) patch.ondas = ondas
  const alto = diffAlto(prev.alto, next.alto)
  if (alto !== undefined) patch.alto = alto
  const caminhos = next.caminhos ?? null
  if (!sameValue(prev.caminhos ?? null, caminhos)) patch.caminhos = caminhos
  const vida = next.vida ?? SEM_VIDA
  if (!sameValue(prev.vida ?? SEM_VIDA, vida)) patch.vida = vida
  const rastros = next.rastros ?? null
  if (!sameValue(prev.rastros ?? null, rastros)) patch.rastros = rastros
  return patch
}

/** TERRENO ALTO: o que mudou de uma tela para a outra (`PatchDoAlto`); `undefined` = o mesmo. Ausente vale `{}`. */
function diffAlto(prev: TerrenoAlto | undefined, next: TerrenoAlto | undefined): PatchDoAlto | undefined {
  if (prev === next) return undefined
  const antes: TerrenoAlto = prev ?? {}
  const agora: TerrenoAlto = next ?? {}
  const patch: PatchDoAlto = {}
  if (antes.abaixo !== undefined && agora.abaixo !== undefined) {
    // TEMA DO AMBIENTE: a tinta do piso de baixo mudou (raro: o mestre trocou o tema): vai inteiro.
    if (!sameValue(antes.abaixo.luz, agora.abaixo.luz)) return { inteiro: agora }
    const mapa = diffMap(antes.abaixo.map, agora.abaixo.map)
    if (mapa === null) return { inteiro: agora }
    if (!isEmptyMapPatch(mapa)) patch.mapaDeBaixo = mapa
    if (!sameValue(antes.abaixo.vision, agora.abaixo.vision)) patch.visaoDeBaixo = agora.abaixo.vision
    if (!sameValue(antes.abaixo.concealed, agora.abaixo.concealed)) patch.ocultoDeBaixo = agora.abaixo.concealed
    if (antes.abaixo.altura !== agora.abaixo.altura) patch.altura = agora.abaixo.altura
    if (!sameValue(antes.abaixo.explored, agora.abaixo.explored)) {
      // A lembrança que nasceu ou foi apagada: vai inteiro.
      if (antes.abaixo.explored === undefined || agora.abaixo.explored === undefined) return { inteiro: agora }
      const trechos = diffExplored(antes.abaixo.explored, agora.abaixo.explored)
      if (trechos === null) patch.exploradoDeBaixo = agora.abaixo.explored
      else patch.trechosDeBaixo = trechos
    }
  } else if (antes.abaixo !== undefined || agora.abaixo !== undefined) {
    // O piso de baixo apareceu ou sumiu (subiu à muralha, desceu dela): vai inteiro.
    return { inteiro: agora }
  }
  const acima = diffTokens(antes.acima ?? [], agora.acima ?? [])
  if (acima === null) return { inteiro: agora }
  if (acima !== undefined) patch.acima = acima
  return Object.keys(patch).length === 0 ? undefined : patch
}

/**
 * TERRENO ALTO depois do patch (o mesmo que `playerConnection.applyPatch` faz).
 * `undefined` = nada de outro piso; `null` = o patch não encaixa nesta tela.
 * A parte que não mudou mantém a MESMA referência.
 */
export function applyAltoPatch(prev: TerrenoAlto | undefined, patch: PatchDoAlto): TerrenoAlto | undefined | null {
  if (patch.inteiro !== undefined) return altoOuNada(patch.inteiro)
  const antes: TerrenoAlto = prev ?? {}
  let abaixo = antes.abaixo
  const mexeEmbaixo = patch.mapaDeBaixo !== undefined || patch.visaoDeBaixo !== undefined || patch.ocultoDeBaixo !== undefined || patch.altura !== undefined || patch.exploradoDeBaixo !== undefined || patch.trechosDeBaixo !== undefined
  if (mexeEmbaixo) {
    // Pedaço do piso de baixo para quem não o tem: patch de outra tela.
    if (abaixo === undefined) return null
    const map = patch.mapaDeBaixo === undefined ? abaixo.map : applyMapPatch(abaixo.map, patch.mapaDeBaixo)
    if (map === null) return null
    const explored = patch.trechosDeBaixo === undefined ? (patch.exploradoDeBaixo ?? abaixo.explored) : abaixo.explored === undefined ? null : applyExploredEdits(abaixo.explored, patch.trechosDeBaixo)
    if (explored === null) return null
    // A tinta do piso de baixo (tema) segue a de antes: a que muda vem inteira (`diffAlto`).
    abaixo = {
      map,
      vision: patch.visaoDeBaixo ?? abaixo.vision,
      concealed: patch.ocultoDeBaixo ?? abaixo.concealed,
      altura: patch.altura ?? abaixo.altura,
      ...(abaixo.luz === undefined ? {} : { luz: abaixo.luz }),
      ...(explored === undefined ? {} : { explored }),
    }
  }
  const acima = patch.acima === undefined ? antes.acima : applyTokenListPatch(antes.acima ?? [], patch.acima)
  if (acima === null) return null
  if (abaixo === antes.abaixo && acima === antes.acima) return prev
  return altoOuNada({ ...(abaixo === undefined ? {} : { abaixo }), ...(acima === undefined ? {} : { acima }) })
}

/** O terreno alto sem nada dentro é o mesmo que nenhum (o host nem manda o campo). */
function altoOuNada(alto: TerrenoAlto): TerrenoAlto | undefined {
  const temAcima = alto.acima !== undefined && alto.acima.length > 0
  if (alto.abaixo === undefined && !temAcima) return undefined
  if (temAcima || alto.acima === undefined) return alto
  const { acima: _vazia, ...resto } = alto
  return resto
}

/**
 * A tela do jogador depois do patch (o mesmo que `playerConnection.applyPatch`
 * faz com cada pedaço). `null` = o patch não encaixa nesta tela.
 */
export function applyViewPatch(prev: PlayerViewContent, patch: ViewPatch): PlayerViewContent | null {
  const map = patch.map === undefined ? prev.map : applyMapPatch(prev.map, patch.map)
  if (map === null) return null
  let explored = patch.explored ?? prev.explored
  if (patch.exploredEdits !== undefined) {
    const edited = applyExploredEdits(prev.explored, patch.exploredEdits)
    if (edited === null) return null
    explored = edited
  }
  const tela: PlayerViewContent = { map, vision: patch.vision ?? prev.vision, explored, ownTokens: patch.ownTokens ?? prev.ownTokens, concealed: patch.concealed ?? prev.concealed }
  const partyTokens = patch.partyTokens ?? prev.partyTokens
  if (partyTokens !== undefined) tela.partyTokens = partyTokens
  const porAtravessar = patch.porAtravessar ?? prev.porAtravessar
  if (porAtravessar !== undefined) tela.porAtravessar = porAtravessar
  const olhares = patch.olhares ?? prev.olhares
  if (olhares !== undefined) tela.olhares = olhares
  const ondas = patch.ondas ?? prev.ondas
  if (ondas !== undefined) tela.ondas = ondas
  const alto = patch.alto === undefined ? prev.alto : applyAltoPatch(prev.alto, patch.alto)
  if (alto === null) return null
  if (alto !== undefined) tela.alto = alto
  const caminhos = patch.caminhos === undefined ? prev.caminhos : patch.caminhos
  if (caminhos !== undefined && caminhos !== null) tela.caminhos = caminhos
  // GENTE DE FUNDO: ninguém à vista (nem cone, marca ou onda, R0.3) é a tela sem o campo, como o snapshot sai.
  const vida = patch.vida ?? prev.vida
  if (vida !== undefined && !vidaVazia(vida)) tela.vida = vida
  // RASTROS: nenhuma marca à vista é a tela sem o campo, como o snapshot sai.
  const rastros = patch.rastros === undefined ? prev.rastros : patch.rastros
  if (rastros !== undefined && rastros !== null) tela.rastros = rastros
  return tela
}

export function isEmptyViewPatch(patch: ViewPatch): boolean {
  return (
    patch.map === undefined &&
    patch.vision === undefined &&
    patch.explored === undefined &&
    patch.exploredEdits === undefined &&
    patch.ownTokens === undefined &&
    patch.concealed === undefined &&
    patch.partyTokens === undefined &&
    patch.porAtravessar === undefined &&
    patch.olhares === undefined &&
    patch.ondas === undefined &&
    patch.alto === undefined &&
    patch.caminhos === undefined &&
    patch.vida === undefined &&
    patch.rastros === undefined
  )
}
