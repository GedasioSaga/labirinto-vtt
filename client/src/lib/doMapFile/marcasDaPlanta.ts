/**
 * AS MARCAS DA PLANTA DA CASA na leitura do arquivo (Cidade viva, parte 5, P0;
 * `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §5): `Wall.planta`, `Prop.planta` e
 * `Region.planta`, todas opcionais. O mapa antigo, sem elas, abre igual (a mesma
 * referência). Torta sai campo a campo: a marca torta sai e a parede, o móvel ou a
 * sala ficam; na planta da sala, o cômodo torto sai sozinho e o resto vale.
 */
import type { ComodoDaPlanta, MarcaDaPlantaNaParede, MarcaDaPlantaNoMovel, PlantaDaCasa, Prop, Region, Wall } from '../../types/map'
import { EPOCAS, PADROES_DA_ZONA } from '../../types/mapa/epoca'
import { MAX_CASAS_DE_LADO } from '../../regras/interior/gradeDaSala'
import { ehTextoAte, isRecord } from '../fio/validar'

/** Teto de cada texto da marca (o id da sala, a assinatura, o tipo e a estratégia). */
export const TEXTO_MAXIMO_DA_MARCA = 200
/** Teto do nome do uso de um cômodo (`quarto`, `salaDeEstar`...). */
export const USO_MAXIMO_DO_COMODO = 40
/** Teto de cômodos numa planta: o que passa é cortado. */
export const TETO_DE_COMODOS = 40
/** A maior âncora: a última casa da maior grade que a regra arranja. */
export const ANCORA_MAXIMA = MAX_CASAS_DE_LADO * MAX_CASAS_DE_LADO

function ehTextoDaMarca(valor: unknown): valor is string {
  return ehTextoAte(valor, 1, TEXTO_MAXIMO_DA_MARCA)
}

export function lerMarcaDaParede(valor: unknown): MarcaDaPlantaNaParede | undefined {
  if (!isRecord(valor) || !ehTextoDaMarca(valor.casa) || !ehTextoDaMarca(valor.assinatura)) return undefined
  return { casa: valor.casa, assinatura: valor.assinatura, ...(valor.deFora === true ? { deFora: true } : {}) }
}

export function lerMarcaDoMovel(valor: unknown): MarcaDaPlantaNoMovel | undefined {
  if (!isRecord(valor) || !ehTextoDaMarca(valor.casa)) return undefined
  const posto = lerPosto(valor.posto)
  return { casa: valor.casa, ...(posto === undefined ? {} : { posto }) }
}

function lerPosto(valor: unknown): MarcaDaPlantaNoMovel['posto'] {
  if (!isRecord(valor)) return undefined
  const { x, y, giro } = valor
  if (typeof x !== 'number' || typeof y !== 'number' || typeof giro !== 'number' || ![x, y, giro].every(Number.isFinite)) return undefined
  return { x, y, giro }
}

function lerComodo(valor: unknown): ComodoDaPlanta | null {
  if (!isRecord(valor)) return null
  const { ancora, uso } = valor
  if (typeof ancora !== 'number' || !Number.isInteger(ancora) || ancora < 0 || ancora > ANCORA_MAXIMA) return null
  if (!ehTextoAte(uso, 1, USO_MAXIMO_DO_COMODO)) return null
  return { ancora, uso }
}

/** A planta sem tipo, estratégia, vez inteira ou lista de cômodos sai inteira; o cômodo torto sai sozinho. */
export function lerPlantaDaCasa(valor: unknown): PlantaDaCasa | undefined {
  if (!isRecord(valor)) return undefined
  const { tipo, estrategia, vez, comodos } = valor
  if (!ehTextoDaMarca(tipo) || !ehTextoDaMarca(estrategia) || typeof vez !== 'number' || !Number.isSafeInteger(vez) || !Array.isArray(comodos)) return undefined
  const lidos: ComodoDaPlanta[] = []
  for (const item of comodos) {
    if (lidos.length >= TETO_DE_COMODOS) break
    const comodo = lerComodo(item)
    if (comodo !== null) lidos.push(comodo)
  }
  const epoca = EPOCAS.find((e) => e === valor.epoca)
  const padrao = PADROES_DA_ZONA.find((p) => p === valor.padrao)
  const { semente, vezDosMoveis } = valor
  return {
    tipo, estrategia, vez, comodos: lidos,
    ...(epoca === undefined ? {} : { epoca }),
    ...(padrao === undefined ? {} : { padrao }),
    ...(typeof semente === 'number' && Number.isSafeInteger(semente) ? { semente } : {}),
    ...(typeof vezDosMoveis === 'number' && Number.isSafeInteger(vezDosMoveis) && vezDosMoveis >= 1 ? { vezDosMoveis } : {}),
  }
}

/** A parede lida do arquivo com a marca conferida: sem o campo, a mesma parede. */
export function paredeComPlantaDoArquivo(parede: Wall): Wall {
  if (!Object.hasOwn(parede, 'planta')) return parede
  const { planta: bruta, ...sem } = parede
  const planta = lerMarcaDaParede(bruta)
  return planta === undefined ? sem : { ...sem, planta }
}

/** O móvel lido do arquivo com a marca conferida: sem o campo, o mesmo móvel. */
export function movelComPlantaDoArquivo(movel: Prop): Prop {
  if (!Object.hasOwn(movel, 'planta')) return movel
  const { planta: bruta, ...sem } = movel
  const planta = lerMarcaDoMovel(bruta)
  return planta === undefined ? sem : { ...sem, planta }
}

/** A sala lida do arquivo com a planta conferida: sem o campo, a mesma sala. */
export function salaComPlantaDoArquivo(sala: Region): Region {
  if (!Object.hasOwn(sala, 'planta')) return sala
  const { planta: bruta, ...sem } = sala
  const planta = lerPlantaDaCasa(bruta)
  return planta === undefined ? sem : { ...sem, planta }
}
