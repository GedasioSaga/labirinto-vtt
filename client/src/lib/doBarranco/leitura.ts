import type { BarrancoDoMapa, MapData, MaterialDoBarranco, QuadradoAlto, RampaDeBarranco, RegionPoint, RiscoDeBarranco, AlturaDoBarranco } from '../../types/map'
import { pisoDe, pisoLido } from '../pisos'
import { chaveDoQuadrado, NIVEL_MAXIMO, QUADRADO_DO_PROTOTIPO } from './medidas'

/**
 * O barranco do arquivo (que não é confiável), o barranco vazio e o mapa com
 * barranco. Saiu de `lib/barranco.ts` na Fase 3 do plano, sem mudar
 * comportamento.
 */

// ---------------------------------------------------------------------------
// Leitura do disco

function ehAltura(valor: unknown): valor is AlturaDoBarranco {
  return valor === 'baixo' || valor === 'medio' || valor === 'alto'
}

function numeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor)
}

function lerPonto(valor: unknown): RegionPoint | null {
  if (typeof valor !== 'object' || valor === null || !('x' in valor) || !('y' in valor)) return null
  const { x, y } = valor
  return numeroFinito(x) && numeroFinito(y) ? { x, y } : null
}

const MATERIAIS: readonly MaterialDoBarranco[] = ['terra', 'pedra', 'areia', 'neve', 'grama']

/** O material forçado de um item do arquivo; desconhecido (de uma versão mais nova) ou ausente = Automático. */
function materialLido(valor: object): { material?: MaterialDoBarranco } {
  const lido = 'material' in valor ? valor.material : undefined
  const material = MATERIAIS.find((m) => m === lido)
  return material === undefined ? {} : { material }
}

function lerRisco(valor: unknown): RiscoDeBarranco | null {
  if (typeof valor !== 'object' || valor === null || !('id' in valor) || !('pontos' in valor) || !('lado' in valor)) return null
  const { id, pontos, lado } = valor
  if (typeof id !== 'string' || id === '' || !Array.isArray(pontos) || (lado !== 1 && lado !== -1)) return null
  const lidos: RegionPoint[] = []
  for (const p of pontos) {
    const ponto = lerPonto(p)
    // Um ponto quebrado mudaria o risco inteiro: o risco sai todo.
    if (ponto === null) return null
    lidos.push(ponto)
  }
  if (lidos.length < 2) return null
  const altura = 'altura' in valor ? valor.altura : undefined
  return { id, pontos: lidos, lado, ...(altura === 'baixo' || altura === 'alto' ? { altura } : {}), ...materialLido(valor), ...pisoLido(valor) }
}

function lerQuadrado(valor: unknown): QuadradoAlto | null {
  if (typeof valor !== 'object' || valor === null || !('x' in valor) || !('y' in valor) || !('alturas' in valor)) return null
  const { x, y, alturas } = valor
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isInteger(x) || !Number.isInteger(y) || !Array.isArray(alturas)) return null
  const lidas = alturas.filter(ehAltura).slice(0, NIVEL_MAXIMO)
  if (lidas.length === 0 || lidas.length !== alturas.length) return null
  return { x, y, alturas: lidas, ...materialLido(valor), ...pisoLido(valor) }
}

function lerRampa(valor: unknown): RampaDeBarranco | null {
  if (typeof valor !== 'object' || valor === null || !('id' in valor) || !('x' in valor) || !('y' in valor)) return null
  const { id, x, y } = valor
  if (typeof id !== 'string' || id === '' || !numeroFinito(x) || !numeroFinito(y)) return null
  return { id, x, y, ...pisoLido(valor) }
}

function lerLista<T>(valor: unknown, ler: (item: unknown) => T | null): T[] {
  if (!Array.isArray(valor)) return []
  const lista: T[] = []
  for (const item of valor) {
    const lido = ler(item)
    if (lido !== null) lista.push(lido)
  }
  return lista
}

/** Quadrado repetido (mesmo x, y e piso): fica o último, como o pincel faria. */
function semRepetidos(quadrados: QuadradoAlto[]): QuadradoAlto[] {
  const porChave = new Map<string, QuadradoAlto>()
  for (const q of quadrados) porChave.set(chaveDoQuadrado(q.x, q.y, pisoDe(q)), q)
  return porChave.size === quadrados.length ? quadrados : [...porChave.values()]
}

/**
 * O barranco do arquivo, ou `undefined` (sem o campo, ou sem nada válido). O
 * arquivo não é confiável: item torto sai, e o resto fica.
 */
export function lerBarranco(valor: unknown): BarrancoDoMapa | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  const quadrado = 'quadrado' in valor ? valor.quadrado : undefined
  const origem = 'origem' in valor ? lerPonto(valor.origem) : null
  const riscos = lerLista('riscos' in valor ? valor.riscos : undefined, lerRisco)
  const quadrados = semRepetidos(lerLista('quadrados' in valor ? valor.quadrados : undefined, lerQuadrado))
  const rampas = lerLista('rampas' in valor ? valor.rampas : undefined, lerRampa)
  if (riscos.length === 0 && quadrados.length === 0 && rampas.length === 0) return undefined
  // Quadrado sem medida válida não tem onde ficar: os quadrados saem, o resto fica.
  const medida = numeroFinito(quadrado) && quadrado > 0 ? quadrado : null
  if (medida === null && riscos.length === 0 && rampas.length === 0) return undefined
  return { quadrado: medida ?? QUADRADO_DO_PROTOTIPO, origem: origem ?? { x: 0, y: 0 }, riscos, quadrados: medida === null ? [] : quadrados, rampas }
}

/** Um barranco vazio, com o quadrado na grade de agora do mapa. */
export function barrancoVazio(map: Pick<MapData, 'grid' | 'gridOffset'>): BarrancoDoMapa {
  return { quadrado: map.grid > 0 ? map.grid : 64, origem: map.gridOffset ?? { x: 0, y: 0 }, riscos: [], quadrados: [], rampas: [] }
}

/** O barranco do mapa, ou um vazio na grade dele para começar a desenhar. */
export function barrancoOuVazio(map: Pick<MapData, 'grid' | 'gridOffset' | 'barranco'>): BarrancoDoMapa {
  return map.barranco ?? barrancoVazio(map)
}

/** Não tem risco, quadrado nem rampa? */
export function barrancoEstaVazio(b: BarrancoDoMapa | undefined): boolean {
  return b === undefined || (b.riscos.length === 0 && b.quadrados.length === 0 && b.rampas.length === 0)
}

/** O mapa com este barranco. Vazio tira o campo (o mapa volta a ser o de antes do barranco). */
export function comBarranco(map: MapData, b: BarrancoDoMapa): MapData {
  if (!barrancoEstaVazio(b)) return { ...map, barranco: b }
  if (map.barranco === undefined) return map
  const { barranco: _semBarranco, ...resto } = map
  return resto
}
