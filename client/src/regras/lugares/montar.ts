/**
 * UM LUGAR PRONTO NO MAPA: a planta vira as peças de sempre, no terreno livre mais perto de onde o mestre olha. Nada do que é dele sai, muda ou
 * fica embaixo; sem espaço, o mapa cresce. Refazer e tirar mexem só no que o lugar pôs. Puro.
 */
import { corProntaDaAgua } from '../../lib/agua/dados'
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { buildRegionFromPoints, buildRoomEdgeWalls, buildWallFromDraft } from '../../lib/drawingFactory'
import { isRecord } from '../../lib/fio/validar'
import { buildFormaLivre } from '../../lib/floorTool'
import { addDoorOnWall, createEmptyMap, MAP_SIDE_MAX, setRoomRoofStyle } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import type { Agua, Carimbo, FloorPiece, FloorShape, MapData, Prop, Region, TipoMobilia, Wall } from '../../types/map'
import type { AreaDeGente } from '../../types/mapa/vida'
import { ehCena, ehDoDieselpunk, ehDoFrostpunk, PECAS_DO_LUGAR, temEstado, type EntradaDoLugar, type EscolhasDoLugar, type GenteDoLugar, type LugarNoMapa, type PecaDoLugar, type TipoDePasseio, type TipoDePecaDoLugar } from '../../types/mapa/lugares'
import { LADOS_DA_CENA } from '../cenaPronta/lados'
import { distanciaAoTrecho, type Ponto } from '../cidade/contas'
import { manchaDasCasas } from '../populacao/rua/mancha'
import { plantaDaIndustria } from '../dieselpunk/plantas'
import { corDaTinta, tingirMaquina } from '../dieselpunk/cores'
import { ligacoesDaPlanta } from '../dieselpunk/extras'
import { tingirDoFrio } from '../frostpunk/cores'
import { plantaDoFrio } from '../frostpunk/plantas'
import { vestirTelhado } from '../../lib/telhado/telhadoDaSala'
import { plantaDaArena } from './arena'
import { plantaDoCirco } from './circo'
import { corDoTelhado, OUTRA_COR, tingir } from './cores'
import { plantaDoEstadio } from './estadio'
import { plantaDaFeiraNoturna } from './feiraNoturna'
import { ondeSeguiu } from './guardando/peca'
import { plantaDoJardim } from './jardim'
import { plantaDoMirante } from './mirante'
import { plantaDoMuseu } from './museu'
import { nomeDoLugar } from './nomes'
import { chaoComOLugar } from './ordemDoChao'
import { plantaDoParque } from './parque'
import { plantaDaPistaDeCorrida } from './pistaDeCorrida'
import type { PlantaDoLugar } from './planta'
import { plantaDaPraia } from './praia'
import { plantaDasTermas } from './termas'
import { plantaDoTeatroAberto, plantaDoTeatroFechado } from './teatros'
import { naBeiraDoMar } from './beiraDoMar'
import { comAsSalasDeAntes, mesmasSalas, quantosPresos } from './presos'
import { tirados } from './quarteirao'
import { terrenoLivre } from './terrenoLivre'
import { semOsLugares } from './tirar'
import { plantaDoZoologico } from './zoologico'

const PLANTAS: Readonly<Record<TipoDePasseio, (tamanho: EscolhasDoLugar['tamanho'], semente: number) => PlantaDoLugar>> = {
  parque: plantaDoParque,
  circo: plantaDoCirco,
  jardim: plantaDoJardim,
  teatroAberto: plantaDoTeatroAberto,
  teatroFechado: plantaDoTeatroFechado,
  arena: plantaDaArena,
  mirante: plantaDoMirante,
  termas: plantaDasTermas,
  praia: plantaDaPraia,
  zoologico: plantaDoZoologico,
  museu: plantaDoMuseu,
  feiraNoturna: plantaDaFeiraNoturna,
  estadio: plantaDoEstadio,
  pistaDeCorrida: plantaDaPistaDeCorrida,
}

/** Quanta gente visita, por tamanho, e o quanto a escolha do mestre muda isso. */
const VISITANTES = { pequeno: 8, medio: 14, grande: 22 } as const
const DA_ESCOLHA: Readonly<Record<GenteDoLugar, number>> = { nenhuma: 0, pouca: 0.5, media: 1, cheia: 1.7 }

/** O que é desenhado de frente não vira com a planta, nem o relógio, que tem o 12 no alto; o que tem letreiro nunca fica de cabeça para baixo. */
const DE_FRENTE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['rodaGigante', 'torreDoRelogio'])
const COM_LETREIRO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['portalDoPasseio', 'letreiroDeco', 'placarDoEstadio'])

/** A cena pronta não tem planta (`cenaPronta/cenas.ts` a levanta): daqui só sai o terreno dela. */
const terrenoDaCena = ([largura, altura]: Ponto): PlantaDoLugar => ({ largura, altura, chaos: [], salas: [], muros: [], portas: [], objetos: [], arvores: [], aguas: [], gente: [], entrada: [largura / 2, altura], visitas: [] })

export function plantaDoLugar({ tipo, tamanho, semente, chamines, estado, hora, neve, calor }: Omit<EscolhasDoLugar, 'cor' | 'entrada' | 'gente'>): PlantaDoLugar {
  if (ehCena(tipo)) return terrenoDaCena(LADOS_DA_CENA[tipo])
  if (ehDoDieselpunk(tipo)) return plantaDaIndustria({ tipo, tamanho, semente, chamines, estado, hora })
  return ehDoFrostpunk(tipo) ? plantaDoFrio({ tipo, tamanho, semente, estado, hora, neve, calor }) : PLANTAS[tipo](tamanho, semente)
}

/** Só o que o mestre escolheu, sem o que o lugar virou no mapa. */
const soAsEscolhas = ({ tipo, tamanho, cor, entrada, gente, semente, chamines, estado, hora, neve, calor }: EscolhasDoLugar): EscolhasDoLugar => ({
  tipo, tamanho, cor, entrada, gente, semente,
  // Cada tema guarda só o que é dele, mesmo que a tela tenha escolhido o resto antes.
  ...(chamines === undefined || !ehDoDieselpunk(tipo) ? {} : { chamines }), ...(estado === undefined || !temEstado(tipo) ? {} : { estado }), ...(hora === undefined || !temEstado(tipo) ? {} : { hora }),
  ...(neve === undefined || !ehDoFrostpunk(tipo) ? {} : { neve }), ...(calor === undefined || !ehDoFrostpunk(tipo) ? {} : { calor }),
})

/** O lado do lugar, em casas, já com a entrada virada. */
export const ladosDoLugar = ({ largura, altura }: Pick<PlantaDoLugar, 'largura' | 'altura'>, entrada: EntradaDoLugar): Ponto => (entrada % 2 === 0 ? [largura, altura] : [altura, largura])

/** Vira um ponto da planta com a entrada: cada quarto de volta no sentido do relógio leva o sul para o oeste, o norte e o leste. */
export function virarPonto({ largura, altura }: Pick<PlantaDoLugar, 'largura' | 'altura'>, entrada: EntradaDoLugar, [x, y]: Ponto): Ponto {
  if (entrada === 1) return [altura - y, x]
  if (entrada === 2) return [largura - x, altura - y]
  return entrada === 3 ? [y, largura - x] : [x, y]
}

export interface Feito {
  readonly map: MapData
  readonly lugar: LugarNoMapa
}

/** O que o lugar novo herda do que estava ali. */
interface Herdado {
  /** O mesmo número: o cartão aberto na tela continua sendo o deste lugar. */
  readonly id?: string
  readonly nome?: string
  readonly zona?: string
  /** Está na beira do mar do mapa: a faixa de mar da planta fica de fora. */
  readonly noMar?: boolean
  /** Os ids das linhas de trem, na ordem da planta. */
  readonly linhas?: readonly string[]
  /** O chão do mapa com o lugar que este refaz: o que passava por cima dele continua por cima. */
  readonly chaoDeAntes?: readonly FloorPiece[]
}

/** As peças do lugar com o canto em `origem` (em casas), por cima do mapa dado. */
function levantar(map: MapData, piso: number, escolhas: EscolhasDoLugar, planta: PlantaDoLugar, origem: Ponto, dados: Herdado & { readonly id: string; readonly nome: string }, novoId: () => string): Feito {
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

  // As salas, as paredes e as portas nascem num mapa à parte: a porta parte a parede em três com a regra de sempre. Cada andar tem o dele.
  const pintar = ehDoDieselpunk(escolhas.tipo) ? tingirMaquina : ehDoFrostpunk(escolhas.tipo) ? tingirDoFrio : tingir
  let placa: string | undefined
  const floor: FloorPiece[] = []
  const regions: Region[] = []
  const walls: Wall[] = []
  const props: Prop[] = []
  const gente: AreaDeGente[] = []
  for (const andar of [{ ...planta, desnivel: 0 }, ...(planta.andares ?? [])]) {
    const noAndar = piso + andar.desnivel
    const doPiso = noAndar === 0 ? {} : { piso: noAndar }
    const chao = (shape: FloorShape, material: string, borda: number): FloorPiece => ({ id: novoId(), op: 'add', modifiers: {}, shape: forma(shape), material, ...(borda > 0 ? { borda } : {}), ...doPiso })
    let casa: MapData = createEmptyMap('lugar', '', 1, 1, grid)
    const dasSalas: FloorPiece[] = []
    for (const s of andar.salas) {
      const cantos = s.pontos.map(no)
      const sala: Region = { ...buildRegionFromPoints(novoId(), cantos), room: { shape: s.redonda ? 'polygon' : 'rect', name: s.principal === true ? dados.nome : '', roof: s.semTeto !== true }, ...doPiso }
      const paredes = buildRoomEdgeWalls(sala.id, cantos, cantos.map(novoId)).filter((_, k) => s.semParede?.includes(k) !== true)
      const tinta = s.pintada === true ? { color: corDaTinta(cor) } : {}
      casa = { ...casa, regions: [...casa.regions, sala], walls: [...casa.walls, ...paredes.map((w): Wall => ({ ...w, material: s.parede, thickness: s.espessura, ...tinta, ...doPiso }))] }
      const daCor = corDoTelhado(cor, s.teto)
      casa = s.vestir === undefined ? setRoomRoofStyle(casa, sala.id, { modelo: s.teto, ...(daCor === undefined ? {} : { cor: daCor }) }) : vestirTelhado(casa, sala.id, s.vestir)
      const shape = buildFormaLivre(s.pontos.map(([x, y]) => ({ x, y })))
      if (shape !== null) dasSalas.push(chao(shape, s.chao, 0))
    }
    casa = {
      ...casa,
      walls: [...casa.walls, ...andar.muros.map((m): Wall => ({
        ...buildWallFromDraft(novoId(), no(m.de), no(m.ate)), material: m.material, thickness: m.espessura, ...(m.vazado === true ? { blocksLight: false } : {}), ...(m.pintado === true ? { color: corDaTinta(cor) } : {}), ...doPiso,
      }))],
    }
    for (const porta of andar.portas) {
      const em = no(porta.em)
      const livres = casa.walls.filter((w) => w.door === null && Math.hypot(w.x2 - w.x1, w.y2 - w.y1) >= porta.vao * grid * 0.9)
      const perto = livres.reduce<{ readonly id: string; readonly d: number } | null>((melhor, w) => {
        const d = distanciaAoTrecho(em.x, em.y, w.x1, w.y1, w.x2, w.y2)
        return melhor === null || d < melhor.d ? { id: w.id, d } : melhor
      }, null)
      if (perto !== null) casa = addDoorOnWall(casa, perto.id, em, porta.vao * grid, porta.tipo)
    }
    const daPlanta = (dentro: boolean): FloorPiece[] => andar.chaos.filter((c) => (c.dentro === true) === dentro).map((c) => chao(c.forma, c.material, c.borda))
    floor.push(...daPlanta(false), ...dasSalas, ...daPlanta(true))
    regions.push(...casa.regions)
    walls.push(...casa.walls)
    props.push(...andar.objetos.map(({ tipo, em, giro, versao, vezes, placa: ehPlaca, outraCor, mais }): Prop => {
      const { width, height } = pegadaDeFabrica(tipo, versao, grid, 'frente', 'retangular')
      const virado = ((((DE_FRENTE.has(tipo) ? 0 : giro + quartos) % 360) + 360) % 360)
      const graus = COM_LETREIRO.has(tipo) && virado > 90 && virado < 270 ? (virado + 180) % 360 : virado
      const base = criarMovel(tipo, no(em), grid, novoId())
      // A 1ª versão não vai ao arquivo: gravada aqui, o lugar aberto do disco pareceria mexido.
      const gravada = normalizarVersaoDoMovel(tipo, versao)
      if (ehPlaca === true) placa = base.id
      return {
        ...base, width: width * vezes, height: height * vezes, ...pintar(tipo, outraCor === true ? OUTRA_COR[cor] : cor), ...doPiso,
        ...(graus === 0 ? {} : { rotation: graus }), ...(gravada === undefined ? {} : { mobiliaVersao: gravada }),
        ...(ehPlaca === true ? { luminoso: { texto: dados.nome } } : {}), ...mais,
      }
    }))
    gente.push(...genteDaPlanta({ ...planta, gente: andar.gente }, escolhas, origem, casa.regions, grid, noAndar, novoId, dados.zona))
  }
  const carimbos = planta.arvores.map(({ tipo, em, casas }): Carimbo => ({ id: novoId(), tipo, ...no(em), tamanho: casas * grid, giro: 0, ...doPiso }))
  // Na beira do mar do mapa, o mar da planta é ele: outra água por cima taparia as ondas dele.
  const aguas = planta.aguas.filter(({ tipo }) => dados.noMar !== true || tipo !== 'mar').map(({ pontos, tipo, passa, cor: propria }): Agua => ({
    id: novoId(), tipo, ...(propria === undefined ? { cor: corProntaDaAgua('turquesa'), corPronta: 'turquesa' as const } : { cor: propria }), ...(passa === true ? {} : { barra: true }), pontos: pontos.map(no), ...doPiso,
  }))
  const { stairs, plataformas, trilhos, trens } = ligacoesDaPlanta(map, planta, { piso, no, novoId, ...(dados.linhas === undefined ? {} : { linhas: dados.linhas }) })

  const de = (tipo: TipoDePecaDoLugar, lista: readonly { readonly id: string }[]): PecaDoLugar[] => lista.map(({ id }) => ({ tipo, id }))
  const [largura, altura] = ladosDoLugar(planta, entrada)
  const lugar: LugarNoMapa = {
    ...escolhas, id: dados.id, x: ox * grid, y: oy * grid, largura: largura * grid, altura: altura * grid, ...(placa === undefined ? {} : { placa }), ...doPiso, ...(dados.noMar === true ? { noMar: true as const } : {}),
    pecas: [...de('chao', floor), ...de('sala', regions), ...de('parede', walls), ...de('objeto', props), ...de('arvore', carimbos), ...de('agua', aguas), ...de('gente', gente),
      ...de('escada', stairs), ...de('plataforma', plataformas), ...de('trilho', trilhos), ...de('trem', trens)],
  }
  return {
    lugar,
    map: {
      ...map,
      width: Math.max(map.width, Math.ceil(ox + largura)),
      height: Math.max(map.height, Math.ceil(oy + altura)),
      floor: chaoComOLugar(map.floor, floor, grid, dados.chaoDeAntes),
      regions: [...map.regions, ...regions],
      walls: [...map.walls, ...walls],
      stairs: [...map.stairs, ...stairs],
      props: [...map.props, ...props],
      ...(carimbos.length === 0 ? {} : { carimbos: [...(map.carimbos ?? []), ...carimbos] }),
      ...(aguas.length === 0 ? {} : { aguas: [...(map.aguas ?? []), ...aguas] }),
      ...(gente.length === 0 ? {} : { gente: [...(map.gente ?? []), ...gente] }),
      ...(plataformas.length === 0 ? {} : { plataformas: [...(map.plataformas ?? []), ...plataformas] }),
      ...(trilhos.length === 0 ? {} : { trilhos: [...(map.trilhos ?? []), ...trilhos] }),
      ...(trens.length === 0 ? {} : { trens: [...(map.trens ?? []), ...trens] }),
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
    // Só quem passeia segue o Parque da cidade: a zona troca o que a gente faz, e a plateia pararia de assistir.
    const comum = { quantidade, fazer, ...(zona === undefined || fazer !== 'passeia' || quantos !== undefined ? {} : { zona }), ...(senta === true ? { senta: { ligado: true, chance: 90, quantos: 90, minS: 60, maxS: 240 } } : {}) }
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

/** Onde pôr: no livre mais perto de `alvo` (px de mundo), ou com o canto exatamente em `em` (em casas). `noMar` = a praia ali está na beira de um mar do mapa. */
export type OndePor = { readonly alvo: { readonly x: number; readonly y: number } } | { readonly em: Ponto; readonly noMar?: boolean }

export interface LugarPosto {
  readonly map: MapData
  readonly lugar: LugarNoMapa
  readonly avisos: readonly string[]
}

export const SEM_ESPACO = 'Não há espaço para este lugar neste mapa, e ele já está do maior tamanho.'
export const O_MAPA_CRESCEU = 'Não havia terreno livre deste tamanho, então o mapa cresceu para caber.'
export const FOI_PARA_O_LADO = 'Não cabia mais ali, e foi para o terreno livre mais perto.'
/** Quanto o meio do lugar pode andar ao refazer, em casas, sem a tela avisar. */
const ANDAR_SEM_AVISO = 2
export const O_TREM_NAO_COUBE = 'O trem do lugar ficou de fora: a linha dele já está ocupada.'

/** O que o mestre pediu e a planta não conseguiu cumprir. */
function oQueNaoCoube({ chamines }: EscolhasDoLugar, planta: PlantaDoLugar, lugar: LugarNoMapa): string[] {
  const postas = planta.objetos.filter((o) => o.tipo === 'chamineDeFabrica').length
  return [
    ...(chamines === undefined || postas >= chamines ? [] : [`Couberam ${postas} de ${chamines} chaminés.`]),
    ...(planta.trem === undefined || lugar.pecas.some((p) => p.tipo === 'trem') ? [] : [O_TREM_NAO_COUBE]),
  ]
}

/** Onde o lugar cai: no livre mais perto; sem ele, no lado novo do mapa, à direita ou embaixo. */
export function ondeCai(map: MapData, piso: number, lados: Ponto, alvo: Ponto, outrosPisos: readonly number[]): { readonly em: Ponto; readonly cresceu: boolean } | null {
  const livre = terrenoLivre(map, piso, lados, alvo, outrosPisos)
  if (livre !== null) return { em: livre, cresceu: false }
  const [w, h] = lados
  const cabem = (v: number, lado: number, mapa: number): number => Math.max(0, Math.min(Math.round(v - lado / 2), Math.ceil(mapa) - lado))
  if (map.width + w + 1 <= MAP_SIDE_MAX) return { em: [Math.ceil(map.width) + 1, cabem(alvo[1], h, map.height)], cresceu: true }
  return map.height + h + 1 <= MAP_SIDE_MAX ? { em: [cabem(alvo[0], w, map.width), Math.ceil(map.height) + 1], cresceu: true } : null
}

/** O mapa com o lugar no terreno livre mais perto de `alvo` (px de mundo), ou exatamente em `em` (casas); `null` = não cabe em mapa nenhum. */
export function comOLugar(map: MapData, piso: number, escolhas: EscolhasDoLugar, onde: OndePor, novoId: () => string, { nome, ...herdado }: Herdado = {}): LugarPosto | null {
  const planta = plantaDoLugar(escolhas)
  if (escolhas.tipo === 'praia' && 'alvo' in onde) {
    const beira = naBeiraDoMar(map, piso, escolhas.tamanho, (entrada) => ladosDoLugar(planta, entrada), [onde.alvo.x / map.grid, onde.alvo.y / map.grid], escolhas.entrada)
    if (beira !== null) return comOLugar(map, piso, { ...escolhas, entrada: beira.entrada }, { em: beira.em }, novoId, { nome, ...herdado, noMar: true })
  }
  const cai = 'em' in onde ? { em: onde.em, cresceu: false } : ondeCai(map, piso, ladosDoLugar(planta, escolhas.entrada), [onde.alvo.x / map.grid, onde.alvo.y / map.grid], (planta.andares ?? []).map((a) => piso + a.desnivel))
  if (cai === null) return null
  const feito = levantar(map, piso, escolhas, planta, cai.em, { id: novoId(), nome: nome ?? nomeDoLugar(escolhas.tipo, escolhas.semente), ...herdado, ...('em' in onde && onde.noMar === true ? { noMar: true } : {}) }, novoId)
  return { ...feito, avisos: [...(cai.cresceu ? [O_MAPA_CRESCEU] : []), ...oQueNaoCoube(escolhas, planta, feito.lugar)] }
}

/** O nome que está no letreiro agora: é ele que manda, porque o mestre também o muda na ficha do objeto. A cena pronta não tem letreiro, e guarda o dela. */
export const nomeNaPlaca = (map: MapData, lugar: LugarNoMapa): string => lugar.nome ?? map.props.find((p) => p.id === lugar.placa)?.luminoso?.texto ?? nomeDoLugar(lugar.tipo, lugar.semente)

/** O que muda jogando, sem ninguém mexer no lugar: o andar do elevador, onde o trem está e a corrida que está correndo. */
const DO_JOGO: Readonly<Partial<Record<TipoDePecaDoLugar, readonly string[]>>> = { plataforma: ['atual', 'viagem'], trem: ['pos', 'sentido', 'trilho'], objeto: ['largada'] }

/** O que se compara de uma peça: tudo o que o mestre muda nela. Fora o id e os que apontam para ele, e a porta aberta ou fechada, que muda jogando. */
function semOsIds(peca: object, tipo: TipoDePecaDoLugar): object {
  const { id: _id, sala: _sala, regionId: _daSala, door, zona, corrida, ...todos } = peca as Record<string, unknown> // as: só se leem os campos, sem saber de que tipo é a peça
  const resto = Object.fromEntries(Object.entries(todos).filter(([campo]) => DO_JOGO[tipo]?.includes(campo) !== true))
  if (Array.isArray(resto.vagoes)) resto.vagoes = resto.vagoes.map((v: unknown) => (isRecord(v) ? { ...v, id: undefined } : v))
  const sem = (ficha: unknown, campo: string): unknown => (isRecord(ficha) ? Object.fromEntries(Object.entries(ficha).filter(([qual]) => qual !== campo)) : undefined)
  // A zona é a do Parque da cidade, que muda sem ninguém mexer no lugar: só a que não caberia ali é escolha do mestre.
  const deOutroUso = tipo === 'gente' && resto.fazer !== 'passeia' ? { zona } : {}
  // Cada largada deixa pronto o sorteio da seguinte: correr não é mexer na pista.
  return { ...resto, ...deOutroUso, door: sem(door, 'open'), corrida: sem(corrida, 'semente') }
}

/** Os campos sempre na mesma ordem, porque abrir o arquivo pode trocar a deles, e os números sem a poeira da conta. */
const emOrdem = (_campo: string, valor: unknown): unknown =>
  isRecord(valor) ? Object.fromEntries(Object.entries(valor).sort(([a], [b]) => (a < b ? -1 : 1))) : typeof valor === 'number' ? Math.round(valor * 100) / 100 : valor

/** Os dois valores dizem a mesma coisa, seja qual for a ordem dos campos. */
export const mesmoValor = (a: unknown, b: unknown): boolean => JSON.stringify(a, emOrdem) === JSON.stringify(b, emOrdem)

/** As listas do mapa em que moram as peças dos lugares. */
export const listasDasPecas = (m: MapData): Readonly<Record<TipoDePecaDoLugar, readonly { readonly id: string }[]>> => ({
  chao: m.floor, sala: m.regions, parede: m.walls, objeto: m.props, arvore: m.carimbos ?? [], agua: m.aguas ?? [], gente: m.gente ?? [], escada: m.stairs, plataforma: m.plataformas ?? [], trilho: m.trilhos ?? [], trem: m.trens ?? [], risco: m.barranco?.riscos ?? [],
})

/** Acha cada peça da lista do lugar no mapa; `undefined` = ela não está mais lá. */
export function achadorDePecas(m: MapData): (peca: PecaDoLugar) => { readonly id: string } | undefined {
  const porTipo = listasDasPecas(m)
  const achadas = new Map(PECAS_DO_LUGAR.map((qual) => [qual, new Map(porTipo[qual].map((peca) => [peca.id, peca]))]))
  return ({ tipo, id }) => achadas.get(tipo)?.get(id)
}

/** O lugar levantado de novo no mesmo canto de um mapa vazio, com outras escolhas ou com as mesmas: é com ele que se compara o que está no mapa. */
export function deNovo(map: MapData, lugar: LugarNoMapa, muda: Partial<EscolhasDoLugar> = {}, zona?: string): Feito {
  let n = 0
  const limpo = createEmptyMap('lugar', '', map.width, map.height, map.grid)
  const { x, y, id, piso = 0, noMar } = lugar
  const escolhas = soAsEscolhas({ ...lugar, ...muda })
  return levantar(limpo, piso, escolhas, plantaDoLugar(escolhas), [x / map.grid, y / map.grid], { id, nome: nomeNaPlaca(map, lugar), ...(noMar === true ? { noMar } : {}), ...(zona === undefined ? {} : { zona }) }, () => `n${(n += 1)}`)
}

/** Quantas peças do lugar estão diferentes das de `igual`, campo por campo, ou saíram do mapa; `null` = não há como casar umas com as outras. */
export function mexidasEntre(map: MapData, { pecas, placa }: LugarNoMapa, igual: Feito, conta: (peca: PecaDoLugar) => boolean = () => true): number | null {
  // O trem que não coube na linha ficou de fora quando o lugar nasceu: não foi o mestre que o tirou.
  const doBotao = pecas.filter((p) => p.doMestre !== true)
  const novas = doBotao.some((p) => p.tipo === 'trem') ? igual.lugar.pecas : igual.lugar.pecas.filter((p) => p.tipo !== 'trem')
  if (novas.length !== doBotao.length || novas.some((p, i) => p.tipo !== doBotao[i].tipo)) return null
  // O letreiro de um lugar posto antes de 31/12/2026 não tem a tinta do lugar: não foi o mestre que a tirou.
  const semTinta = map.props.some((p) => p.id === placa && p.mobiliaCor === undefined)
  const leitor = (m: MapData, daPlaca: string | undefined): ((p: PecaDoLugar, levada?: PecaDoLugar['levada']) => string) => {
    const achar = achadorDePecas(m)
    return (p, levada) => {
      const achada = achar(p)
      const peca = achada === undefined ? undefined : ondeSeguiu(p.tipo, achada, levada, m.grid)
      return peca === undefined ? '' : JSON.stringify(semOsIds(semTinta && p.id === daPlaca ? { ...peca, mobiliaCor: undefined } : peca, p.tipo), emOrdem)
    }
  }
  const [daqui, deLa] = [leitor(map, placa), leitor(igual.map, igual.lugar.placa)]
  return doBotao.filter((p, i) => p.semLugar !== true && conta(p) && daqui(p) !== deLa(novas[i], p.levada)).length + (doBotao.length === pecas.length ? 0 : pecas.filter((p) => p.doMestre === true && conta(p) && daqui(p) !== '').length)
}

/** O que o mestre prendeu ao lugar e se perde quando ele muda assim. Sem `muda`, ele sai inteiro. */
function presosQueSePerdem(map: MapData, lugar: LugarNoMapa, muda: Partial<EscolhasDoLugar> | undefined): number {
  const todos = quantosPresos(map, lugar, false)
  // A planta nova só é feita para quem tem algo preso.
  return todos === 0 || muda === undefined || !mesmasSalas(lugar, deNovo(map, lugar, muda).lugar) ? todos : quantosPresos(map, lugar, true)
}

/**
 * Quantas coisas o mestre perde se este lugar mudar assim: as peças que ele mudou ou apagou, e o que ele prendeu a elas (`presos.ts`). Sem `muda`, o lugar
 * sai inteiro. `soGente` = só as áreas de gente do lugar. `null` = a planta de hoje é outra, e não dá para contar.
 */
export function pecasMexidas(map: MapData, lugar: LugarNoMapa, soGente = false, muda?: Partial<EscolhasDoLugar>): number | null {
  const igual = deNovo(map, lugar)
  if (igual.lugar.largura !== lugar.largura || igual.lugar.altura !== lugar.altura) return null
  const mexidas = mexidasEntre(map, lugar, igual, (p) => !soGente || p.tipo === 'gente')
  return mexidas === null || soGente ? mexidas : mexidas + presosQueSePerdem(map, lugar, muda)
}

/** O mestre mexeu no que o lugar pôs, ou prendeu algo a ele? */
export const foiMexido = (map: MapData, lugar: LugarNoMapa): boolean => pecasMexidas(map, lugar) !== 0

/** O mestre mexeu nele ou lhe deu outro nome: trocar este lugar por outro apagaria o que ele fez. */
export const temAMaoDoMestre = (map: MapData, lugar: LugarNoMapa): boolean => foiMexido(map, lugar) || nomeNaPlaca(map, lugar) !== nomeDoLugar(lugar.tipo, lugar.semente)

/** O meio do lugar está dentro da caixa da cena, no andar dela? */
const nelaAinda = (cena: LugarNoMapa, { x, y, largura, altura, piso = 0 }: LugarNoMapa): boolean => {
  const [meioX, meioY] = [x + largura / 2, y + altura / 2]
  return (cena.piso ?? 0) === piso && meioX >= cena.x && meioY >= cena.y && meioX <= cena.x + cena.largura && meioY <= cena.y + cena.altura
}

/** O lugar que nasceu numa cena pronta e foi levado para fora dela não é mais dela: tirar ou refazer a cena não o leva. */
export function soltoDaCena(lista: readonly LugarNoMapa[], lugar: LugarNoMapa): LugarNoMapa[] {
  return lista.map((cena) => {
    if (cena.dentro?.includes(lugar.id) !== true || nelaAinda(cena, lugar)) return cena
    const { dentro, ...resto } = cena
    const ficam = dentro.filter((id) => id !== lugar.id)
    return ficam.length === 0 ? resto : { ...resto, dentro: ficam }
  })
}

/** O lugar de novo no mesmo terreno, com outras escolhas; o que não cabe mais ali procura o livre mais perto. `comAsSalas` = quem casa as Salas novas com as de antes. */
export function refeito(map: MapData, id: string, muda: Partial<EscolhasDoLugar>, novoId: () => string, zona?: string, comAsSalas = comAsSalasDeAntes): LugarPosto | null {
  const vez = (map.lugares ?? []).findIndex((l) => l.id === id)
  const antes = map.lugares?.[vez]
  if (antes === undefined) return null
  const escolhas = soAsEscolhas({ ...antes, ...muda })
  const nome = nomeNaPlaca(map, antes)
  const linhas = antes.pecas.filter((p) => p.tipo === 'trilho').map((p) => p.id)
  const dados: Herdado = { id, chaoDeAntes: map.floor, ...(nome === nomeDoLugar(antes.tipo, antes.semente) ? {} : { nome }), ...(zona === undefined ? {} : { zona }), ...(linhas.length === 0 ? {} : { linhas }) }
  const [largura, altura] = ladosDoLugar(plantaDoLugar(escolhas), escolhas.entrada).map((lado) => lado * map.grid)
  // A praia que está na beira do mar só fica no mesmo terreno do mesmo jeito: menor ou virada, a faixa dela sairia da água.
  const naBeira = antes.noMar === true && escolhas.tipo === antes.tipo
  const noMesmo = largura <= antes.largura && altura <= antes.altura && (antes.noMar !== true || (naBeira && escolhas.tamanho === antes.tamanho && escolhas.entrada === antes.entrada))
  const [meioX, meioY] = [antes.x + antes.largura / 2, antes.y + antes.altura / 2]
  // Cabendo no terreno que já é dele, fica ali, ainda que o mestre tenha posto algo por cima; o quarteirão aberto continua dele.
  const posto = noMesmo
    ? comOLugar(semOsLugares(map, [antes]), antes.piso ?? 0, escolhas, { em: [Math.round((meioX - largura / 2) / map.grid), Math.round((meioY - altura / 2) / map.grid)] }, novoId, { ...dados, ...(naBeira ? { noMar: true } : {}) })
    : comOLugar(tirados(map, [antes]), antes.piso ?? 0, escolhas, { alvo: { x: meioX, y: meioY } }, novoId, dados)
  if (posto === null) return null
  const novo: LugarNoMapa = { ...posto.lugar, ...(antes.daCidade === true ? { daCidade: true } : {}), ...(noMesmo && antes.abriu !== undefined ? { abriu: antes.abriu } : {}) }
  // As Salas da mesma planta guardam o número delas, e com ele o gatilho, o perigo e a gente que o mestre pôs ali.
  const feito = comAsSalas(map, { ...posto.map, lugares: [novo] }, [[antes, novo]])
  const lugar = feito.lugares?.[0] ?? novo
  const andou = Math.hypot(lugar.x + lugar.largura / 2 - meioX, lugar.y + lugar.altura / 2 - meioY) > ANDAR_SEM_AVISO * map.grid
  const outros = soltoDaCena((posto.map.lugares ?? []).filter((l) => l.id !== id), lugar)
  return {
    lugar,
    map: { ...feito, lugares: [...outros.slice(0, vez), lugar, ...outros.slice(vez)] },
    avisos: [...(andou && !posto.avisos.includes(O_MAPA_CRESCEU) ? [FOI_PARA_O_LADO] : []), ...posto.avisos],
  }
}
