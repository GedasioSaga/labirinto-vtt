/**
 * A CIDADE SEM O QUE O MESTRE ESCONDE (P30): a mesma conta para a tela da jogadora e para o que a segura, senão a recusa do
 * passo contaria uma casa que ela não recebeu. A casa mora no lugar escondido pela maioria do meio e dos quatro cantos; a que
 * só encosta nele vai inteira, como a parede e a água. O CAMPO EM VOLTA (P45) é chão, e a zona oculta é chão para ela: a roça
 * aparada na beira da zona desenharia o lugar escondido. Pura, sem o recorte: o juiz do passo também a usa.
 */
import { LADO_DO_BLOCO, blocoCom, lerBlocoDoQuintal, lugarDoBloco, type PecaDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { dentroDoContorno } from '../../regras/cidade/contas'
import { cantosDoLugar, lugarDaCasa, type LugarDaCasa } from '../../regras/cidade/modelos'
import type { Region, RegionPoint } from '../../types/map'
import type { BlocoDoQuintal, CasaVista, CidadeDoMapa } from '../../types/mapa/cidade'
import { pointInRing } from '../floorContour'
import { mostly } from './amostras'
import { chaveDosObjetos } from './cortesDaZona'
import type { ReguaDaZona } from './moraNaZona'

export type Escondido = (p: RegionPoint) => boolean
/** Mora no lugar escondido? As amostras e, para a zona aberta com o pincel, o contorno. */
type Mora = ReguaDaZona['mora']

const noMundo = (cantos: readonly (readonly [number, number])[], grade: number): RegionPoint[] => cantos.map(([x, y]) => ({ x: x * grade, y: y * grade }))

export const lugarDaVista = ({ c: [x, y, giro, modelo] }: CasaVista): LugarDaCasa => ({ x, y, giro, modelo })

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
  const nadaSaiu = casas.length === cidade.casas.length && quintal.length === cidade.quintal.length && quintal.every((b, i) => b === cidade.quintal[i])
  const cortada = nadaSaiu ? cidade : { ...cidade, casas, quintal }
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
