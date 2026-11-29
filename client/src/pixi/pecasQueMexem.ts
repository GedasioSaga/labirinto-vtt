import { Container, Graphics, GraphicsContext } from 'pixi.js'
import type { MapData, Prop } from '../types/map'
import { rotationToRadians } from '../lib/itemTransform'
import { acesoNaAnimacao, anguloDaAnimacao, ehMovelQueMexe, pivoNoObjeto, type AnimacaoDoMovel, type EscalaDoPivo } from '../lib/mobilia/animadores'
import { normalizarVersaoDoMovel } from '../lib/mobilia/versoes'
import { tresQuartosAtivo } from '../lib/mobilia/vistaTresQuartos'
import { saiComTextura } from '../lib/mobilia/desenhoDoMovel'
import { meioTermoLigado } from '../lib/estiloDoMapa'
import { rotatePointAround, rotationTrig } from '../lib/roomRotation'
import type { ModuloDoRaster } from './drawPropSilhouettes'
import type { ImagemDoMovel, MovelParaImagem } from './rasterDosMoveis'

/**
 * AS PEÇAS QUE MEXEM e o VAPOR dos móveis (I0-e ligado na tela em 29/11/2026; plano de arte por tema,
 * `docs/design/arte-temas/PLANO.md`, regra 7): `girar` (engrenagem, ponteiros, planetário, redemoinho do portal),
 * `oscilar` (pêndulo do relógio, lâmina pendular), `piscar` (semáforo no Ciclo) e `vapor` (caldeira, respiradouro,
 * caldeirão verde). Moram no MESMO relógio e na mesma camada da chama (`chamasDasFogueiras.ts` cuida do relógio, do
 * "menos movimento", da névoa e da tela do jogador), como o fio de água e as pás do vento.
 *
 * O móvel sai no mapa como a PARTE PARADA (a imagem de baixo, `parteParadaDoMovel`) e, por cima, um nó por objeto:
 *
 *   nó (posição = o meio do objeto, sem giro)
 *     ├ plano (gira com o objeto)
 *     │   └ pivô de cada peça (no pivô dela; GIRA a peça: o ângulo da animação)
 *     │       └ corpo (volta o pivô e desfaz o quarto de volta pintado na imagem)
 *     │           └ desenho (Graphics com a imagem da peça em repouso, do raster dos móveis)
 *     └ vapor (no pivô já girado com o objeto; as nuvens sobem para cima da tela)
 *
 * Cada peça é uma imagem própria, do mesmo raster da parte parada (`DesenhoDoMovel.parte`), pintada uma vez por
 * tamanho e nível: por quadro só muda o giro do pivô (girar, oscilar), o alpha do desenho (piscar) ou a posição,
 * escala e alpha das nuvens (vapor). Com "menos movimento" a pose é o REPOUSO: o giro zero e o aceso, que é a imagem
 * inteira do catálogo; o vapor fica em duas nuvens paradas, como a fumaça do fogo.
 *
 * As peças de um objeto andam no mesmo relógio (`atrasoMs`, um só por objeto): as rodas do Par engrenam e os
 * ponteiros do mostrador guardam a razão de 12 para 1. Dois objetos, cada um no seu atraso, não mexem juntos.
 */

/** O que o nó lê do objeto: o lugar, a vista e o que a imagem da peça precisa (o tamanho, os materiais, a versão). */
export type PropQueMexe = Pick<Prop, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaVersao' | 'mobiliaTresQuartos' | 'mobiliaDesenho'> & MovelParaImagem

export interface TelaDasPecas {
  cameraScale: number
  /** Pixels de tela por px CSS (o nível da imagem da peça, como o da parte parada). Ausente = 1. */
  rendererResolution?: number
  vistaDosMoveis?: MapData['vistaDosMoveis']
}

/**
 * O objeto pode ter peça que mexe ou vapor NESTA tela? Tipo que mexe em alguma versão, com textura (o desenho em
 * linhas não tem peça), fora da 3/4 (a imagem 3/4 é a inteira) e com tamanho e lugar desenháveis. A versão que mexe
 * é o registro do raster quem diz, quando ele chega.
 */
export function podeMexer(prop: PropQueMexe, vistaDosMoveis: TelaDasPecas['vistaDosMoveis']): boolean {
  if (!ehMovelQueMexe(prop.mobilia)) return false
  if (!(prop.width > 0) || !(prop.height > 0) || !Number.isFinite(prop.x) || !Number.isFinite(prop.y)) return false
  if (!saiComTextura(prop, meioTermoLigado())) return false
  return !tresQuartosAtivo(prop, vistaDosMoveis)
}

// ---------- a pose (conta pura) ----------

/** O giro da peça no instante `tempoMs`, em radianos (`parada` = o repouso, 0). Piscar e vapor não giram. */
export function giroDaPeca(animacao: AnimacaoDoMovel, sentido: 1 | -1, tempoMs: number, parada: boolean): number {
  if (parada) return 0
  return (sentido * anguloDaAnimacao(animacao, tempoMs) * Math.PI) / 180
}

/** O alpha do desenho da peça: no `piscar`, aceso (1) ou apagado (0); `parada` = aceso, a imagem inteira. */
export function alphaDaPeca(animacao: AnimacaoDoMovel, tempoMs: number, parada: boolean): number {
  if (parada) return 1
  return acesoNaAnimacao(animacao, tempoMs) ? 1 : 0
}

/** Quantas nuvens por objeto, e quantas ficam com "menos movimento". Uma nasce a cada período da animação. */
export const NUVENS_DO_VAPOR = 2
const NUVENS_PARADAS = 1

/** As medidas do vapor em fração do menor lado do objeto (as da fumaça do fogo, mais curtas e mais claras). */
const VAPOR = { s0: 0.18, s1: 0.5, sobe: 1, vento: 0.2, balanco: 0.06, alfa: 0.42 }

export interface PoseDaNuvem {
  /** Em px de mundo a partir do pivô; y negativo = para cima. */
  x: number
  y: number
  /** O diâmetro, em px de mundo. */
  diametro: number
  alpha: number
}

function fracao(valor: number): number {
  return valor - Math.floor(valor)
}

/** Sobe de 0 a 1 entre `a` e `b`, suave. */
function suave(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function novaPoseDoVapor(): PoseDaNuvem[] {
  return Array.from({ length: NUVENS_DO_VAPOR }, () => ({ x: 0, y: 0, diametro: 0, alpha: 0 }))
}

/**
 * Escreve em `destino` a pose das nuvens do vapor no instante `tempoMs` (já com o atraso do objeto), para um objeto
 * de menor lado `menor` (px de mundo). `parada` = as nuvens paradas de "menos movimento".
 */
export function escreverPoseDoVapor(animacao: AnimacaoDoMovel, tempoMs: number, menor: number, parada: boolean, destino: PoseDaNuvem[]): PoseDaNuvem[] {
  const vida = animacao.periodoMs * NUVENS_DO_VAPOR
  const volta = 2 * Math.PI
  for (let i = 0; i < destino.length; i += 1) {
    const nuvem = destino[i]
    if (parada && i >= NUVENS_PARADAS) {
      nuvem.alpha = 0
      continue
    }
    const p = parada ? fracao(i / NUVENS_DO_VAPOR + 0.3) : fracao(tempoMs / vida + i / NUVENS_DO_VAPOR)
    nuvem.x = menor * (VAPOR.vento * Math.pow(p, 1.4) + (parada ? 0 : VAPOR.balanco * Math.sin(volta * (p * 0.9 + i * 0.31))))
    nuvem.y = -menor * VAPOR.sobe * p
    nuvem.diametro = menor * (VAPOR.s0 + (VAPOR.s1 - VAPOR.s0) * p)
    nuvem.alpha = (parada ? 0.85 : 1) * VAPOR.alfa * suave(0, 0.18, p) * (1 - suave(0.45, 1, p))
  }
  return destino
}

// ---------- o nó no palco ----------

/**
 * Raio da forma da nuvem e os anéis dela: branca, tingida pelo tom do vapor de cada tipo. Oito anéis ralos do mesmo
 * alpha, um dentro do outro, fazem a borda esfumada (com três anéis fortes a nuvem de perto parecia um alvo); o miolo
 * soma ~0,83, como antes.
 */
const RAIO_DA_NUVEM = 32
const QUANTOS_ANEIS = 8
const MIOLO_DA_NUVEM = 0.3
export const ANEIS_DA_NUVEM: readonly (readonly [number, number])[] = Array.from({ length: QUANTOS_ANEIS }, (_, k): readonly [number, number] => [1 - ((1 - MIOLO_DA_NUVEM) * k) / (QUANTOS_ANEIS - 1), 0.2])

export function criarFormaDaNuvem(): GraphicsContext {
  const contexto = new GraphicsContext()
  for (const [f, alpha] of ANEIS_DA_NUVEM) contexto.circle(0, 0, RAIO_DA_NUVEM * f).fill({ color: 0xffffff, alpha })
  return contexto
}

interface PecaNoPalco {
  readonly pivo: Container
  readonly corpo: Container
  readonly desenho: Graphics
  readonly animacao: AnimacaoDoMovel
  readonly sentido: 1 | -1
  readonly escala: EscalaDoPivo
  /** A imagem colada da última vez e no tamanho de quem: a mesma não repinta. */
  colada: ImagemDoMovel | null
  coladaEm: string
}

interface VaporNoNo {
  readonly no: Container
  readonly nuvens: Graphics[]
  readonly animacao: AnimacaoDoMovel
  readonly escala: EscalaDoPivo
  readonly pose: PoseDaNuvem[]
}

export interface MovelQueMexeNoPalco {
  readonly no: Container
  readonly plano: Container
  pecas: PecaNoPalco[]
  vapor: VaporNoNo | null
  /** Tipo e versão das peças montadas: outra versão, outras peças. `''` = nada montado ainda (o módulo não chegou). */
  montado: string
  /** A fração [0, 1) do objeto; o atraso do relógio dele sai dela e do maior período das peças. */
  readonly fase: number
  atrasoMs: number
  prop: PropQueMexe
  tela: TelaDasPecas
}

/** O nó de um objeto, ainda sem peças (elas entram com o módulo dos móveis, `montarPecas`). */
export function criarMovelQueMexe(prop: PropQueMexe, tela: TelaDasPecas, fase: number): MovelQueMexeNoPalco {
  const no = new Container()
  no.label = `mexe:${prop.id}`
  no.eventMode = 'none'
  const plano = new Container()
  plano.label = 'plano'
  no.addChild(plano)
  return { no, plano, pecas: [], vapor: null, montado: '', fase, atrasoMs: 0, prop, tela }
}

/** Tem algo que pede quadro (uma peça ou o vapor)? */
export function mexeAlgo(movel: MovelQueMexeNoPalco): boolean {
  return movel.pecas.length > 0 || movel.vapor !== null
}

function desmontar(movel: MovelQueMexeNoPalco): void {
  // O destroy do desenho avisa o raster (`soltarDono`): a imagem da peça deixa de contar como colada.
  for (const peca of movel.pecas) if (!peca.pivo.destroyed) peca.pivo.destroy({ children: true })
  movel.pecas = []
  if (movel.vapor !== null && !movel.vapor.no.destroyed) movel.vapor.no.destroy({ children: true })
  movel.vapor = null
  movel.montado = ''
}

/**
 * Monta (ou remonta, se a versão mudou) as peças e o vapor do objeto pelo registro do módulo dos móveis, e põe tudo
 * no lugar e no tamanho de agora. `formaDaNuvem` é a da tela (todas as nuvens dividem a mesma).
 */
export function montarPecas(movel: MovelQueMexeNoPalco, modulo: ModuloDoRaster, formaDaNuvem: () => GraphicsContext): void {
  const { prop } = movel
  if (prop.mobilia === undefined) return
  const versao = normalizarVersaoDoMovel(prop.mobilia, prop.mobiliaVersao)
  const chave = `${prop.mobilia}|${versao ?? ''}`
  if (movel.montado !== chave) {
    desmontar(movel)
    movel.montado = chave
    const mexe = modulo.movelQueMexe(prop.mobilia, versao)
    for (const peca of mexe?.pecas ?? []) {
      const pivo = new Container()
      pivo.label = 'pivo'
      const corpo = new Container()
      corpo.label = 'corpo'
      const desenho = new Graphics()
      desenho.label = 'peca'
      desenho.once('destroyed', () => modulo.rasterDosMoveis().soltarDono(desenho))
      corpo.addChild(desenho)
      pivo.addChild(corpo)
      movel.plano.addChild(pivo)
      movel.pecas.push({ pivo, corpo, desenho, animacao: peca.animacao, sentido: peca.sentido, escala: peca.escala, colada: null, coladaEm: '' })
    }
    const vapor = modulo.vaporDoMovel(prop.mobilia, versao)
    if (vapor !== null) {
      const no = new Container()
      no.label = 'vapor'
      const nuvens = Array.from({ length: NUVENS_DO_VAPOR }, () => {
        const g = new Graphics(formaDaNuvem())
        g.label = 'nuvem'
        g.tint = vapor.cor
        g.alpha = 0
        return g
      })
      no.addChild(...nuvens)
      movel.no.addChild(no)
      movel.vapor = { no, nuvens, animacao: vapor.animacao, escala: vapor.escala, pose: novaPoseDoVapor() }
    }
    const periodos = [...movel.pecas.map((p) => p.animacao.periodoMs), ...(movel.vapor === null ? [] : [movel.vapor.animacao.periodoMs])]
    movel.atrasoMs = movel.fase * Math.max(0, ...periodos)
  }
  posicionar(movel)
  movel.pecas.forEach((peca, i) => pintarPeca(movel, peca, i, modulo))
}

/** O nó no meio do objeto, o plano no giro dele, cada pivô no lugar e o vapor no pivô já girado. */
function posicionar(movel: MovelQueMexeNoPalco): void {
  const { prop } = movel
  movel.no.position.set(prop.x, prop.y)
  movel.plano.rotation = rotationToRadians(prop.rotation)
  for (const peca of movel.pecas) {
    const pv = pivoNoObjeto(peca.animacao, peca.escala, prop.width, prop.height)
    peca.pivo.position.set(pv.x, pv.y)
    peca.corpo.position.set(-pv.x, -pv.y)
  }
  if (movel.vapor !== null) {
    const pv = pivoNoObjeto(movel.vapor.animacao, movel.vapor.escala, prop.width, prop.height)
    const girado = rotatePointAround({ x: pv.x, y: pv.y }, { x: 0, y: 0 }, rotationTrig(prop.rotation ?? 0))
    movel.vapor.no.position.set(girado.x, girado.y)
  }
}

/**
 * A imagem da peça `i` do raster dos móveis, colada no desenho dela (no mesmo lugar em que a imagem inteira a
 * pinta). O desenho é um dono do raster como a silhueta: quando a imagem fica pronta, ele se repinta sozinho.
 */
function pintarPeca(movel: MovelQueMexeNoPalco, peca: PecaNoPalco, i: number, modulo: ModuloDoRaster): void {
  if (peca.desenho.destroyed) return
  const raster = modulo.rasterDosMoveis()
  const { prop, tela } = movel
  const repintar = (): void => {
    if (!peca.desenho.destroyed && movel.pecas[i] === peca) pintarPeca(movel, peca, i, modulo)
  }
  raster.abrirPassada(peca.desenho, repintar)
  try {
    const imagem = raster.imagemParaDesenhar(prop, tela.cameraScale, tela.rendererResolution ?? 1, undefined, undefined, `peca:${i}`)
    const mostrar = imagem?.mostrar ?? null
    if (mostrar === null) {
      if (peca.colada !== null) peca.desenho.clear()
      peca.colada = null
      return
    }
    raster.marcarColada(mostrar)
    const em = `${prop.width}x${prop.height}`
    if (peca.colada === mostrar && peca.coladaEm === em) return
    peca.colada = mostrar
    peca.coladaEm = em
    // A imagem traz pintado o quarto de volta do objeto (os móveis derivados da 3/4): o corpo o desfaz, e o plano
    // gira o objeto inteiro. Assim o pivô fica no plano do objeto, sem saber do quarto pintado.
    peca.corpo.rotation = -rotationToRadians(mostrar.giroPintado)
    peca.desenho.clear()
    for (const ladrilho of mostrar.ladrilhos) {
      const r = modulo.retanguloNoMundo(mostrar, prop.width, prop.height, ladrilho.limites)
      peca.desenho.texture(ladrilho.textura, 0xffffff, r.x, r.y, r.w, r.h)
    }
  } finally {
    raster.fecharPassada()
  }
}

/** Só números: o giro de cada pivô, o alpha das peças que piscam e as nuvens do vapor, no instante `tempoMs`. */
export function aplicarPoseDoMovel(movel: MovelQueMexeNoPalco, tempoMs: number, parada: boolean): void {
  const t = tempoMs + movel.atrasoMs
  for (const peca of movel.pecas) {
    if (peca.animacao.animador === 'piscar') peca.desenho.alpha = alphaDaPeca(peca.animacao, t, parada)
    else peca.pivo.rotation = giroDaPeca(peca.animacao, peca.sentido, t, parada)
  }
  const vapor = movel.vapor
  if (vapor === null) return
  const menor = Math.min(movel.prop.width, movel.prop.height)
  escreverPoseDoVapor(vapor.animacao, t, menor, parada, vapor.pose)
  for (let i = 0; i < vapor.nuvens.length; i += 1) {
    const p = vapor.pose[i]
    const g = vapor.nuvens[i]
    g.position.set(p.x, p.y)
    g.scale.set(p.diametro / (2 * RAIO_DA_NUVEM))
    g.alpha = p.alpha
  }
}
