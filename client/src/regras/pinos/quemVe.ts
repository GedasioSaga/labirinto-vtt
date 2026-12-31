/**
 * QUEM VÊ: a conta que decide se um pino novo chega a uma jogadora e como ela está com ele. As fichas são as DELA, por id. A névoa, a zona
 * oculta, a sala secreta, o telhado e o piso continuam com o recorte (`lib/nevoa/`): aqui só entra o que é do pino.
 *
 * Quem não recebe o pino não recebe nada dele: nem que falta uma perícia, nem que há algo escondido.
 */
import type { Pin } from '../../types/map'
import type { EstadoDoPinoNaTela, GrupoDePinos, PinosDoMapa } from '../../types/mapa/pinosDeIntencao'
import { isLockClosed } from '../../lib/pinLock'
import { semAcento } from '../../lib/semAcento'

export const grupoDoPino = (pin: Pick<Pin, 'regra'>): GrupoDePinos => pin.regra?.grupo ?? 'geral'
const algumaDe = (fichas: readonly string[], lista: readonly string[] | undefined): boolean => lista !== undefined && fichas.some((id) => lista.includes(id))

/** "Só eu", ou a camada de pinos fechada para elas: nada dele sai sem o mestre mandar à mão. */
export const foraDaMesa = (pin: Pick<Pin, 'regra' | 'secret'>, doMapa: PinosDoMapa | undefined): boolean => pin.secret === true || doMapa?.grupos?.[grupoDoPino(pin)]?.semEles === true

/**
 * O pino existe para estas fichas? Pino de antes: sim, como sempre. Sem ficha nenhuma (a TV da mesa, vista por todos) só chega o que não pede nada.
 */
export function chegaAsFichas(pin: Pick<Pin, 'estilo' | 'regra' | 'mesa' | 'secret'>, fichas: readonly string[], doMapa: PinosDoMapa | undefined): boolean {
  if (pin.estilo === undefined) return true
  const { regra, mesa } = pin
  if (foraDaMesa(pin, doMapa)) return false
  if (regra?.soPara !== undefined && !algumaDe(fichas, regra.soPara)) return false
  if (regra?.pedeTer !== undefined && !algumaDe(fichas, regra.podem)) return false
  if (regra?.escondido !== undefined && !algumaDe(fichas, mesa?.acharam)) return false
  return !(mesa?.usado === true && regra?.depois === 'some')
}

/** Só falta achar: todo o resto do que é do pino já o deixaria chegar a estas fichas. */
export function faltaSoAchar(pin: Pin, fichas: readonly string[], doMapa: PinosDoMapa | undefined): boolean {
  if (pin.regra?.escondido === undefined || algumaDe(fichas, pin.mesa?.acharam)) return false
  return chegaAsFichas({ ...pin, mesa: { ...pin.mesa, acharam: [...fichas] } }, fichas, doMapa)
}

/** Trancado agora: falta a palavra, ou falta o item na mochila de quem toca. */
export const estaTrancado = (pin: Pin): boolean => (pin.regra?.pedeItem !== undefined && pin.mesa?.destrancado !== true) || isLockClosed(pin)
export const jaAbriu = (pin: Pick<Pin, 'mesa'>, fichas: readonly string[]): boolean => algumaDe(fichas, pin.mesa?.abriram)
/** O pino novo que ela ainda não abriu é só a cara no mapa: a loja e o item que ele guarda não se contam nem se mexem. O pino de antes nunca está fechado assim. */
export const fechadoPara = (pin: Pin, fichas: readonly string[]): boolean => pin.estilo !== undefined && (estaTrancado(pin) || !jaAbriu(pin, fichas))

/** Como ELA está com o pino que recebe. */
export function estadoPara(pin: Pick<Pin, 'regra' | 'mesa'>, fichas: readonly string[]): EstadoDoPinoNaTela {
  if (pin.mesa?.usado === true) return pin.regra?.depois === 'lembranca' ? 'lembranca' : 'usado'
  return jaAbriu(pin, fichas) ? 'visto' : 'novo'
}

/** Uma palavra só, para o filtro e a lista do mestre. */
export type PalavraDoEstado = 'novo' | 'visto' | 'escondido' | 'trancado' | 'usado' | 'meu'
export const NOMES_DO_ESTADO: Readonly<Record<PalavraDoEstado, string>> = { novo: 'Ninguém viu', visto: 'Visto', escondido: 'Escondido', trancado: 'Trancado', usado: 'Usado', meu: 'Só meu' }
export const IDS_DE_ESTADO: readonly PalavraDoEstado[] = ['novo', 'visto', 'escondido', 'trancado', 'usado', 'meu']

/** O que o mestre vê de relance: o estado e as fichas de jogadora por onde ele já passou. */
export interface EstadoParaOMestre {
  palavra: PalavraDoEstado
  soMeu: boolean
  escondido: boolean
  usado: boolean
  trancado: boolean
  resolvido: boolean
  achadoPor: readonly string[]
  vistoPor: readonly string[]
}

export function estadoDoMestre(pin: Pin): EstadoParaOMestre {
  const { regra, mesa } = pin
  const [achadoPor, vistoPor] = [mesa?.acharam ?? [], mesa?.abriram ?? []]
  const soMeu = pin.secret === true
  const escondido = regra?.escondido !== undefined && achadoPor.length === 0
  const usado = mesa?.usado === true
  const trancado = estaTrancado(pin)
  const palavra: PalavraDoEstado = usado ? 'usado' : trancado ? 'trancado' : soMeu ? 'meu' : escondido ? 'escondido' : vistoPor.length > 0 ? 'visto' : 'novo'
  return { palavra, soMeu, escondido, usado, trancado, resolvido: mesa?.resolvido === true, achadoPor, vistoPor }
}

/** A mesma palavra em duas formas: o que ela pede e o que ela tem. Sem acento, sem caixa e sem espaço sobrando. */
export function mesmaCoisa(a: string, b: string): boolean {
  const [limpoA, limpoB] = [semAcento(a).trim(), semAcento(b).trim()]
  return limpoA === limpoB && limpoA !== ''
}
