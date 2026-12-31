/** O ÍNDICE DA 2ª PARTE DOS PONTOS TURÍSTICOS (31/12/2026): as versões de cada peça, com o que ela mexe. No molde de `../indice.ts`. */
import { ehDoPasseio, IDS_DOS_PASSEIOS, type IdDoPasseio } from '../../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../../vapor/apoio'
import type { VersoesDesenhadas } from '../../versoes'
import { piscinaDeTermas, quadraDeAreia, quiosqueDePalha, trampolim } from './aguas'
import { abrigoDoBicho, bichoDoZoologico } from './bichos'
import { corridaDeAnimais } from './corrida'
import { arquibancadaLonga, campoDoEstadio, placarDoEstadio, torreDeLuz } from './estadio'
import { arcoDeLanternas, barracaDaFeira } from './feiraNoturna'
import { lunetaDeMirante, torreDoRelogio } from './mirante'
import { esqueletoGigante, vitrineDeMuseu } from './museu'

const VERSOES: Readonly<Record<IdDoPasseio, VersoesDaMaquina>> = {
  torreDoRelogio, lunetaDeMirante, piscinaDeTermas, trampolim, quadraDeAreia, quiosqueDePalha, bichoDoZoologico, abrigoDoBicho,
  esqueletoGigante, vitrineDeMuseu, barracaDaFeira, arcoDeLanternas, arquibancadaLonga, campoDoEstadio, torreDeLuz, placarDoEstadio, corridaDeAnimais,
}

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDoPasseio(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  if (!ehDoPasseio(tipo)) return null
  const versoes = VERSOES[tipo]
  return versoes[versao ?? Object.keys(versoes)[0]] ?? null
}

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDoPasseio, T> {
  return Object.fromEntries(IDS_DOS_PASSEIOS.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDoPasseio, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DOS_PASSEIOS: Record<IdDoPasseio, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DOS_PASSEIOS: Record<IdDoPasseio, VersoesDesenhadas> = porId((versoes) => Object.fromEntries(Object.entries(versoes).slice(1).map(([id, v]) => [id, v.inteira])))
const comAlguma = (tem: (v: VersaoDaMaquina) => boolean): ReadonlySet<TipoMobilia> => new Set(IDS_DOS_PASSEIOS.filter((id) => Object.values(VERSOES[id]).some(tem)))
/** Os tipos com peça que mexe em alguma versão, e os que soltam vapor. */
export const TIPOS_DOS_PASSEIOS_QUE_MEXEM = comAlguma((v) => v.mexe !== null)
export const TIPOS_DOS_PASSEIOS_COM_NUVEM = comAlguma((v) => v.vapor !== null)
