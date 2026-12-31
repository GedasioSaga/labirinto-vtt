/** A LEITURA DOS RAIOS NUMA ÁREA (31/12/2026), do arquivo do mapa: a área torta sai sozinha, e o número fora da faixa volta para ela. Pura. */
import { ehPiso } from '../../lib/pisoDaEntidade'
import type { RegionPoint } from '../../types/map'
import type { AreaDeRaios, FormaDaArea } from '../../types/mapa/raiosNaArea'
import { lerRaioQueFere } from './leitura'
import { AREAS_DE_RAIOS_MAX, LIMITES_DA_AREA, PONTOS_DA_AREA_MAX } from './limites'

const ID_MAXIMO = 200

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const ehNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const naFaixa = (v: unknown, { minimo, maximo, padrao }: { readonly minimo: number; readonly maximo: number; readonly padrao: number }): number => (ehNumero(v) ? Math.min(maximo, Math.max(minimo, v)) : padrao)

function lerPontos(valor: unknown): RegionPoint[] | null {
  if (!Array.isArray(valor) || valor.length < 3 || valor.length > PONTOS_DA_AREA_MAX) return null
  const pontos = valor.flatMap((p: unknown) => (ehObjeto(p) && ehNumero(p.x) && ehNumero(p.y) ? [{ x: p.x, y: p.y }] : []))
  return pontos.length === valor.length ? pontos : null
}

function lerForma(valor: unknown): FormaDaArea | null {
  if (!ehObjeto(valor)) return null
  if (valor.tipo === 'mao') {
    const pontos = lerPontos(valor.pontos)
    return pontos === null ? null : { tipo: 'mao', pontos }
  }
  const { x, y, largura, altura, raio } = valor
  if (!ehNumero(x) || !ehNumero(y)) return null
  if (valor.tipo === 'circulo') return ehNumero(raio) && raio > 0 ? { tipo: 'circulo', x, y, raio } : null
  if (valor.tipo !== 'retangulo' || !ehNumero(largura) || !ehNumero(altura) || largura <= 0 || altura <= 0) return null
  return { tipo: 'retangulo', x, y, largura, altura }
}

function lerArea(valor: unknown): AreaDeRaios | null {
  if (!ehObjeto(valor) || typeof valor.id !== 'string' || valor.id === '' || valor.id.length > ID_MAXIMO) return null
  const forma = lerForma(valor.forma)
  if (forma === null) return null
  const fere = lerRaioQueFere(valor.fere)
  return {
    id: valor.id,
    forma,
    porMinuto: naFaixa(valor.porMinuto, LIMITES_DA_AREA.porMinuto),
    forca: naFaixa(valor.forca, LIMITES_DA_AREA.forca),
    ...(ehPiso(valor.piso) && valor.piso !== 0 ? { piso: valor.piso } : {}),
    ...(ehNumero(valor.duraS) ? { duraS: naFaixa(valor.duraS, LIMITES_DA_AREA.duraS) } : {}),
    ...(valor.soNosAltos === true ? { soNosAltos: true } : {}),
    ...(fere === undefined ? {} : { fere }),
    ...(valor.semSom === true ? { semSom: true } : {}),
  }
}

/** `undefined` = nenhuma. Duas com o mesmo id: vale a primeira. */
export function lerAreasDeRaios(valor: unknown): AreaDeRaios[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const areas = new Map<string, AreaDeRaios>()
  for (const crua of valor) {
    const area = lerArea(crua)
    if (area !== null && !areas.has(area.id) && areas.size < AREAS_DE_RAIOS_MAX) areas.set(area.id, area)
  }
  return areas.size === 0 ? undefined : [...areas.values()]
}
