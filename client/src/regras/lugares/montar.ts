/**
 * UM LUGAR PRONTO NO MAPA: a planta vira as peças de sempre, no terreno livre mais perto de onde o mestre olha. Nada do que é dele sai, muda ou
 * fica embaixo; sem espaço, o mapa cresce. Refazer e tirar mexem só no que o lugar pôs. Puro.
 */
import { corProntaDaAgua } from '../../lib/agua/dados'
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { buildRegionFromPoints, buildRoomEdgeWalls, buildWallFromDraft } from '../../lib/drawingFactory'
import { buildFormaLivre } from '../../lib/floorTool'
import { addDoorOnWall, createEmptyMap, MAP_SIDE_MAX, setRoomRoofStyle } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import type { Agua, Carimbo, FloorPiece, FloorShape, MapData, Prop, Region, TipoMobilia, Wall } from '../../types/map'
import type { AreaDeGente } from '../../types/mapa/vida'
import type { EntradaDoLugar, EscolhasDoLugar, GenteDoLugar, LugarNoMapa, PecaDoLugar, TipoDeLugar, TipoDePecaDoLugar } from '../../types/mapa/lugares'
import { distanciaAoTrecho, type Ponto } from '../cidade/contas'
import { manchaDasCasas } from '../populacao/rua/mancha'
import { plantaDaArena } from './arena'
import { plantaDoCirco } from './circo'
import { corDoTelhado, tingir } from './cores'
import { plantaDoJardim } from './jardim'
import { nomeDoLugar } from './nomes'
import { plantaDoParque } from './parque'
import type { PlantaDoLugar } from './planta'
import { plantaDoTeatroAberto, plantaDoTeatroFechado } from './teatros'
import { terrenoLivre } from './terrenoLivre'
import { semOsLugares } from './tirar'

const PLANTAS: Readonly<Record<TipoDeLugar, (tamanho: EscolhasDoLugar['tamanho'], semente: number) => PlantaDoLugar>> = {
  parque: plantaDoParque,
  circo: plantaDoCirco,
  jardim: plantaDoJardim,
  teatroAberto: plantaDoTeatroAberto,
  teatroFechado: plantaDoTeatroFechado,
  arena: plantaDaArena,
}

/** Quanta gente visita, por tamanho, e o quanto a escolha do mestre muda isso. */
const VISITANTES = { pequeno: 8, medio: 14, grande: 22 } as const
const DA_ESCOLHA: Readonly<Record<GenteDoLugar, number>> = { nenhuma: 0, pouca: 0.5, media: 1, cheia: 1.7 }

/** O que é desenhado de frente não vira com a planta; o que tem letreiro nunca fica de cabeça para baixo. */
const DE_FRENTE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['rodaGigante'])
const COM_LETREIRO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['portalDoPasseio'])

export const plantaDoLugar = ({ tipo, tamanho, semente }: Pick<EscolhasDoLugar, 'tipo' | 'tamanho' | 'semente'>): PlantaDoLugar => PLANTAS[tipo](tamanho, semente)

/** O lado do lugar, em casas, já com a entrada virada. */
export const ladosDoLugar = ({ largura, altura }: Pick<PlantaDoLugar, 'largura' | 'altura'>, entrada: EntradaDoLugar): Ponto => (entrada % 2 === 0 ? [largura, altura] : [altura, largura])

/** Vira um ponto da planta com a entrada: cada quarto de volta no sentido do relógio leva o sul para o oeste, o norte e o leste. */
export function virarPonto({ largura, altura }: Pick<PlantaDoLugar, 'largura' | 'altura'>, entrada: EntradaDoLugar, [x, y]: Ponto): Ponto {
  if (entrada === 1) return [altura - y, x]
  if (entrada === 2) return [largura - x, altura - y]
  return entrada === 3 ? [y, largura - x] : [x, y]
}

interface Feito {
  readonly map: MapData
  readonly lugar: LugarNoMapa
}

/** As peças do lugar com o canto em `origem` (em casas), por cima do mapa dado. */
function levantar(map: MapData, piso: number, escolhas: EscolhasDoLugar, planta: PlantaDoLugar, origem: Ponto, dados: { readonly id: string; readonly nome: string; readonly zona?: string }, novoId: () => string): Feito {
  const { grid } = map
  const { entrada, cor } = escolhas
  const quartos = entrada * 90
  const doPiso = piso === 0 ? {} : { piso }
  const [ox, oy] = origem
  const no = (p: Ponto): { x: number; y: number } => {
    const [x, y] = virarPonto(planta, entrada, p)
    return { x: Math.round((ox + x) * grid * 100) / 100, y: Math.round((oy + y) * grid * 100) / 100 }
  }
  const forma = (f: FloorShape): FloorShape => {
    if (f.kind === 'ellipse') {
      const { x, y } = no([f.cx, f.cy])
      return { ...f, cx: x, cy: y, rx: (entrada % 2 === 0 ? f.rx : f.ry) * grid, ry: (entrada % 2 === 0 ? f.ry : f.rx) * grid }
    }
    if (f.kind === 'corridor') return { ...f, points: f.points.map((p) => ({ ...no([p.x, p.y]), width: p.width * grid })) }
    return f.kind === 'poly' ? { ...f, points: f.points.map((p) => no([p.x, p.y])) } : f
  }
  const chao = (shape: FloorShape, material: string, borda: number): FloorPiece => ({ id: novoId(), op: 'add', modifiers: {}, shape: forma(shape), material, ...(borda > 0 ? { borda } : {}), ...doPiso })

  // As salas, as paredes e as portas nascem num mapa à parte: a porta parte a parede em três com a regra de sempre.
  const regions: Region[] = []
  let casa: MapData = createEmptyMap('lugar', '', 1, 1, grid)
  const dasSalas: FloorPiece[] = []
  for (const s of planta.salas) {
    const cantos = s.pontos.map(no)
    const sala: Region = { ...buildRegionFromPoints(novoId(), cantos), room: { shape: s.redonda ? 'polygon' : 'rect', name: s.principal === true ? dados.nome : '', roof: true }, ...doPiso }
    regions.push(sala)
    const paredes = buildRoomEdgeWalls(sala.id, cantos, cantos.map(novoId)).filter((_, i) => s.semParede?.includes(i) !== true)
    casa = { ...casa, regions: [...casa.regions, sala], walls: [...casa.walls, ...paredes.map((w): Wall => ({ ...w, material: s.parede, thickness: s.espessura, ...doPiso }))] }
    const daCor = corDoTelhado(cor, s.teto)
    casa = setRoomRoofStyle(casa, sala.id, { modelo: s.teto, ...(daCor === undefined ? {} : { cor: daCor }) })
    const shape = buildFormaLivre(s.pontos.map(([x, y]) => ({ x, y })))
    if (shape !== null) dasSalas.push(chao(shape, s.chao, 0))
  }
  casa = { ...casa, walls: [...casa.walls, ...planta.muros.map((m): Wall => ({ ...buildWallFromDraft(novoId(), no(m.de), no(m.ate)), material: m.material, thickness: m.espessura, ...doPiso }))] }
  for (const porta of planta.portas) {
    const em = no(porta.em)
    const livres = casa.walls.filter((w) => w.door === null && Math.hypot(w.x2 - w.x1, w.y2 - w.y1) >= porta.vao * grid * 0.9)
    const perto = livres.reduce<{ readonly id: string; readonly d: number } | null>((melhor, w) => {
      const d = distanciaAoTrecho(em.x, em.y, w.x1, w.y1, w.x2, w.y2)
      return melhor === null || d < melhor.d ? { id: w.id, d } : melhor
    }, null)
    if (perto !== null) casa = addDoorOnWall(casa, perto.id, em, porta.vao * grid, porta.tipo)
  }

  const floor = [...planta.chaos.map((c) => chao(c.forma, c.material, c.borda)), ...dasSalas]
  let placa: string | undefined
  const props = planta.objetos.map(({ tipo, em, giro, versao, vezes, placa: ehPlaca }): Prop => {
    const { width, height } = pegadaDeFabrica(tipo, versao, grid, 'frente', 'retangular')
    const virado = ((((DE_FRENTE.has(tipo) ? 0 : giro + quartos) % 360) + 360) % 360)
    const graus = COM_LETREIRO.has(tipo) && virado > 90 && virado < 270 ? (virado + 180) % 360 : virado
    const base = criarMovel(tipo, no(em), grid, novoId())
    if (ehPlaca === true) placa = base.id
    return {
      ...base, width: width * vezes, height: height * vezes, ...tingir(tipo, cor), ...doPiso,
      ...(graus === 0 ? {} : { rotation: graus }), ...(versao === undefined ? {} : { mobiliaVersao: versao }),
      ...(ehPlaca === true ? { luminoso: { texto: dados.nome } } : {}),
    }
  })
  const carimbos = planta.arvores.map(({ tipo, em, casas }): Carimbo => ({ id: novoId(), tipo, ...no(em), tamanho: casas * grid, giro: 0, ...doPiso }))
  const aguas = planta.aguas.map((pontos): Agua => ({ id: novoId(), tipo: 'lago', cor: corProntaDaAgua('turquesa'), corPronta: 'turquesa', barra: true, pontos: pontos.map(no), ...doPiso }))
  const gente = genteDaPlanta(planta, escolhas, origem, regions, grid, piso, novoId, dados.zona)

  const de = (tipo: TipoDePecaDoLugar, lista: readonly { readonly id: string }[]): PecaDoLugar[] => lista.map(({ id }) => ({ tipo, id }))
  const [largura, altura] = ladosDoLugar(planta, entrada)
  const lugar: LugarNoMapa = {
    ...escolhas, id: dados.id, x: ox * grid, y: oy * grid, largura: largura * grid, altura: altura * grid, ...(placa === undefined ? {} : { placa }), ...doPiso,
    pecas: [...de('chao', floor), ...de('sala', casa.regions), ...de('parede', casa.walls), ...de('objeto', props), ...de('arvore', carimbos), ...de('agua', aguas), ...de('gente', gente)],
  }
  return {
    lugar,
    map: {
      ...map,
      width: Math.max(map.width, Math.ceil(ox + largura)),
      height: Math.max(map.height, Math.ceil(oy + altura)),
      floor: [...map.floor, ...floor],
      regions: [...map.regions, ...casa.regions],
      walls: [...map.walls, ...casa.walls],
      props: [...map.props, ...props],
      ...(carimbos.length === 0 ? {} : { carimbos: [...(map.carimbos ?? []), ...carimbos] }),
      ...(aguas.length === 0 ? {} : { aguas: [...(map.aguas ?? []), ...aguas] }),
      ...(gente.length === 0 ? {} : { gente: [...(map.gente ?? []), ...gente] }),
      lugares: [...(map.lugares ?? []).filter((l) => l.id !== lugar.id), lugar],
    },
  }
}

/** A gente do lugar: áreas de gente de fundo comuns, que o mestre muda ou apaga como as dele. */
function genteDaPlanta(planta: PlantaDoLugar, { gente, tamanho, entrada }: EscolhasDoLugar, [ox, oy]: Ponto, salas: readonly Region[], grid: number, piso: number, novoId: () => string, zona?: string): AreaDeGente[] {
  const todos = Math.round(VISITANTES[tamanho] * DA_ESCOLHA[gente])
  if (todos === 0) return []
  return planta.gente.flatMap(({ onde, parte = 0, quantos, fazer, senta, nome }): AreaDeGente[] => {
    const quantidade = quantos ?? Math.round(todos * parte)
    if (quantidade === 0) return []
    // Só o visitante segue os horários do Parque da cidade; quem trabalha no lugar fica.
    const comum = { quantidade, fazer, ...(zona === undefined || quantos !== undefined ? {} : { zona }), ...(senta === true ? { senta: { ligado: true, chance: 90, quantos: 90, minS: 60, maxS: 240 } } : {}) }
    if ('sala' in onde) return [{ id: novoId(), sala: salas[onde.sala].id, ...comum }]
    const casas = onde.casas.map(([c, l]): Ponto => {
      const [x, y] = virarPonto(planta, entrada, [c + 0.5, l + 0.5])
      return [Math.floor(ox + x), Math.floor(oy + y)]
    })
    const mancha = manchaDasCasas(casas, { casa: grid, ...(piso === 0 ? {} : { piso }) })
    if (mancha === null) return []
    const id = novoId()
    return [{ id, sala: id, ...comum, mancha, nome }]
  })
}

export interface LugarPosto {
  readonly map: MapData
  readonly lugar: LugarNoMapa
  readonly avisos: readonly string[]
}

export const SEM_ESPACO = 'Não há espaço para este lugar neste mapa, e ele já está do maior tamanho.'
export const O_MAPA_CRESCEU = 'Não havia terreno livre deste tamanho, então o mapa cresceu para caber.'

/** Onde o lugar cai: no livre mais perto; sem ele, no lado novo do mapa, à direita ou embaixo. */
function ondeCai(map: MapData, piso: number, lados: Ponto, alvo: Ponto): { readonly em: Ponto; readonly cresceu: boolean } | null {
  const livre = terrenoLivre(map, piso, lados, alvo)
  if (livre !== null) return { em: livre, cresceu: false }
  const [w, h] = lados
  const cabem = (v: number, lado: number, mapa: number): number => Math.max(0, Math.min(Math.round(v - lado / 2), Math.ceil(mapa) - lado))
  if (map.width + w + 1 <= MAP_SIDE_MAX) return { em: [Math.ceil(map.width) + 1, cabem(alvo[1], h, map.height)], cresceu: true }
  return map.height + h + 1 <= MAP_SIDE_MAX ? { em: [cabem(alvo[0], w, map.width), Math.ceil(map.height) + 1], cresceu: true } : null
}

/** O mapa com o lugar no terreno livre mais perto de `alvo` (px de mundo), ou exatamente em `em` (casas); `null` = não cabe em mapa nenhum. */
export function comOLugar(map: MapData, piso: number, escolhas: EscolhasDoLugar, onde: { readonly alvo: { readonly x: number; readonly y: number } } | { readonly em: Ponto }, novoId: () => string, { nome, zona }: { readonly nome?: string; readonly zona?: string } = {}): LugarPosto | null {
  const planta = plantaDoLugar(escolhas)
  const cai = 'em' in onde ? { em: onde.em, cresceu: false } : ondeCai(map, piso, ladosDoLugar(planta, escolhas.entrada), [onde.alvo.x / map.grid, onde.alvo.y / map.grid])
  if (cai === null) return null
  const feito = levantar(map, piso, escolhas, planta, cai.em, { id: novoId(), nome: nome ?? nomeDoLugar(escolhas.tipo, escolhas.semente), ...(zona === undefined ? {} : { zona }) }, novoId)
  return { ...feito, avisos: cai.cresceu ? [O_MAPA_CRESCEU] : [] }
}

/** O nome que está no letreiro agora: é ele que manda, porque o mestre também o muda na ficha do objeto. */
export const nomeNaPlaca = (map: MapData, lugar: LugarNoMapa): string => map.props.find((p) => p.id === lugar.placa)?.luminoso?.texto ?? nomeDoLugar(lugar.tipo, lugar.semente)

/** O mestre mexeu no que o lugar pôs? Compara com o que a mesma planta faria no mesmo canto. */
export function foiMexido(map: MapData, lugar: LugarNoMapa): boolean {
  let n = 0
  const limpo = createEmptyMap('lugar', '', map.width, map.height, map.grid)
  const { x, y, largura, altura, id, pecas, placa: _placa, daCidade: _daCidade, piso = 0, ...escolhas } = lugar
  const igual = levantar(limpo, piso, escolhas, plantaDoLugar(escolhas), [x / map.grid, y / map.grid], { id, nome: nomeNaPlaca(map, lugar) }, () => `n${(n += 1)}`)
  if (igual.lugar.pecas.length !== pecas.length || igual.lugar.largura !== largura || igual.lugar.altura !== altura) return true
  const traco = (m: MapData, lista: readonly PecaDoLugar[]): string => {
    const props = new Map(m.props.map((p) => [p.id, p]))
    const walls = new Map(m.walls.map((w) => [w.id, w]))
    const salas = new Map(m.regions.map((r) => [r.id, r]))
    const arvores = new Map((m.carimbos ?? []).map((c) => [c.id, c]))
    const chaos = new Map(m.floor.map((f) => [f.id, f]))
    return JSON.stringify(lista.map((p) => {
      if (p.tipo === 'objeto') {
        const o = props.get(p.id)
        return o === undefined ? null : [o.mobilia, o.x, o.y, o.width, o.height, o.rotation ?? 0, o.mobiliaVersao, o.mobiliaCor, o.mobiliaCorDaLinha, o.luminoso, o.efeitos]
      }
      if (p.tipo === 'parede') {
        const w = walls.get(p.id)
        return w === undefined ? null : [w.x1, w.y1, w.x2, w.y2, w.material, w.thickness]
      }
      if (p.tipo === 'sala') return salas.get(p.id)?.points ?? null
      if (p.tipo === 'arvore') {
        const c = arvores.get(p.id)
        return c === undefined ? null : [c.tipo, c.x, c.y, c.tamanho]
      }
      return p.tipo === 'chao' ? (chaos.get(p.id)?.shape ?? null) : 0
    }))
  }
  return traco(map, pecas) !== traco(igual.map, igual.lugar.pecas)
}

/** O lugar de novo no mesmo terreno, com outras escolhas. O que não cabe mais ali procura o livre mais perto. */
export function refeito(map: MapData, id: string, muda: Partial<EscolhasDoLugar>, novoId: () => string, zona?: string): LugarPosto | null {
  const antes = map.lugares?.find((l) => l.id === id)
  if (antes === undefined) return null
  const { tipo, tamanho, cor, entrada, gente, semente } = { ...antes, ...muda }
  const escolhas: EscolhasDoLugar = { tipo, tamanho, cor, entrada, gente, semente }
  const nome = nomeNaPlaca(map, antes)
  const sem = semOsLugares(map, [antes])
  const alvo = { x: antes.x + antes.largura / 2, y: antes.y + antes.altura / 2 }
  const lados = ladosDoLugar(plantaDoLugar(escolhas), entrada)
  const mesmoTerreno = lados[0] * map.grid === antes.largura && lados[1] * map.grid === antes.altura
  // Do mesmo tamanho ele volta ao mesmo canto, ainda que o mestre tenha posto algo dele por cima.
  const posto = comOLugar(sem, antes.piso ?? 0, escolhas, mesmoTerreno ? { em: [antes.x / map.grid, antes.y / map.grid] } : { alvo }, novoId, { ...(nome === nomeDoLugar(antes.tipo, antes.semente) ? {} : { nome }), ...(zona === undefined ? {} : { zona }) })
  if (posto === null || antes.daCidade !== true) return posto
  const lugar: LugarNoMapa = { ...posto.lugar, daCidade: true }
  return { ...posto, lugar, map: { ...posto.map, lugares: (posto.map.lugares ?? []).map((l) => (l.id === lugar.id ? lugar : l)) } }
}
