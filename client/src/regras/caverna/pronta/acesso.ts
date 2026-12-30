/**
 * NENHUM PEDAÇO SEM CAMINHO: depois de cavada, a caverna pronta ganha as escadas, rampas, pontes e túneis que faltam para se chegar a tudo a
 * pé. No pior caso, o que não tem jeito volta a ser rocha. Pura.
 */
import { comAguas } from '../../../lib/agua/dados'
import type { Agua } from '../../../types/map'
import type { TipoDeLigacao } from '../../../types/mapa/caverna'
import { caixaDosPontos, comprimento, mistura, type Ponto } from '../../cidade/contas'
import { naFaixa } from '../../relevo/medidas'
import { sobeOChao } from '../apoio'
import { ligacoesDoPiso, semApoio, tirarLigacoes } from '../ligacoes'
import { CELULAS, ROCHA, cadaCelula, celulaNoPonto, ehAberta, ehChaoDePe, manchas } from '../malha'
import { alargar } from '../ruido'
import { COM_LAVA, SECA, celulaDaObra, codigoEm, ligacao, mapaDaObra, nivel, trocarAsCelulas, trocarOMapa, tunel, type Obra } from './obra'

/** Pedaço com menos células firmes que isto não merece escada: vira rocha. */
const PEQUENO = 40
const VOLTAS = 60
/** A largura da língua de chão até um pino, em quadrados. */
const LINGUA = 3

interface Mancha {
  readonly n: number
  readonly tamanho: number
  readonly celula: number
}

export interface Andares {
  readonly L: number
  readonly firme: Uint8Array
  readonly dono: Int32Array
  readonly lista: readonly Mancha[]
  readonly grupo: (n: number) => number
  /** O maior dos grupos: é nele que tudo tem de chegar. */
  readonly principal: number
}

/** Onde a ficha cabe de pé: a volta inteira no mesmo nível, sem lava, e na água só o raso. */
function firmes({ cena: { L, A, celulas }, molhado }: Obra): Uint8Array {
  const o = new Uint8Array(L * A)
  for (let j = 1; j < A - 1; j += 1) {
    for (let i = 1, q = j * L + 1; i < L - 1; i += 1, q += 1) {
      const n = celulas[q]
      if (!ehChaoDePe(n)) continue
      let [igual, seca] = [true, false]
      for (let v = q - L; v <= q + L && igual; v += L) {
        for (let u = v - 1; u <= v + 1; u += 1) {
          if (celulas[u] !== n || molhado[u] === COM_LAVA) igual = false
          if (molhado[u] === SECA) seca = true
        }
      }
      if (igual && seca) o[q] = 1
    }
  }
  return o
}

/**
 * O corpo da escada e da rampa é parede dos lados, e o da ponte inclinada também, onde ela passa baixo demais por cima do chão: atravessado
 * num aperto, ele fecha a passagem. As pontas ficam livres.
 */
function semOCorpoDelas({ cena, map, piso }: Obra, firme: Uint8Array): void {
  for (const { que, a, b, largura } of ligacoesDoPiso(map, piso)) {
    const [za, zb] = [a, b].map((p) => celulaNoPonto(cena, cena.celulas, p))
    if (za === zb) continue
    cadaCelula(cena, alargar(caixaDosPontos([a, b]), largura), (q, x, y) => {
      const [s, v, total] = naFaixa(a, b, x, y)
      if (Math.abs(v) < largura / 2 + 0.25 && s > PONTA_LIVRE && s < total - PONTA_LIVRE && (sobeOChao(que) || mistura(za, zb, s / total) < cena.celulas[q] + 1)) firme[q] = 0
    })
  }
}
const PONTA_LIVRE = 0.6

/** Os lugares firmes ligados entre si: por chão, cada um na sua mancha; por ponte e escada, manchas do mesmo grupo. */
export function andares(obra: Obra): Andares {
  const { L } = obra.cena
  const firme = firmes(obra)
  semOCorpoDelas(obra, firme)
  const dono = manchas(obra.cena, (q) => firme[q] === 1)
  const tamanhos: number[] = [0]
  const primeira: number[] = [0]
  for (let q = 0; q < dono.length; q += 1) {
    const n = dono[q]
    if (n === 0) continue
    if (tamanhos[n] === undefined) [tamanhos[n], primeira[n]] = [0, q]
    tamanhos[n] += 1
  }
  const pai = tamanhos.map((_, n) => n)
  const grupo = (n: number): number => {
    let r = n
    while (pai[r] !== r) r = pai[r]
    return r
  }
  for (const l of ligacoesDoPiso(obra.map, obra.piso)) {
    const [a, b] = [l.a, l.b].map(([x, y]) => dono[Math.floor(y * CELULAS) * L + Math.floor(x * CELULAS)])
    if (a !== 0 && b !== 0) pai[grupo(a)] = grupo(b)
  }
  const soma = new Map<number, number>()
  const lista = tamanhos.slice(1).map((tamanho, k): Mancha => ({ n: k + 1, tamanho, celula: primeira[k + 1] }))
  for (const m of lista) soma.set(grupo(m.n), (soma.get(grupo(m.n)) ?? 0) + m.tamanho)
  let principal = 0
  for (const [n, t] of soma) if (principal === 0 || t > (soma.get(principal) ?? 0)) principal = n
  return { L, firme, dono, lista, grupo, principal }
}

/** Dá caminho a tudo. */
export function darAcesso(obra: Obra): void {
  const { dado } = obra
  const tentou = new Map<number, number>()
  for (let volta = 0; volta < VOLTAS; volta += 1) {
    const m = andares(obra)
    const soltas = m.lista.filter((c) => m.grupo(c.n) !== m.principal)
    if (soltas.length === 0) break
    // O pedaço do pino nunca volta a ser rocha.
    const comPino = new Set(obra.chegadas.map((p) => m.dono[celulaDaObra(obra, ...p)]))
    const pequenas = soltas.filter((c) => !comPino.has(c.n) && (c.tamanho < PEQUENO || volta > VOLTAS * 0.75 || (tentou.get(c.celula) ?? 0) > 1))
    if (pequenas.length > 0) {
      tapar(obra, m, new Set(pequenas.map((c) => c.n)))
      continue
    }
    soltas.sort((a, b) => b.tamanho - a.tamanho || a.celula - b.celula)
    // O chão do outro lado de um andar alto só se liga depois dele: por isso, a que não achou jeito espera as outras.
    let ligou = false
    let semJeito: readonly [Ponto, Ponto] | null = null
    for (const { n } of soltas) {
      const { achou, perto } = ligar(obra, m, n)
      if (achou) ligou = true
      if (achou) break
      if (n === soltas[0].n) semJeito = perto
    }
    if (ligou) continue
    const { celula, n: solta } = soltas[0]
    tentou.set(celula, (tentou.get(celula) ?? 0) + 1)
    if (semJeito === null) continue
    const [a, b]: readonly [Ponto, Ponto] = semJeito
    if (comPino.has(solta)) {
      // Nem ponte nem escada coube até o pino: uma língua de chão passa por cima do que houver no meio.
      nivel(obra, [a, b], LINGUA, codigoEm(obra, ...a), true)
      continue
    }
    const meio: Ponto = [mistura(a[0], b[0], 0.5) + dado(-2, 2), mistura(a[1], b[1], 0.5) + dado(-2, 2)]
    tunel(obra, comprimento(b[0] - a[0], b[1] - a[1]) > 6 ? [a, meio, b] : [a, b], 2.5)
  }
  semCrateras(obra)
  soltarAsCaidas(obra)
  semAguaPerdida(obra)
}

/** A poça do salão que voltou a ser rocha vai embora com ele. */
function semAguaPerdida(obra: Obra): void {
  const { L, A, celulas } = obra.cena
  const { grid, aguas = [] } = obra.map
  const naRocha = ({ pontos }: Agua): boolean => pontos.length > 0 && pontos.every(({ x, y }) => {
    const [i, j] = [Math.floor((x / grid) * CELULAS), Math.floor((y / grid) * CELULAS)]
    return i < 0 || j < 0 || i >= L || j >= A || !ehAberta(celulas[j * L + i])
  }) && !ehAberta(celulas[Math.floor((media(pontos, 'y') / grid) * CELULAS) * L + Math.floor((media(pontos, 'x') / grid) * CELULAS)])
  if (aguas.some(naRocha)) trocarOMapa(obra, comAguas(mapaDaObra(obra), aguas.filter((a) => !naRocha(a))))
}
const media = (pontos: Agua['pontos'], eixo: 'x' | 'y'): number => pontos.reduce((s, p) => s + p[eixo], 0) / pontos.length

/** O meio de uma célula da malha, em quadrados a partir do canto da pronta. */
const meioDe = ({ canto }: Obra, L: number, q: number): Ponto => [((q % L) + 0.5) / CELULAS - canto[0], (Math.floor(q / L) + 0.5) / CELULAS - canto[1]]

/** Até onde uma ligação sozinha pode ir, em quadrados. */
const LONGE = 24

/** Uma ligação entre a mancha `n` e o resto da caverna, no lugar mais curto que as regras aceitam. */
function ligar(obra: Obra, m: Andares, n: number): { readonly achou: boolean; readonly perto: readonly [Ponto, Ponto] | null } {
  const { dono, L } = m
  const beira = (vale: (d: number) => boolean): Ponto[] => {
    const o: Ponto[] = []
    for (let q = L; q < dono.length - L; q += 1) if (dono[q] !== 0 && vale(dono[q]) && !(dono[q - 1] !== 0 && dono[q + 1] !== 0 && dono[q - L] !== 0 && dono[q + L] !== 0)) o.push(meioDe(obra, L, q))
    return o
  }
  const dela = beira((d) => d === n)
  const deles = beira((d) => m.grupo(d) === m.principal)
  const pares: { readonly a: Ponto; readonly b: Ponto; readonly d2: number }[] = []
  const pulo = Math.max(1, Math.floor(dela.length / 90))
  for (let i = 0; i < dela.length; i += pulo) {
    const a = dela[i]
    let melhor: { readonly b: Ponto; readonly d2: number } | null = null
    for (const b of deles) {
      const d2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
      if (melhor === null || d2 < melhor.d2) melhor = { b, d2 }
    }
    if (melhor !== null) pares.push({ a, ...melhor })
  }
  pares.sort((a, b) => a.d2 - b.d2)
  const usados: Ponto[] = []
  for (const { a, b, d2 } of pares) {
    if (usados.length > 9 || d2 > LONGE * LONGE) break
    if (usados.some((u) => comprimento(u[0] - a[0], u[1] - a[1]) < 1.5)) continue
    usados.push(a)
    if (umaLigacao(obra, m, n, a, b, Math.sqrt(d2))) return { achou: true, perto: null }
  }
  return { achou: false, perto: pares.length === 0 ? null : [pares[0].a, pares[0].b] }
}

/** Quanto cada tipo afasta as pontas da beira, em quadrados: a rampa curta demais ficaria em pé. */
const ESTICA: Readonly<Record<TipoDeLigacao, readonly number[]>> = { tabua: [0.5, 0], madeira: [0.5, 0], pedra: [0.5, 0], corda: [0.5, 0], escada: [0.4, 1.2, 0], rampa: [1.4, 2.4, 0] }

function umaLigacao(obra: Obra, m: Andares, n: number, a: Ponto, b: Ponto, longe: number): boolean {
  const celula = ([x, y]: Ponto): number => Math.floor((y + obra.canto[1]) * CELULAS) * m.L + Math.floor((x + obra.canto[0]) * CELULAS)
  const mesmo = obra.cena.celulas[celula(a)] === obra.cena.celulas[celula(b)]
  const [ux, uy] = [(b[0] - a[0]) / longe, (b[1] - a[1]) / longe]
  const tipos: readonly TipoDeLigacao[] = mesmo ? (longe < 4.5 ? ['tabua', 'madeira'] : ['madeira', 'pedra']) : obra.dado() < 0.55 ? ['rampa', 'escada', 'madeira'] : ['escada', 'rampa', 'madeira']
  for (const que of tipos) {
    for (const e of ESTICA[que]) {
      const antes = mapaDaObra(obra)
      if (!ligacao(obra, que, [a[0] - ux * e, a[1] - uy * e], [b[0] + ux * e, b[1] + uy * e])) continue
      const nova = ligacoesDoPiso(obra.map, obra.piso).at(-1)
      const [da, db] = [nova?.a, nova?.b].map((p) => (p === undefined ? 0 : m.dono[Math.floor(p[1] * CELULAS) * m.L + Math.floor(p[0] * CELULAS)]))
      if (da === n && db !== 0 && m.grupo(db) === m.principal) return true
      trocarOMapa(obra, antes)
    }
  }
  return false
}

/** As manchas pequenas e a volta delas viram rocha. */
function tapar(obra: Obra, m: Andares, quais: ReadonlySet<number>): void {
  const celulas = obra.cena.celulas.slice()
  for (let q = 0; q < m.dono.length; q += 1) {
    if (!quais.has(m.dono[q])) continue
    for (let v = q - m.L; v <= q + m.L; v += m.L) for (let u = v - 1; u <= v + 1; u += 1) if (ehAberta(celulas[u])) celulas[u] = ROCHA
  }
  trocarAsCelulas(obra, celulas)
  soltarAsCaidas(obra)
}

/** O buraco que sobrou sem nenhum chão firme ligado à caverna: de longe parece cratera, e ninguém chega lá. */
function semCrateras(obra: Obra): void {
  const { dono } = andares(obra)
  const { celulas } = obra.cena
  const abertas = manchas(obra.cena, (q) => ehAberta(celulas[q]))
  const boas = new Set<number>()
  for (let q = 0; q < dono.length; q += 1) if (dono[q] !== 0) boas.add(abertas[q])
  const novas = celulas.slice()
  let mudou = false
  for (let q = 0; q < novas.length; q += 1) {
    if (abertas[q] === 0 || boas.has(abertas[q])) continue
    novas[q] = ROCHA
    mudou = true
  }
  if (mudou) trocarAsCelulas(obra, novas)
}

/** A ponte que perdeu o chão de uma ponta sai. */
function soltarAsCaidas(obra: Obra): void {
  const map = mapaDaObra(obra)
  trocarOMapa(obra, tirarLigacoes(map, obra.piso, new Set(semApoio(map, obra.piso).map((l) => l.id))))
}
