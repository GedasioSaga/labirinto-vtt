import type { Prop, SomDoObjeto } from '../../../types/map'
import { somLigado } from '../../brilhoESomDoObjeto'
import { faseDoId, faseNaBatida } from '../../ritmoDaLuz'
import { PREFIXO_DO_SOM_PRONTO } from './listaDosProntos'

/**
 * QUEM SE OUVE, E QUANTO (0.6.41): dos objetos com som do piso, os que os ouvidos alcançam. Puro, igual no mestre e no
 * jogador. Os ouvidos do jogador são as fichas dele; os do mestre, o meio da tela.
 */

/** Sons de objeto ao mesmo tempo numa tela: passou disso, ficam os mais altos. */
export const SONS_AO_MESMO_TEMPO_MAX = 8
/** Até esta distância da beira do objeto o som sai inteiro, em casas. */
const PERTO_EM_CASAS = 1
/** Abaixo disto o objeto não se ouve: não abre voz. */
const GANHO_MINIMO = 0.004

export interface Ponto {
  x: number
  y: number
}

/** Um som a tocar agora. */
export interface SomAOuvir {
  /** Da voz, e não do objeto: três alarmes iguais são uma voz só. */
  voz: string
  som: SomDoObjeto
  /** De 0 a 1, já com a distância. */
  ganho: number
  /** SOM PELA PORTA: o corte do agudo em Hz (porta fechada no caminho). Ausente = sem filtro. */
  filtroHz?: number
}

/** A altura do som na distância (em casas): inteiro perto, mudo no alcance, sem degrau. */
export function quedaDoSom(distancia: number, alcance: number): number {
  if (distancia <= PERTO_EM_CASAS) return 1
  if (!(alcance > PERTO_EM_CASAS)) return 0
  const longe = Math.min(1, (distancia - PERTO_EM_CASAS) / (alcance - PERTO_EM_CASAS))
  return (1 - longe) ** 1.7
}

/** Da beira do objeto ao ouvido mais perto, em casas: a máquina grande soa inteira em volta dela toda. */
function distanciaEmCasas(prop: Pick<Prop, 'x' | 'y' | 'width' | 'height'>, ouvidos: readonly Ponto[], casa: number): number {
  let menor = Infinity
  for (const ouvido of ouvidos) {
    const fora = Math.hypot(Math.max(0, Math.abs(ouvido.x - prop.x) - prop.width / 2), Math.max(0, Math.abs(ouvido.y - prop.y) - prop.height / 2))
    menor = Math.min(menor, fora / casa)
  }
  return menor
}

/** O som sem parar é uma voz por fonte: indo de um alarme a outro igual, ele não recomeça. O de vez em quando é do objeto. */
function vozDe(id: string, som: SomDoObjeto): string {
  if (som.aCada !== undefined) return `${id}|${som.fonte}|${som.aCada.min}-${som.aCada.max}|${som.corte?.inicioS ?? ''}-${som.corte?.fimS ?? ''}`
  return `${som.fonte}|${som.corte?.inicioS ?? ''}-${som.corte?.fimS ?? ''}`
}

/** Os ouvidos ouvem este objeto agora? A conta de `sonsAOuvir`, para um só. */
export function ouveOObjeto(prop: Pick<Prop, 'x' | 'y' | 'width' | 'height'>, som: Pick<SomDoObjeto, 'volume' | 'alcance'>, ouvidos: readonly Ponto[], casa: number): boolean {
  return casa > 0 && ganhoDoObjeto(prop, som, ouvidos, casa) > GANHO_MINIMO
}

function ganhoDoObjeto(prop: Pick<Prop, 'x' | 'y' | 'width' | 'height'>, som: Pick<SomDoObjeto, 'volume' | 'alcance'>, ouvidos: readonly Ponto[], casa: number, alcanceMinimo = 0): number {
  return som.volume * quedaDoSom(distanciaEmCasas(prop, ouvidos, casa), Math.max(som.alcance, alcanceMinimo))
}

/** `alcanceMinimo` (casas): o do mestre, que ouve a tela inteira mesmo de longe. */
export function sonsAOuvir(
  props: readonly Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'som' | 'hidden' | 'mobilia'>[],
  ouvidos: readonly Ponto[],
  casa: number,
  alcanceMinimo = 0,
): SomAOuvir[] {
  if (ouvidos.length === 0 || !(casa > 0)) return []
  const vozes = new Map<string, SomAOuvir>()
  for (const prop of props) {
    const som = somLigado(prop)
    if (som === undefined) continue
    const ganho = ganhoDoObjeto(prop, som, ouvidos, casa, alcanceMinimo)
    if (ganho <= GANHO_MINIMO) continue
    const voz = vozDe(prop.id, som)
    const igual = vozes.get(voz)
    if (igual === undefined || igual.ganho < ganho) vozes.set(voz, { voz, som, ganho })
  }
  return [...vozes.values()].sort((a, b) => b.ganho - a.ganho || (a.voz < b.voz ? -1 : 1)).slice(0, SONS_AO_MESMO_TEMPO_MAX)
}

/**
 * Onde o laço "sem parar" começa, em segundos, na hora do mundo `agoraS`: todas as telas tocam o mesmo ponto. O ALARME
 * e a SIRENE prontos foram feitos para crescer junto com a luz que pulsa e com a sirene, batendo junto e na velocidade
 * média: começam na mesma fase que elas (`faseNaBatida`), e o som sobe quando a luz acende.
 */
export function inicioDoLaco(fonte: string, agoraS: number, duracaoS: number): number {
  if (!(duracaoS > 0)) return 0
  const fase = fonte === `${PREFIXO_DO_SOM_PRONTO}alarme` ? faseNaBatida('pulsa') : fonte === `${PREFIXO_DO_SOM_PRONTO}sirene` ? faseNaBatida('sirene') : 0
  const dentro = (agoraS + fase * duracaoS) % duracaoS
  return dentro < 0 ? dentro + duracaoS : dentro
}

/**
 * "De vez em quando": o próximo toque depois de `agoraS` (a hora do mundo, em segundos). Sai da hora e da voz, e não de
 * um sorteio de cada tela: na mesma sala, os aparelhos tocam juntos. Entre um toque e outro passam de `min` a `max`.
 */
export function proximoToque(voz: string, { min, max }: { min: number; max: number }, agoraS: number): number {
  const janela = (min + max) / 2
  const toque = (n: number) => n * janela + (faseDoId(`${voz}|${n}`) * (max - min)) / 2
  let n = Math.floor(agoraS / janela) - 1
  while (toque(n) <= agoraS) n += 1
  return toque(n)
}
