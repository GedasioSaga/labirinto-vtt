/**
 * A SAÍDA DO CÔMODO SEM PORTA (27/12/2026): a fresta estreita entre duas paredes não deixa passar (`regras/fresta.ts`), e
 * no mapa já feito pode haver ficha dentro de uma sala de paredes que não tem porta nenhuma. Ela sai pela mesma fresta, e
 * não volta: a fresta só abre para quem está do lado de dentro. Num cômodo com porta, a saída é a porta.
 *
 * A porta secreta e a escondida contam como parede: se contassem como porta, a recusa diria que há uma passagem ali.
 */
import { papelDaParede } from '../../lib/caminhamento/malha'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { emendasDasParedes } from '../fresta'
import { casinhaDe, comodoFechado, espacoDoPiso, type EspacoDoPiso } from '../moradia/espacoDeParedes'
import { paredesComVaoDasPortas } from '../vaoDaPorta'

type MapaDaSaida = Pick<MapData, 'walls' | 'grid' | 'width' | 'height'>

function semAPortaEscondida(w: Wall): Wall {
  return w.door !== null && w.hidden === true ? { ...w, door: null } : w
}

/** A grade do piso com as frestas fechadas: sem elas, a sala de cantos abertos se leria como rua. */
function espacoComAsFrestas(map: MapaDaSaida, piso: number): EspacoDoPiso {
  const doPiso = paredesComVaoDasPortas(map.walls)
    .filter((w) => pisoDe(w) === piso)
    .map(semAPortaEscondida)
  const cercam = doPiso.filter((w) => papelDaParede(w) !== 'ignora')
  const deixamPassar = doPiso.filter((w) => papelDaParede(w) === 'ignora')
  const emendas = emendasDasParedes(cercam, map.grid, deixamPassar).map(
    ({ dona, x1, y1, x2, y2 }): Wall => ({ ...dona, x1, y1, x2, y2, door: null, blocksMove: true }),
  )
  return espacoDoPiso({ walls: [...cercam, ...emendas], grid: map.grid, width: map.width, height: map.height }, piso)
}

/**
 * Para a ficha em `de`: o destino fica fora do cômodo sem porta em que ela está? A grade só é montada na primeira
 * pergunta, que quem chama deixa para depois de uma recusa.
 *
 * Entre dois lugares sem porta (a sala solta dentro de um mapa todo murado), só do menor para o maior: nos dois sentidos,
 * a ficha entraria pela fresta na sala fechada.
 */
export function saidaDoComodoSemPorta(map: MapaDaSaida, piso: number, de: RegionPoint): (para: RegionPoint) => boolean {
  let daqui: { espaco: EspacoDoPiso; comodo: ReadonlySet<number> | null } | null = null
  // O maior cômodo possível é o mapa inteiro: o salão de mil casas também prende.
  const cercado = (espaco: EspacoDoPiso, p: RegionPoint): ReadonlySet<number> | null => {
    const comodo = comodoFechado(espaco, casinhaDe(espaco, p.x, p.y), map.width * map.height)
    return comodo === null || espaco.portas.some(({ lados: [a, b] }) => comodo.has(a) || comodo.has(b)) ? null : comodo
  }
  return (para) => {
    if (daqui === null) {
      const espaco = espacoComAsFrestas(map, piso)
      daqui = { espaco, comodo: cercado(espaco, de) }
    }
    const { espaco, comodo } = daqui
    if (comodo === null || comodo.has(casinhaDe(espaco, para.x, para.y))) return false
    const deLa = cercado(espaco, para)
    return deLa === null || deLa.size > comodo.size
  }
}
