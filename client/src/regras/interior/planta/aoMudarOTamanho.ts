import { chaoNoLugar, comOChaoDaPlanta } from '../../../lib/chaoDaPlanta'
import type { MapData, RegionPoint, Wall } from '../../../types/map'
import { distanciaAoSegmento } from '../gradeDaSala'
import { ateAParedeDeFora, ladosDoContorno, type Reta } from './encontroDasParedes'
import { fecharAsParedes, pontasNaParedeDeFora } from './fecharAsParedes'
import { comAsMarcasNoLugar } from './oQueOMestreMudou'
import { assinaturaDaParede } from './paredes'
import { comMarcasDeForaEmDia, ehParedeDaPlanta } from './portasDeFora'

/*
 * A CASA DIVIDIDA MUDOU DE TAMANHO (24/12/2026; o dono: "as paredes elas não fecham, fica sempre aberto"): ao soltar a
 * alça, ou ao mudar o número na ficha, a parede da planta que encostava na parede de fora volta a encostar, e o chão do
 * quintal acompanha o muro, no mesmo passo do Ctrl+Z. A parede que o mestre desenhou, travou ou escondeu não se mexe.
 * Só roda no fim do gesto que muda o tamanho: ao abrir um mapa, nunca.
 */

/** A ponta está em cima da parede ou do muro até esta distância, em casas. */
const EM_CIMA = 0.02

const perto = (p: RegionPoint, r: Reta, casa: number): boolean => distanciaAoSegmento(p, { x: r.x1, y: r.y1 }, { x: r.x2, y: r.y2 }) <= EM_CIMA * casa

/**
 * A porta da planta não estica: a que encostava na parede de fora ganha um pedaço de parede no vão que abriu. A trancada
 * e a secreta também: a porta fica como o mestre deixou, e o segredo não vaza pela fresta do lado dela.
 */
function pedacosAoLadoDasPortas(antes: MapData, map: MapData, salaId: string, novoId: () => string): Wall[] {
  const sala = map.regions.find((r) => r.id === salaId)
  if (sala === undefined) return []
  const encostava = pontasNaParedeDeFora(antes, salaId)
  const contorno = ladosDoContorno(sala.points)
  const casa = map.grid
  const deFora = map.walls.filter((w) => (w.piso ?? 0) === (sala.piso ?? 0) && !ehParedeDaPlanta(w, salaId))
  const pedacos: Wall[] = []
  for (const w of map.walls) {
    if (!ehParedeDaPlanta(w, salaId) || w.door === null || w.hidden === true) continue
    const tamanho = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (tamanho === 0) continue
    for (const qual of ['a', 'b'] as const) {
      if (!encostava(w.id, qual)) continue
      const p = qual === 'a' ? { x: w.x1, y: w.y1 } : { x: w.x2, y: w.y2 }
      const outra = qual === 'a' ? { x: w.x2, y: w.y2 } : { x: w.x1, y: w.y1 }
      const rumo = { x: (p.x - outra.x) / tamanho, y: (p.y - outra.y) / tamanho }
      const falta = ateAParedeDeFora(p, rumo, contorno, deFora, casa)
      if (falta === null || falta <= EM_CIMA * casa) continue
      const { locked: _travada, janela: _janela, ...lisa } = w
      const pedaco: Wall = { ...lisa, id: novoId(), door: null, blocksLight: true, blocksMove: true, x1: p.x, y1: p.y, x2: p.x + rumo.x * falta, y2: p.y + rumo.y * falta }
      pedacos.push({ ...pedaco, planta: { casa: salaId, assinatura: assinaturaDaParede(pedaco) } })
    }
  }
  return pedacos
}

/** O chão do quintal com o contorno da casa nova: o canto que estava num muro vai com ele, e nada fica na rua. */
function comOQuintalNoMuro(antes: MapData, map: MapData, salaId: string): MapData {
  const velho = antes.regions.find((r) => r.id === salaId)?.points
  const novo = map.regions.find((r) => r.id === salaId)?.points
  if (velho === undefined || novo === undefined || velho.length !== 4 || novo.length !== 4) return map
  const muros = ladosDoContorno(velho)
  // O retângulo no eixo dele: `u` corre do canto 0 ao 1, `v` do 0 ao 3; o canto em cima do muro fica com 0 ou 1.
  const eixo = (de: RegionPoint, ate: RegionPoint) => {
    const c = Math.hypot(ate.x - de.x, ate.y - de.y)
    return c === 0 ? null : { x: (ate.x - de.x) / c, y: (ate.y - de.y) / c, c }
  }
  const [uV, vV, uN, vN] = [eixo(velho[0], velho[1]), eixo(velho[0], velho[3]), eixo(novo[0], novo[1]), eixo(novo[0], novo[3])]
  if (uV === null || vV === null || uN === null || vN === null) return map
  const casa = map.grid
  const noNovo = (p: RegionPoint, noMuro: readonly boolean[]): RegionPoint => {
    // Os muros do quadrilátero, na ordem dos cantos: 0 = v zero, 1 = u um, 2 = v um, 3 = u zero.
    const solto = { u: (p.x - novo[0].x) * uN.x + (p.y - novo[0].y) * uN.y, v: (p.x - novo[0].x) * vN.x + (p.y - novo[0].y) * vN.y }
    const u = noMuro[3] ? 0 : noMuro[1] ? uN.c : Math.max(0, Math.min(uN.c, solto.u))
    const v = noMuro[0] ? 0 : noMuro[2] ? vN.c : Math.max(0, Math.min(vN.c, solto.v))
    return { x: novo[0].x + uN.x * u + vN.x * v, y: novo[0].y + uN.y * u + vN.y * v }
  }
  const texturas = comOChaoDaPlanta(map.texturas, new Set([salaId]), (passo) => chaoNoLugar(passo, (p) => noNovo(p, muros.map((m) => perto(p, m, casa)))))
  return texturas === map.texturas ? map : { ...map, texturas }
}

/** `map` com as marcas da planta de `dono`, peça a peça: o gesto mudou o tamanho, não o que a planta pôs. */
function comAsMarcasDe(dono: MapData, map: MapData): MapData {
  const paredes = new Map(dono.walls.map((w) => [w.id, w.planta]))
  const moveis = new Map(dono.props.map((p) => [p.id, p.planta]))
  const comMarca = <P extends { readonly id: string; planta?: unknown }>(peca: P, marcas: ReadonlyMap<string, P['planta']>): P =>
    peca.planta === undefined || marcas.get(peca.id) === undefined ? peca : { ...peca, planta: marcas.get(peca.id) }
  return { ...map, walls: map.walls.map((w) => comMarca(w, paredes)), props: map.props.map((p) => comMarca(p, moveis)) }
}

/**
 * A casa `salaId` de `map`, que em `antes` tinha outro tamanho, com as paredes da planta e o chão do quintal levados ao
 * contorno novo. Casa sem planta, ou de mesmo contorno: o mesmo mapa.
 */
export function comAPlantaNoTamanhoNovo(deAntes: MapData, deAgora: MapData, salaId: string, novoId: () => string): MapData {
  // A casa arrastada antes de mudar de tamanho: sem as marcas em dia, a parede esticada viraria "mudada pelo mestre".
  const antes = comAsMarcasNoLugar(deAntes, salaId)
  const map = antes === deAntes ? deAgora : comAsMarcasDe(antes, deAgora)
  const velha = antes.regions.find((r) => r.id === salaId)
  const nova = map.regions.find((r) => r.id === salaId)
  if (velha === undefined || nova === undefined || velha.points === nova.points || !map.walls.some((w) => w.planta?.casa === salaId)) return deAgora
  const walls = [...comMarcasDeForaEmDia(antes.walls, map.walls, salaId)]
  const fechada = fecharAsParedes({ ...map, walls }, salaId, pontasNaParedeDeFora(antes, salaId))
  const pedacos = pedacosAoLadoDasPortas(antes, fechada, salaId, novoId)
  return comOQuintalNoMuro(antes, pedacos.length === 0 ? fechada : { ...fechada, walls: [...fechada.walls, ...pedacos] }, salaId)
}
