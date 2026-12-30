/**
 * AS PAREDES QUE SEGURAM ESTA FICHA (22/12/2026, item 22): a porta única por onde o jeito de andar e a altura entram no
 * passo, a mesma no mestre, no host e na tela da jogadora. Pura. Voar e escalar são só mais um filtro sobre as contas de
 * sempre (`lib/barranco.ts`, `lib/obstaculosDeObjeto.ts`): a parede do mapa nunca sai da lista, só cede o trecho da
 * porta que está por cima dela (`regras/vaoDaPorta.ts`, a divisa de duas salas coladas). Quem guarda conta pela
 * referência da lista continua recebendo o MESMO array.
 */
import { paredesParaAndar } from '../../lib/barranco'
import { mapaParaAndarDoJogador, objetoBarraOPonto, paredesParaAndarDoJogador, type MapaComObjetos, type PassaPorCima } from '../../lib/obstaculosDeObjeto'
import { pisoDe } from '../../lib/pisos'
import type { Abismo, Carimbo, FloorPiece, MapData, Prop, RegionPoint, Token, Wall } from '../../types/map'
import { comAsCasasDeParede, type MapaComCasas } from '../cidade/paredes'
import { mapaComVaoDasPortas, paredesComVaoDasPortas } from '../vaoDaPorta'
import { cascoNoPonto, comOsCascos } from '../veiculo/casco'
import { mapaEmQueElaAnda } from '../veiculo/noAr'
import { comABeiradaDoCeu, type MapaComPlataformas } from '../ceu/beirada'
import { alturaDoCarimboQueBarra, alturaDoObjetoQueBarra, alturaQueElaPassa } from './alturaDoQueBarra'
import { atravessaOBarranco, atravessaOBuraco, type FichaQueAnda } from './jeito'

/** O que o recorte nunca entrega a ESTE jogador não barra: a recusa contaria que existe. */
export interface EscondidosDoPasso {
  objeto?: (prop: Prop) => boolean
  carimbo?: (carimbo: Carimbo) => boolean
  abismo?: (abismo: Abismo) => boolean
  /** A plataforma no ar (`regras/ceu/beirada.ts`). */
  chao?: (peca: FloorPiece) => boolean
}

/** Parede, casa leve do bairro e barranco, para o mestre e para o jogador. */
export function paredesDoChaoParaAFicha(walls: Wall[], map: Pick<MapData, 'barranco' | 'grid'> & MapaComCasas, ficha: FichaQueAnda): Wall[] {
  const comVao = comAsCasasDeParede(paredesComVaoDasPortas(walls), map, pisoDe(ficha), ficha)
  return atravessaOBarranco(ficha) ? comVao : paredesParaAndar(comVao, map, pisoDe(ficha))
}

/** O móvel e o carimbo por cima dos quais esta ficha passa; `undefined` = nenhum, contorna todos. */
export function porCimaDoQueElaPassa(ficha: Pick<Token, 'movimento'>, grid: number): PassaPorCima | undefined {
  const passa = alturaQueElaPassa(ficha)
  return passa === 0 ? undefined : { objeto: (p) => alturaDoObjetoQueBarra(p) <= passa, carimbo: (c) => alturaDoCarimboQueBarra(c, grid) <= passa }
}

/** Tudo o que segura o passo da jogadora: as de cima, mais objeto, carimbo, abismo e a beira da plataforma no ar. */
export function paredesParaAndarDaFicha(walls: Wall[], map: MapaComObjetos & MapaComCasas & MapaComPlataformas, ficha: FichaQueAnda, escondidos: EscondidosDoPasso = {}): Wall[] {
  const porCima = porCimaDoQueElaPassa(ficha, map.grid)
  const objeto = porCima === undefined ? escondidos.objeto : (p: Prop): boolean => porCima.objeto(p) || escondidos.objeto?.(p) === true
  const carimbo = porCima === undefined ? escondidos.carimbo : (c: Carimbo): boolean => porCima.carimbo(c) || escondidos.carimbo?.(c) === true
  const juntas = paredesParaAndarDoJogador(comAsCasasDeParede(paredesComVaoDasPortas(walls), map, pisoDe(ficha), ficha), oQueElaPisa(map, ficha), pisoDe(ficha), { x: ficha.x, y: ficha.y }, objeto, carimbo, escondidos.abismo)
  return atravessaOBuraco(ficha) ? juntas : comABeiradaDoCeu(juntas, map, pisoDe(ficha), ficha, escondidos)
}

/** O mapa com essas paredes e com os cascos pousados, para quem planeja caminho na tela da jogadora. Quem está no ar só tem a borda. */
export function mapaParaAndarDaFicha(naTela: MapData, ficha: FichaQueAnda): MapData {
  const map = mapaEmQueElaAnda(naTela, ficha)
  const semCascos = mapaSemCascos(map, ficha)
  const walls = comOsCascos(semCascos.walls, map, ficha)
  return walls === semCascos.walls ? semCascos : comParedes(semCascos, walls)
}

function mapaSemCascos(map: MapData, ficha: FichaQueAnda): MapData {
  if (alturaQueElaPassa(ficha) === 0 && !atravessaOBarranco(ficha)) {
    const comVao = mapaComVaoDasPortas(map)
    const comCasas = comAsCasasDeParede(comVao.walls, map, pisoDe(ficha), ficha)
    const comObjetos = mapaParaAndarDoJogador(comCasas === comVao.walls ? comVao : comParedes(comVao, comCasas), pisoDe(ficha), { x: ficha.x, y: ficha.y })
    const comBeirada = atravessaOBuraco(ficha) ? comObjetos.walls : comABeiradaDoCeu(comObjetos.walls, map, pisoDe(ficha), ficha)
    return comBeirada === comObjetos.walls ? comObjetos : comParedes(comObjetos, comBeirada)
  }
  const walls = paredesParaAndarDaFicha(map.walls, map, ficha)
  return walls === map.walls ? map : comParedes(map, walls)
}

/** O ponto cai dentro de um objeto por cima do qual ela não passa, ou embaixo de um casco pousado (o destino que o clique para andar recusa)? */
export function objetoSeguraNoPonto(map: MapData, ficha: FichaQueAnda, ponto: RegionPoint): boolean {
  const passa = alturaQueElaPassa(ficha)
  const altos = passa === 0 ? map : { grid: map.grid, props: map.props.filter((p) => alturaDoObjetoQueBarra(p) > passa) }
  return objetoBarraOPonto(altos, pisoDe(ficha), ponto, ficha) || cascoNoPonto(map, ficha, ponto)
}

/** Sem o barranco para quem o sobe, e sem o buraco para quem voa. */
function oQueElaPisa(map: MapaComObjetos, ficha: FichaQueAnda): MapaComObjetos {
  if (!atravessaOBarranco(ficha)) return map
  const semBarranco = { ...map, barranco: undefined }
  return atravessaOBuraco(ficha) ? { ...semBarranco, abismos: undefined, abismoPintado: undefined } : semBarranco
}

const mapasPorParedes = new WeakMap<MapData, WeakMap<Wall[], MapData>>()

/** O mesmo mapa com as mesmas paredes devolve o MESMO objeto: a malha do caminho guarda conta por ele. */
function comParedes(map: MapData, walls: Wall[]): MapData {
  let porParedes = mapasPorParedes.get(map)
  if (porParedes === undefined) {
    porParedes = new WeakMap()
    mapasPorParedes.set(map, porParedes)
  }
  const guardado = porParedes.get(walls)
  if (guardado !== undefined) return guardado
  const novo = { ...map, walls }
  porParedes.set(walls, novo)
  return novo
}
