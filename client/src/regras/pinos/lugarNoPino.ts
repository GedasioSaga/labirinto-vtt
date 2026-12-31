/**
 * A ANIMAÇÃO DE LUGAR NO PINO (31/12/2026): qual combina com ele, em qual pino ela cabe e "usar isto em todos". Quem resolve a sugestão é o
 * mestre, antes de enviar: a jogadora recebe o nome da animação que vai tocar, nunca a intenção do pino.
 */
import { CENARIO_PADRAO, parseCenario, type CenarioDoPino } from '../../cenario/catalogo'
import type { IdDoLugar } from '../../cenario/lugares/dados'
import { comEscolhas, semOEscrito } from '../../cenario/lugares/escolhas'
import type { MapData, Pin } from '../../types/map'
import type { IntencaoDoPino } from '../../types/mapa/pinosDeIntencao'

const COMBINA: Readonly<Record<IntencaoDoPino, IdDoLugar>> = {
  algo: 'quadro-na-parede',
  alguem: 'quadro-na-parede',
  pista: 'lembranca',
  nota: 'lembranca',
  tesouro: 'tocha-na-caverna',
  perigo: 'corte-seco',
  emboscada: 'corte-seco',
  passagem: 'porta-dupla',
  loja: 'telhados-da-cidade',
  missao: 'mapa-a-tinta',
  som: 'tinta-na-agua',
}

type SoACara = Pick<Pin, 'kind' | 'estilo'>
/** O "!" de antes não tem intenção: fica com o quadro, a refeita da moldura que ele já tocava. */
export const animacaoSugerida = ({ estilo }: Pick<Pin, 'estilo'>): IdDoLugar => (estilo === undefined ? 'quadro-na-parede' : COMBINA[estilo.intencao])
export const animacaoDoLugar = (pin: Pick<Pin, 'estilo' | 'cenario'>): IdDoLugar => pin.cenario?.lugar?.animacao ?? animacaoSugerida(pin)

/** O pino abre um cartão que se lê? A alavanca e o desafio têm a tela deles. */
export const podeTerLugar = ({ kind, estilo }: SoACara): boolean => (estilo === undefined ? kind === 'exclamacao' : kind !== 'alavanca' && kind !== 'minigame')

/** O cenário como a jogadora o recebe: a animação já escolhida pelo nome. */
export function cenarioParaElas(pin: Pick<Pin, 'estilo' | 'cenario'>): CenarioDoPino | undefined {
  const cenario = parseCenario(pin.cenario)
  return cenario?.lugar === undefined ? cenario : { ...cenario, lugar: { ...cenario.lugar, animacao: cenario.lugar.animacao ?? animacaoSugerida(pin) } }
}

/** O pino que acabou de ganhar uma animação de lugar. */
export const lugarNovo = (cenario: CenarioDoPino | undefined, animacao?: IdDoLugar): CenarioDoPino => comEscolhas(cenario ?? CENARIO_PADRAO, { ...cenario?.lugar, animacao })

/** Quem recebe o "usar isto em todos": com a animação junto, todo pino com imagem; só as escolhas, os que já têm uma animação de lugar. */
export function quemRecebeOLugar({ pins }: Pick<MapData, 'pins'>, pinId: string, comAAnimacao: boolean): Pin[] {
  return pins.filter((pin) => pin.id !== pinId && podeTerLugar(pin) && (comAAnimacao ? pin.image !== null : pin.cenario?.lugar !== undefined))
}

/** As escolhas deste pino nos outros. A linha escrita em cada um continua a dele. */
export function comLugarEmTodos<M extends Pick<MapData, 'pins'>>(map: M, pinId: string, comAAnimacao: boolean): M {
  const modelo = map.pins.find(({ id }) => id === pinId)
  const cenario = modelo?.cenario
  if (modelo === undefined || cenario?.lugar === undefined) return map
  const jeito = semOEscrito(cenario.lugar)
  const animacao = animacaoDoLugar(modelo)
  const recebem = new Set(quemRecebeOLugar(map, pinId, comAAnimacao).map(({ id }) => id))
  if (recebem.size === 0) return map
  return {
    ...map,
    pins: map.pins.map((pin) => {
      if (!recebem.has(pin.id)) return pin
      const dele = pin.cenario?.lugar
      // A que o pino já sugeriria sozinho não fica escrita: assim ela segue acompanhando ele.
      const nova = comAAnimacao ? (animacao === animacaoSugerida(pin) ? undefined : animacao) : dele?.animacao
      return { ...pin, cenario: comEscolhas({ ...(pin.cenario ?? CENARIO_PADRAO), duracaoS: cenario.duracaoS, som: cenario.som }, { ...jeito, animacao: nova, linha: dele?.linha }) }
    }),
  }
}
