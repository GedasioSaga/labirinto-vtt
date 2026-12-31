/** AS MUDANÇAS QUE A TELA DO MESTRE FAZ NOS PINOS: puras, sobre o mapa. Pedaço que não muda nada devolve o mesmo mapa, e o desfazer não ganha passo. */
import type { MapData, Pin } from '../../types/map'
import type { GrupoDePinos, RegraDoPino } from '../../types/mapa/pinosDeIntencao'
import type { ModeloDoPino } from './intencoes'
import { frasesDoModelo, regraDoModelo } from './modelos'

export function mudarPinos(map: MapData, ids: readonly string[], muda: (pin: Pin) => Pin): MapData {
  let mudou = false
  const pins = map.pins.map((pin) => {
    if (!ids.includes(pin.id)) return pin
    const novo = muda(pin)
    if (novo !== pin) mudou = true
    return novo
  })
  return mudou ? { ...map, pins } : map
}

export const comRegra = (pin: Pin, pedaco: Partial<RegraDoPino>): Pin => ({ ...pin, regra: { ...pin.regra, ...pedaco } })
export const comEstilo = (pin: Pin, pedaco: Partial<NonNullable<Pin['estilo']>>): Pin => (pin.estilo === undefined ? pin : { ...pin, estilo: { ...pin.estilo, ...pedaco } })

/** O modelo troca as frases e o jeito de aparecer e de acabar; o resto do que o pino pede fica. */
export const comModelo = (pin: Pin, modelo: ModeloDoPino): Pin => comRegra(pin, { escondido: undefined, depois: undefined, ...regraDoModelo(modelo), frases: frasesDoModelo(modelo) })

/** As duas chaves de uma camada de pinos: "eu vejo" e "eles veem". Tudo ligado some do arquivo. */
export function mudarGrupo(map: MapData, grupo: GrupoDePinos, pedaco: { oculto?: true; semEles?: true }): MapData {
  const { [grupo]: antes, ...outros } = map.pinosDoMapa?.grupos ?? {}
  const agora = { ...antes, ...pedaco }
  const grupos = agora.oculto === undefined && agora.semEles === undefined ? outros : { ...outros, [grupo]: agora }
  return { ...map, pinosDoMapa: { ...map.pinosDoMapa, grupos } }
}

// ---------------------------------------------------------------- para quem ele existe
export type ModoDeQuemVe = 'todos' | 'alguns' | 'tem' | 'mestre'

export const modoDeQuemVe = ({ secret, regra }: Pick<Pin, 'secret' | 'regra'>): ModoDeQuemVe =>
  secret === true ? 'mestre' : regra?.soPara !== undefined ? 'alguns' : regra?.pedeTer !== undefined ? 'tem' : 'todos'

/** Troca o modo. Só um vale por vez, e o pino que era só do mestre passa a sair só quando ele manda. */
export function comModoDeQuemVe(pin: Pin, modo: ModoDeQuemVe): Pin {
  if (modoDeQuemVe(pin) === modo) return pin
  return { ...comRegra(pin, { soPara: modo === 'alguns' ? [] : undefined, pedeTer: modo === 'tem' ? '' : undefined }), secret: modo === 'mestre' ? true : undefined }
}
