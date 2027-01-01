/**
 * A CIDADE SEM O QUE O MESTRE ESCONDE (P30): a mesma conta para a tela da jogadora e para o que a segura, senão a recusa do
 * passo contaria uma casa que ela não recebeu. A casa mora no lugar escondido pela maioria do meio e dos quatro cantos; a que
 * só encosta nele vai inteira, como a parede e a água. O CAMPO EM VOLTA (P45) é chão, e a zona oculta e a sala secreta são chão para ela: a roça
 * aparada na beira delas desenharia o lugar escondido. Pura, sem o recorte: o juiz do passo também a usa.
 */
import { LADO_DO_BLOCO, blocoCom, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { dentroDaBorda, type BordaDoMapa } from '../../regras/bordaDoMapa'
import { dentroDoContorno, pontoMaisPerto, type Cantos, type Ponto } from '../../regras/cidade/contas'
import { MEIO_AQUEDUTO, cantosDoMonumento } from '../../regras/cidade/imperio/obstaculos'
import { pilhaPrincipal } from '../../regras/cidade/imperio/pilhasDaCidade'
import { ehPortaDeObra, portasSemPredio } from '../../regras/cidade/imperio/portasDasObras'
import { TORRE, cantosDoLugar, lugarDaCasa, lugarDaPeca, type LugarDaCasa } from '../../regras/cidade/modelos'
import { pecasSemOsPortoes } from '../../regras/cidade/muralha'
import type { MapData, Region, RegionPoint, Wall } from '../../types/map'
import type { BlocoDoQuintal, CidadeDoMapa, MuralhaDoMapa, ObraDaCapital, PecaDoMuro } from '../../types/mapa/cidade'
import { pointInRing } from '../floorContour'
import { mostly } from './amostras'
import { chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import type { ReguaDaZona } from './moraNaZona'
import { noCampo } from './noCampo'

export type Escondido = (p: RegionPoint) => boolean
/** Mora no lugar escondido? As amostras e, para a zona aberta com o pincel, o contorno. */
type Mora = ReguaDaZona['mora']

const noMundo = (cantos: readonly (readonly [number, number])[], grade: number): RegionPoint[] => cantos.map(([x, y]) => ({ x: x * grade, y: y * grade }))

export function casaMora(lugar: LugarDaCasa, grade: number, mora: Mora): boolean {
  const cantos = noMundo(cantosDoLugar(lugar), grade)
  return mora([{ x: lugar.x * grade, y: lugar.y * grade }, ...cantos], () => ({ points: cantos, closed: true }))
}

export const pontoDaPeca = (p: PecaDoQuintal, grade: number): RegionPoint => ({ x: p.x * grade, y: p.y * grade })

/**
 * O bloco sem as peças do lugar escondido; `null` = não sobrou nenhuma. Nada saiu: o próprio bloco. `fica` (`noCampo.ts`): o escondido é um
 * lugar fechado, e o que é chão fica; ausente = o lado de fora do mapa, onde não há nem chão. `lotes`: os dos monumentos que
 * saíram (`lotesQueSairam`), com o jardim e o piso deles.
 */
export function blocoSemOEscondido(bloco: BlocoDoQuintal, grade: number, escondido: Escondido, fica?: (p: PecaDoQuintal) => boolean, lotes: readonly Cantos[] = []): BlocoDoQuintal | null {
  const pecas = lerBlocoDoQuintal(bloco)
  const restam = pecas.filter((p) => !lotes.some((lote) => dentroDoContorno(lote, p.x, p.y)) && (!escondido(pontoDaPeca(p, grade)) || fica?.(p) === true))
  if (restam.length === pecas.length) return bloco
  return restam.length === 0 ? null : blocoCom(bloco.id, restam)
}

/** O tipo do trecho de muro em `PecaDoMuro`. */
const TRECHO = 0
const comprimentoDoMuro = (pecas: readonly PecaDoMuro[]): number => pecas.reduce((soma, [tipo, , , , ate]) => soma + (tipo === TORRE ? 0 : ate), 0)

/** Mais da metade do comprimento dela está no lugar escondido? Contar peças não serve: perto do portão elas são muitas e curtas. */
const muralhaMoraLa = (m: MuralhaDoMapa, grade: number, mora: Mora): boolean => comprimentoDoMuro(m.pecas.filter((p) => casaMora(lugarDaPeca(p), grade, mora))) * 2 > comprimentoDoMuro(m.pecas)

/** O portão é do lugar pelo meio dele, como toda porta; a peça e a parede com a porta perguntam igual, e saem juntas. */
const meioDoPortao = (x: number, y: number, grade: number): RegionPoint => ({ x: x * grade, y: y * grade })

/** A muralha refeita sem estes portões, como a que nunca teve rua ali: nem o tamanho dos pedaços conta que houve passagem. */
const semOsPortoes = (m: MuralhaDoMapa, sairam: ReadonlySet<string>): MuralhaDoMapa =>
  m.portoes.some(([id]) => sairam.has(id)) ? { ...m, pecas: pecasSemOsPortoes(m, sairam), portoes: m.portoes.filter(([id]) => !sairam.has(id)) } : m

/** Quanto a linha andou até o ponto dela mais perto deste. */
function andadoAte(linha: readonly Ponto[], x: number, y: number): number {
  let [perto, onde, andado] = [Infinity, 0, 0]
  for (let i = 1; i < linha.length; i += 1) {
    const [[ax, ay], [bx, by]] = [linha[i - 1], linha[i]]
    const lado = Math.hypot(bx - ax, by - ay)
    const t = lado === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / lado ** 2))
    const d = Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y)
    if (d < perto) [perto, onde] = [d, andado + lado * t]
    andado += lado
  }
  return onde
}

/**
 * A FILA (a muralha, o aqueduto) num lugar fechado é julgada como o caminho que ela é (`formaNoLugar.ts`): saem as pontas que acabam lá, e
 * o pedaço que está entre dois de fora fica, senão o buraco desenharia o lugar. Devolve os que saem.
 */
function pontasDeLa<T>(fila: readonly T[], linha: readonly Ponto[], onde: (item: T) => Ponto, la: (item: T) => boolean): ReadonlySet<T> {
  const saem = new Set(fila.filter(la))
  if (saem.size === 0 || saem.size === fila.length) return saem
  const lugares = fila.map((item) => ({ item, s: andadoAte(linha, ...onde(item)) }))
  const deFora = lugares.filter(({ item }) => !saem.has(item)).map(({ s }) => s)
  const [de, ate] = [Math.min(...deFora), Math.max(...deFora)]
  for (const { item, s } of lugares) if (s > de && s < ate) saem.delete(item)
  return saem
}

/** Até quanto da ponta, em casas, pode ficar do lado de fora: a torre passa do lugar sem que a muralha passe por ele. */
const FOLGA_DA_PONTA = 0.5

/**
 * A muralha mora no lugar: a maior parte dela está lá, e o traçado começa e acaba lá. O que conta é o traçado, e não as torres das pontas,
 * que são mais largas do que ele. A que dá a volta não tem pontas. Com o pincel de revelar, basta a maior parte.
 */
function muralhaSomeLa(m: MuralhaDoMapa, grade: number, mora: Mora, escondido: Escondido, pintada: boolean): boolean {
  if (!muralhaMoraLa(m, grade, mora)) return false
  if (pintada) return true
  const la = ([[ax, ay], [bx, by]]: readonly [Ponto, Ponto]): boolean => {
    const quanto = Math.min(1, FOLGA_DA_PONTA / (Math.hypot(bx - ax, by - ay) || 1))
    return escondido(meioDoPortao(ax + (bx - ax) * quanto, ay + (by - ay) * quanto, grade))
  }
  const { p, fechada } = m
  return !fechada && p.length > 1 && la([p[0], p[1]]) && la([p[p.length - 1], p[p.length - 2]])
}

/** O escondido é um lugar fechado, e não o lado de fora do mapa. */
export interface LugarFechado {
  /** O muro é refeito sem os portões de lá, até a borda do mapa. */
  readonly borda: BordaDoMapa
  /** É a zona oculta, que tira inteiro o monumento com mais da metade lá; ausente = a sala secreta. */
  readonly zona?: true
  /** Com o pincel de revelar: a fila é julgada pela maioria. */
  readonly pintada?: boolean
}

/** Partes de casa guardadas no corte do muro, e quantas vezes ele é partido ao meio até a entrada. */
const CENTESIMOS = 100
const VEZES = 16

/** O trecho de muro que entra no lugar, só até a entrada. */
function muroAteAEntrada(peca: PecaDoMuro, grade: number, escondido: Escondido): PecaDoMuro {
  const [tipo, x, y, giro, comprimento, largura, ...degrau] = peca
  if (tipo !== TRECHO) return peca
  const [cos, sin] = [Math.cos(giro), Math.sin(giro)]
  const em = (t: number): Ponto => [x + cos * comprimento * t, y + sin * comprimento * t]
  const la = (t: number): boolean => escondido(meioDoPortao(...em(t), grade))
  const [comeca, termina] = [la(-0.5), la(0.5)]
  if (comeca === termina) return peca
  let [fora, dentro] = comeca ? [0.5, -0.5] : [-0.5, 0.5]
  for (let i = 0; i < VEZES; i += 1) {
    const meio = (fora + dentro) / 2
    if (la(meio)) dentro = meio
    else fora = meio
  }
  const redondo = (n: number): number => Math.round(n * CENTESIMOS) / CENTESIMOS
  const [cx, cy] = em((fora + (comeca ? 0.5 : -0.5)) / 2)
  return [tipo, redondo(cx), redondo(cy), giro, redondo(Math.abs(fora - (comeca ? 0.5 : -0.5)) * comprimento), largura, ...degrau]
}

/**
 * A MURALHA (P32) num lugar fechado. A que dá a volta e tem um pedaço de fora fica inteira. O portão de lá some, e o muro é refeito sem
 * ele, até a borda do mapa.
 */
function muralhaNoLugar(m: MuralhaDoMapa, grade: number, mora: Mora, escondido: Escondido, { borda, pintada }: LugarFechado): MuralhaDoMapa | null {
  if (muralhaSomeLa(m, grade, mora, escondido, pintada === true)) return null
  const lisa = semOsPortoes(m, new Set(m.portoes.filter(([, x, y]) => escondido(meioDoPortao(x, y, grade))).map(([id]) => id)))
  const refeita = lisa === m ? m : muralhaSemAsDeLa(lisa, grade, moraPelaMaioria((p) => !dentroDaBorda(borda, p)))
  if (refeita === null || pintada === true) return refeita
  const saem = pontasDeLa(refeita.pecas, refeita.p, ([, x, y]) => [x, y], (p) => casaMora(lugarDaPeca(p), grade, mora))
  if (saem.size === refeita.pecas.length) return null
  if (saem.size === 0 || refeita.fechada) return refeita
  return { ...refeita, pecas: refeita.pecas.filter((p) => !saem.has(p)).map((p) => muroAteAEntrada(p, grade, escondido)) }
}

const MAX_CORTES = 8

/** Uma conta sobre a cidade, guardada por ela e pela `chave`: a ficha andando não muda nenhuma das duas, e a resposta volta a MESMA. */
function guardadoNaCidade<T>(): (cidade: CidadeDoMapa, chave: string, fazer: () => T) => T {
  const guardados = new WeakMap<CidadeDoMapa, Map<string, T>>()
  return (cidade, chave, fazer) => {
    const cortes = guardados.get(cidade) ?? new Map<string, T>()
    guardados.set(cidade, cortes)
    const pronta = cortes.get(chave)
    if (pronta !== undefined) return pronta
    const feita = fazer()
    if (cortes.size >= MAX_CORTES) cortes.clear()
    cortes.set(chave, feita)
    return feita
  }
}

const lugarDaPilha = ([[, x, y, giro, w, d]]: ObraDaCapital): LugarDaCasa => ({ x, y, giro, modelo: 0, medida: [w, d] })
const areaDas = (pilhas: readonly ObraDaCapital[]): number => pilhas.reduce((soma, [[, , , , w, d]]) => soma + w * d, 0)

const chaveDoFechado = (fechado: LugarFechado | undefined): string =>
  fechado === undefined ? 'fora' : [fechado.zona === true ? 'zona' : 'secreta', fechado.borda.largura, fechado.borda.altura, fechado.pintada === true].join()

type ObrasDaCidade = Pick<CidadeDoMapa, 'obras' | 'monumentos'>
const obrasGuardadas = guardadoNaCidade<ObrasDaCidade>()

/**
 * OS MONUMENTOS (P57) sem o que mora no lugar escondido, parte por parte, como a casa. Na zona oculta o que tem mais da metade lá sai
 * inteiro: as colunas que sobrassem em volta diriam que ali há um. O aqueduto segue a regra da muralha (`pontasDeLa`), na zona e na sala
 * secreta. O nome é da parte principal, e sai com ela. `fechado` ausente = o lado de fora do mapa.
 */
function obrasForaDeLa(cidade: CidadeDoMapa, chave: string, mora: Mora, fechado: LugarFechado | undefined): ObrasDaCidade {
  const { grade, obras, monumentos } = cidade
  if (obras === undefined) return { obras, monumentos }
  return obrasGuardadas(cidade, `${chave}|${chaveDoFechado(fechado)}`, () => {
    const saem = new Set(obras.filter((o) => casaMora(lugarDaPilha(o), grade, mora)))
    if (saem.size === 0) return { obras, monumentos }
    const tudoOuNada = (dele: readonly ObraDaCapital[], ouNada: boolean): void => {
      const sai = areaDas(dele.filter((o) => saem.has(o))) * 2 > areaDas(dele)
      for (const o of dele) if (sai) saem.add(o)
      else if (ouNada) saem.delete(o)
    }
    if (fechado?.zona === true) {
      for (const m of monumentos ?? []) {
        const P = cantosDoMonumento(m)
        tudoOuNada(obras.filter(([[, x, y]]) => dentroDoContorno(P, x, y)), false)
      }
    }
    for (const { p } of fechado === undefined ? [] : (cidade.aquedutos ?? [])) {
      const dele = obras.filter(([[, x, y]]) => pontoMaisPerto(p, x, y).d <= MEIO_AQUEDUTO)
      if (fechado?.pintada === true) tudoOuNada(dele, true)
      else {
        const pontas = pontasDeLa(dele, p, ([[, x, y]]) => [x, y], (o) => saem.has(o))
        for (const o of dele) if (!pontas.has(o)) saem.delete(o)
      }
    }
    if (saem.size === 0) return { obras, monumentos }
    return {
      obras: obras.filter((o) => !saem.has(o)),
      monumentos: monumentos?.map((m) => {
        const principal = m.nome === undefined ? null : pilhaPrincipal(m, obras)
        if (principal === null || !saem.has(principal)) return m
        const { nome: _nome, ...semNome } = m
        return semNome
      }),
    }
  })
}

/** O terreno de cada monumento de que não ficou parte nenhuma em `obras`. */
export function lotesQueSairam({ obras: antes = [], monumentos = [] }: ObrasDaCidade, { obras = [] }: Pick<CidadeDoMapa, 'obras'>): readonly Cantos[] {
  if (obras.length === antes.length) return []
  const ficaram = new Set(obras)
  return monumentos.map((m) => cantosDoMonumento(m)).filter((lote) => {
    const dele = antes.filter(([[, x, y]]) => dentroDoContorno(lote, x, y))
    return dele.length > 0 && !dele.some((o) => ficaram.has(o))
  })
}

const NENHUM: ReadonlySet<string> = new Set()
/** O terreno dos monumentos que já não têm parte nenhuma no mapa. */
export const lotesSemPredio = ({ obras = [], monumentos = [] }: ObrasDaCidade): readonly Cantos[] =>
  monumentos.map((m) => cantosDoMonumento(m)).filter((lote) => !obras.some(([[, x, y]]) => dentroDoContorno(lote, x, y)))

/** Só os monumentos importam nesta conta, e a borda do mapa é do muro. */
const SEM_BORDA: BordaDoMapa = { largura: Infinity, altura: Infinity }

/**
 * Os portões que a zona oculta esconde: os da muralha que mora lá, e os de lá da que só passa. Saem da tela e não seguram: no lugar está o
 * muro liso, ou nada. As portas dos monumentos que saíram com ela vão junto. `chave` diz qual é a zona.
 */
export function portoesNaZona(cidade: CidadeDoMapa | undefined, walls: Wall[], chave: string, { mora, pintada }: Pick<ReguaDaZona, 'mora' | 'pintada'>, escondido: Escondido): ReadonlySet<string> {
  if (cidade === undefined || (cidade.muralhas === undefined && cidade.obras === undefined)) return NENHUM
  const { grade, muralhas = [] } = cidade
  const { obras } = obrasForaDeLa(cidade, chave, mora, { borda: SEM_BORDA, zona: true, pintada })
  return new Set([
    ...muralhas.flatMap((m) => {
      const todos = muralhaSomeLa(m, grade, mora, escondido, pintada)
      return m.portoes.filter(([, x, y]) => todos || escondido(meioDoPortao(x, y, grade))).map(([id]) => id)
    }),
    ...(obras === cidade.obras ? [] : portasSemPredio(walls, obras ?? [], grade)),
  ])
}

const semPortoes = cortesPorLista<Wall>()
const semEstes = (walls: Wall[], ids: ReadonlySet<string>): Wall[] => (ids.size === 0 ? walls : semPortoes(walls, [...ids].join(), (lista) => lista.filter((w) => !ids.has(w.id))))

/**
 * As paredes sem as passagens do que saiu da cidade. `depois` ausente = saiu tudo, com a camada dos telhados: vão os portões da muralha e
 * as portas dos monumentos. Senão, os portões e as portas que `depois` não tem mais. Nada saiu: a própria lista.
 */
export function paredesSemPortoes(walls: Wall[], cidade: CidadeDoMapa | undefined, depois?: CidadeDoMapa): Wall[] {
  if (cidade === undefined) return walls
  const portoesDe = ({ muralhas = [] }: CidadeDoMapa): string[] => muralhas.flatMap((m) => m.portoes.map(([id]) => id))
  if (depois !== undefined) {
    const ficaram = new Set(depois.muralhas === cidade.muralhas ? [] : portoesDe(depois))
    const portoes = depois.muralhas === cidade.muralhas ? [] : portoesDe(cidade).filter((id) => !ficaram.has(id))
    return semEstes(walls, new Set([...portoes, ...(depois.obras === cidade.obras ? [] : portasSemPredio(walls, depois.obras ?? [], depois.grade))]))
  }
  return semEstes(walls, new Set([...portoesDe(cidade), ...walls.flatMap((w) => (ehPortaDeObra(w.id) ? [w.id] : []))]))
}

/** Na borda do mapa, peça por peça: lá fora não há nem chão. */
function muralhaSemAsDeLa(m: MuralhaDoMapa, grade: number, mora: Mora): MuralhaDoMapa | null {
  const pecas = m.pecas.filter((p) => !casaMora(lugarDaPeca(p), grade, mora))
  if (pecas.length === m.pecas.length) return m
  return pecas.length === 0 ? null : { ...m, pecas }
}

const cortarCidade = guardadoNaCidade<CidadeDoMapa>()

/** `chave` diz qual é o escondido. `fechado` ausente = o lado de fora do mapa. */
export function cidadeSemOQueMora(cidade: CidadeDoMapa, chave: string, mora: Mora, escondido: Escondido, fechado?: LugarFechado): CidadeDoMapa {
  return cortarCidade(cidade, `${chave}|${chaveDoFechado(fechado)}`, () => semOQueMoraLa(cidade, chave, mora, escondido, fechado))
}

function semOQueMoraLa(cidade: CidadeDoMapa, chave: string, mora: Mora, escondido: Escondido, fechado: LugarFechado | undefined): CidadeDoMapa {
  const { grade } = cidade
  const { obras, monumentos } = obrasForaDeLa(cidade, chave, mora, fechado)
  const casas = cidade.casas.filter((c) => !casaMora(lugarDaCasa(c), grade, mora))
  const lotes = fechado === undefined ? [] : lotesQueSairam(cidade, { obras })
  const fica = fechado === undefined ? undefined : noCampo(cidade, escondido)
  const quintal = cidade.quintal.flatMap((b) => blocoSemOEscondido(b, grade, escondido, fica, lotes) ?? [])
  const { muralhas } = cidade
  const muros = muralhas?.flatMap((m) => (fechado === undefined ? muralhaSemAsDeLa(m, grade, mora) : muralhaNoLugar(m, grade, mora, escondido, fechado)) ?? [])
  const mesmosMuros = muros === undefined || muralhas === undefined || (muros.length === muralhas.length && muros.every((m, i) => m === muralhas[i]))
  const mesmasObras = obras === cidade.obras
  const nadaSaiu = mesmosMuros && mesmasObras && casas.length === cidade.casas.length && quintal.length === cidade.quintal.length && quintal.every((b, i) => b === cidade.quintal[i])
  return nadaSaiu ? cidade : { ...cidade, casas, quintal, ...(mesmosMuros ? {} : { muralhas: muros }), ...(mesmasObras ? {} : { obras, monumentos }) }
}

const semSecretos = new WeakMap<MapData, MapData>()

/**
 * O PORTÃO SECRETO (P32): a porta comum marcada "Secreta" vira parede na tela dela; a da muralha está numa passagem, entre duas
 * torres. Por isso ele sai ANTES de tudo, a parede e a passagem, e o muro é refeito inteiro: a visão, o passo e a imagem dos
 * jogadores rodam como se ali só houvesse muro. Desmarcado, ele volta. Sem nenhum, o mesmo mapa.
 */
export function semPortoesSecretos(map: MapData): MapData {
  const { cidade, walls } = map
  if (cidade?.muralhas === undefined) return map
  const pronto = semSecretos.get(map)
  if (pronto !== undefined) return pronto
  const secretas = new Set(walls.filter((w) => w.door?.secret === true).map((w) => w.id))
  const portoes = new Set(secretas.size === 0 ? [] : cidade.muralhas.flatMap((m) => m.portoes.map(([id]) => id)).filter((id) => secretas.has(id)))
  const saida = portoes.size === 0 ? map : semEstesPortoes(map, cidade, portoes)
  semSecretos.set(map, saida)
  return saida
}

function semEstesPortoes(map: MapData, cidade: CidadeDoMapa, portoes: ReadonlySet<string>): MapData {
  const chave = [...portoes].join()
  return {
    ...map,
    walls: semPortoes(map.walls, chave, (lista) => lista.filter((w) => !portoes.has(w.id))),
    cidade: cortarCidade(cidade, `secretos:${chave}`, () => ({ ...cidade, muralhas: cidade.muralhas?.map((m) => semOsPortoes(m, portoes)) })),
  }
}

export const dentroDasSalas = (salas: readonly Pick<Region, 'points'>[]): Escondido => (p) => salas.some((s) => s.points.length >= 3 && pointInRing(p, s.points))
export const moraPelaMaioria = (escondido: Escondido): Mora => (amostras) => mostly(amostras, escondido)

/** Sem as casas da sala secreta que continua fechada. */
export function cidadeSemAsDaSecreta(cidade: CidadeDoMapa, fechadas: readonly Region[], borda: BordaDoMapa): CidadeDoMapa {
  if (fechadas.length === 0) return cidade
  const dentro = dentroDasSalas(fechadas)
  return cidadeSemOQueMora(cidade, `secreta:${chaveDosObjetos(fechadas)}`, moraPelaMaioria(dentro), dentro, { borda })
}

/** A caixa do bloco, em px do mundo; `null` = o id não é de bloco. */
export function caixaDoBloco(id: string, grade: number): { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number } | null {
  const lugar = lugarDoBloco(id)
  if (lugar === null) return null
  const lado = LADO_DO_BLOCO * grade
  return { minX: lugar[0] * lado, minY: lugar[1] * lado, maxX: (lugar[0] + 1) * lado, maxY: (lugar[1] + 1) * lado }
}
