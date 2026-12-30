/**
 * O ÍNDICE DO CÉU (30/12/2026): as versões dos seis que voam e das seis peças avulsas, no molde de `../vapor/indice.ts`.
 *
 * Os que voam têm uma volta a mais: os gomos, as hélices, a escada e o emblema (a `variante` do desenho, `lib/mobilia/dirigivel.ts`) mudam
 * a parte que gira, e não só a pintura. Por isso a versão é montada por escolha e fica guardada: montar é só juntar funções, sem pintar nada.
 */
import { DESTRUIDO } from '../../../../lib/mobilia/destrocos'
import { ehDirigivel, formaDaVariante, type FormaDoDirigivel, type TipoQueVoa } from '../../../../lib/mobilia/dirigivel'
import { IDS_DO_CEU, type IdDoCeu } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { Estado, VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { ancoraDeCeu, escadaDeCorda, heliceDeAeronave, motorDeAeronave, sacosDeLastro, torreDeAtracar } from './avulsas'
import { dirigivelDeGomos } from './deGomos'
import { dirigivelDeGomosCaido } from './destrocosDeGomos'
import { dirigivelDeCargaCaido, dirigivelDeGuerraCaido } from './destrocosGrandes'
import { balaoDeCestoCaido, dirigivelPequenoCaido, planadorAVaporCaido } from './destrocosPequenos'
import { dirigivelDeCarga, dirigivelDeGuerra } from './grandes'
import { balaoDeCesto, dirigivelPequeno, planadorAVapor } from './pequenos'

const QUE_VOAM: Readonly<Record<TipoQueVoa, (estado: Estado, forma: FormaDoDirigivel) => VersaoDaMaquina>> = {
  dirigivelDeGomos, dirigivelPequeno, dirigivelDeCarga, dirigivelDeGuerra, balaoDeCesto, planadorAVapor,
}
/** Os mesmos seis depois da queda, em desenhos próprios: nada se mexe neles. */
const CAIDOS: Readonly<Record<TipoQueVoa, (forma: FormaDoDirigivel) => VersaoDaMaquina>> = {
  dirigivelDeGomos: dirigivelDeGomosCaido, dirigivelDeCarga: dirigivelDeCargaCaido, dirigivelDeGuerra: dirigivelDeGuerraCaido,
  dirigivelPequeno: dirigivelPequenoCaido, balaoDeCesto: balaoDeCestoCaido, planadorAVapor: planadorAVaporCaido,
}
/** O id gravado de cada estado; o primeiro é o de fábrica. */
const ESTADO_DA_VERSAO: Readonly<Record<string, Estado>> = { novo: 'nova', gasto: 'gasta', avariado: 'quebrada' }

const AVULSAS: Readonly<Record<Exclude<IdDoCeu, TipoQueVoa>, VersoesDaMaquina>> = { torreDeAtracar, heliceDeAeronave, motorDeAeronave, ancoraDeCeu, escadaDeCorda, sacosDeLastro }

const montadas = new Map<string, VersaoDaMaquina>()

/** A versão da peça com o que ela mexe e solta; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDoCeu(tipo: TipoMobilia, versao: string | undefined, variante = 0): VersaoDaMaquina | null {
  if (!ehDirigivel(tipo)) {
    const versoes = Object.hasOwn(AVULSAS, tipo) ? AVULSAS[tipo as keyof typeof AVULSAS] : undefined // as: a chave existe na tabela
    return versoes?.[versao ?? Object.keys(versoes)[0]] ?? null
  }
  const estado = versao === DESTRUIDO ? null : ESTADO_DA_VERSAO[versao ?? 'novo']
  if (estado === undefined) return null
  const chave = `${tipo}|${versao}|${variante}`
  let montada = montadas.get(chave)
  if (montada === undefined) {
    const forma = formaDaVariante(tipo, variante)
    montada = estado === null ? CAIDOS[tipo](forma) : QUE_VOAM[tipo](estado, forma)
    montadas.set(chave, montada)
  }
  return montada
}

const idsDasVersoes = (tipo: IdDoCeu): string[] => ehDirigivel(tipo) ? [...Object.keys(ESTADO_DA_VERSAO), DESTRUIDO] : Object.keys(AVULSAS[tipo])

/** O desenho inteiro da versão, com a forma que a peça tem agora. */
const inteira = (tipo: IdDoCeu, id: string): MontarMovel => (c, cena) => versaoDoCeu(tipo, id, c.variante)?.inteira(c, cena)

function porId<T>(fazer: (tipo: IdDoCeu) => T): Record<IdDoCeu, T> {
  return Object.fromEntries(IDS_DO_CEU.map((id) => [id, fazer(id)])) as Record<IdDoCeu, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DO_CEU: Record<IdDoCeu, MontarMovel> = porId((tipo) => inteira(tipo, idsDasVersoes(tipo)[0]))
/** As outras versões, sem a 1ª. */
export const VERSOES_DO_CEU: Record<IdDoCeu, VersoesDesenhadas> = porId((tipo) => Object.fromEntries(idsDasVersoes(tipo).slice(1).map((id) => [id, inteira(tipo, id)])))

const tiposCom = (parte: 'mexe' | 'vapor'): ReadonlySet<TipoMobilia> => new Set(IDS_DO_CEU.filter((tipo) => idsDasVersoes(tipo).some((id) => versaoDoCeu(tipo, id)?.[parte] !== null)))
export const TIPOS_DO_CEU_QUE_MEXEM = tiposCom('mexe')
export const TIPOS_DO_CEU_COM_NUVEM = tiposCom('vapor')
