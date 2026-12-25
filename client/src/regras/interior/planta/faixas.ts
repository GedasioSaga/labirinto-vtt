import { asMelhores } from './asMelhores'
import { casasDaLargura, corredorAte, larguraDoCorredorEm } from './larguraDoCorredor'
import type { OpcoesResolvidas } from './limitesDaPlanta'
import type { ContextoDaTentativa } from './estrategias'
import { ANEXOS_DE_TRABALHO, type ComodoDoPrograma, type UsoDoComodo } from './programa'
import { arestaFundo, arestaLeste, comodoDeCirculacao, type ComodoPosto, type EstrategiaDaPlanta } from './rascunho'
import { faixaDoComprimento, repartir, type Ret } from './treemap'

/*
 * A CASA EM FAIXAS (24/12/2026): a casa desenhada como se desenha uma casa, em vez de encher um retângulo por área.
 * - DEITADA (`hallCentral`): a faixa da frente (a sala na porta da rua, a mesa e a cozinha do lado dela), o corredor de
 *   parede a parede e a faixa do fundo com os quartos e o banheiro, um ao lado do outro.
 *   Às vezes uma ponta é uma ALA de fora a fora: a cozinha (com a despensa atrás) ou a sala, e o corredor para nela.
 * - EM PÉ (`corredorReto`): a faixa da frente, e um corredor que sai do fundo da sala com uma fila de cômodos de cada lado.
 * - SEM CORREDOR (a casa de um cômodo): o cômodo na frente, a alcova e a despensa atrás dele.
 * Todo cômodo de uma faixa tem a fundura dela e encosta no corredor; só o comprimento varia, dentro do tamanho que o uso
 * pede (`areaDoComodo.ts`). Assim o corredor fica perto de um décimo da casa, nenhum cômodo sai comprido demais e a
 * cozinha fica do lado da mesa. O que a casa não usa do lote vira o quintal, atrás ou do lado, colado à cozinha ou a um
 * cômodo de trabalho (quem dá porta para ele). A sorte escolhe a ordem e as medidas; quem chama confere o resto.
 */

/**
 * O JEITO DA CASA (24/12/2026): o que faz duas casas do mesmo programa serem casas diferentes, e não a mesma com outras
 * medidas. Sorteado, as seis plantas da mesma casa caíam no mesmo jeito (o de melhor nota): em 51 casas com 6 plantas,
 * nenhuma tinha 6 diferentes. O gerador dá um a cada candidata.
 */
export interface JeitoDaCasa {
  /** O que fica na ponta da casa deitada, da rua ao fundo. */
  readonly ponta: 'nenhuma' | 'cozinha' | 'sala'
  /** A cozinha (e a despensa) na fila dos quartos, não na da rua. */
  readonly cozinhaAtras: boolean
}

export interface CasaEmFaixas {
  /** O retângulo da casa no lote, colado à rua; o que sobra é o quintal. */
  readonly casa: Ret
  /** Os cômodos no quadro da casa (a rua em y 0). */
  readonly postos: readonly ComodoPosto[]
  readonly passagens: readonly number[]
}

/** As funduras de faixa que se tentam. */
const FRENTES = [4, 5, 6, 7, 8] as const
const FUNDOS = [3, 4, 5, 6, 7] as const
const LARGURAS_DO_CORREDOR = [1, 2] as const
/** Quantas medidas de um arranjo se desenham antes de sortear outro. */
const MEDIDAS_POR_ARRANJO = 6
/** Quantos arranjos se sorteiam por chamada e quantas medidas boas de um arranjo disputam. */
const SORTEIOS = 60
/** Com o mínimo do lote e as casas que a tela já tem, cada sorteio custa mais, e mais deles não acham outra casa. */
const SORTEIOS_NO_LOTE = 24
/** O quintal, do lado ou atrás da casa: menos que isto é beco. */
export const QUINTAL_DO_LADO = 3
/** O hall de entrada: 2 de largura e 3 de fundo (a porta para a sala do lado precisa de 3 de parede). */
const HALL_W = 2
const HALL_H = 3
/** De cada três casas deitadas, uma tem a ala da cozinha e uma a da sala. */
const CHANCE_DA_ALA = 1 / 3
/** As larguras da ala. */
const ALAS = [3, 4, 5, 6, 7] as const
/** O corredor e o hall até tanto da casa não perdem ponto (a régua reprova a partir de 0,15). */
const PASSAGEM_BOA = 0.14
const PESO_DA_PASSAGEM = 25
/** A cozinha a até tantas casas da mesa ainda é perto. */
const VAO_PERTO = 2
const PESO_DA_COMIDA_LONGE = 0.8
/** A casa com hall no programa sai sem ele metade das vezes: na casa pequena, ele e o corredor passam do teto da passagem. */
const CHANCE_SEM_HALL = 0.5
const PESO_DO_QUINTAL = 1.2
const SORTE_DA_MEDIDA = 0.6

const GUARDAM_COMIDA: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['despensa', 'adega', 'porao'])
/** Quem dá porta para o quintal (`ACESSO_DO_USO.quintal`, menos o corredor, que só encosta nele por uma casa). */
const abreParaOQuintal = (c: ComodoDoPrograma): boolean => c.uso === 'cozinha' || c.uso === 'loja' || ANEXOS_DE_TRABALHO.has(c.uso)

type Faixa = readonly [number, number]
/** O comprimento que cada cômodo aceita em cada fundura de faixa; `null` = não cabe nela. */
export interface Comprimentos {
  (c: ComodoDoPrograma, fundura: number): Faixa | null
  /** Os comprimentos do cômodo em toda fundura, para somar uma fila muitas vezes. */
  readonly doComodo: (c: ComodoDoPrograma) => readonly (Faixa | null)[]
}

export function comprimentosDe(cs: readonly ComodoDoPrograma[], o: OpcoesResolvidas, porta: number): Comprimentos {
  const tabela = new Map<ComodoDoPrograma, (Faixa | null)[]>()
  for (const c of cs) {
    const it = { alvo: c.ideal, curto: c.minimo[0], longo: c.minimo[1], teto: c.teto, proporcao: o.proporcaoMaxima, ladoMaximo: o.vazioMaximo }
    tabela.set(c, Array.from({ length: 13 }, (_, t) => {
      const f = t < 2 ? null : faixaDoComprimento(it, t, 24)
      return f === null || f[1] < porta ? null : [Math.max(f[0], porta), f[1]]
    }))
  }
  const doComodo = (c: ComodoDoPrograma): readonly (Faixa | null)[] => tabela.get(c) ?? []
  return Object.assign((c: ComodoDoPrograma, t: number) => tabela.get(c)?.[t] ?? null, { doComodo })
}

/** A faixa da soma dos comprimentos de uma fila; `null` = alguém não cabe na fundura. */
export const somaDaFila = (fila: readonly ComodoDoPrograma[], t: number, comp: Comprimentos): Faixa | null => somaDasLinhas(fila.map(comp.doComodo), t)

/** A mesma soma, com os comprimentos de cada cômodo já à mão. */
export function somaDasLinhas(linhas: readonly (readonly (Faixa | null)[])[], t: number): Faixa | null {
  let lo = 0
  let hi = 0
  for (const linha of linhas) {
    const f = linha[t] ?? null
    if (f === null) return null
    lo += f[0]
    hi += f[1]
  }
  return [lo, hi]
}

/** Os comprimentos da fila somando `L`, perto do ideal de cada um. */
export function medidasDaFila(fila: readonly ComodoDoPrograma[], t: number, L: number, comp: Comprimentos): number[] | null {
  if (fila.length === 0) return L === 0 ? [] : null
  const faixas = fila.map((c) => comp(c, t) ?? ([0, 0] as const))
  return repartir(L, fila.map((c) => c.ideal), faixas)
}

/** A faixa da frente: o cômodo da porta da rua no meio, uma fila de cada lado (de fora para dentro à esquerda). */
interface Frente {
  readonly esquerda: readonly ComodoDoPrograma[]
  /** `null` = a porta da rua dá na sala da ala. */
  readonly entrada: ComodoDoPrograma | null
  readonly direita: readonly ComodoDoPrograma[]
}
/** A ponta da casa que vai da rua ao fundo, da frente para trás. */
interface Ala {
  readonly comodos: readonly ComodoDoPrograma[]
  readonly naEsquerda: boolean
}
interface Arranjo {
  readonly ala: Ala | null
  readonly frente: Frente
  /** Deitada: a fila do fundo. Em pé: a fila da esquerda e a da direita do corredor, da frente para o fundo. */
  readonly filas: readonly (readonly ComodoDoPrograma[])[]
}

export function embaralhar<T>(xs: readonly T[], sorte: () => number): T[] {
  return xs.map((x) => ({ x, n: sorte() })).sort((a, b) => a.n - b.n).map((e) => e.x)
}

/**
 * Sorteia quem fica em cada faixa. A mesa, a cozinha e a comida guardada andam juntas, do lado da sala; a cozinha às vezes
 * vai para trás, em frente à mesa (é ela que abre para o quintal do fundo). Os quartos e o banheiro ficam atrás, longe da
 * rua; o cômodo de trabalho, numa ponta.
 */
function sortearArranjo(cs: readonly ComodoDoPrograma[], estrategia: EstrategiaDaPlanta, sorte: () => number, jeito: JeitoDaCasa | undefined): Arranjo | null {
  const de = (...usos: UsoDoComodo[]): ComodoDoPrograma[] => cs.filter((c) => usos.includes(c.uso))
  const sala = de('salaDeEstar')[0]
  const hall = sorte() < CHANCE_SEM_HALL ? undefined : de('hall')[0]
  const entrada = hall ?? de('loja')[0] ?? sala
  if (sala === undefined || entrada === undefined) return null
  const cozinha = de('cozinha')
  const jantar = de('jantar')
  const comida = cs.filter((c) => GUARDAM_COMIDA.has(c.uso))
  const anexos = embaralhar(cs.filter((c) => ANEXOS_DE_TRABALHO.has(c.uso)), sorte)
  const privados = embaralhar(de('quarto', 'banheiro', 'lavabo'), sorte)
  const usados = new Set([...de('hall'), ...cozinha, ...jantar, ...comida, ...anexos, ...privados, sala, entrada])
  const outros = embaralhar(cs.filter((c) => !usados.has(c)), sorte)
  // Do lado da mesa, da sala para fora: a mesa, a cozinha e a despensa (ou a despensa entre as duas).
  const deita = estrategia === 'hallCentral'
  const qualAla = deita ? sorte() : 1
  const daSorte = qualAla < CHANCE_DA_ALA ? 'cozinha' : qualAla < 2 * CHANCE_DA_ALA ? 'sala' : 'nenhuma'
  const ponta = deita ? (jeito?.ponta ?? daSorte) : 'nenhuma'
  const alaDaCozinha = ponta === 'cozinha' && cozinha.length > 0
  // Com loja, a sala não vai para a ponta: a porta da rua pode cair nessa ponta, e o freguês entrava pela sala.
  const alaDaSala = ponta === 'sala' && de('loja').length === 0
  const cozinhaAtras = jeito?.cozinhaAtras ?? sorte() < 0.5
  const naFrente: ComodoDoPrograma[] = entrada === sala || alaDaSala ? [] : [sala]
  const fundo: ComodoDoPrograma[] = []
  const jantarAtras = !alaDaCozinha && jeito?.cozinhaAtras !== false && jantar.length > 0 && sorte() < 0.35
  ;(jantarAtras ? fundo : naFrente).push(...jantar)
  const deComer = [...cozinha, ...comida]
  const comidaSolta = sorte() < 0.3
  const comACozinha = alaDaCozinha && sorte() < 0.6 ? [...comida, ...anexos].slice(0, 1) : []
  if (alaDaCozinha) fundo.push(...comida.filter((c) => !comACozinha.includes(c)))
  else if (cozinhaAtras || jantarAtras) fundo.push(...deComer)
  else if (comidaSolta) {
    naFrente.push(...cozinha)
    fundo.push(...comida)
  } else naFrente.push(...deComer)
  // Os outros cômodos: do outro lado da sala, na ponta da frente ou no fundo.
  const doOutroLado: ComodoDoPrograma[] = []
  for (const c of [...outros, ...anexos.filter((a) => !comACozinha.includes(a))]) {
    const s = sorte()
    if (s < 0.4) doOutroLado.push(c)
    else if (s < 0.6 && !alaDaCozinha) naFrente.push(c)
    else fundo.push(c)
  }
  // Sem lugar atrás, um quarto vem para a ponta da frente, longe da porta.
  const atras = [...privados]
  const paraAFrente = sorte() < 0.35 ? Math.floor(sorte() * 3) : 0
  for (let k = 0; k < paraAFrente && atras.length > 1; k += 1) {
    const c = atras.pop()
    if (c !== undefined) (alaDaCozinha || sorte() < 0.6 ? doOutroLado : naFrente).push(c)
  }
  const aEsquerda = sorte() < 0.5
  if (alaDaSala) {
    // A sala na ponta; a porta da rua nela, ou no hall (a loja) logo ao lado.
    const daRua = entrada === sala ? null : entrada
    const fila = [...fundo.reverse(), ...atras]
    const resto = [...naFrente, ...doOutroLado]
    return aEsquerda
      ? { ala: { comodos: [sala], naEsquerda: true }, frente: { esquerda: [], entrada: daRua, direita: resto }, filas: [fila] }
      : { ala: { comodos: [sala], naEsquerda: false }, frente: { esquerda: resto.reverse(), entrada: daRua, direita: [] }, filas: [fila.reverse()] }
  }
  const ala: Ala | null = alaDaCozinha ? { comodos: [...cozinha, ...comACozinha], naEsquerda: aEsquerda } : null
  const frente: Frente = aEsquerda ? { esquerda: [...naFrente].reverse(), entrada, direita: doOutroLado } : { esquerda: [...doOutroLado].reverse(), entrada, direita: naFrente }
  if (deita) {
    const fila = [...fundo.reverse(), ...atras]
    return { ala, frente, filas: [aEsquerda ? fila : fila.reverse()] }
  }
  // Em pé: do lado da cozinha, a mesa e a comida; os quartos enchem as duas filas.
  const perto = [...fundo]
  const longe: ComodoDoPrograma[] = []
  for (const c of atras) (sorte() < perto.length / (perto.length + longe.length + 1) ? longe : perto).push(c)
  const trabalho = perto.filter((c) => ANEXOS_DE_TRABALHO.has(c.uso))
  const daFila = [...perto.filter((c) => !ANEXOS_DE_TRABALHO.has(c.uso)), ...trabalho]
  // A cozinha no fim da fila abre para o quintal do fundo.
  if (cozinhaAtras && sorte() < 0.5) daFila.sort((a, b) => Number(a.uso === 'cozinha' || GUARDAM_COMIDA.has(a.uso)) - Number(b.uso === 'cozinha' || GUARDAM_COMIDA.has(b.uso)))
  return { ala: null, frente, filas: aEsquerda ? [daFila, longe] : [longe, daFila] }
}

interface MedidaDaFrente {
  readonly esquerda: readonly number[]
  readonly entrada: number
  readonly direita: readonly number[]
}

/** Os comprimentos da frente com a porta da rua (e a boca do corredor em pé) no cômodo da entrada. */
function medirAFrente(f: Frente, t: number, w: number, dentro: readonly number[], comp: Comprimentos, naPorta: (x: number) => boolean): MedidaDaFrente | null {
  if (f.entrada === null) {
    const ls = medidasDaFila([...f.esquerda, ...f.direita], t, w, comp)
    return ls === null ? null : { esquerda: ls.slice(0, f.esquerda.length), entrada: 0, direita: ls.slice(f.esquerda.length) }
  }
  const doHall = f.entrada.uso === 'hall'
  const meio: Faixa | null = doHall ? [HALL_W, HALL_W] : comp(f.entrada, t)
  const e = somaDaFila(f.esquerda, t, comp)
  const d = somaDaFila(f.direita, t, comp)
  if (meio === null || e === null || d === null) return null
  const alvo = doHall ? HALL_W : f.entrada.ideal / t
  let melhor: { x: number; m: number; nota: number } | null = null
  for (let x = e[0]; x <= Math.min(e[1], w); x += 1) {
    for (let m = meio[0]; m <= meio[1]; m += 1) {
      const resto = w - x - m
      if (resto < d[0] || resto > d[1] || dentro.some((p) => p < x || p >= x + m) || naPorta(x) || naPorta(x + m)) continue
      const nota = Math.abs(m - alvo)
      if (melhor === null || nota < melhor.nota) melhor = { x, m, nota }
    }
  }
  if (melhor === null) return null
  const esquerda = medidasDaFila(f.esquerda, t, melhor.x, comp)
  const direita = medidasDaFila(f.direita, t, w - melhor.x - melhor.m, comp)
  return esquerda === null || direita === null ? null : { esquerda, entrada: melhor.m, direita }
}

/** Os lugares da casa `w` x `h` no lote: colada a uma parede do lado ou no meio, com a porta da rua nela. */
export function lugaresNoLote(ctx: ContextoDaTentativa, w: number, h: number, comQuintal: boolean): number[] {
  const { W, H, ex } = ctx
  if (w === W) return [0]
  if (!comQuintal) return []
  const serve = (x: number): boolean =>
    ex >= x && ex < x + w && (x === 0 || x >= QUINTAL_DO_LADO) && (x + w === W || W - x - w >= QUINTAL_DO_LADO) && (h < H || x === 0 || x + w === W)
  return [...new Set([0, W - w, ex - (w >> 1), ex - 2, ex - w + 3])].filter(serve)
}

const desvio = (casas: number, ideal: number): number => Math.abs(casas - ideal) / Math.max(1, ideal)

/** Quantas casas de parede os dois dividem. */
export function encosta(a: Ret, b: Ret): number {
  const emX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const emY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return emX === 0 ? emY : emY === 0 ? emX : 0
}

/** Quantas casas há entre um cômodo e outro, de parede a parede; 0 = encostam. */
function vao(a: Ret, b: Ret): number {
  return Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w) + Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h)
}

/** Quanto a cozinha passa de perto da mesa, e a comida guardada de perto da cozinha (regra 6 da régua). */
function distanciaDaComida(postos: readonly ComodoPosto[]): number {
  const de = (uso: UsoDoComodo): Ret[] => postos.filter((p) => p.comodo.uso === uso).map((p) => p.partes[0])
  const mesa = de('jantar').length > 0 ? de('jantar') : de('salaDeEstar')
  const cozinha = de('cozinha')
  const passa = (r: Ret, alvos: readonly Ret[]): number => (alvos.length === 0 ? 0 : Math.max(0, Math.min(...alvos.map((a) => vao(r, a))) - VAO_PERTO))
  return cozinha.reduce((s, r) => s + passa(r, mesa), 0) + [...de('despensa'), ...de('adega')].reduce((s, r) => s + passa(r, cozinha), 0)
}

/** A sala na medida dos quartos e a soma dos desvios do ideal; `null` = a sala não serve. */
export function notaDosPostos(postos: readonly ComodoPosto[], corredor: readonly Ret[], casas: number, o: OpcoesResolvidas, salaDoQuarto = 1): number | null {
  const passagem = [...corredor, ...postos.filter((p) => p.comodo.uso === 'hall').flatMap((p) => p.partes)].reduce((s, q) => s + q.w * q.h, 0) / casas
  let nota = Math.max(0, passagem - PASSAGEM_BOA) * PESO_DA_PASSAGEM + distanciaDaComida(postos) * PESO_DA_COMIDA_LONGE
  let desvios = 0
  let sala = 0
  let idealDaSala = 0
  let quarto = 0
  for (const p of postos) {
    if (p.comodo.uso === 'corredor' || p.comodo.uso === 'hall') continue
    const dele = p.partes.reduce((s, q) => s + q.w * q.h, 0)
    desvios += desvio(dele, p.comodo.ideal)
    if (p.comodo.uso === 'quarto') quarto = Math.max(quarto, dele)
    if (p.comodo.uso === 'salaDeEstar') {
      sala = dele
      idealDaSala = p.comodo.ideal
    }
  }
  nota += desvios / Math.max(1, postos.length)
  return quarto > 0 && (sala < quarto * salaDoQuarto || sala > Math.max(idealDaSala, o.salaAteOQuarto * quarto)) ? null : nota
}

/** O quintal do lote encosta 3 casas em quem lhe dá porta. */
export function temPortaParaOQuintal(casa: Ret, lote: { readonly W: number; readonly H: number }, postos: readonly ComodoPosto[], porta: number, tambem: (c: ComodoDoPrograma) => boolean): boolean {
  if (casa.w === lote.W && casa.h === lote.H) return true
  return postos.some((p) => {
    if (!abreParaOQuintal(p.comodo) && !tambem(p.comodo)) return false
    const q = p.partes[0]
    return (casa.h < lote.H && q.y + q.h === casa.h && q.w >= porta) || (q.h >= porta && ((casa.x > 0 && q.x === 0) || (casa.x + casa.w < lote.W && q.x + q.w === casa.w)))
  })
}

/** Os cômodos da frente no quadro da casa; o hall ganha a haste até o corredor. */
function porAFrente(f: Frente, m: MedidaDaFrente, t: number, corredor: Ret[], passagens: number[], w: number, xCorredor: number | null, dx: number): ComodoPosto[] {
  const postos: ComodoPosto[] = []
  let x = dx
  const por = (c: ComodoDoPrograma, largura: number): void => {
    if (c.uso === 'hall') {
      postos.push({ comodo: c, partes: [{ x, y: 0, w: largura, h: HALL_H }] })
      if (t > HALL_H) corredor.push({ x, y: HALL_H, w: largura, h: t - HALL_H })
      for (let k = 0; k < largura; k += 1) passagens.push(arestaFundo(w, x + k, HALL_H - 1))
      if (t > HALL_H) for (let k = 0; k < largura; k += 1) if (xCorredor === null || xCorredor === x + k) passagens.push(arestaFundo(w, x + k, t - 1))
    } else postos.push({ comodo: c, partes: [{ x, y: 0, w: largura, h: t }] })
    x += largura
  }
  f.esquerda.forEach((c, i) => por(c, m.esquerda[i]))
  if (f.entrada !== null) por(f.entrada, m.entrada)
  f.direita.forEach((c, i) => por(c, m.direita[i]))
  return postos
}

interface Medida {
  readonly w: number
  readonly h: number
  readonly frente: number
  /** A fundura do fundo (deitada) ou a coluna do corredor (em pé). */
  readonly outra: number
  /** A largura da ala; 0 = sem ala. */
  readonly ala: number
  /** A largura do corredor: 2 na casa grande. */
  readonly wc: number
  readonly nota: number
}

/** As `MEDIDAS_POR_ARRANJO` melhores medidas da casa em que as filas do arranjo fecham, a melhor primeiro. */
function medidasDaCasa(a: Arranjo, estrategia: EstrategiaDaPlanta, ctx: ContextoDaTentativa, comQuintal: boolean, comp: Comprimentos): readonly Medida[] {
  const { W, H, sorte } = ctx
  const saida = asMelhores<Medida>(MEDIDAS_POR_ARRANJO)
  const larguras = Array.from({ length: W }, (_, k) => W - k).filter((w) => w >= 7 && (w === W || (comQuintal && W - w >= QUINTAL_DO_LADO)))
  const altura = (h: number): boolean => h === H || (comQuintal && H - h >= QUINTAL_DO_LADO)
  const { entrada } = a.frente
  const daFrente = [...a.frente.esquerda, ...(entrada === null || entrada.uso === 'hall' ? [] : [entrada]), ...a.frente.direita]
  const larguraDoHall = entrada?.uso === 'hall' ? HALL_W : 0
  const cabe = (s: Faixa | null, L: number): boolean => s !== null && s[0] <= L && L <= s[1]
  const notaDe = (w: number, h: number): number => (1 - (w * h) / (W * H)) * PESO_DO_QUINTAL + sorte() * SORTE_DA_MEDIDA
  /** A largura é a da casa deste tamanho, e a reta do corredor não vira túnel. */
  const naMedida = (casas: number, wc: number, reta: number): boolean => casas >= (ctx.casaMinima ?? 0) && wc === larguraDoCorredorEm(ctx.opcoes, casas) && reta <= corredorAte(ctx.opcoes, wc)
  // As duas filas do corredor em pé, por largura: a conta é a mesma em toda frente e em toda casa, e só se faz quando a
  // primeira frente cabe.
  const porLargura = (fila: readonly ComodoDoPrograma[]): (Faixa | null)[] => {
    const linhas = fila.map(comp.doComodo)
    return Array.from({ length: W + 1 }, (_, l) => (l < 3 ? null : somaDasLinhas(linhas, l)))
  }
  let lados: readonly [(readonly [xc: number, soma: Faixa])[], (Faixa | null)[]] | null = null
  // As filas do fundo da casa de corredor deitado que fecham, uma vez só.
  const fundos = estrategia !== 'hallCentral' ? [] : FUNDOS.flatMap((f) => {
    const fundo = somaDaFila(a.filas[0], f, comp)
    return fundo === null ? [] : LARGURAS_DO_CORREDOR.map((wc) => ({ f, wc, fundo }))
  })
  const por = (w: number, h: number, frente: number, outra: number, ala: number, wc: number): void => {
    const nota = notaDe(w, h)
    if (saida.serve(nota)) saida.por(nota, { w, h, frente, outra, ala, wc, nota })
  }
  // As casas construídas em que o corredor em pé tem cada largura, dentro do que o lote pede.
  const emPe = LARGURAS_DO_CORREDOR.flatMap((wc) => {
    const [de, ate] = casasDaLargura(ctx.opcoes, wc)
    return de > ate ? [] : [{ wc, de: Math.max(de, ctx.casaMinima ?? 0), ate }]
  })
  const alas = a.ala === null ? [] : ALAS.map((ala) => ({ ala, soma: somaDaFila(a.ala?.comodos ?? [], ala, comp) }))
  for (const t of FRENTES) {
    const frente = somaDaFila(daFrente, t, comp)
    if (frente === null) continue
    if (estrategia === 'hallCentral') {
      for (const { f, wc, fundo } of fundos) {
        const h = t + wc + f
        if (h > H || W * h < (ctx.casaMinima ?? 0) || !altura(h)) continue
        for (const ala of a.ala === null ? [0] : alas.flatMap((l) => (cabe(l.soma, h) ? [l.ala] : []))) {
          const [menorW, maiorW] = [ala + Math.max(frente[0] + larguraDoHall, fundo[0]), ala + Math.min(frente[1] + larguraDoHall, fundo[1])]
          if (menorW <= maiorW) for (const w of larguras) if (w >= menorW && w <= maiorW && naMedida(w * h, wc, w - ala)) por(w, h, t, f, ala, wc)
        }
      }
      continue
    }
    for (const w of larguras) {
      if (w * H < (ctx.casaMinima ?? 0) || !cabe(frente, w - larguraDoHall)) continue
      const [aEsquerda, aDireita] = (lados ??= [porLargura(a.filas[0]).flatMap((soma, xc) => (soma === null ? [] : [[xc, soma] as const])), porLargura(a.filas[1])])
      for (const { wc, de, ate } of emPe) {
        const menorL = Math.max(3, Math.ceil(de / w) - t)
        const maiorL = Math.min(H - t, corredorAte(ctx.opcoes, wc), Math.floor(ate / w) - t)
        if (menorL > maiorL) continue
        for (const [xc, e] of aEsquerda) {
          const d = xc > w - wc - 3 ? null : aDireita[w - xc - wc]
          if (d === null) continue
          for (let L = Math.max(menorL, e[0], d[0]); L <= Math.min(e[1], d[1], maiorL); L += 1) if (altura(t + L)) por(w, t + L, t, xc, 0, wc)
        }
      }
    }
  }
  return saida.lista
}

/** A casa sem corredor (a de um cômodo): o cômodo na frente ou de um lado, a alcova e a despensa atrás ou do outro. */
function casaSemCorredor(ctx: ContextoDaTentativa, comQuintal: boolean, comp: Comprimentos, porta: number): CasaEmFaixas | null {
  const { W, H, opcoes: o, sorte } = ctx
  const sala = ctx.comodos.find((c) => c.uso === 'salaDeEstar')
  if (sala === undefined) return null
  const outros = embaralhar(ctx.comodos.filter((c) => c !== sala), sorte)
  if (outros.length === 0) return null
  let melhor: { casa: CasaEmFaixas; nota: number } | null = null
  const larguras = Array.from({ length: W }, (_, k) => W - k).filter((w) => w >= 4 && (w === W || (comQuintal && W - w >= QUINTAL_DO_LADO)))
  const alturas = Array.from({ length: H }, (_, k) => H - k).filter((h) => h >= 4 && (h === H || (comQuintal && H - h >= QUINTAL_DO_LADO)))
  for (const w of larguras) {
    for (const h of alturas) {
      if (w * h < (ctx.casaMinima ?? 0)) continue
      for (const x of lugaresNoLote(ctx, w, h, comQuintal)) {
        for (const lado of ['atras', 'esquerda', 'direita'] as const) {
          for (let t = 3; t <= 6; t += 1) {
            const daSala: Ret = lado === 'atras' ? { x: 0, y: 0, w, h: h - t } : { x: lado === 'esquerda' ? t : 0, y: 0, w: w - t, h }
            const f = daSala.h < 3 ? null : comp(sala, daSala.h)
            const ls = medidasDaFila(outros, t, lado === 'atras' ? w : h, comp)
            if (f === null || daSala.w < f[0] || daSala.w > f[1] || ls === null || ctx.ex - x < daSala.x || ctx.ex - x >= daSala.x + daSala.w) continue
            if (ctx.noVao?.has(x + daSala.x) === true || ctx.noVao?.has(x + daSala.x + daSala.w) === true) continue
            let p = 0
            const postos: ComodoPosto[] = [{ comodo: sala, partes: [daSala] }]
            outros.forEach((c, i) => {
              postos.push({ comodo: c, partes: [lado === 'atras' ? { x: p, y: h - t, w: ls[i], h: t } : { x: lado === 'esquerda' ? 0 : w - t, y: p, w: t, h: ls[i] }] })
              p += ls[i]
            })
            const casa: Ret = { x, y: 0, w, h }
            const nota = notaDosPostos(postos, [], w * h, o, ctx.salaDoQuarto)
            if (nota === null || !temPortaParaOQuintal(casa, ctx, postos, porta, (c) => c === sala || c.uso === 'despensa')) continue
            const total = nota + (1 - (w * h) / (W * H)) * PESO_DO_QUINTAL + sorte() * SORTE_DA_MEDIDA
            if ((melhor === null || total < melhor.nota) && ctx.repetida?.(casa, postos) !== true) melhor = { nota: total, casa: { casa, postos, passagens: [] } }
          }
        }
      }
    }
  }
  return melhor?.casa ?? null
}

/** Os cômodos nos tetos deles, mais `passagem`, não chegam ao mínimo do lote: nenhum sorteio fecha, e nenhum se faz. */
export function naoEncheOLote(ctx: ContextoDaTentativa, passagem: (casas: number) => number): boolean {
  if (ctx.casaMinima === undefined) return false
  return ctx.comodos.reduce((s, c) => s + (c.uso === 'hall' ? 0 : c.teto), 0) + passagem(ctx.casaMinima) < ctx.casaMinima
}

/** Uma casa em faixas, sorteada; `null` = nenhum dos sorteios fechou. */
export function casaEmFaixas(estrategia: EstrategiaDaPlanta, ctx: ContextoDaTentativa, comQuintal: boolean, porta: number): CasaEmFaixas | null {
  const { opcoes: o, sorte } = ctx
  const comp = comprimentosDe(ctx.comodos, o, porta)
  // Onde o quarto pode abrir para a sala (a casa de um cômodo), não há corredor.
  if (o.hierarquiaDeAcesso.tabela?.quarto?.includes('salaDeEstar') === true) return casaSemCorredor(ctx, comQuintal, comp, porta)
  if (naoEncheOLote(ctx, (casas) => (casas * o.corredorMaximo) / 100)) return null
  let melhor: { casa: CasaEmFaixas; nota: number } | null = null
  for (let n = 0; n < (ctx.casaMinima === undefined ? SORTEIOS : SORTEIOS_NO_LOTE); n += 1) {
    const a = sortearArranjo(ctx.comodos, estrategia, sorte, ctx.jeito)
    if (a === null) return null
    for (const m of medidasDaCasa(a, estrategia, ctx, comQuintal, comp)) {
      const emPe = estrategia === 'corredorReto'
      const { wc } = m
      const wd = m.w - m.ala
      const dx = a.ala?.naEsquerda === true ? m.ala : 0
      const xAla = dx > 0 ? 0 : wd
      let x0 = -1
      let frente: MedidaDaFrente | null = null
      for (const x of embaralhar(lugaresNoLote(ctx, m.w, m.h, comQuintal), sorte)) {
        const porta0 = ctx.ex - x
        if (a.frente.entrada === null && (porta0 < xAla || porta0 >= xAla + m.ala)) continue
        // As paredes que saem da rua: as beiras da casa e a da ala; as do cômodo da entrada, a conta da frente confere.
        const naPorta = (coluna: number): boolean => ctx.noVao?.has(x + coluna) === true
        if (naPorta(0) || naPorta(m.w) || (m.ala > 0 && naPorta(dx > 0 ? dx : wd))) continue
        frente = medirAFrente(a.frente, m.frente, wd, emPe ? [porta0, m.outra, m.outra + wc - 1] : [porta0 - dx], comp, (coluna) => naPorta(dx + coluna))
        x0 = x
        if (frente !== null) break
      }
      if (frente === null) continue
      const casa: Ret = { x: x0, y: 0, w: m.w, h: m.h }
      const passagens: number[] = []
      const corredor: Ret[] = [emPe ? { x: m.outra, y: m.frente, w: wc, h: m.h - m.frente } : { x: dx, y: m.frente, w: wd, h: wc }]
      const postos = porAFrente(a.frente, frente, m.frente, corredor, passagens, m.w, emPe ? m.outra : null, dx)
      if (emPe && a.frente.entrada?.uso !== 'hall') for (let k = 0; k < wc; k += 1) passagens.push(arestaFundo(m.w, m.outra + k, m.frente - 1))
      if (!porAsFilas(a, m, emPe, wc, dx, comp, postos)) continue
      if (a.ala !== null) {
        const ls = medidasDaFila(a.ala.comodos, m.ala, m.h, comp)
        if (ls === null) continue
        let y = 0
        a.ala.comodos.forEach((c, k) => {
          postos.push({ comodo: c, partes: [{ x: xAla, y, w: m.ala, h: ls[k] }] })
          y += ls[k]
        })
        // O corredor abre na sala da ala, sem porta.
        if (a.ala.comodos[0].uso === 'salaDeEstar') for (let k = 0; k < wc; k += 1) passagens.push(arestaLeste(m.w, dx > 0 ? dx - 1 : wd - 1, m.frente + k))
      }
      if (!temPortaParaOQuintal(casa, ctx, postos, porta, () => false) || (ctx.casaMinima !== undefined && !banheiroNoCorredor(postos, corredor, porta))) continue
      const nota = notaDosPostos(postos, corredor, m.w * m.h, o, ctx.salaDoQuarto)
      const passagem = [...corredor, ...postos.filter((p) => p.comodo.uso === 'hall').flatMap((p) => p.partes)].reduce((s, q) => s + q.w * q.h, 0)
      if (nota === null || passagem > (m.w * m.h * o.corredorMaximo) / 100) continue
      const total = nota + m.nota
      if (melhor !== null && total >= melhor.nota) continue
      const comCorredor = [...postos, { comodo: comodoDeCirculacao('corredor', o, ctx.W * ctx.H), partes: corredor }]
      if (ctx.repetida?.(casa, comCorredor) !== true) melhor = { nota: total, casa: { casa, postos: comCorredor, passagens } }
    }
  }
  return melhor?.casa ?? null
}

/** Um banheiro da casa abre para o corredor ou para o hall; só por dentro do quarto do casal, os filhos passariam por ele. */
function banheiroNoCorredor(postos: readonly ComodoPosto[], corredor: readonly Ret[], porta: number): boolean {
  const passagem = [...corredor, ...postos.filter((p) => p.comodo.uso === 'hall').flatMap((p) => p.partes)]
  const banheiros = postos.filter((p) => p.comodo.uso === 'banheiro').map((p) => p.partes[0])
  return banheiros.length === 0 || banheiros.some((b) => passagem.some((q) => encosta(b, q) >= porta))
}

/** Põe as filas do fundo (deitada) ou as dos dois lados do corredor (em pé). */
function porAsFilas(a: Arranjo, m: Medida, emPe: boolean, wc: number, dx: number, comp: Comprimentos, postos: ComodoPosto[]): boolean {
  for (let k = 0; k < a.filas.length; k += 1) {
    const fila = a.filas[k]
    const t = !emPe ? m.outra : k === 0 ? m.outra : m.w - m.outra - wc
    const ls = medidasDaFila(fila, t, emPe ? m.h - m.frente : m.w - m.ala, comp)
    if (ls === null) return false
    let p = 0
    fila.forEach((c, i) => {
      const q: Ret = emPe ? { x: k === 0 ? 0 : m.outra + wc, y: m.frente + p, w: t, h: ls[i] } : { x: dx + p, y: m.frente + wc, w: ls[i], h: t }
      postos.push({ comodo: c, partes: [q] })
      p += ls[i]
    })
  }
  return true
}
