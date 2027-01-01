/**
 * AS FORMAS ATÉ ONDE ELA CONHECE (01/01/2027): a parede, a Sala, o telhado, o desenho, a linha, o abismo e o balde compridos vão para ela
 * só até perto do que ela conhece deles, e crescem conforme ela anda, como o chão (`chaoAteOndeConhece.ts`). É o último corte do
 * recorte, na própria mensagem: a memória da planta guarda a peça inteira, e a parede cortada sabe de qual veio (`paredeInteira`).
 *
 * O que ela já viu não muda de cara: o corte cai debaixo da névoa, o lado curto fica como é, e o tracejado, a hachura, a segunda cor e
 * o nome seguem no lugar. A mesma peça na mesma janela volta no mesmo objeto, e a rede só manda o que mudou. Pura.
 */
import type { Abismo, Drawing, DrawingPoint, MapData, MapLine, PinceladaDeTextura, Region, RegionPoint, RegionSplit, Wall } from '../../types/map'
import { cortarPelaJanela } from '../../regras/olharParaBaixo'
import { dashGeometry, flattenCurve, readDash } from '../dashPattern'
import { roomCentroid } from '../roomRotation'
import { boxOf, type Box } from './caixas'
import { idOpaco } from './idOpaco'
import { cantosDaJanela, chaveDaJanela, COMPRIDA, janelaDoConhecido, naBeira } from './janelaDoConhecido'
import type { CaixaDoConhecido } from './ondeConhece'
import { DESVIO_DA_CURVA, emRedor } from './pecasNaBorda'

/** O que ela conhece: a caixa do conhecido dentro de outra, e se conhece este ponto. */
export interface OQueElaConheceDaPeca {
  readonly conhecido: CaixaDoConhecido
  readonly conhece: (p: RegionPoint) => boolean
}

type Cortar<T> = (peca: T, janela: Box, caixa: Box, conhece: (p: RegionPoint) => boolean) => T[]
interface Guardada<T> {
  /** `null` = nada a medir: vai inteira. */
  readonly caixa: Box | null
  chave: string
  saida: T[]
}
interface Molde<T> {
  readonly caixa: (peca: T) => Box | null
  readonly cortar: Cortar<T>
  /** A folga, em px, da forma que pede mais que a de sempre. */
  readonly folga?: (peca: T, caixa: Box, grid: number) => number
  /** O que mais muda o corte, além da janela. */
  readonly chave?: (peca: T, conhece: (p: RegionPoint) => boolean) => string
}

/** O corte de um tipo de peça, com a caixa e o último corte guardados por peça. */
function cortador<T extends object>({ caixa, cortar, folga, chave }: Molde<T>): (lista: T[], grid: number, dela: OQueElaConheceDaPeca) => T[] {
  const guardadas = new WeakMap<T, Guardada<T>>()
  return (lista, grid, { conhecido, conhece }) => {
    let mudou = false
    const saida = lista.flatMap((peca) => {
      let guardada = guardadas.get(peca)
      if (guardada === undefined) {
        guardada = { caixa: caixa(peca), chave: '', saida: [peca] }
        guardadas.set(peca, guardada)
      }
      const daPeca = guardada.caixa
      if (daPeca === null || !(Math.max(daPeca.maxX - daPeca.minX, daPeca.maxY - daPeca.minY) > COMPRIDA * grid)) return [peca]
      const janela = janelaDoConhecido(daPeca, grid, conhecido, folga?.(peca, daPeca, grid))
      if (janela === null) return [peca]
      const agora = `${chaveDaJanela(janela)}${chave === undefined ? '' : `|${chave(peca, conhece)}`}`
      if (guardada.chave !== agora) [guardada.chave, guardada.saida] = [agora, cortar(peca, janela, daPeca, conhece)]
      mudou ||= guardada.saida.length !== 1 || guardada.saida[0] !== peca
      return guardada.saida
    })
    return mudou ? saida : lista
  }
}

/** O contorno aparado pela janela; `null` = não sobraria forma. */
function aparado(contorno: readonly RegionPoint[], janela: Box): RegionPoint[] | null {
  const pontos = cortarPelaJanela(contorno, cantosDaJanela(janela)).map((p) => naBeira(p, janela))
  return pontos.length < 3 ? null : pontos
}

/** De onde a onde o trecho corre na janela, em fração dele; `null` = em lugar nenhum. */
function noTrecho(a: RegionPoint, b: RegionPoint, { minX, maxX, minY, maxY }: Box): readonly [de: number, ate: number] | null {
  let [de, ate] = [0, 1]
  for (const [p, passo, min, max] of [[a.x, b.x - a.x, minX, maxX], [a.y, b.y - a.y, minY, maxY]]) {
    if (passo === 0) {
      if (p < min || p > max) return null
      continue
    }
    const [t0, t1] = [(min - p) / passo, (max - p) / passo]
    de = Math.max(de, Math.min(t0, t1))
    ate = Math.min(ate, Math.max(t0, t1))
  }
  return de < ate ? [de, ate] : null
}

const noMeio = (a: RegionPoint, b: RegionPoint, t: number): RegionPoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

// ---------- parede ----------

const paredesInteiras = new WeakMap<Wall, Wall>()
/** A parede de que esta foi cortada; ela mesma, se foi inteira. */
export const paredeInteira = (parede: Wall): Wall => paredesInteiras.get(parede) ?? parede

/** A ponta que a janela não corta fica exata: as paredes se encontram por ela. A porta vai inteira. */
const paredes = cortador<Wall>({
  caixa: (w) => (w.door === null ? { minX: Math.min(w.x1, w.x2), maxX: Math.max(w.x1, w.x2), minY: Math.min(w.y1, w.y2), maxY: Math.max(w.y1, w.y2) } : null),
  cortar: (w, janela) => {
    const [a, b] = [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]
    const trecho = noTrecho(a, b, janela)
    if (trecho === null) return [w]
    const [inicio, fim] = [trecho[0] === 0 ? a : naBeira(noMeio(a, b, trecho[0]), janela), trecho[1] === 1 ? b : naBeira(noMeio(a, b, trecho[1]), janela)]
    const cortada: Wall = { ...w, x1: inicio.x, y1: inicio.y, x2: fim.x, y2: fim.y }
    paredesInteiras.set(cortada, w)
    return [cortada]
  },
})

// ---------- Sala e telhado ----------

/** De uma risca da hachura à outra, em px, na conta `y − x` (o espaço de `pixi/drawRegions.ts`, a 45°). */
const PASSO_DA_HACHURA = 10 * Math.SQRT2
/** Conta do que é zero no passo da hachura, em px. */
const QUASE_NADA = 1e-6

const pontoDoNome = ({ room, points }: Region): RegionPoint | null => {
  if (room === undefined || room.name === '') return null
  const meio = roomCentroid(points)
  return { x: meio.x + (room.labelOffset?.x ?? 0), y: meio.y + (room.labelOffset?.y ?? 0) }
}

/** A hachura se conta do canto de cima e da direita da Sala: o corte ali recua até cair numa risca, e as que ela vê não andam. */
function janelaNaHachura(points: readonly RegionPoint[], janela: Box, caixa: Box): Box {
  const menor = (pontos: readonly RegionPoint[]): RegionPoint => pontos.reduce((a, b) => (b.y - b.x < a.y - a.x ? b : a))
  const cortada = aparado(points, janela)
  if (cortada === null) return janela
  const [antes, agora] = [menor(points), menor(cortada)]
  const falta = (agora.y - agora.x - (antes.y - antes.x)) % PASSO_DA_HACHURA
  if (falta < QUASE_NADA || PASSO_DA_HACHURA - falta < QUASE_NADA) return janela
  if (agora.x === janela.maxX) return { ...janela, maxX: Math.min(caixa.maxX, janela.maxX + falta) }
  return agora.y === janela.minY ? { ...janela, minY: Math.max(caixa.minY, janela.minY - falta) } : janela
}

/** A reta entre as duas cores fica onde está: a conta dela é por onde corta a Sala, do começo ao fim. */
function coresNoLugar(split: RegionSplit, inteira: readonly RegionPoint[], cortada: readonly RegionPoint[]): RegionSplit {
  const normal = split.direction === 'vertical' ? { x: 1, y: 0 } : split.direction === 'horizontal' ? { x: 0, y: 1 } : { x: 1, y: 1 }
  const faixa = (pontos: readonly RegionPoint[]): readonly [number, number] => {
    const valores = pontos.map((p) => p.x * normal.x + p.y * normal.y)
    return [Math.min(...valores), Math.max(...valores)]
  }
  const [[min, max], [de, ate]] = [faixa(inteira), faixa(cortada)]
  return { ...split, at: Math.min(1, Math.max(0, (min + (max - min) * split.at - de) / (ate - de))) }
}

/** O nome que ela ainda não alcançou espera na beira do corte, debaixo da névoa: no meio da Sala cortada, ele apareceria fora do lugar. */
function esperaDoNome(janela: Box, caixa: Box): RegionPoint {
  const meio = { x: (janela.minX + janela.maxX) / 2, y: (janela.minY + janela.maxY) / 2 }
  if (janela.maxX < caixa.maxX) return { x: janela.maxX, y: meio.y }
  if (janela.minX > caixa.minX) return { x: janela.minX, y: meio.y }
  return { x: meio.x, y: janela.maxY < caixa.maxY ? janela.maxY : janela.minY }
}

const comTelhado = ({ room }: Region): boolean => room?.roof === true || room?.tetoAberto === true

const salas = cortador<Region>({
  // O telhado com forma, chaminé ou fachada é um prédio desenhado pelo tamanho: vai inteiro.
  caixa: (r) => (comTelhado(r) && (r.room?.telhado !== undefined || r.room?.chamine === true || r.room?.predio !== undefined) ? null : boxOf(r.points)),
  // As águas do telhado se fecham a meia largura da ponta: com esta folga, as que ela vê são as do telhado inteiro.
  folga: (r, caixa, grid) => (comTelhado(r) ? Math.min(caixa.maxX - caixa.minX, caixa.maxY - caixa.minY) / 2 + grid : 0),
  chave: (r, conhece) => {
    const nome = pontoDoNome(r)
    return nome === null ? '' : String(conhece(nome))
  },
  cortar: (r, janelaDela, caixa, conhece) => {
    const janela = r.fillPattern === 'hatch' ? janelaNaHachura(r.points, janelaDela, caixa) : janelaDela
    const points = aparado(r.points, janela)
    if (points === null) return [r]
    const [nome, meio] = [pontoDoNome(r), roomCentroid(points)]
    const onde = nome === null || conhece(nome) ? nome : esperaDoNome(janela, caixa)
    return [{
      ...r,
      points,
      ...(r.split === undefined ? {} : { split: coresNoLugar(r.split, r.points, points) }),
      ...(r.room === undefined || onde === null ? {} : { room: { ...r.room, labelOffset: { x: onde.x - meio.x, y: onde.y - meio.y } } }),
    }]
  },
})

// ---------- desenho e linha ----------

/** De onde o pedaço começa de verdade, em px do traço, para o que é contado do começo dele seguir no lugar. */
type Recuar = (de: number) => number
const ondeCorta: Recuar = (de) => de
const noPassoDe = (periodo: number): Recuar => (de) => Math.floor(de / periodo) * periodo

/** O traço do comprimento `de` ao `ate`. Os pontos do meio, e as pontas que não foram cortadas, são os mesmos. */
function pedacoDoTraco(pontos: readonly DrawingPoint[], somas: readonly number[], de: number, ate: number, janela: Box): DrawingPoint[] {
  const ultimo = pontos.length - 1
  const em = (s: number): DrawingPoint => {
    const i = Math.max(1, somas.findIndex((soma) => soma >= s))
    const trecho = somas[i] - somas[i - 1]
    return naBeira(noMeio(pontos[i - 1], pontos[i], trecho === 0 ? 0 : (s - somas[i - 1]) / trecho), janela)
  }
  return [de <= 0 ? pontos[0] : em(de), ...pontos.filter((_, i) => i > 0 && i < ultimo && somas[i] > de && somas[i] < ate), ate >= somas[ultimo] ? pontos[ultimo] : em(ate)]
}

/** Os pedaços do traço que passam pela janela. `null` = o traço inteiro. */
function tracoNaJanela(pontos: readonly DrawingPoint[], janela: Box, recuar: Recuar): DrawingPoint[][] | null {
  const somas = [0]
  const faixas: [de: number, ate: number][] = []
  for (let i = 1; i < pontos.length; i += 1) {
    const [a, b, andado] = [pontos[i - 1], pontos[i], somas[i - 1]]
    const comprimento = Math.hypot(b.x - a.x, b.y - a.y)
    somas.push(andado + comprimento)
    const trecho = noTrecho(a, b, janela)
    if (trecho === null) continue
    const [de, ate] = [trecho[0] === 0 ? andado : recuar(andado + comprimento * trecho[0]), trecho[1] === 1 ? somas[i] : andado + comprimento * trecho[1]]
    const anterior = faixas.at(-1)
    if (anterior !== undefined && de <= anterior[1]) anterior[1] = ate
    else faixas.push([de, ate])
  }
  const total = somas[somas.length - 1]
  if (faixas.length === 0 || (faixas[0][0] <= 0 && faixas[0][1] >= total)) return null
  return faixas.map(([de, ate]) => pedacoDoTraco(pontos, somas, de, ate, janela))
}

/** O primeiro pedaço é a peça de sempre; os outros são peças novas, e o id delas não conta de qual vieram. */
const idDoPedaco = (id: string, i: number): string => (i === 0 ? id : idOpaco(`${id}|janela|${i}`))

/** Onde o tracejado deste traço recomeça. */
function recuoDoTracejado(d: Extract<Drawing, { kind: 'freehand' | 'line' | 'curve' }>): Recuar {
  const geometria = dashGeometry(readDash(d), d.width, d.cap ?? 'round')
  return geometria === null ? ondeCorta : noPassoDe(geometria.period)
}

const pontasDe = (d: Extract<Drawing, { kind: 'line' }>): DrawingPoint[] => [{ x: d.x1, y: d.y1 }, { x: d.x2, y: d.y2 }]
/** A curva já aberta em traço: cortar os pontos de controle mudaria a curva inteira. A tracejada, com as amostras do desenhista. */
const curvaAberta = (d: Extract<Drawing, { kind: 'curve' }>): DrawingPoint[] => (readDash(d) === 'solid' ? flattenCurve(d.points, DESVIO_DA_CURVA) : flattenCurve(d.points))

function caixaDoDesenho(d: Drawing): Box | null {
  switch (d.kind) {
    case 'text':
      return null
    case 'line':
      return boxOf(pontasDe(d))
    case 'curve':
      return boxOf(curvaAberta(d))
    case 'rect':
      return { minX: Math.min(d.x, d.x + d.w), maxX: Math.max(d.x, d.x + d.w), minY: Math.min(d.y, d.y + d.h), maxY: Math.max(d.y, d.y + d.h) }
    case 'circle':
      return { minX: d.cx - d.radius, maxX: d.cx + d.radius, minY: d.cy - d.radius, maxY: d.cy + d.radius }
    case 'ellipse':
      return { minX: d.cx - d.rx, maxX: d.cx + d.rx, minY: d.cy - d.ry, maxY: d.cy + d.ry }
    default:
      return boxOf(d.points)
  }
}

const desenhos = cortador<Drawing>({
  caixa: caixaDoDesenho,
  cortar: (d, janela) => {
    switch (d.kind) {
      case 'text':
        return [d]
      case 'line': {
        const trecho = tracoNaJanela(pontasDe(d), janela, recuoDoTracejado(d))?.[0]
        return trecho === undefined ? [d] : [{ ...d, x1: trecho[0].x, y1: trecho[0].y, x2: trecho[1].x, y2: trecho[1].y }]
      }
      case 'curve':
        return tracoNaJanela(curvaAberta(d), janela, recuoDoTracejado(d))?.map((points, i) => ({ ...d, id: idDoPedaco(d.id, i), points })) ?? [d]
      case 'freehand':
        // O grão do lápis é contado ponto a ponto, do começo do traço: ali só o fim é cortado.
        return tracoNaJanela(d.points, janela, d.texture === 'pencil' ? () => 0 : recuoDoTracejado(d))?.map((points, i) => ({ ...d, id: idDoPedaco(d.id, i), points })) ?? [d]
      case 'path':
        return tracoNaJanela(d.points, janela, ondeCorta)?.map((points, i) => ({ ...d, id: idDoPedaco(d.id, i), points })) ?? [d]
      case 'polygon': {
        const points = aparado(d.points, janela)
        return points === null ? [d] : [{ ...d, points }]
      }
      // A janela de um retângulo já é a parte dele que fica.
      case 'rect':
        return [{ ...d, x: janela.minX, y: janela.minY, w: janela.maxX - janela.minX, h: janela.maxY - janela.minY }]
      case 'circle': {
        const { kind: _circulo, cx, cy, radius, ...resto } = d
        const points = aparado(emRedor(cx, cy, radius, radius), janela)
        return points === null ? [d] : [{ ...resto, kind: 'polygon', points }]
      }
      case 'ellipse': {
        const { kind: _elipse, cx, cy, rx, ry, ...resto } = d
        const points = aparado(emRedor(cx, cy, rx, ry), janela)
        return points === null ? [d] : [{ ...resto, kind: 'polygon', points }]
      }
    }
  },
})

/** O `dotPeriod` de quem não escolheu (`MapLine.dotPeriod`). */
const PASSO_DO_PONTILHADO = 2

/** A linha fechada abre no corte: fechada de novo, o risco correria por dentro dela. */
const linhas = cortador<MapLine>({
  caixa: (l) => boxOf(l.points),
  cortar: (l, janela) =>
    tracoNaJanela(l.closed && l.points.length > 0 ? [...l.points, l.points[0]] : l.points, janela, l.dotted ? noPassoDe(Math.max(l.dotPeriod ?? PASSO_DO_PONTILHADO, QUASE_NADA)) : ondeCorta)?.map(
      (points, i) => ({ ...l, id: idDoPedaco(l.id, i), closed: false, points }),
    ) ?? [l],
})

// ---------- abismo e balde ----------

const abismos = cortador<Abismo>({
  caixa: (a) => boxOf(a.pontos),
  cortar: (a, janela) => {
    const pontos = aparado(a.pontos, janela)
    if (pontos === null) return [a]
    const { ilhas: todas, ...resto } = a
    const ilhas = (todas ?? []).map((ilha) => aparado(ilha, janela)).filter((ilha) => ilha !== null)
    return [{ ...resto, pontos, ...(ilhas.length === 0 ? {} : { ilhas }) }]
  },
})

/** Só o balde da área de paredes tem contorno próprio: o da Sala e o do desenho seguem a forma que ela recebeu. */
const texturas = cortador<PinceladaDeTextura>({
  caixa: (t) => ((t.tipo === 'balde' || t.tipo === 'esvaziar') && t.alvo.tipo === 'area' ? boxOf(t.alvo.pontos) : null),
  cortar: (t, janela) => {
    if ((t.tipo !== 'balde' && t.tipo !== 'esvaziar') || t.alvo.tipo !== 'area') return [t]
    const pontos = aparado(t.alvo.pontos, janela)
    return pontos === null ? [t] : [{ ...t, alvo: { ...t.alvo, pontos } }]
  },
})

// ---------- o recorte ----------

/** O recorte com cada forma comprida até onde ela conhece. O chão já vem cortado. */
export function ateOndeConhece(map: MapData, dela: OQueElaConheceDaPeca): MapData {
  const { grid } = map
  return {
    ...map,
    walls: paredes(map.walls, grid, dela),
    regions: salas(map.regions, grid, dela),
    drawings: desenhos(map.drawings, grid, dela),
    lines: linhas(map.lines, grid, dela),
    ...(map.abismos === undefined ? {} : { abismos: abismos(map.abismos, grid, dela) }),
    ...(map.texturas === undefined ? {} : { texturas: texturas(map.texturas, grid, dela) }),
  }
}
