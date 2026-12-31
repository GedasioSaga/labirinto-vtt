/**
 * AS PLATAFORMAS NO AR no palco (30/12/2026), o mesmo no editor, na tela de quem joga e na imagem. O topo é o Chão com material de sempre; daqui
 * saem duas camadas que o encaixam (`pixi/terrenoDoChao.ts`):
 *
 * - `baixo`, antes do Chão: a sombra solta na nuvem de baixo, os tufos que passam e a lateral pendurada;
 * - `cima`, depois do topo pintado: o piso de grade vazada, a beira de metal, pedra ou rocha, e o parapeito.
 *
 * As tiras são pintadas uma vez por jeito (`texturas/ceu/`) e guardadas. A cada quadro só a sombra, a lateral e os tufos andam uns px, umas 20
 * vezes por segundo e só com alguma na vista: o topo, onde as fichas pisam, nunca se mexe. Quem pede menos movimento vê tudo parado.
 */
import { CanvasSource, Container, Graphics, Matrix, Mesh, MeshGeometry, Sprite, Texture, type Ticker } from 'pixi.js'
import { buildFloorOutline } from '../../lib/floorContour'
import { pieceBounds, type Bounds } from '../../lib/floorSdf'
import { movimentoReduzido, ouvirMovimento } from '../../lib/movimento'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { ehChaoDeFundo, temMaterial } from '../../lib/terrenoDoChao'
import { caixasSeTocam, type Caixa } from '../../lib/texturas'
import { beiradaDoAndar, oQueABeiradaLe, temPlataformaNoAr, type MapaComPlataformas, type TrechoDaBeira } from '../../regras/ceu/beirada'
import { ehPlataformaNoAr, MATERIAL_DA_CARA, plataformaEmVigor, type PlataformaEmVigor } from '../../regras/ceu/plataforma'
import { FORA_DA_LINHA, pintarBeira, pintarParapeito } from '../../texturas/ceu/beiras'
import { pintarFaixa, type Faixa } from '../../texturas/ceu/faixa'
import { pontoDaGrade } from '../../texturas/ceu/grade'
import { pintarLateral } from '../../texturas/ceu/laterais'
import { pintarTufo } from '../../texturas/ceu/tufos'
import type { FloorPiece } from '../../types/map'
import { aneisDaBeira, lateralDaPeca, malhaVazia, tiraDoContorno, type Malha } from './malhaDaBeira'

const GRADE_VAZADA = MATERIAL_DA_CARA.passarela
/** A peça no ar com o piso de grade: o topo dela é daqui, vazado, e não do pintor comum. */
export const temGradeVazada = (peca: FloorPiece): boolean => ehPlataformaNoAr(peca) && peca.material === GRADE_VAZADA

export interface EntradaDasPlataformas {
  readonly cena: string
  readonly mapa: Omit<MapaComPlataformas, 'floor'>
  /** As peças de Chão que esta tela desenha, todas do mesmo piso. */
  readonly floor: FloorPiece[]
}

export interface PlataformasNoAr {
  readonly baixo: Container
  readonly cima: Container
  atualizar: (entrada: EntradaDasPlataformas | null) => void
  ajustarAVista: (vista: Caixa | null) => void
  /** Os mesmos desenhos, parados, em contêineres novos (a imagem exportada); `null` = nenhuma plataforma. */
  pintarAParte: (entrada: EntradaDasPlataformas) => { baixo: Container; cima: Container } | null
  destruir: () => void
}

export interface OpcoesDasPlataformas {
  readonly ticker?: Pick<Ticker, 'add' | 'remove'>
  readonly aoMudarVisibilidade?: (visivel: boolean) => void
}

// ---------- as tiras guardadas ----------

const texturas = new Map<string, { faixa: Faixa; textura: Texture } | null>()

function comoTextura(tela: HTMLCanvasElement, repete: boolean): Texture {
  return new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear', addressModeU: repete ? 'repeat' : 'clamp-to-edge', addressModeV: 'clamp-to-edge' }) })
}

function guardada(chave: string, pintar: () => Faixa | null): { faixa: Faixa; textura: Texture } | null {
  let pronta = texturas.get(chave)
  if (pronta === undefined) {
    const faixa = pintar()
    pronta = faixa === null ? null : { faixa, textura: comoTextura(faixa.tela, true) }
    texturas.set(chave, pronta)
  }
  return pronta
}

let grade: Texture | null | undefined
function texturaDaGrade(): Texture | null {
  if (grade === undefined) {
    const faixa = pintarFaixa(8, 8, (x, y) => pontoDaGrade(x, y, false), [0])
    if (faixa === null) grade = null
    else {
      // Só o miolo da tela: a folga de cima e de baixo é da tira, e aqui ela se repete nos dois rumos.
      const lado = faixa.tela.width
      const tela = document.createElement('canvas')
      tela.width = lado
      tela.height = lado
      tela.getContext('2d')?.drawImage(faixa.tela, 0, -(faixa.tela.height - lado) / 2)
      grade = new Texture({ source: new CanvasSource({ resource: tela, autoGenerateMipmaps: true, scaleMode: 'linear', addressMode: 'repeat' }) })
    }
  }
  return grade
}

const TUFOS = 3
const tufos: (Texture | null)[] = []
function texturaDoTufo(n: number): Texture | null {
  const i = n % TUFOS
  if (tufos[i] === undefined) {
    const tela = pintarTufo(i)
    tufos[i] = tela === null ? null : comoTextura(tela, false)
  }
  return tufos[i] ?? null
}

// ---------- a montagem ----------

/** A sombra na nuvem: poucos px por casa, porque é um borrão. */
const PX_DA_SOMBRA = 6
const LADO_MAXIMO_DA_SOMBRA = 2048
/** Para onde ela cai, em casas, na altura zero e o que a altura toda soma. */
const CAI = { x: 0.35, y: 0.9, maisX: 1.5, maisY: 4.2 } as const
const COR_DA_SOMBRA = '#1b2438'
const ALFA_DA_SOMBRA = 0.4

interface PecaNoAr {
  readonly peca: FloorPiece
  readonly valor: PlataformaEmVigor
  readonly caixa: Bounds
  /** O sorteio parado dela: duas vizinhas não balançam juntas. */
  readonly fase: number
  readonly lateral: Mesh | null
  /** `abaixo`: quanto o tufo passa abaixo da beira de baixo dela. */
  readonly tufos: readonly { readonly sprite: Sprite; readonly fase: number; readonly abaixo: number; readonly largura: number }[]
}

interface Montagem {
  readonly baixo: Container
  readonly cima: Container
  readonly pecas: readonly PecaNoAr[]
  readonly sombra: Sprite | null
  readonly grid: number
  /** De onde os tufos de cada peça vêm, por id, e o instante em que ela mudou de tamanho. */
  readonly vindo: { readonly de: ReadonlyMap<string, Bounds>; readonly desde: number }
  readonly soltar: () => void
}

const DE_LUGAR_NENHUM: Montagem['vindo'] = { de: new Map(), desde: 0 }

/** O sorteio parado de um id, de 0 a 1. */
function sorteDe(id: string): number {
  let h = 2166136261
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return ((h >>> 0) % 9973) / 9973
}

function malhaNoPalco(m: Malha, textura: Texture): Mesh | null {
  if (m.indices.length === 0) return null
  return new Mesh({ geometry: new MeshGeometry({ positions: new Float32Array(m.posicoes), uvs: new Float32Array(m.uvs), indices: new Uint32Array(m.indices) }), texture: textura })
}

/** Os contornos da peça, já sem os buracos postos depois dela. */
function contornosDaPeca(peca: FloorPiece, floor: readonly FloorPiece[]): ReturnType<typeof buildFloorOutline> {
  const depois = floor.slice(floor.indexOf(peca) + 1).filter((p) => p.op === 'subtract' && p.hidden !== true)
  return buildFloorOutline([peca, ...depois], { tolerance: 0.8 })
}

function pintarSombra(pecas: readonly { peca: FloorPiece; valor: PlataformaEmVigor; caixa: Bounds }[], floor: readonly FloorPiece[], grid: number): Sprite | null {
  const folga = (CAI.y + CAI.maisY + 2) * grid
  const minX = Math.min(...pecas.map((p) => p.caixa.minX)) - folga
  const minY = Math.min(...pecas.map((p) => p.caixa.minY)) - folga
  const [largo, alto] = [Math.max(...pecas.map((p) => p.caixa.maxX)) + folga - minX, Math.max(...pecas.map((p) => p.caixa.maxY)) + folga - minY]
  const escala = Math.min(PX_DA_SOMBRA / grid, LADO_MAXIMO_DA_SOMBRA / largo, LADO_MAXIMO_DA_SOMBRA / alto)
  const tela = document.createElement('canvas')
  tela.width = Math.max(1, Math.ceil(largo * escala))
  tela.height = Math.max(1, Math.ceil(alto * escala))
  const ctx = tela.getContext('2d')
  if (ctx === null) return null
  ctx.fillStyle = COR_DA_SOMBRA
  for (const { peca, valor } of pecas) {
    const quanto = valor.altura / 100
    const [dx, dy] = [(CAI.x + CAI.maisX * quanto) * grid, (CAI.y + CAI.maisY * quanto) * grid]
    // Mais alta, mais borrada.
    ctx.filter = `blur(${((0.35 + 0.9 * quanto) * grid * escala).toFixed(1)}px)`
    ctx.beginPath()
    for (const { outer, holes } of contornosDaPeca(peca, floor)) {
      for (const linha of [outer, ...holes]) {
        linha.forEach((p, i) => {
          const [x, y] = [(p.x + dx - minX) * escala, (p.y + dy - minY) * escala]
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.closePath()
      }
    }
    ctx.fill('evenodd')
  }
  const sprite = new Sprite(comoTextura(tela, false))
  sprite.position.set(minX, minY)
  sprite.scale.set(1 / escala)
  sprite.alpha = ALFA_DA_SOMBRA
  return sprite
}

/**
 * O que tapa a grade desta passarela: as outras plataformas (a ponta dela entra por baixo do topo delas) e o piso posto depois. Sobre o Chão
 * que já estava ali as barras aparecem, com ele por baixo.
 */
export function oQueTapaAGrade(peca: FloorPiece, floor: readonly FloorPiece[]): FloorPiece[] {
  const caixa = pieceBounds(peca)
  const ordem = floor.indexOf(peca)
  return floor.filter((p, i) => p.op === 'add' && p.hidden !== true && !temGradeVazada(p) && temMaterial(p) && !ehChaoDeFundo(p) && (ehPlataformaNoAr(p) || i > ordem) && caixasSeTocam(pieceBounds(p), caixa))
}

function pisoDeGrade(peca: FloorPiece, floor: readonly FloorPiece[], grid: number): Graphics | null {
  const textura = texturaDaGrade()
  if (textura === null) return null
  const g = new Graphics()
  // Um filete escuro por baixo das barras: a grade se lê sobre a nuvem clara e sobre a noite.
  const escala = (8 * grid) / textura.width
  for (const { outer, holes } of contornosDaPeca(peca, [...floor, ...oQueTapaAGrade(peca, floor).map((p) => ({ ...p, op: 'subtract' as const }))])) {
    g.poly(outer.flatMap((p) => [p.x, p.y])).fill({ texture: textura, matrix: new Matrix().scale(escala, escala), textureSpace: 'global' })
    for (const furo of holes) g.poly(furo.flatMap((p) => [p.x, p.y])).cut()
  }
  return g
}

function montar({ mapa, floor }: EntradaDasPlataformas, vindo = DE_LUGAR_NENHUM): Montagem | null {
  if (!temPlataformaNoAr(floor)) return null
  const { grid } = mapa
  const primeira = floor.find(ehPlataformaNoAr)
  const beirada = primeira === undefined ? null : beiradaDoAndar({ ...mapa, floor }, pisoDe(primeira))
  if (beirada === null) return null
  const baixo = new Container()
  const cima = new Container()
  for (const no of [baixo, cima]) no.eventMode = 'none'

  const visiveis = floor.filter((p) => ehPlataformaNoAr(p) && p.hidden !== true).flatMap((peca) => (peca.flutua === undefined ? [] : [{ peca, valor: plataformaEmVigor(peca.flutua), caixa: pieceBounds(peca) }]))
  const sombra = pintarSombra(visiveis, floor, grid)
  if (sombra !== null) baixo.addChild(sombra)
  const camadaDosTufos = new Container()
  const camadaDasLaterais = new Container()
  const camadaDaGrade = new Container()
  baixo.addChild(camadaDosTufos, camadaDasLaterais)
  cima.addChild(camadaDaGrade)

  const trechosDe = new Map<FloorPiece, TrechoDaBeira[]>()
  for (const t of beirada.trechos) {
    if (t.dona === null) continue
    const lista = trechosDe.get(t.dona)
    if (lista === undefined) trechosDe.set(t.dona, [t])
    else lista.push(t)
  }
  const pecas = visiveis.map(({ peca, valor, caixa }): PecaNoAr => {
    const fase = sorteDe(peca.id)
    const jeito = { cara: valor.cara, metal: valor.metal, embaixo: valor.embaixo, lateral: Math.round(valor.lateral * 5) / 5 }
    const daLateral = jeito.lateral <= 0 ? null : guardada(`lateral|${Object.values(jeito).join('|')}`, () => pintarLateral(jeito))
    let lateral: Mesh | null = null
    if (daLateral !== null) {
      const m = malhaVazia()
      lateralDaPeca(m, trechosDe.get(peca) ?? [], peca, daLateral.faixa, grid)
      lateral = malhaNoPalco(m, daLateral.textura)
      if (lateral !== null) camadaDasLaterais.addChild(lateral)
    }
    if (temGradeVazada(peca)) {
      const piso = pisoDeGrade(peca, floor, grid)
      if (piso !== null) camadaDaGrade.addChild(piso)
    }
    const [w, h] = [caixa.maxX - caixa.minX, caixa.maxY - caixa.minY]
    // A ponte fina não junta nuvem: o tufo seria maior que ela.
    const quantos = !valor.nuvens.ligado || Math.min(w, h) < 4 * grid ? 0 : 3
    const passam = Array.from({ length: quantos }, (_, i) => {
      const textura = texturaDoTufo(Math.floor(fase * 97) + i)
      if (textura === null) return []
      const sprite = new Sprite(textura)
      const largura = Math.min(w * 0.7, (3.4 + 2.2 * sorteDe(`${peca.id}${i}`)) * grid)
      sprite.anchor.set(0.5)
      sprite.scale.set(largura / textura.width)
      camadaDosTufos.addChild(sprite)
      return [{ sprite, fase: (fase + i / quantos + 0.13 * i) % 1, abaixo: (0.5 + 0.55 * i + valor.lateral * 0.5) * grid, largura }]
    }).flat()
    return { peca, valor, caixa, fase, lateral, tufos: passam }
  })

  // Uma tira por jeito de beira: as pontes da mesma cara saem numa malha só.
  const tiras = new Map<string, { malha: Malha; textura: Texture }>()
  const juntar = (chave: string, pintar: () => Faixa | null, anel: readonly TrechoDaBeira[], serve: (t: TrechoDaBeira) => boolean): void => {
    const pronta = guardada(chave, pintar)
    if (pronta === null) return
    const tira = tiras.get(chave) ?? { malha: malhaVazia(), textura: pronta.textura }
    tiras.set(chave, tira)
    tiraDoContorno(tira.malha, anel, serve, pronta.faixa, FORA_DA_LINHA, grid)
  }
  const valorDe = new Map(visiveis.map(({ peca, valor }) => [peca, valor]))
  const aneis = aneisDaBeira(beirada.trechos)
  for (const parte of ['beira', 'parapeito'] as const) {
    for (const anel of aneis) {
      const jeitos = new Map<string, PlataformaEmVigor>()
      for (const { dona } of anel) {
        const valor = dona === null ? undefined : valorDe.get(dona)
        if (valor !== undefined && (parte === 'beira' || valor.parapeito)) jeitos.set(parte === 'beira' ? `beira|${valor.cara}|${valor.metal}` : `parapeito|${valor.metal}`, valor)
      }
      for (const [chave, { cara, metal }] of jeitos) {
        juntar(chave, () => (parte === 'beira' ? pintarBeira(cara, metal) : pintarParapeito(metal)), anel, ({ dona, aberto }) => {
          const valor = dona === null ? undefined : valorDe.get(dona)
          if (valor === undefined || valor.metal !== metal) return false
          return parte === 'beira' ? valor.cara === cara : valor.parapeito && !aberto
        })
      }
    }
  }
  for (const { malha, textura } of tiras.values()) {
    const no = malhaNoPalco(malha, textura)
    if (no !== null) cima.addChild(no)
  }
  return {
    baixo,
    cima,
    pecas,
    sombra,
    grid,
    vindo,
    soltar: () => {
      // As tiras pintadas são guardadas; a sombra é só desta montagem.
      sombra?.texture.destroy(true)
      for (const no of [baixo, cima]) no.destroy({ children: true })
    },
  }
}

// ---------- o que se mexe ----------

const TICS_POR_SEGUNDO = 20
/** O balanço no máximo: a lateral anda 0,06 de casa, e a sombra respira 0,16. */
const BALANCO = { lateral: 0.06, sombra: 0.16, voltaS: 7 } as const
/** Quanto tempo o tufo leva para passar pela plataforma na velocidade cheia, em segundos. */
const PASSAGEM_S = 26
/** A plataforma que muda de tamanho leva os tufos dela para o lugar novo neste tempo, em segundos: eles andam, não pulam. */
const MUDANCA_S = 3

const mesmoTamanho = (a: Bounds, b: Bounds): boolean => a.maxX - a.minX === b.maxX - b.minX && a.maxY - a.minY === b.maxY - b.minY

/** A caixa por onde os tufos da peça passam no instante `t`. A plataforma arrastada, do mesmo tamanho, os leva na hora. */
function caixaDosTufos({ peca, caixa }: PecaNoAr, { de, desde }: Montagem['vindo'], t: number): Bounds {
  const antes = de.get(peca.id)
  const passou = (t - desde) / MUDANCA_S
  if (antes === undefined || t === 0 || passou >= 1 || mesmoTamanho(antes, caixa)) return caixa
  const k = passou * passou * (3 - 2 * passou)
  const entre = (a: number, b: number): number => a + (b - a) * k
  return { minX: entre(antes.minX, caixa.minX), minY: entre(antes.minY, caixa.minY), maxX: entre(antes.maxX, caixa.maxX), maxY: entre(antes.maxY, caixa.maxY) }
}

/** Põe tudo no lugar no instante `t`, em segundos. No zero, a pose de quem pede menos movimento. */
function mexer({ pecas, sombra, grid, vindo }: Montagem, t: number): void {
  let respira = 0
  for (const peca of pecas) {
    const { valor, fase, lateral, tufos: passam } = peca
    const onda = valor.balanco.ligado ? Math.sin((t / BALANCO.voltaS + fase) * Math.PI * 2) * (t === 0 ? 0 : valor.balanco.valor / 100) : 0
    respira = Math.abs(onda) > Math.abs(respira) ? onda : respira
    if (lateral !== null) lateral.y = onda * BALANCO.lateral * grid
    if (passam.length === 0) continue
    const caixa = caixaDosTufos(peca, vindo, t)
    for (const tufo of passam) {
      const andou = (tufo.fase + (t * valor.nuvens.velocidade) / 100 / PASSAGEM_S) % 1
      const largura = caixa.maxX - caixa.minX + tufo.largura
      tufo.sprite.position.set(caixa.minX - tufo.largura / 2 + largura * andou, caixa.maxY + tufo.abaixo)
      tufo.sprite.alpha = Math.sin(Math.PI * andou) * (0.25 + (0.65 * valor.nuvens.valor) / 100)
    }
  }
  if (sombra !== null) sombra.alpha = ALFA_DA_SOMBRA * (1 + respira * BALANCO.sombra)
}

export function criarPlataformasNoAr({ ticker, aoMudarVisibilidade }: OpcoesDasPlataformas = {}): PlataformasNoAr {
  const baixo = new Container()
  baixo.label = 'plataformasNoArBaixo'
  const cima = new Container()
  cima.label = 'plataformasNoArCima'
  for (const no of [baixo, cima]) no.eventMode = 'none'
  let montagem: Montagem | null = null
  let chaveDeAntes: readonly unknown[] | null = null
  let vista: Caixa | null = null
  let segundos = 0
  let desdeOTic = 0
  let inscrito = false
  let destruido = false

  const naVista = ({ caixa, valor }: PecaNoAr, grid: number): boolean => {
    const folga = (valor.lateral + 3) * grid
    return vista === null || (caixa.minX - folga <= vista.maxX && vista.minX <= caixa.maxX + folga && caixa.minY - folga <= vista.maxY && vista.minY <= caixa.maxY + folga)
  }
  const passo = (t: Pick<Ticker, 'deltaMS'>): void => {
    desdeOTic += t.deltaMS / 1000
    if (desdeOTic < 1 / TICS_POR_SEGUNDO || montagem === null) return
    segundos += Math.min(desdeOTic, 0.25)
    desdeOTic = 0
    mexer(montagem, segundos)
  }
  /** Só bate com alguma plataforma na vista que se mexa. */
  const conferir = (): void => {
    const m = montagem
    const mexe = m !== null && !movimentoReduzido() && m.pecas.some((p) => (p.valor.balanco.ligado || p.valor.nuvens.ligado) && naVista(p, m.grid))
    if (m !== null) {
      for (const p of m.pecas) {
        const aparece = naVista(p, m.grid)
        if (p.lateral !== null) p.lateral.visible = aparece
        for (const { sprite } of p.tufos) sprite.visible = aparece
      }
      if (!mexe && movimentoReduzido()) mexer(m, 0)
    }
    if (mexe === inscrito || ticker === undefined) return
    inscrito = mexe
    if (mexe) ticker.add(passo)
    else ticker.remove(passo)
  }
  const pararDeOuvir = ouvirMovimento(conferir)

  return {
    baixo,
    cima,
    atualizar: (entrada) => {
      if (destruido) return
      const tem = entrada !== null && temPlataformaNoAr(entrada.floor)
      const chave = entrada === null || !tem ? null : [entrada.cena, ...oQueABeiradaLe(entrada.mapa), ...entrada.floor]
      if (chave !== null && chaveDeAntes !== null && chave.length === chaveDeAntes.length && chave.every((v, i) => v === chaveDeAntes?.[i])) return
      const [antes, tinha] = [montagem, montagem !== null]
      const mesmaCena = entrada !== null && chaveDeAntes?.[0] === entrada.cena
      const vindo = antes === null || !mesmaCena ? undefined : { de: new Map(antes.pecas.map((p) => [p.peca.id, caixaDosTufos(p, antes.vindo, segundos)])), desde: segundos }
      chaveDeAntes = chave
      montagem = entrada === null || !tem ? null : montar(entrada, vindo)
      antes?.soltar()
      if (montagem !== null) {
        baixo.addChild(montagem.baixo)
        cima.addChild(montagem.cima)
        mexer(montagem, segundos)
      }
      if ((montagem !== null) !== tinha) aoMudarVisibilidade?.(montagem !== null)
      conferir()
    },
    ajustarAVista: (agora) => {
      vista = agora
      conferir()
    },
    pintarAParte: (entrada) => {
      const parada = montar(entrada)
      if (parada === null) return null
      mexer(parada, 0)
      return { baixo: parada.baixo, cima: parada.cima }
    },
    destruir: () => {
      destruido = true
      pararDeOuvir()
      if (inscrito) ticker?.remove(passo)
      montagem?.soltar()
      montagem = null
      baixo.destroy()
      cima.destroy()
    },
  }
}
