import type { TipoMobilia } from '../../types/map'
import { epocaDoObjeto } from '../../lib/mobilia/epocaDoObjeto'
import { aoLongoNorteSul, naFaceDa, ocupado, type Ret, sobrepoe } from './baseDaSala'
import type { Colocada } from './colocacao'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { idDaPeca } from './grupoDoQuarto'
import { marcar, medidaDe, pontasDaParede, voltarA } from './pecasDaAdega'
import { type ArLivre, cabeNaConta, casasTocadas, type CenaDoArLivre, embaralhada } from './pecasDoArLivre'
import { COLA, type Posta } from './pecasDoBanheiro'
import { naParedeNaSala, soltoNaSala } from './pegadaNaSala'
import { pegadaLocal } from './salao'

/*
 * AS PEÇAS DO GALPÃO (22/12/2026, item 17): o que o depósito e o paiol têm em comum, de `deposito.md` e `paiol.md` §4. A
 * mercadoria corre emendada ao longo das paredes (o TRECHO, DE-1, DE-5 e PA-2), o corredor da porta ao fundo fica livre
 * (DE-3 e PA-1), a ILHA fica solta no meio da sala larga (DE-4 e DE-12) e quem confere senta perto da porta (DE-8). Tudo
 * no quadro local de `salao.ts` (o norte é o fundo). O estado e o laço das tentativas são os de `pecasDoArLivre.ts`.
 * Quem chama: `arrumacaoDeposito.ts` e `arrumacaoPaiol.ts`.
 */

/** Uma tentativa no galpão: a linha da porta e as duas paredes do lado. */
export interface Galpao {
  readonly a: ArLivre
  readonly sorte: () => number
  /** A porta está na parede de frente para o fundo (senão, o corredor não tem de onde sair). */
  readonly entraDeFrente: boolean
  /** A parede do lado mais longe da porta, onde a pilha começa (DE-6), e a outra. */
  readonly longe: Lado
  readonly perto: Lado
}

/** A porta a mais que isto da parede de frente está noutro braço da sala. */
const FACE_DA_PORTA = 0.5
/** A diferença até a qual os dois lados estão à mesma distância da porta, e a sorte escolhe. */
const NO_MEIO = 0.6

/** A parede da porta principal, no quadro local: a mais perto dela (perto da quina, a distância a uma parede só não diz). */
function ladoDaPorta(a: ArLivre): Lado {
  const L = a.limite
  const { x, y } = a.entrada
  const ate: Readonly<Record<Lado, number>> = { norte: y - L.y1, sul: L.y2 - y, oeste: x - L.x1, leste: L.x2 - x }
  return LADOS.reduce((m, l) => (ate[l] < ate[m] ? l : m))
}

export function galpao(a: ArLivre): Galpao {
  const L = a.limite
  const { sorte } = a.cena
  const [aoOeste, aoLeste] = [a.entrada.x - L.x1, L.x2 - a.entrada.x]
  const longe: Lado = Math.abs(aoOeste - aoLeste) <= NO_MEIO ? (sorte() < 0.5 ? 'oeste' : 'leste') : aoOeste > aoLeste ? 'oeste' : 'leste'
  return { a, sorte, entraDeFrente: ladoDaPorta(a) === 'sul' && a.entrada.y >= L.y2 - FACE_DA_PORTA, longe, perto: OPOSTO[longe] }
}

/** A parede do fundo: a oposta à porta primeiro, depois as do lado; nunca a da porta. */
export function fundosDoGalpao(cena: CenaDoArLivre): Lado[] {
  const { daPorta } = cena
  if (daPorta === undefined) return embaralhada(LADOS, cena.sorte)
  return [OPOSTO[daPorta], ...embaralhada(LADOS.filter((l) => l !== daPorta && l !== OPOSTO[daPorta]), cena.sorte)]
}

export const larguraDo = (g: Galpao): number => g.a.limite.x2 - g.a.limite.x1
export const funduraDo = (g: Galpao): number => g.a.limite.y2 - g.a.limite.y1

/** O tipo serve à época da cena. */
export function serveAEpoca(g: Galpao, tipo: TipoMobilia): boolean {
  const e = epocaDoObjeto(tipo)
  return e === 'ambas' || e === g.a.cena.epoca
}

/** O trecho de uma parede, preenchido de uma ponta para a outra: `em` é onde a próxima peça começa. */
export interface Trecho {
  readonly lado: Lado
  /** 1 = cresce para o leste ou o sul; -1 = para o oeste ou o norte. */
  readonly sentido: 1 | -1
  em: number
}

/** O trecho da parede `lado` que começa na quina com a parede `quina`. */
export function trecho(g: Galpao, lado: Lado, quina: Lado): Trecho {
  const [de, ate] = pontasDaParede(g.a, lado)
  const doComeco = quina === 'norte' || quina === 'oeste'
  return doComeco ? { lado, sentido: 1, em: de + COLA } : { lado, sentido: -1, em: ate - COLA }
}

/** As costas do desenho que põem o comprido da peça ao longo da parede (a escada de mão) ou para dentro da sala (o feno). */
export const deLado = (lado: Lado): Lado => (aoLongoNorteSul(lado) ? 'oeste' : 'norte')

export interface Emenda {
  readonly tipo: TipoMobilia
  readonly quantas: number
  /** O que fica livre na frente dela. */
  readonly frente: number
  /** As costas do desenho, quando não são a parede. */
  readonly costas?: Lado
  readonly peca?: string
  /** Até quantas peças da sala (ausente = o alvo). */
  readonly ate?: number
  /** Pula o que tapa a parede antes da primeira (ausente = sim); `false` = só no ponto em que o trecho está. */
  readonly pula?: boolean
}

/** O passo com que o trecho procura o próximo lugar livre. */
const PASSO = 0.25

/** DE-5: até `quantas` peças iguais coladas, a partir de onde o trecho está. A primeira pula a porta e o que já está lá. */
export function emendar(g: Galpao, t: Trecho, o: Emenda): Posta[] {
  if (!serveAEpoca(g, o.tipo)) return []
  const { a } = g
  const { comprido } = medidaDe(a, o.tipo, t.lado, o.costas ?? t.lado)
  const [de, ate] = pontasDaParede(a, t.lado)
  const peca = o.peca ?? idDaPeca(a.cena.variante, o.tipo)
  const postas: Posta[] = []
  let ao = t.em + (t.sentido * comprido) / 2
  while (postas.length < o.quantas && cabeNaConta(a, o.tipo, o.ate) && ao - comprido / 2 >= de - 1e-6 && ao + comprido / 2 <= ate + 1e-6) {
    const p = naParedeNaSala(a, peca, o.tipo, t.lado, ao, { frente: o.frente, costas: o.costas }, () => casasTocadas(a) <= a.casasMaximas)
    if (p === null) {
      if (postas.length > 0 || o.pula === false) break
      ao += t.sentido * PASSO
      continue
    }
    postas.push(p)
    t.em = ao + t.sentido * (comprido / 2 + COLA)
    ao = t.em + (t.sentido * comprido) / 2
  }
  return postas
}

/** Um monte: `quantas` peças iguais juntas. */
export interface Monte {
  readonly tipo: TipoMobilia
  readonly quantas: number
}

export const m = (tipo: TipoMobilia, quantas: number): Monte => ({ tipo, quantas })

/** O que fica livre na frente de um monte. */
export const FRENTE_DO_MONTE = 0.35

/** Os montes que faltam, um tipo por vez, cada um no trecho da vez, até a conta fechar ou nada mais caber. */
export function encher(g: Galpao, trechos: readonly Trecho[], montes: readonly Monte[], voltas = 2): void {
  let vez = 0
  for (let volta = 0; volta < voltas; volta += 1)
    for (const { tipo, quantas } of montes) {
      if (!cabeNaConta(g.a, tipo)) continue
      for (let k = 0; k < trechos.length; k += 1) {
        const t = trechos[(vez + k) % trechos.length]
        if (emendar(g, t, { tipo, quantas, frente: FRENTE_DO_MONTE }).length === 0) continue
        vez += k + 1
        break
      }
    }
}

/** O trecho passa a começar depois de `r` (a peça da outra parede que toma a quina). */
export function depoisDe(t: Trecho, r: Ret): void {
  const [x, y] = t.sentido === 1 ? [r.x2, r.y2] : [r.x1, r.y1]
  const beira = (aoLongoNorteSul(t.lado) ? x : y) + t.sentido * COLA
  t.em = t.sentido === 1 ? Math.max(t.em, beira) : Math.min(t.em, beira)
}

/** Meio vão de porta, e o fundo que a mercadoria da parede do lado precisa ter entre ela e o corredor. */
const MEIA_PORTA = 0.45
const FUNDO_DO_MONTE = 1.05
/** O que fica livre diante da porta que não olha para o fundo. */
const DIANTE_DA_PORTA = 2.3

/**
 * DE-3 e PA-1: o corredor da porta até `ateOFundo` casas da parede do fundo, que nenhum móvel pisa. A porta perto do canto
 * leva o corredor para o meio da sala: sem isso, a parede do lado dela ficava sem lugar para nada.
 */
export function guardarCorredor(g: Galpao, meia: number, ateOFundo: number): void {
  const L = g.a.limite
  const { x, y } = g.a.entrada
  if (!g.entraDeFrente) {
    // A porta do lado: só o que está bem diante dela.
    const [y1, y2] = [y - MEIA_PORTA, y + MEIA_PORTA]
    const lado = ladoDaPorta(g.a)
    if (lado === 'norte') g.a.livres.push({ x1: x - MEIA_PORTA, y1: L.y1, x2: x + MEIA_PORTA, y2: L.y1 + DIANTE_DA_PORTA })
    else if (lado === 'oeste') g.a.livres.push({ x1: L.x1, y1, x2: L.x1 + DIANTE_DA_PORTA, y2 })
    else g.a.livres.push({ x1: L.x2 - DIANTE_DA_PORTA, y1, x2: L.x2, y2 })
    return
  }
  let [x1, x2] = [x - meia, x + meia]
  if (L.x2 - x2 < FUNDO_DO_MONTE) [x1, x2] = [Math.max(x + MEIA_PORTA, L.x2 - FUNDO_DO_MONTE) - 2 * meia, Math.max(x + MEIA_PORTA, L.x2 - FUNDO_DO_MONTE)]
  if (x1 - L.x1 < FUNDO_DO_MONTE) [x1, x2] = [Math.min(x - MEIA_PORTA, L.x1 + FUNDO_DO_MONTE), Math.min(x - MEIA_PORTA, L.x1 + FUNDO_DO_MONTE) + 2 * meia]
  g.a.livres.push({ x1: Math.max(L.x1, x1), y1: L.y1 + ateOFundo, x2: Math.min(L.x2, x2), y2: L.y2 })
}

export interface PedidoDaIlha {
  readonly tipo: TipoMobilia
  /** As costas de cada coluna, do oeste para o leste (a estante dupla: `leste` e `oeste`, de costas uma para a outra). */
  readonly costas: readonly Lado[]
  /** Quantas peças por coluna, no máximo e no mínimo. */
  readonly linhas: readonly [number, number]
  /** O corredor em volta dela toda. */
  readonly corredor: number
  /** Do fim dela à parede da porta. */
  readonly daPorta: number
}

/** DE-4 e DE-12: o bloco solto no meio, com o corredor livre em volta: inteiro, ou nada. Devolve as peças. */
export function ilha(g: Galpao, p: PedidoDaIlha): Colocada[] {
  if (!serveAEpoca(g, p.tipo)) return []
  const { a } = g
  const L = a.limite
  const { w, h } = pegadaLocal(a.s, p.tipo, p.costas[0])
  const larg = p.costas.length * (w + COLA) - COLA
  const meio = (L.x1 + L.x2) / 2
  for (let n = p.linhas[0]; n >= p.linhas[1]; n -= 1) {
    const comp = n * (h + COLA) - COLA
    const xs: number[] = []
    for (let x = L.x1 + p.corredor; x + larg <= L.x2 - p.corredor + 1e-6; x += PASSO / 2) xs.push(x)
    xs.sort((m, q) => Math.abs(m + larg / 2 - meio) - Math.abs(q + larg / 2 - meio))
    for (const x of xs) {
      for (let y = L.y1 + p.corredor; y + comp <= L.y2 - p.daPorta + 1e-6; y += PASSO) {
        const bloco: Ret = { x1: x, y1: y, x2: x + larg, y2: y + comp }
        const volta: Ret = { x1: x - p.corredor, y1: y - p.corredor, x2: x + larg + p.corredor, y2: Math.min(L.y2, y + comp + p.corredor) }
        if (ocupado(a, volta) || a.livres.some((f) => sobrepoe(f, bloco))) continue
        const marca = marcar(a)
        const postas: Colocada[] = []
        for (let k = 0; k < p.costas.length; k += 1)
          for (let j = 0; j < n; j += 1) {
            const centro = { x: x + w / 2 + k * (w + COLA), y: y + h / 2 + j * (h + COLA) }
            const c = cabeNaConta(a, p.tipo, a.teto) ? soltoNaSala(a, { peca: idDaPeca(a.cena.variante, p.tipo), tipo: p.tipo, centro, costas: p.costas[k], volta: 0 }) : null
            if (c !== null) postas.push(c.col)
          }
        if (postas.length === n * p.costas.length) {
          a.livres.push({ ...volta, x2: x }, { ...volta, x1: x + larg }, { ...volta, y2: y }, { ...volta, y1: y + comp })
          return postas
        }
        voltarA(a, marca)
      }
    }
  }
  return []
}

/** Entre a cadeira e a mesa, e entre a cadeira e a parede. */
const DA_CADEIRA = 0.06

/** DE-8: a mesa a até isto da porta, em casas. */
const PERTO_DA_PORTA = 3.6

/** DE-8: quem confere senta num canto da frente, de costas para a parede do lado, com a mesa diante dele e a porta à vista. */
export function mesaDeQuemConfere(g: Galpao, mesa: TipoMobilia, cadeira: TipoMobilia): boolean {
  const { a } = g
  if (!serveAEpoca(g, mesa) || !serveAEpoca(g, cadeira) || !cabeNaConta(a, mesa)) return false
  const { variante } = a.cena
  const L = a.limite
  for (const lado of [g.perto, g.longe]) {
    const daCadeira = pegadaLocal(a.s, cadeira, lado).w
    const { w, h } = pegadaLocal(a.s, mesa, OPOSTO[lado])
    for (let y = L.y2 - h / 2 - 0.05; y >= L.y1 + h / 2 + 1; y -= PASSO) {
      const centro = naFaceDa(a, lado, y, DA_CADEIRA * 2 + daCadeira + w / 2)
      if (Math.hypot(centro.x - a.entrada.x, centro.y - a.entrada.y) > PERTO_DA_PORTA) continue
      const marca = marcar(a)
      const posta = soltoNaSala(a, { peca: idDaPeca(variante, mesa), tipo: mesa, centro, costas: OPOSTO[lado], volta: 0 })
      const sentado = posta !== null && soltoNaSala(a, { peca: `${idDaPeca(variante, mesa)}:cadeira`, tipo: cadeira, centro: naFaceDa(a, lado, y, DA_CADEIRA + daCadeira / 2), costas: lado, volta: 0 }) !== null
      if (sentado) return true
      voltarA(a, marca)
    }
  }
  return false
}
