import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { opcoesDaPlanta, type OpcoesDaPlanta } from './limitesDaPlanta'
import { serveOTipo, TIPOS_DE_CASA, type TipoDeCasa } from './programa'

/*
 * O TIPO DA CASA (§2.2, fim): o sugerido da tela hoje e o da zona na V4. `uso` é texto opcional até o tipo de uso da
 * V4 existir (ele troca o texto quando nascer).
 */

/** Os tipos que servem a esta casa, na ordem da tela; a casa de um cômodo só até `casasDoUmComodo`. */
export function tiposQueServem(epoca: Epoca, padrao: PadraoDaZona, casas: number, opcoes: OpcoesDaPlanta = {}): TipoDeCasa[] {
  const limite = opcoesDaPlanta(opcoes).casasDoUmComodo
  return TIPOS_DE_CASA.filter((t) => serveOTipo(t, epoca, padrao) && (t !== 'umComodo' || casas <= limite))
}

/** O uso que pede a Casa do mercador: `comercio`, ou um texto (o nome da sala) que diz loja. */
const pedeLoja = (uso: string): boolean => uso === 'comercio' || /\bloja\b/i.test(uso)

/**
 * O tipo sugerido: com uso de comércio (ou o nome dizendo loja) no medieval, a Casa do mercador (se serve à riqueza);
 * senão, moderno → Apartamento; rico → Casa do senhor; pobre medieval → Casa de um cômodo só se couber (sem `casas`,
 * cabe), senão Casa de família; o resto, Casa de família.
 */
export function tipoDaCasaPara(uso: string | undefined, padrao: PadraoDaZona, epoca: Epoca, casas?: number, opcoes: OpcoesDaPlanta = {}): TipoDeCasa {
  if (uso !== undefined && epoca === 'medieval' && pedeLoja(uso) && serveOTipo('mercador', epoca, padrao)) return 'mercador'
  if (epoca === 'moderno') return 'apartamento'
  if (padrao === 'rico') return 'senhor'
  if (padrao === 'pobre') {
    const cabe = casas === undefined || casas <= opcoesDaPlanta(opcoes).casasDoUmComodo
    return cabe ? 'umComodo' : 'familia'
  }
  return 'familia'
}
