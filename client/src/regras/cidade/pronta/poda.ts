/** A PODA da cidade que nasce de um formato (P66): a casa espremida na quina de duas ruas, o muro que não guarda ninguém e o bairro a que ninguém chegaria. Pura. */
import type { MuralhaDoMapa } from '../../../types/mapa/cidade'
import { Blocos, caixaDosPontos, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, pontoMaisPerto, type Ponto } from '../contas'
import { amostrar } from '../mar/curvas'
import { aguaEm } from '../mar/campo'
import { campoDaCena } from '../mar/campoDaCena'
import { X, Y, cantosDaCasa, naPonte } from '../modelos'
import { linhaDaMuralha, type CenaDaCidade, type RuaDaCena } from '../terreno'

/** Mais longe que isto a porta já não dá para a rua, em casas. */
const PASSEIO = 1
/** Da casa até onde a rua dela pode estar. */
const ALCANCE = 9
/** Até aqui o muro sai: com três casas dentro ele parece um curral. */
const POUCAS_CASAS = 3

interface Trecho {
  readonly a: Ponto
  readonly b: Ponto
  readonly r: number
  readonly muro: boolean
}

/** Sem as casas que encostam numa rua ou no muro, e sem as que ficaram com a porta longe da rua. A que o mestre abriu ou marcou e a da ponte ficam. */
export function podar(cena: CenaDaCidade): CenaDaCidade {
  const trechos = new Blocos<Trecho>(16)
  const guardar = (linha: readonly Ponto[], r: number, muro: boolean): void => { for (let i = 1; i < linha.length; i += 1) trechos.por(caixaDosPontos([linha[i - 1], linha[i]], r), { a: linha[i - 1], b: linha[i], r, muro }) }
  for (const rua of cena.ruas) guardar(rua.linha, rua.largura / 2, false)
  for (const m of cena.muralhas ?? []) guardar(linhaDaMuralha(m), m.largura / 2, true)
  const casas = cena.casas.filter((casa) => {
    if (naPonte(casa)) return true
    const perto = trechos.perto([casa[X] - ALCANCE, casa[Y] - ALCANCE, casa[X] + ALCANCE, casa[Y] + ALCANCE])
    const cantos = cantosDaCasa(casa)
    const [x, y] = [(cantos[2][0] + cantos[3][0]) / 2, (cantos[2][1] + cantos[3][1]) / 2]
    return perto.some((t) => !t.muro && distanciaAoTrecho(x, y, t.a[0], t.a[1], t.b[0], t.b[1]) - t.r <= PASSEIO) && !perto.some((t) => distanciaDoRetangulo(cantos, t.a, t.b) < t.r)
  })
  return casas.length === cena.casas.length ? cena : { ...cena, casas }
}

/** De uma ponta solta até a rua mais perto, em casas. */
const EMENDA_MAIS_LONGA = 26
const PASSO_DA_EMENDA = 1.5

/** As ruas da cidade nova em pedaços que se tocam. `deAntes` = as que o mestre já tinha: elas não contam. */
function pedacosDeRua(cena: CenaDaCidade, deAntes: ReadonlySet<string>) {
  const ruas = cena.ruas.filter((r) => !deAntes.has(r.id) && r.linha.length > 1 && r.largo !== 'miolo' && (r.obra?.feitio === undefined || r.obra.feitio === 'cais'))
  const blocos = new Blocos<{ readonly a: Ponto; readonly b: Ponto; readonly k: number }>(16)
  ruas.forEach((r, k) => { for (let i = 1; i < r.linha.length; i += 1) blocos.por(caixaDosPontos([r.linha[i - 1], r.linha[i]], r.largura / 2), { a: r.linha[i - 1], b: r.linha[i], k }) })
  const pai = ruas.map((_, k) => k)
  const chefe = (k: number): number => { let q = k; while (pai[q] !== q) q = pai[q]; return q }
  const pontos = ruas.map((r) => amostrar(r.linha, PASSO_DA_EMENDA))
  pontos.forEach((linha, k) => {
    const m = ruas[k].largura / 2
    for (const [x, y] of linha) for (const t of blocos.perto([x - m, y - m, x + m, y + m])) if (chefe(t.k) !== chefe(k) && distanciaAoTrecho(x, y, t.a[0], t.a[1], t.b[0], t.b[1]) < m + ruas[t.k].largura / 2) pai[chefe(k)] = chefe(t.k)
  })
  const tamanho = new Map<number, number>()
  pontos.forEach((linha, k) => tamanho.set(chefe(k), (tamanho.get(chefe(k)) ?? 0) + linha.length))
  const [maior = -1] = [...tamanho].sort((a, b) => b[1] - a[1])[0] ?? []
  return { ruas, blocos, pontos, chefe, maior, tudoLigado: tamanho.size < 2 }
}

/** As ruas a que ninguém chega vindo do resto da cidade. */
export function ruasIlhadas(cena: CenaDaCidade, deAntes: ReadonlySet<string>): string[] {
  const { ruas, chefe, maior } = pedacosDeRua(cena, deAntes)
  return ruas.flatMap((r, k) => (chefe(k) === maior ? [] : [r.id]))
}

/**
 * As ruas curtas que faltam para ninguém ficar ilhado: cada pedaço de rua solto ganha uma até o vizinho mais perto. `null` = já está tudo ligado, ou
 * o que sobrou está longe demais. Uma de cada vez, porque a primeira pode ligar mais de um pedaço.
 */
export function emendaQueFalta(cena: CenaDaCidade, deAntes: ReadonlySet<string>, semSaida: ReadonlySet<string>): { readonly traco: readonly [Ponto, Ponto]; readonly beco: boolean; readonly de: string } | null {
  const { ruas, blocos, pontos, chefe, maior, tudoLigado } = pedacosDeRua(cena, deAntes)
  if (tudoLigado) return null
  let melhor: { readonly d: number; readonly traco: readonly [Ponto, Ponto]; readonly beco: boolean; readonly de: string } | null = null
  for (const [k, linha] of pontos.entries()) {
    const meu = chefe(k)
    if (meu === maior || semSaida.has(ruas[k].id)) continue
    for (const [x, y] of linha) {
      const alcance = Math.min(EMENDA_MAIS_LONGA, melhor?.d ?? Infinity)
      for (const t of blocos.perto([x - alcance, y - alcance, x + alcance, y + alcance])) {
        if (chefe(t.k) === meu) continue
        const no = pontoMaisPerto([t.a, t.b], x, y)
        if (no.d < alcance && (melhor === null || no.d < melhor.d)) melhor = { d: no.d, traco: [[x, y], [no.x, no.y]], beco: ruas[k].beco || ruas[t.k].beco, de: ruas[k].id }
      }
    }
  }
  return melhor
}

/** Sem os muros novos que ficaram em volta de um pedaço de terra sem casa. Os `deAntes` são do mestre. */
export function semMurosVazios(cena: CenaDaCidade, deAntes: readonly MuralhaDoMapa[]): CenaDaCidade {
  const { muralhas = [] } = cena
  if (muralhas.length - deAntes.length < 2) return cena
  const velhas = new Set(deAntes.map((m) => m.id))
  return { ...cena, muralhas: muralhas.filter((m) => velhas.has(m.id) || !m.fechada || cena.casas.filter((c) => dentroDoContorno(m.p, c[X], c[Y])).length > POUCAS_CASAS) }
}

/** O bairro que acabou de nascer só tem a rua que ele mesmo abriu, e ela não chega às outras ou passa na água? */
export function soCaiNaRuaDele(antes: CenaDaCidade, depois: CenaDaCidade): boolean {
  const jaHavia = new Set(antes.ruas.map((r) => r.id))
  const dele = depois.ruas.filter((r) => !jaHavia.has(r.id) && !r.beco && r.bairro !== undefined)
  if (dele.length === 0) return false
  const campo = campoDaCena(depois)
  const encosta = (rua: RuaDaCena): boolean => {
    const caixa = caixaDosPontos(rua.linha, rua.largura)
    const vizinhas = antes.ruas.filter((r) => caixaDosPontos(r.linha, r.largura / 2).every((v, i) => (i < 2 ? v <= caixa[i + 2] : v >= caixa[i - 2])))
    return amostrar(rua.linha, 1).some(([x, y]) => vizinhas.some((r) => r.linha.some((b, i) => i > 0 && distanciaAoTrecho(x, y, r.linha[i - 1][0], r.linha[i - 1][1], b[0], b[1]) < r.largura / 2 + rua.largura / 2)))
  }
  return dele.some((rua) => !encosta(rua) || (campo !== null && amostrar(rua.linha, 1).some(([x, y]) => aguaEm(campo, x, y) >= 0)))
}
