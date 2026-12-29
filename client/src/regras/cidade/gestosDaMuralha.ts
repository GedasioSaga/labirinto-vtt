/**
 * OS GESTOS DA MURALHA (P32): puxar, dar a volta num bairro, mudar as medidas ou uma quina, e apagar. A casa debaixo dela
 * sai e a beira se enche, como na rua (`gestosDaRua.ts`). As torres, os portões e as peças não saem daqui: a conta do gesto
 * os refaz depois, pelas ruas de agora (`portoes.ts`). Puro.
 */
import type { MuralhaDoMapa } from '../../types/mapa/cidade'
import { caixaDosPontos, comprimento, cruzamentoDosTrechos, curto, dentroDoContorno, distanciaDaLinha, entre, enxugar, medirLinha, type Caixa, type Ponto } from './contas'
import { ALCANCE_DO_GESTO, abrirEEncher, type TracoDaRua } from './gestosDaRua'
import { LIMITES_DA_MURALHA, type MedidasDaMuralha } from './muralha'
import { semMudar, type ResultadoDoGesto } from './resultado'
import { FOLGA_DO_MURO, linhaDaMuralha, type CenaDaCidade } from './terreno'

/** Desvio que o traço da mão perde, em casas: o muro é feito de retas. */
const TOLERANCIA_DO_TRACO = 1.5
const MENOR_MURALHA = 6
/** A ponta que chega a isto do começo fecha a volta. */
export const FECHA_A_MURALHA = 4
/** Da beira do bairro ao meio do muro, em casas: cabe a casa da beira e um caminho por dentro. */
const EM_VOLTA_DO_BAIRRO = 5.2
const TOLERANCIA_DA_VOLTA = 2.5
/** O muro em volta não encosta na borda do mapa. */
const DA_BORDA = 1.5

export interface MudancaDaMuralha extends Partial<MedidasDaMuralha> {
  /** Uma quina levada para outro lugar. */
  readonly quinaMovida?: readonly [qual: number, x: number, y: number]
}

export type GestoDaMuralha =
  | { readonly tipo: 'puxarMuralha'; readonly traco: readonly Ponto[]; readonly medidas: MedidasDaMuralha }
  | { readonly tipo: 'muralhaEmVolta'; readonly bairro: number; readonly medidas: MedidasDaMuralha }
  | { readonly tipo: 'mudarMuralha'; readonly id: number; readonly muda: MudancaDaMuralha }
  | { readonly tipo: 'apagarMuralha'; readonly id: number }

const noLimite = (medida: keyof MedidasDaMuralha, v: number): number => entre(v, ...LIMITES_DA_MURALHA[medida])
const medidasQueValem = ({ largura, cadaTorre, quina }: MedidasDaMuralha): MedidasDaMuralha => ({ largura: noLimite('largura', largura), cadaTorre: noLimite('cadaTorre', cadaTorre), quina: noLimite('quina', quina) })

const tracoDoMuro = (linha: readonly Ponto[], largura: number): TracoDaRua => ({ linha, largura, folga: FOLGA_DO_MURO })

/** O traço da mão em retas: `null` = curto demais. A prévia da tela usa a mesma conta. */
export function linhaPuxada(traco: readonly Ponto[]): Pick<MuralhaDoMapa, 'p' | 'fechada'> | null {
  const p = enxugar(traco, TOLERANCIA_DO_TRACO).map(([x, y]): Ponto => [curto(x), curto(y)])
  if (p.length < 2 || medirLinha(p).total < MENOR_MURALHA) return null
  const fim = p[p.length - 1]
  const fechada = p.length > 3 && comprimento(p[0][0] - fim[0], p[0][1] - fim[1]) <= FECHA_A_MURALHA
  return { p: fechada ? p.slice(0, -1) : p, fechada }
}

/** O muro novo na cena: a casa debaixo dele sai, e a beira se enche. */
function levantar(cena: CenaDaCidade, linha: Pick<MuralhaDoMapa, 'p' | 'fechada'>, medidas: MedidasDaMuralha): ResultadoDoGesto {
  const nova: MuralhaDoMapa = { id: cena.proximo, ...linha, ...medidasQueValem(medidas), pecas: [], portoes: [] }
  const comEla: CenaDaCidade = { ...cena, proximo: cena.proximo + 1, muralhas: [...(cena.muralhas ?? []), nova] }
  return { ...semMudar(cena), ...abrirEEncher(comEla, [], [tracoDoMuro(linhaDaMuralha(nova), nova.largura)], 'A muralha'), muralha: nova.id }
}

function cruzaASiMesma(p: readonly Ponto[]): boolean {
  const n = p.length
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue
      if (cruzamentoDosTrechos(p[i], p[i + 1], p[j], p[(j + 1) % n]) !== null) return true
    }
  }
  return false
}

const viraPara = (a: Ponto, b: Ponto, c: Ponto): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

/** O menor contorno sem reentrância que contém os pontos. */
function casco(pontos: readonly Ponto[]): Ponto[] {
  const emOrdem = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const metade = (lista: readonly Ponto[]): Ponto[] => {
    const pilha: Ponto[] = []
    for (const p of lista) {
      while (pilha.length > 1 && viraPara(pilha[pilha.length - 2], pilha[pilha.length - 1], p) <= 0) pilha.pop()
      pilha.push(p)
    }
    return pilha.slice(0, -1)
  }
  return [...metade(emOrdem), ...metade([...emOrdem].reverse())]
}

/** O contorno levado `d` casas para fora, quina por quina. */
function paraFora(p: readonly Ponto[], d: number): Ponto[] {
  const area = p.reduce((soma, [x, y], i) => soma + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0)
  const lado = area > 0 ? 1 : -1
  const normal = (a: Ponto, b: Ponto): Ponto => {
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    return [(lado * (b[1] - a[1])) / l, (-lado * (b[0] - a[0])) / l]
  }
  return p.map((v, i): Ponto => {
    const [n1, n2] = [normal(p[(i + p.length - 1) % p.length], v), normal(v, p[(i + 1) % p.length])]
    // Na quina aguda o canto fugiria para longe: ele anda no máximo o dobro.
    const k = d / Math.max(0.5, 1 + n1[0] * n2[0] + n1[1] * n2[1])
    return [v[0] + (n1[0] + n2[0]) * k, v[1] + (n1[1] + n2[1]) * k]
  })
}

/** A volta do muro em torno de um contorno, presa ao mapa. */
export function voltaDoBairro(contorno: readonly Ponto[], tamanho: { readonly largura: number; readonly altura: number } | undefined): Ponto[] {
  const enxuto = enxugar([...contorno, contorno[0]], TOLERANCIA_DA_VOLTA).slice(0, -1)
  const base = enxuto.length < 3 ? contorno : enxuto
  const solta = paraFora(base, EM_VOLTA_DO_BAIRRO)
  const inteira = cruzaASiMesma(solta) ? paraFora(casco(base), EM_VOLTA_DO_BAIRRO) : solta
  if (tamanho === undefined) return inteira.map(([x, y]): Ponto => [curto(x), curto(y)])
  const presa = inteira.map(([x, y]): Ponto => [curto(entre(x, DA_BORDA, tamanho.largura - DA_BORDA)), curto(entre(y, DA_BORDA, tamanho.altura - DA_BORDA))])
  // Presas à borda, duas quinas podem cair no mesmo lugar.
  return presa.filter(([x, y], i) => {
    const [ax, ay] = presa[(i + presa.length - 1) % presa.length]
    return comprimento(x - ax, y - ay) > 0.5
  })
}

/** Na borda do mapa a volta entra um pouco no bairro, até o canto dela. */
const ENTRA_NO_BAIRRO = DA_BORDA * Math.SQRT2 + 0.1

/** A muralha que já dá a volta neste bairro. */
export function muralhaEmVoltaDe(contorno: readonly Ponto[], muralhas: readonly MuralhaDoMapa[]): MuralhaDoMapa | undefined {
  return muralhas.find((m) => {
    const linha = linhaDaMuralha(m)
    return m.fechada && contorno.every(([x, y]) => dentroDoContorno(m.p, x, y) || distanciaDaLinha(linha, x, y) <= ENTRA_NO_BAIRRO)
  })
}

function muralhaEmVolta(cena: CenaDaCidade, numero: number, medidas: MedidasDaMuralha): ResultadoDoGesto {
  const bairro = cena.bairros.find((b) => b.id === numero)
  if (bairro === undefined) return semMudar(cena)
  // O segundo clique, dado antes de a primeira ficar pronta.
  if (muralhaEmVoltaDe(bairro.contorno, cena.muralhas ?? []) !== undefined) return semMudar(cena, 'Este bairro já tem uma muralha em volta.')
  const p = voltaDoBairro(bairro.contorno, cena.terreno)
  if (p.length < 3) return semMudar(cena, 'A muralha não coube em volta deste bairro.')
  return levantar(cena, { p, fechada: true }, medidas)
}

function puxarMuralha(cena: CenaDaCidade, traco: readonly Ponto[], medidas: MedidasDaMuralha): ResultadoDoGesto {
  const linha = linhaPuxada(traco)
  return linha === null ? semMudar(cena, `A muralha ficou curta demais: puxe pelo menos ${MENOR_MURALHA} quadrados.`) : levantar(cena, linha, medidas)
}

/** Os dois lados que se encontram na quina `i`. */
function ladosDaQuina({ p, fechada }: Pick<MuralhaDoMapa, 'p' | 'fechada'>, i: number): Ponto[] {
  const n = p.length
  return [-1, 0, 1].flatMap((k) => (fechada ? [p[(i + k + n) % n]] : p[i + k] === undefined ? [] : [p[i + k]]))
}

/** Mudar só as torres não mexe em casa, mas a copa encostada na torre nova sai. */
const caixaDoMuro = ({ p }: Pick<MuralhaDoMapa, 'p'>): Caixa => caixaDosPontos(p, ALCANCE_DO_GESTO)

function mudarMuralha(cena: CenaDaCidade, id: number, { quinaMovida, ...medidas }: MudancaDaMuralha): ResultadoDoGesto {
  const { muralhas = [] } = cena
  const antes = muralhas.find((m) => m.id === id)
  if (antes === undefined) return semMudar(cena)
  const movida = quinaMovida === undefined || antes.p[quinaMovida[0]] === undefined ? undefined : quinaMovida
  const p = movida === undefined ? antes.p : antes.p.map((v, i): Ponto => (i === movida[0] ? [curto(movida[1]), curto(movida[2])] : v))
  const nova: MuralhaDoMapa = { ...antes, p, ...medidasQueValem({ ...antes, ...medidas }) }
  if (movida === undefined && nova.largura === antes.largura && nova.cadaTorre === antes.cadaTorre && nova.quina === antes.quina) return semMudar(cena)
  const comEla: CenaDaCidade = { ...cena, muralhas: muralhas.map((m) => (m === antes ? nova : m)) }
  if (nova.largura !== antes.largura) return { ...semMudar(comEla), ...abrirEEncher(comEla, [tracoDoMuro(linhaDaMuralha(antes), antes.largura)], [tracoDoMuro(linhaDaMuralha(nova), nova.largura)], 'A muralha'), muralha: id }
  if (movida === undefined) return { ...semMudar(comEla), mexida: caixaDoMuro(nova), muralha: id }
  const trecho = (m: MuralhaDoMapa): TracoDaRua => tracoDoMuro(ladosDaQuina(m, movida[0]), m.largura)
  return { ...semMudar(comEla), ...abrirEEncher(comEla, [trecho(antes)], [trecho(nova)], 'A muralha'), mexida: caixaDosPontos([...antes.p, ...nova.p], ALCANCE_DO_GESTO), muralha: id }
}

/** A muralha sai com os portões, e o chão volta para as casas. */
export function apagarMuralha(cena: CenaDaCidade, id: number): ResultadoDoGesto {
  const { muralhas = [] } = cena
  const sai = muralhas.find((m) => m.id === id)
  if (sai === undefined) return semMudar(cena)
  return { ...semMudar(cena), ...abrirEEncher({ ...cena, muralhas: muralhas.filter((m) => m !== sai) }, [tracoDoMuro(linhaDaMuralha(sai), sai.largura)], [], 'A muralha') }
}

export function fazerGestoDaMuralha(cena: CenaDaCidade, gesto: GestoDaMuralha): ResultadoDoGesto {
  switch (gesto.tipo) {
    case 'puxarMuralha': return puxarMuralha(cena, gesto.traco, gesto.medidas)
    case 'muralhaEmVolta': return muralhaEmVolta(cena, gesto.bairro, gesto.medidas)
    case 'mudarMuralha': return mudarMuralha(cena, gesto.id, gesto.muda)
    case 'apagarMuralha': return apagarMuralha(cena, gesto.id)
  }
}
