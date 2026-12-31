/** LEVANTAR A BASE: a planta, em casas, vira as peças de sempre do mapa: chão, sala com telhado, parede, porta, objeto, água, altura, árvore e gente. Puro. */
import { corProntaDaAgua } from '../../lib/agua/dados'
import { buildRegionFromPoints, buildRoomEdgeWalls, buildWallFromDraft } from '../../lib/drawingFactory'
import { addDoorOnWall, createEmptyMap, setRoomRoofStyle } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { normalizarImagemDaPintura } from '../../lib/mobilia/pintura'
import { aceitaPintura, camposDaPintura, pinturaEmVigor } from '../../lib/mobilia/pinturaDoObjeto'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { comPeriodoFixo } from '../../lib/periodo'
import { buildStairFromDraft } from '../../lib/stairs'
import type { ModeloDoTeto } from '../../lib/telhado/paletas'
import type { Agua, Carimbo, FloorPiece, FloorShape, MapData, MaterialDaParede, Prop, Region, Stair, TipoMobilia, Wall } from '../../types/map'
import type { BaseNoMapa, EntradaDaBase, EscolhasDaBase, PecaDaBase, TipoDePecaDaBase } from '../../types/mapa/marinha'
import type { AreaDeGente } from '../../types/mapa/vida'
import { canhaoPadraoDaPeca } from '../canhao'
import { distanciaAoTrecho, type Ponto } from '../cidade/contas'
import { comAsMuralhasNoLugar } from '../muralha/seguir'
import { manchaDasCasas } from '../populacao/rua/mancha'
import { porMontanha } from '../relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../relevo/noMapa'
import { USOS_DO_COMODO, type UsoDoComodo } from './comodos'
import { CORES_DA_FAIXA } from './escolhas'
import { marcaDaBase } from './marca'
import type { ObjetoDaBase, PlantaDaBase, PredioNaPlanta } from './obra'

/** O muro fino barra quem anda e deixa ver por cima. */
const MURO = { material: 'pedra-branca-com-faixa', espessura: 0.9 } as const // as const: id fixo
const PAREDE_DO_PREDIO = { material: 'concreto', espessura: 0.3 } as const // as const: id fixo
const PAREDE_DA_TORRE = { material: 'pedra-de-fortaleza', espessura: 0.6 } as const // as const: id fixo
const PAREDE_DA_CASA = { material: 'taipa', espessura: 0.28 } as const // as const: id fixo
/** O terraço da torre tem ameia em vez de parede: é por ela que se vê e se atira. */
const PARAPEITO_DO_TERRACO = { material: 'pedra-com-ameias-brancas', espessura: 0.7 } as const // as const: id fixo
const PAREDE_DE_GALA = { material: 'azul-marinho-com-rodape', espessura: 0.36 } as const // as const: id fixo
const PAREDE_DE_CHAPA = { material: 'casco-rebitado', espessura: 0.36 } as const // as const: id fixo
/** Os prédios que se reconhecem pela parede; os outros são de concreto. */
const PAREDE_DE_CADA: Readonly<Partial<Record<PredioNaPlanta['tipo'], { readonly material: MaterialDaParede; readonly espessura: number }>>> = {
  torre: PAREDE_DA_TORRE, casa: PAREDE_DA_CASA, comando: PAREDE_DE_GALA, almirante: PAREDE_DE_GALA, hangar: PAREDE_DE_CHAPA, oficina: PAREDE_DE_CHAPA,
}
const DIVISORIA = 0.2
/** O que tem letreiro nunca fica de cabeça para baixo; o mastro e o farol não giram. */
const COM_LETREIRO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['porticoDeEntrada'])
const DE_FRENTE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['mastroComBandeiraDaMarinha', 'antenaMastro', 'torreDeHastes', 'mastroDeSinais', 'torreFarol', 'circuloDePouso', 'boiaDeSinal'])
/** As peças que mostram o emblema, com a versão sem ele. A gasta já o perdeu. */
const SEM_EMBLEMA: Readonly<Partial<Record<TipoMobilia, string>>> = { circuloDePouso: 'lisa', torreFarol: 'lisa', bandeiraComprida: 'lisa', tapeteComBarra: 'liso' }
/** A cor do telhado escolhida vale para o que tem telhado de telha, pedra e chapa; a palha da vila fica como é. */
const TETO_PINTADO: ReadonlySet<ModeloDoTeto> = new Set<ModeloDoTeto>(['telhas', 'ardosia', 'metal', 'tabuinhas'])
const TETOS_DA_VILA: readonly ModeloDoTeto[] = ['telhas', 'palha', 'tabuinhas', 'telhas', 'madeira']
/** A praia rasa em volta da terra, para o lado da água. */
const RASO_EM_VOLTA = 2.6

export const girarPonto = ({ largura, altura }: Pick<PlantaDaBase, 'largura' | 'altura'>, entrada: EntradaDaBase, [x, y]: Ponto): Ponto => (entrada === 1 ? [altura - y, x] : entrada === 2 ? [largura - x, altura - y] : entrada === 3 ? [y, largura - x] : [x, y])
export const ladosVirados = ({ largura, altura }: Pick<PlantaDaBase, 'largura' | 'altura'>, entrada: EntradaDaBase): Ponto => (entrada % 2 === 0 ? [largura, altura] : [altura, largura])

/** O mar em volta: até a borda do mapa vazio, ou só um anel torto quando o mapa já tem coisa do mestre. `null` = terra firme. */
export type MarDaBase = 'ateABorda' | 'anel' | null

interface Pedido {
  readonly piso: number
  readonly escolhas: EscolhasDaBase
  readonly planta: PlantaDaBase
  readonly origem: Ponto
  readonly mar: MarDaBase
  readonly dados: { readonly id: string; readonly nome: string }
}

export function levantarABase(map: MapData, { piso, escolhas, planta, origem: [ox, oy], mar, dados }: Pedido, novoId: () => string): { readonly map: MapData; readonly base: BaseNoMapa } {
  const { grid } = map
  const { entrada, faixa, telhado, emblema, imagem, canhoesDeQuem } = escolhas
  const no = (p: Ponto): { x: number; y: number } => {
    const [x, y] = girarPonto(planta, entrada, p)
    return { x: Math.round((ox + x) * grid * 100) / 100, y: Math.round((oy + y) * grid * 100) / 100 }
  }
  const doAndar = (andar = 0): { readonly piso?: number } => (piso + andar === 0 ? {} : { piso: piso + andar })
  const forma = (f: FloorShape): FloorShape => {
    if (f.kind === 'ellipse') return { ...f, cx: no([f.cx, f.cy]).x, cy: no([f.cx, f.cy]).y, rx: (entrada % 2 === 0 ? f.rx : f.ry) * grid, ry: (entrada % 2 === 0 ? f.ry : f.rx) * grid }
    if (f.kind === 'corridor') return { ...f, points: f.points.map((p) => ({ ...no([p.x, p.y]), width: p.width * grid })) }
    return f.kind === 'poly' ? { ...f, points: f.points.map((p) => no([p.x, p.y])) } : f
  }
  const chao = (shape: FloorShape, material: string, borda: number, andar?: number): FloorPiece => ({ id: novoId(), op: 'add', modifiers: {}, shape, material, ...(borda > 0 ? { borda } : {}), ...doAndar(andar) })
  const quatro = ({ de: [x0, y0], ate: [x1, y1] }: { readonly de: Ponto; readonly ate: Ponto }): { x: number; y: number }[] => {
    const cantos = ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as const).map(no) // as const: quatro pontos
    // Sempre a partir do canto de cima e da esquerda: a sala virada fica igual a uma desenhada à mão.
    const primeiro = cantos.reduce((m, p, i) => (p.x + p.y < cantos[m].x + cantos[m].y ? i : m), 0)
    return cantos.map((_, i) => cantos[(primeiro + i) % 4])
  }

  // As salas, as paredes e as portas nascem num mapa à parte: a porta parte a parede em três com a regra de sempre.
  let casa: MapData = createEmptyMap('base', '', 1, 1, grid)
  const salas: Region[] = []
  const pisosDosPredios: FloorPiece[] = []
  let casasDaVila = 0
  const levantarPredio = (p: PredioNaPlanta): void => {
    const cantos = quatro(p)
    const andar = doAndar(p.andar)
    const semTeto = p.semTeto === true
    const daCasa = p.tipo === 'casa'
    const modelo = daCasa ? TETOS_DA_VILA[(casasDaVila + escolhas.semente) % TETOS_DA_VILA.length] : p.teto
    if (daCasa) casasDaVila += 1
    const parede = p.tipo === 'torre' && semTeto ? PARAPEITO_DO_TERRACO : (PAREDE_DE_CADA[p.tipo] ?? PAREDE_DO_PREDIO)
    const sala: Region = { ...buildRegionFromPoints(novoId(), cantos), room: { shape: 'rect', name: p.nome, roof: !semTeto, nameHiddenFromPlayers: true }, ...andar }
    const deFora = buildRoomEdgeWalls(sala.id, cantos, cantos.map(novoId)).map((w): Wall => ({ ...w, material: parede.material, thickness: parede.espessura * grid, ...andar, ...(p.tipo === 'torre' && semTeto ? { blocksLight: false } : {}) }))
    const deDentro = p.divisorias.map(([a, b]): Wall => ({ ...buildWallFromDraft(novoId(), no(a), no(b)), material: parede.material, thickness: DIVISORIA * grid, ...andar }))
    let mapa: MapData = { ...createEmptyMap('predio', '', 1, 1, grid), regions: [sala], walls: [...deFora, ...deDentro] }
    if (!semTeto) mapa = setRoomRoofStyle(mapa, sala.id, { modelo, ...(TETO_PINTADO.has(modelo) && !daCasa ? { cor: telhado } : {}) })
    for (const porta of p.portas) {
      const em = no(porta.em)
      const vao = porta.vao * grid
      const perto = mapa.walls.filter((w) => w.door === null && Math.hypot(w.x2 - w.x1, w.y2 - w.y1) >= vao * 0.95)
        .reduce<{ readonly id: string; readonly d: number } | null>((m, w) => {
          const d = distanciaAoTrecho(em.x, em.y, w.x1, w.y1, w.x2, w.y2)
          return m === null || d < m.d ? { id: w.id, d } : m
        }, null)
      if (perto !== null) mapa = addDoorOnWall(mapa, perto.id, em, vao, porta.tipo)
    }
    const uma = p.comodos.length === 1
    const comodos = uma ? [] : p.comodos.map((c): Region => ({ ...buildRegionFromPoints(novoId(), quatro(c)), parentId: sala.id, room: { shape: 'rect', name: c.nome, nameHiddenFromPlayers: true }, ...andar }))
    const chaoDe = (uso: string): string => USOS_DO_COMODO[uso as UsoDoComodo].chao // as: quem escreve o uso é a tabela dos prédios
    pisosDosPredios.push(chao({ kind: 'poly', points: cantos }, p.tipo === 'torre' ? 'laje-de-base' : chaoDe(p.comodos[0].uso), 0, p.andar))
    for (const c of p.comodos.slice(1)) pisosDosPredios.push(chao({ kind: 'poly', points: quatro(c) }, chaoDe(c.uso), 0, p.andar))
    if (p.tipo === 'torre') pisosDosPredios.push(...p.comodos.slice(0, 1).map((c) => chao({ kind: 'poly', points: quatro(c) }, chaoDe(c.uso), 0, p.andar)))
    salas.push(mapa.regions[0])
    casa = { ...casa, regions: [...casa.regions, ...mapa.regions, ...comodos], walls: [...casa.walls, ...mapa.walls] }
  }
  planta.predios.forEach(levantarPredio)
  const deFabrica = faixa.toLowerCase() === CORES_DA_FAIXA[0].cor
  const muros = planta.muros.map((m): Wall => ({ ...buildWallFromDraft(novoId(), no(m.de), no(m.ate)), material: MURO.material, ...(deFabrica ? {} : { color: faixa }), thickness: MURO.espessura * grid, blocksLight: false, blocksMove: true, ...doAndar() }))
  const walls = [...casa.walls, ...muros]

  let placa: string | undefined
  const objeto = (o: ObjetoDaBase): Prop => {
    const base = criarMovel(o.tipo, no(o.em), grid, novoId())
    const virado = DE_FRENTE.has(o.tipo) ? 0 : (o.giro + entrada * 90) % 360
    const graus = COM_LETREIRO.has(o.tipo) && virado > 90 && virado < 270 ? (virado + 180) % 360 : virado
    const semEmblema = SEM_EMBLEMA[o.tipo]
    const daImagem = semEmblema === undefined || o.versao !== undefined || emblema !== 'imagem' ? undefined : normalizarImagemDaPintura(o.tipo, imagem)
    const versao = semEmblema === undefined || o.versao !== undefined ? o.versao : emblema === 'nenhum' ? semEmblema : daImagem === undefined ? 'comEmblema' : 'imagemSua'
    // A 1ª versão não vai ao arquivo: gravada aqui, a base aberta do disco pareceria mexida.
    const gravada = normalizarVersaoDoMovel(o.tipo, versao)
    const antes = pinturaEmVigor({ mobilia: o.tipo, ...(gravada === undefined ? {} : { mobiliaVersao: gravada }) })
    const campos = antes === null || deFabrica || !aceitaPintura(o.tipo, gravada) ? { cor: null, corDaLinha: null } : camposDaPintura({ corpo: antes.corpo, faixa }, o.tipo)
    if (o.placa === true) placa = base.id
    return {
      ...base, width: Math.round(o.lados[0] * grid * 100) / 100, height: Math.round(o.lados[1] * grid * 100) / 100, ...doAndar(o.andar), ...(graus === 0 ? {} : { rotation: graus }), ...(gravada === undefined ? {} : { mobiliaVersao: gravada }),
      ...(campos.cor === null ? {} : { mobiliaCor: campos.cor }), ...(campos.corDaLinha === null ? {} : { mobiliaCorDaLinha: campos.corDaLinha }),
      ...(daImagem === undefined ? {} : { mobiliaImagem: daImagem }), ...(o.placa === true ? { luminoso: { texto: dados.nome } } : {}),
      ...(o.canhao !== true || canhoesDeQuem === 'enfeite' || QUEBRADOS.has(versao ?? '') ? {} : { canhao: { ...canhaoPadraoDaPeca(o.tipo), ...(canhoesDeQuem === 'inimigo' ? { lado: 'inimigo', quem: 'mestre' } as const : {}) } }), // as const: dois valores da lista
    }
  }
  const props = planta.objetos.map(objeto)
  const carimbos = planta.carimbos.map(({ tipo, em, casas, giro }): Carimbo => ({ id: novoId(), tipo, ...no(em), tamanho: Math.round(casas * grid), giro, ...doAndar() }))
  const stairs = planta.escadas.map(({ de, ate, andar }): Stair => {
    const [a, b] = [no(de), no(ate)]
    return { ...buildStairFromDraft(novoId(), { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) }, { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) }, grid, 'up', 'spiral'), ...doAndar(andar), levaAoPiso: piso + andar + 1 }
  })

  const [largura, altura] = ladosVirados(planta, entrada)
  const lados: Ponto = [Math.max(map.width, Math.ceil(ox + largura)), Math.max(map.height, Math.ceil(oy + altura))]
  const aguas = mar === null || planta.terra === null ? [] : [marDaBase(planta.terra.map((t) => t.map(no)), mar, lados, { grid, id: novoId(), doPiso: doAndar(), caixa: [ox, oy, ox + largura, oy + altura] })]
  const floor = [...planta.chaos.map((c) => chao(forma(c.forma), c.material, c.borda)), ...pisosDosPredios]
  const gente = genteDaBase(planta, escolhas, (p) => {
    const [x, y] = girarPonto(planta, entrada, p)
    return [Math.floor(ox + x), Math.floor(oy + y)]
  }, salas, grid, piso, novoId)

  let feito: MapData = {
    ...map, width: lados[0], height: lados[1], floor: [...map.floor, ...floor], regions: [...map.regions, ...casa.regions], walls: [...map.walls, ...walls], props: [...map.props, ...props], stairs: [...map.stairs, ...stairs],
    ...(carimbos.length === 0 ? {} : { carimbos: [...(map.carimbos ?? []), ...carimbos] }),
    ...(aguas.length === 0 ? {} : { aguas: [...(map.aguas ?? []), ...aguas] }),
    ...(gente.length === 0 ? {} : { gente: [...(map.gente ?? []), ...gente] }),
  }
  const morros: string[] = []
  for (const m of planta.morros) {
    const cena = cenaDoRelevo(feito, piso)
    // O relevo se mede em quadrados do mapa em que ele nasceu, e não em px.
    const { grade } = cena.piso
    const { x, y } = no(m.em)
    const { map: comMorro, id } = comOGestoNoRelevo(feito, piso, porMontanha(cena, { x: x / grade, y: y / grade, raio: (m.raio * grid) / grade, semente: escolhas.semente, altura: m.altura, andares: m.andares, escadas: true }))
    feito = comMorro
    if (id !== null) morros.push(id)
  }
  feito = comAsMuralhasNoLugar(feito)
  if (escolhas.hora !== 'comoEsta') feito = comPeriodoFixo(feito, escolhas.hora)

  const de = (tipo: TipoDePecaDaBase, lista: readonly { readonly id: string; readonly piso?: number }[]): PecaDaBase[] => lista.map(({ id, piso: p }) => ({ tipo, id, ...((p ?? 0) === piso ? {} : { piso: p ?? 0 }) }))
  const pecas = [
    ...de('chao', floor), ...de('sala', casa.regions), ...de('parede', walls), ...de('objeto', props), ...de('arvore', carimbos), ...de('agua', aguas), ...de('gente', gente.map(({ id }) => ({ id, piso }))), ...de('escada', stairs),
    ...de('relevo', morros.map((id) => ({ id, piso }))),
  ]
  const base: BaseNoMapa = {
    ...escolhas, id: dados.id, nome: dados.nome, x: ox * grid, y: oy * grid, largura: largura * grid, altura: altura * grid, ...(placa === undefined ? {} : { placa }), marca: marcaDaBase(feito, pecas, piso), pecas, ...doAndar(),
  }
  return { map: { ...feito, basesDaMarinha: [...(feito.basesDaMarinha ?? []).filter((b) => b.id !== base.id), base] }, base }
}
const QUEBRADOS: ReadonlySet<string> = new Set(['quebrado'])

type Px = { readonly x: number; readonly y: number }
const plano = (pontos: readonly Px[]): number[] => pontos.flatMap(({ x, y }) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10])
/** O contorno crescido em volta do meio dele, em px. */
function crescido(pontos: readonly Px[], d: number): Px[] {
  const [cx, cy] = [pontos.reduce((s, p) => s + p.x, 0) / pontos.length, pontos.reduce((s, p) => s + p.y, 0) / pontos.length]
  return pontos.map(({ x, y }) => {
    const l = Math.hypot(x - cx, y - cy) || 1
    return { x: x + ((x - cx) / l) * d, y: y + ((y - cy) / l) * d }
  })
}

function marDaBase(terras: readonly (readonly Px[])[], mar: 'ateABorda' | 'anel', [W, H]: Ponto, { grid, id, doPiso, caixa: [x0, y0, x1, y1] }: { readonly grid: number; readonly id: string; readonly doPiso: { readonly piso?: number }; readonly caixa: readonly [number, number, number, number] }): Agua {
  const [largura, altura] = [W * grid, H * grid]
  const prender = ({ x, y }: Px): Px => ({ x: Math.min(x1 * grid, Math.max(x0 * grid, x)), y: Math.min(y1 * grid, Math.max(y0 * grid, y)) })
  const maior = terras.reduce((m, t) => (t.length > m.length ? t : m), terras[0])
  const pontos = mar === 'ateABorda' ? [{ x: 0, y: 0 }, { x: largura, y: 0 }, { x: largura, y: altura }, { x: 0, y: altura }] : crescido(maior, 7 * grid).map(prender)
  return {
    id, tipo: 'mar', cor: corProntaDaAgua('mar'), corPronta: 'mar', ...(mar === 'ateABorda' ? { reto: true } : {}), barra: true, pontos,
    ilhas: terras.map(plano), 
    // A areia do mar pinta por cima do chão: o buraco do tamanho da terra deixa à vista o pátio, as ruas e a mata.
    bancos: terras.flatMap((t) => [plano(crescido(t, RASO_EM_VOLTA * grid)), plano([...t].reverse())]), ...doPiso,
  }
}

/** A guarnição: áreas de gente de fundo comuns, que o mestre muda ou apaga como as dele. O peso de cada lugar reparte o total. */
function genteDaBase({ gente }: PlantaDaBase, { guarnicao }: EscolhasDaBase, casa: (p: Ponto) => Ponto, salas: readonly Region[], grid: number, piso: number, novoId: () => string): AreaDeGente[] {
  const total = gente.reduce((s, g) => s + g.peso, 0)
  let restam = guarnicao
  return gente.flatMap(({ onde, peso, fazer, nome }): AreaDeGente[] => {
    const quantidade = Math.min(restam, Math.ceil((guarnicao * peso) / total))
    if (quantidade <= 0) return []
    if ('predio' in onde) {
      restam -= quantidade
      return [{ id: novoId(), sala: salas[onde.predio].id, quantidade, fazer }]
    }
    const mancha = manchaDasCasas(onde.casas.map(([c, l]) => casa([c + 0.5, l + 0.5])), { casa: grid, ...(piso === 0 ? {} : { piso }) })
    if (mancha === null) return []
    restam -= quantidade
    const id = novoId()
    return [{ id, sala: id, quantidade, fazer, mancha, nome }]
  })
}
