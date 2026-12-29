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
import { itensDoMapa, medirVizinhanca, pertoDoBloco } from './vizinhanca'

export { CASAS_DO_BLOCO, gravarBloco, lerBloco }
export { TIPOS_DE_PECA, type PecaDaBorda, type TipoDePeca } from './tipos'

/** O que a conta olha. Objetos e carimbos ficam de fora: arrastar móvel não pode refazer o mato. */
export type MapaDasBordas = Pick<MapData, 'id' | 'width' | 'height' | 'grid' | 'bordas' | 'floor' | 'texturas' | 'regions' | 'drawings' | 'walls' | 'aguas' | 'stairs' | 'penhascos'>

const NENHUMA: readonly BlocoDeBordas[] = []
/** Quantas listas prontas ficam guardadas: cada piso à vista, no mestre e no recorte da mesa. */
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
  const { width, height, grid, bordas } = map
  // A chave da cena liga e desliga tudo: a escolha de cada beira fica guardada, esperando.
  if (bordas?.beira?.ligado !== true || !(grid > 0)) return NENHUMA
  const semente = sementeDasBordas(map)
  const receitaDe = receitasDaCena(bordas, semente)
  if (receitaDe(undefined) === null && !temMatoProprio(map)) return NENHUMA
  const receitaEmTexto = `${semente}|${textoDaReceita(receitaDe(undefined))}|${textoDaReceita(receitaDe(bordas.pintada))}|${width}|${height}|${grid}`
  const chaves = [receitaEmTexto, map.floor, map.texturas, map.regions, map.drawings, map.walls, map.aguas, map.stairs, map.penhascos]
  const guardada = listas.findIndex((l) => iguais(l.chaves, chaves))
  if (guardada >= 0) {
    const [lista] = listas.splice(guardada, 1)
    listas.push(lista)
    return lista.blocos
  }

  const itens = itensDoMapa(map)
  const lugar = { grid, largura: width * grid, altura: height * grid }
  const lado = CASAS_DO_BLOCO * grid
  const alcance = ALCANCE_DO_BLOCO * grid
  const blocos: BlocoDeBordas[] = []
  let quantas = 0
  for (let linha = 0; linha * CASAS_DO_BLOCO < height; linha += 1) {
    for (let coluna = 0; coluna * CASAS_DO_BLOCO < width; coluna += 1) {
      const caixa = { minX: coluna * lado, minY: linha * lado, maxX: (coluna + 1) * lado, maxY: (linha + 1) * lado }
      const perto = pertoDoBloco(itens, caixa, alcance)
      if (!perto.temBeira) continue
      const chave = `${coluna},${linha}|${receitaEmTexto}`
      const versoes = porBloco.get(chave) ?? []
      let versao = versoes.find((v) => iguais(v.sinais, perto.sinais))
      if (versao === undefined) {
        const plantadas = plantarBeira({ coluna, linha, ...lugar }, receitaDe, medirVizinhanca(perto, caixa, alcance))
        const bloco = plantadas.length === 0 ? null : gravarBloco(coluna, linha, plantadas.map((p) => p.peca), grid)
        if (bloco !== null) beiras.set(bloco, plantadas.map((p) => p.beira))
        versao = { sinais: perto.sinais, bloco }
        if (porBloco.size >= BLOCOS_GUARDADOS) porBloco.clear()
        porBloco.set(chave, [...versoes.slice(1 - VERSOES_DO_BLOCO), versao])
        yield
      }
      if (versao.bloco === null) continue
      quantas += quantasNoBloco(versao.bloco)
      if (quantas > PECAS_POR_PISO) break
      blocos.push(versao.bloco)
    }
  }
  listas.push({ chaves, blocos })
  if (listas.length > LISTAS_GUARDADAS) listas.shift()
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
