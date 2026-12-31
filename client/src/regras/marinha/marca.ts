/** A MARCA DE UMA BASE: o resumo curto do que ela pôs. Se o de agora não bate com o guardado, o mestre mexeu, e Refazer pergunta antes. Puro. */
import { isRecord } from '../../lib/fio/validar'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { BaseNoMapa, PecaDaBase, TipoDePecaDaBase } from '../../types/mapa/marinha'

/** O que liga uma peça a outra: a cópia da cena troca todos, e abrir o arquivo gruda a parede no lado da sala em que ela encosta. Ninguém mexeu. */
const IDS = ['id', 'sala', 'regionId', 'parentId', 'zona', 'objeto', 'regionEdgeIndex'] as const // as const: nomes de campo
/** O que muda jogando, e não pela mão do mestre: o aviso já usado e o item solto. */
const JOGANDO = ['avisoUsado', 'largadaNaZona'] as const // as const: nomes de campo

/**
 * O que conta como mexida: a peça INTEIRA, com o que está guardado nela, a tranca, o canhão, a luz e o segredo. Só ficam de fora os números de
 * peça e o que muda jogando: a porta e o portão abertos ou fechados.
 */
function soOQueOMestreMuda(peca: object): object {
  const campos: Record<string, unknown> = { ...peca }
  for (const campo of [...IDS, ...JOGANDO]) delete campos[campo]
  if (campos.abreEFecha !== undefined) delete campos.mobiliaVersao
  if (isRecord(campos.door)) {
    const { open: _aberta, ...porta } = campos.door
    campos.door = porta
  }
  return campos
}

/** Os campos sempre na mesma ordem: abrir o arquivo pode trocar a deles. */
const emOrdem = (_campo: string, valor: unknown): unknown => (isRecord(valor) ? Object.fromEntries(Object.entries(valor).sort(([a], [b]) => (a < b ? -1 : 1))) : valor)

/** Acha a peça no mapa. O número da forma do relevo só vale no andar dela: por isso o andar da base entra na pergunta. */
function comoAchar(map: MapData, piso: number): (peca: PecaDaBase) => object | undefined {
  const porId = (lista: readonly { readonly id: string }[] = []): ReadonlyMap<string, object> => new Map(lista.map((p) => [p.id, p]))
  const listas: Readonly<Record<Exclude<TipoDePecaDaBase, 'relevo'>, ReadonlyMap<string, object>>> = {
    chao: porId(map.floor), sala: porId(map.regions), parede: porId(map.walls), objeto: porId(map.props), arvore: porId(map.carimbos), agua: porId(map.aguas), gente: porId(map.gente), escada: porId(map.stairs),
  }
  return (peca) => (peca.tipo === 'relevo' ? map.alturas?.find((a) => pisoDe(a) === (peca.piso ?? piso))?.formas.find((f) => f.id === peca.id) : listas[peca.tipo].get(peca.id))
}

/** FNV-1a de 32 bits: curto no arquivo, e muda com qualquer troca. */
function digerir(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

/** `piso` = o andar da base. */
export function marcaDaBase(map: MapData, pecas: readonly PecaDaBase[], piso: number): string {
  const achar = comoAchar(map, piso)
  return digerir(JSON.stringify(pecas.map((p) => {
    const peca = achar(p)
    return peca === undefined ? null : soOQueOMestreMuda(peca)
  }), emOrdem))
}

/** O mestre mudou algo do que a base pôs? */
export const baseMexida = (map: MapData, base: BaseNoMapa): boolean => marcaDaBase(map, base.pecas, pisoDe(base)) !== base.marca

/** Quantas coisas soltas do mestre há em cima da base: Refazer não as tira, mas elas podem ficar no meio de uma parede nova. */
export function coisasEmCima(map: MapData, base: BaseNoMapa): number {
  const dela = new Set(base.pecas.map((p) => p.id))
  const dentro = (x: number, y: number): boolean => x > base.x && y > base.y && x < base.x + base.largura && y < base.y + base.altura
  return [...map.props, ...map.pins, ...map.tokens].filter((p) => !dela.has(p.id) && pisoDe(p) === pisoDe(base) && dentro(p.x, p.y)).length
}
