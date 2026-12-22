import { AlphaFilter, BlurFilter, Container, Graphics, type Geometry, type Mesh, type Renderer, type Shader, type TextureSource } from 'pixi.js'
import { desenhadoLigado } from '../lib/estiloDoMapa'
import { assinarPeriodoDaSombra, forcaDaSombraAgora, sombrasNovasLigadas } from '../lib/sombra'
import { assinarTracosDesenhados, pedirFaceDoTraco, type FaceCarregada } from '../texturas/desenhado/carregadorDoTraco'
import { rampaDoTom } from '../texturas/desenhado/movel'
import { ITENS_DA_PAREDE, lerParamsDaParede, malhasDasParedes, type CadeiaDaParede, type FaceDaPorta, type ItemDaParede, type PapelDaParede, type ParamsDaParede, type PortaDaCadeia } from '../texturas/desenhado/parede'
import { FORMAS_DA_PORTA, ID_DA_FORMA, lerPlanoDaPorta, type EstadoDaFolha } from '../texturas/desenhado/porta'
import type { DoorKind, DoorState } from '../types/map'
import { corDaPortaNoMapa } from './drawDoors'
import { assinarPortasAnimando, portaAnimando, publicarFolhasDesenhadas } from './portasDesenhadas'
import { CASA_DO_TRACO, type AlturaDoTraco } from '../texturas/desenhado/traco'
import type { Rgb } from '../texturas/ruido'
import { SELECTION_COLOR } from './constants'
import { clampWallWidth, drawWallMarks, drawWalls, groupWallChains, isClosedChain, selectionOutlineWidth, traceWallChain, wallColorFor, type WallWithStyle } from './drawWalls'
import { atlasDasRampas, chaveDaCor, meshDoContorno, meshDoMiolo, paredeCompila } from './malhaDaParede'
import { soltarMesh, texturaDoTraco, type ImagemNaPlaca } from './malhaDoTraco'
import { assinarMateriais } from '../texturas/paredes/materiais'
import { criarPintorDeMateriais, pintarSelecaoDosMateriais, texturaPronta, type ParedeComMaterial } from './paredesComMaterial'

/**
 * AS PAREDES NO ESTILO DESENHADO (plano de 29/10/2026, F4b; CONTRATO.md 11.15),
 * por nó da faixa das paredes (editor e jogador). Dentro do nó, de baixo para
 * cima:
 *  1. `vetor`: o Atual de sempre (`drawWalls`), quando o mapa não é Desenhado,
 *     as imagens ainda não chegaram ou o shader não compilou; no Desenhado, só
 *     as paredes de Linha (`Wall.feitio`), que a pedra cobre no encontro;
 *  2. `abaixo`: o contorno amarelo da seleção (parede, Sala), por baixo, como no Atual;
 *  3. a SOMBRA: a faixa inteira de todas as paredes, andada 5 px na direção
 *     (7, 11), desfocada e com alfa 0,25 (a união antes do alfa: sem dobra no cruzamento);
 *  4. o CONTORNO: a faixa inteira de todas as cadeias no valor 0,10 da rampa;
 *  5. os MIOLOS: a alvenaria pela espessura (Baixo lajes, Médio blocos, Alto
 *     muralha), na ordem da referência: o T primeiro, a mais fina, a fechada por
 *     último. O miolo de uma apaga o contorno da outra: o T e o cruzamento se fundem;
 *  6. as PAREDES COM TEXTURA (`Wall.material`, `paredesComMaterial.ts`), em
 *     qualquer estilo: saem da linha e da pedra e vêm aqui, com a seleção delas
 *     no `abaixo`;
 *  7. `acima`: as marcas do editor (a invisível e a passagem tracejadas).
 *
 * A janela e a grade não partem a cadeia: são trechos dela com a imagem
 * própria. A porta também, desde o lote 18 (CONTRATO 11.16), quando as imagens
 * das portas chegaram: a parede pinta o vão (ombreiras e soleira) e, na porta
 * parada, a folha por cima, na cor da porta (`portasDesenhadas.ts` avisa
 * `drawDoors.ts`, que pula a folha e guarda o resto). Sem as imagens das portas,
 * a porta parte a cadeia e o vão é do Atual. A visão, a névoa e o bloqueio não
 * passam por aqui: só o desenho muda.
 *
 * A espessura é do MUNDO só no Desenhado (decisão do usuário): fina 12, média
 * 20, grossa 32 px do traço (vezes `grid / 64`); a contínua passa direto. No
 * Atual e no Simples, a parede continua em px de tela.
 */

type Pt = readonly [number, number]

export interface PedidoDasParedes {
  /** As paredes que saem na tela (o jogador: só as perto da ficha e as já vistas). */
  readonly walls: WallWithStyle[]
  /** As paredes de que saem as cadeias (o jogador manda todas as do nó: a sequência é a mesma do mestre). */
  readonly todas?: readonly WallWithStyle[]
  readonly selectedWallId: string | null
  readonly cameraScale: number
  readonly rendererResolution: number
  readonly highlightedRegionId: string | null
  readonly marcarPassagem: boolean
  readonly grid: number
}

export interface PintorDeParedes {
  desenhar: (no: Container, pedido: PedidoDasParedes) => void
  destroy: () => void
}

/** Os ids do pacote (CONTRATO 11.15). */
const ID_DA_PAREDE = 'parede'
const ID_DA_JANELA = 'janela'
const ID_DA_GRADE = 'grade-de-prisao'

/** O desvio da sombra de três caixas, como desvio do gaussiano do Pixi (5 tomadas: 1,29 do passo). */
const DESVIO_POR_FORCA = 1.29
/** A resolução dos alvos do filtro da sombra (relativa à tela). */
const RESOLUCAO_DA_SOMBRA = 0.5

interface PortaCarregada extends FaceDaPorta {
  readonly carregada: FaceCarregada
}

interface Tinta {
  readonly parede: FaceCarregada
  readonly janela: FaceCarregada | null
  readonly grade: FaceCarregada | null
  /** As portas que chegaram e servem (lote 18); vazio = a porta do Atual. */
  readonly portas: Partial<Record<DoorKind, PortaCarregada>>
  readonly params: ParamsDaParede
}

/** A tinta pronta (a da parede é obrigatória; sem a janela ou a grade, a parede vale por elas). */
function tintaPronta(): Tinta | null {
  const parede = pedirFaceDoTraco(ID_DA_PAREDE)
  const janela = pedirFaceDoTraco(ID_DA_JANELA)
  const grade = pedirFaceDoTraco(ID_DA_GRADE)
  if (parede === null) return null
  const params = lerParamsDaParede(parede.bruto)
  if (params === null) return null
  const portas: Partial<Record<DoorKind, PortaCarregada>> = {}
  for (const forma of FORMAS_DA_PORTA) {
    const carregada = pedirFaceDoTraco(ID_DA_FORMA[forma])
    const plano = carregada === null ? null : lerPlanoDaPorta(carregada.bruto)
    if (carregada !== null && plano !== null) portas[forma] = { carregada, face: carregada.face, plano }
  }
  return { parede, janela, grade, portas, params }
}

// ---------- as cadeias com as paredes do app ----------

/**
 * PEDRA OU LINHA (`Wall.feitio`, pedido de 29/10/2026): a parede de linha fica
 * fora da cadeia de pedra e sai como no Atual (`drawWalls`, a linha fina na cor
 * dela, com a janela, a grade e a porta de hoje), por baixo da alvenaria. No
 * encontro, a pedra termina na quina (o corte reto da ponta da cadeia) e a linha
 * encosta nela por baixo, sem buraco.
 */
function emLinha(w: WallWithStyle): boolean {
  return w.feitio === 'linha'
}

function papelDe(w: WallWithStyle): PapelDaParede {
  if (w.door !== null) return 'porta'
  if (w.janela !== true) return 'parede'
  return w.grade === true ? 'grade' : 'janela'
}

/** A espessura em px do traço: o degrau pelo `parede.espessuraDoDegrauPx`; a contínua (px do mundo) passa direto. */
function espessuraDoTraco(w: Pick<WallWithStyle, 'thickness'>, p: ParamsDaParede, k: number): number {
  const t = w.thickness
  if (typeof t === 'number' && Number.isFinite(t)) return clampWallWidth(t) / k
  return t === 'thin' || t === 'thick' ? p.degrau[t] : p.degrau.medium
}

let daUltimaFace: { readonly bruto: unknown; readonly params: ParamsDaParede | null } | null = null

/**
 * A espessura da parede de pedra na tela, em px do mundo: bem mais grossa que a linha do Atual. `null` = ela sai na
 * linha (outro estilo, parede de Linha, a imagem ainda não chegou). A sombra do chão nasce desta beira (`sombra/`).
 */
export function espessuraDaPedra(w: Pick<WallWithStyle, 'thickness' | 'feitio'>, grid: number): number | null {
  if (!desenhadoLigado() || w.feitio === 'linha') return null
  const parede = pedirFaceDoTraco(ID_DA_PAREDE)
  if (parede === null) return null
  if (daUltimaFace === null || daUltimaFace.bruto !== parede.bruto) daUltimaFace = { bruto: parede.bruto, params: lerParamsDaParede(parede.bruto) }
  const { params } = daUltimaFace
  const k = grid / CASA_DO_TRACO
  return params === null ? null : espessuraDoTraco(w, params, k) * k
}

function rgbDe(cor: number): Rgb {
  return [(cor >> 16) & 255, (cor >> 8) & 255, cor & 255]
}

function invertida<T extends WallWithStyle>(cadeia: readonly T[]): T[] {
  return [...cadeia].reverse().map((w) => ({ ...w, x1: w.x2, y1: w.y2, x2: w.x1, y2: w.y1 }))
}

const PERTO = 1e-6

function mesmoPonto(ax: number, ay: number, bx: number, by: number): boolean {
  return Math.abs(ax - bx) < PERTO && Math.abs(ay - by) < PERTO
}

/**
 * As cadeias soltas que se tocam ponta com ponta viram uma (a parede solta não tem
 * `regionEdgeIndex`): a janela de uma parede solta emenda na vizinha e o L de duas
 * soltas fecha em esquadro. Três pontas no mesmo ponto: junta o par mais reto; a
 * terceira fica como o T.
 */
function juntarSoltas<T extends WallWithStyle>(cadeias: T[][], quebra: (a: T, b: T) => boolean): T[][] {
  const lista = cadeias.map((c) => [...c])
  for (let volta = 0; volta < 10000; volta += 1) {
    let feito = false
    const pontas: { i: number; fim: boolean; x: number; y: number; dx: number; dy: number }[] = []
    lista.forEach((c, i) => {
      if (c.length === 0 || isClosedChain(c)) return
      const a = c[0]
      const b = c[c.length - 1]
      const la = Math.hypot(a.x2 - a.x1, a.y2 - a.y1) || 1
      const lb = Math.hypot(b.x2 - b.x1, b.y2 - b.y1) || 1
      pontas.push({ i, fim: false, x: a.x1, y: a.y1, dx: (a.x2 - a.x1) / la, dy: (a.y2 - a.y1) / la })
      pontas.push({ i, fim: true, x: b.x2, y: b.y2, dx: (b.x1 - b.x2) / lb, dy: (b.y1 - b.y2) / lb })
    })
    let melhor: { p: (typeof pontas)[number]; q: (typeof pontas)[number]; reto: number } | null = null
    for (let u = 0; u < pontas.length; u += 1) {
      for (let v = u + 1; v < pontas.length; v += 1) {
        const p = pontas[u]
        const q = pontas[v]
        if (p.i === q.i || !mesmoPonto(p.x, p.y, q.x, q.y)) continue
        const wp = p.fim ? lista[p.i][lista[p.i].length - 1] : lista[p.i][0]
        const wq = q.fim ? lista[q.i][lista[q.i].length - 1] : lista[q.i][0]
        if (quebra(wp, wq)) continue
        const reto = -(p.dx * q.dx + p.dy * q.dy)
        if (melhor === null || reto > melhor.reto) melhor = { p, q, reto }
      }
    }
    if (melhor !== null) {
      // O sentido de quem já vem riscado na ordem fica (a sequência dos blocos sai do id da primeira).
      const { p, q } = melhor
      const [primeira, segunda] = p.fim ? [p, q] : q.fim ? [q, p] : [q, p]
      const A = primeira.fim ? lista[primeira.i] : invertida(lista[primeira.i])
      const B = segunda.fim ? invertida(lista[segunda.i]) : lista[segunda.i]
      lista[primeira.i] = [...A, ...B]
      lista[segunda.i] = []
      feito = true
    }
    if (!feito) break
  }
  return lista.filter((c) => c.length > 0)
}

/** O estado da folha (a trancada é cheia aberta ou fechada, como em `drawDoors`); `null` = a porta anda. */
function estadoDaFolha(id: string, door: DoorState): EstadoDaFolha | null {
  if (door.secret === true) return 'secreta'
  if (portaAnimando(id)) return null
  return door.locked || !door.open ? 'fechada' : 'aberta'
}

/**
 * As cadeias Desenhadas de um nó: as paredes desenháveis (não invisíveis), em px do mundo.
 * `comPortas`: a porta entra na cadeia como trecho (lote 18); senão ela parte a cadeia, como antes.
 * A porta nunca parte a cadeia pela espessura ou pela cor: a cadeia é da parede.
 */
function cadeiasDoNo(todas: readonly WallWithStyle[], saem: ReadonlySet<string>, p: ParamsDaParede, k: number, linhaDaCor: (c: Rgb) => number, comPortas: boolean): CadeiaDaParede[] {
  const solidas = todas.filter((w) => (comPortas || w.door === null) && w.hidden !== true && !emLinha(w) && Math.hypot(w.x2 - w.x1, w.y2 - w.y1) > PERTO)
  const quebra = (a: WallWithStyle, b: WallWithStyle): boolean =>
    a.door === null && b.door === null && (espessuraDoTraco(a, p, k) !== espessuraDoTraco(b, p, k) || wallColorFor(a) !== wallColorFor(b))
  const cadeias = juntarSoltas(groupWallChains(solidas, quebra), quebra)
  const out: CadeiaDaParede[] = []
  for (const solta of cadeias) {
    const fechada = isClosedChain(solta)
    // A fechada com porta começa logo depois da primeira porta (CONTRATO 11.16): o começo não
    // depende da ordem em que as soltas se juntaram, e a sequência dos blocos fica a da referência.
    const iPorta = fechada ? solta.findIndex((w) => w.door !== null) : -1
    const c = iPorta < 0 ? solta : [...solta.slice(iPorta + 1), ...solta.slice(0, iPorta + 1)]
    const pontos: Pt[] = [[c[0].x1, c[0].y1]]
    for (const w of c) pontos.push([w.x2, w.y2])
    if (fechada) pontos.pop()
    const dono = c.find((w) => w.door === null) ?? c[0]
    const temPorta = c.some((w) => w.door !== null)
    out.push({
      id: c[0].id,
      pontos,
      papeis: c.map(papelDe),
      desenha: c.map((w) => saem.has(w.id)),
      fechada,
      espessura: espessuraDoTraco(dono, p, k),
      linha: linhaDaCor(rgbDe(wallColorFor(dono))),
      portas: temPorta ? c.map((w): PortaDaCadeia | null => (w.door === null ? null : { id: w.id, forma: w.door.kind, estado: estadoDaFolha(w.id, w.door), linha: linhaDaCor(rgbDe(corDaPortaNoMapa(w.door))) })) : undefined,
    })
  }
  return out
}

// ---------- o pintor ----------

const rampasGuardadas = new Map<string, Float32Array>()
const SEM_FOLHAS: ReadonlyMap<string, number> = new Map()

function rampaDa(cor: Rgb, p: ParamsDaParede): Float32Array {
  const chave = chaveDaCor(cor)
  let r = rampasGuardadas.get(chave)
  if (r === undefined) {
    r = rampaDoTom(cor, p.rampa)
    rampasGuardadas.set(chave, r)
  }
  return r
}

function faceDoItem(t: Tinta, item: ItemDaParede): FaceCarregada {
  if (item === 'porta') return t.portas.normal?.carregada ?? t.parede
  if (item === 'porta-dupla') return t.portas.double?.carregada ?? t.parede
  if (item === 'porta-portao') return t.portas.gate?.carregada ?? t.parede
  return (item === 'janela' ? t.janela : item === 'grade' ? t.grade : null) ?? t.parede
}

/** A margem do anti-serrilhado em px do mundo: fixa de 100% para cima (o zoom não refaz a malha). */
function pxDaTela(escala: number): number {
  return 1 / Math.min(1, Number.isFinite(escala) && escala > 0 ? escala : 1)
}

export function criarPintorDeParedes(): PintorDeParedes {
  const vetor = new Graphics()
  const abaixo = new Graphics()
  const acima = new Graphics()
  const desenhado = new Container()
  const sombra = new Container()
  const sombraG = new Graphics()
  // A sombra é borrada: meia resolução basta e os alvos do filtro pesam um quarto na placa.
  const desfoque = new BlurFilter({ strength: 4, quality: 3, resolution: RESOLUCAO_DA_SOMBRA })
  // A força da sombra única (`lib/sombra.ts`, Fase 6; era 0,25), mais fraca à tarde e à noite.
  const alfaDaSombra = new AlphaFilter({ alpha: forcaDaSombraAgora(), resolution: RESOLUCAO_DA_SOMBRA })
  sombra.once('destroyed', assinarPeriodoDaSombra(() => {
    alfaDaSombra.alpha = forcaDaSombraAgora()
  }))
  for (const n of [vetor, abaixo, acima, desenhado, sombra, sombraG]) n.eventMode = 'none'
  sombra.addChild(sombraG)
  sombra.filters = [desfoque, alfaDaSombra]
  let no: Container | null = null
  let ultimo: PedidoDasParedes | null = null
  let semShader = false
  let conferido: Renderer | null = null
  let meshes: Mesh<Geometry, Shader>[] = []
  let atlas: TextureSource | null = null
  let chaveDaMalha = ''
  const imagens = new Map<string, { face: FaceCarregada; img: ImagemNaPlaca }>()

  desenhado.onRender = (renderer: Renderer) => {
    if (conferido === renderer || meshes.length === 0) return
    conferido = renderer
    if (!paredeCompila(renderer)) {
      semShader = true
      if (no !== null && ultimo !== null) desenhar(no, ultimo)
    }
  }

  const pararDeOuvir = assinarTracosDesenhados(() => {
    if (no !== null && ultimo !== null) desenhar(no, ultimo)
  })
  // A porta que começa ou acaba de andar: o vão sem folha, ou a folha de volta.
  const pararDeOuvirAsPortas = assinarPortasAnimando(() => {
    if (no !== null && ultimo !== null) desenhar(no, ultimo)
  })
  // A parede com textura sai como linha até a imagem do material chegar; chegou, repinta.
  const materiais = criarPintorDeMateriais()
  const pararDeOuvirOsMateriais = assinarMateriais(() => {
    if (no !== null && ultimo !== null) desenhar(no, ultimo)
  })
  /** O dono das folhas que este pintor publica (`portasDesenhadas.ts`). */
  const dono = {}

  function soltarMalhas(): void {
    for (const m of meshes) {
      desenhado.removeChild(m)
      soltarMesh(m)
    }
    meshes = []
    atlas?.destroy()
    atlas = null
    sombraG.clear()
    chaveDaMalha = ''
  }

  function soltarImagens(): void {
    for (const { img } of imagens.values()) {
      img.cor.destroy()
      img.relevo.destroy()
    }
    imagens.clear()
  }

  function imagemDe(t: Tinta, item: ItemDaParede, altura: AlturaDoTraco): ImagemNaPlaca {
    const face = faceDoItem(t, item)
    const chave = `${item}:${altura}`
    const pronta = imagens.get(chave)
    if (pronta !== undefined && pronta.face === face) return pronta.img
    if (pronta !== undefined) {
      pronta.img.cor.destroy()
      pronta.img.relevo.destroy()
    }
    const medidas = face.face.alturas[altura]
    const img: ImagemNaPlaca = {
      cor: texturaDoTraco(face.imagens[altura].cor, false),
      relevo: texturaDoTraco(face.imagens[altura].relevo, true),
      acimaPx: face.face.acimaPx,
      hPx: medidas.hPx,
      largura: medidas.largura,
      altura: medidas.altura,
    }
    imagens.set(chave, { face, img })
    return img
  }

  function montar(alvo: Container): void {
    if (no === alvo) return
    no = alvo
    desenhado.addChildAt(sombra, 0)
    alvo.addChild(vetor, abaixo, desenhado, materiais.container, acima)
  }

  /** A seleção das paredes de pedra por baixo, na espessura do mundo (a do Atual, e a da linha, é de tela). */
  function pintarSelecao(pedido: PedidoDasParedes, pedra: readonly WallWithStyle[], larguraDe: (w: WallWithStyle) => number): void {
    abaixo.clear()
    const borda = 2 * selectionOutlineWidth(pedido.cameraScale)
    if (pedido.highlightedRegionId !== null) {
      const proprias = pedra.filter((w) => w.regionId === pedido.highlightedRegionId)
      for (const cadeia of groupWallChains(proprias, () => false)) {
        traceWallChain(abaixo, cadeia)
        abaixo.stroke({ width: Math.max(...cadeia.map(larguraDe)) + borda, color: SELECTION_COLOR, cap: 'square', join: 'miter' })
      }
    }
    const escolhida = pedido.selectedWallId === null ? undefined : pedra.find((w) => w.id === pedido.selectedWallId && w.door === null)
    if (escolhida !== undefined) {
      abaixo.moveTo(escolhida.x1, escolhida.y1).lineTo(escolhida.x2, escolhida.y2)
      abaixo.stroke({ width: larguraDe(escolhida) + borda, color: SELECTION_COLOR, cap: 'square' })
    }
  }

  /** `comTextura`: as paredes que saem com textura, fora da linha e da pedra; aqui só entram as marcas delas. */
  function pintarAtual(pedido: PedidoDasParedes, comTextura: readonly ParedeComMaterial[]): void {
    soltarMalhas()
    publicarFolhasDesenhadas(dono, SEM_FOLHAS)
    sombra.visible = false
    abaixo.clear()
    if (pedido.marcarPassagem && comTextura.length > 0) drawWallMarks(acima, [...comTextura], pedido.cameraScale, pedido.rendererResolution)
    else acima.clear()
    drawWalls(vetor, pedido.walls, pedido.selectedWallId, pedido.cameraScale, pedido.rendererResolution, pedido.highlightedRegionId, pedido.marcarPassagem)
  }

  function pintarDesenhado(pedido: PedidoDasParedes, t: Tinta, comTextura: readonly ParedeComMaterial[]): void {
    // As de linha no `vetor`, por baixo da pedra, com a seleção e as marcas do Atual
    // (`drawWalls` limpa antes; sem parede de linha, fica vazio como antes).
    const pedra = pedido.walls.filter((w) => !emLinha(w))
    drawWalls(vetor, pedido.walls.filter(emLinha), pedido.selectedWallId, pedido.cameraScale, pedido.rendererResolution, pedido.highlightedRegionId, pedido.marcarPassagem)
    // Com as sombras novas (`pixi/sombra/`), a parede não joga a dela.
    sombra.visible = !sombrasNovasLigadas()
    const k = pedido.grid / CASA_DO_TRACO
    const p = t.params
    pintarSelecao(pedido, pedra, (w) => (w.door === null ? espessuraDoTraco(w, p, k) * k : 0))
    if (pedido.marcarPassagem) drawWallMarks(acima, [...pedra, ...comTextura], pedido.cameraScale, pedido.rendererResolution)
    else acima.clear()
    // A sombra: só o desfoque acompanha o zoom (px da tela), a malha não.
    const sigma = p.sombra.borraoPx * k * 0.5
    desfoque.strength = Math.max(0.01, (sigma * pedido.cameraScale * RESOLUCAO_DA_SOMBRA) / DESVIO_POR_FORCA)
    alfaDaSombra.alpha = p.sombra.alfa
    const m = pxDaTela(pedido.cameraScale)
    const todas = pedido.todas ?? pedido.walls
    // A malha só se refaz quando muda o que ela desenha (o zoom de 100% para cima não refaz).
    const chave = JSON.stringify([
      pedido.grid,
      m,
      todas.map((w) => [w.id, w.x1, w.y1, w.x2, w.y2, w.door === null ? null : [w.door.kind, w.door.open, w.door.locked, w.door.secret === true, w.door.cor ?? null, portaAnimando(w.id)], w.hidden === true, w.janela === true, w.grade === true, emLinha(w), w.thickness, w.color, w.regionId, w.regionEdgeIndex]),
      pedido.walls.map((w) => w.id),
      [t.parede.face.id, t.janela?.face.id, t.grade?.face.id, ...FORMAS_DA_PORTA.map((f) => t.portas[f]?.face.id)],
    ])
    if (chave === chaveDaMalha) return
    soltarMalhas()
    chaveDaMalha = chave
    const cores: Rgb[] = []
    const linhaDaCor = (c: Rgb): number => {
      const i = cores.findIndex((x) => x[0] === c[0] && x[1] === c[1] && x[2] === c[2])
      if (i >= 0) return i
      cores.push(c)
      return cores.length - 1
    }
    const saem = new Set(pedido.walls.map((w) => w.id))
    const comPortas = FORMAS_DA_PORTA.some((f) => t.portas[f] !== undefined)
    const cadeias = cadeiasDoNo(todas, saem, p, k, linhaDaCor, comPortas)
    const faces = { parede: t.parede.face, janela: t.janela?.face ?? null, grade: t.grade?.face ?? null, portas: t.portas }
    const malhas = malhasDasParedes(cadeias, faces, p, pedido.grid, m)
    publicarFolhasDesenhadas(dono, malhas.portas)
    if (cores.length === 0) return
    const at = atlasDasRampas(cores.map((c) => rampaDa(c, p)))
    atlas = at
    // 1. A sombra: a faixa inteira de todas, andada; o desfoque e o alfa são do filtro (a união antes do alfa).
    const desl = p.sombra.deslocamentoPx * k
    sombra.position.set(p.sombra.direcao[0] * desl, p.sombra.direcao[1] * desl)
    sombraG.clear()
    for (const f of malhas.faixas) sombraG.poly(f.flatMap((q) => [q[0], q[1]]))
    if (malhas.faixas.length > 0) sombraG.fill({ color: p.sombra.cor })
    const por = (mesh: Mesh<Geometry, Shader>): void => {
      meshes.push(mesh)
      desenhado.addChild(mesh)
    }
    // 2. O contorno de todas as cadeias.
    if (malhas.contorno !== null) por(meshDoContorno(malhas.contorno, at, cores.length, p.contorno.valor))
    // 3. Os miolos, lote por lote (a ordem da referência), a parede antes da janela e da grade.
    // 4. As folhas das portas paradas, por cima de todos os miolos (lote 18).
    for (const lote of [...malhas.miolos, ...malhas.folhas]) {
      for (const item of ITENS_DA_PAREDE) {
        const malha = lote.malhas[item]
        if (malha === null) continue
        por(meshDoMiolo(malha, imagemDe(t, item, lote.altura), faceDoItem(t, item).face.luz, at, cores.length))
      }
    }
  }

  function desenhar(alvo: Container, pedido: PedidoDasParedes): void {
    montar(alvo)
    ultimo = pedido
    // As de textura saem da linha e da pedra (inclusive das cadeias do Desenhado, `todas`).
    const comTextura = pedido.walls.filter(texturaPronta)
    const resto: PedidoDasParedes =
      comTextura.length === 0 && !(pedido.todas ?? []).some(texturaPronta)
        ? pedido
        : { ...pedido, walls: pedido.walls.filter((w) => !texturaPronta(w)), todas: pedido.todas?.filter((w) => !texturaPronta(w)) }
    const tinta = desenhadoLigado() && !semShader ? tintaPronta() : null
    if (tinta === null) pintarAtual(resto, comTextura)
    else pintarDesenhado(resto, tinta, comTextura)
    // Os encontros saem de todas as paredes com textura do nó (o jogador só desenha as de perto).
    materiais.pintar(comTextura, pedido.grid, pedido.todas)
    if (comTextura.length > 0) pintarSelecaoDosMateriais(abaixo, comTextura, pedido)
  }

  return {
    desenhar,
    destroy: () => {
      pararDeOuvir()
      pararDeOuvirAsPortas()
      pararDeOuvirOsMateriais()
      materiais.destroy()
      publicarFolhasDesenhadas(dono, SEM_FOLHAS)
      soltarMalhas()
      soltarImagens()
      desenhado.onRender = null
      for (const n of [vetor, abaixo, acima, sombraG]) n.destroy()
      sombra.destroy()
      desenhado.destroy()
      desfoque.destroy()
      alfaDaSombra.destroy()
      no = null
      ultimo = null
    },
  }
}
