/** A MARCA DE UMA MEGAESTRUTURA: o resumo curto do que ela pôs. Se o de agora não bate com o guardado, o mestre mexeu, e Refazer pergunta antes. Puro. */
import { isRecord } from '../../lib/fio/validar'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { MegaNoMapa, PecaDaMega, TipoDePecaDaMega } from '../../types/mapa/megaestruturas'

/** O que liga uma peça a outra: a cópia da cena troca todos, e abrir o arquivo gruda a parede no lado da sala em que ela encosta. Ninguém mexeu. */
const IDS = ['id', 'sala', 'regionId', 'parentId', 'zona', 'objeto', 'regionEdgeIndex'] as const // as const: nomes de campo
/** O que muda jogando, e não pela mão do mestre: o aviso já usado, o item solto, onde o elevador parou e por onde a ficha andou. */
const JOGANDO = ['avisoUsado', 'largadaNaZona', 'atual', 'viagem', 'x', 'y', 'rotation'] as const // as const: nomes de campo

/**
 * O que conta como mexida: a peça INTEIRA, com o que está guardado nela, a tranca, o canhão, a luz e o segredo. Ficam de fora os números de peça e o
 * que muda jogando: a porta e a comporta abertas ou fechadas, a alavanca puxada, a parada do elevador e o lugar do veículo.
 */
function soOQueOMestreMuda(peca: object, tipo: TipoDePecaDaMega): object {
  const campos: Record<string, unknown> = { ...peca }
  for (const campo of IDS) delete campos[campo]
  for (const campo of tipo === 'ficha' || tipo === 'plataforma' ? JOGANDO : JOGANDO.slice(0, 2)) delete campos[campo]
  if (campos.abreEFecha !== undefined || campos.cortaAgua !== undefined) delete campos.mobiliaVersao
  if (isRecord(campos.automacao)) {
    const { puxada: _puxada, efeitos, ...resto } = campos.automacao
    campos.automacao = { ...resto, efeitos: Array.isArray(efeitos) ? efeitos.map((e: unknown) => (isRecord(e) ? { ...e, alvo: '', antes: undefined } : e)) : efeitos }
  }
  if (isRecord(campos.door)) {
    const { open: _aberta, ...porta } = campos.door
    campos.door = porta
  }
  return campos
}

/** Os campos sempre na mesma ordem: abrir o arquivo pode trocar a deles. */
const emOrdem = (_campo: string, valor: unknown): unknown => (isRecord(valor) ? Object.fromEntries(Object.entries(valor).sort(([a], [b]) => (a < b ? -1 : 1))) : valor)

function comoAchar(map: MapData): (peca: PecaDaMega) => object | undefined {
  const porId = (lista: readonly { readonly id: string }[] = []): ReadonlyMap<string, object> => new Map(lista.map((p) => [p.id, p]))
  const listas: Readonly<Record<TipoDePecaDaMega, ReadonlyMap<string, object>>> = {
    chao: porId(map.floor), sala: porId(map.regions), parede: porId(map.walls), objeto: porId(map.props), arvore: porId(map.carimbos), agua: porId(map.aguas), gente: porId(map.gente), escada: porId(map.stairs),
    abismo: porId(map.abismos), plataforma: porId(map.plataformas), ficha: porId(map.tokens),
  }
  return (peca) => listas[peca.tipo].get(peca.id)
}

/** FNV-1a de 32 bits: curto no arquivo, e muda com qualquer troca. */
function digerir(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

export function marcaDaMega(map: MapData, pecas: readonly PecaDaMega[]): string {
  const achar = comoAchar(map)
  return digerir(JSON.stringify(pecas.map((p) => {
    const peca = achar(p)
    return peca === undefined ? null : soOQueOMestreMuda(peca, p.tipo)
  }), emOrdem))
}

/** O mestre mudou algo do que ela pôs? */
export const megaMexida = (map: MapData, mega: MegaNoMapa): boolean => marcaDaMega(map, mega.pecas) !== mega.marca

/** Quantas coisas soltas do mestre há em cima dela: Refazer não as tira, mas elas podem ficar no meio de uma parede nova. */
export function coisasEmCima(map: MapData, mega: MegaNoMapa): number {
  const dela = new Set(mega.pecas.map((p) => p.id))
  const dentro = (x: number, y: number): boolean => x > mega.x && y > mega.y && x < mega.x + mega.largura && y < mega.y + mega.altura
  return [...map.props, ...map.pins, ...map.tokens].filter((p) => !dela.has(p.id) && pisoDe(p) === pisoDe(mega) && dentro(p.x, p.y)).length
}
