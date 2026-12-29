/**
 * O PÓRTICO DETECTOR DE METAIS (28/12/2026): acende e apita quando uma ficha passa entre os postes. Ligado e desligado É a versão do
 * objeto ('ligado'), para a luzinha verde do desenho e o apito nunca discordarem.
 *
 * `Prop.detector` guarda só o que o mestre mudou: o tempo aceso, a força da luz e o volume do apito. Ausente = como nasce. Quem passou
 * é conta de `regras/detectorDeMetais.ts`; a luz e o som são de `components/detector/`. Pura.
 *
 * SÓ APITA COM METAL (29/12/2026, `soMetal`): quem leva metal é conta do mestre, com a mochila (`regras/metalNaMochila.ts`), e a tela
 * da jogadora acende quando ele avisa. Ausente = apita com qualquer um, como antes.
 */
import type { DetectorDoObjeto, Prop } from '../../types/mapa/objetos'
import { versaoEmVigor } from './versoes'

/** Os números com o de fábrica, e o "Só apita com metal" só quando ligado. */
export type DetectorEmVigor = Required<Omit<DetectorDoObjeto, 'soMetal'>> & Pick<DetectorDoObjeto, 'soMetal'>
/** O que o painel muda. `soMetal: false` desliga: o campo só se grava ligado. */
export type MudancaDoDetector = Omit<DetectorDoObjeto, 'soMetal'> & { soMetal?: boolean }

export const SEGUNDOS_DO_DETECTOR = { minimo: 0.5, maximo: 6, padrao: 2 } as const
/** A força da luz e o volume do apito; 0 = sem. */
export const FORCA_DO_DETECTOR = { minima: 0, maxima: 1, padrao: 1 } as const

export const VERSAO_LIGADA = 'ligado'
export const VERSAO_DESLIGADA = 'desligado'

export function ehDetector(tipo: string | undefined): boolean {
  return tipo === 'porticoDetector'
}

export function detectorLigado(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao'>): boolean {
  return ehDetector(prop.mobilia) && versaoEmVigor(prop.mobilia, prop.mobiliaVersao) === VERSAO_LIGADA
}

/** O número na faixa e com as casas da barra; torto ou igual ao de fábrica não se grava. */
function numeroMudado(valor: unknown, minimo: number, maximo: number, padrao: number): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined
  const numero = Math.round(Math.min(maximo, Math.max(minimo, valor)) * 100) / 100
  return numero === padrao ? undefined : numero
}

const forcaMudada = (valor: unknown): number | undefined => numeroMudado(valor, FORCA_DO_DETECTOR.minima, FORCA_DO_DETECTOR.maxima, FORCA_DO_DETECTOR.padrao)

/** O que vale do campo lido do disco, da rede ou do painel; nada diferente de como nasce = `undefined`. */
export function lerDetector(tipo: string | undefined, valor: unknown): DetectorDoObjeto | undefined {
  if (!ehDetector(tipo) || typeof valor !== 'object' || valor === null) return undefined
  const segundos = 'segundos' in valor ? numeroMudado(valor.segundos, SEGUNDOS_DO_DETECTOR.minimo, SEGUNDOS_DO_DETECTOR.maximo, SEGUNDOS_DO_DETECTOR.padrao) : undefined
  const luz = 'luz' in valor ? forcaMudada(valor.luz) : undefined
  const som = 'som' in valor ? forcaMudada(valor.som) : undefined
  const soMetal = 'soMetal' in valor && valor.soMetal === true
  if (segundos === undefined && luz === undefined && som === undefined && !soMetal) return undefined
  return { ...(segundos === undefined ? {} : { segundos }), ...(luz === undefined ? {} : { luz }), ...(som === undefined ? {} : { som }), ...(soMetal ? { soMetal } : {}) }
}

/** O objeto com o campo lido (ou sem ele). Nada a mudar: o mesmo objeto. */
export function comDetector(prop: Prop, valor: unknown): Prop {
  const detector = lerDetector(prop.mobilia, valor)
  if (detector === undefined) {
    if (!('detector' in prop)) return prop
    const { detector: _detector, ...sem } = prop
    return sem
  }
  const antes = prop.detector
  const igual =
    antes !== undefined && antes.segundos === detector.segundos && antes.luz === detector.luz && antes.som === detector.som && antes.soMetal === detector.soMetal && Object.keys(antes).length === Object.keys(detector).length
  return igual ? prop : { ...prop, detector }
}

/** O que vale agora no objeto. */
export function detectorEmVigor(prop: Pick<Prop, 'detector'>): DetectorEmVigor {
  const { segundos = SEGUNDOS_DO_DETECTOR.padrao, luz = FORCA_DO_DETECTOR.padrao, som = FORCA_DO_DETECTOR.padrao, soMetal } = prop.detector ?? {}
  return { segundos, luz, som, ...(soMetal === undefined ? {} : { soMetal }) }
}
