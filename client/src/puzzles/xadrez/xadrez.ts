/**
 * XADREZ COM REGRAS (29/11, 4ª leva): um problema de xadrez num tabuleiro
 * pequeno, de 4 a 8 casas de lado, montado pelo mestre. Dois objetivos:
 *
 *   mate    as brancas (o jogador) dão xeque-mate no rei preto; as pretas
 *           respondem sozinhas, com a defesa que mais adia o mate. A ficha diz
 *           o mínimo de lances (até 3) e recusa posição sem mate forçado.
 *   marcas  as peças brancas vão às casas marcadas (cada marca pede um tipo de
 *           peça); as pretas são sentinelas: não andam, não se capturam e
 *           guardam as casas que atacam (a branca não para numa casa guardada).
 *
 * As regras de cada peça são as do xadrez; para caber num tabuleiro pequeno, o
 * peão anda uma casa só (sem o passo duplo e sem en passant) e vira dama na
 * última fileira, e não há roque. As brancas sobem (a fileira 0 é a de cima). A
 * grade é contada por linhas: a casa `linha * lado + coluna`.
 *
 * Os tipos moram em `tipos.ts` (o contrato). Puro: sem React, sem rede.
 */
import type { AcabamentoDoXadrez, AcaoNoPuzzle, EstadoDoXadrez, MarcaDoXadrez, ObjetivoDoXadrez, PecaDoXadrez, ProgressoDoPuzzle, Puzzle, QuemMexe, TipoDaPeca, XadrezDoPuzzle, XadrezNaVista, XadrezNoProgresso } from '../tipos'
import { POSICOES_PRONTAS, type PosicaoPronta } from './prontas'

export const LADO_DO_XADREZ_MIN = 4
export const LADO_DO_XADREZ_MAX = 8
export const TIPOS_DA_PECA: readonly TipoDaPeca[] = ['rei', 'dama', 'torre', 'bispo', 'cavalo', 'peao']
export const OBJETIVOS_DO_XADREZ: readonly ObjetivoDoXadrez[] = ['mate', 'marcas']
export const ACABAMENTOS_DO_XADREZ: readonly AcabamentoDoXadrez[] = ['nogueira', 'pedra']
export const ESTADOS_DO_XADREZ: readonly EstadoDoXadrez[] = ['jogando', 'resolvido', 'escapou', 'afogado', 'perdeu']
/** O mate mais longo que a busca confere, em lances das brancas. */
export const MATE_MAX = 3
/** Quantas peças brancas andam nas marcas (a busca em largura cresce rápido com elas). */
export const BRANCAS_NAS_MARCAS_MAX = 3
export const MARCAS_DO_XADREZ_MAX = 3
export const PECAS_DO_XADREZ_MAX = 12
/** O teto dos lances contados (o leitor corta o que passar). */
export const LANCES_MAX = 99_999
const CASTIGO_A_CADA_MAX = 99
/** Os tetos da busca: a conferência da posição (editor e host), a resposta das pretas e a de "ainda dá mate?". Passou, é "complexa". */
const TETO_DA_CONFERENCIA = 40_000
const TETO_DA_RESPOSTA = 6_000
const TETO_DO_AINDA = 8_000
const ESTADOS_DAS_MARCAS_MAX = 40_000

export const NOME_DO_XADREZ = 'Xadrez com regras'
export const NOME_DO_OBJETIVO: Readonly<Record<ObjetivoDoXadrez, string>> = { mate: 'Xeque-mate', marcas: 'Levar às marcas' }
export const NOME_DO_ACABAMENTO: Readonly<Record<AcabamentoDoXadrez, string>> = { nogueira: 'Nogueira e buxo', pedra: 'Ônix e alabastro' }
export const NOME_DA_PECA: Readonly<Record<TipoDaPeca, string>> = { rei: 'rei', dama: 'dama', torre: 'torre', bispo: 'bispo', cavalo: 'cavalo', peao: 'peão' }
const FEMININAS: ReadonlySet<TipoDaPeca> = new Set(['dama', 'torre'])

/** "o cavalo", "a torre". */
export function comArtigo(tipo: TipoDaPeca): string {
  return `${FEMININAS.has(tipo) ? 'a' : 'o'} ${NOME_DA_PECA[tipo]}`
}

/** "cavalo branco", "torre preta". */
export function nomeDaPeca(peca: Pick<PecaDoXadrez, 'tipo' | 'cor'>): string {
  const feminina = FEMININAS.has(peca.tipo)
  return `${NOME_DA_PECA[peca.tipo]} ${peca.cor === 'branca' ? (feminina ? 'branca' : 'branco') : feminina ? 'preta' : 'preto'}`
}

/** A casa no jeito do xadrez: a coluna em letra e a fileira contada de baixo ("b3"). */
export function nomeDaCasa(casa: number, lado: number): string {
  return `${'abcdefgh'[casa % lado] ?? '?'}${lado - Math.floor(casa / lado)}`
}

type AcaoDeLance = Extract<AcaoNoPuzzle, { tipo: 'lance' }>

// ------------------------------------------------------------------ o tabuleiro em números (rápido para a busca)

/** 0 = vazia; > 0 = branca; < 0 = preta. O valor é o código da peça. */
type Tab = number[]
const CODIGO: Readonly<Record<TipoDaPeca, number>> = { rei: 1, dama: 2, torre: 3, bispo: 4, cavalo: 5, peao: 6 }
const DO_CODIGO: readonly TipoDaPeca[] = ['rei', 'rei', 'dama', 'torre', 'bispo', 'cavalo', 'peao']
const RETAS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]]
const DIAGONAIS: readonly (readonly [number, number])[] = [[1, -1], [1, 1], [-1, 1], [-1, -1]]
const TODAS: readonly (readonly [number, number])[] = [...RETAS, ...DIAGONAIS]
const SALTOS: readonly (readonly [number, number])[] = [[1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]]

export interface Lance {
  de: number
  para: number
}

function montar(pecas: readonly PecaDoXadrez[], lado: number): Tab {
  const tab: Tab = new Array<number>(lado * lado).fill(0)
  for (const peca of pecas) tab[peca.casa] = peca.cor === 'branca' ? CODIGO[peca.tipo] : -CODIGO[peca.tipo]
  return tab
}

function desmontar(tab: Tab): PecaDoXadrez[] {
  const pecas: PecaDoXadrez[] = []
  tab.forEach((v, casa) => {
    if (v !== 0) pecas.push({ casa, cor: v > 0 ? 'branca' : 'preta', tipo: DO_CODIGO[Math.abs(v)] ?? 'peao' })
  })
  return pecas
}

/** Para onde a peça da casa anda, pelas regras dela (sem olhar o próprio rei). `capturar` = falso nas marcas, onde ninguém captura. */
function destinos(tab: Tab, lado: number, casa: number, capturar: boolean): number[] {
  const v = tab[casa] ?? 0
  if (v === 0) return []
  const branca = v > 0
  const tipo = Math.abs(v)
  const x0 = casa % lado
  const y0 = (casa - x0) / lado
  const saida: number[] = []
  // Devolve se a casa estava vazia (a peça que corre continua).
  const tenta = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= lado || y >= lado) return false
    const c = y * lado + x
    const w = tab[c] ?? 0
    if (w === 0) {
      saida.push(c)
      return true
    }
    if (capturar && w > 0 !== branca) saida.push(c)
    return false
  }
  if (tipo === 1) for (const [dx, dy] of TODAS) tenta(x0 + dx, y0 + dy)
  else if (tipo === 5) for (const [dx, dy] of SALTOS) tenta(x0 + dx, y0 + dy)
  else if (tipo === 6) {
    const y = y0 + (branca ? -1 : 1)
    if (y >= 0 && y < lado) {
      if ((tab[y * lado + x0] ?? 0) === 0) saida.push(y * lado + x0)
      if (capturar) {
        for (const x of [x0 - 1, x0 + 1]) {
          const w = x >= 0 && x < lado ? (tab[y * lado + x] ?? 0) : 0
          if (w !== 0 && w > 0 !== branca) saida.push(y * lado + x)
        }
      }
    }
  } else {
    const direcoes = tipo === 2 ? TODAS : tipo === 3 ? RETAS : DIAGONAIS
    for (const [dx, dy] of direcoes) {
      let x = x0 + dx
      let y = y0 + dy
      while (tenta(x, y)) {
        x += dx
        y += dy
      }
    }
  }
  return saida
}

/** A casa está atacada pelas peças de uma cor (as peças no caminho tapam). */
function atacada(tab: Tab, lado: number, casa: number, porBrancas: boolean): boolean {
  const x0 = casa % lado
  const y0 = (casa - x0) / lado
  const em = (x: number, y: number): number => (x >= 0 && y >= 0 && x < lado && y < lado ? (tab[y * lado + x] ?? 0) : 0)
  const eDela = (v: number, codigo: number) => v !== 0 && v > 0 === porBrancas && Math.abs(v) === codigo
  for (const [dx, dy] of SALTOS) if (eDela(em(x0 + dx, y0 + dy), 5)) return true
  for (const [dx, dy] of TODAS) if (eDela(em(x0 + dx, y0 + dy), 1)) return true
  // O peão branco ataca para cima: quem ataca esta casa está na fileira de baixo dela.
  const yDoPeao = porBrancas ? y0 + 1 : y0 - 1
  if (eDela(em(x0 - 1, yDoPeao), 6) || eDela(em(x0 + 1, yDoPeao), 6)) return true
  for (const [direcoes, outra] of [[RETAS, 3], [DIAGONAIS, 4]] as const) {
    for (const [dx, dy] of direcoes) {
      let x = x0 + dx
      let y = y0 + dy
      while (x >= 0 && y >= 0 && x < lado && y < lado) {
        const v = tab[y * lado + x] ?? 0
        if (v !== 0) {
          if (eDela(v, 2) || eDela(v, outra)) return true
          break
        }
        x += dx
        y += dy
      }
    }
  }
  return false
}

function emXeque(tab: Tab, lado: number, brancas: boolean): boolean {
  const rei = tab.indexOf(brancas ? 1 : -1)
  return rei >= 0 && atacada(tab, lado, rei, !brancas)
}

/** O lance feito: a peça sai de `de` e fica em `para` (o peão que chega ao fim vira dama). */
function aplicar(tab: Tab, lado: number, de: number, para: number): Tab {
  const t = tab.slice()
  let v = t[de] ?? 0
  t[de] = 0
  const fileira = Math.floor(para / lado)
  if (v === 6 && fileira === 0) v = 2
  if (v === -6 && fileira === lado - 1) v = -2
  t[para] = v
  return t
}

/** Os lances de uma cor que não deixam o próprio rei em xeque (e nunca capturam um rei). */
function lancesLegais(tab: Tab, lado: number, brancas: boolean): Lance[] {
  const saida: Lance[] = []
  for (let de = 0; de < tab.length; de++) {
    const v = tab[de] ?? 0
    if (v === 0 || v > 0 !== brancas) continue
    for (const para of destinos(tab, lado, de, true)) {
      if (Math.abs(tab[para] ?? 0) === 1) continue
      if (!emXeque(aplicar(tab, lado, de, para), lado, brancas)) saida.push({ de, para })
    }
  }
  return saida
}

/** Nas marcas: a peça branca anda sem capturar e não para numa casa que uma sentinela ataca. */
function lancesNasMarcas(tab: Tab, lado: number): Lance[] {
  const saida: Lance[] = []
  for (let de = 0; de < tab.length; de++) {
    if ((tab[de] ?? 0) <= 0) continue
    for (const para of destinos(tab, lado, de, false)) if (!atacada(aplicar(tab, lado, de, para), lado, para, false)) saida.push({ de, para })
  }
  return saida
}

// ------------------------------------------------------------------ a busca do mate

class BuscaEstourou extends Error {}

interface Busca {
  nos: number
  teto: number
  memo: Map<string, boolean>
}

/** Os lances que mais costumam dar certo primeiro: o xeque e a captura. */
function emOrdemDeTentar(tab: Tab, lado: number, lances: Lance[]): { lance: Lance; depois: Tab; xeque: boolean }[] {
  return lances
    .map((lance) => {
      const depois = aplicar(tab, lado, lance.de, lance.para)
      const xeque = emXeque(depois, lado, false)
      return { lance, depois, xeque, peso: (xeque ? 2 : 0) + ((tab[lance.para] ?? 0) !== 0 ? 1 : 0) }
    })
    .sort((a, b) => b.peso - a.peso)
}

/** As brancas jogam: há mate forçado em até `n` lances delas? */
function forcaMate(tab: Tab, lado: number, n: number, busca: Busca): boolean {
  busca.nos += 1
  if (busca.nos > busca.teto) throw new BuscaEstourou()
  const chave = `${n}|${tab.join(',')}`
  const pronto = busca.memo.get(chave)
  if (pronto !== undefined) return pronto
  let achou = false
  for (const { depois, xeque } of emOrdemDeTentar(tab, lado, lancesLegais(tab, lado, true))) {
    if (n === 1 && !xeque) continue
    const respostas = lancesLegais(depois, lado, false)
    if (respostas.length === 0) {
      if (xeque) achou = true
      if (achou) break
      continue
    }
    if (n === 1) continue
    if (respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para), lado, n - 1, busca))) {
      achou = true
      break
    }
  }
  busca.memo.set(chave, achou)
  return achou
}

const mates = new Map<string, number | null | 'complexa'>()
const MATES_MAX = 512

/** O mínimo de lances das brancas para o mate forçado (1 a `ate`); `null` = não há; `'complexa'` = a busca passou do teto. */
function mateMinimoDoTab(tab: Tab, lado: number, ate: number, teto: number): number | null | 'complexa' {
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
  if (mates.size >= MATES_MAX) mates.clear()
  mates.set(chave, resultado)
  return resultado
}

export function mateMinimo(pecas: readonly PecaDoXadrez[], lado: number, ate: number = MATE_MAX): number | null | 'complexa' {
  return mateMinimoDoTab(montar(pecas, lado), lado, ate, TETO_DA_CONFERENCIA)
}

/** Os primeiros lances das brancas que forçam o mate em `n` (o teste confere que a pronta tem um só). */
export function lancesQueForcamMate(pecas: readonly PecaDoXadrez[], lado: number, n: number): Lance[] {
  const tab = montar(pecas, lado)
  const busca: Busca = { nos: 0, teto: Number.POSITIVE_INFINITY, memo: new Map() }
  return lancesLegais(tab, lado, true).filter((lance) => {
    const depois = aplicar(tab, lado, lance.de, lance.para)
    const respostas = lancesLegais(depois, lado, false)
    if (respostas.length === 0) return emXeque(depois, lado, false)
    return n > 1 && respostas.every((r) => forcaMate(aplicar(depois, lado, r.de, r.para), lado, n - 1, busca))
  })
}

/** Os lances legais das pretas nestas peças (o teste e a busca das prontas). */
export function lancesDasPretas(pecas: readonly PecaDoXadrez[], lado: number): Lance[] {
  return lancesLegais(montar(pecas, lado), lado, false)
}

/** A defesa das pretas: o lance que mais adia o mate (ou foge dele) na busca até `ate`; na dúvida, a captura. `null` = as pretas não têm lance. */
function respostaDasPretas(tab: Tab, lado: number, ate: number): Lance | null {
  const respostas = lancesLegais(tab, lado, false).sort((a, b) => Number((tab[b.para] ?? 0) !== 0) - Number((tab[a.para] ?? 0) !== 0))
  if (respostas.length <= 1) return respostas[0] ?? null
  let melhor: Lance | null = null
  let maisLonge = -1
  for (const r of respostas) {
    const d = mateMinimoDoTab(aplicar(tab, lado, r.de, r.para), lado, ate, TETO_DA_RESPOSTA)
    const distancia = typeof d === 'number' ? d : Number.POSITIVE_INFINITY
    if (distancia > maisLonge) {
      maisLonge = distancia
      melhor = r
      if (distancia === Number.POSITIVE_INFINITY) break
    }
  }
  return melhor
}

// ------------------------------------------------------------------ a busca das marcas

function marcasCheias(tab: Tab, marcas: readonly MarcaDoXadrez[]): boolean {
  return marcas.every((marca) => tab[marca.casa] === CODIGO[marca.tipo])
}

/** O caminho mais curto das marcas: os lances, em ordem; `null` = não chega; `'complexa'` = passou do teto. */
const caminhos = new Map<string, Lance[] | null | 'complexa'>()

function caminhoNasMarcas(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[]): Lance[] | null | 'complexa' {
  const inicio = tab.join(',')
  const chave = `${lado}|${marcas.map((m) => `${m.casa}${m.tipo}`).join(',')}|${inicio}`
  const pronto = caminhos.get(chave)
  if (pronto !== undefined) return pronto
  // A busca em largura, guardando de onde cada arranjo veio, para refazer o caminho.
  const vindo = new Map<string, { pai: string; lance: Lance } | null>([[inicio, null]])
  let achou: string | null = marcasCheias(tab, marcas) ? inicio : null
  let estourou = false
  let fronteira: Tab[] = [tab]
  while (achou === null && !estourou && fronteira.length > 0) {
    const proxima: Tab[] = []
    for (const estado of fronteira) {
      const k0 = estado.join(',')
      for (const lance of lancesNasMarcas(estado, lado)) {
        const depois = aplicar(estado, lado, lance.de, lance.para)
        const k = depois.join(',')
        if (vindo.has(k)) continue
        vindo.set(k, { pai: k0, lance })
        if (marcasCheias(depois, marcas)) {
          achou = k
          break
        }
        proxima.push(depois)
      }
      if (achou !== null) break
      if (vindo.size > ESTADOS_DAS_MARCAS_MAX) {
        estourou = true
        break
      }
    }
    fronteira = proxima
  }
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

/** A busca em largura das marcas: os lances mínimos até toda marca ter a sua peça; `null` = não chega; `'complexa'` = passou do teto. */
function minimoNasMarcasDoTab(tab: Tab, lado: number, marcas: readonly MarcaDoXadrez[]): number | null | 'complexa' {
  const caminho = caminhoNasMarcas(tab, lado, marcas)
  return Array.isArray(caminho) ? caminho.length : caminho
}

export function minimoNasMarcas(pecas: readonly PecaDoXadrez[], lado: number, marcas: readonly MarcaDoXadrez[]): number | null | 'complexa' {
  return minimoNasMarcasDoTab(montar(pecas, lado), lado, marcas)
}

// ------------------------------------------------------------------ a leitura (o `futuro` é entrada hostil)

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function umDaLista<T extends string>(lista: readonly T[], valor: unknown): T | undefined {
  return lista.find((item) => item === valor)
}

function inteiroEntre(valor: unknown, min: number, max: number, padrao: number): number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max ? valor : padrao
}

/** As peças guardadas, uma por casa (a primeira fica), dentro do tabuleiro. */
export function lerPecas(valor: unknown, lado: number): PecaDoXadrez[] {
  if (!Array.isArray(valor)) return []
  const ocupadas = new Set<number>()
  const pecas: PecaDoXadrez[] = []
  for (const bruta of valor) {
    if (!isRecord(bruta) || pecas.length >= PECAS_DO_XADREZ_MAX) continue
    const casa = inteiroEntre(bruta.casa, 0, lado * lado - 1, -1)
    const tipo = umDaLista(TIPOS_DA_PECA, bruta.tipo)
    const cor = bruta.cor === 'branca' || bruta.cor === 'preta' ? bruta.cor : undefined
    if (casa < 0 || tipo === undefined || cor === undefined || ocupadas.has(casa)) continue
    ocupadas.add(casa)
    pecas.push({ casa, cor, tipo })
  }
  return pecas.sort((a, b) => a.casa - b.casa)
}

function lerMarcas(valor: unknown, lado: number): MarcaDoXadrez[] {
  if (!Array.isArray(valor)) return []
  const ocupadas = new Set<number>()
  const marcas: MarcaDoXadrez[] = []
  for (const bruta of valor) {
    if (!isRecord(bruta) || marcas.length >= MARCAS_DO_XADREZ_MAX) continue
    const casa = inteiroEntre(bruta.casa, 0, lado * lado - 1, -1)
    const tipo = umDaLista(TIPOS_DA_PECA, bruta.tipo)
    if (casa < 0 || tipo === undefined || ocupadas.has(casa)) continue
    ocupadas.add(casa)
    marcas.push({ casa, tipo })
  }
  return marcas.sort((a, b) => a.casa - b.casa)
}

/** O tabuleiro guardado, campo a campo (campo torto vira o padrão). `null` = não é xadrez. */
export function lerXadrez(valor: unknown): XadrezDoPuzzle | null {
  if (!isRecord(valor) || valor.tipo !== 'xadrez') return null
  const lado = inteiroEntre(valor.lado, LADO_DO_XADREZ_MIN, LADO_DO_XADREZ_MAX, 6)
  const castigoACada = inteiroEntre(valor.castigoACada, 1, CASTIGO_A_CADA_MAX, 0)
  const pronta = typeof valor.pronta === 'string' && POSICOES_PRONTAS.some((p) => p.id === valor.pronta) ? valor.pronta : undefined
  return {
    tipo: 'xadrez',
    lado,
    objetivo: umDaLista(OBJETIVOS_DO_XADREZ, valor.objetivo) ?? 'mate',
    pecas: lerPecas(valor.pecas, lado),
    marcas: lerMarcas(valor.marcas, lado),
    acabamento: umDaLista(ACABAMENTOS_DO_XADREZ, valor.acabamento) ?? 'nogueira',
    ...(pronta !== undefined ? { pronta } : {}),
    ...(castigoACada > 0 ? { castigoACada } : {}),
  }
}

/** O xadrez do puzzle; `null` = é outra mecânica. */
export function xadrezDoPuzzle(puzzle: Pick<Puzzle, 'futuro'>): XadrezDoPuzzle | null {
  const futuro = puzzle.futuro
  if (futuro === undefined || futuro.tipo !== 'xadrez') return null
  return lerXadrez(futuro)
}

/** O xadrez de uma posição pronta (o padrão do editor: o mate em 2 da Escada). */
export function xadrezDaPronta(pronta: PosicaoPronta, acabamento: AcabamentoDoXadrez = 'nogueira'): XadrezDoPuzzle {
  return { tipo: 'xadrez', lado: pronta.lado, objetivo: pronta.objetivo, pecas: pronta.pecas.map((p) => ({ ...p })), marcas: pronta.marcas.map((m) => ({ ...m })), acabamento, pronta: pronta.id }
}

export function prontaPorId(id: string | undefined): PosicaoPronta | undefined {
  return POSICOES_PRONTAS.find((p) => p.id === id)
}

export function xadrezPadrao(): XadrezDoPuzzle {
  return xadrezDaPronta(POSICOES_PRONTAS[0] as PosicaoPronta)
}

// ------------------------------------------------------------------ a conferência da posição

export type Conferencia = { valida: true; minimo: number } | { valida: false; motivo: string }

/** Uma posição montada (a do mestre ou uma pronta): o tamanho, o objetivo, as peças e as marcas. */
export interface PosicaoMontada {
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: readonly PecaDoXadrez[]
  marcas: readonly MarcaDoXadrez[]
}

/** A posição presta? O mínimo de lances, ou por que não (o texto da ficha). */
export function conferirPosicao(posicao: PosicaoMontada): Conferencia {
  const { lado, pecas } = posicao
  const conta = (cor: PecaDoXadrez['cor'], tipo?: TipoDaPeca) => pecas.filter((p) => p.cor === cor && (tipo === undefined || p.tipo === tipo)).length
  if (pecas.some((p) => p.tipo === 'peao' && ((p.cor === 'branca' && p.casa < lado) || (p.cor === 'preta' && p.casa >= lado * (lado - 1))))) return { valida: false, motivo: 'Há um peão na última fileira: ali ele já seria dama.' }
  const tab = montar(pecas, lado)
  if (posicao.objetivo === 'mate') {
    if (conta('preta', 'rei') !== 1) return { valida: false, motivo: conta('preta', 'rei') === 0 ? 'Falta o rei preto: é nele que se dá o mate.' : 'Só cabe um rei preto.' }
    if (conta('branca', 'rei') > 1) return { valida: false, motivo: 'Só cabe um rei branco.' }
    if (conta('branca') === 0) return { valida: false, motivo: 'Ponha as peças brancas, as do jogador.' }
    if (emXeque(tab, lado, false)) return { valida: false, motivo: 'O rei preto já começa em xeque: as brancas o capturariam.' }
    if (lancesLegais(tab, lado, true).length === 0) return { valida: false, motivo: 'As brancas não têm lance nesta posição.' }
    const minimo = mateMinimoDoTab(tab, lado, MATE_MAX, TETO_DA_CONFERENCIA)
    if (minimo === 'complexa') return { valida: false, motivo: 'Posição complexa demais para a busca conferir: tire algumas peças.' }
    if (minimo === null) return { valida: false, motivo: `Não há mate forçado em até ${MATE_MAX} lances.` }
    return { valida: true, minimo }
  }
  const brancas = conta('branca')
  if (brancas === 0) return { valida: false, motivo: 'Ponha uma peça branca para levar às marcas.' }
  if (brancas > BRANCAS_NAS_MARCAS_MAX) return { valida: false, motivo: `No máximo ${BRANCAS_NAS_MARCAS_MAX} peças brancas andam nas marcas.` }
  if (posicao.marcas.length === 0) return { valida: false, motivo: 'Ponha ao menos uma marca no tabuleiro.' }
  if (posicao.marcas.some((m) => (tab[m.casa] ?? 0) < 0)) return { valida: false, motivo: 'Há uma marca debaixo de uma sentinela preta.' }
  if (TIPOS_DA_PECA.some((tipo) => posicao.marcas.filter((m) => m.tipo === tipo).length > conta('branca', tipo))) return { valida: false, motivo: 'Cada marca pede uma peça branca do tipo dela, e falta peça.' }
  const minimo = minimoNasMarcasDoTab(tab, lado, posicao.marcas)
  if (minimo === 0) return { valida: false, motivo: 'As peças já começam nas marcas.' }
  if (minimo === 'complexa') return { valida: false, motivo: 'Posição complexa demais para a busca conferir: tire algumas peças.' }
  if (minimo === null) return { valida: false, motivo: 'Por essas regras as peças não chegam às marcas.' }
  return { valida: true, minimo }
}

/** A posição que o jogo usa: a do mestre, se presta; senão, a primeira pronta do mesmo objetivo. */
export interface PosicaoDoJogo {
  lado: number
  objetivo: ObjetivoDoXadrez
  pecas: PecaDoXadrez[]
  marcas: MarcaDoXadrez[]
  minimo: number
  /** Ausente = a do mestre; presente = a dele não presta e o jogo usa esta pronta. */
  trocadaPor?: PosicaoPronta
}

const posicoes = new Map<string, PosicaoDoJogo>()

function chaveDaPosicao(posicao: PosicaoMontada): string {
  const pecas = posicao.pecas.map((p) => `${p.casa}${p.cor[0]}${p.tipo}`).join(',')
  const marcas = posicao.objetivo === 'marcas' ? posicao.marcas.map((m) => `${m.casa}${m.tipo}`).join(',') : ''
  return `${posicao.lado}|${posicao.objetivo}|${pecas}|${marcas}`
}

export function posicaoDoJogo(xadrez: XadrezDoPuzzle): PosicaoDoJogo {
  const chave = chaveDaPosicao(xadrez)
  const pronta = posicoes.get(chave)
  if (pronta !== undefined) return pronta
  const conferida = conferirPosicao(xadrez)
  let posicao: PosicaoDoJogo
  if (conferida.valida) posicao = { lado: xadrez.lado, objetivo: xadrez.objetivo, pecas: xadrez.pecas.map((p) => ({ ...p })), marcas: xadrez.objetivo === 'marcas' ? xadrez.marcas.map((m) => ({ ...m })) : [], minimo: conferida.minimo }
  else {
    const reserva = POSICOES_PRONTAS.find((p) => p.objetivo === xadrez.objetivo) ?? (POSICOES_PRONTAS[0] as PosicaoPronta)
    const daReserva = conferirPosicao(reserva)
    posicao = { lado: reserva.lado, objetivo: reserva.objetivo, pecas: reserva.pecas.map((p) => ({ ...p })), marcas: reserva.marcas.map((m) => ({ ...m })), minimo: daReserva.valida ? daReserva.minimo : 1, trocadaPor: reserva }
  }
  if (posicoes.size >= MATES_MAX) posicoes.clear()
  posicoes.set(chave, posicao)
  return posicao
}

/** O que muda o tabuleiro: quando o mestre troca a posição, a partida volta ao começo. */
export function formaDoTabuleiro(xadrez: XadrezDoPuzzle): string {
  return chaveDaPosicao(posicaoDoJogo(xadrez))
}

// ------------------------------------------------------------------ o jogo

/** As peças de agora: as guardadas, se a posição é a mesma; senão, o começo. */
export function pecasNoProgresso(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): PecaDoXadrez[] {
  const posicao = posicaoDoJogo(xadrez)
  if (progresso !== undefined && progresso.posicao === formaDoTabuleiro(xadrez)) return lerPecas(progresso.pecas, posicao.lado)
  return posicao.pecas.map((p) => ({ ...p }))
}

function lancesNoProgresso(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): number {
  return progresso?.posicao === formaDoTabuleiro(xadrez) ? progresso.lances : 0
}

/** Como a partida está, com as brancas na vez: resolvida, seguindo, sem mate em vista, afogada ou perdida. */
export function estadoDoTabuleiro(pecas: readonly PecaDoXadrez[], posicao: Pick<PosicaoDoJogo, 'lado' | 'objetivo' | 'marcas' | 'minimo'>): EstadoDoXadrez {
  const { lado } = posicao
  const tab = montar(pecas, lado)
  if (posicao.objetivo === 'marcas') {
    if (marcasCheias(tab, posicao.marcas)) return 'resolvido'
    return minimoNasMarcasDoTab(tab, lado, posicao.marcas) === null ? 'escapou' : 'jogando'
  }
  if (tab.indexOf(-1) < 0) return 'perdeu'
  const pretasNaVez = lancesLegais(tab, lado, false)
  if (emXeque(tab, lado, false)) return pretasNaVez.length === 0 ? 'resolvido' : 'jogando'
  const brancasNaVez = lancesLegais(tab, lado, true)
  if (brancasNaVez.length === 0) return emXeque(tab, lado, true) ? 'perdeu' : 'afogado'
  // Sem mate forçado em até 3 daqui (ainda dá para ganhar com mais lances do que o mínimo, se o lance errado deixou).
  return mateMinimoDoTab(tab, lado, MATE_MAX, TETO_DO_AINDA) === null ? 'escapou' : 'jogando'
}

/** Para onde a peça branca da casa pode ir agora (a tela mostra os pontos; o host confere de novo). */
export function destinosDaPeca(pecas: readonly PecaDoXadrez[], posicao: Pick<PosicaoDoJogo, 'lado' | 'objetivo'>, casa: number): number[] {
  const tab = montar(pecas, posicao.lado)
  if ((tab[casa] ?? 0) <= 0) return []
  const lances = posicao.objetivo === 'mate' ? lancesLegais(tab, posicao.lado, true) : lancesNasMarcas(tab, posicao.lado)
  return lances.filter((l) => l.de === casa).map((l) => l.para)
}

/** Nas marcas: o lance que a regra da peça permite, mas cai numa casa guardada (a tela explica por quê). */
export function casaGuardada(pecas: readonly PecaDoXadrez[], posicao: Pick<PosicaoDoJogo, 'lado' | 'objetivo'>, de: number, para: number): boolean {
  if (posicao.objetivo !== 'marcas') return false
  const tab = montar(pecas, posicao.lado)
  return (tab[de] ?? 0) > 0 && destinos(tab, posicao.lado, de, false).includes(para) && atacada(aplicar(tab, posicao.lado, de, para), posicao.lado, para, false)
}

/** As casas que as sentinelas guardam agora (a tela as hachura nas marcas). */
export function casasGuardadas(pecas: readonly PecaDoXadrez[], lado: number): number[] {
  const tab = montar(pecas, lado)
  return tab.flatMap((v, casa) => (v === 0 && atacada(tab, lado, casa, false) ? [casa] : []))
}

/** Só o lance do jogador aplicado (a previsão da tela, antes da resposta das pretas). */
export function pecasDepoisDoLance(pecas: readonly PecaDoXadrez[], lado: number, lance: Lance): PecaDoXadrez[] {
  return desmontar(aplicar(montar(pecas, lado), lado, lance.de, lance.para))
}

/** O rei de uma cor está em xeque nestas peças. */
export function reiEmXeque(pecas: readonly PecaDoXadrez[], lado: number, cor: PecaDoXadrez['cor']): boolean {
  return emXeque(montar(pecas, lado), lado, cor === 'branca')
}

/**
 * O jogador fez um lance: o progresso novo (com a resposta das pretas, no mate),
 * `'ilegal'` (a peça não anda assim, ou deixaria o próprio rei em xeque),
 * `'guardada'` (nas marcas, a casa está guardada), `'parada'` (a partida
 * acabou sem mate: só o Recomeçar) ou `'mudou'` (não há peça branca ali).
 */
export function aplicarLance(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle, acao: AcaoDeLance, quem?: QuemMexe): XadrezNoProgresso | 'ilegal' | 'guardada' | 'parada' | 'mudou' {
  const posicao = posicaoDoJogo(xadrez)
  const { lado } = posicao
  const antes = pecasNoProgresso(progresso, xadrez)
  const tab = montar(antes, lado)
  if ((tab[acao.de] ?? 0) <= 0) return 'mudou'
  const estado = estadoDoTabuleiro(antes, posicao)
  if (estado === 'afogado' || estado === 'perdeu' || estado === 'resolvido') return 'parada'
  if (!destinosDaPeca(antes, posicao, acao.de).includes(acao.para)) return casaGuardada(antes, posicao, acao.de, acao.para) ? 'guardada' : 'ilegal'
  const depois = aplicar(tab, lado, acao.de, acao.para)
  let final = depois
  let resposta: Lance | null = null
  if (posicao.objetivo === 'mate') {
    resposta = respostaDasPretas(depois, lado, Math.max(1, Math.min(MATE_MAX, posicao.minimo)))
    if (resposta !== null) final = aplicar(depois, lado, resposta.de, resposta.para)
  }
  return {
    posicao: formaDoTabuleiro(xadrez),
    pecas: desmontar(final),
    lances: Math.min(LANCES_MAX, lancesNoProgresso(progresso, xadrez) + 1),
    ...(quem !== undefined ? { ultima: { de: acao.de, para: acao.para, por: quem, ...(resposta !== null ? { resposta: { de: resposta.de, para: resposta.para }, antes: desmontar(depois) } : {}) } } : {}),
  }
}

/** O lance resolve o puzzle (o mate dado, ou toda marca com a sua peça). */
export function xadrezResolvido(progresso: XadrezNoProgresso, xadrez: XadrezDoPuzzle): boolean {
  return estadoDoTabuleiro(pecasNoProgresso(progresso, xadrez), posicaoDoJogo(xadrez)) === 'resolvido'
}

/** O Recomeçar: as peças como estavam (os lances continuam contando). `null` = já está no começo. */
export function recomecarOTabuleiro(progresso: XadrezNoProgresso | undefined, xadrez: XadrezDoPuzzle): XadrezNoProgresso | null {
  const posicao = posicaoDoJogo(xadrez)
  if (chaveDaPosicao({ ...posicao, pecas: pecasNoProgresso(progresso, xadrez) }) === chaveDaPosicao(posicao)) return null
  return { posicao: formaDoTabuleiro(xadrez), pecas: posicao.pecas.map((p) => ({ ...p })), lances: lancesNoProgresso(progresso, xadrez) }
}

/**
 * A linha que resolve, lance a lance das brancas, com as pretas respondendo
 * pela defesa do motor (o Ver resolvido do editor, a vitrine e o robô). Vazia =
 * não achou (nunca numa posição que a conferência aceitou).
 */
export function linhaQueResolve(xadrez: XadrezDoPuzzle, progresso?: XadrezNoProgresso): Lance[] {
  const posicao = posicaoDoJogo(xadrez)
  if (posicao.objetivo === 'marcas') {
    // Nas marcas ninguém responde: a linha é o caminho da busca em largura, de uma vez.
    const caminho = caminhoNasMarcas(montar(pecasNoProgresso(progresso, xadrez), posicao.lado), posicao.lado, posicao.marcas)
    return Array.isArray(caminho) ? caminho : []
  }
  const linha: Lance[] = []
  let atual = progresso
  for (let i = 0; i < posicao.minimo + MATE_MAX + 8; i++) {
    const pecas = pecasNoProgresso(atual, xadrez)
    if (estadoDoTabuleiro(pecas, posicao) === 'resolvido') return linha
    const lance = melhorLance(pecas, posicao)
    if (lance === null) return []
    linha.push(lance)
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') return []
    atual = feito
  }
  return []
}

/** O lance das brancas que mais encurta o caminho daqui (a busca). `null` = nenhum. */
export function melhorLance(pecas: readonly PecaDoXadrez[], posicao: Pick<PosicaoDoJogo, 'lado' | 'objetivo' | 'marcas'>): Lance | null {
  const { lado } = posicao
  const tab = montar(pecas, lado)
  let melhor: Lance | null = null
  let menor = Number.POSITIVE_INFINITY
  if (posicao.objetivo === 'marcas') {
    const caminho = caminhoNasMarcas(tab, lado, posicao.marcas)
    return Array.isArray(caminho) ? (caminho[0] ?? null) : null
  }
  for (const { lance, depois, xeque } of emOrdemDeTentar(tab, lado, lancesLegais(tab, lado, true))) {
    const respostas = lancesLegais(depois, lado, false)
    if (respostas.length === 0) {
      if (xeque) return lance
      continue
    }
    // O pior caso das respostas: as pretas escolhem a que mais adia.
    let pior = 0
    for (const r of respostas) {
      const d = mateMinimoDoTab(aplicar(depois, lado, r.de, r.para), lado, MATE_MAX - 1, TETO_DA_CONFERENCIA)
      pior = Math.max(pior, typeof d === 'number' ? d : Number.POSITIVE_INFINITY)
      if (pior >= menor) break
    }
    if (pior < menor) {
      menor = pior
      melhor = lance
    }
  }
  return melhor
}

/** O tabuleiro resolvido (o Ver resolvido do editor e a vitrine): a linha que resolve, jogada até o fim. */
export function xadrezResolvidoNoProgresso(xadrez: XadrezDoPuzzle): XadrezNoProgresso {
  let atual: XadrezNoProgresso | undefined
  for (const lance of linhaQueResolve(xadrez)) {
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') break
    atual = feito
  }
  return atual === undefined ? { posicao: formaDoTabuleiro(xadrez), pecas: posicaoDoJogo(xadrez).pecas, lances: 0 } : { ...atual, lances: 0 }
}

/** A um lance do fim (o `&quase=1` da vitrine e os testes): a linha que resolve, menos o último lance. */
export function umLanceDoFim(xadrez: XadrezDoPuzzle): XadrezNoProgresso | null {
  const linha = linhaQueResolve(xadrez)
  if (linha.length < 2) return null
  let atual: XadrezNoProgresso | undefined
  for (const lance of linha.slice(0, -1)) {
    const feito = aplicarLance(atual, xadrez, { tipo: 'lance', ...lance })
    if (typeof feito === 'string') return null
    atual = feito
  }
  return atual === undefined ? null : { ...atual, lances: 0 }
}

// ------------------------------------------------------------------ os textos e a vista

function textoDoMinimo(posicao: PosicaoDoJogo): string {
  return posicao.objetivo === 'mate' ? `mate em ${posicao.minimo} ${posicao.minimo === 1 ? 'lance' : 'lances'}` : `resolve em ${posicao.minimo} ${posicao.minimo === 1 ? 'lance' : 'lances'}, no mínimo`
}

/** O tabuleiro em uma linha, para a ficha e o painel do mestre ("Tabuleiro 6 x 6, 5 peças; mate em 2 lances"). */
export function textoDoTabuleiro(xadrez: XadrezDoPuzzle): string {
  const posicao = posicaoDoJogo(xadrez)
  const troca = posicao.trocadaPor !== undefined ? ` (a posição montada não vale: o jogo usa a pronta "${posicao.trocadaPor.nome}")` : ''
  return `Tabuleiro ${posicao.lado} x ${posicao.lado}, ${posicao.pecas.length} ${posicao.pecas.length === 1 ? 'peça' : 'peças'}; ${textoDoMinimo(posicao)}${troca}`
}

const TEXTO_DO_ESTADO: Readonly<Record<Exclude<EstadoDoXadrez, 'jogando'>, string>> = {
  resolvido: 'resolvido',
  escapou: 'sem caminho daqui (só o Recomeçar resolve)',
  afogado: 'afogado: as pretas sem lance e sem xeque (só o Recomeçar resolve)',
  perdeu: 'as brancas levaram mate (só o Recomeçar resolve)',
}

/** O andamento para o mestre: os lances e como a partida está. */
export function textoDoXadrez(xadrez: XadrezDoPuzzle, progresso: ProgressoDoPuzzle): string {
  const posicao = posicaoDoJogo(xadrez)
  const lances = lancesNoProgresso(progresso.xadrez, xadrez)
  const estado = estadoDoTabuleiro(pecasNoProgresso(progresso.xadrez, xadrez), posicao)
  return `${lances} ${lances === 1 ? 'lance' : 'lances'} (${textoDoMinimo(posicao)})${estado === 'jogando' ? '' : `; ${TEXTO_DO_ESTADO[estado]}`}`
}

/** O tabuleiro para o jogador, por lista branca: as peças, as marcas e os lances, nunca a linha que resolve. */
export function xadrezNaVista(xadrez: XadrezDoPuzzle, progresso: XadrezNoProgresso | undefined): XadrezNaVista {
  const posicao = posicaoDoJogo(xadrez)
  const pecas = pecasNoProgresso(progresso, xadrez)
  const mesma = progresso?.posicao === formaDoTabuleiro(xadrez)
  const ultima = mesma ? progresso?.ultima : undefined
  return {
    lado: posicao.lado,
    objetivo: posicao.objetivo,
    acabamento: xadrez.acabamento,
    pecas,
    marcas: posicao.marcas.map((m) => ({ ...m })),
    lances: lancesNoProgresso(progresso, xadrez),
    minimo: posicao.minimo,
    estado: estadoDoTabuleiro(pecas, posicao),
    ultima:
      ultima === undefined
        ? null
        : { de: ultima.de, para: ultima.para, por: ultima.por.nome, resposta: ultima.resposta ?? null, antes: ultima.antes === undefined ? null : lerPecas(ultima.antes, posicao.lado) },
  }
}
