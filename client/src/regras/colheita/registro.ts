import type { MapData, Prop } from '../../types/map'
import type { ColheitaDoObjeto, ColheitaFeita, ItemDaColheita } from '../../types/mapa/objetos'

/**
 * O QUE JÁ SAIU DO OBJETO (ideia 5 do dono, 25/12/2026). O registro guarda o que foi LEVADO, e não o que resta: o mestre
 * muda a lista e as regras no meio do jogo e a conta segue certa. É refeito em cada passo do desfazer do mestre
 * (`lib/items.ts`, `applyItemChange`), por isso SOMA no que aquele passo já tinha: o Ctrl+Z nunca repõe o que alguém levou.
 */

/** O dia do mapa que ainda não tem a data ligada. */
export const PRIMEIRO_DIA = 1

/** De quem é a conta quando a colheita é do grupo. */
const COLHEITA_DO_GRUPO = 'grupo'

/** O que saiu agora, pronto para o mapa do mestre. */
export interface ColhidoNoObjeto extends ColheitaFeita {
  propId: string
}

/** A conta em que este pedido entra: a do grupo, ou a da jogadora `chave`. O prefixo separa quem se chama "grupo". */
export function contaDe(colheita: Pick<ColheitaDoObjeto, 'para'>, chave: string): string {
  return colheita.para === 'grupo' ? COLHEITA_DO_GRUPO : `j:${chave}`
}

/** O que esta conta já levou no período que vale. `undefined` = nada: a lista está inteira. */
export function feitaQueVale({ vezes, feitas }: Pick<ColheitaDoObjeto, 'vezes' | 'feitas'>, de: string, dia: number): ColheitaFeita | undefined {
  if (vezes === 'sempre') return undefined
  const feita = feitas?.find((uma) => uma.de === de)
  // O dia que voltou para trás não dá de novo: vale o último em que ela colheu.
  return feita !== undefined && (vezes === 'uma' || feita.dia >= dia) ? feita : undefined
}

/** O que resta para esta conta, linha a linha. Sorteado: só a linha que saiu, ou todas, enquanto nada foi sorteado. */
export function restoDaColheita(colheita: ColheitaDoObjeto, feita: ColheitaFeita | undefined): ItemDaColheita[] {
  const levado = new Map(feita?.levou.map(({ id, quantidade }) => [id, quantidade]))
  // O sorteio já saiu (com a regra de sortear ligada): as outras linhas não são dela.
  const linhas = colheita.sai === 'sorteado' && feita !== undefined ? colheita.itens.filter(({ id }) => id === feita.sorteado) : colheita.itens
  return linhas.flatMap((linha) => {
    const quantidade = linha.quantidade - (levado.get(linha.id) ?? 0)
    return quantidade > 0 ? [{ ...linha, quantidade }] : []
  })
}

function somada(antes: ColheitaFeita | undefined, { de, quem, dia, levou, sorteado }: ColhidoNoObjeto): ColheitaFeita {
  const total = new Map((antes?.levou ?? []).map(({ id, quantidade }) => [id, quantidade]))
  for (const { id, quantidade } of levou) total.set(id, (total.get(id) ?? 0) + quantidade)
  const saiu = sorteado ?? antes?.sorteado
  return {
    de,
    quem,
    dia: Math.max(dia, antes?.dia ?? dia),
    levou: [...total].map(([id, quantidade]) => ({ id, quantidade })),
    ...(saiu === undefined ? {} : { sorteado: saiu }),
  }
}

/** O objeto com o que saiu anotado; o MESMO objeto quando não é ele, ou quando a regra dele não anota nada. */
function propComColhido(prop: Prop, colhido: ColhidoNoObjeto): Prop {
  const { colheita } = prop
  if (prop.id !== colhido.propId || colheita === undefined || colheita.vezes === 'sempre') return prop
  const feita = somada(feitaQueVale(colheita, colhido.de, colhido.dia), colhido)
  return { ...prop, colheita: { ...colheita, feitas: [...(colheita.feitas ?? []).filter((uma) => uma.de !== colhido.de), feita] } }
}

export function mapaComColhido(map: MapData, colhido: ColhidoNoObjeto): MapData {
  const props = map.props.map((prop) => propComColhido(prop, colhido))
  return props.some((prop, i) => prop !== map.props[i]) ? { ...map, props } : map
}

/** "Repor agora" do mestre, e a cópia do objeto: a lista e as regras, sem o que já saiu. O mesmo objeto quando ninguém colheu. */
export function colheitaReposta(colheita: ColheitaDoObjeto): ColheitaDoObjeto {
  if (colheita.feitas === undefined) return colheita
  const { feitas: _jaSaiu, ...reposta } = colheita
  return reposta
}
