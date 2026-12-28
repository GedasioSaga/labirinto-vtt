/**
 * CONES, MARCAS E ONDAS PARA A JOGADORA (R0.3 de `docs/planos/imersao/ROTINA-ARQUITETURA.md`): o que a vida desenha
 * além da gente, como ela recebe. Tudo já cortado pela vista dela, como o `genteParaJogador`:
 *
 * - o CONE de um guarda só vai se ela vê o guarda (a ficha está na tela dela e o olho dele está à vista), e cada raio
 *   do cone para no primeiro ponto que ela não vê: nunca vai o cone inteiro, nem o pedaço atrás da névoa;
 * - a MARCA "?"/"!" só vai sobre a ficha que ela vê;
 * - a ONDA do barulho só leva as casas que ela vê agora, numa caixa cortada nelas; sem casa à vista, não vai.
 *
 * Nada sai do que ela não vê: guarda em sala secreta fechada, em zona oculta, sob teto, fora da visão, em outra cena
 * ou em camada apagada não manda cone, marca nem onda, e a mesa com ele escondido manda as mesmas mensagens que a
 * mesa sem ele (`net/hostSession.vidaSecreta.test.ts`). Puro: quem chama é `net/vidaNoHost.ts`.
 *
 * A GEOMETRIA DELA (auditoria de 14/12): o cone e a onda que ela recebe são refeitos sobre o mapa do recorte dela (as
 * paredes que ela conhece, sem o que mora na zona oculta e com a porta secreta como parede), e cortados só pela visão e
 * pelo teto. A zona oculta é chão para ela (0.6.39): cortar na borda da zona, ou usar o cone e a onda do mestre (que
 * param nas paredes da tenda), desenharia a forma da zona. A onda vai sem o alcance e sem o custo absoluto: o custo
 * conta a partir da primeira casa que ela vê, e a onda de outro piso, ou nascida em sala secreta fechada, em zona
 * oculta ou debaixo de copa que esconde, não vai.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { ConeDaFicha } from '../vida/cones'
import type { AvisosDaCena } from '../vida/tiro'
import { cellKeyAt, unveiledCellsOf } from '../concealBrush'
import { dentroDoAnel } from '../faixasDoPoligono'
import { watchConePolygon } from '../npcWatch'
import { type Segment, visionSegments } from '../visibility'
import { ABERTURA_DO_CONE_GRAUS, ALCANCE_DO_CONE_CASAS } from '../vida/cones'
import { ondaDoBarulho } from '../vida/ouvir'
import { copaFechadaPara } from '../../regras/copas'
import { type CustosDoSom, ondaPresaNaSala } from '../../regras/vida/onda'
import { vidaDaCenaCompleta } from '../../types/mapa/vida'
import type { MarcaDaVida } from '../vida/tiro'
import { POSICAO_POR_CASA } from './genteParaJogador'
import { activeConcealZones } from './salaSecreta'
import type { PlayerMapView } from './tiposDaVista'

/** Cada raio do cone é conferido a cada meia casa: o primeiro ponto que ela não vê corta o raio ali. */
const PASSO_DO_CORTE_CASAS = 0.5

/** O que vai no campo `vida` além da gente (cada um ausente = nada à vista). */
export interface AvisosDaVidaNoFio {
  /** `[ox, oy, x1, y1, ...]` em 1/16 de casa (inteiro), a ponta primeiro. */
  cones?: number[][]
  /** `[id da ficha, 0 = "?" | 1 = "!"]`. */
  marcas?: [tokenId: string, sinal: number][]
  /** `[coluna, linha, largura, alcance, ...custo de cada casa]`, o custo inteiro, `-1` = nada que ela veja ali. */
  ondas?: number[][]
}

export interface EntradaDaVidaParaJogador {
  cones: readonly ConeDaFicha[]
  avisos: AvisosDaCena
  /** As ondas que ela já recebeu (número da onda no mestre): cada onda vai uma vez só, na tela em que nasce. */
  ondaJaMandada: (id: number) => boolean
  /** O mapa do piso dela nesta cena (as zonas ocultas). */
  mapa: MapData
  /** O piso dela: cone e onda de outro piso não vão. */
  piso: number
  /** O recorte dela agora: o mapa recortado (as fichas que ela vê), a visão, os tetos, as salas secretas fechadas e os olhos dela. */
  vista: Pick<PlayerMapView, 'map' | 'vision' | 'roofs' | 'closedSecretRooms' | 'eyes'>
  zonaReveladaAEla: (zoneId: string) => boolean
  /** R3.3: quem é ela (o playerId). A marca do barulho só vai a quem ouviu; sem isso, nenhuma marca com causa vai. */
  jogador?: string
}

export interface VidaDaJogadoraAlemDaGente {
  avisos: AvisosDaVidaNoFio
  /** As ondas que foram nesta tela (para a sessão anotar como mandadas). */
  ondasMandadas: number[]
}

/** "Ela vê este ponto agora": a visão dela, menos teto, sala secreta fechada e zona oculta não revelada. */
export function pontoAVistaDela(e: Pick<EntradaDaVidaParaJogador, 'mapa' | 'vista' | 'zonaReveladaAEla'>): (p: RegionPoint) => boolean {
  const { vista } = e
  const zonas = activeConcealZones(e.mapa)
    .filter((zona) => !e.zonaReveladaAEla(zona.id))
    .map((zona) => ({ points: zona.points, reveladas: unveiledCellsOf(zona) }))
  return (p) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false
    if (!vista.vision.some((anel) => anel.length >= 3 && dentroDoAnel(p, anel))) return false
    if (vista.roofs.some((teto) => dentroDoAnel(p, teto))) return false
    if (vista.closedSecretRooms.some((s) => dentroDoAnel(p, s.points))) return false
    return !zonas.some((zona) => dentroDoAnel(p, zona.points) && !zona.reveladas.has(cellKeyAt(p)))
  }
}

/**
 * "Este ponto está no chão que ela vê": a visão dela menos o teto. Sem a zona oculta nem a sala secreta fechada: para
 * ela as duas são chão (ou parede, a borda disfarçada), e cortar o cone ou a onda nelas desenharia a forma delas.
 */
function noChaoQueElaVe(vista: EntradaDaVidaParaJogador['vista']): (p: RegionPoint) => boolean {
  return (p) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false
    if (!vista.vision.some((anel) => anel.length >= 3 && dentroDoAnel(p, anel))) return false
    return !vista.roofs.some((teto) => dentroDoAnel(p, teto))
  }
}

/**
 * A COPA QUE ESCONDE (`coberturas.copa.esconde`, item 20): este ponto está debaixo de copa fechada para ela? A pergunta que
 * o recorte faz das fichas do mestre (`faseDasFichasELuzes.ts`), para o que elas deixam no chão e para o som que fazem.
 * Quem abre a copa são os olhos dela (`vista.eyes`), nunca a ficha de um colega. `null` = a copa não esconde ninguém.
 */
export function sobCopaQueEsconde(vista: Pick<PlayerMapView, 'map' | 'vision' | 'eyes'>): ((p: RegionPoint) => boolean) | null {
  const olhos = new Set(vista.eyes.map((olho) => olho.tokenId))
  return copaFechadaPara({
    copa: vista.map.coberturas?.copa,
    carimbos: vista.map.carimbos,
    grid: vista.map.grid,
    fichas: vista.map.tokens.filter((t) => olhos.has(t.id)),
    visao: vista.vision,
  })
}

/**
 * A onda nascida aqui conta um segredo: sala secreta fechada, zona oculta não revelada a ela ou copa fechada que esconde. `oPincelAbre`: a
 * casa da zona que o mestre já revelou com o pincel não é segredo (o aviso do trem, `net/sessao/trensNaSessao.ts`).
 */
export function lugarEscondidoDela(e: Pick<EntradaDaVidaParaJogador, 'mapa' | 'vista' | 'zonaReveladaAEla'>, oPincelAbre = false): (p: RegionPoint) => boolean {
  const zonas = activeConcealZones(e.mapa).filter((zona) => !e.zonaReveladaAEla(zona.id))
  const naZona = (p: RegionPoint): boolean => zonas.some((zona) => dentroDoAnel(p, zona.points) && !(oPincelAbre && unveiledCellsOf(zona).has(cellKeyAt(p))))
  const naFolhagem = sobCopaQueEsconde(e.vista)
  return (p) => e.vista.closedSecretRooms.some((s) => dentroDoAnel(p, s.points)) || naZona(p) || naFolhagem?.(p) === true
}

const noFio = (px: number, grid: number): number => Math.round((px * POSICAO_POR_CASA) / grid)

/**
 * Quanto o contorno do cone pode se afastar do original (em 1/16 de casa, 0,15 casa). Escada do R0.3, degrau 2: o arco
 * de 41 raios vira poucos pontos onde nada o corta, e o envio cabe em 1,5 KB.
 */
const FOLGA_DO_CONE = 2.4

function distanciaAoSegmento(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const comprimento = dx * dx + dy * dy
  const k = comprimento === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / comprimento))
  return Math.hypot(px - (ax + dx * k), py - (ay + dy * k))
}

/** O contorno do cone (no fio, a ponta primeiro) só com os pontos que se afastam mais que a folga da reta que os pula. */
function coneEnxuto(fio: readonly number[]): number[] {
  const n = fio.length / 2
  if (n <= 3) return [...fio]
  const x = (i: number): number => fio[i * 2] ?? 0
  const y = (i: number): number => fio[i * 2 + 1] ?? 0
  const sai = [x(0), y(0), x(1), y(1)]
  /** Os pontos entre `de` e `ate` ficam todos perto da reta de um ao outro. */
  const cabem = (de: number, ate: number): boolean => {
    for (let i = de + 1; i < ate; i += 1) if (distanciaAoSegmento(x(i), y(i), x(de), y(de), x(ate), y(ate)) > FOLGA_DO_CONE) return false
    return true
  }
  let ancora = 1
  while (ancora < n - 1) {
    let ate = ancora + 1
    while (ate + 1 < n && cabem(ancora, ate + 1)) ate += 1
    sai.push(x(ate), y(ate))
    ancora = ate
  }
  return sai
}

/** Os segmentos que podem cortar um cone com o olho em `olho` (o `watchConePolygon` testa cada raio contra todos). */
function segmentosPerto(segmentos: readonly Segment[], olho: RegionPoint, alcance: number): Segment[] {
  return segmentos.filter((s) => Math.max(s.x1, s.x2) >= olho.x - alcance && Math.min(s.x1, s.x2) <= olho.x + alcance && Math.max(s.y1, s.y2) >= olho.y - alcance && Math.min(s.y1, s.y2) <= olho.y + alcance)
}

/**
 * O cone dela, no fio; `null` se não sobra cone. O olho é a ficha como ela a recebe; o arco é refeito sobre as paredes
 * que ela conhece (`segmentos`), e cada raio para no primeiro ponto (a cada meia casa) fora do chão que ela vê.
 */
function coneCortado(cone: ConeDaFicha, olho: RegionPoint, segmentos: readonly Segment[], ve: (p: RegionPoint) => boolean, grid: number): number[] | null {
  const ox = olho.x
  const oy = olho.y
  const alcance = ALCANCE_DO_CONE_CASAS * grid
  const watch = { direcao: (cone.ang * 180) / Math.PI, abertura: ABERTURA_DO_CONE_GRAUS, alcance: ALCANCE_DO_CONE_CASAS }
  const arco = watchConePolygon(olho, watch, grid, segmentosPerto(segmentos, olho, alcance))
  const fio = [noFio(ox, grid), noFio(oy, grid)]
  const passo = PASSO_DO_CORTE_CASAS * grid
  for (let i = 1; i < arco.length; i += 1) {
    const px = arco[i]?.x ?? ox
    const py = arco[i]?.y ?? oy
    const comprimento = Math.hypot(px - ox, py - oy)
    let ate = comprimento
    for (let d = passo; d < comprimento + passo; d += passo) {
      const k = Math.min(d, comprimento) / (comprimento || 1)
      if (ve({ x: ox + (px - ox) * k, y: oy + (py - oy) * k })) continue
      ate = Math.max(0, d - passo)
      break
    }
    const k = ate / (comprimento || 1)
    fio.push(noFio(ox + (px - ox) * k, grid), noFio(oy + (py - oy) * k, grid))
  }
  return fio.length >= 6 ? coneEnxuto(fio) : null
}

/** A caixa da onda (o alcance em volta da origem) toca algum anel da visão dela: sem isso, nem se refaz a onda. */
function ondaPerto(origem: RegionPoint, alcanceCasas: number, vision: readonly (readonly RegionPoint[])[], grid: number): boolean {
  const r = (Math.ceil(alcanceCasas) + 1) * grid
  return vision.some((anel) => {
    let x1 = Number.POSITIVE_INFINITY
    let x2 = Number.NEGATIVE_INFINITY
    let y1 = Number.POSITIVE_INFINITY
    let y2 = Number.NEGATIVE_INFINITY
    for (const p of anel) {
      x1 = Math.min(x1, p.x)
      x2 = Math.max(x2, p.x)
      y1 = Math.min(y1, p.y)
      y2 = Math.max(y2, p.y)
    }
    return x2 >= origem.x - r && x1 <= origem.x + r && y2 >= origem.y - r && y1 <= origem.y + r
  })
}

/**
 * A onda dela: refeita sobre o mapa do recorte dela (`mapaDela`), só nas casas que ela vê, numa caixa cortada nelas;
 * `null` se nenhuma casa à vista. O custo conta da primeira casa que ela vê (a menor fica 0), e no lugar do alcance vai o
 * maior custo mais 1: nada diz de onde veio o som nem até onde ele iria.
 */
function ondaCortada(o: AvisosDaCena['ondas'][number], mapaDela: MapData, ve: (p: RegionPoint) => boolean, grid: number, som: CustosDoSom): number[] | null {
  // R3.3: os custos do som da Cena, e a onda presa na sala secreta (ela está lá dentro) fica presa nela também.
  const solta = ondaDoBarulho(mapaDela, o.onda.origem, o.onda.alcance, o.piso, som)
  const onda = o.presaEm === undefined ? solta : ondaPresaNaSala(solta, o.presaEm, grid)
  const vistas: number[] = []
  let menor = Number.POSITIVE_INFINITY
  let c1 = Number.POSITIVE_INFINITY
  let c2 = Number.NEGATIVE_INFINITY
  let l1 = Number.POSITIVE_INFINITY
  let l2 = Number.NEGATIVE_INFINITY
  for (let i = 0; i < onda.custo.length; i += 1) {
    const custo = onda.custo[i] ?? Number.POSITIVE_INFINITY
    if (!(custo < onda.alcance)) continue
    const c = onda.coluna + (i % onda.largura)
    const l = onda.linha + Math.floor(i / onda.largura)
    if (!ve({ x: (c + 0.5) * grid, y: (l + 0.5) * grid })) continue
    vistas.push(i)
    menor = Math.min(menor, custo)
    c1 = Math.min(c1, c)
    c2 = Math.max(c2, c)
    l1 = Math.min(l1, l)
    l2 = Math.max(l2, l)
  }
  if (vistas.length === 0) return null
  const largura = c2 - c1 + 1
  const custos = new Array<number>(largura * (l2 - l1 + 1)).fill(-1)
  let maior = 0
  for (const i of vistas) {
    const c = onda.coluna + (i % onda.largura)
    const l = onda.linha + Math.floor(i / onda.largura)
    const relativo = Math.round((onda.custo[i] ?? menor) - menor)
    maior = Math.max(maior, relativo)
    custos[(l - l1) * largura + (c - c1)] = relativo
  }
  return [c1, l1, largura, maior + 1, ...custos]
}

/**
 * R3.3, "?" SÓ COM CAUSA QUE ELA VÊ: a marca do barulho vai a quem ouviu o barulho; a da ficha (o guarda estranhou),
 * a quem vê essa ficha; a do mestre, a ninguém. A marca sem causa (o tiro do R0.3) segue indo a quem vê o guarda.
 */
function causaQueElaVe(m: MarcaDaVida, jogador: string | undefined, fichasQueEla: ReadonlyMap<string, RegionPoint>, ve: (p: RegionPoint) => boolean): boolean {
  const causa = m.causa
  if (causa === undefined) return true
  if (causa.tipo === 'mestre' || jogador === undefined) return false
  if (causa.tipo === 'barulho') return causa.ouviram.includes(jogador)
  const ficha = fichasQueEla.get(causa.tokenId)
  return ficha !== undefined && ve(ficha)
}

export function vidaParaJogador(e: EntradaDaVidaParaJogador): VidaDaJogadoraAlemDaGente {
  const grid = e.mapa.grid
  const avisos: AvisosDaVidaNoFio = {}
  const ondasMandadas: number[] = []
  if (grid <= 0 || (e.cones.length === 0 && e.avisos.marcas.length === 0 && e.avisos.ondas.length === 0)) return { avisos, ondasMandadas }
  const ve = pontoAVistaDela(e)
  const veOChao = noChaoQueElaVe(e.vista)
  const fichasQueEla = new Map(e.vista.map.tokens.map((t) => [t.id, t]))
  // As paredes que ela conhece (o mapa do recorte dela), uma vez por tela.
  let segmentos: Segment[] | null = null
  const cones: number[][] = []
  for (const cone of e.cones) {
    const olho = fichasQueEla.get(cone.tokenId)
    if (olho === undefined || cone.piso !== e.piso || !ve(olho)) continue
    segmentos ??= visionSegments(e.vista.map)
    const fio = coneCortado(cone, olho, segmentos, veOChao, grid)
    if (fio !== null) cones.push(fio)
  }
  // A ordem do mestre não conta nada: os cones vão em ordem de posição.
  cones.sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0) || (a[1] ?? 0) - (b[1] ?? 0))
  if (cones.length > 0) avisos.cones = cones
  const marcas: [string, number][] = []
  for (const m of e.avisos.marcas) {
    const t = fichasQueEla.get(m.tokenId)
    if (t !== undefined && ve(t) && causaQueElaVe(m, e.jogador, fichasQueEla, ve)) marcas.push([m.tokenId, m.sinal === '!' ? 1 : 0])
  }
  marcas.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  if (marcas.length > 0) avisos.marcas = marcas
  const ondas: number[][] = []
  const escondido = lugarEscondidoDela(e)
  for (const o of e.avisos.ondas) {
    if (e.ondaJaMandada(o.id) || o.piso !== e.piso || escondido(o.onda.origem) || !ondaPerto(o.onda.origem, o.onda.alcance, e.vista.vision, grid)) continue
    const fio = ondaCortada(o, e.vista.map, veOChao, grid, vidaDaCenaCompleta(e.mapa.vidaDaCena).som)
    if (fio === null) continue
    ondas.push(fio)
    ondasMandadas.push(o.id)
  }
  if (ondas.length > 0) avisos.ondas = ondas
  return { avisos, ondasMandadas }
}
