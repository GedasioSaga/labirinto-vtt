/**
 * A CIDADE PARA O PINTOR (P30): do mapa do mestre ou do recorte da jogadora sai a mesma forma, só com o que se vê. O que
 * não mudou volta no MESMO objeto: é por ele que se sabe o que repintar.
 */
import { cantosDoLugar, tintaDaCasa } from '../../regras/cidade/modelos'
import { caixaDosPontos, type Caixa, type Ponto } from '../../regras/cidade/contas'
import { LADO_DO_BLOCO, lugarDoBloco } from '../../regras/cidade/blocoDoQuintal'
import { FOLGA_DA_PINTURA, type CenaDoPintor, type RuaNoPintor } from '../../texturas/cidade/pintor'
import { pontosDoCorredor } from '../../lib/floorSdf'
import type { FloorPiece, MapData } from '../../types/map'
import type { BlocoDoQuintal, CasaLeve, CasaVista } from '../../types/mapa/cidade'

export interface CidadeParaDesenhar extends CenaDoPintor {
  /** Px do mapa por casa da grade da cidade. */
  readonly grade: number
}

type NaTela = CasaVista['c']

const daCasa = new WeakMap<CasaLeve, NaTela>()

function naTela(casa: CasaLeve, tinta: number): NaTela {
  const antes = daCasa.get(casa)
  if (antes !== undefined && antes[5] === tinta) return antes
  const nova: NaTela = [casa[1], casa[2], casa[3], casa[4], casa[5], tinta]
  daCasa.set(casa, nova)
  return nova
}

const daPeca = new WeakMap<FloorPiece, { readonly grade: number; readonly rua: RuaNoPintor | null }>()

/** O Caminho com material, em casas da grade da cidade; `null` = a peça não é rua. */
function ruaDaPeca(peca: FloorPiece, grade: number): RuaNoPintor | null {
  const antes = daPeca.get(peca)
  if (antes !== undefined && antes.grade === grade) return antes.rua
  const { shape } = peca
  const rua = peca.op === 'add' && peca.material !== undefined && shape.kind === 'corridor'
    ? { linha: pontosDoCorredor(shape).map((p): Ponto => [p.x / grade, p.y / grade]), largura: Math.max(...shape.points.map((p) => p.width)) / grade, terra: peca.material === 'terra-batida' }
    : null
  daPeca.set(peca, { grade, rua })
  return rua
}

const ruasDoChao = (floor: readonly FloorPiece[], grade: number): RuaNoPintor[] =>
  floor.flatMap((p) => {
    if ((p.piso ?? 0) !== 0) return []
    const rua = ruaDaPeca(p, grade)
    return rua === null ? [] : [rua]
  })

type MapaDaCidade = Pick<MapData, 'grid' | 'floor' | 'cidade' | 'casasVistas' | 'quintalVisto' | 'gradeDasCasas'>

/** `null` = nenhuma casa nem quintal para desenhar. */
export function cidadeDoMapa(map: MapaDaCidade): CidadeParaDesenhar | null {
  const { cidade } = map
  if (cidade !== undefined) {
    // A casa aberta que o mestre cobriu de novo volta ao pintor como o telhado que ela era.
    const cobertas = (cidade.abertas ?? []).filter((a) => a.telhado === 'fechado').map((a) => a.c)
    const casas = cobertas.length === 0 ? cidade.casas : [...cidade.casas, ...cobertas]
    if (casas.length === 0 && cidade.quintal.length === 0) return null
    const paletas = new Map(cidade.bairros.map((b) => [b.id, b.paleta]))
    return { grade: cidade.grade, casas: casas.map((c) => naTela(c, tintaDaCasa(paletas.get(c[7]) ?? 'barro', c[6]))), quintal: cidade.quintal, ruas: ruasDoChao(map.floor, cidade.grade) }
  }
  const { casasVistas = [], quintalVisto = [] } = map
  if (casasVistas.length === 0 && quintalVisto.length === 0) return null
  const grade = map.gradeDasCasas ?? map.grid
  return { grade, casas: casasVistas.map((v) => v.c), quintal: quintalVisto, ruas: ruasDoChao(map.floor, grade) }
}

export const cantosNaTela = ([x, y, giro, modelo]: NaTela, folga = 0) => cantosDoLugar({ x, y, giro, modelo }, folga)

/** Tudo o que a cidade pinta, em casas; `null` = nada. */
export function caixaDaCidade({ casas, quintal }: CenaDoPintor): Caixa | null {
  const pontos = [...casas.flatMap((c) => cantosNaTela(c)), ...quintal.flatMap((b) => cantosDoBloco(b))]
  return pontos.length === 0 ? null : caixaDosPontos(pontos, FOLGA_DA_PINTURA)
}

function cantosDoBloco(bloco: BlocoDoQuintal): Ponto[] {
  const lugar = lugarDoBloco(bloco.id)
  if (lugar === null) return []
  const [x, y] = [lugar[0] * LADO_DO_BLOCO, lugar[1] * LADO_DO_BLOCO]
  return [[x, y], [x + LADO_DO_BLOCO, y + LADO_DO_BLOCO]]
}

/** De quantos em quantos pontos a rua vira uma caixa: a rua comprida inteira numa só repintaria a cidade toda. */
const PONTOS_POR_CAIXA = 8

function caixasDaRua({ linha, largura }: RuaNoPintor): Caixa[] {
  const caixas: Caixa[] = []
  for (let i = 0; i < linha.length - 1; i += PONTOS_POR_CAIXA) caixas.push(caixaDosPontos(linha.slice(i, i + PONTOS_POR_CAIXA + 1), largura / 2 + FOLGA_DA_PINTURA))
  return caixas
}

/** As caixas do que está numa lista e não na outra. O igual com outro objeto (chegou de novo pela rede) não conta. */
function diferentes<T>(antes: readonly T[], depois: readonly T[], chave: (v: T) => string, caixas: (v: T) => Caixa[]): Caixa[] {
  if (antes === depois) return []
  const [a, b] = [new Set(antes), new Set(depois)]
  const [sairam, chegaram] = [antes.filter((v) => !b.has(v)), depois.filter((v) => !a.has(v))]
  if (sairam.length === 0 && chegaram.length === 0) return []
  const [ka, kb] = [new Set(sairam.map(chave)), new Set(chegaram.map(chave))]
  return [...sairam.filter((v) => !kb.has(chave(v))), ...chegaram.filter((v) => !ka.has(chave(v)))].flatMap(caixas)
}

export interface CaixasMudadas {
  readonly telhado: readonly Caixa[]
  readonly quintal: readonly Caixa[]
}

/** Onde repintar entre duas cenas. A casa muda também o quintal: a terra em volta dela é pisada. */
export function caixasMudadas(antes: CenaDoPintor, depois: CenaDoPintor): CaixasMudadas {
  const casas = diferentes(antes.casas, depois.casas, (c) => c.join(), (c) => [caixaDosPontos(cantosNaTela(c), FOLGA_DA_PINTURA)])
  const quintal = diferentes(antes.quintal, depois.quintal, (b) => `${b.id}|${b.p}`, (b) => {
    const cantos = cantosDoBloco(b)
    return cantos.length === 0 ? [] : [caixaDosPontos(cantos, 5)]
  })
  const ruas = diferentes(antes.ruas, depois.ruas, (r) => `${r.largura}|${String(r.terra)}|${r.linha.join()}`, caixasDaRua)
  return { telhado: casas, quintal: [...casas, ...quintal, ...ruas] }
}
