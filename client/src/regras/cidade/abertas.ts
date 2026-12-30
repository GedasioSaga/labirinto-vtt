/**
 * A CASA ABERTA (P31, "Abrir esta casa"): saiu da lista de telhados e virou sala de verdade no mapa do mestre. Aqui ela
 * volta a ser telhado, para a mesa e para as contas do bairro. O mapa com casas abertas fica então igual ao de quem nunca
 * abriu nenhuma por construção: quem o lê depois daqui não tem o que esconder. Só existe no térreo. Pura.
 */
import { drawingSamplePoints, floorPieceSamples, stairSamples } from '../../lib/nevoa/amostras'
import { casaDoChao } from '../../lib/chaoDaPlanta'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { subtreeDoPiso } from '../../lib/roomNesting'
import type { GasDaCena, MapData, NoPiso, PinceladaDeTextura, RegionPoint } from '../../types/map'
import type { CasaAberta, CasaLeve, CidadeDoMapa } from '../../types/mapa/cidade'
import { bitsQuePassam } from '../gas'
import { Blocos, caixaDosPontos, dentroDoContorno, type Ponto } from './contas'
import { N, cantosDaCasa, casaNoPonto } from './modelos'

/** O que encosta na parede por dentro ainda é da casa, em casas da grade. */
const FOLGA_DA_PAREDE = 0.06
/** Lado do bloco do índice, em casas da grade. */
const BLOCO = 16

/** As casas que se fecham, prontas para perguntar. O mesmo objeto enquanto a cidade e as salas não mudam. */
interface Fechamento {
  readonly salas: ReadonlySet<string>
  /** O ponto, em px do mundo, cai dentro de uma delas? `quem` = o id do que está ali: o que já estava em cima do telhado não é da casa. */
  readonly dentro: (p: RegionPoint, quem: string) => boolean
  /** Todos os pontos caem dentro da MESMA. */
  readonly inteiroDentro: (pontos: readonly RegionPoint[], quem: string) => boolean
}

interface CasaNoIndice {
  readonly cantos: readonly Ponto[]
  readonly jaEstavam: ReadonlySet<string>
}

/** O gás não tem um id por lugar: esta marca em `jaEstavam` diz que ele já cobria o telhado. */
const O_GAS = '#gas'

const noTerreo = (item: NoPiso): boolean => pisoDe(item) === 0

const NENHUMA: readonly CasaAberta[] = []
export const casasAbertas = (map: Pick<MapData, 'cidade'>): readonly CasaAberta[] => map.cidade?.abertas ?? NENHUMA

/** O telhado de número `n`, o da casa aberta inclusive. */
export const casaPeloNumero = (map: Pick<MapData, 'cidade'>, n: number): CasaLeve | undefined => map.cidade?.casas.find((c) => c[N] === n) ?? casasAbertas(map).find((a) => a.c[N] === n)?.c

const telhadosDasAbertas = new WeakMap<readonly CasaAberta[], readonly CasaLeve[]>()

/** A casa aberta debaixo do ponto (em casas da grade da cidade), ou `null`. */
export function casaAbertaNoPonto(map: Pick<MapData, 'cidade'>, x: number, y: number): CasaAberta | null {
  const abertas = casasAbertas(map)
  if (abertas.length === 0) return null
  let lista = telhadosDasAbertas.get(abertas)
  if (lista === undefined) {
    lista = abertas.map((a) => a.c)
    telhadosDasAbertas.set(abertas, lista)
  }
  const achada = casaNoPonto(lista, x, y)
  return achada === null ? null : (abertas.find((a) => a.c === achada) ?? null)
}

const comPortaAberta = new WeakMap<MapData['walls'], ReadonlySet<string>>()

/** As salas com alguma porta delas aberta agora. As portas de dentro são da planta e não têm sala, então não contam. */
function salasComPortaAberta(walls: MapData['walls']): ReadonlySet<string> {
  const pronta = comPortaAberta.get(walls)
  if (pronta !== undefined) return pronta
  const salas = new Set(walls.flatMap((w) => (w.regionId !== undefined && w.door?.open === true ? [w.regionId] : [])))
  comPortaAberta.set(walls, salas)
  return salas
}

/** A mesa recebe esta casa como sala? Só com a porta da rua aberta ou depois que já a viu por dentro. Na dúvida, é telhado. */
export function casaMostrada(map: Pick<MapData, 'walls'>, casa: CasaAberta): boolean {
  return casa.mostrada === true || salasComPortaAberta(map.walls).has(casa.sala)
}

/** As casas que a mesa passa a ver por dentro agora e ainda não têm a marca: a de porta aberta e a que tem uma destas fichas dentro. */
export function casasQueAparecem(map: MapData, fichas: () => ReadonlySet<string>): number[] {
  const { cidade } = map
  const semMarca = casasAbertas(map).filter((a) => a.mostrada !== true)
  if (semMarca.length === 0 || cidade === undefined) return []
  const delas = fichas()
  const noChao = map.tokens.filter((t) => delas.has(t.id) && noTerreo(t))
  return semMarca.filter((a) => casaMostrada(map, a) || noChao.some((t) => dentroDoContorno(cantosDaCasa(a.c), t.x / cidade.grade, t.y / cidade.grade))).map((a) => a.c[N])
}

/** O mapa com estas casas já vistas por dentro. Nenhuma mudou: o próprio mapa. */
export function comCasasMostradas(map: MapData, numeros: readonly number[]): MapData {
  const { cidade } = map
  const abertas = casasAbertas(map)
  if (cidade === undefined || !abertas.some((a) => a.mostrada !== true && numeros.includes(a.c[N]))) return map
  return { ...map, cidade: { ...cidade, abertas: abertas.map((a) => (numeros.includes(a.c[N]) ? { ...a, mostrada: true } : a)) } }
}

/** O mapa com a porta da rua desta casa destrancada e aberta: a jogadora passa a ver a casa como sala. */
export function comPortaDaCasaAberta(map: MapData, n: number): MapData {
  const casa = casasAbertas(map).find((a) => a.c[N] === n)
  if (casa === undefined) return map
  const daRua = (w: MapData['walls'][number]): boolean => w.regionId === casa.sala && w.door !== null && w.door.secret !== true && !w.door.open
  if (!map.walls.some(daRua)) return map
  return { ...map, walls: map.walls.map((w) => (w.door !== null && daRua(w) ? { ...w, door: { ...w.door, open: true, locked: false } } : w)) }
}

/** O mapa com o telhado desta casa aberta posto de volta por cima dos cômodos, ou tirado. Só o desenho do mestre muda. */
export function comTelhadoFechado(map: MapData, n: number, fechado: boolean): MapData {
  const { cidade } = map
  const casa = casasAbertas(map).find((a) => a.c[N] === n)
  if (cidade === undefined || casa === undefined || (casa.telhado === 'fechado') === fechado) return map
  const { telhado: _antes, ...semTelhado } = casa
  const nova: CasaAberta = fechado ? { ...semTelhado, telhado: 'fechado' } : semTelhado
  return { ...map, cidade: { ...cidade, abertas: casasAbertas(map).map((a) => (a === casa ? nova : a)) } }
}

function fazerFechamento(map: MapData, casas: readonly CasaAberta[], grade: number): Fechamento {
  const indice = new Blocos<CasaNoIndice>(BLOCO * grade)
  for (const { c, jaEstavam } of casas) {
    const cantos = cantosDaCasa(c, FOLGA_DA_PAREDE).map(([x, y]): Ponto => [x * grade, y * grade])
    indice.por(caixaDosPontos(cantos), { cantos, jaEstavam: new Set(jaEstavam) })
  }
  const inteiroDentro = (pontos: readonly RegionPoint[], quem: string): boolean => {
    const [primeiro] = pontos
    return primeiro !== undefined && indice.perto([primeiro.x, primeiro.y, primeiro.x, primeiro.y]).some(({ cantos, jaEstavam }) => !jaEstavam.has(quem) && pontos.every((p) => dentroDoContorno(cantos, p.x, p.y)))
  }
  const salas = new Set(casas.flatMap(({ sala }) => [...subtreeDoPiso(map.regions, sala)]))
  // O cômodo desenhado à mão lá dentro, sem dizer de que sala é, também é da casa.
  for (const r of map.regions) if (!salas.has(r.id) && pisoDe(r) === 0 && inteiroDentro(r.points, r.id)) salas.add(r.id)
  return { salas, dentro: (p, quem) => inteiroDentro([p], quem), inteiroDentro }
}

const fechamentos = new WeakMap<CidadeDoMapa, Map<string, { readonly regions: MapData['regions']; readonly pronto: Fechamento }>>()

function fechamentoDe(map: MapData, cidade: CidadeDoMapa, casas: readonly CasaAberta[]): Fechamento {
  const doMapa = fechamentos.get(cidade) ?? new Map<string, { readonly regions: MapData['regions']; readonly pronto: Fechamento }>()
  fechamentos.set(cidade, doMapa)
  const chave = casas.map((a) => a.c[N]).join()
  const guardado = doMapa.get(chave)
  if (guardado !== undefined && guardado.regions === map.regions) return guardado.pronto
  const pronto = fazerFechamento(map, casas, cidade.grade)
  doMapa.set(chave, { regions: map.regions, pronto })
  return pronto
}

const filtradas = new WeakMap<readonly object[], WeakMap<Fechamento, readonly object[]>>()

/** A lista sem o que `sai`. Nada saiu: a própria. A mesma lista com o mesmo fechamento devolve a MESMA resposta: a ficha que anda não refaz o resto. */
function sem<T extends object>(lista: T[], f: Fechamento, sai: (item: T) => boolean): T[] {
  const daLista = filtradas.get(lista) ?? new WeakMap<Fechamento, readonly object[]>()
  filtradas.set(lista, daLista)
  const guardada = daLista.get(f)
  if (guardada !== undefined) return guardada as T[] // cast: só esta função grava aqui, e grava o filtro desta MESMA lista `T[]`
  const ficam = lista.filter((item) => !sai(item))
  const resposta = ficam.length === lista.length ? lista : ficam
  daLista.set(f, resposta)
  return resposta
}

/** Os campos que o mapa pode não ter. O último item tirado tira o campo: a lista vazia no lugar dele contaria que ali havia algo. */
const OPCIONAIS = [
  'texturas', 'carimbos', 'aguas', 'pocas', 'marcas', 'papeisNoChao', 'documentos', 'desafios', 'neblinaPintada', 'ambientePintado', 'penhascos', 'abismos', 'aberturas',
  'plataformas', 'gente', 'bancasDaFeira', 'festaNoMapa', 'arrumacoesGuardadas', 'gatilhos', 'conveyors', 'hazards', 'perigos', 'gas',
] as const satisfies readonly (keyof MapData)[]

function semOpcional<T extends object>(lista: T[] | undefined, f: Fechamento, sai: (item: T) => boolean): T[] | undefined {
  if (lista === undefined) return undefined
  const ficam = sem(lista, f, sai)
  return ficam.length === 0 && lista.length > 0 ? undefined : ficam
}

const NENHUM_ID: ReadonlySet<string> = new Set()
const idsTirados = new WeakMap<readonly object[], ReadonlySet<string>>()

/** Os ids que saíram desta lista; `ficam` é a resposta guardada de `sem`, então a conta também é uma só. */
function tirados(lista: readonly { readonly id: string }[], ficam: readonly { readonly id: string }[]): ReadonlySet<string> {
  if (lista === ficam) return NENHUM_ID
  const pronto = idsTirados.get(ficam)
  if (pronto !== undefined) return pronto
  const sobrou = new Set(ficam.map((item) => item.id))
  const ids = new Set(lista.flatMap((item) => (sobrou.has(item.id) ? [] : [item.id])))
  idsTirados.set(ficam, ids)
  return ids
}

/** O gás pintado no térreo cujo centro da casa dele passa em `fica`; o dos outros andares e a nuvem do frasco, que nasce na rua e some sozinha, ficam sempre. */
function gasDoTerreo(gas: GasDaCena, fica: (centro: RegionPoint) => boolean): GasDaCena | undefined {
  const gases = gas.gases.flatMap((g) => {
    if (g.nuvem !== undefined) return [g]
    const casas = g.casas.flatMap((c) => {
      const bits = noTerreo(c) ? bitsQuePassam(gas, c, fica) : c.bits
      return bits === null ? [] : [{ ...c, bits }]
    })
    return casas.length === 0 ? [] : [{ ...g, casas }]
  })
  return gases.length === 0 ? undefined : { ...gas, gases }
}

/** Há gás pintado no térreo onde `onde` diz? */
const temGasEm = (gas: GasDaCena, onde: (centro: RegionPoint) => boolean): boolean =>
  gas.gases.some((g) => g.nuvem === undefined && g.casas.some((c) => noTerreo(c) && bitsQuePassam(gas, c, onde) !== null))

const gases = new WeakMap<GasDaCena, { readonly f: Fechamento; readonly gas: GasDaCena | undefined }>()

function semOGasDeDentro(gas: GasDaCena | undefined, f: Fechamento): GasDaCena | undefined {
  if (gas === undefined) return undefined
  const guardado = gases.get(gas)
  if (guardado !== undefined && guardado.f === f) return guardado.gas
  const novo = gasDoTerreo(gas, (centro) => !f.dentro(centro, O_GAS))
  gases.set(gas, { f, gas: novo })
  return novo
}

function passoSai(f: Fechamento, desenhos: ReadonlySet<string>): (passo: PinceladaDeTextura) => boolean {
  return (passo) => {
    const casa = casaDoChao(passo)
    if (casa !== undefined && f.salas.has(casa)) return true
    if (passo.tipo === 'sala') return f.salas.has(passo.regiao)
    if (passo.tipo === 'pincel' || passo.tipo === 'borracha') return noTerreo(passo) && f.inteiroDentro(passo.pontos, passo.id)
    if (passo.alvo.tipo === 'regiao') return f.salas.has(passo.alvo.id)
    return passo.alvo.tipo === 'area' ? noTerreo(passo) && f.inteiroDentro(passo.alvo.pontos, passo.id) : desenhos.has(passo.alvo.id)
  }
}

/** O mapa sem as salas das `casas` nem nada do que está nelas. As fichas ficam: quem anda pela cena nunca some. */
function semOQueHaNelas(map: MapData, f: Fechamento): MapData {
  const dentro = (item: NoPiso & RegionPoint & { readonly id: string }): boolean => noTerreo(item) && f.dentro(item, item.id)
  const daSala = (id: string | undefined): boolean => id !== undefined && f.salas.has(id)
  const walls = sem(map.walls, f, (w) =>
    w.regionId === undefined
      // A parede de outra sala nunca sai pela conta do lugar: a casa vizinha é colada nesta.
      ? daSala(w.planta?.casa) || (noTerreo(w) && f.inteiroDentro([{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }], w.id))
      : f.salas.has(w.regionId),
  )
  const props = sem(map.props, f, (p) => daSala(p.planta?.casa) || dentro(p))
  const drawings = sem(map.drawings, f, (d) => noTerreo(d) && f.inteiroDentro(drawingSamplePoints(d), d.id))
  const moveis = tirados(map.props, props)
  const desenhos = tirados(map.drawings, drawings)
  const novo: MapData = {
    ...map,
    walls,
    props,
    drawings,
    regions: sem(map.regions, f, (r) => f.salas.has(r.id)),
    lights: sem(map.lights, f, dentro),
    pins: sem(map.pins, f, dentro),
    markers: sem(map.markers, f, (m) => noTerreo(m) && f.dentro({ x: m.cx, y: m.cy }, m.id)),
    stairs: sem(map.stairs, f, (s) => noTerreo(s) && f.inteiroDentro(stairSamples(s), s.id)),
    lines: sem(map.lines, f, (l) => noTerreo(l) && f.inteiroDentro(l.points, l.id)),
    floor: sem(map.floor, f, (p) => noTerreo(p) && f.inteiroDentro(floorPieceSamples(p), p.id)),
    concealZones: sem(map.concealZones, f, (z) => noTerreo(z) && f.inteiroDentro(z.points, z.id)),
    texturas: semOpcional(map.texturas, f, passoSai(f, desenhos)),
    carimbos: semOpcional(map.carimbos, f, dentro),
    aguas: semOpcional(map.aguas, f, (a) => daSala(a.enchente?.sala) || (noTerreo(a) && f.inteiroDentro(a.pontos, a.id))),
    pocas: semOpcional(map.pocas, f, dentro),
    marcas: semOpcional(map.marcas, f, (m) => f.dentro(m, m.id)),
    papeisNoChao: semOpcional(map.papeisNoChao, f, dentro),
    documentos: semOpcional(map.documentos, f, (d) => (d.lugar.tipo === 'ponto' ? noTerreo(d) && f.dentro(d.lugar, d.id) : moveis.has(d.lugar.propId))),
    desafios: semOpcional(map.desafios, f, (d) => (d.lugar.tipo === 'ponto' ? noTerreo(d) && f.dentro(d.lugar, d.id) : d.lugar.tipo === 'objeto' && moveis.has(d.lugar.propId))),
    neblinaPintada: semOpcional(map.neblinaPintada, f, (n) => noTerreo(n) && f.inteiroDentro(n.pontos, n.id)),
    ambientePintado: semOpcional(map.ambientePintado, f, (n) => noTerreo(n) && f.inteiroDentro(n.pontos, n.id)),
    penhascos: semOpcional(map.penhascos, f, (p) => noTerreo(p) && f.inteiroDentro(p.pontos, p.id)),
    abismos: semOpcional(map.abismos, f, (a) => noTerreo(a) && f.inteiroDentro(a.pontos, a.id)),
    aberturas: semOpcional(map.aberturas, f, (a) => f.inteiroDentro(a.pontos, a.id)),
    plataformas: semOpcional(map.plataformas, f, (p) => daSala(p.sala) || f.dentro(p, p.id)),
    gente: semOpcional(map.gente, f, (g) => daSala(g.sala)),
    bancasDaFeira: semOpcional(map.bancasDaFeira, f, (b) => daSala(b.sala)),
    festaNoMapa: semOpcional(map.festaNoMapa, f, (b) => daSala(b.sala)),
    arrumacoesGuardadas: semOpcional(map.arrumacoesGuardadas, f, (b) => daSala(b.sala)),
    gatilhos: semOpcional(map.gatilhos, f, (g) => daSala(g.regionId)),
    conveyors: semOpcional(map.conveyors, f, (c) => daSala(c.roomId)),
    hazards: semOpcional(map.hazards, f, (h) => h.roomIds.every(daSala)),
    perigos: semOpcional(map.perigos, f, (p) => p.salas.every(daSala)),
    gas: semOGasDeDentro(map.gas, f),
  }
  for (const campo of OPCIONAIS) if (novo[campo] === undefined) delete novo[campo]
  return novo
}

/** As listas em que a conta do lugar tira alguma coisa. */
const PELO_LUGAR = [
  'walls', 'props', 'drawings', 'regions', 'lights', 'pins', 'markers', 'stairs', 'lines', 'floor', 'concealZones', 'texturas', 'carimbos', 'aguas', 'pocas', 'marcas', 'papeisNoChao', 'documentos',
  'desafios', 'neblinaPintada', 'ambientePintado', 'penhascos', 'abismos', 'aberturas', 'plataformas',
] as const satisfies readonly (keyof MapData)[]

/**
 * O que já está em cima do telhado `c` quando o mestre o abre (`CasaAberta.jaEstavam`): a mesma conta que depois tira o que
 * é da casa diz o que não é. Sem isto, abrir a casa fazia sumir da tela da jogadora o que ela via ali.
 */
export function oQueJaEstava(map: MapData, c: CasaLeve): string[] {
  if (map.cidade === undefined) return []
  const f = fazerFechamento(map, [{ c, sala: '' }], map.cidade.grade)
  const limpo = semOQueHaNelas(map, f)
  const ids = PELO_LUGAR.flatMap((campo): string[] => {
    const eram: readonly { readonly id: string }[] = map[campo] ?? []
    const sobraram: readonly { readonly id: string }[] = limpo[campo] ?? []
    const ficam = new Set(sobraram.map((item) => item.id))
    return eram.flatMap((item) => (ficam.has(item.id) ? [] : [item.id]))
  })
  return map.gas !== undefined && temGasEm(map.gas, (centro) => f.dentro(centro, O_GAS)) ? [...ids, O_GAS] : ids
}

/** O mapa sem estas casas: nem sala, nem o que há nela, nem telhado. O lote fica por conta de quem chama. */
export function semAsCasasAbertas(map: MapData, casas: readonly CasaAberta[]): MapData {
  const { cidade } = map
  if (cidade === undefined || casas.length === 0) return map
  const { abertas = NENHUMA, ...resto } = cidade
  const ficam = abertas.filter((a) => !casas.includes(a))
  return { ...semOQueHaNelas(map, fechamentoDe(map, cidade, casas)), cidade: ficam.length === 0 ? resto : { ...resto, abertas: ficam } }
}

const cidadesFechadas = new WeakMap<Fechamento, CidadeDoMapa>()

/**
 * O mapa com estas casas de volta à lista de telhados, e nenhuma aberta. As outras abertas ficam como a sala comum que são:
 * de `cidade` nada mais fala delas.
 */
export function comAsCasasFechadas(map: MapData, quais: readonly CasaAberta[]): MapData {
  const { cidade } = map
  if (cidade?.abertas === undefined) return map
  const f = fechamentoDe(map, cidade, quais)
  let fechada = cidadesFechadas.get(f)
  if (fechada === undefined) {
    const { abertas: _abertas, ...resto } = cidade
    fechada = { ...resto, casas: [...cidade.casas, ...quais.map((a) => a.c)] }
    cidadesFechadas.set(f, fechada)
  }
  return quais.length === 0 ? { ...map, cidade: fechada } : { ...semOQueHaNelas(map, f), cidade: fechada }
}

const mapasDaMesa = new WeakMap<MapData, MapData>()

/** O MAPA QUE A MESA PODE RECEBER: a casa que ela ainda não viu por dentro é só o telhado. Sem casa aberta, o próprio mapa. */
export function mapaDaMesa(map: MapData): MapData {
  if (map.cidade?.abertas === undefined) return map
  const pronto = mapasDaMesa.get(map)
  if (pronto !== undefined) return pronto
  const novo = comAsCasasFechadas(map, casasAbertas(map).filter((a) => !casaMostrada(map, a)))
  mapasDaMesa.set(map, novo)
  return novo
}
