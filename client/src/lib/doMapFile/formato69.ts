/**
 * O FORMATO 69 DO MAPA (31/12/2026): os formatos da cidade, com o castelo, o muro que segura um degrau, as praças e o parque; a água de rio por
 * dentro dela e a ponte com torres; a neve, a mata, o pântano e a terra seca em volta; e as ruas acesas. O app de antes jogaria fora, sem aviso,
 * o que não conhece. Com o 69 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'
import type { CidadeDoMapa, EscolhasDaCidade } from '../../types/mapa/cidade'
import type { ObraDaRua } from '../../types/mapa/cidadeDoMar'
import type { QualTerreno } from '../../types/mapa/terrenoDaCidade'

export type MapaDoFormato69 = Pick<MapData, 'floor'> & Partial<Pick<MapData, 'cidade'>>

const TERRENOS_NOVOS: ReadonlySet<QualTerreno> = new Set<QualTerreno>(['neve', 'mata', 'pantano', 'seca'])
/** Até aqui o app de antes já punha uma torre a cada tanto. */
const TORRES_DE_ANTES = 40

const comTorres = ({ travessia, deAntes, trechos }: ObraDaRua): boolean => travessia === 'torres' || deAntes === 'torres' || trechos.some(([tipo]) => tipo === 'torres')
const terrenoNovo = ({ terreno }: Pick<CidadeDoMapa, 'terreno'>): boolean => terreno !== undefined && TERRENOS_NOVOS.has(terreno.qual)
const escolhaNova = (e: EscolhasDaCidade): boolean => e.formato !== undefined || e.ruasAcesas !== undefined || terrenoNovo(e)

const cidadeNova = (c: CidadeDoMapa): boolean =>
  c.ruasAcesas !== undefined || c.mar?.doce === true || c.mar?.abismo === true || terrenoNovo(c) || (c.monumentos ?? []).some((m) => m.tipo === 'castelo') ||
  (c.muralhas ?? []).some((m) => m.degrau !== undefined || m.cadaTorre > TORRES_DE_ANTES) ||
  (c.pronta !== undefined && (c.pronta.manchas !== undefined || escolhaNova(c.pronta.escolhas)))

export const usaCampoDoFormato69 = ({ floor, cidade }: MapaDoFormato69): boolean =>
  (cidade !== undefined && cidadeNova(cidade)) || floor.some((p) => p.largo !== undefined || (p.obra !== undefined && comTorres(p.obra)))
