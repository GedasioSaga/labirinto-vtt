/** O ANDAMENTO DO PINO NA MESA: quem achou, quem abriu, usado, destrancado, resolvido e a nota de cada uma. Cada função devolve o mesmo pino quando nada muda. */
import type { Pin } from '../../types/map'
import type { PinoNaMesa } from '../../types/mapa/pinosDeIntencao'
import { pinoSemOLivro } from '../loja/livro'

const somar = (lista: readonly string[] | undefined, fichas: readonly string[]): string[] | null => {
  const novas = fichas.filter((id) => lista?.includes(id) !== true)
  return novas.length === 0 ? null : [...(lista ?? []), ...new Set(novas)]
}
const comMesa = (pin: Pin, pedaco: PinoNaMesa): Pin => ({ ...pin, mesa: { ...pin.mesa, ...pedaco } })

export function comAcharam(pin: Pin, fichas: readonly string[]): Pin {
  const acharam = somar(pin.mesa?.acharam, fichas)
  return acharam === null ? pin : comMesa(pin, { acharam })
}
export function comAbriram(pin: Pin, fichas: readonly string[]): Pin {
  const abriram = somar(pin.mesa?.abriram, fichas)
  return abriram === null ? pin : comMesa(pin, { abriram })
}
export const comUsado = (pin: Pin): Pin => (pin.mesa?.usado === true ? pin : comMesa(pin, { usado: true }))
export const comDestrancado = (pin: Pin): Pin => (pin.mesa?.destrancado === true ? pin : comMesa(pin, { destrancado: true }))

/** Resolvido vale para o grupo inteiro, na hora. */
export function comResolvido(pin: Pin, resolvido: boolean): Pin {
  if ((pin.mesa?.resolvido === true) === resolvido) return pin
  if (resolvido) return comMesa(pin, { resolvido: true })
  const { resolvido: _fora, ...mesa } = pin.mesa ?? {}
  return { ...pin, mesa }
}
/** A nota dela, nas fichas dela. Vazia tira. */
export function comNota(pin: Pin, fichas: readonly string[], nota: string): Pin {
  const notas = { ...pin.mesa?.notas }
  for (const id of fichas) {
    if (nota === '') delete notas[id]
    else notas[id] = nota
  }
  return JSON.stringify(notas) === JSON.stringify(pin.mesa?.notas ?? {}) ? pin : comMesa(pin, { notas })
}
/** A cópia do pino nasce sem andamento, as frases dela sem ter rodado, e a loja dela sem o livro da outra (dívida, amizade, caixa). */
export const pinoDeCopia = (pin: Pin): Pin => pinoSemOLivro(comoNovo(pin))
/** "Começar de novo": o pino volta a ser como quando nasceu. */
export function comoNovo(pin: Pin): Pin {
  if (pin.estilo === undefined) return pin
  const { mesa: _mesa, ...resto } = pin
  const frases = pin.regra?.frases?.map((frase) => {
    const { puxada: _puxada, ...lista } = frase.lista
    return { ...frase, lista: { ...lista, efeitos: lista.efeitos.map(({ antes: _antes, usado: _usado, ...efeito }) => efeito) } }
  })
  return { ...resto, ...(pin.regra === undefined || frases === undefined ? {} : { regra: { ...pin.regra, frases } }) }
}

