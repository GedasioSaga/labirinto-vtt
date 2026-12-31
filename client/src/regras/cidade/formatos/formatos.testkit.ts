/** A CONFERÊNCIA DOS FORMATOS (P66), por contas à parte das que põem as coisas: casa na água, rua na água fora de ponte, pedaço da cidade a que ninguém chega. Só os testes usam. */
import { pontoNaAgua } from '../../../lib/agua/forma'
import { createEmptyMap } from '../../../lib/mapFactory'
import type { MapData } from '../../../types/map'
import type { CidadePronta } from '../../../types/mapa/cidade'
import type { TipoDaCidade } from '../../../types/mapa/cidadeDoMar'
import type { EscolhasDoFormato } from '../../../types/mapa/formatoDaCidade'
import { conferir, type FaltasDaCidade } from '../conferir.testkit'
import { comprimento, dentroDoContorno, distanciaAoTrecho, type Ponto } from '../contas'
import { FABRICA_DO_IMPERIO } from '../imperio/estilos'
import { amostrar } from '../mar/curvas'
import { pedacosEmCasas } from '../mar/linhaPorTipo'
import { GRADE, cidadeErguida } from '../mar/mar.testkit'
import { ehChaoNaAgua } from '../mar/obraDaRua'
import { X, Y, cantosDaCasa, naPonte } from '../modelos'
import { cenaDoMapa } from '../noMapa'
import { escolhasLidas } from '../pronta/escolhas'
import { lugarDaCidade } from '../pronta/lugar'
import { casasDaComum, casasNaCidade, plantaDaCidade } from '../pronta/planta'
import { trechosDasRuas } from '../terreno'
import { fabricaDoFormato } from './escolhas'

export interface CidadeComFormato {
  readonly map: MapData
  /** O que a tela guarda da planta: onde ela ficou no mapa e o quadro dos bairros. */
  readonly pronta: Pick<CidadePronta, 'origem' | 'lados' | 'manchas'>
}

export function erguerOFormato(tipo: TipoDaCidade | undefined, muda: Partial<EscolhasDoFormato> & Pick<EscolhasDoFormato, 'qual'>, semente: number, pedidas?: number): CidadeComFormato {
  const escolhas = escolhasLidas({ tipo, ...(tipo === 'imperio' ? { imperio: { ...FABRICA_DO_IMPERIO, canal: false } } : {}), formato: { ...fabricaDoFormato(muda.qual), ...muda } })
  const daVez = { ...escolhas, tamanhoDaPronta: pedidas === undefined ? casasDaComum(escolhas) : casasNaCidade(escolhas, pedidas, semente) }
  const map = createEmptyMap('formato', 'Formato', 60, 60, GRADE)
  const lugar = lugarDaCidade(map, daVez.tamanhoDaPronta, daVez, false, semente)
  if (lugar.tipo !== 'nasce') throw new Error(lugar.tipo)
  const { manchas } = plantaDaCidade(lugar.casas, daVez, semente, lugar.lados)
  return { map: cidadeErguida(daVez, semente, map), pronta: { origem: lugar.origem, lados: lugar.lados, manchas } }
}

export interface FaltasDoFormato extends FaltasDaCidade {
  /** Casas com um canto na água, menos as da ponte com casas. */
  naAgua: number
  ruaNaAgua: number
  /** Pedaços da cidade com casa a que nenhuma rua nem ponte chega. */
  ilhados: number
  /** Casas dentro de uma praça ou do parque. */
  noLargo: number
}

/** Da ponta de um pedaço de rua a beira da água ainda pode comer um pouco. */
const NA_PONTA = 1.5
const PASSO = 1.5
/** Menos que isto é a onda lambendo o meio-fio. */
const MOLHA_O_PE = 2

export function faltasDoFormato(map: MapData): FaltasDoFormato {
  const cena = cenaDoMapa(map)
  const { cidade, aguas = [] } = map
  if (cidade === undefined) throw new Error('sem cidade')
  const daCidade = aguas.filter((a) => a.id === cidade.mar?.agua)
  const molha = (x: number, y: number): boolean => daCidade.some((a) => pontoNaAgua(a, map.grid, x * cidade.grade, y * cidade.grade))
  const soltas = cena.casas.filter((c) => !naPonte(c))
  const largos = cena.ruas.filter((r) => r.largo === 'praca' || r.largo === 'parque').map((r) => r.linha)

  // Quem encosta em quem: a rua vai de uma à outra por cima da água só onde há ponte.
  const ruas = cena.ruas.filter((r) => r.linha.length > 1 && (r.obra?.feitio === undefined || r.obra.feitio === 'cais'))
  const pai = ruas.map((_, i) => i)
  const chefe = (i: number): number => { while (pai[i] !== i) i = pai[i] = pai[pai[i]]; return i }
  const indice = new Map(ruas.map((r, i) => [r.linha, i]))
  const trechos = trechosDasRuas(ruas)
  const dono = new Map(ruas.flatMap((r) => r.linha.slice(1).map((b, k) => [`${r.linha[k].join()}|${b.join()}`, indice.get(r.linha) ?? 0] as const))) // as const: o par como tupla
  let ruaNaAgua = 0
  const cortadas = new Set<number>()
  ruas.forEach((r, i) => {
    for (const { tipo, linha } of r.obra === undefined ? [{ tipo: null, linha: r.linha }] : pedacosEmCasas(r.linha, r.obra.trechos, cidade.grade)) {
      if (tipo !== null) {
        if (!ehChaoNaAgua(tipo)) cortadas.add(i)
        continue
      }
      const [de, ate] = [linha[0], linha[linha.length - 1]]
      const molhados = amostrar(linha, PASSO).filter(([x, y]) => comprimento(x - de[0], y - de[1]) > NA_PONTA && comprimento(x - ate[0], y - ate[1]) > NA_PONTA && molha(x, y))
      if (molhados.some(([x, y], k) => k > 0 && comprimento(x - molhados[0][0], y - molhados[0][1]) > MOLHA_O_PE)) ruaNaAgua += 1
    }
  })
  ruas.forEach((r, i) => {
    if (cortadas.has(i)) return
    for (const [x, y] of amostrar(r.linha, PASSO)) {
      const m = r.largura / 2
      for (const t of trechos.perto([x - m, y - m, x + m, y + m])) {
        if (distanciaAoTrecho(x, y, t.a[0], t.a[1], t.b[0], t.b[1]) > m + t.r) continue
        const outra = dono.get(`${t.a.join()}|${t.b.join()}`)
        if (outra !== undefined && !cortadas.has(outra)) pai[chefe(i)] = chefe(outra)
      }
    }
  })
  const dasCasas = new Set(cena.casas.map((c) => {
    const P = cantosDaCasa(c)
    const porta: Ponto = [(P[2][0] + P[3][0]) / 2, (P[2][1] + P[3][1]) / 2]
    let [perto, qual] = [Infinity, -1]
    for (const t of trechos.perto([porta[0] - 3, porta[1] - 3, porta[0] + 3, porta[1] + 3])) {
      const d = distanciaAoTrecho(porta[0], porta[1], t.a[0], t.a[1], t.b[0], t.b[1]) - t.r
      if (d < perto) [perto, qual] = [d, dono.get(`${t.a.join()}|${t.b.join()}`) ?? -1]
    }
    return qual < 0 ? -1 : chefe(qual)
  }))
  return {
    ...conferir({ ...cena, casas: soltas }),
    casas: cena.casas.length,
    naAgua: soltas.filter((c) => cantosDaCasa(c).some(([x, y]) => molha(x, y))).length,
    ruaNaAgua,
    ilhados: Math.max(0, dasCasas.size - 1),
    noLargo: soltas.filter((c) => largos.some((p) => dentroDoContorno(p, c[X], c[Y]))).length,
  }
}
