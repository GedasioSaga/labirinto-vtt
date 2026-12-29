/**
 * A CIDADE SEM O QUE O MESTRE ESCONDE (P30): a mesma conta para a tela da jogadora e para o que a segura, senão a recusa do
 * passo contaria uma casa que ela não recebeu. A casa mora no lugar escondido pela maioria do meio e dos quatro cantos; a que
 * só encosta nele vai inteira, como a parede e a água. O CAMPO EM VOLTA (P45) é chão, e a zona oculta é chão para ela: a roça
 * aparada na beira da zona desenharia o lugar escondido. Pura, sem o recorte: o juiz do passo também a usa.
 */
import { LADO_DO_BLOCO, blocoCom, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { comprimento, dentroDoContorno } from '../../regras/cidade/contas'
import { PORTAO, TORRE, TRECHO, cantosDoLugar, lugarDaCasa, lugarDaPeca, type LugarDaCasa } from '../../regras/cidade/modelos'
import type { Region, RegionPoint, Wall } from '../../types/map'
import type { BlocoDoQuintal, CidadeDoMapa, MuralhaDoMapa, PecaDoMuro } from '../../types/mapa/cidade'
import { pointInRing } from '../floorContour'
import { mostly } from './amostras'
import { chaveDosObjetos, cortesPorLista } from './cortesDaZona'
import type { ReguaDaZona } from './moraNaZona'

export type Escondido = (p: RegionPoint) => boolean
/** Mora no lugar escondido? As amostras e, para a zona aberta com o pincel, o contorno. */
type Mora = ReguaDaZona['mora']

const noMundo = (cantos: readonly (readonly [number, number])[], grade: number): RegionPoint[] => cantos.map(([x, y]) => ({ x: x * grade, y: y * grade }))

export function casaMora(lugar: LugarDaCasa, grade: number, mora: Mora): boolean {
  const cantos = noMundo(cantosDoLugar(lugar), grade)
  return mora([{ x: lugar.x * grade, y: lugar.y * grade }, ...cantos], () => ({ points: cantos, closed: true }))
}

export const pontoDaPeca = (p: PecaDoQuintal, grade: number): RegionPoint => ({ x: p.x * grade, y: p.y * grade })

/** A roça só nasce no campo; a copa é dele quando está fora de todo bairro. */
const doCampo = (p: PecaDoQuintal, bairros: CidadeDoMapa['bairros']): boolean => p.tipo === 'roca' || !bairros.some((b) => dentroDoContorno(b.contorno, p.x, p.y))

/**
 * O bloco sem as peças do lugar escondido; `null` = não sobrou nenhuma. Nada saiu: o próprio bloco. `bairros`: o escondido é a
 * zona oculta, e o campo em volta deles fica; ausente = a sala secreta, onde ela não vê nem o chão.
 */
export function blocoSemOEscondido(bloco: BlocoDoQuintal, grade: number, escondido: Escondido, bairros?: CidadeDoMapa['bairros']): BlocoDoQuintal | null {
  const pecas = lerBlocoDoQuintal(bloco)
  const restam = pecas.filter((p) => !escondido(pontoDaPeca(p, grade)) || (bairros !== undefined && doCampo(p, bairros)))
  if (restam.length === pecas.length) return bloco
  return restam.length === 0 ? null : blocoCom(bloco.id, restam)
}

/** Do meio do portão ao das duas torres que o apertam, com folga, além da metade do vão. */
const ATE_O_TORREAO = 2
/** O diâmetro delas; a torre de quina é sempre maior. */
const DIAMETRO_DO_TORREAO = 3

const comprimentoDoMuro = (pecas: readonly PecaDoMuro[]): number => pecas.reduce((soma, [tipo, , , , ate]) => soma + (tipo === TORRE ? 0 : ate), 0)

/** Mais da metade do comprimento dela está no lugar escondido? Contar peças não serve: perto do portão elas são muitas e curtas. */
const muralhaMoraLa = (m: MuralhaDoMapa, grade: number, mora: Mora): boolean => comprimentoDoMuro(m.pecas.filter((p) => casaMora(lugarDaPeca(p), grade, mora))) * 2 > comprimentoDoMuro(m.pecas)

/** O portão é da zona pelo meio dele, como toda porta; a peça e a parede com a porta perguntam igual, e saem juntas. */
const meioDoPortao = (x: number, y: number, grade: number): RegionPoint => ({ x: x * grade, y: y * grade })

/**
 * A MURALHA (P32) na zona oculta segue a regra da parede: a que mora lá sai inteira, e a que só passa fica inteira, senão o
 * buraco no muro desenharia a zona. Dela, o portão de lá vira muro liso, sem as duas torres que o apertam.
 */
function muralhaComAZona(m: MuralhaDoMapa, grade: number, mora: Mora, escondido: Escondido): MuralhaDoMapa | null {
  if (muralhaMoraLa(m, grade, mora)) return null
  const portoes = m.pecas.filter(([tipo, x, y]) => tipo === PORTAO && escondido(meioDoPortao(x, y, grade)))
  if (portoes.length === 0) return m
  const apertaUmDeLa = ([tipo, x, y, , diametro]: PecaDoMuro): boolean =>
    tipo === TORRE && diametro === DIAMETRO_DO_TORREAO && portoes.some(([, px, py, , vao]) => comprimento(x - px, y - py) <= vao / 2 + ATE_O_TORREAO)
  const pecas = m.pecas.filter((p) => !apertaUmDeLa(p)).map((p): PecaDoMuro => (portoes.includes(p) ? [TRECHO, p[1], p[2], p[3], p[4], p[5]] : p))
  return { ...m, pecas }
}

const NENHUM: ReadonlySet<string> = new Set()

/** Os portões que a zona oculta esconde: os da muralha que mora lá, e os de lá da que só passa. Saem da tela e não seguram: no lugar está o muro liso, ou nada. */
export function portoesNaZona(cidade: CidadeDoMapa | undefined, mora: Mora, escondido: Escondido): ReadonlySet<string> {
  if (cidade?.muralhas === undefined) return NENHUM
  const { grade, muralhas } = cidade
  return new Set(muralhas.flatMap((m) => {
    const todos = muralhaMoraLa(m, grade, mora)
    return m.portoes.filter(([, x, y]) => todos || escondido(meioDoPortao(x, y, grade))).map(([id]) => id)
  }))
}

const semPortoes = cortesPorLista<Wall>()

/** As paredes sem os portões da muralha: a camada dos telhados escondida leva a muralha, e eles vão com ela. Sem muralha, a própria lista. */
export function paredesSemPortoes(walls: Wall[], cidade: CidadeDoMapa | undefined): Wall[] {
  const portoes = new Set((cidade?.muralhas ?? []).flatMap((m) => m.portoes.map(([id]) => id)))
  return portoes.size === 0 ? walls : semPortoes(walls, [...portoes].join(), (lista) => lista.filter((w) => !portoes.has(w.id)))
}

/** Na borda do mapa e na sala secreta, peça por peça: do que está lá ela não vê nem o chão. */
function muralhaSemAsDeLa(m: MuralhaDoMapa, grade: number, mora: Mora): MuralhaDoMapa | null {
  const pecas = m.pecas.filter((p) => !casaMora(lugarDaPeca(p), grade, mora))
  if (pecas.length === m.pecas.length) return m
  return pecas.length === 0 ? null : { ...m, pecas }
}

const MAX_CORTES = 8
const cortadas = new WeakMap<CidadeDoMapa, Map<string, CidadeDoMapa>>()

/** `chave` diz qual é o escondido: a ficha andando não o muda, e a cidade cortada volta a MESMA. `ehZona`: a zona oculta, que deixa o campo. */
export function cidadeSemOQueMora(cidade: CidadeDoMapa, chave: string, mora: Mora, escondido: Escondido, ehZona = false): CidadeDoMapa {
  const cortes = cortadas.get(cidade) ?? new Map<string, CidadeDoMapa>()
  cortadas.set(cidade, cortes)
  const pronta = cortes.get(chave)
  if (pronta !== undefined) return pronta
  const { grade } = cidade
  const casas = cidade.casas.filter((c) => !casaMora(lugarDaCasa(c), grade, mora))
  const quintal = cidade.quintal.flatMap((b) => blocoSemOEscondido(b, grade, escondido, ehZona ? cidade.bairros : undefined) ?? [])
  const { muralhas } = cidade
  const muros = muralhas?.flatMap((m) => (ehZona ? muralhaComAZona(m, grade, mora, escondido) : muralhaSemAsDeLa(m, grade, mora)) ?? [])
  const mesmosMuros = muros === undefined || muralhas === undefined || (muros.length === muralhas.length && muros.every((m, i) => m === muralhas[i]))
  const nadaSaiu = mesmosMuros && casas.length === cidade.casas.length && quintal.length === cidade.quintal.length && quintal.every((b, i) => b === cidade.quintal[i])
  const cortada = nadaSaiu ? cidade : { ...cidade, casas, quintal, ...(mesmosMuros ? {} : { muralhas: muros }) }
  if (cortes.size >= MAX_CORTES) cortes.clear()
  cortes.set(chave, cortada)
  return cortada
}

export const dentroDasSalas = (salas: readonly Pick<Region, 'points'>[]): Escondido => (p) => salas.some((s) => s.points.length >= 3 && pointInRing(p, s.points))
export const moraPelaMaioria = (escondido: Escondido): Mora => (amostras) => mostly(amostras, escondido)

/** Sem as casas da sala secreta que continua fechada. */
export function cidadeSemAsDaSecreta(cidade: CidadeDoMapa, fechadas: readonly Region[]): CidadeDoMapa {
  if (fechadas.length === 0) return cidade
  const dentro = dentroDasSalas(fechadas)
  return cidadeSemOQueMora(cidade, `secreta:${chaveDosObjetos(fechadas)}`, moraPelaMaioria(dentro), dentro)
}

/** A caixa do bloco, em px do mundo; `null` = o id não é de bloco. */
export function caixaDoBloco(id: string, grade: number): { readonly minX: number; readonly minY: number; readonly maxX: number; readonly maxY: number } | null {
  const lugar = lugarDoBloco(id)
  if (lugar === null) return null
  const lado = LADO_DO_BLOCO * grade
  return { minX: lugar[0] * lado, minY: lugar[1] * lado, maxX: (lugar[0] + 1) * lado, maxY: (lugar[1] + 1) * lado }
}
