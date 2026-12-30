/**
 * AS PASSAGENS EM PEDAÇOS VISTOS: a escada e a ponte vão para a jogadora só no comprimento que ela já viu, com um número que conta
 * o que ela conhece, e nunca o id do mestre. O pedaço que ela lembra continua como estava até ela olhar para lá de novo. Pura.
 */
import type { TrechoDePassagem } from '../../types/mapa/relevo'
import { mistura, type Ponto } from '../../regras/cidade/contas'
import type { MalhaDoRelevo } from '../../regras/relevo/malha'
import { naFaixa } from '../../regras/relevo/medidas'

type Linha = Pick<TrechoDePassagem, 'que' | 'a' | 'b' | 'largura' | 'za' | 'zb'> & Partial<Pick<TrechoDePassagem, 'comeca' | 'acaba'>>

const FOLGA = 0.02
/** Pedaços de meio quadrado, como as células. */
const POR_QUADRADO = 2
const NA_MALHA = 1000
const arredondar = (v: number): number => Math.round(v * NA_MALHA) / NA_MALHA

/** `t` é um pedaço de `inteira`, ou ela toda? */
export function mesmaPassagem(t: Linha, inteira: Linha): boolean {
  if (t.que !== inteira.que || Math.abs(t.largura - inteira.largura) > FOLGA) return false
  return ([[t.a, t.za], [t.b, t.zb]] as const).every(([[x, y], z]) => { // as const: pares (ponto, altura), e não listas soltas
    const [s, v, l] = naFaixa(inteira.a, inteira.b, x, y)
    return Math.abs(v) <= FOLGA && s >= -FOLGA && s <= l + FOLGA && Math.abs(mistura(inteira.za, inteira.zb, l === 0 ? 0 : s / l) - z) <= FOLGA * 5
  })
}

interface Achado {
  readonly trecho: Omit<TrechoDePassagem, 'id'>
  /** Os pedaços lembrados que couberam nele. */
  readonly dos: readonly TrechoDePassagem[]
}

/** Os pedaços de `linha` que ela sabe, por meio quadrado. */
function pedacos(linha: Linha, lembrados: readonly TrechoDePassagem[], sabe: (p: Ponto, lembra: boolean) => boolean): Achado[] {
  const { que, a, b, largura, za, zb, comeca = true, acaba = true } = linha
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
      trecho: { que, a: [pa[0], pa[1]], b: [pb[0], pb[1]], largura, za: arredondar(mistura(za, zb, inicio / n)), zb: arredondar(mistura(za, zb, fim / n)), comeca: inicio === 0 && comeca, acaba: fim === n && acaba },
      dos: lembrados.filter((t) => Array.from({ length: fim - inicio }, (_, i) => em(inicio + i + 0.5)).some((p) => dentroDe(t, p))),
    })
    de = -1
  }
  return o
}

const NENHUMA: readonly Linha[] = []

/** O que ela passa a conhecer das passagens. `visto`: o lugar está à vista agora; `noMapa`: está dentro da borda. Em quadrados. */
export function passagensConhecidas(malha: Pick<MalhaDoRelevo, 'passagens' | 'pontes'> | undefined, antes: readonly TrechoDePassagem[], visto: (p: Ponto) => boolean, noMapa: (p: Ponto) => boolean): TrechoDePassagem[] {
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
      const dela = achado.dos.find((t) => !usados.has(t.id))?.id ?? `p${(ultimo += 1)}`
      usados.add(dela)
      return { id: dela, ...achado.trecho }
    })
}
