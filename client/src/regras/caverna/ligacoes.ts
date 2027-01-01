/**
 * AS PONTES, ESCADAS E RAMPAS DA CAVERNA NO MAPA: pôr, mudar, tirar e achar sob o mouse. As pontas se encaixam sozinhas no chão firme mais
 * perto da mão, longe de água e de lava. Quem mede é `apoio.ts`. Pontos em quadrados da caverna, salvo onde diz px. Pura.
 */
import { pontoNaAgua } from '../../lib/agua/forma'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint } from '../../types/map'
import type { CavernaDoMapa, LigacaoDaCaverna, TipoDeLigacao } from '../../types/mapa/caverna'
import type { TrechoDePassagem } from '../../types/mapa/relevo'
import { comprimento, curto, type Ponto } from '../cidade/contas'
import { DEGRAU_DE_FABRICA } from '../relevo/comACaverna'
import { relevoDoAndar, type RelevoDePe } from '../relevo/dePe'
import { naFaixa } from '../relevo/medidas'
import { LARGURA_DA_LIGACAO, chaoFirme, dizerARecusa, ligacaoNaMalha, medirLigacao } from './apoio'
import { CELULAS, CHAO, celulaEm, ehChaoDePe, lerBlocos, medidaDaMalha, type MedidaDaMalha } from './malha'

/** O jeito da próxima ligação. */
export interface LigacaoNaMao {
  readonly que: TipoDeLigacao
  readonly largura: number
  readonly cor?: string
}
/** `cor: null` = a do material. */
export interface MudaNaLigacao {
  readonly que?: TipoDeLigacao
  readonly largura?: number
  readonly cor?: string | null
  /** As duas pontas noutro lugar; cada uma procura o chão firme mais perto. */
  readonly pontas?: readonly [Ponto, Ponto]
}
export type LigacaoPrevista = { readonly ligacao: Omit<LigacaoDaCaverna, 'id'> } | { readonly motivo: string }
export type MapaComLigacoes = Pick<MapData, 'cavernas' | 'width' | 'height' | 'grid' | 'aguas'> & Partial<Pick<MapData, 'alturas' | 'regions'>>

/** Até onde a ponta procura chão firme, em quadrados. */
const PROCURA = 2.5

export const caberNaLargura = (largura: number): number => curto(Math.min(LARGURA_DA_LIGACAO.max, Math.max(LARGURA_DA_LIGACAO.min, largura)))

function acharPonta(r: RelevoDePe, molhado: (p: Ponto) => boolean, [x, y]: Ponto): Ponto | null {
  const perto: { readonly d: number; readonly p: Ponto }[] = []
  for (let v = Math.floor((y - PROCURA) * 2); v <= (y + PROCURA) * 2; v += 1) {
    for (let u = Math.floor((x - PROCURA) * 2); u <= (x + PROCURA) * 2; u += 1) {
      const p: Ponto = [(u + 0.5) / 2, (v + 0.5) / 2]
      const d = comprimento(p[0] - x, p[1] - y)
      if (d <= PROCURA) perto.push({ d, p })
    }
  }
  perto.sort((a, b) => a.d - b.d)
  return perto.find(({ p }) => chaoFirme(r.malha, p) !== null && !molhado(p))?.p ?? null
}

/** A ligação que nasceria de um ponto ao outro, ou por que não dá. A prévia e o gravar usam a mesma conta. */
export function preverLigacao(map: MapaComLigacoes, piso: number, { que, largura, cor }: LigacaoNaMao, a: Ponto, b: Ponto): LigacaoPrevista {
  const caverna = map.cavernas?.find((c) => pisoDe(c) === piso)
  if (caverna === undefined) return { motivo: 'Cave a caverna primeiro.' }
  const total = comprimento(b[0] - a[0], b[1] - a[1])
  const r = relevoDoAndar(map, piso)
  if (r === undefined) return { motivo: dizerARecusa(que, que === 'escada' || que === 'rampa' ? 'mesmaAltura' : 'semVao', total) }
  const escala = caverna.grade / r.grade
  const aguas = (map.aguas ?? []).filter((agua) => pisoDe(agua) === piso)
  const molhado = ([x, y]: Ponto): boolean => aguas.some((agua) => pontoNaAgua(agua, map.grid, x * r.grade, y * r.grade))
  const naMalha = ([x, y]: Ponto): Ponto => [x * escala, y * escala]
  const [pa, pb] = [acharPonta(r, molhado, naMalha(a)), acharPonta(r, molhado, naMalha(b))]
  if (pa === null) return { motivo: dizerARecusa(que, 'comeco', total) }
  if (pb === null) return { motivo: dizerARecusa(que, 'fim', total) }
  const medida = medirLigacao(r.malha, { que, a: pa, b: pb, largura: caberNaLargura(largura) * escala })
  if (typeof medida === 'string') return { motivo: dizerARecusa(que, medida, comprimento(pb[0] - pa[0], pb[1] - pa[1]) / escala) }
  const daMalha = ([x, y]: Ponto): Ponto => [curto(x / escala), curto(y / escala)]
  return { ligacao: { que, a: daMalha(pa), b: daMalha(pb), largura: caberNaLargura(largura), ...(cor === undefined ? {} : { cor }) } }
}

const comLigacoes = (map: MapData, piso: number, troca: (antes: readonly LigacaoDaCaverna[]) => LigacaoDaCaverna[]): MapData => ({
  ...map,
  cavernas: map.cavernas?.map((c) => {
    if (pisoDe(c) !== piso) return c
    const { ligacoes = [], ...resto } = c
    const novas = troca(ligacoes)
    return novas.length === 0 ? resto : { ...resto, ligacoes: novas }
  }),
})

const numeroDe = (id: string): number => Number(id.slice(1)) || 0

/** O mapa com a ligação nova e o id dela, ou o motivo. */
export function porLigacao(map: MapData, piso: number, mao: LigacaoNaMao, a: Ponto, b: Ponto): { readonly map: MapData; readonly id: string } | { readonly motivo: string } {
  const prevista = preverLigacao(map, piso, mao, a, b)
  if ('motivo' in prevista) return prevista
  const antes = ligacoesDoPiso(map, piso)
  if (antes.length >= LIGACOES_MAX) return { motivo: 'Esta caverna já tem o máximo de pontes e escadas.' }
  const { ligacao } = prevista
  if (antes.some((l) => l.que === ligacao.que && String([l.a, l.b]) === String([ligacao.a, ligacao.b]))) return { motivo: 'Já há uma igual aqui.' }
  const id = `c${Math.max(0, ...antes.map((l) => numeroDe(l.id))) + 1}`
  return { map: comLigacoes(map, piso, (l) => [...l, { id, ...ligacao }]), id }
}
export const LIGACOES_MAX = 200

export const ligacoesDoPiso = (map: Pick<MapData, 'cavernas'>, piso: number): readonly LigacaoDaCaverna[] => map.cavernas?.find((c) => pisoDe(c) === piso)?.ligacoes ?? []

/** Troca as pontas, o tipo, a largura ou a cor. O tipo que não se sustenta ali volta com o motivo. */
export function mudarLigacao(map: MapData, piso: number, id: string, muda: MudaNaLigacao): { readonly map: MapData } | { readonly motivo: string } {
  const antes = ligacoesDoPiso(map, piso).find((l) => l.id === id)
  if (antes === undefined) return { map }
  if (muda.pontas !== undefined) {
    // Sem ela mesma no caminho: a tábua de agora não é chão para a de depois.
    const prevista = preverLigacao(tirarLigacoes(map, piso, new Set([id])), piso, antes, ...muda.pontas)
    return 'motivo' in prevista ? prevista : { map: comLigacoes(map, piso, (lista) => lista.map((l) => (l.id === id ? { id, ...prevista.ligacao } : l))) }
  }
  const { cor: corDeAntes, ...resto } = antes
  const cor = muda.cor === undefined ? corDeAntes : (muda.cor ?? undefined)
  const depois: LigacaoDaCaverna = { ...resto, que: muda.que ?? antes.que, largura: caberNaLargura(muda.largura ?? antes.largura), ...(cor === undefined ? {} : { cor }) }
  if (depois.que === antes.que && depois.largura === antes.largura && depois.cor === antes.cor) return { map }
  const r = relevoDoAndar(map, piso)
  const grade = map.cavernas?.find((c) => pisoDe(c) === piso)?.grade
  // Mais larga, a rampa pode passar a ter um buraco debaixo do lado.
  if ((depois.que !== antes.que || depois.largura > antes.largura) && r !== undefined && grade !== undefined) {
    const f = ligacaoNaMalha(depois, grade / r.grade)
    const medida = medirLigacao(r.malha, f)
    if (typeof medida === 'string') return { motivo: dizerARecusa(depois.que, medida, comprimento(depois.b[0] - depois.a[0], depois.b[1] - depois.a[1])) }
  }
  return { map: comLigacoes(map, piso, (lista) => lista.map((l) => (l.id === id ? depois : l))) }
}

export const tirarLigacoes = (map: MapData, piso: number, ids: ReadonlySet<string>): MapData => (ids.size === 0 ? map : comLigacoes(map, piso, (lista) => lista.filter((l) => !ids.has(l.id))))

/** O chão de uma das pontas ficou além da borda do mapa que diminuiu? */
const aBordaCorta = ({ L, A }: MedidaDaMalha) => ({ a, b }: Pick<LigacaoDaCaverna, 'a' | 'b'>): boolean =>
  (Math.max(a[0], b[0]) + 0.5) * CELULAS >= L || (Math.max(a[1], b[1]) + 0.5) * CELULAS >= A

/** As que perderam o chão de uma das pontas, ou ganharam rocha no meio. A que a borda corta fica guardada, como tudo o que o mapa menor deixa de fora. */
export function semApoio(map: MapData, piso: number): readonly LigacaoDaCaverna[] {
  const caverna = map.cavernas?.find((c) => pisoDe(c) === piso)
  if (caverna?.ligacoes === undefined || caverna.ligacoes.length === 0) return []
  const cortada = aBordaCorta(medidaDaMalha(map, caverna.grade))
  const caidas = relevoDoAndar(map, piso)?.malha.semApoio
  return caverna.ligacoes.filter((l) => !cortada(l) && (caidas === undefined || caidas.includes(l.id)))
}

const SEM_TRECHOS: readonly TrechoDePassagem[] = []
const trechosDe = new WeakMap<readonly LigacaoDaCaverna[], { readonly blocos: unknown; readonly degrau: number; readonly tamanho: string; readonly trechos: readonly TrechoDePassagem[] }>()

/**
 * As ligações inteiras, com a altura de cada ponta, como o pintor as lê. A que perdeu o chão de uma ponta no meio do traço já não aparece,
 * nem a que a borda do mapa corta.
 * As mesmas entradas devolvem a MESMA lista.
 */
export function trechosDaCaverna({ blocos, ligacoes, degrau = DEGRAU_DE_FABRICA }: Pick<CavernaDoMapa, 'blocos' | 'ligacoes' | 'degrau'>, medida: MedidaDaMalha): readonly TrechoDePassagem[] {
  if (ligacoes === undefined || ligacoes.length === 0) return SEM_TRECHOS
  const tamanho = `${medida.L}x${medida.A}`
  const pronto = trechosDe.get(ligacoes)
  if (pronto !== undefined && pronto.blocos === blocos && pronto.degrau === degrau && pronto.tamanho === tamanho) return pronto.trechos
  const leitura = lerBlocos(blocos)
  const cortada = aBordaCorta(medida)
  const codigoEm = ([x, y]: Ponto): number => celulaEm(leitura, Math.floor(x * CELULAS), Math.floor(y * CELULAS))
  const trechos = ligacoes.flatMap((l): TrechoDePassagem[] => {
    const [a, b] = [codigoEm(l.a), codigoEm(l.b)]
    return ehChaoDePe(a) && ehChaoDePe(b) && !cortada(l) ? [{ ...l, za: (a - CHAO) * degrau, zb: (b - CHAO) * degrau, comeca: true, acaba: true }] : []
  })
  trechosDe.set(ligacoes, { blocos, degrau, tamanho, trechos })
  return trechos
}

/** A ligação debaixo deste ponto (px de mundo), a que foi posta por último. A que a borda corta não está na tela, e não se acha. */
export function ligacaoNoPonto(map: Pick<MapData, 'cavernas' | 'width' | 'height' | 'grid'>, piso: number, p: RegionPoint): LigacaoDaCaverna | null {
  const caverna = map.cavernas?.find((c) => pisoDe(c) === piso)
  if (caverna === undefined) return null
  const lista = caverna.ligacoes ?? []
  const cortada = aBordaCorta(medidaDaMalha(map, caverna.grade))
  for (let k = lista.length - 1; k >= 0; k -= 1) {
    if (cortada(lista[k])) continue
    const [s, v, l] = naFaixa(lista[k].a, lista[k].b, p.x / caverna.grade, p.y / caverna.grade)
    if (s > -0.3 && s < l + 0.3 && Math.abs(v) < lista[k].largura / 2 + 0.25) return lista[k]
  }
  return null
}
