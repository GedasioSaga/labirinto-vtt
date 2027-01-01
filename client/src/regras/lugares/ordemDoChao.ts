/**
 * A ORDEM DO CHÃO QUANDO CHEGA UM LUGAR. O terreno empilha os materiais, e não as peças: cada material sobe até a altura da peça mais nova dele
 * (`formasDoTerreno`, em `lib/terrenoDoChao.ts`). Pôr a segunda fábrica no fim da lista subia o asfalto da primeira por cima do galpão e do
 * pátio de carvão dela. Aqui a peça nova entra na altura em que o material dela já estava, e nada do que se vê some. As plantas seguem todas uma
 * ordem só, do material de baixo para o de cima: sem ela, o cascalho da arena pedia um lado e o do jardim, o outro. Puro.
 */
import { pieceBounds, pieceDistance } from '../../lib/floorSdf'
import type { FloorPiece } from '../../types/map'

/** Material que uma planta põe por cima de outro vem depois dele. O que não está aqui (os pisos de sala e os da indústria) fica por cima, na ordem da planta. */
const DE_BAIXO_PARA_CIMA = [
  'grama-calma', 'grama-escura', 'rocha-de-caverna', 'terra-batida', 'terra-batida-escura', 'cascalho', 'lajeado-poligonal', 'arenito-em-lajes', 'paralelepipedo', 'calcada-em-leque',
  'calcada-portuguesa', 'terra', 'areia', 'grama-seca', 'neve', 'grama',
] as const // as const: a lista é a ordem
const POSTOS: ReadonlyMap<string, number> = new Map(DE_BAIXO_PARA_CIMA.map((material, i) => [material, i]))
const postoDe = ({ material }: FloorPiece): number => POSTOS.get(material ?? '') ?? DE_BAIXO_PARA_CIMA.length

/** De quanto em quanto se procura, em casas, um ponto que seja das duas peças; e quanto ele tem de estar dentro delas. */
const PASSO = 0.5
const DENTRO = 0.1

/** A pilha de que a peça faz parte: o material dela, no andar e na faixa dela. `null` = ela não entra em pilha (a lisa, a escondida e a rua da cidade, que tem pintor próprio). */
const pilhaDe = (p: FloorPiece): string | null => (p.op !== 'add' || p.hidden === true || p.rua === true || !p.material ? null : `${p.piso ?? 0}|${p.noFundo === true ? 'fundo' : 'cima'}|${p.material}`)
const mesmaFaixa = (a: string, b: string): boolean => a.slice(0, a.lastIndexOf('|')) === b.slice(0, b.lastIndexOf('|'))

function seCobrem(a: FloorPiece, b: FloorPiece, grid: number): boolean {
  const [da, db] = [pieceBounds(a), pieceBounds(b)]
  const [maxX, maxY] = [Math.min(da.maxX, db.maxX), Math.min(da.maxY, db.maxY)]
  for (let y = Math.max(da.minY, db.minY) + (PASSO * grid) / 2; y < maxY; y += PASSO * grid) {
    for (let x = Math.max(da.minX, db.minX) + (PASSO * grid) / 2; x < maxX; x += PASSO * grid) {
      if (pieceDistance(a, x, y) < -DENTRO * grid && pieceDistance(b, x, y) < -DENTRO * grid) return true
    }
  }
  return false
}

/** As pilhas de uma lista, da de baixo para a de cima, cada uma com as peças dela. */
function pilhas(lista: readonly FloorPiece[]): Map<string, FloorPiece[]> {
  const todas = new Map<string, FloorPiece[]>()
  for (const p of lista) {
    const pilha = pilhaDe(p)
    if (pilha === null) continue
    const pecas = todas.get(pilha) ?? []
    // Sai e entra de novo: a pilha fica na altura da peça mais nova, como o terreno a pinta.
    todas.delete(pilha)
    todas.set(pilha, [...pecas, p])
  }
  return todas
}

/**
 * O chão do mapa com o do lugar que chega. Cada par de pilhas que se cobre pede uma ordem, e a que contradiz as de antes dela fica de fora. Valem
 * primeiro as do lugar que chega, depois as do que já está no mapa, e por último a dos dois juntos: ele por cima. `deAntes` é o chão com o lugar que
 * este refaz: o que passava por cima dele (uma rua) continua por cima. `jaPosto` = o lugar já estava no mapa e só anda, ou é a cópia dele: vale a
 * ordem em que o mestre o via. A base da Marinha põe a grama por cima da areia, e a tabela daqui a punha por baixo.
 */
export function chaoComOLugar(doMapa: readonly FloorPiece[], daPlanta: readonly FloorPiece[], grid: number, deAntes: readonly FloorPiece[] = [], jaPosto = false): FloorPiece[] {
  const doLugar = jaPosto ? [...daPlanta] : [...daPlanta].sort((a, b) => postoDe(a) - postoDe(b))
  const juntos = [...doMapa, ...doLugar]
  const eram = new Map([...pilhas(deAntes).keys()].map((pilha, i) => [pilha, i]))
  const novas = jaPosto ? new Map([...pilhas(doLugar)].sort(([a], [b]) => (eram.get(a) ?? 0) - (eram.get(b) ?? 0))) : pilhas(doLugar)
  // Sem o lugar que sai, a pilha desce para a altura da peça que sobrou: vale a altura em que o mestre a via.
  const antes = new Map([...pilhas(doMapa)].sort(([a], [b]) => (eram.get(a) ?? 0) - (eram.get(b) ?? 0)))
  // O buraco corta só o que veio antes dele: com um no meio, mudar a ordem mudaria o corte.
  if ((eram.size === 0 && ![...novas.keys()].some((pilha) => antes.has(pilha))) || juntos.some((p) => p.op === 'subtract')) return juntos

  const comoEstao = [...pilhas(juntos).keys()]
  /** A ordem de quem não se cobre: a de antes, e o que chegou agora por cima. */
  const ordemDeHoje = comoEstao.map((pilha, i) => ({ pilha, i: eram.get(pilha) ?? eram.size + i })).sort((a, b) => a.i - b.i).map(({ pilha }) => pilha)
  /** Para cada pilha, as que têm de ficar embaixo dela. */
  const embaixo = new Map(ordemDeHoje.map((pilha) => [pilha, new Set<string>()]))
  const estaSob = (a: string, b: string): boolean => {
    const porVer = [...(embaixo.get(b) ?? [])]
    const vistas = new Set(porVer)
    for (let outra = porVer.pop(); outra !== undefined; outra = porVer.pop()) {
      if (outra === a) return true
      for (const p of embaixo.get(outra) ?? []) {
        if (vistas.has(p)) continue
        vistas.add(p)
        porVer.push(p)
      }
    }
    return false
  }
  const anotar = ([a, deBaixo]: readonly [string, FloorPiece[]], [b, deCima]: readonly [string, FloorPiece[]]): void => {
    if (a === b || !mesmaFaixa(a, b) || estaSob(a, b) || estaSob(b, a)) return
    if (deBaixo.some((p) => deCima.some((q) => seCobrem(p, q, grid)))) embaixo.get(b)?.add(a)
  }
  for (const lista of [[...novas], [...antes]]) lista.forEach((deCima, i) => lista.slice(0, i).forEach((deBaixo) => anotar(deBaixo, deCima)))
  for (const doMapaAntes of antes) {
    for (const nova of novas) {
      const [a, b] = [eram.get(doMapaAntes[0]), eram.get(nova[0])]
      if (a !== undefined && b !== undefined && a > b) anotar(nova, doMapaAntes)
      else anotar(doMapaAntes, nova)
    }
  }

  const altura = new Map<string, number>()
  while (altura.size < ordemDeHoje.length) {
    const proxima = ordemDeHoje.find((pilha) => !altura.has(pilha) && [...(embaixo.get(pilha) ?? [])].every((outra) => altura.has(outra)))
    if (proxima === undefined) return juntos
    altura.set(proxima, altura.size)
  }
  if (comoEstao.every((pilha, i) => altura.get(pilha) === i)) return juntos
  // Só as peças das pilhas trocam de lugar entre si; a lisa e a escondida ficam onde estavam.
  const alturaDe = (p: FloorPiece): number => altura.get(pilhaDe(p) ?? '') ?? -1
  const emOrdem = juntos.filter((p) => alturaDe(p) >= 0).sort((a, b) => alturaDe(a) - alturaDe(b))
  let n = 0
  return juntos.map((p) => (alturaDe(p) < 0 ? p : emOrdem[n++]))
}
