import { abismosDoMapa } from '../../../lib/abismoPintado'
import { geosDoBarranco, segmentosQueSeguram } from '../../../lib/barranco'
import { papelDaParede } from '../../../lib/caminhamento/malha'
import { ehMovelDeCimaDaMesa, ehMovelQueBarra } from '../../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import { objetoBarraPassagem, obstaculoDe, paredesDoNpc } from '../../../lib/obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../../../lib/pisos'
import { movelServe } from '../../../lib/vida/jeitos/moveis'
import type { MapData, Prop, Wall } from '../../../types/map'
import { ehRenteAoPiso } from '../../interior/rentesAoPiso'
import { paredesComVaoDasPortas } from '../../vaoDaPorta'

/*
 * O QUE SEGURA A GENTE DA RUA (Cidade viva, B5): as paredes do motor dos NPCs, mais a beira do barranco e os móveis que a
 * gente da Sala ainda atravessa (a mesa, o balcão e a banca da feira). Uma lista só por piso, a mesma para todas as ruas: a
 * malha de caminhos do motor é guardada por ela.
 */

/** Longe de tudo: nenhum objeto nem abismo "contém" este ponto, então nenhum sai das paredes. */
const FORA_DE_TUDO = { x: -1e9, y: -1e9 }
const GUARDADAS = 6

interface Guardada {
  readonly piso: number
  readonly chave: readonly unknown[]
  readonly paredes: Wall[]
}
let guardadas: Guardada[] = []

/** O móvel que a gente da rua contorna, mesmo sem "Barra a passagem". O que ela não vê ou pisa por cima não conta. */
function seguraAGente(prop: Prop): boolean {
  const tipo = prop.mobilia
  if (tipo === undefined || prop.hidden === true || prop.secret === true || prop.emCima === true || ehRenteAoPiso(tipo) || ehMovelDeCimaDaMesa(tipo)) return false
  const papel = usoDoObjeto(tipo)?.papel
  if (papel === 'assento') return false
  return papel === 'mesa' || papel === 'balcao' || movelServe(prop, 'atende') || ehMovelQueBarra(tipo)
}

const moveisGuardados = new WeakMap<MapData['props'], Map<string, readonly Wall[]>>()

function paredesDosMoveis(props: MapData['props'], grid: number, piso: number): readonly Wall[] {
  const nome = `${piso}:${grid}`
  let porPiso = moveisGuardados.get(props)
  if (porPiso === undefined) {
    porPiso = new Map()
    moveisGuardados.set(props, porPiso)
  }
  const antes = porPiso.get(nome)
  if (antes !== undefined) return antes
  // Quem já barra pela escolha do mestre está nas paredes do motor.
  const paredes = props.flatMap((p) => (pisoDe(p) === piso && !objetoBarraPassagem(p) && seguraAGente(p) ? (obstaculoDe(p, grid, piso)?.paredes ?? []) : []))
  porPiso.set(nome, paredes)
  return paredes
}

function mesmoTraco(a: Wall, b: Wall): boolean {
  return a === b || (a.x1 === b.x1 && a.y1 === b.y1 && a.x2 === b.x2 && a.y2 === b.y2 && papelDaParede(a) === papelDaParede(b))
}

/** As mesmas barreiras, na mesma ordem. A porta que só abriu ou fechou é a mesma: quem está nesta lista segura dos dois jeitos. */
export function mesmasBarreiras(a: readonly Wall[], b: readonly Wall[]): boolean {
  return a === b || (a.length === b.length && a.every((w, i) => mesmoTraco(w, b[i] ?? w)))
}

/** As mesmas barreiras com as portas como estavam: o motor passa pela aberta. */
function mesmasParedes(a: readonly Wall[], b: readonly Wall[]): boolean {
  return mesmasBarreiras(a, b) && a.every((w, i) => w.door?.open === b[i]?.door?.open)
}

/** As paredes do piso para a gente da rua. O que não muda nenhuma delas (arrastar uma cadeira) devolve a MESMA lista. */
export function paredesDaRua(map: MapData, piso: number): Wall[] {
  const abismos = abismosDoMapa(map)
  const chave = [map.walls, map.props, map.grid, map.carimbos, abismos, map.barranco]
  const pronta = guardadas.find((g) => g.piso === piso && g.chave.every((v, i) => v === chave[i]))
  if (pronta !== undefined) return pronta.paredes
  const base = paredesDoNpc(paredesComVaoDasPortas(mapaDoPiso(map, piso).walls), map.props, map.grid, piso, FORA_DE_TUDO, map.carimbos, abismos)
  const barranco = segmentosQueSeguram(geosDoBarranco(map.barranco, piso, map.grid)).map((s, i): Wall => ({
    id: `barranco:${i}`, x1: s.ax, y1: s.ay, x2: s.bx, y2: s.by, blocksLight: false, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }),
  }))
  const feitas = [...base, ...barranco, ...paredesDosMoveis(map.props, map.grid, piso)]
  const igual = guardadas.find((g) => g.piso === piso && mesmasParedes(g.paredes, feitas))
  const nova: Guardada = { piso, chave, paredes: igual?.paredes ?? feitas }
  guardadas = [nova, ...guardadas.filter((g) => g !== igual)].slice(0, GUARDADAS)
  return nova.paredes
}
