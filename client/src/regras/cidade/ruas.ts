/**
 * AS RUAS DA CIDADE (P30) são os Caminhos de sempre: peça de chão em corredor, com material. A casa nasce de frente para
 * a que o mestre puxou, e a que o bairro cria é um Caminho comum, que ele move, pinta ou apaga. Puro.
 */
import { pontosDoCorredor } from '../../lib/floorSdf'
import { pisoDe } from '../../lib/pisos'
import { buildCaminhoShape, comTerreno } from '../../lib/terrenoDoChao'
import type { FloorPiece, MapData } from '../../types/map'
import type { BairroDoMapa, CidadeDoMapa } from '../../types/mapa/cidade'
import { PRIMEIRA_CHAVE_DE_BECO } from './becos'
import { numeroDoTexto, type Ponto } from './contas'
import type { RuaDaCena } from './terreno'

const MATERIAL_DA_RUA = 'calcamento'
const MATERIAL_DO_BECO = 'terra-batida'
const BORDA_DA_RUA = 0.6

/** A forma e o material num texto curto: mudou, o mestre mexeu na rua e ela não se refaz mais com o bairro. */
export function assinaturaDaRua(peca: FloorPiece): string {
  if (peca.shape.kind !== 'corridor') return ''
  const forma = peca.shape.points.map((p) => `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.width)}`).join(';')
  return numeroDoTexto(`${peca.material ?? ''}|${peca.rotation ?? 0}|${forma}`).toString(36)
}

/** O Caminho que o bairro cria; `null` = curto demais para ser caminho. */
export function pecaDaRua(id: string, pontos: readonly Ponto[], largura: number, beco: boolean, grade: number): FloorPiece | null {
  const naTela = pontos.map(([x, y]) => ({ x: Math.round(x * grade * 10) / 10, y: Math.round(y * grade * 10) / 10 }))
  const shape = buildCaminhoShape(naTela, largura * grade, grade)
  if (shape === null) return null
  return comTerreno({ id, shape, op: 'add', modifiers: {} }, { material: beco ? MATERIAL_DO_BECO : MATERIAL_DA_RUA, larguraEmCasas: largura, borda: BORDA_DA_RUA, contaComoChao: false })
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

function linhaDaPeca(peca: FloorPiece, grade: number): { linha: Ponto[]; largura: number } | null {
  if (peca.shape.kind !== 'corridor') return null
  const pontos = pontosDoCorredor(peca.shape)
  if (pontos.length < 2) return null
  return { linha: pontos.map((p): Ponto => [p.x / grade, p.y / grade]), largura: Math.max(...pontos.map((p) => p.width)) / grade }
}

/** A rua que o bairro acabou de criar, com a mesma curva que a tela desenha. */
export function ruaDoBairro(peca: FloorPiece, chave: number, bairro: number, grade: number): RuaDaCena | null {
  const medida = linhaDaPeca(peca, grade)
  return medida === null ? null : { id: peca.id, chave, ...medida, bairro, intacta: true, beco: chave >= PRIMEIRA_CHAVE_DE_BECO }
}

/** Os Caminhos do térreo que servem de rua: corredor que soma chão, com material e à vista. */
export function ruasDoMapa(map: Pick<MapData, 'floor'>, bairros: readonly BairroDoMapa[], grade: number): RuaDaCena[] {
  const donos = new Map(bairros.flatMap((b) => b.ruasDele.map(([id, chave, assinatura]) => [id, { bairro: b.id, chave, assinatura }] as const)))
  const ruas: RuaDaCena[] = []
  for (const peca of map.floor) {
    if (peca.op !== 'add' || peca.material === undefined || peca.hidden === true || pisoDe(peca) !== 0) continue
    const medida = linhaDaPeca(peca, grade)
    if (medida === null) continue
    const dono = donos.get(peca.id)
    if (dono === undefined) {
      ruas.push({ id: peca.id, chave: numeroDoTexto(peca.id), ...medida, intacta: false, beco: false })
      continue
    }
    const intacta = assinaturaDaRua(peca) === dono.assinatura
    ruas.push({ id: peca.id, chave: dono.chave, ...medida, bairro: dono.bairro, intacta, beco: intacta && dono.chave >= PRIMEIRA_CHAVE_DE_BECO })
  }
  return ruas
}
