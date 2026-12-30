/**
 * A PLATAFORMA NO AR (30/12/2026): a moldura de uma peça de Chão que flutua (`FloorPiece.flutua`). O topo dela é o Chão de sempre, com o
 * material que o mestre quiser; daqui saem as cinco caras (ferro, pedra, rocha, ponte e passarela), como cada uma nasce e a leitura do
 * arquivo. Só se grava o que o mestre mudou. Quem anda para na beira por `beirada.ts`; quem desenha é `pixi/ceu/plataformasNoAr.ts`. Pura.
 */
import type { CaraDaPlataforma, EmbaixoDaPlataforma, FloorPiece, MetalDaPlataforma, PlataformaNoAr } from '../../types/mapa/chaoEAgua'

export const CARAS_DA_PLATAFORMA: readonly { id: CaraDaPlataforma; nome: string }[] = [
  { id: 'ferro', nome: 'Ferro' },
  { id: 'pedra', nome: 'Pedra clara' },
  { id: 'rocha', nome: 'Ilha de rocha' },
  { id: 'ponte', nome: 'Ponte em arco' },
  { id: 'passarela', nome: 'Passarela' },
]
export const METAIS_DA_PLATAFORMA: readonly { id: MetalDaPlataforma; nome: string }[] = [
  { id: 'latao', nome: 'Latão novo' },
  { id: 'cobre', nome: 'Cobre velho' },
  { id: 'ferro', nome: 'Ferro escuro' },
]
export const EMBAIXO_DA_PLATAFORMA: readonly { id: EmbaixoDaPlataforma; nome: string }[] = [
  { id: 'canos', nome: 'Canos' },
  { id: 'tanques', nome: 'Tanques' },
  { id: 'ganchos', nome: 'Ganchos' },
  { id: 'nada', nome: 'Nada' },
]

export const LATERAL_MAXIMA = 3
export const ALTURA_MAXIMA = 100
/** A força e a velocidade dos efeitos, em porcento. */
export const FORCA_MINIMA = 10
export const FORCA_MAXIMA = 100

/** Tudo o que vale numa plataforma agora: o que o mestre escolheu por cima do que a cara dela traz. */
export interface PlataformaEmVigor {
  readonly cara: CaraDaPlataforma
  readonly metal: MetalDaPlataforma
  /** Quanto a lateral desce, em casas. */
  readonly lateral: number
  readonly embaixo: EmbaixoDaPlataforma
  readonly altura: number
  readonly parapeito: boolean
  /** A beira segura quem joga. */
  readonly segura: boolean
  readonly balanco: { readonly ligado: boolean; readonly valor: number }
  readonly nuvens: { readonly ligado: boolean; readonly valor: number; readonly velocidade: number }
}

const EFEITOS = { balanco: { ligado: true, valor: 50 }, nuvens: { ligado: true, valor: 60, velocidade: 40 } } as const
const DE_FABRICA: Readonly<Record<CaraDaPlataforma, PlataformaEmVigor>> = {
  ferro: { cara: 'ferro', metal: 'latao', lateral: 1.6, embaixo: 'canos', altura: 55, parapeito: false, segura: true, ...EFEITOS },
  pedra: { cara: 'pedra', metal: 'latao', lateral: 1.1, embaixo: 'nada', altura: 60, parapeito: false, segura: true, ...EFEITOS },
  rocha: { cara: 'rocha', metal: 'latao', lateral: 2.2, embaixo: 'nada', altura: 75, parapeito: false, segura: true, ...EFEITOS },
  ponte: { cara: 'ponte', metal: 'latao', lateral: 0.9, embaixo: 'nada', altura: 70, parapeito: true, segura: true, ...EFEITOS },
  passarela: { cara: 'passarela', metal: 'latao', lateral: 0.4, embaixo: 'nada', altura: 70, parapeito: true, segura: true, ...EFEITOS },
}

/** A cara tem metal na beira: o painel só mostra a escolha onde ela muda alguma coisa. */
export const temMetal = (cara: CaraDaPlataforma): boolean => cara !== 'rocha'
/** Só o ferro tem canos, tanques e ganchos pendurados. */
export const temCoisaEmbaixo = (cara: CaraDaPlataforma): boolean => cara === 'ferro'
/** O parapeito cabe em toda cara menos na rocha, que é um pedaço de morro. */
export const temParapeito = (cara: CaraDaPlataforma): boolean => cara !== 'rocha'

/** O material com que a cara combina: o painel o põe ao ligar a chave ou trocar de cara. */
export const MATERIAL_DA_CARA: Readonly<Record<CaraDaPlataforma, string>> = {
  ferro: 'ferro-rebitado-latao',
  pedra: 'pedra-do-ceu',
  rocha: 'grama',
  ponte: 'ferro-rebitado',
  passarela: 'grade-sobre-a-nuvem',
}

type PecaComMoldura = Pick<FloorPiece, 'op' | 'flutua'>

/** A peça flutua: só a que soma Chão. O buraco que a atravessa não tem moldura própria. */
export const ehPlataformaNoAr = (peca: PecaComMoldura): boolean => peca.flutua !== undefined && peca.op === 'add'

export function plataformaEmVigor(flutua: PlataformaNoAr): PlataformaEmVigor {
  const f = DE_FABRICA[flutua.cara]
  return {
    cara: flutua.cara,
    metal: flutua.metal ?? f.metal,
    lateral: flutua.lateral ?? f.lateral,
    embaixo: flutua.embaixo ?? f.embaixo,
    altura: flutua.altura ?? f.altura,
    parapeito: flutua.parapeito ?? f.parapeito,
    segura: flutua.semBeirada !== true,
    balanco: { ligado: flutua.balanco?.desligado !== true, valor: flutua.balanco?.valor ?? f.balanco.valor },
    nuvens: { ligado: flutua.nuvens?.desligado !== true, valor: flutua.nuvens?.valor ?? f.nuvens.valor, velocidade: flutua.nuvens?.velocidade ?? f.nuvens.velocidade },
  }
}

const ehObjeto = (valor: unknown): valor is Record<string, unknown> => typeof valor === 'object' && valor !== null && !Array.isArray(valor)

function umDe<T extends string>(lista: readonly { id: T }[], valor: unknown): T | undefined {
  return lista.find(({ id }) => id === valor)?.id
}

/** O número na faixa, com uma casa; o de fábrica e o torto não se gravam. */
function numero(valor: unknown, minimo: number, maximo: number, padrao: number): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined
  const lido = Math.round(Math.min(maximo, Math.max(minimo, valor)) * 10) / 10
  return lido === padrao ? undefined : lido
}

function lerEfeito(valor: unknown, padrao: { valor: number; velocidade?: number }): { desligado?: true; valor?: number; velocidade?: number } | undefined {
  if (!ehObjeto(valor)) return undefined
  const forca = numero(valor.valor, FORCA_MINIMA, FORCA_MAXIMA, padrao.valor)
  const velocidade = padrao.velocidade === undefined ? undefined : numero(valor.velocidade, FORCA_MINIMA, FORCA_MAXIMA, padrao.velocidade)
  const lido = { ...(valor.desligado === true ? { desligado: true as const } : {}), ...(forca === undefined ? {} : { valor: forca }), ...(velocidade === undefined ? {} : { velocidade }) }
  return Object.keys(lido).length === 0 ? undefined : lido
}

/** A moldura do arquivo, da rede ou do painel, só com o que serve e difere da de fábrica; sem cara conhecida = `undefined`. */
export function lerPlataformaNoAr(valor: unknown): PlataformaNoAr | undefined {
  if (!ehObjeto(valor)) return undefined
  const cara = umDe(CARAS_DA_PLATAFORMA, valor.cara)
  if (cara === undefined) return undefined
  const f = DE_FABRICA[cara]
  const metal = umDe(METAIS_DA_PLATAFORMA, valor.metal)
  const embaixo = umDe(EMBAIXO_DA_PLATAFORMA, valor.embaixo)
  const lateral = numero(valor.lateral, 0, LATERAL_MAXIMA, f.lateral)
  const altura = numero(valor.altura, 0, ALTURA_MAXIMA, f.altura)
  const parapeito = typeof valor.parapeito === 'boolean' && valor.parapeito !== f.parapeito ? valor.parapeito : undefined
  const balanco = lerEfeito(valor.balanco, { valor: f.balanco.valor })
  const nuvens = lerEfeito(valor.nuvens, f.nuvens)
  return {
    cara,
    ...(metal === undefined || metal === f.metal ? {} : { metal }),
    ...(lateral === undefined ? {} : { lateral }),
    ...(embaixo === undefined || embaixo === f.embaixo ? {} : { embaixo }),
    ...(altura === undefined ? {} : { altura }),
    ...(parapeito === undefined ? {} : { parapeito }),
    ...(valor.semBeirada === true ? { semBeirada: true as const } : {}),
    ...(balanco === undefined ? {} : { balanco }),
    ...(nuvens === undefined ? {} : { nuvens }),
  }
}

/** O que o painel muda: só os campos pedidos; os dos efeitos se somam aos que já estavam. */
export interface MudancaDaPlataforma extends Partial<Omit<PlataformaNoAr, 'semBeirada' | 'balanco' | 'nuvens'>> {
  semBeirada?: boolean
  balanco?: { desligado?: boolean; valor?: number }
  nuvens?: { desligado?: boolean; valor?: number; velocidade?: number }
}

/** A moldura depois do pedido do painel. Trocar de cara guarda as escolhas que valem nas duas. */
export function comAMudancaNaPlataforma(antes: PlataformaNoAr, mudanca: MudancaDaPlataforma): PlataformaNoAr {
  const juntas = { ...antes, ...mudanca, balanco: { ...antes.balanco, ...mudanca.balanco }, nuvens: { ...antes.nuvens, ...mudanca.nuvens } }
  return lerPlataformaNoAr(juntas) ?? antes
}

/** Como a plataforma nasce no painel. */
export const PLATAFORMA_NOVA: PlataformaNoAr = { cara: 'ferro' }
