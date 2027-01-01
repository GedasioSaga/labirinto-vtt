/**
 * A PILHA DO CHÃO (P78): o que cobre cada ponto do térreo, na ordem em que o mapa se desenha (`lib/pinturaDeCima.ts`). De cima para baixo: o
 * que foi posto no cavado, o piso da caverna, a pintura e a peça de Chão que vieram por último, o Chão com material, a pintura de antes dele
 * e a grama do mapa. Quem pergunta é o filtro das plantas (`noCavado.ts`) e o chão da mão (`regras/construtor/chaoNaMao.ts`). Em casas da
 * cidade. Pura.
 */
import { formaDoBalde } from '../../../lib/baldeDeTextura'
import { pieceBounds, pieceDistance } from '../../../lib/floorSdf'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import { temMaterial } from '../../../lib/terrenoDoChao'
import type { FloorPiece, MapData, PinceladaDeTextura } from '../../../types/map'
import { classeDoChao, ehTintaDeLuz, type ClasseDoChao } from '../../bordas/tabelas'
import { areaDoContorno, caixaDosPontos, dentroDoContorno, distanciaAoTrecho, type Caixa, type Ponto } from '../contas'

export type MapaDaPilha = Pick<MapData, 'grid' | 'width' | 'height'> & Partial<Pick<MapData, 'regions' | 'drawings' | 'texturas' | 'floor'>>

interface NoChao {
  readonly caixa: Caixa
  readonly dentro: (x: number, y: number) => boolean
  /** Por cima do piso da caverna. */
  readonly alta: boolean
}
/** Uma pincelada, um balde ou a borracha. */
export interface Tinta extends NoChao {
  /** A planta some debaixo dela. Falso = é mato pintado. `null` = não se sabe o que ela é, ou ela é o fundo da cena: vale o que está embaixo. */
  readonly abre: boolean | null
  /** A borracha: o que se pintou antes dela não está mais aqui. */
  readonly apaga: boolean
  /** 0 = a de antes do Chão com material, que fica embaixo dele. */
  readonly demao: number
}
/** Uma peça de Chão com material, ou o buraco que tira as de antes dela. */
export interface PecaDaPilha extends NoChao {
  readonly nivel: number
  readonly fura: boolean
}

/** Mais fraca que isto, a pintura é um véu: quem se vê é o chão de baixo. */
const FORCA_QUE_COBRE = 0.5
/** O balde que forra mais que isto do mapa é o fundo da cena, e não um pedaço de terra. */
const PARTE_DO_FUNDO = 0.5
const COM_MATO: ReadonlySet<ClasseDoChao> = new Set<ClasseDoChao>(['grama', 'mata', 'seca', 'neve', 'pantano'])
function abreOChao(textura: string, forca: number): boolean | null {
  if (forca < FORCA_QUE_COBRE || textura.startsWith('importada:')) return null
  const classe = classeDoChao(textura)
  return !(textura.endsWith('-em-volta') || (classe !== null && COM_MATO.has(classe)))
}

const SEM_LUGAR = { alta: false, demao: 0 }
/** `null` = não muda o que se vê no chão: a sala, a luz pintada, a borracha fraca. */
function criarTinta(p: PinceladaDeTextura, map: MapaDaPilha, grade: number): Tinta | null {
  if (p.tipo === 'sala') return null
  const apaga = p.tipo === 'borracha' || p.tipo === 'esvaziar'
  const daPintura = p.tipo === 'pincel' || p.tipo === 'balde' ? { abre: abreOChao(p.textura, p.forca), alta: p.naCaverna === true, demao: p.sobreOChao ?? 0 } : { abre: false, ...SEM_LUGAR }
  if ((p.tipo === 'pincel' || p.tipo === 'balde') && ehTintaDeLuz(p.textura)) return null
  if (p.tipo === 'pincel' || p.tipo === 'borracha') {
    if (p.pontos.length === 0 || (apaga && p.forca < FORCA_QUE_COBRE)) return null
    const linha = p.pontos.map(({ x, y }): Ponto => [x / grade, y / grade])
    const raio = p.raio / grade
    return { ...daPintura, apaga, caixa: caixaDosPontos(linha, raio), dentro: (x, y) => linha.some(([bx, by], i) => distanciaAoTrecho(x, y, ...linha[Math.max(0, i - 1)], bx, by) <= raio) }
  }
  const forma = formaDoBalde(p.alvo, map.regions ?? [], map.drawings ?? [])
  if (forma === null) return null
  const contorno = forma.contorno.map(({ x, y }): Ponto => [x / grade, y / grade])
  const ehFundo = areaDoContorno(contorno) > (map.width * map.height * map.grid * map.grid * PARTE_DO_FUNDO) / (grade * grade)
  return { ...daPintura, ...(ehFundo && !apaga ? { abre: null } : {}), apaga, caixa: caixaDosPontos(contorno), dentro: (x, y) => dentroDoContorno(contorno, x, y) }
}

interface TintaGuardada {
  readonly grade: number
  readonly regions: MapaDaPilha['regions']
  readonly drawings: MapaDaPilha['drawings']
  readonly tinta: Tinta | null
}
const daPincelada = new WeakMap<PinceladaDeTextura, TintaGuardada>()
/** A MESMA tinta enquanto a pincelada for a mesma: pintar num canto não refaz as plantas do outro. */
function tintaDe(p: PinceladaDeTextura, map: MapaDaPilha, grade: number): Tinta | null {
  const porForma = (p.tipo === 'balde' || p.tipo === 'esvaziar') && p.alvo.tipo !== 'area'
  const [regions, drawings] = [porForma ? map.regions : undefined, porForma ? map.drawings : undefined]
  const antes = daPincelada.get(p)
  if (antes !== undefined && antes.grade === grade && antes.regions === regions && antes.drawings === drawings) return antes.tinta
  const tinta = criarTinta(p, map, grade)
  daPincelada.set(p, { grade, regions, drawings, tinta })
  return tinta
}
/** A pintura do térreo, a última primeiro. */
export const tintasDoChao = (map: MapaDaPilha, grade: number): readonly Tinta[] =>
  (map.texturas ?? []).flatMap((p) => (pisoDe(p) === 0 ? (tintaDe(p, map, grade) ?? []) : [])).reverse()

const daPeca = new WeakMap<FloorPiece, { readonly grade: number; readonly pronta: PecaDaPilha }>()
function pecaDaPilha(peca: FloorPiece, grade: number): PecaDaPilha {
  const antes = daPeca.get(peca)
  if (antes !== undefined && antes.grade === grade) return antes.pronta
  const { minX, minY, maxX, maxY } = pieceBounds(peca)
  const pronta: PecaDaPilha = {
    caixa: [minX / grade, minY / grade, maxX / grade, maxY / grade], dentro: (x, y) => pieceDistance(peca, x * grade, y * grade) <= 0,
    alta: peca.naCaverna === true, nivel: peca.sobreAPintura ?? 0, fura: peca.op === 'subtract',
  }
  daPeca.set(peca, { grade, pronta })
  return pronta
}
/** O Chão do térreo que cobre pintura, o último primeiro. A grama do mapa (`noFundo`) fica embaixo de toda ela. */
export const pecasDaPilha = (floor: readonly FloorPiece[], grade: number): readonly PecaDaPilha[] =>
  floor.filter((p) => pisoDe(p) === 0 && p.hidden !== true && (p.op === 'subtract' || (temMaterial(p) && p.noFundo !== true))).map((p) => pecaDaPilha(p, grade)).reverse()

const contem = ({ caixa: [x0, y0, x1, y1], dentro }: NoChao, x: number, y: number): boolean => x >= x0 && y >= y0 && x <= x1 && y <= y1 && dentro(x, y)
/** A de cima nesta faixa; a borracha leva as de antes dela. */
function aDeCima(tintas: readonly Tinta[], alta: boolean, x: number, y: number): Tinta | null {
  const achada = tintas.find((t) => (t.apaga || t.alta === alta) && contem(t, x, y))
  return achada === undefined || achada.apaga ? null : achada
}
const NENHUMA = -1
/** O nível da peça de cima em cada faixa. */
function niveisDasPecas(pecas: readonly PecaDaPilha[], x: number, y: number): { readonly baixa: number; readonly alta: number } {
  let [baixa, alta] = [NENHUMA, NENHUMA]
  for (const p of pecas) {
    if (!contem(p, x, y)) continue
    if (p.fura) break
    if (p.alta) alta = Math.max(alta, p.nivel)
    else baixa = Math.max(baixa, p.nivel)
  }
  return { baixa, alta }
}

export interface NoPonto {
  /** O que tapa o Chão aqui: a pintura ou o piso da caverna. `null` = é o Chão que se vê. */
  readonly tapa: Tinta | 'caverna' | null
  /** A peça que nasce aqui só se vê por cima do piso da caverna. */
  readonly alto: boolean
  /** A demão que ela tem de cobrir. */
  readonly demao: number
}
const LIMPO: NoPonto = { tapa: null, alto: false, demao: 0 }

export type Pilha = (x: number, y: number) => NoPonto
/** `tintas` e `pecas` vêm com a última primeiro; `cavado` = o piso da caverna, em casas. */
export function criarPilha(tintas: readonly Tinta[], pecas: readonly PecaDaPilha[], cavado: ((x: number, y: number) => boolean) | null): Pilha {
  // O mapa sem caverna nem pintura de cima é quase todo mapa: nele ninguém pergunta ponto por ponto.
  if (cavado === null && tintas.length === 0 && !pecas.some((p) => p.alta || p.nivel > 0)) return () => LIMPO
  const temAlta = tintas.some((t) => t.alta)
  return (x, y) => {
    const doAlto = temAlta ? aDeCima(tintas, true, x, y) : null
    const noCavado = cavado?.(x, y) === true
    const pintada = noCavado ? null : aDeCima(tintas, false, x, y)
    const { baixa, alta } = pecas.length === 0 ? { baixa: NENHUMA, alta: NENHUMA } : niveisDasPecas(pecas, x, y)
    if (doAlto === null && !noCavado && alta === NENHUMA) return pintada === null && baixa <= 0 ? LIMPO : { tapa: pintada !== null && pintada.demao > baixa ? pintada : null, alto: false, demao: Math.max(0, baixa, pintada?.demao ?? 0) }
    const tapa = doAlto !== null && doAlto.demao > alta ? doAlto : alta === NENHUMA && noCavado ? 'caverna' : null
    return { tapa, alto: true, demao: Math.max(0, alta, doAlto?.demao ?? 0) }
  }
}
