/**
 * A ÁGUA VIVA (31/12/2026): as quatro medidas, de 0 a 100, que dão a ela a cara do protótipo do relevo. Ausente = o desenho de sempre.
 * O rio e o lago do relevo nascem com elas; as outras águas começam do 0. Pura.
 */
import type { Agua, MapData } from '../../types/map'

export const CAMPOS_VIVOS = ['funda', 'veios', 'beiraQuebrada', 'nevoaDaQueda'] as const
export type CampoVivo = (typeof CAMPOS_VIVOS)[number]
export type AguaViva = Pick<Agua, CampoVivo>

/** A cara de fábrica: os valores em que o programa e o protótipo aprovado ficam iguais. */
export const VIVA_DE_FABRICA = { funda: 75, veios: 65, beiraQuebrada: 60, nevoaDaQueda: 60 } as const
/** A lava só tem a beira e a brasa do pé. */
export const LAVA_VIVA_DE_FABRICA = { beiraQuebrada: 55, nevoaDaQueda: 55 } as const

/** Para trocar a cara inteira: apaga as quatro antes de pôr as da outra. */
export const SEM_VIVA: AguaViva = { funda: undefined, veios: undefined, beiraQuebrada: undefined, nevoaDaQueda: undefined }

/** As medidas que esta água tem, sem as ausentes. O 0 fica: é "desliguei", e não "nunca escolhi". */
export function vivaDa(agua: AguaViva): AguaViva {
  const viva: AguaViva = {}
  for (const campo of CAMPOS_VIVOS) if (agua[campo] !== undefined) viva[campo] = agua[campo]
  return viva
}

const medida = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : undefined)

/** As medidas do arquivo; a torta sai. */
export function lerViva(raw: Readonly<Record<string, unknown>>): AguaViva {
  const viva: AguaViva = {}
  for (const campo of CAMPOS_VIVOS) {
    const v = medida(raw[campo])
    if (v !== undefined) viva[campo] = v
  }
  return viva
}

/** De 0 a 1, com o ausente no 0: o que o campo e a cortina levam ao desenho. */
export function forcasDaViva(agua: AguaViva): Readonly<Record<CampoVivo, number>> {
  const forca = (campo: CampoVivo): number => (medida(agua[campo]) ?? 0) / 100
  return { funda: forca('funda'), veios: forca('veios'), beiraQuebrada: forca('beiraQuebrada'), nevoaDaQueda: forca('nevoaDaQueda') }
}

/**
 * Ao abrir o arquivo: a água presa ao relevo que nunca teve estas medidas ganha as de fábrica (o relevo nasceu com a água chapada). Toda
 * outra água abre como estava.
 */
export function comORelevoVivo(aguas: Pick<MapData, 'aguas'>, { alturas }: Pick<MapData, 'alturas'>): Pick<MapData, 'aguas'> {
  if (aguas.aguas === undefined || alturas === undefined) return aguas
  const presas = new Set(alturas.flatMap((andar) => andar.formas.flatMap((f) => (f.tipo === 'rio' || f.tipo === 'lago' ? [f.agua] : []))))
  if (presas.size === 0) return aguas
  return { aguas: aguas.aguas.map((a) => (presas.has(a.id) && CAMPOS_VIVOS.every((campo) => a[campo] === undefined) ? { ...a, ...(a.liquido === 'lava' ? LAVA_VIVA_DE_FABRICA : VIVA_DE_FABRICA) } : a)) }
}
