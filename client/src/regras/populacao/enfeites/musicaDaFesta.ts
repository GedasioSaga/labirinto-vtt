import type { MapData, Prop } from '../../../types/map'
import type { FestaNoLugar, PapelNaFesta } from '../../../types/mapa/festaNoMapa'

/*
 * DE ONDE SAI A MÚSICA DA FESTA (30/12/2026): do palco ou, sem ele, do que fica no meio da roda. Vale a peça que está no mapa, e não só no registro:
 * o mestre apaga o palco e a música passa para a fogueira no mesmo passo do Ctrl+Z, com o som como estava nele. Pura.
 */

type PecasDaFesta = Pick<FestaNoLugar, 'pecas'>
const DA_MUSICA: readonly PapelNaFesta[] = ['palco', 'roda']

/** A peça de onde a música sai agora; `undefined` = a festa não tem nenhuma no mapa. */
export function pecaDaMusica({ pecas }: PecasDaFesta, props: readonly Prop[]): Prop | undefined {
  const ids = DA_MUSICA.flatMap((papel) => pecas.filter((p) => p.papel === papel).map((p) => p.id))
  return ids.map((id) => props.find((p) => p.id === id)).find((p) => p !== undefined)
}

/** Os objetos com o som na peça que toca agora, quando a que tocava saiu. A que já tem som fica com o dela. Nada a passar: a MESMA lista. */
export function comAMusicaPassada(festa: PecasDaFesta, antes: readonly Prop[], depois: Prop[]): Prop[] {
  const [tocava, toca] = [pecaDaMusica(festa, antes), pecaDaMusica(festa, depois)]
  if (tocava?.som === undefined || toca === undefined || toca.id === tocava.id || toca.som !== undefined) return depois
  const { som } = tocava
  return depois.map((p) => (p === toca ? { ...p, som: { ...som } } : p))
}

/** O passo do mestre que tirou o palco: a música segue na roda. Nada a mudar: o MESMO mapa. */
export function comAMusicaSeguida(antes: MapData, depois: MapData): MapData {
  if (depois.festaNoMapa === undefined || depois.props === antes.props) return depois
  const props = depois.festaNoMapa.reduce((lista, festa) => comAMusicaPassada(festa, antes.props, lista), depois.props)
  return props === depois.props ? depois : { ...depois, props }
}
