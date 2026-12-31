/**
 * LEVANTAR A MEGAESTRUTURA: a planta, em casas, vira as peças de sempre do mapa: chão, sala com telhado, parede, porta, objeto, água, abismo,
 * elevador, escada, árvore e gente. Cada andar tem as dele. Puro.
 */
import { corProntaDaAgua } from '../../lib/agua/dados'
import { CORTE_PADRAO } from '../../lib/agua/comporta'
import { ehMovelQueAcende } from '../../lib/mobilia/fogoDeCasa'
import { pegadaDeFabrica } from '../../lib/doMobilia/tamanhoDaVersao'
import { buildRegionFromPoints, buildRoomEdgeWalls, buildWallFromDraft } from '../../lib/drawingFactory'
import { buildFormaLivre } from '../../lib/floorTool'
import { addDoorOnWall, createEmptyMap, setRoomRoofStyle } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { aceitaPintura, camposDaPintura, pinturaEmVigor } from '../../lib/mobilia/pinturaDoObjeto'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { comPeriodoFixo } from '../../lib/periodo'
import { vestirTelhado } from '../../lib/telhado/telhadoDaSala'
import type { Abismo, Agua, Carimbo, FloorPiece, FloorShape, MapData, Plataforma, Prop, Region, TipoMobilia, Wall } from '../../types/map'
import type { AutomacaoDoAcionavel } from '../../types/mapa/automacao'
import type { EntradaDaMega, EscolhasDaMega, MegaNoMapa, PecaDaMega, TipoDePecaDaMega } from '../../types/mapa/megaestruturas'
import type { AreaDeGente } from '../../types/mapa/vida'
import { canhaoPadraoDaPeca } from '../canhao'
import { distanciaAoTrecho, type Ponto } from '../cidade/contas'
import { ligacoesDaPlanta } from '../dieselpunk/extras'
import { chaoComOLugar } from '../lugares/ordemDoChao'
import type { AndarDaPlanta, ObjetoDaPlanta } from '../lugares/planta'
import { comAsMuralhasNoLugar } from '../muralha/seguir'
import { manchaDasCasas } from '../populacao/rua/mancha'
import { comOQueSeMexe } from './estado'
import { marcaDaMega } from './marca'
import type { PecaDaPlanta, PlantaDaMega } from './obra'

/** O que é desenhado de frente não vira com a planta; o que tem letreiro nunca fica de cabeça para baixo. */
const DE_FRENTE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['circuloDePouso', 'antenaMastro', 'torreDeHastes', 'mastroDeSinais', 'sombraDeColosso'])
const COM_LETREIRO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['portalDoPasseio', 'letreiroDeco'])
const QUEBRADOS: ReadonlySet<string> = new Set(['quebrado', 'coberto'])

export const girarPonto = ({ largura, altura }: Pick<PlantaDaMega, 'largura' | 'altura'>, entrada: EntradaDaMega, [x, y]: Ponto): Ponto => (entrada === 1 ? [altura - y, x] : entrada === 2 ? [largura - x, altura - y] : entrada === 3 ? [y, largura - x] : [x, y])
export const ladosVirados = ({ largura, altura }: Pick<PlantaDaMega, 'largura' | 'altura'>, entrada: EntradaDaMega): Ponto => (entrada % 2 === 0 ? [largura, altura] : [altura, largura])

/** A sombra da parede conforme o lado para onde ela foi virada. A casa encostada nela só está na sombra quando a face dá para baixo ou para a direita. */
function aoPeDaParede(p: PecaDaPlanta, entrada: EntradaDaMega): PecaDaPlanta {
  const casa = entrada === 0 || entrada === 3 ? 'ComCasa' : ''
  if (entrada % 2 === 0 || p.sombra === undefined) return { ...p, versao: `muralha${casa}` }
  const { longe: [aoLongo, paraFora] } = p.sombra
  return { ...p, versao: `muralhaEmPe${casa}`, lados: [p.lados[1], p.lados[0]], sombra: { longe: [paraFora, aoLongo] } }
}

/** A alavanca abre e fecha a comporta, e puxar de novo desfaz. Qualquer um que chegue perto puxa. */
const alavanca = (alvos: readonly string[], valor: 'abrir' | 'fechar'): AutomacaoDoAcionavel => ({ quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: alvos.map((alvo) => ({ ligado: true, alvo, tipo: 'comporta', valor })) })

const dentroDe = (pontos: readonly { readonly x: number; readonly y: number }[], x: number, y: number): boolean => {
  let d = false
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i, i += 1) if (pontos[i].y > y !== pontos[j].y > y && x < pontos[j].x + ((y - pontos[j].y) * (pontos[i].x - pontos[j].x)) / (pontos[i].y - pontos[j].y)) d = !d
  return d
}

interface Pedido {
  readonly piso: number
  readonly escolhas: EscolhasDaMega
  readonly planta: PlantaDaMega
  readonly origem: Ponto
  readonly dados: { readonly id: string; readonly nome: string }
  /** O chão do mapa com a megaestrutura que esta refaz: o que passava por cima dela continua por cima. */
  readonly chaoDeAntes?: readonly FloorPiece[]
}

export function levantarAMega(map: MapData, { piso, escolhas, planta, origem: [ox, oy], dados, chaoDeAntes }: Pedido, novoId: () => string): { readonly map: MapData; readonly mega: MegaNoMapa } {
  const { grid } = map
  const { entrada, cor, canhoesDeQuem } = escolhas
  const quartos = entrada * 90
  const no = (p: Ponto): { x: number; y: number } => {
    const [x, y] = girarPonto(planta, entrada, p)
    return { x: Math.round((ox + x) * grid * 100) / 100, y: Math.round((oy + y) * grid * 100) / 100 }
  }
  const forma = (f: FloorShape): FloorShape => {
    if (f.kind === 'ellipse') return { ...f, cx: no([f.cx, f.cy]).x, cy: no([f.cx, f.cy]).y, rx: (entrada % 2 === 0 ? f.rx : f.ry) * grid, ry: (entrada % 2 === 0 ? f.ry : f.rx) * grid }
    if (f.kind === 'corridor') return { ...f, points: f.points.map((p) => ({ ...no([p.x, p.y]), width: p.width * grid })) }
    return f.kind === 'poly' ? { ...f, points: f.points.map((p) => no([p.x, p.y])) } : f
  }
  const doAndar = (andar = 0): { readonly piso?: number } => (piso + andar === 0 ? {} : { piso: piso + andar })

  let placa: string | undefined
  /** A peça pintada com a cor do mestre, na versão dela e virada com a planta. */
  const vestida = (tipo: TipoMobilia, em: Ponto, giro: number, versao: string | undefined, andar: number, corpo?: string): Prop => {
    const { mobiliaVersao: deNascenca, ...base } = criarMovel(tipo, no(em), grid, novoId())
    const virado = (((DE_FRENTE.has(tipo) ? 0 : giro + quartos) % 360) + 360) % 360
    const graus = COM_LETREIRO.has(tipo) && virado > 90 && virado < 270 ? (virado + 180) % 360 : virado
    // A 1ª versão não vai ao arquivo: gravada aqui, a megaestrutura aberta do disco pareceria mexida.
    // A comporta avulsa nasce aberta: a versão pedida vale mais que a de nascença, também quando é a 1ª.
    const gravada = versao === undefined ? deNascenca : normalizarVersaoDoMovel(tipo, versao)
    const antes = pinturaEmVigor({ mobilia: tipo, ...(gravada === undefined ? {} : { mobiliaVersao: gravada }) })
    const campos = antes === null || !aceitaPintura(tipo, gravada) ? { cor: null, corDaLinha: null } : camposDaPintura({ corpo: corpo ?? antes.corpo, faixa: cor }, tipo)
    return {
      ...base, ...doAndar(andar), ...(graus === 0 ? {} : { rotation: graus }), ...(gravada === undefined ? {} : { mobiliaVersao: gravada }),
      ...(campos.cor === null ? {} : { mobiliaCor: campos.cor }), ...(campos.corDaLinha === null ? {} : { mobiliaCorDaLinha: campos.corDaLinha }),
    }
  }
  const doCatalogo = ({ tipo, em, giro, versao, vezes, placa: ehPlaca, mais }: ObjetoDaPlanta, andar: number): Prop => {
    const { width, height } = pegadaDeFabrica(tipo, versao, grid, 'frente', 'retangular')
    const prop = vestida(tipo, em, giro, versao, andar)
    if (ehPlaca === true) placa = prop.id
    return { ...prop, width: Math.round(width * vezes * 100) / 100, height: Math.round(height * vezes * 100) / 100, ...(ehPlaca === true ? { luminoso: { texto: dados.nome } } : {}), ...mais }
  }

  // As salas, as paredes e as portas de cada andar nascem num mapa à parte: a porta parte a parede em três com a regra de sempre.
  const floor: FloorPiece[] = []
  const regions: Region[] = []
  const walls: Wall[] = []
  const props: Prop[] = []
  const gente: AreaDeGente[] = []
  const todaAGente = [planta.gente, ...(planta.andares ?? []).map((a) => a.gente)].flat().reduce((s, g) => s + (g.parte ?? 0), 0)
  let restam = escolhas.gente
  const levantarAndar = (andar: AndarDaPlanta): void => {
    const doPiso = doAndar(andar.desnivel)
    const chao = (shape: FloorShape, material: string, borda: number): FloorPiece => ({ id: novoId(), op: 'add', modifiers: {}, shape: forma(shape), material, ...(borda > 0 ? { borda } : {}), ...doPiso })
    let casa: MapData = createEmptyMap('mega', '', 1, 1, grid)
    const dasSalas: FloorPiece[] = []
    for (const s of andar.salas) {
      const cantos = s.pontos.map(no)
      const sala: Region = { ...buildRegionFromPoints(novoId(), cantos), room: { shape: s.redonda ? 'polygon' : 'rect', name: s.principal === true ? dados.nome : '', roof: s.semTeto !== true, ...(s.principal === true ? { nameHiddenFromPlayers: true } : {}) }, ...doPiso }
      const paredes = buildRoomEdgeWalls(sala.id, cantos, cantos.map(novoId)).filter((_, k) => s.semParede?.includes(k) !== true)
      casa = { ...casa, regions: [...casa.regions, sala], walls: [...casa.walls, ...paredes.map((w): Wall => ({ ...w, material: s.parede, thickness: s.espessura, ...(s.pintada === true ? { color: cor } : {}), ...doPiso }))] }
      casa = s.vestir === undefined ? setRoomRoofStyle(casa, sala.id, { modelo: s.teto }) : vestirTelhado(casa, sala.id, s.vestir)
      const shape = buildFormaLivre(s.pontos.map(([x, y]) => ({ x, y })))
      if (shape !== null) dasSalas.push(chao(shape, s.chao, 0))
    }
    casa = {
      ...casa,
      walls: [...casa.walls, ...andar.muros.map((m): Wall => ({
        ...buildWallFromDraft(novoId(), no(m.de), no(m.ate)), material: m.material, thickness: m.espessura, ...(m.vazado === true ? { blocksLight: false } : {}), ...(m.pintado === true ? { color: cor } : {}), ...doPiso,
      }))],
    }
    for (const porta of andar.portas) {
      const em = no(porta.em)
      const perto = casa.walls.filter((w) => w.door === null && Math.hypot(w.x2 - w.x1, w.y2 - w.y1) >= porta.vao * grid * 0.9)
        .reduce<{ readonly id: string; readonly d: number } | null>((melhor, w) => {
          const d = distanciaAoTrecho(em.x, em.y, w.x1, w.y1, w.x2, w.y2)
          return melhor === null || d < melhor.d ? { id: w.id, d } : melhor
        }, null)
      if (perto !== null) casa = addDoorOnWall(casa, perto.id, em, porta.vao * grid, porta.tipo)
    }
    const daPlanta = (dentro: boolean): FloorPiece[] => andar.chaos.filter((c) => (c.dentro === true) === dentro).map((c) => chao(c.forma, c.material, c.borda))
    floor.push(...daPlanta(false), ...dasSalas, ...daPlanta(true))
    regions.push(...casa.regions)
    walls.push(...casa.walls)
    props.push(...andar.objetos.map((o) => doCatalogo(o, andar.desnivel)))
    for (const { onde, parte = 0, quantos, fazer, nome } of andar.gente) {
      const quantidade = Math.min(restam, quantos ?? Math.ceil((escolhas.gente * parte) / Math.max(todaAGente, 0.01)))
      if (quantidade <= 0) continue
      if ('sala' in onde) {
        gente.push({ id: novoId(), sala: casa.regions[onde.sala].id, quantidade, fazer })
        restam -= quantidade
        continue
      }
      const casas = onde.casas.map(([c, l]): Ponto => {
        const [x, y] = girarPonto(planta, entrada, [c + 0.5, l + 0.5])
        return [Math.floor(ox + x), Math.floor(oy + y)]
      })
      const noAndar = piso + andar.desnivel
      const mancha = manchaDasCasas(casas, { casa: grid, ...(noAndar === 0 ? {} : { piso: noAndar }) })
      if (mancha === null) continue
      const id = novoId()
      gente.push({ id, sala: id, quantidade, fazer, mancha, nome })
      restam -= quantidade
    }
  }
  for (const andar of [{ ...planta, desnivel: 0 }, ...(planta.andares ?? [])]) levantarAndar(andar)

  // As peças de medida certa: primeiro as que alguém aciona, para a alavanca já nascer sabendo quem.
  const porChave = new Map<string, string>()
  const naMedida = (peca: PecaDaPlanta): Prop => {
    const p = peca.sombra?.daParede === true ? aoPeDaParede(peca, entrada) : peca
    const posta = vestida(p.tipo, p.em, p.giro, p.versao, p.andar ?? 0, p.corpo)
    const prop = p.sombra === undefined ? posta : { ...posta, x: posta.x + p.sombra.longe[0] * grid, y: posta.y + p.sombra.longe[1] * grid }
    if (p.chave !== undefined) porChave.set(p.chave, prop.id)
    if (p.placa === true) placa = prop.id
    const alvos = (p.aciona ?? []).flatMap((chave) => porChave.get(chave) ?? [])
    return {
      ...prop, width: Math.round(p.lados[0] * grid * 100) / 100, height: Math.round(p.lados[1] * grid * 100) / 100,
      ...(p.altura === undefined ? {} : { alturaDaMuralha: p.altura }), ...(p.comporta === true ? { cortaAgua: { ...CORTE_PADRAO } } : {}),
      ...(alvos.length === 0 ? {} : { automacao: alavanca(alvos, p.fecha === true ? 'fechar' : 'abrir') }), ...(p.placa === true ? { luminoso: { texto: dados.nome } } : {}), ...p.mais,
      ...(p.canhao !== true || canhoesDeQuem === 'enfeite' || QUEBRADOS.has(p.versao ?? '') ? {} : { canhao: { ...canhaoPadraoDaPeca(p.tipo), ...(canhoesDeQuem === 'inimigo' ? { lado: 'inimigo', quem: 'mestre' } as const : {}) } }), // as const: dois valores da lista
    }
  }
  const postas = [...planta.pecas].sort((a, b) => Number(a.aciona !== undefined) - Number(b.aciona !== undefined)).map((p) => ({ prop: naMedida(p), embaixo: p.embaixo === true }))
  props.unshift(...postas.flatMap(({ prop, embaixo }) => (embaixo ? [prop] : [])))
  props.push(...postas.flatMap(({ prop, embaixo }) => (embaixo ? [] : [prop])))
  // O fogão e a forja não têm versão apagada: neles, apagado é um estado do próprio móvel.
  const semFogo = (p: Prop): Prop => (escolhas.estado !== 'funcionando' && ehMovelQueAcende(p.mobilia) ? { ...p, mobiliaForma: 'apagado' } : p)
  const vivos = props.map((p) => semFogo(comOQueSeMexe(p, escolhas)))

  const carimbos = planta.arvores.map(({ tipo, em, casas }): Carimbo => ({ id: novoId(), tipo, ...no(em), tamanho: Math.round(casas * grid), giro: 0, ...doAndar() }))
  const abismos = planta.abismos.map(({ pontos, brilho }): Abismo => ({ id: novoId(), pontos: pontos.map(no), ...(brilho === undefined ? {} : { brilho }), ...doAndar() }))
  const aguas = [
    ...planta.aguas.map(({ pontos, tipo, passa, cor: propria }): Agua => ({ id: novoId(), tipo, ...(propria === undefined ? { cor: corProntaDaAgua('turquesa'), corPronta: 'turquesa' as const } : { cor: propria }), ...(passa === true ? {} : { barra: true }), pontos: pontos.map(no), ...doAndar() })),
    ...planta.rios.map(({ pontos, largura }): Agua => ({ id: novoId(), tipo: 'rio', cor: corProntaDaAgua('turquesa'), corPronta: 'turquesa', barra: true, beira: 'pedra', largura, pontos: pontos.map(no), ...doAndar() })),
  ]
  const { stairs, plataformas: semSala } = ligacoesDaPlanta(map, planta, { piso, no, novoId })
  /** O elevador é da menor sala em que está: é por ela que o painel da Sala o acha. */
  const plataformas = semSala.map((p): Plataforma => {
    const [x, y] = [p.x + p.largura / 2, p.y + p.altura / 2]
    const area = (r: Region): number => Math.max(...r.points.map((q) => q.x)) - Math.min(...r.points.map((q) => q.x))
    const sala = regions.filter((r) => (r.piso ?? 0) === p.atual && dentroDe(r.points, x, y)).sort((a, b) => area(a) - area(b))[0]
    return sala === undefined ? p : { ...p, sala: sala.id }
  })

  const [largura, altura] = ladosVirados(planta, entrada)
  let feito: MapData = {
    ...map, width: Math.max(map.width, Math.ceil(ox + largura)), height: Math.max(map.height, Math.ceil(oy + altura)),
    floor: chaoComOLugar(map.floor, floor, grid, chaoDeAntes), regions: [...map.regions, ...regions], walls: [...map.walls, ...walls], props: [...map.props, ...vivos], stairs: [...map.stairs, ...stairs],
    ...(carimbos.length === 0 ? {} : { carimbos: [...(map.carimbos ?? []), ...carimbos] }),
    ...(abismos.length === 0 ? {} : { abismos: [...(map.abismos ?? []), ...abismos] }),
    ...(aguas.length === 0 ? {} : { aguas: [...(map.aguas ?? []), ...aguas] }),
    ...(gente.length === 0 ? {} : { gente: [...(map.gente ?? []), ...gente] }),
    ...(plataformas.length === 0 ? {} : { plataformas: [...(map.plataformas ?? []), ...plataformas] }),
  }
  feito = comAsMuralhasNoLugar(feito)
  if (escolhas.hora !== 'comoEsta') feito = comPeriodoFixo(feito, escolhas.hora)

  const de = (tipo: TipoDePecaDaMega, lista: readonly { readonly id: string; readonly piso?: number }[]): PecaDaMega[] => lista.map(({ id, piso: p }) => ({ tipo, id, ...((p ?? 0) === piso ? {} : { piso: p ?? 0 }) }))
  const pecas = [
    ...de('chao', floor), ...de('sala', regions), ...de('parede', walls), ...de('objeto', props), ...de('arvore', carimbos), ...de('agua', aguas), ...de('gente', gente.map(({ id }) => ({ id, piso }))), ...de('escada', stairs),
    ...de('abismo', abismos), ...de('plataforma', plataformas.map(({ id }) => ({ id, piso }))),
  ]
  const mega: MegaNoMapa = {
    ...escolhas, id: dados.id, nome: dados.nome, x: ox * grid, y: oy * grid, largura: largura * grid, altura: altura * grid, ...(placa === undefined ? {} : { placa }), marca: marcaDaMega(feito, pecas), pecas, ...doAndar(),
    ...(feito.width === map.width && feito.height === map.height ? {} : { cresceu: { de: [map.width, map.height], para: [feito.width, feito.height] } }),
  }
  return { map: { ...feito, megaestruturas: [...(feito.megaestruturas ?? []).filter((m) => m.id !== mega.id), mega] }, mega }
}
