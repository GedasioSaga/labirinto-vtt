/**
 * AS PEÇAS DAS BORDAS VIVAS (22/12/2026, itens 6 e 7): capim, pedra, folha e sujeira que nascem na beira dos chãos, na água
 * e no pé da parede. Pura.
 *
 * A conta é por BLOCO de 8 x 8 casas e fica guardada: o bloco só é refeito quando muda alguma coisa a menos de
 * `ALCANCE_DO_BLOCO` casas dele. Arrastar uma parede refaz os blocos em volta dela; o resto do mapa nem é olhado.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { BlocoDeBordas } from '../../types/mapa/bordas'
import { ALCANCE_DO_BLOCO, plantarBeira, receitaDaBeira, type ReceitaDaBeira, type ReceitaDaEscolha } from './beira'
import { CASAS_DO_BLOCO, gravarBloco, lerBloco, BYTES_DA_PECA, PECAS_POR_PISO } from './bloco'
import { temMatoProprio } from './escolhaDoMato'
import { forcaDaParte, SEMENTE_MAXIMA } from './limites'
import type { CaixaDaForma } from './formas'
import { itensDoMapa, medirVizinhanca, pertoDoBloco, type ItensDoMapa } from './vizinhanca'

export { CASAS_DO_BLOCO, gravarBloco, lerBloco }
export { TIPOS_DE_PECA, type PecaDaBorda, type TipoDePeca } from './tipos'

/** O que a conta olha. Objetos e carimbos ficam de fora: arrastar móvel não pode refazer o mato. */
export type MapaDasBordas = Pick<MapData, 'id' | 'width' | 'height' | 'grid' | 'bordas' | 'floor' | 'texturas' | 'regions' | 'drawings' | 'walls' | 'aguas' | 'stairs' | 'penhascos'>

const NENHUMA: readonly BlocoDeBordas[] = []
/** Quantas listas prontas ficam guardadas: cada piso à vista, a imagem exportada e a miniatura. */
const LISTAS_GUARDADAS = 8
/** Quantas versões de um mesmo bloco: a do mestre, a da mesa, e a do outro piso. */
const VERSOES_DO_BLOCO = 4
const BLOCOS_GUARDADOS = 3000

interface ListaPronta {
  readonly chaves: readonly unknown[]
  readonly blocos: readonly BlocoDeBordas[]
}

interface VersaoDoBloco {
  readonly sinais: readonly unknown[]
  readonly bloco: BlocoDeBordas | null
}

/** O ponto da beira que chamou cada peça do bloco, na ordem delas. Não vai na rede: é por ele que o recorte sabe o que não mandar. */
const beiras = new WeakMap<BlocoDeBordas, readonly RegionPoint[]>()

export function beirasDoBloco(bloco: BlocoDeBordas): readonly RegionPoint[] {
  return beiras.get(bloco) ?? []
}

const listas: ListaPronta[] = []
const porBloco = new Map<string, VersaoDoBloco[]>()

function iguais(a: readonly unknown[], b: readonly unknown[]): boolean {
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
}

/** A semente do mapa: a que o mestre sorteou, ou a que sai do id dele. */
export function sementeDasBordas(map: Pick<MapaDasBordas, 'id' | 'bordas'>): number {
  if (map.bordas?.semente !== undefined) return map.bordas.semente
  let h = 2166136261
  for (let i = 0; i < map.id.length; i += 1) h = Math.imul(h ^ map.id.charCodeAt(i), 16777619)
  return (h >>> 0) % SEMENTE_MAXIMA
}

const textoDaReceita = (r: ReceitaDaBeira | null): string => (r === null ? 'nada' : `${r.semente}|${r.forca}|${r.familias.join()}`)

/** A receita de cada escolha, a da cena inclusive. As que dizem o mesmo viram uma só. */
function receitasDaCena({ beira }: NonNullable<MapaDasBordas['bordas']>, semente: number): ReceitaDaEscolha {
  const prontas = new Map<Parameters<ReceitaDaEscolha>[0], ReceitaDaBeira | null>()
  const porTexto = new Map<string, ReceitaDaBeira | null>()
  return (escolha) => {
    const pronta = prontas.get(escolha)
    if (pronta !== undefined) return pronta
    const mato = escolha ?? beira
    const nova = receitaDaBeira(mato, forcaDaParte(mato), escolha?.semente ?? semente)
    const texto = textoDaReceita(nova)
    const receita = porTexto.get(texto) ?? nova
    porTexto.set(texto, receita)
    prontas.set(escolha, receita)
    return receita
  }
}

interface ReceitaDoMapa {
  readonly receitaDe: ReceitaDaEscolha
  readonly receitaEmTexto: string
}

/** O que este mapa planta. `null` = nada nasce nele. */
function receitaDoMapa(map: MapaDasBordas): ReceitaDoMapa | null {
  const { width, height, grid, bordas } = map
  // A chave da cena liga e desliga tudo: a escolha de cada beira fica guardada, esperando.
  if (bordas?.beira?.ligado !== true || !(grid > 0)) return null
  const semente = sementeDasBordas(map)
  const receitaDe = receitasDaCena(bordas, semente)
  if (receitaDe(undefined) === null && !temMatoProprio(map)) return null
  const receitaEmTexto = `${semente}|${textoDaReceita(receitaDe(undefined))}|${textoDaReceita(receitaDe(bordas.pintada))}|${width}|${height}|${grid}`
  return { receitaDe, receitaEmTexto }
}

const caixaDoBloco = (coluna: number, linha: number, grid: number): CaixaDaForma => {
  const lado = CASAS_DO_BLOCO * grid
  return { minX: coluna * lado, minY: linha * lado, maxX: (coluna + 1) * lado, maxY: (linha + 1) * lado }
}

/** Um bloco do mapa, do guardado ou plantado agora (`novo`). */
function umBloco(map: MapaDasBordas, { receitaDe, receitaEmTexto }: ReceitaDoMapa, itens: ItensDoMapa, coluna: number, linha: number): { readonly bloco: BlocoDeBordas | null; readonly novo: boolean } {
  const { width, height, grid } = map
  const caixa = caixaDoBloco(coluna, linha, grid)
  const alcance = ALCANCE_DO_BLOCO * grid
  const perto = pertoDoBloco(itens, caixa, alcance)
  if (!perto.temBeira) return { bloco: null, novo: false }
  const chave = `${coluna},${linha}|${receitaEmTexto}`
  const versoes = porBloco.get(chave) ?? []
  const pronta = versoes.find((v) => iguais(v.sinais, perto.sinais))
  if (pronta !== undefined) return { bloco: pronta.bloco, novo: false }
  const plantadas = plantarBeira({ coluna, linha, grid, largura: width * grid, altura: height * grid }, receitaDe, medirVizinhanca(perto, caixa, alcance))
  const bloco = plantadas.length === 0 ? null : gravarBloco(coluna, linha, plantadas.map((p) => p.peca), grid)
  if (bloco !== null) beiras.set(bloco, plantadas.map((p) => p.beira))
  if (porBloco.size >= BLOCOS_GUARDADOS) porBloco.clear()
  porBloco.set(chave, [...versoes.slice(1 - VERSOES_DO_BLOCO), { sinais: perto.sinais, bloco }])
  return { bloco, novo: true }
}

/** Os itens deste mapa, lidos uma vez: quem pergunta o que ainda tem beira e a conta leem os mesmos. */
const doMapa = new WeakMap<MapaDasBordas, ItensDoMapa>()
function itensGuardados(map: MapaDasBordas): ItensDoMapa {
  const itens = doMapa.get(map) ?? itensDoMapa(map)
  doMapa.set(map, itens)
  return itens
}

/**
 * Os blocos que ainda têm beira por perto: o mato de um lugar que saiu dali não espera a conta do mapa inteiro para sumir. Não planta nada. Nenhum
 * saiu: a mesma lista.
 */
export function osQueAindaTemBeira(map: MapaDasBordas, blocos: readonly BlocoDeBordas[]): readonly BlocoDeBordas[] {
  if (blocos.length === 0) return blocos
  if (receitaDoMapa(map) === null) return NENHUMA
  const itens = itensGuardados(map)
  const ficam = blocos.filter(({ id }) => {
    const [coluna, linha] = id.split(',').map(Number)
    return pertoDoBloco(itens, caixaDoBloco(coluna, linha, map.grid), ALCANCE_DO_BLOCO * map.grid).temBeira
  })
  return ficam.length === blocos.length ? blocos : ficam
}

/** As peças do piso, em blocos. Mesmas referências = o mesmo resultado, sem conta. */
export function pecasDasBordas(map: MapaDasBordas): readonly BlocoDeBordas[] {
  const conta = contaDasBordas(map)
  for (;;) {
    const passo = conta.next()
    if (passo.done === true) return passo.value
  }
}

/**
 * A mesma conta, parando depois de cada bloco que precisou ser feito: o editor a anda em fatias, e o mapa grande que abre
 * não trava a tela. Largada no meio, o que já foi feito fica guardado.
 */
export function* contaDasBordas(map: MapaDasBordas): Generator<void, readonly BlocoDeBordas[], void> {
  const receita = receitaDoMapa(map)
  if (receita === null) return NENHUMA
  const { width, height } = map
  const chaves = [receita.receitaEmTexto, map.floor, map.texturas, map.regions, map.drawings, map.walls, map.aguas, map.stairs, map.penhascos]
  const guardada = listas.findIndex((l) => iguais(l.chaves, chaves))
  if (guardada >= 0) {
    const [lista] = listas.splice(guardada, 1)
    listas.push(lista)
    return lista.blocos
  }

  const itens = itensGuardados(map)
  const blocos: BlocoDeBordas[] = []
  let quantas = 0
  for (let linha = 0; linha * CASAS_DO_BLOCO < height; linha += 1) {
    for (let coluna = 0; coluna * CASAS_DO_BLOCO < width; coluna += 1) {
      const { bloco, novo } = umBloco(map, receita, itens, coluna, linha)
      if (novo) yield
      if (bloco === null) continue
      quantas += quantasNoBloco(bloco)
      if (quantas > PECAS_POR_PISO) break
      blocos.push(bloco)
    }
  }
  listas.push({ chaves, blocos })
  if (listas.length > LISTAS_GUARDADAS) listas.shift()
  return blocos
}

/** Os blocos que a mesa já pediu de cada mapa: ela pergunta de novo a cada passo de cada jogadora. */
const pedidos = new WeakMap<MapaDasBordas, { readonly itens: ItensDoMapa; readonly prontos: Map<string, BlocoDeBordas | null> }>()
/** O centro da peça passa até isto do bloco dela, em casas (`bloco.ts`). */
const FORA_DO_BLOCO = 1

/**
 * Só os blocos em que `vai` diz que pode haver peça para mandar. A mesa paga pelo que as jogadoras conhecem: a conta do mapa
 * inteiro, feita de uma vez, parava a tela do mestre por segundos quando uma cidade grande mudava (29/12/2026).
 */
export function pecasDosBlocos(map: MapaDasBordas, vai: (caixa: CaixaDaForma) => boolean): readonly BlocoDeBordas[] {
  const receita = receitaDoMapa(map)
  if (receita === null) return NENHUMA
  const { width, height, grid } = map
  const { itens, prontos } = pedidos.get(map) ?? { itens: itensDoMapa(map), prontos: new Map<string, BlocoDeBordas | null>() }
  pedidos.set(map, { itens, prontos })
  const folga = FORA_DO_BLOCO * grid
  const blocos: BlocoDeBordas[] = []
  let quantas = 0
  for (let linha = 0; linha * CASAS_DO_BLOCO < height; linha += 1) {
    for (let coluna = 0; coluna * CASAS_DO_BLOCO < width; coluna += 1) {
      const id = `${coluna},${linha}`
      const pronto = prontos.get(id)
      if (pronto === null) continue
      const { minX, minY, maxX, maxY } = caixaDoBloco(coluna, linha, grid)
      if (!vai({ minX: minX - folga, minY: minY - folga, maxX: maxX + folga, maxY: maxY + folga })) continue
      const bloco = pronto ?? umBloco(map, receita, itens, coluna, linha).bloco
      prontos.set(id, bloco)
      if (bloco === null) continue
      quantas += quantasNoBloco(bloco)
      if (quantas > PECAS_POR_PISO) return blocos
      blocos.push(bloco)
    }
  }
  return blocos
}

/**
 * As peças da imagem exportada e da miniatura. As duas saem sem água nenhuma, porque a do mestre tem a secreta: o mato em
 * volta de um rio que a imagem não mostra o desenharia, e o do rio secreto o contaria aos jogadores.
 */
export function pecasDaImagem(map: MapaDasBordas): readonly BlocoDeBordas[] {
  return pecasDasBordas(semAguas(map))
}

/** A mesma conta, para andar em fatias (`contaDasBordas`). */
export const contaDaImagem = (map: MapaDasBordas): ReturnType<typeof contaDasBordas> => contaDasBordas(semAguas(map))

const semAguas = (map: MapaDasBordas): MapaDasBordas => ({ ...map, aguas: undefined })

/** Quantas peças há no bloco, sem abri-lo: 4 letras do texto são 3 bytes. */
export function quantasNoBloco({ p }: BlocoDeBordas): number {
  const enchimento = p.endsWith('==') ? 2 : p.endsWith('=') ? 1 : 0
  return ((p.length / 4) * 3 - enchimento) / BYTES_DA_PECA
}
