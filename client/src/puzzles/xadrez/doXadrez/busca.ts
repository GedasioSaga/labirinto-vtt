/**
 * A BUSCA do xadrez com regras: o mate forçado (com a resposta das pretas que
 * mais adia) e o caminho mais curto nas marcas, com teto em trabalho e memória
 * por posição.
 * Tirado de `xadrez/xadrez.ts` na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`);
 * o `xadrez.ts` reexporta o que exportava: quem chama não muda.
 */
import type { MarcaDoXadrez, PecaDoXadrez, RegrasDoXadrez } from '../../tipos'
import { MATE_MAX, TETO_DA_CONFERENCIA, TETO_DA_RESPOSTA, TETO_DAS_MARCAS } from './constantes'
import { aplicar, bitsDasRegras, CODIGO, direitosIniciais, emXeque, type Lance, lancesLegais, lancesNasMarcas, montar, passoDasSentinelas, R_SENTINELAS, regrasDo, type Tab } from './tabuleiro'

// ------------------------------------------------------------------ a busca do mate

export class BuscaEstourou extends Error {}

export interface Busca {
  nos: number
  teto: number
  memo: Map<string, boolean>
}

/** Os lances que mais costumam dar certo primeiro: o xeque e a captura. */
function emOrdemDeTentar(tab: Tab, lado: number, lances: Lance[]): { lance: Lance; depois: Tab; xeque: boolean }[] {
  return lances
    .map((lance) => {
      const depois = aplicar(tab, lado, lance.de, lance.para, lance.promove)
      const xeque = emXeque(depois, lado, false)
      return { lance, depois, xeque, peso: (xeque ? 2 : 0) + ((tab[lance.para] ?? 0) !== 0 ? 1 : 0) }
    })
    .sort((a, b) => b.peso - a.peso)
}

/** As brancas jogam: há mate forçado em até `n` lances delas? */
function forcaMate(tab: Tab, lado: number, n: number, busca: Busca): boolean {
  const chave = `${n}|${tab.join(',')}`
  const pronto = busca.memo.get(chave)
  if (pronto !== undefined) return pronto
  const lances = lancesLegais(tab, lado, true)
  busca.nos += 1 + lances.length
  if (busca.nos > busca.teto) throw new BuscaEstourou()
  let achou = false
  for (const { depois, xeque } of emOrdemDeTentar(tab, lado, lances)) {
    if (n === 1 && !xeque) continue
    const respostas = lancesLegais(depois, lado, false)
    busca.nos += respostas.length
    if (busca.nos > busca.teto) throw new BuscaEstourou()
    if (respostas.length === 0) {
      if (xeque) achou = true
      if (achou) break
      continue
    }
    if (n === 1) continue
    if (respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para, r.promove), lado, n - 1, busca))) {
      achou = true
      break
    }
  }
  busca.memo.set(chave, achou)
  return achou
}

const mates = new Map<string, number | null | 'complexa'>()
export const MATES_MAX = 512

/** O mínimo de lances das brancas para o mate forçado (1 a `ate`); `null` = não há; `'complexa'` = a busca passou do teto. */
export function mateMinimoDoTab(tab: Tab, lado: number, ate: number, teto: number): number | null | 'complexa' {
  const chave = `${lado}|${ate}|${teto}|${tab.join(',')}`
  const pronto = mates.get(chave)
  if (pronto !== undefined) return pronto
  const busca: Busca = { nos: 0, teto, memo: new Map() }
  let resultado: number | null | 'complexa' = null
  try {
    for (let n = 1; n <= ate && resultado === null; n++) if (forcaMate(tab, lado, n, busca)) resultado = n
  } catch (erro) {
    if (!(erro instanceof BuscaEstourou)) throw erro
    resultado = 'complexa'
  }
  trabalhoDaUltima = busca.nos
  if (mates.size >= MATES_MAX) mates.clear()
  mates.set(chave, resultado)
  return resultado
}

/** O teto da conferência: o mesmo tempo para qualquer mate pedido (o 4 e o 5 só cabem em posição de poucas peças). */
export function tetoDaConferencia(_ate: number): number {
  return TETO_DA_CONFERENCIA
}

/** O trabalho da última busca (a medida do teto nos testes). */
let trabalhoDaUltima = 0
export function trabalhoDaUltimaBusca(): number {
  return trabalhoDaUltima
}

/** O que a busca precisa além das peças: as regras e o estado de agora (o roque e o en passant). */
export interface ExtrasDaMesa {
  regras?: RegrasDoXadrez
  /** Os direitos de roque de agora; ausente = os do começo (o rei e a torre nas casas de origem). */
  direitos?: number
  /** A casa do en passant de agora; ausente ou `null` = nenhuma. */
  enPassant?: number | null
}

export function tabDasExtras(pecas: readonly PecaDoXadrez[], lado: number, extras: ExtrasDaMesa | undefined): Tab {
  const tab = montar(pecas, lado, { regras: bitsDasRegras(extras?.regras), ep: extras?.enPassant ?? -1 })
  tab[lado * lado] = extras?.direitos ?? direitosIniciais(tab, lado)
  return tab
}

export function mateMinimo(pecas: readonly PecaDoXadrez[], lado: number, ate: number = MATE_MAX, extras?: ExtrasDaMesa): number | null | 'complexa' {
  return mateMinimoDoTab(tabDasExtras(pecas, lado, extras), lado, ate, tetoDaConferencia(ate))
}

/** Os primeiros lances das brancas que forçam o mate em `n` (o teste confere que a pronta tem um só). */
export function lancesQueForcamMate(pecas: readonly PecaDoXadrez[], lado: number, n: number, extras?: ExtrasDaMesa): Lance[] {
  const tab = tabDasExtras(pecas, lado, extras)
  const busca: Busca = { nos: 0, teto: Number.POSITIVE_INFINITY, memo: new Map() }
  return lancesLegais(tab, lado, true).filter((lance) => {
    const depois = aplicar(tab, lado, lance.de, lance.para, lance.promove)
    const respostas = lancesLegais(depois, lado, false)
    if (respostas.length === 0) return emXeque(depois, lado, false)
    return n > 1 && respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para, r.promove), lado, n - 1, busca))
  })
}

/** Os lances legais das pretas nestas peças (o teste e a busca das prontas). */
export function lancesDasPretas(pecas: readonly PecaDoXadrez[], lado: number, extras?: ExtrasDaMesa): Lance[] {
  return lancesLegais(tabDasExtras(pecas, lado, extras), lado, false)
}

/** A defesa das pretas: o lance que mais adia o mate (ou foge dele) na busca até `ate`; na dúvida, a captura. `null` = as pretas não têm lance. */
export function respostaDasPretas(tab: Tab, lado: number, ate: number): Lance | null {
  const respostas = lancesLegais(tab, lado, false).sort((a, b) => Number((tab[b.para] ?? 0) !== 0) - Number((tab[a.para] ?? 0) !== 0))
  if (respostas.length <= 1) return respostas[0] ?? null
  let melhor: Lance | null = null
  let maisLonge = -1
  // O teto repartido: a resposta inteira cabe no tempo de uma, qualquer que seja o número de lances.
  const teto = Math.floor(TETO_DA_RESPOSTA / respostas.length)
  for (const r of respostas) {
    const d = mateMinimoDoTab(aplicar(tab, lado, r.de, r.para, r.promove), lado, ate, teto)
    const distancia = typeof d === 'number' ? d : Number.POSITIVE_INFINITY
    if (distancia > maisLonge) {
      maisLonge = distancia
      melhor = r
      if (distancia === Number.POSITIVE_INFINITY) break
    }
  }
  return melhor
}

/** O lance das brancas que dá o mate no mínimo daqui (a busca, com uma memória só); `null` = nenhum (ou a busca passou do teto). */
export function melhorLanceDoMate(tab: Tab, lado: number, ate: number): Lance | null {
  const d = mateMinimoDoTab(tab, lado, ate, tetoDaConferencia(ate))
  if (typeof d !== 'number') return null
  const busca: Busca = { nos: 0, teto: tetoDaConferencia(ate), memo: new Map() }
  try {
    for (const { lance, depois, xeque } of emOrdemDeTentar(tab, lado, lancesLegais(tab, lado, true))) {
      const respostas = lancesLegais(depois, lado, false)
      if (respostas.length === 0) {
        if (xeque) return lance
        continue
      }
      if (d > 1 && respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para, r.promove), lado, d - 1, busca))) return lance
    }
  } catch (erro) {
    if (!(erro instanceof BuscaEstourou)) throw erro
  }
  return null
}

/** O mínimo e o lance que o dá, numa busca só (a memória vale para os dois). `null` = não há mate em até `ate`; o teto estourado sai como `BuscaEstourou`. */
export function mateNaBusca(tab: Tab, lado: number, ate: number, busca: Busca): { minimo: number; lance: Lance } | null {
  for (let n = 1; n <= ate; n++) {
    if (!forcaMate(tab, lado, n, busca)) continue
    for (const { lance, depois, xeque } of emOrdemDeTentar(tab, lado, lancesLegais(tab, lado, true))) {
      const respostas = lancesLegais(depois, lado, false)
      if (respostas.length === 0) {
        if (xeque) return { minimo: n, lance }
        continue
      }
      if (n > 1 && respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para, r.promove), lado, n - 1, busca))) return { minimo: n, lance }
    }
    return null
  }
  return null
}

// ------------------------------------------------------------------ a busca das marcas

export function marcasCheias(tab: Tab, marcas: readonly MarcaDoXadrez[]): boolean {
  return marcas.every((marca) => tab[marca.casa] === CODIGO[marca.tipo])
}

/** O lance branco nas marcas e, se elas andam e o lance não resolveu, o passo das sentinelas: o tabuleiro de depois e esse passo. */
export function lanceNasMarcas(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[], lance: Lance): { depois: Tab; final: Tab; passo: Lance | null } {
  const depois = aplicar(tab, lado, lance.de, lance.para, lance.promove)
  if ((regrasDo(tab, lado) & R_SENTINELAS) === 0 || marcasCheias(depois, marcas)) return { depois, final: depois, passo: null }
  const passo = passoDasSentinelas(depois, lado, marcas, lance.para)
  return { depois, final: passo === null ? depois : aplicar(depois, lado, passo.de, passo.para), passo }
}

/** O caminho mais curto das marcas: os lances brancos, em ordem; `null` = não chega; `'complexa'` = passou do teto. */
const caminhos = new Map<string, Lance[] | null | 'complexa'>()

export function caminhoNasMarcas(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[]): Lance[] | null | 'complexa' {
  const inicio = tab.join(',')
  const chave = `${lado}|${marcas.map((m) => `${m.casa}${m.tipo}`).join(',')}|${inicio}`
  const pronto = caminhos.get(chave)
  if (pronto !== undefined) return pronto
  // A busca em largura, guardando de onde cada arranjo veio, para refazer o caminho; o teto é de trabalho (os lances conferidos).
  const vindo = new Map<string, { pai: string; lance: Lance } | null>([[inicio, null]])
  let achou: string | null = marcasCheias(tab, marcas) ? inicio : null
  let estourou = false
  let trabalho = 0
  let fronteira: Tab[] = [tab]
  while (achou === null && !estourou && fronteira.length > 0) {
    const proxima: Tab[] = []
    for (const estado of fronteira) {
      const k0 = estado.join(',')
      const lances = lancesNasMarcas(estado, lado)
      trabalho += 1 + lances.length
      for (const lance of lances) {
        const { depois, final } = lanceNasMarcas(estado, lado, marcas, lance)
        const k = final.join(',')
        if (vindo.has(k)) continue
        vindo.set(k, { pai: k0, lance })
        if (marcasCheias(depois, marcas)) {
          achou = k
          break
        }
        proxima.push(final)
      }
      if (achou !== null) break
      if (trabalho > TETO_DAS_MARCAS) {
        estourou = true
        break
      }
    }
    fronteira = proxima
  }
  trabalhoDaUltima = trabalho
  let resultado: Lance[] | null | 'complexa' = estourou ? 'complexa' : null
  if (achou !== null) {
    const lances: Lance[] = []
    for (let passo = vindo.get(achou); passo !== null && passo !== undefined; passo = vindo.get(passo.pai)) lances.unshift(passo.lance)
    resultado = lances
  }
  if (caminhos.size >= MATES_MAX) caminhos.clear()
  caminhos.set(chave, resultado)
  return resultado
}

export function minimoNasMarcasDoTab(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[]): number | null | 'complexa' {
  const caminho = caminhoNasMarcas(tab, lado, marcas)
  return Array.isArray(caminho) ? caminho.length : caminho
}

/** A busca em largura das marcas: os lances mínimos até toda marca ter a sua peça; `null` = não chega; `'complexa'` = passou do teto. */
export function minimoNasMarcas(pecas: readonly PecaDoXadrez[], lado: number, marcas: readonly MarcaDoXadrez[], extras?: ExtrasDaMesa): number | null | 'complexa' {
  return minimoNasMarcasDoTab(tabDasExtras(pecas, lado, extras), lado, marcas)
}
