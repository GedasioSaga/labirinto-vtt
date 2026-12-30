/**
 * A BEIRADA QUE DERRUBA (30/12/2026): a linha em volta das plataformas no ar (`FloorPiece.flutua`) segura quem joga e o NPC como a boca do
 * abismo (`lib/abismo.ts`): deixa ver, o mestre atravessa, e quem caiu volta. Não há dado novo: a beira sai da própria peça, e a mesma linha
 * que segura é a que o pintor desenha (`pixi/ceu/plataformasNoAr.ts`).
 *
 * - As plataformas coladas viram uma só, e o buraco posto depois delas abre a beira também.
 * - O trecho que dá em outro Chão fica ABERTO: é por ali que se sai da plataforma para o morro, ou dela para o cais de pedra.
 * - A ponte de OBJETO encostada nela (`ehCaminhoSobreAAgua`) leva por cima do vazio, como leva por cima da água.
 *
 * `escondidos`: o que o recorte nunca entrega a quem joga. A ponte, a Sala, o desenho e a tinta que ele não vê deixam a beira fechada, no host
 * como na tela dele. Pura; as mesmas entradas devolvem o MESMO array, porque as malhas guardam conta pela lista de paredes.
 */
import { ehCaminhoSobreAAgua } from '../../lib/agua/regra'
import { buildFloorOutline } from '../../lib/floorContour'
import { compileFloor, pieceBounds, pieceDistance, type CompiledFloor } from '../../lib/floorSdf'
import { chaoDesenhado } from '../../lib/offFloor'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { FloorPiece, MapData, Prop, RegionPoint, Wall } from '../../types/map'
import { familiaDoFundo } from '../fundoDaCena'
import { ehPlataformaNoAr } from './plataforma'

export type MapaComPlataformas = Pick<MapData, 'floor' | 'grid'> & Partial<Pick<MapData, 'props' | 'regions' | 'drawings' | 'texturas' | 'width' | 'height'>>

export interface EscondidosDoCeu {
  /** O mapa com o Chão, as Salas, os desenhos e a tinta que chegam à tela dele (`lib/nevoa/chaoEscondido.ts`). */
  terreno?: <T extends MapaComPlataformas>(map: T, piso: number) => T
  /** Das peças que chegam, as que ele não está vendo agora. */
  chao?: (peca: FloorPiece) => boolean
  objeto?: (prop: Prop) => boolean
}

/** Um pedaço reto da beira. A normal (`nx`, `ny`) aponta para fora, para o vazio. */
export interface TrechoDaBeira {
  readonly a: RegionPoint
  readonly b: RegionPoint
  readonly nx: number
  readonly ny: number
  /** O contorno de que ele faz parte e a distância do começo dele até `a`, em px: o desenho corre sem emenda. */
  readonly anel: number
  readonly s: number
  /** A plataforma dona do trecho; `null` = é a beira de uma ponte de objeto, que se desenha sozinha. */
  readonly dona: FloorPiece | null
  /** Do outro lado há Chão: dá para passar. */
  readonly aberto: boolean
}

export interface BeiradaDoAndar {
  readonly trechos: readonly TrechoDaBeira[]
  /** As beiras que seguram, como paredes que deixam ver. */
  readonly paredes: readonly Wall[]
  /** As plataformas e as pontes que as tocam. */
  readonly noAr: CompiledFloor
  readonly outroChao: CompiledFloor
}

/** O começo dos ids: o prefixo do abismo já dá a recusa "Abismo no caminho", na mesa e na batalha. */
const PREFIXO = 'abismo:ceu:'

/**
 * De que plataforma, ou de que ponte de objeto, é esta parede da beira; `null` = não é beira. O número no fim do id é a ordem no andar, e o
 * andar da tela dela pode ter menos plataformas que o do mestre: comparar os dois lados é pela dona, nunca pelo id inteiro.
 */
export function donaDaBeira(paredeId: string): string | null {
  return paredeId.startsWith(PREFIXO) ? paredeId.slice(0, paredeId.lastIndexOf(':')) : null
}
/** De quanto em quanto, em casas, o lado de fora é perguntado. */
const PASSO_DA_PERGUNTA = 0.25
/** A quanto da beira, em casas, começa o outro Chão: a fresta que o mestre deixou ao encostar as peças a olho. */
const FOLGA_DO_ENCAIXE = 0.15
/** A quanto da plataforma a ponte de objeto encosta, em casas. */
const FOLGA_DA_PONTE = 0.3
/** Desvio aceito na linha, em px: a beira redonda não vira centenas de paredes. */
const TOLERANCIA = 0.8
const SEM_PAREDES: readonly Wall[] = []

const comPlataforma = new WeakMap<readonly FloorPiece[], boolean>()
/** Alguma peça do mapa flutua? Guardado pela lista: a cena sem nenhuma não paga nada. */
export function temPlataformaNoAr(floor: readonly FloorPiece[]): boolean {
  let tem = comPlataforma.get(floor)
  if (tem === undefined) {
    tem = floor.some(ehPlataformaNoAr)
    comPlataforma.set(floor, tem)
  }
  return tem
}

function ponteComoChao(prop: Prop): FloorPiece {
  return { id: `ponte:${prop.id}`, op: 'add', modifiers: {}, rotation: prop.rotation ?? 0, shape: { kind: 'rect', cx: prop.x, cy: prop.y, w: prop.width, h: prop.height } }
}

/** Alguma ponta ou meio de lado da ponte cai na plataforma, com a folga? */
function encosta(ponte: FloorPiece, plataformas: CompiledFloor, folga: number): boolean {
  if (ponte.shape.kind !== 'rect') return false
  const { cx, cy, w, h } = ponte.shape
  const giro = ((ponte.rotation ?? 0) * Math.PI) / 180
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  return [-0.5, 0, 0.5].some((i) => [-0.5, 0, 0.5].some((j) => plataformas.sample(cx + i * w * c - j * h * s, cy + i * w * s + j * h * c) <= folga))
}

function montar(map: MapaComPlataformas, piso: number, escondidos: EscondidosDoCeu): BeiradaDoAndar | null {
  const { grid } = map
  const doPiso = map.floor.filter((p) => pisoDe(p) === piso && p.hidden !== true && escondidos.chao?.(p) !== true)
  const primeira = doPiso.findIndex(ehPlataformaNoAr)
  if (primeira < 0) return null
  const flutuam = doPiso.filter(ehPlataformaNoAr)
  // O buraco posto antes da plataforma não a fura: a ordem das peças é a do Chão.
  const soAsDoAr = doPiso.filter((p, i) => ehPlataformaNoAr(p) || (p.op === 'subtract' && i > primeira))
  const semPontes = compileFloor(soAsDoAr)
  const pontes = (map.props ?? []).flatMap((p) => {
    if (!ehCaminhoSobreAAgua(p) || pisoDe(p) !== piso || p.hidden === true || p.secret === true || escondidos.objeto?.(p) === true) return []
    if (![p.x, p.y, p.width, p.height].every(Number.isFinite) || p.width <= 0 || p.height <= 0) return []
    const ponte = ponteComoChao(p)
    return encosta(ponte, semPontes, FOLGA_DA_PONTE * grid) ? [ponte] : []
  })
  const todas = pontes.length === 0 ? soAsDoAr : [...soAsDoAr, ...pontes]
  const noAr = pontes.length === 0 ? semPontes : compileFloor(todas)
  const outroChao = compileFloor(chaoDesenhado({ ...map, floor: doPiso.filter((p) => !ehPlataformaNoAr(p)) }).filter((p) => pisoDe(p) === piso))
  const donas = [...flutuam.map((peca) => ({ peca, dona: peca as FloorPiece | null })), ...pontes.map((peca) => ({ peca, dona: null }))].map((d) => ({ ...d, caixa: pieceBounds(d.peca) }))
  const donaDe = (x: number, y: number): FloorPiece | null => {
    let melhor = Infinity
    let dona: FloorPiece | null = null
    for (const { peca, dona: dela, caixa } of donas) {
      if (x < caixa.minX - grid || x > caixa.maxX + grid || y < caixa.minY - grid || y > caixa.maxY + grid) continue
      const d = Math.abs(pieceDistance(peca, x, y))
      if (d < melhor) {
        melhor = d
        dona = dela
      }
    }
    return dona
  }

  const trechos: TrechoDaBeira[] = []
  let anel = 0
  for (const { outer, holes } of buildFloorOutline(todas, { tolerance: TOLERANCIA })) {
    for (const linha of [outer, ...holes]) {
      let s = 0
      linha.forEach((a, i) => {
        const b = linha[(i + 1) % linha.length] ?? a
        const tamanho = Math.hypot(b.x - a.x, b.y - a.y)
        if (tamanho === 0) return
        const meio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        let [nx, ny] = [(b.y - a.y) / tamanho, (a.x - b.x) / tamanho]
        // O lado de fora é onde o campo é positivo: o buraco tem o contorno no outro sentido.
        if (noAr.sample(meio.x + nx, meio.y + ny) < noAr.sample(meio.x - nx, meio.y - ny)) [nx, ny] = [-nx, -ny]
        const partes = Math.max(1, Math.ceil(tamanho / (PASSO_DA_PERGUNTA * grid)))
        const longe = FOLGA_DO_ENCAIXE * grid
        const em = (t: number): RegionPoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
        let comeco = 0
        let antes: { aberto: boolean; dona: FloorPiece | null } | null = null
        const fechar = (ate: number): void => {
          if (antes !== null && ate > comeco) trechos.push({ a: em(comeco), b: em(ate), nx, ny, anel, s: s + tamanho * comeco, ...antes })
          comeco = ate
        }
        for (let k = 0; k < partes; k += 1) {
          const p = em((k + 0.5) / partes)
          const agora = { aberto: outroChao.bounds !== null && outroChao.sample(p.x + nx * longe, p.y + ny * longe) <= 0, dona: donaDe(p.x, p.y) }
          if (antes !== null && (antes.aberto !== agora.aberto || antes.dona !== agora.dona)) fechar(k / partes)
          antes = agora
        }
        fechar(1)
        s += tamanho
      })
      anel += 1
    }
  }
  const comPiso = piso === 0 ? {} : { piso }
  const paredes = trechos.flatMap((t, i): Wall[] =>
    t.aberto || t.dona?.flutua?.semBeirada === true || t.dona?.soPintura === true
      ? []
      : [{ id: `${PREFIXO}${t.dona?.id ?? 'ponte'}:${i}`, x1: t.a.x, y1: t.a.y, x2: t.b.x, y2: t.b.y, blocksLight: false, blocksMove: true, door: null, ...comPiso }],
  )
  return { trechos, paredes: paredes.length === 0 ? SEM_PAREDES : paredes, noAr, outroChao }
}

interface Guardada {
  readonly chave: readonly unknown[]
  readonly beirada: BeiradaDoAndar | null
}
/** Por lista de Chão: o que mais pesa nela é o contorno, e a ficha andando não muda nada do que ele lê. */
const guardadas = new WeakMap<readonly FloorPiece[], Guardada[]>()
const GUARDADAS_POR_CHAO = 8

/** Só as pontes de objeto importam aqui: arrastar uma cadeira não refaz a beira. */
const pontesPorProps = new WeakMap<readonly Prop[], string>()
function chaveDasPontes(props: readonly Prop[] | undefined): string {
  if (props === undefined) return ''
  let chave = pontesPorProps.get(props)
  if (chave === undefined) {
    chave = props.flatMap((p) => (ehCaminhoSobreAAgua(p) ? [`${p.id},${p.x},${p.y},${p.width},${p.height},${p.rotation ?? 0},${pisoDe(p)},${p.hidden === true || p.secret === true ? 0 : 1}`] : [])).join('|')
    pontesPorProps.set(props, chave)
  }
  return chave
}

/** O que a beira lê do mapa além das peças de Chão: mudou um destes, ela e a moldura desenhada são refeitas. */
export function oQueABeiradaLe(map: Omit<MapaComPlataformas, 'floor'>): readonly unknown[] {
  return [map.grid, map.regions, map.drawings, map.texturas, map.width, map.height, chaveDasPontes(map.props)]
}

/** A beira das plataformas do piso; `null` = nenhuma flutua nele. */
export function beiradaDoAndar(inteiro: MapaComPlataformas, piso: number, escondidos: EscondidosDoCeu = {}): BeiradaDoAndar | null {
  if (!temPlataformaNoAr(inteiro.floor)) return null
  const { terreno, chao, objeto } = escondidos
  const map = terreno === undefined ? inteiro : terreno(inteiro, piso)
  const fora = [
    chao === undefined ? '' : map.floor.filter((p) => chao(p)).map((p) => p.id).join('|'),
    objeto === undefined ? '' : (map.props ?? []).filter((p) => ehCaminhoSobreAAgua(p) && objeto(p)).map((p) => p.id).join('|'),
  ]
  const chave = [piso, ...oQueABeiradaLe(map), ...fora]
  const lista = guardadas.get(map.floor) ?? []
  const pronta = lista.find((g) => g.chave.every((v, i) => v === chave[i]))
  if (pronta !== undefined) return pronta.beirada
  const beirada = montar(map, piso, escondidos)
  guardadas.set(map.floor, [{ chave, beirada }, ...lista].slice(0, GUARDADAS_POR_CHAO))
  return beirada
}

const juntadas = new WeakMap<Wall[], WeakMap<readonly Wall[], Wall[]>>()

/**
 * `walls` mais a beira das plataformas do piso. `de`: onde está quem anda. Fora de todo Chão ele caiu, ou foi posto no vazio, e nada o segura
 * para voltar. `null` = ninguém em lugar nenhum (a malha da sala, da rua): a beira segura sempre.
 */
export function comABeiradaDoCeu(walls: Wall[], map: MapaComPlataformas, piso: number, de: RegionPoint | null, escondidos: EscondidosDoCeu = {}): Wall[] {
  const beirada = beiradaDoAndar(map, piso, escondidos)
  if (beirada === null || beirada.paredes.length === 0) return walls
  if (de !== null && beirada.noAr.sample(de.x, de.y) > 0 && !(beirada.outroChao.bounds !== null && beirada.outroChao.sample(de.x, de.y) <= 0)) return walls
  let porBeira = juntadas.get(walls)
  if (porBeira === undefined) {
    porBeira = new WeakMap()
    juntadas.set(walls, porBeira)
  }
  const pronta = porBeira.get(beirada.paredes)
  if (pronta !== undefined) return pronta
  const juntas = [...walls, ...beirada.paredes]
  porBeira.set(beirada.paredes, juntas)
  return juntas
}

/** O ponto é o céu aberto: a cena tem plataforma neste piso, o fundo dela é o ar, e ali não há Chão nenhum. Ninguém pousa nem assenta. */
export function noVazioDoCeu(map: MapaComPlataformas & Partial<Pick<MapData, 'ladoDeFora'>>, piso: number, escondidos: EscondidosDoCeu = {}): ((p: RegionPoint) => boolean) | null {
  if (map.ladoDeFora === undefined || map.ladoDeFora.desligado === true || familiaDoFundo(map.ladoDeFora.paisagem) !== 'ar') return null
  const beirada = beiradaDoAndar(map, piso, escondidos)
  if (beirada === null) return null
  const { noAr, outroChao } = beirada
  return (p) => noAr.sample(p.x, p.y) > 0 && !(outroChao.bounds !== null && outroChao.sample(p.x, p.y) <= 0)
}
