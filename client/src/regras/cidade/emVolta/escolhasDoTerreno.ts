/**
 * AS ESCOLHAS DO TERRENO em volta da cidade (P57, P66). A grama não guarda nada, e o mapa sai igual ao de sempre; cada um dos outros
 * guarda as réguas dele. O terreno é do chão para fora: nenhuma casa sai do lugar. Pura.
 */
import { isRecord } from '../../../lib/fio/validar'
import type { CidadeDoMapa } from '../../../types/mapa/cidade'
import type { CampoDaCidade, DesertoDaCidade, FerroDaCidade, QualCampo, QualTerreno, TerrenoDaCidade, TerrenoVisto } from '../../../types/mapa/terrenoDaCidade'
import { entre, sorte } from '../contas'

export const TERRENOS: readonly { readonly id: QualTerreno | 'grama'; readonly nome: string }[] = [
  { id: 'grama', nome: 'Grama' }, { id: 'deserto', nome: 'Deserto' }, { id: 'ferro', nome: 'Areia de ferro' },
  { id: 'neve', nome: 'Neve' }, { id: 'mata', nome: 'Mata fechada' }, { id: 'pantano', nome: 'Pântano' }, { id: 'seca', nome: 'Terra seca' },
]

export const DESERTO_DE_FABRICA: DesertoDaCidade = { qual: 'deserto', dunas: 0.6, invade: 0.45, oasis: 0.5, plantas: 0.5, ossadas: 0.5, caravana: true }
export const FERRO_DE_FABRICA: FerroDaCidade = { qual: 'ferro', dunas: 0.6, invade: 0.45, oasis: 0.5, plantas: 0.5, ossadas: 0.5, espinhos: 0.5, imas: 0.5, brilho: 0.55, ferrugem: 0.5 }

/** Uma régua do cartão. `aVista` = fora de "Mais escolhas". */
export interface ReguaDoTerreno<T> {
  readonly id: T
  readonly nome: string
  readonly menos: string
  readonly mais: string
  readonly aVista?: true
}
type ReguaDoDeserto = ReguaDoTerreno<Exclude<keyof DesertoDaCidade, 'qual' | 'caravana'>>
type ReguaDoFerro = ReguaDoTerreno<Exclude<keyof FerroDaCidade, 'qual'>>

export const REGUAS_DO_DESERTO: readonly ReguaDoDeserto[] = [
  { id: 'dunas', nome: 'Altura das dunas', menos: 'Baixas', mais: 'Altas', aVista: true },
  { id: 'invade', nome: 'Areia dentro da cidade', menos: 'Nenhuma', mais: 'Muita', aVista: true },
  { id: 'oasis', nome: 'Oásis', menos: 'Nenhum', mais: 'Muitos', aVista: true },
  { id: 'plantas', nome: 'Palmeiras, acácias e cactos', menos: 'Nenhum', mais: 'Muitos' },
  { id: 'ossadas', nome: 'Ossadas, ruínas e pedras', menos: 'Nenhuma', mais: 'Muitas' },
]
export const REGUAS_DO_FERRO: readonly ReguaDoFerro[] = [
  { id: 'espinhos', nome: 'Espinhos de ferro', menos: 'Nenhum', mais: 'Muitos', aVista: true },
  { id: 'dunas', nome: 'Altura das dunas', menos: 'Baixas', mais: 'Altas' },
  { id: 'invade', nome: 'Areia dentro da cidade', menos: 'Nenhuma', mais: 'Muita' },
  { id: 'brilho', nome: 'Brilho do metal', menos: 'Fosco', mais: 'Polido' },
  { id: 'ferrugem', nome: 'Ferrugem', menos: 'Nenhuma', mais: 'Muita' },
  { id: 'imas', nome: 'Pedras magnéticas', menos: 'Nenhuma', mais: 'Muitas' },
  { id: 'oasis', nome: 'Poças de ferrugem', menos: 'Nenhuma', mais: 'Muitas' },
  { id: 'plantas', nome: 'Espinheiros e plantas de metal', menos: 'Nenhum', mais: 'Muitos' },
  { id: 'ossadas', nome: 'Placas, crateras e destroços', menos: 'Nenhum', mais: 'Muitos' },
]

type ReguaDoCampo = ReguaDoTerreno<Exclude<keyof CampoDaCidade, 'qual'>> & { readonly fabrica: number }
export const REGUAS_DOS_CAMPOS: Readonly<Record<QualCampo, readonly ReguaDoCampo[]>> = {
  neve: [
    { id: 'camada', nome: 'Neve no chão', menos: 'Falhada', mais: 'Funda', fabrica: 0.7, aVista: true },
    { id: 'telhados', nome: 'Neve nos telhados', menos: 'Nenhuma', mais: 'Muita', fabrica: 0.5, aVista: true },
    { id: 'mata', nome: 'Pinheiros', menos: 'Poucos', mais: 'Muitos', fabrica: 0.5, aVista: true },
  ],
  mata: [
    { id: 'mata', nome: 'Árvores', menos: 'Ralas', mais: 'Fechadas', fabrica: 0.75, aVista: true },
    { id: 'clareiras', nome: 'Clareiras', menos: 'Nenhuma', mais: 'Muitas', fabrica: 0.35, aVista: true },
  ],
  pantano: [
    { id: 'pocas', nome: 'Poças', menos: 'Poucas', mais: 'Muitas', fabrica: 0.55, aVista: true },
    { id: 'mata', nome: 'Árvores', menos: 'Poucas', mais: 'Muitas', fabrica: 0.45, aVista: true },
    { id: 'bruma', nome: 'Bruma rente ao chão', menos: 'Nenhuma', mais: 'Densa', fabrica: 0.35 },
  ],
  seca: [
    { id: 'rachado', nome: 'Chão rachado', menos: 'Nenhum', mais: 'Muito', fabrica: 0.55, aVista: true },
    { id: 'mata', nome: 'Árvores', menos: 'Poucas', mais: 'Muitas', fabrica: 0.35, aVista: true },
    { id: 'capim', nome: 'Capim', menos: 'Nenhum', mais: 'Muito', fabrica: 0.45 },
  ],
}

export const ehCampo = (t: TerrenoDaCidade): t is CampoDaCidade => t.qual !== 'deserto' && t.qual !== 'ferro'
const ehQualCampo = (qual: unknown): qual is QualCampo => typeof qual === 'string' && Object.hasOwn(REGUAS_DOS_CAMPOS, qual)
const campoCom = (qual: QualCampo, valorDe: (r: ReguaDoCampo) => number): CampoDaCidade => REGUAS_DOS_CAMPOS[qual].reduce<CampoDaCidade>((campo, r) => ({ ...campo, [r.id]: valorDe(r) }), { qual, mata: 0 })

export const terrenoDeFabrica = (qual: QualTerreno): TerrenoDaCidade => (qual === 'deserto' ? DESERTO_DE_FABRICA : qual === 'ferro' ? FERRO_DE_FABRICA : campoCom(qual, (r) => r.fabrica))

const deZeroAUm = (v: unknown, padrao: number): number => (typeof v === 'number' && Number.isFinite(v) ? entre(v, 0, 1) : padrao)

/** O que veio do arquivo ou da receita, dentro dos limites. Qualquer outra coisa é grama, e nada fica guardado. */
export function lerTerrenoDaCidade(valor: unknown): { readonly terreno?: TerrenoDaCidade } {
  if (!isRecord(valor)) return {}
  if (ehQualCampo(valor.qual)) return { terreno: campoCom(valor.qual, (r) => deZeroAUm(valor[r.id], r.fabrica)) }
  if (valor.qual !== 'deserto' && valor.qual !== 'ferro') return {}
  const F = FERRO_DE_FABRICA
  const areia = { dunas: deZeroAUm(valor.dunas, F.dunas), invade: deZeroAUm(valor.invade, F.invade), oasis: deZeroAUm(valor.oasis, F.oasis), plantas: deZeroAUm(valor.plantas, F.plantas), ossadas: deZeroAUm(valor.ossadas, F.ossadas) }
  if (valor.qual === 'deserto') return { terreno: { qual: 'deserto', ...areia, caravana: valor.caravana !== false } }
  return { terreno: { qual: 'ferro', ...areia, espinhos: deZeroAUm(valor.espinhos, F.espinhos), imas: deZeroAUm(valor.imas, F.imas), brilho: deZeroAUm(valor.brilho, F.brilho), ferrugem: deZeroAUm(valor.ferrugem, F.ferrugem) } }
}

/** Do terreno, só isto põe ou tira coisa do mapa; o resto é pintura. */
export const mesmosSoltos = (a: TerrenoDaCidade | undefined, b: TerrenoDaCidade | undefined): boolean => {
  const soltos = (t: TerrenoDaCidade | undefined): string => JSON.stringify(t === undefined ? null : ehCampo(t) ? [t.qual, t.mata, t.clareiras] : t.qual === 'deserto' ? [t.qual, t.oasis, t.plantas, t.ossadas, t.caravana] : [t.qual, t.oasis, t.plantas, t.ossadas, t.espinhos, t.imas])
  return soltos(a) === soltos(b)
}

/** Em quantos lugares diferentes o mar de dunas pode começar. São poucos de propósito: por eles não se acha a semente. */
const LUGARES = 64

/** O terreno da cidade que está no mapa, como o pintor o lê. */
export const terrenoDoMapa = ({ terreno, pronta, imperio, mar }: Pick<CidadeDoMapa, 'terreno' | 'pronta' | 'imperio' | 'mar'>): TerrenoVisto | undefined =>
  terreno === undefined ? undefined : terrenoQueSeVe(terreno, pronta?.semente ?? 1, imperio?.canal === true || mar?.doce === true)

/** O que o pintor precisa saber do terreno. Vai igual para a jogadora. `rio` = a água da cidade é o canal, e a margem dele fica verde. */
export function terrenoQueSeVe(terreno: TerrenoDaCidade, semente: number, rio: boolean): TerrenoVisto {
  const onde = Math.floor(sorte(semente, 501) * LUGARES)
  if (ehCampo(terreno)) {
    const { mata: _mata, clareiras: _clareiras, ...pintura } = terreno
    return { ...pintura, onde }
  }
  const { qual, dunas, invade } = terreno
  return {
    qual, dunas, invade, onde, ...(rio ? { doce: true } : {}),
    ...(terreno.qual === 'ferro' ? { brilho: terreno.brilho, ferrugem: terreno.ferrugem } : {}),
  }
}
