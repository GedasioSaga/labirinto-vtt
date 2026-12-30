import { abismosDoMapa } from '../../../lib/abismoPintado'
import { geosDoBarranco, segmentosQueSeguram } from '../../../lib/barranco'
import { contextoDeCamadas, olhosDosJogadores } from '../../../lib/camadas/consulta'
import { distanciaAoTraco, papelDaParede } from '../../../lib/caminhamento/malha'
import { ehMovelDeCimaDaMesa, ehMovelQueBarra } from '../../../lib/doMobilia/catalogo'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import { objetoBarraPassagem, type ObstaculoDeObjeto, obstaculoDe, paredesDoNpc, pontoNoObstaculo } from '../../../lib/obstaculosDeObjeto'
import { mapaDoPiso, pisoDe } from '../../../lib/pisos'
import { movelServe } from '../../../lib/vida/jeitos/moveis'
import type { Ponto } from '../../../lib/vida/tipos'
import type { MapData, Prop, TipoMobilia, Wall } from '../../../types/map'
import { ehRenteAoPiso } from '../../interior/rentesAoPiso'
import { rochasDoMapa } from '../../caverna/paredes'
import { relevosDoMapa } from '../../relevo/dePe'
import { dentroDoContorno } from '../../cidade/contas'
import { beiradaDoAndar } from '../../ceu/beirada'
import { casasDoMapa, comAsCasasDeParede, oQueCobreOPonto } from '../../cidade/paredes'
import { paredesComVaoDasPortas } from '../../vaoDaPorta'
import { type PecaQueSegura, pecasDaCidade } from './pecasDaCidade'

/*
 * O QUE SEGURA A GENTE (Cidade viva, B5; a das Salas e os moradores desde 28/12/2026): as paredes do motor dos NPCs, mais a
 * beira do barranco e os móveis que a ficha atravessa (a mesa, o balcão e a banca da feira). Uma lista só por piso, a mesma para
 * todas as ruas e Salas: a malha de caminhos do motor é guardada por ela. As barracas e o chafariz pintados da cidade de telhados
 * (`pecasDaCidade.ts`) entram também, no térreo.
 */

/** Longe de tudo: nenhum objeto nem abismo "contém" este ponto, então nenhum sai das paredes. */
const FORA_DE_TUDO = { x: -1e9, y: -1e9 }
const SEM_PAREDES: Wall[] = []
const GUARDADAS = 6

interface Guardada {
  readonly piso: number
  readonly chave: readonly unknown[]
  readonly paredes: Wall[]
}
let guardadas: Guardada[] = []

/** O palco é rente ao piso, mas é de quem toca: a plateia não anda por cima. No fogo e no mastro da roda também não. */
const DA_RODA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['palcoDeBardo', 'fogueira', 'mastroDeFitas'])

/** O móvel que a gente contorna, mesmo sem "Barra a passagem". O que ela não vê ou pisa por cima não conta. */
function seguraAGente(prop: Prop): boolean {
  const tipo = prop.mobilia
  if (tipo === undefined || prop.hidden === true || prop.secret === true || prop.emCima === true) return false
  if (DA_RODA.has(tipo)) return true
  if (ehRenteAoPiso(tipo) || ehMovelDeCimaDaMesa(tipo)) return false
  const papel = usoDoObjeto(tipo)?.papel
  if (papel === 'assento') return false
  return papel === 'mesa' || papel === 'balcao' || movelServe(prop, 'atende') || ehMovelQueBarra(tipo)
}

interface MoveisGuardados {
  readonly olhos: readonly unknown[]
  readonly porPiso: Map<string, readonly ObstaculoDeObjeto[]>
}
const moveisGuardados = new WeakMap<MapData['props'], MoveisGuardados>()

function moveisDaRua(map: MapData, piso: number): readonly ObstaculoDeObjeto[] {
  const { props, grid } = map
  const nome = `${piso}:${grid}`
  const olhos = olhosDosJogadores(map)
  let guardados = moveisGuardados.get(props)
  if (guardados === undefined || !guardados.olhos.every((v, i) => v === olhos[i])) {
    guardados = { olhos, porPiso: new Map() }
    moveisGuardados.set(props, guardados)
  }
  const antes = guardados.porPiso.get(nome)
  if (antes !== undefined) return antes
  const camadas = contextoDeCamadas(map)
  // Quem já barra pela escolha do mestre está nas paredes do motor.
  const moveis = props.flatMap((p) => (pisoDe(p) === piso && !objetoBarraPassagem(p) && seguraAGente(p) && camadas.jogadorVeItem('objeto', p) ? (obstaculoDe(p, grid, piso) ?? []) : []))
  guardados.porPiso.set(nome, moveis)
  return moveis
}

/** O mesmo traço com o mesmo papel. O id não conta: a feira que desliga e volta põe as bancas no mesmo lugar com ids novos. */
export function mesmoTraco(a: Wall, b: Wall): boolean {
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

interface ComMoveis {
  readonly moveis: readonly ObstaculoDeObjeto[]
  readonly pecas: readonly PecaQueSegura[]
  readonly paredes: readonly Wall[]
}
/** Por paredes de base e pelo que ficou de fora delas (`''` = nada). */
const comMoveisGuardadas = new WeakMap<readonly Wall[], Map<string, ComMoveis>>()

/**
 * As paredes `base` do motor dos moradores (que abre porta e guarda a sua folga do barranco) com os móveis que a gente contorna.
 * Sem móvel, a própria `base`; e a MESMA lista enquanto nenhum deles muda de lugar. `aqui`: onde está a ficha que anda; o móvel em que ela
 * está agora não a segura, para ela nunca ficar presa.
 */
export function comOsMoveis(base: readonly Wall[], map: MapData, piso: number, aqui?: Ponto): readonly Wall[] {
  const [moveis, pecas] = [moveisDaRua(map, piso), pecasDaCidade(map, piso)]
  if (moveis.length === 0 && pecas.length === 0) return base
  const soltam = aqui === undefined ? [] : [
    ...moveis.filter((o) => pontoNoObstaculo(o, aqui)).map((o) => o.paredes),
    ...pecas.filter((p) => dentroDoContorno(p.contorno, aqui.x, aqui.y)).map((p) => p.paredes),
  ]
  const deFora = soltam.map(([primeira]) => primeira?.id ?? '').join()
  const porFora = comMoveisGuardadas.get(base) ?? new Map<string, ComMoveis>()
  comMoveisGuardadas.set(base, porFora)
  const antes = porFora.get(deFora)
  if (antes?.moveis === moveis && antes.pecas === pecas) return antes.paredes
  const feitas = [...base, ...[...moveis, ...pecas].flatMap((o) => (soltam.includes(o.paredes) ? [] : o.paredes))]
  const paredes = antes !== undefined && mesmasBarreiras(antes.paredes, feitas) ? antes.paredes : feitas
  porFora.set(deFora, { moveis, pecas, paredes })
  return paredes
}

/** O ponto está fora de todo móvel e peça que se contorna neste piso, com `folga` px até a beira: é onde quem anda pode parar. */
export function longeDosMoveis(map: MapData, piso: number, folga: number): (p: Ponto) => boolean {
  const [moveis, pecas] = [moveisDaRua(map, piso), pecasDaCidade(map, piso)]
  return (p) =>
    !moveis.some((o) => pontoNoObstaculo(o, p)) && !pecas.some((o) => dentroDoContorno(o.contorno, p.x, p.y)) &&
    [...moveis, ...pecas].every((o) => o.paredes.every((w) => distanciaAoTraco(p.x, p.y, w.x1, w.y1, w.x2, w.y2) >= folga))
}

/** As paredes do piso para a gente da rua e das Salas. O que não muda nenhuma delas (arrastar uma cadeira) devolve a MESMA lista. */
export function paredesDaRua(map: MapData, piso: number): Wall[] {
  const abismos = abismosDoMapa(map)
  const pecas = pecasDaCidade(map, piso)
  // A beira das plataformas no ar vem pronta e guardada: a mesma lista enquanto elas e as pontes não mudam.
  const beirada = beiradaDoAndar(map, piso)?.paredes ?? SEM_PAREDES
  const chave = [beirada, map.walls, map.props, map.grid, map.carimbos, abismos, map.barranco, casasDoMapa(map), pecas, rochasDoMapa(map), relevosDoMapa(map), ...olhosDosJogadores(map)]
  const pronta = guardadas.find((g) => g.piso === piso && g.chave.every((v, i) => v === chave[i]))
  if (pronta !== undefined) return pronta.paredes
  // A gente contorna a casa leve do bairro como contorna a parede.
  const base = paredesDoNpc(comAsCasasDeParede(paredesComVaoDasPortas(mapaDoPiso(map, piso).walls), map, piso, null), map.props, map.grid, piso, FORA_DE_TUDO, map.carimbos, abismos)
  const barranco = segmentosQueSeguram(geosDoBarranco(map.barranco, piso, map.grid)).map((s, i): Wall => ({
    id: `barranco:${i}`, x1: s.ax, y1: s.ay, x2: s.bx, y2: s.by, blocksLight: false, blocksMove: true, door: null, ...(piso === 0 ? {} : { piso }),
  }))
  const feitas = [...base, ...beirada, ...barranco, ...moveisDaRua(map, piso).flatMap((o) => o.paredes), ...pecas.flatMap((p) => p.paredes)]
  const igual = guardadas.find((g) => g.piso === piso && mesmasParedes(g.paredes, feitas))
  const nova: Guardada = { piso, chave, paredes: igual?.paredes ?? feitas }
  guardadas = [nova, ...guardadas.filter((g) => g !== igual)].slice(0, GUARDADAS)
  return nova.paredes
}

/**
 * As paredes do que está EM CIMA deste ponto: a banca da feira, a árvore ou o buraco que chegou depois de a pessoa já andar
 * ali. Vazia = nada. É o "nunca prender" das fichas (`paredesDoNpc` com o lugar de quem anda), com os móveis que só a gente
 * contorna.
 */
export function paredesEmCimaDe(map: MapData, piso: number, p: Ponto): readonly Wall[] {
  const abismos = abismosDoMapa(map)
  const todas = paredesDoNpc(SEM_PAREDES, map.props, map.grid, piso, FORA_DE_TUDO, map.carimbos, abismos)
  const seguram = paredesDoNpc(SEM_PAREDES, map.props, map.grid, piso, p, map.carimbos, abismos)
  const moveis = [...moveisDaRua(map, piso).filter((o) => pontoNoObstaculo(o, p)), ...pecasDaCidade(map, piso).filter((peca) => dentroDoContorno(peca.contorno, p.x, p.y))].flatMap((o) => o.paredes)
  const casa = piso === 0 ? oQueCobreOPonto(map, p).flatMap((c) => c.paredes) : SEM_PAREDES
  if (todas === seguram) return casa.length === 0 ? moveis : [...moveis, ...casa]
  const ficam = new Set(seguram)
  return [...todas.filter((w) => !ficam.has(w)), ...moveis, ...casa]
}
