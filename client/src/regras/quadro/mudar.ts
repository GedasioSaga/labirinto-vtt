import type { FioDoQuadro, ItemDoQuadro, QuadroDaPeca, QuemVeNoQuadro } from '../../types/mapa/quadro'
import { ehBilheteDela } from './estado'
import { BILHETES_DELAS_MAX, COISAS_NO_QUADRO_MAX, FIOS_NO_QUADRO_MAX, LEGENDA_DA_FOTO_MAX, naCortica, PALAVRA_DO_FIO_MAX, TEXTO_DO_BILHETE_MAX } from './leitura'

/**
 * O QUE SE MUDA NO QUADRO (29/12/2026): pôr, mover, tirar, ligar e dizer quem vê. Pura. Nada a mudar devolve o MESMO quadro, e o
 * gesto do mestre que não mudou nada não vira passo do Ctrl+Z.
 */

/** Omit que não junta os três tipos de coisa num só. */
type Sem<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never
/** A coisa sem lugar nem dono ainda: quem prende dá o id, o lugar e nasce escondida. */
export type CoisaNova = Sem<ItemDoQuadro, 'id' | 'x' | 'y' | 'vistoPor'>

export const quadroVazio = (): QuadroDaPeca => ({ itens: [], fios: [] })

/** O mestre não prende mais nada. Os bilhetes delas não contam aqui. */
export const quadroCheio = (quadro: QuadroDaPeca): boolean => quadro.itens.filter((coisa) => !ehBilheteDela(coisa)).length >= COISAS_NO_QUADRO_MAX

export function comCoisa(quadro: QuadroDaPeca, coisa: ItemDoQuadro): QuadroDaPeca {
  const cheio = ehBilheteDela(coisa) ? quadro.itens.filter(ehBilheteDela).length >= BILHETES_DELAS_MAX : quadroCheio(quadro)
  if (cheio || quadro.itens.some(({ id }) => id === coisa.id)) return quadro
  return { ...quadro, itens: [...quadro.itens, coisa] }
}

function trocando(quadro: QuadroDaPeca, id: string, trocar: (coisa: ItemDoQuadro) => ItemDoQuadro): QuadroDaPeca {
  const antes = quadro.itens.find((coisa) => coisa.id === id)
  if (antes === undefined) return quadro
  const depois = trocar(antes)
  return depois === antes ? quadro : { ...quadro, itens: quadro.itens.map((coisa) => (coisa === antes ? depois : coisa)) }
}

export const comLugar = (quadro: QuadroDaPeca, id: string, x: number, y: number): QuadroDaPeca =>
  trocando(quadro, id, (coisa) => {
    const [novoX, novoY] = [naCortica(x), naCortica(y)]
    return coisa.x === novoX && coisa.y === novoY ? coisa : { ...coisa, x: novoX, y: novoY }
  })

/** A legenda da foto ou o texto do bilhete. O bilhete não fica vazio. */
export const comTexto = (quadro: QuadroDaPeca, id: string, texto: string): QuadroDaPeca =>
  trocando(quadro, id, (coisa) => {
    if (coisa.tipo === 'bilhete') {
      const novo = texto.trim().slice(0, TEXTO_DO_BILHETE_MAX)
      return novo === '' || novo === coisa.texto ? coisa : { ...coisa, texto: novo }
    }
    if (coisa.tipo !== 'foto') return coisa
    const novo = texto.trim().slice(0, LEGENDA_DA_FOTO_MAX)
    if (novo === (coisa.legenda ?? '')) return coisa
    const { legenda: _antes, ...semLegenda } = coisa
    return novo === '' ? semLegenda : { ...semLegenda, legenda: novo }
  })

const mesmaGente = (a: QuemVeNoQuadro | undefined, b: QuemVeNoQuadro | undefined): boolean =>
  a === b || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((nome) => b.includes(nome)))

/** Lista vazia = volta a ser só do mestre. */
export const comQuemVe = (quadro: QuadroDaPeca, id: string, vistoPor: QuemVeNoQuadro | undefined): QuadroDaPeca =>
  trocando(quadro, id, (coisa) => {
    const novo = Array.isArray(vistoPor) && vistoPor.length === 0 ? undefined : vistoPor
    if (mesmaGente(coisa.vistoPor, novo)) return coisa
    const { vistoPor: _antes, ...sem } = coisa
    return novo === undefined ? sem : { ...sem, vistoPor: novo }
  })

/** A coisa sai com os barbantes dela. */
export function semCoisa(quadro: QuadroDaPeca, id: string): QuadroDaPeca {
  if (!quadro.itens.some((coisa) => coisa.id === id)) return quadro
  return { ...quadro, itens: quadro.itens.filter((coisa) => coisa.id !== id), fios: quadro.fios.filter(({ de, para }) => de !== id && para !== id) }
}

const mesmoPar = (fio: FioDoQuadro, a: string, b: string): boolean => (fio.de === a && fio.para === b) || (fio.de === b && fio.para === a)

export const fioEntre = (quadro: QuadroDaPeca, a: string, b: string): FioDoQuadro | undefined => quadro.fios.find((fio) => mesmoPar(fio, a, b))

export function comFio(quadro: QuadroDaPeca, id: string, de: string, para: string): QuadroDaPeca {
  const existe = (coisa: string): boolean => quadro.itens.some((item) => item.id === coisa)
  if (de === para || !existe(de) || !existe(para) || quadro.fios.length >= FIOS_NO_QUADRO_MAX || fioEntre(quadro, de, para) !== undefined) return quadro
  return { ...quadro, fios: [...quadro.fios, { id, de, para }] }
}

export function semFio(quadro: QuadroDaPeca, id: string): QuadroDaPeca {
  return quadro.fios.some((fio) => fio.id === id) ? { ...quadro, fios: quadro.fios.filter((fio) => fio.id !== id) } : quadro
}

export function comPalavra(quadro: QuadroDaPeca, id: string, palavra: string): QuadroDaPeca {
  const fio = quadro.fios.find((um) => um.id === id)
  const nova = palavra.trim().slice(0, PALAVRA_DO_FIO_MAX)
  if (fio === undefined || (fio.palavra ?? '') === nova) return quadro
  const { palavra: _antes, ...sem } = fio
  return { ...quadro, fios: quadro.fios.map((um) => (um !== fio ? um : nova === '' ? sem : { ...sem, palavra: nova })) }
}

/** `campo`: "As jogadoras podem prender bilhete", ou o liga e desliga do quadro inteiro. */
export function comMarca(quadro: QuadroDaPeca, campo: 'bilhetesDelas' | 'desligado', ligada: boolean): QuadroDaPeca {
  if ((quadro[campo] === true) === ligada) return quadro
  const novo: QuadroDaPeca = { ...quadro }
  if (ligada) novo[campo] = true
  else delete novo[campo]
  return novo
}

/** A CÓPIA da peça leva o que o mestre pôs, tudo escondido de novo, e nenhum bilhete das jogadoras: aquela conversa é do original. */
export function quadroDeCopia(quadro: QuadroDaPeca): QuadroDaPeca {
  const itens = quadro.itens.flatMap((coisa): ItemDoQuadro[] => {
    if (ehBilheteDela(coisa)) return []
    const { vistoPor: _reveladas, ...escondida } = coisa
    return [escondida]
  })
  const ficou = new Set(itens.map(({ id }) => id))
  return { ...quadro, itens, fios: quadro.fios.filter(({ de, para }) => ficou.has(de) && ficou.has(para)) }
}
