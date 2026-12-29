/**
 * QUEM PASSOU PELO PÓRTICO DETECTOR (28/12/2026). Pura: compara onde as fichas estavam com onde estão e devolve os pórticos por onde
 * alguém passou. Cada tela faz a conta com as fichas que ELA mostra: o NPC que a jogadora não vê não apita na tela dela, e nada disso
 * vai pela rede.
 *
 * SÓ APITA COM METAL (29/12/2026): a exceção. A mochila só o mestre conhece, então quem decide é ele: a tela da jogadora não tem
 * `levaMetal`, não apita sozinha nesse pórtico e espera o aviso (`net/sessao/detectorNaSessao.ts`).
 */
import { detectorLigado } from '../lib/mobilia/detector'
import { pisoDe } from '../lib/pisoDaEntidade'
import type { Prop, RegionPoint, Token } from '../types/map'
import { naPlantaDaPeca } from './abreEFecha/estado'

export type FichaNoMapa = Pick<Token, 'id' | 'x' | 'y' | 'piso'>

/** A planta do pórtico no tamanho de fábrica, em casas a partir do centro: a linha dos postes corre em x. */
export const PLANTA_DO_PORTICO = {
  largura: 1.4,
  altura: 0.5,
  /** Do centro à face de dentro de cada poste. */
  vao: 0.546,
  /** Do centro ao meio de cada poste. */
  poste: 0.623,
} as const

export const naPlantaDoPortico = (portico: Prop, ponto: RegionPoint): RegionPoint => naPlantaDaPeca(portico, PLANTA_DO_PORTICO.largura, PLANTA_DO_PORTICO.altura, ponto)

/** Os pórticos que apitam: ligados, à vista e com medida. */
export function porticosLigados(props: readonly Prop[]): readonly Prop[] {
  return props.filter((prop) => detectorLigado(prop) && prop.hidden !== true && prop.width > 0 && prop.height > 0)
}

/** Entre os postes, na espessura deles. */
const naLinha = ({ x, y }: RegionPoint): boolean => Math.abs(x) < PLANTA_DO_PORTICO.vao && Math.abs(y) <= PLANTA_DO_PORTICO.altura / 2

/** De um lado ao outro da linha dos postes, em reta, pelo vão. */
function cruzaOVao(de: RegionPoint, para: RegionPoint): boolean {
  if (de.y * para.y >= 0) return false
  const x = de.x + ((para.x - de.x) * de.y) / (de.y - para.y)
  return Math.abs(x) < PLANTA_DO_PORTICO.vao
}

function passou(portico: Prop, antes: RegionPoint, agora: RegionPoint): boolean {
  const [de, para] = [naPlantaDoPortico(portico, antes), naPlantaDoPortico(portico, agora)]
  // Quem já estava na linha disparou quando chegou.
  return !naLinha(de) && (naLinha(para) || cruzaOVao(de, para))
}

/**
 * Os pórticos ligados e a ficha que passou por cada um entre as duas fotos. A ficha que não estava na foto de antes (acabou de
 * entrar, saiu da névoa) e a que trocou de piso não contam: não há caminho entre os dois lugares.
 *
 * Os objetos e as fichas têm de ser do MESMO andar, o que a tela mostra. A conta não compara o piso dos dois: o objeto que chega à
 * jogadora vem sem ele (`propForPlayer`), e comparar deixaria o pórtico mudo para ela fora do térreo.
 */
export function passagensPeloPortico<F extends FichaNoMapa>(props: readonly Prop[], antes: readonly FichaNoMapa[], agora: readonly F[]): { portico: Prop; ficha: F }[] {
  const porticos = porticosLigados(props)
  if (porticos.length === 0) return []
  const deAntes = new Map(antes.map((ficha) => [ficha.id, ficha]))
  const andaram = agora.flatMap((ficha) => {
    const de = deAntes.get(ficha.id)
    return de === undefined || (de.x === ficha.x && de.y === ficha.y) || pisoDe(de) !== pisoDe(ficha) ? [] : [{ de, para: ficha }]
  })
  return porticos.flatMap((portico) => andaram.filter(({ de, para }) => passou(portico, de, para)).map(({ para }) => ({ portico, ficha: para })))
}

/** Os que acendem agora. `levaMetal` (a ficha, pelo id) só a tela do mestre tem: sem ele, o "Só apita com metal" fica quieto. */
export function quemPassou(props: readonly Prop[], antes: readonly FichaNoMapa[], agora: readonly FichaNoMapa[], levaMetal?: (fichaId: string) => boolean): string[] {
  const acendem = passagensPeloPortico(props, antes, agora).filter(({ portico, ficha }) => portico.detector?.soMetal !== true || levaMetal?.(ficha.id) === true)
  return [...new Set(acendem.map(({ portico }) => portico.id))]
}
