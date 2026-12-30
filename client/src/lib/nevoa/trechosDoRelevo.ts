/**
 * AS PASSAGENS EM PEDAÇOS VISTOS: a escada e a ponte vão para a jogadora só no comprimento que ela já viu, com um número que conta
 * o que ela conhece, e nunca o id do mestre. O pedaço que ela lembra continua como estava até ela olhar para lá de novo. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { TrechoDePassagem } from '../../types/mapa/relevo'
import { ligacaoNaMalha } from '../../regras/caverna/apoio'
import { mistura, type Ponto } from '../../regras/cidade/contas'
import { relevosDoMapa, type MapaComAlturas, type RelevoDePe } from '../../regras/relevo/dePe'
import type { MalhaDoRelevo } from '../../regras/relevo/malha'
import { naFaixa } from '../../regras/relevo/medidas'

type Linha = Pick<TrechoDePassagem, 'que' | 'a' | 'b' | 'largura' | 'za' | 'zb' | 'cor'> & Partial<Pick<TrechoDePassagem, 'comeca' | 'acaba'>>
export type LinhasDaMalha = { readonly passagens: readonly Linha[]; readonly pontes: readonly Linha[] }

const FOLGA = 0.02
/** Pedaços de meio quadrado, como as células. */
const POR_QUADRADO = 2
const NA_MALHA = 1000
const arredondar = (v: number): number => Math.round(v * NA_MALHA) / NA_MALHA

/** `t` é um pedaço de `inteira`, ou ela toda? */
export function mesmaPassagem(t: Linha, inteira: Linha): boolean {
  if (t.que !== inteira.que || t.cor !== inteira.cor || Math.abs(t.largura - inteira.largura) > FOLGA) return false
  return ([[t.a, t.za], [t.b, t.zb]] as const).every(([[x, y], z]) => { // as const: pares (ponto, altura), e não listas soltas
    const [s, v, l] = naFaixa(inteira.a, inteira.b, x, y)
    return Math.abs(v) <= FOLGA && s >= -FOLGA && s <= l + FOLGA && Math.abs(mistura(inteira.za, inteira.zb, l === 0 ? 0 : s / l) - z) <= FOLGA * 5
  })
}

const NA_LINHA = 9

/** Lugares ao longo de uma passagem, em quadrados. */
export const lugaresDaLinha = ({ a, b }: Pick<Linha, 'a' | 'b'>): Ponto[] =>
  Array.from({ length: NA_LINHA }, (_, k): Ponto => [mistura(a[0], b[0], k / (NA_LINHA - 1)), mistura(a[1], b[1], k / (NA_LINHA - 1))])

/** O que tem mais da metade dos lugares no escondido mora nele. */
export const mora = (lugares: readonly Ponto[], grade: number, escondido: (p: RegionPoint) => boolean): boolean =>
  lugares.length > 0 && lugares.filter(([x, y]) => escondido({ x: x * grade, y: y * grade })).length * 2 > lugares.length

const SEM_LINHAS: LinhasDaMalha = { passagens: [], pontes: [] }

/** As pontes, escadas e rampas da caverna deste andar, em quadrados dela, com as alturas das pontas. Só as que têm onde se apoiar. */
export function linhasDaCaverna(map: MapaComAlturas, r: RelevoDePe | undefined = relevosDoMapa(map).at(0)): LinhasDaMalha {
  const caverna = map.cavernas?.[0]
  if (r === undefined || caverna?.ligacoes === undefined || caverna.ligacoes.length === 0) return SEM_LINHAS
  const dela = new Set(caverna.ligacoes.map((l) => l.id))
  const escala = r.grade / caverna.grade
  return {
    passagens: r.malha.passagens.filter(({ id }) => id !== undefined && dela.has(id)).map((l) => ligacaoNaMalha(l, escala)),
    pontes: r.malha.pontes.filter(({ id }) => dela.has(id)).map((l) => ligacaoNaMalha(l, escala)),
  }
}

interface Achado {
  readonly trecho: Omit<TrechoDePassagem, 'id'>
  /** Os pedaços lembrados que couberam nele. */
  readonly dos: readonly TrechoDePassagem[]
}

/** Os pedaços de `linha` que ela sabe, por meio quadrado. */
function pedacos(linha: Linha, lembrados: readonly TrechoDePassagem[], sabe: (p: Ponto, lembra: boolean) => boolean): Achado[] {
  const { que, a, b, largura, za, zb, cor, comeca = true, acaba = true } = linha
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * POR_QUADRADO))
  const em = (k: number): Ponto => [arredondar(mistura(a[0], b[0], k / n)), arredondar(mistura(a[1], b[1], k / n))]
  const dentroDe = (t: TrechoDePassagem, [x, y]: Ponto): boolean => {
    const [s, , l] = naFaixa(t.a, t.b, x, y)
    return s >= 0 && s <= l
  }
  const o: Achado[] = []
  let de = -1
  for (let k = 0; k <= n; k += 1) {
    const meio = em(k + 0.5)
    const conhece = k < n && sabe(meio, lembrados.some((t) => dentroDe(t, meio)))
    if (conhece && de < 0) de = k
    if (conhece || de < 0) continue
    const [pa, pb] = [em(de), em(k)]
    const [inicio, fim] = [de, k]
    o.push({
      trecho: { que, a: [pa[0], pa[1]], b: [pb[0], pb[1]], largura, za: arredondar(mistura(za, zb, inicio / n)), zb: arredondar(mistura(za, zb, fim / n)), comeca: inicio === 0 && comeca, acaba: fim === n && acaba, ...(cor === undefined ? {} : { cor }) },
      dos: lembrados.filter((t) => Array.from({ length: fim - inicio }, (_, i) => em(inicio + i + 0.5)).some((p) => dentroDe(t, p))),
    })
    de = -1
  }
  return o
}

const NENHUMA: readonly Linha[] = []

/** O que ela passa a conhecer das passagens. `visto`: o lugar está à vista agora; `noMapa`: está dentro da borda. Em quadrados. */
export function passagensConhecidas(malha: Pick<MalhaDoRelevo, 'passagens' | 'pontes'> | LinhasDaMalha | undefined, antes: readonly TrechoDePassagem[], visto: (p: Ponto) => boolean, noMapa: (p: Ponto) => boolean, letra = 'p'): TrechoDePassagem[] {
  const doMestre: readonly Linha[] = malha === undefined ? NENHUMA : [...malha.passagens, ...malha.pontes]
  const casados = new Set<TrechoDePassagem>()
  const achados = doMestre.flatMap((linha) => {
    const lembrados = antes.filter((t) => !casados.has(t) && mesmaPassagem(t, linha))
    for (const t of lembrados) casados.add(t)
    return pedacos(linha, lembrados, (p, lembra) => noMapa(p) && (lembra || visto(p)))
  })
  // A que o mestre tirou ou mudou some só onde ela olha.
  for (const t of antes) if (!casados.has(t)) achados.push(...pedacos(t, [t], (p, lembra) => lembra && noMapa(p) && !visto(p)))
  let ultimo = antes.reduce((maior, { id }) => Math.max(maior, Number(id.slice(1)) || 0), 0)
  const usados = new Set<string>()
  const lugarDe = ({ dos }: Achado): number => (dos.length === 0 ? Infinity : antes.indexOf(dos[0]))
  // Primeiro as que ela já conhecia, na ordem em que conheceu.
  return achados
    .map((achado, i) => ({ achado, i }))
    .sort((x, y) => lugarDe(x.achado) - lugarDe(y.achado) || x.i - y.i)
    .map(({ achado }) => {
      const dela = achado.dos.find((t) => !usados.has(t.id))?.id ?? `${letra}${(ultimo += 1)}`
      usados.add(dela)
      return { id: dela, ...achado.trecho }
    })
}
