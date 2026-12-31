/**
 * AS RUAS DA CIDADE (P30) são os Caminhos de sempre: peça de chão em corredor, com material. A casa nasce de frente para
 * a que o mestre puxou, e a que o bairro cria é um Caminho comum, que ele move, pinta ou apaga. Puro.
 */
import { pontosDoCorredor } from '../../lib/floorSdf'
import { pisoDe } from '../../lib/pisos'
import { buildCaminhoShape, comTerreno } from '../../lib/terrenoDoChao'
import type { FloorPiece, FloorShape, MapData } from '../../types/map'
import type { BairroDoMapa, CidadeDoMapa } from '../../types/mapa/cidade'
import type { ObraDaRua } from '../../types/mapa/cidadeDoMar'
import { ehBeira } from './mar/obraDaRua'
import type { LugarNoMapa } from '../../types/mapa/lugares'
import { PRIMEIRA_CHAVE_DE_BECO } from './becos'
import { caixaDosPontos, numeroDoTexto, type Caixa, type Ponto } from './contas'
import type { RuaDaCena } from './terreno'

/** O chão da rua que o bairro cria e da que o mestre puxa sem escolher outro. */
export const MATERIAL_DA_RUA = 'paralelepipedo'
export const MATERIAL_DO_BECO = 'terra-batida'
export const BORDA_DA_RUA = 0.6
/** Os chãos que o pintor da cidade sabe calçar. A rua que o mestre pinta com outro volta a ser um Caminho do terreno. */
export const CHAOS_DA_RUA = ['terra-batida', 'cascalho', 'paralelepipedo', 'lajotas'] as const
export type ChaoDaRua = (typeof CHAOS_DA_RUA)[number]

/** O que o mestre escolheu para a rua na água. Os trechos não contam: quem os muda é o mar. */
const escolhaNaAgua = ({ feitio, travessia }: ObraDaRua): string => `|${feitio ?? ''}|${travessia ?? ''}`

/** A forma e o material num texto curto: mudou, o mestre mexeu na rua e ela não se refaz mais com o bairro. */
export function assinaturaDaRua(peca: FloorPiece): string {
  if (peca.shape.kind !== 'corridor') return ''
  const forma = peca.shape.points.map((p) => `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.width)}`).join(';')
  return numeroDoTexto(`${peca.material ?? ''}|${peca.rotation ?? 0}|${forma}${peca.obra === undefined ? '' : escolhaNaAgua(peca.obra)}`).toString(36)
}

/**
 * O id da rua que o bairro faz: a semente dele e um número livre. Só o número repetiria na cidade seguinte (outra cidade, o desfazer), e
 * a rua que a jogadora lembra da antiga trocaria de lugar na lista dela conforme existisse ou não uma de mesmo número na nova.
 */
export function idDaRuaDoBairro(semente: number, proximo: number, ocupados: ReadonlySet<string>): { readonly id: string; readonly numero: number } {
  for (let numero = proximo; ; numero += 1) {
    const id = `cidade-rua-${semente.toString(36)}-${numero}`
    if (!ocupados.has(id)) return { id, numero }
  }
}

/** O Caminho desta rua; `null` = curto demais para ser caminho. `reta` = de quina a quina, sem curva: o cais é obra de pedreiro. */
export function pecaDaRua(id: string, pontos: readonly Ponto[], largura: number, material: string, grade: number, reta = false): FloorPiece | null {
  const naTela = pontos.map(([x, y]) => ({ x: Math.round(x * grade * 10) / 10, y: Math.round(y * grade * 10) / 10 }))
  const shape: FloorShape | null = reta && naTela.length > 1 ? { kind: 'corridor', points: naTela.map((p) => ({ ...p, width: largura * grade })) } : buildCaminhoShape(naTela, largura * grade, grade)
  if (shape === null) return null
  return { ...comTerreno({ id, shape, op: 'add', modifiers: {} }, { material, larguraEmCasas: largura, borda: BORDA_DA_RUA, contaComoChao: false }), rua: true }
}

/**
 * O chão da rua que o pintor da cidade desenha; `null` = a peça é do terreno, como todo Caminho de antes. O Paralelepípedo
 * só existe como rua: vale também para o Caminho. A largura que muda no meio e a peça girada ficam com o terreno.
 */
export function chaoDaRuaPintada(peca: FloorPiece): ChaoDaRua | null {
  const chao = CHAOS_DA_RUA.find((c) => c === peca.material)
  if (chao === undefined || (peca.rua !== true && chao !== MATERIAL_DA_RUA) || !serveDeRua(peca)) return null
  if (peca.shape.kind !== 'corridor' || (peca.rotation ?? 0) !== 0 || peca.modifiers.noise !== undefined || (peca.modifiers.grow ?? 0) !== 0) return null
  const [primeiro, ...resto] = peca.shape.points
  return resto.length > 0 && resto.every((p) => Math.abs(p.width - primeiro.width) < 0.5) ? chao : null
}

const semRuas = new WeakMap<FloorPiece[], FloorPiece[]>()

/** O chão que o terreno pinta: tudo menos as ruas do pintor da cidade. A mesma lista devolve a mesma referência. */
export function semAsRuasPintadas(floor: FloorPiece[]): FloorPiece[] {
  let resto = semRuas.get(floor)
  if (resto === undefined) {
    resto = floor.filter((p) => chaoDaRuaPintada(p) === null && !ehBeira(p.obra?.feitio))
    if (resto.length === floor.length) resto = floor
    semRuas.set(floor, resto)
  }
  return resto
}

const dosBairros = new WeakMap<CidadeDoMapa, ReadonlySet<string>>()

/** Os Caminhos que os bairros criaram, pelo id. Guardado pela cidade: a mesma cidade devolve o mesmo conjunto. */
export function ruasDosBairros(cidade: CidadeDoMapa): ReadonlySet<string> {
  let ruas = dosBairros.get(cidade)
  if (ruas === undefined) {
    ruas = new Set(cidade.bairros.flatMap((b) => b.ruasDele.map(([id]) => id)))
    dosBairros.set(cidade, ruas)
  }
  return ruas
}

interface LinhaDaPeca {
  readonly linha: readonly Ponto[]
  readonly largura: number
}

const linhas = new WeakMap<FloorPiece, { readonly grade: number; readonly medida: LinhaDaPeca | null }>()

/** Guardada pela peça: a cidade de 10.000 casas tem duas mil ruas, e cada gesto lê todas. */
function linhaDaPeca(peca: FloorPiece, grade: number): LinhaDaPeca | null {
  const pronta = linhas.get(peca)
  if (pronta !== undefined && pronta.grade === grade) return pronta.medida
  const medida = medirAPeca(peca, grade)
  linhas.set(peca, { grade, medida })
  return medida
}

function medirAPeca(peca: FloorPiece, grade: number): LinhaDaPeca | null {
  if (peca.shape.kind !== 'corridor') return null
  const pontos = pontosDoCorredor(peca.shape)
  if (pontos.length < 2) return null
  return { linha: pontos.map((p): Ponto => [p.x / grade, p.y / grade]), largura: Math.max(...pontos.map((p) => p.width)) / grade }
}

/** A rua que o bairro acabou de criar, com a mesma curva que a tela desenha. */
export function ruaDoBairro(peca: FloorPiece, chave: number, bairro: number, grade: number): RuaDaCena | null {
  const medida = linhaDaPeca(peca, grade)
  return medida === null ? null : { id: peca.id, chave, ...medida, bairro, intacta: true, beco: chave >= PRIMEIRA_CHAVE_DE_BECO, ...comObra(peca) }
}

/** Um Caminho que não é de bairro nenhum. */
export function ruaDoMestre(peca: FloorPiece, grade: number): RuaDaCena | null {
  const medida = linhaDaPeca(peca, grade)
  return medida === null ? null : { id: peca.id, chave: numeroDoTexto(peca.id), ...medida, intacta: false, beco: false, ...comObra(peca) }
}
const comObra = ({ obra, largo }: Pick<FloorPiece, 'obra' | 'largo'>): Pick<RuaDaCena, 'obra' | 'largo'> => ({ ...(obra === undefined ? {} : { obra }), ...(largo === undefined ? {} : { largo }) })

/** O Caminho serve de rua: corredor do térreo que soma chão, com material e à vista. */
export const serveDeRua = (peca: FloorPiece): boolean => peca.op === 'add' && !ehBeira(peca.obra?.feitio) && peca.material !== undefined && peca.hidden !== true && peca.shape.kind === 'corridor' && pisoDe(peca) === 0

const SEM_LUGARES: LugarNoMapa[] = []
const dosLugares = new WeakMap<readonly LugarNoMapa[], ReadonlySet<string>>()

/** O chão que os lugares prontos puseram: a alameda do parque é dele, e não uma rua a que as casas dão a frente. */
export function chaoDosLugares({ lugares = SEM_LUGARES }: Pick<MapData, 'lugares'>): ReadonlySet<string> {
  let ids = dosLugares.get(lugares)
  if (ids === undefined) {
    ids = new Set(lugares.flatMap((l) => l.pecas.flatMap((p) => (p.tipo === 'chao' ? [p.id] : []))))
    dosLugares.set(lugares, ids)
  }
  return ids
}

interface RuaComCaixa {
  readonly rua: RuaDaCena
  readonly caixa: Caixa
}

const ruasPorChao = new WeakMap<readonly FloorPiece[], { readonly cidade: MapData['cidade']; readonly grade: number; readonly ruas: readonly RuaComCaixa[] }>()

/** As ruas do térreo com a caixa de cada uma, prontas para o mouse que passeia por cima delas. */
export function ruasDaTela(map: Pick<MapData, 'floor' | 'cidade' | 'grid' | 'lugares'>): readonly RuaComCaixa[] {
  const grade = map.cidade?.grade ?? map.grid
  const antes = ruasPorChao.get(map.floor)
  if (antes !== undefined && antes.cidade === map.cidade && antes.grade === grade) return antes.ruas
  const ruas = ruasDoMapa(map, map.cidade?.bairros ?? [], grade).map((rua) => ({ rua, caixa: caixaDosPontos(rua.linha, rua.largura / 2) }))
  ruasPorChao.set(map.floor, { cidade: map.cidade, grade, ruas })
  return ruas
}

export const ruaDaCidade = (map: Pick<MapData, 'floor' | 'cidade' | 'grid' | 'lugares'>, id: string): RuaDaCena | undefined => ruasDaTela(map).find(({ rua }) => rua.id === id)?.rua

/** Os Caminhos do térreo que servem de rua. */
export function ruasDoMapa(map: Pick<MapData, 'floor' | 'lugares'>, bairros: readonly BairroDoMapa[], grade: number): RuaDaCena[] {
  const donos = new Map(bairros.flatMap((b) => b.ruasDele.map(([id, chave, assinatura]) => [id, { bairro: b.id, chave, assinatura }] as const)))
  const doLugar = chaoDosLugares(map)
  const ruas: RuaDaCena[] = []
  for (const peca of map.floor) {
    if (!serveDeRua(peca) || doLugar.has(peca.id)) continue
    const rua = ruaDoMestre(peca, grade)
    if (rua === null) continue
    const dono = donos.get(peca.id)
    if (dono === undefined) {
      ruas.push(peca.rua === true ? rua : { ...rua, doMestre: true })
      continue
    }
    const intacta = assinaturaDaRua(peca) === dono.assinatura
    ruas.push({ ...rua, chave: dono.chave, bairro: dono.bairro, intacta, beco: intacta && dono.chave >= PRIMEIRA_CHAVE_DE_BECO })
  }
  return ruas
}
