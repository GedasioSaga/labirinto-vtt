/**
 * A FUMAÇA E O VAPOR DAS PEÇAS (30/12/2026): onde está cada bafo a cada instante, e os sprites deles. Saiu de `pecasQueMexem.ts`, com o desenho novo
 * (`bafo.ts`) no lugar do disco com anéis.
 *
 * Dois jeitos. O FIO, o de sempre: dois bafos claros que sobem da boca da chaminé e da caldeira. A COLUNA, a do que queima: onze bafos em fila,
 * que nascem no rasgo, crescem, giram devagar, clareiam e se desfazem no rumo do vento. Vista de cima, ela anda mais do que sobe.
 *
 * O vento é o que a ficha escolheu; sem escolha, o da cena, se o mestre mexeu nele; sem nenhum dos dois, para a direita, como sempre foi.
 * Com "menos movimento" os bafos ficam parados no lugar, cada um com a sua idade: a coluna inteira continua à vista.
 */
import { Container, Sprite, Texture } from 'pixi.js'
import { VETOR_DA_DIRECAO } from '../../lib/ambiente'
import type { AnimacaoDoMovel } from '../../lib/mobilia/animadores'
import { ventoDaCenaAgora } from '../../lib/ventoDaCena'
import type { DirecaoDoVento } from '../../types/mapa/ambiente'
import type { CorDaFumaca } from '../../types/mapa/objetos'
import { LADO_DO_BAFO, OCUPA_DO_BAFO, pixelsDoBafo, QUANTOS_BAFOS, sorteado, type TomDoBafo } from './bafo'

// ---------- a pose (conta pura) ----------

/** Quantas nuvens o fio tem. Uma nasce a cada período da animação. */
export const NUVENS_DO_VAPOR = 2
const BAFOS_DA_COLUNA = 11

/** As medidas do fio em fração do menor lado do objeto. `levado` = quanto ele pende quando há vento. */
const FIO = { s0: 0.18, s1: 0.5, sobe: 1, vento: 0.2, levado: 0.45, balanco: 0.06, alfa: 0.42 }
/** As da coluna: larga no fim, estreita no rasgo. */
const COLUNA = { s0: 0.19, s1: 0.76, sobe: 0.36, vento: 1.4, balanco: 0.05, espalha: 0.18, alfa: 0.7, vidaMs: 8400 }
/** O instante em que a coluna para com "menos movimento". */
const COLUNA_PARADA_MS = 1900
/** Quanto o bafo gira na vida toda, em radianos: pouco, para o claro dele continuar em cima à esquerda. */
const GIRO_DO_BAFO = 0.55

export interface PoseDaNuvem {
  /** Em px de mundo a partir do pivô; y negativo = para cima. */
  x: number
  y: number
  /** O diâmetro, em px de mundo. */
  diametro: number
  alpha: number
  giro: number
  /** Quanto da vida ela já andou, de 0 a 1. */
  idade: number
}

/** Para onde e com que força a fumaça vai; `null` = sem vento escolhido nem na cena. */
export type VentoDaFumaca = readonly [x: number, y: number] | null

const PARA_A_DIREITA = VETOR_DA_DIRECAO.L

export function ventoDaFumaca(escolhido: DirecaoDoVento | undefined): VentoDaFumaca {
  if (escolhido !== undefined) return VETOR_DA_DIRECAO[escolhido]
  const daCena = ventoDaCenaAgora()
  if (daCena === null) return null
  const [x, y] = VETOR_DA_DIRECAO[daCena.direcao]
  const forca = 0.5 + daCena.forca / 100
  return [x * forca, y * forca]
}

const fracao = (valor: number): number => valor - Math.floor(valor)

/** Sobe de 0 a 1 entre `a` e `b`, suave. */
function suave(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export const novaPoseDoVapor = (coluna = false): PoseDaNuvem[] =>
  Array.from({ length: coluna ? BAFOS_DA_COLUNA : NUVENS_DO_VAPOR }, () => ({ x: 0, y: 0, diametro: 0, alpha: 0, giro: 0, idade: 0 }))

/**
 * Escreve em `destino` a pose das nuvens do vapor no instante `tempoMs` (já com o atraso do objeto), para um objeto
 * de menor lado `menor` (px de mundo). `parada` = as nuvens paradas de "menos movimento".
 */
export function escreverPoseDoVapor(animacao: AnimacaoDoMovel, tempoMs: number, menor: number, parada: boolean, destino: PoseDaNuvem[], vento: VentoDaFumaca = null): PoseDaNuvem[] {
  const vida = animacao.periodoMs * NUVENS_DO_VAPOR
  const volta = 2 * Math.PI
  const [vx, vy] = vento === null ? [FIO.vento, 0] : [vento[0] * FIO.levado, vento[1] * FIO.levado]
  for (let i = 0; i < destino.length; i += 1) {
    const nuvem = destino[i]
    const p = parada ? fracao(i / NUVENS_DO_VAPOR + 0.3) : fracao(tempoMs / vida + i / NUVENS_DO_VAPOR)
    const levada = Math.pow(p, 1.4)
    nuvem.x = menor * (vx * levada + (parada ? 0 : FIO.balanco * Math.sin(volta * (p * 0.9 + i * 0.31))))
    nuvem.y = menor * (vy * levada - FIO.sobe * p)
    nuvem.diametro = menor * (FIO.s0 + (FIO.s1 - FIO.s0) * p)
    nuvem.alpha = (parada ? 0.85 : 1) * FIO.alfa * suave(0, 0.18, p) * (1 - suave(0.45, 1, p))
    nuvem.giro = (i % 2 === 0 ? 1 : -1) * GIRO_DO_BAFO * (p - 0.5)
    nuvem.idade = p
  }
  return destino
}

/** A coluna do que queima: cada bafo é sorteado de novo a cada volta, e dois seguidos nunca saem iguais. */
export function escreverPoseDaColuna(tempoMs: number, menor: number, parada: boolean, destino: PoseDaNuvem[], vento: VentoDaFumaca): PoseDaNuvem[] {
  const [vx, vy] = vento ?? PARA_A_DIREITA
  const quantos = destino.length
  const voltas = (parada ? COLUNA_PARADA_MS : tempoMs) / COLUNA.vidaMs
  for (let i = 0; i < quantos; i += 1) {
    const nuvem = destino[i]
    const volta = Math.floor(voltas + i / quantos)
    const p = fracao(voltas + i / quantos)
    const acaso = (k: number): number => sorteado(i * 16 + k, volta) - 0.5
    const levada = Math.pow(p, 1.15) * COLUNA.vento * (1 + acaso(1) * 0.16)
    // De través ao vento: o bafo ondula e a coluna se abre para o fim.
    const deLado = COLUNA.balanco * (0.3 + p) * Math.sin(2 * Math.PI * (p * 0.8 + voltas + acaso(2))) + COLUNA.espalha * 2 * acaso(3) * p
    nuvem.x = menor * (vx * levada - vy * deLado)
    nuvem.y = menor * (vy * levada + vx * deLado - COLUNA.sobe * Math.pow(p, 0.8))
    nuvem.diametro = menor * (COLUNA.s0 + (COLUNA.s1 - COLUNA.s0) * Math.pow(p, 0.8)) * (1 + acaso(4) * 0.4)
    nuvem.alpha = COLUNA.alfa * suave(0, 0.07, p) * (1 - suave(0.3, 1, p))
    nuvem.giro = acaso(5) * 0.9 + (acaso(6) < 0 ? -1 : 1) * GIRO_DO_BAFO * p
    nuvem.idade = p
  }
  return destino
}

// ---------- a cor ----------

/** A cor escolhida na ficha: a do bafo que nasce e a do que se desfaz. */
export const TONS_DA_FUMACA: Readonly<Record<CorDaFumaca, { readonly nasce: number; readonly acaba: number; readonly tom: TomDoBafo }>> = {
  escura: { nasce: 0x514a45, acaba: 0xa8a29b, tom: 'escuro' },
  cinza: { nasce: 0xa8a099, acaba: 0xc9c4be, tom: 'claro' },
  branca: { nasce: 0xf1efeb, acaba: 0xfaf9f7, tom: 'claro' },
}

export function corNaIdade(nasce: number, acaba: number, idade: number): number {
  if (nasce === acaba) return nasce
  const canal = (desce: number): number => {
    const de = (nasce >> desce) & 0xff
    return Math.round(de + (((acaba >> desce) & 0xff) - de) * idade) << desce
  }
  return canal(16) | canal(8) | canal(0)
}

// ---------- os sprites ----------

const texturas = new Map<TomDoBafo, readonly Texture[]>()

/** Os bafos de um tom: pintados na primeira fumaça dele e guardados para todas (a tela é uma por janela). */
function texturasDoTom(tom: TomDoBafo): readonly Texture[] {
  const guardadas = texturas.get(tom)
  if (guardadas !== undefined) return guardadas
  const novas = Array.from({ length: QUANTOS_BAFOS }, (_, qual) => {
    const tela = document.createElement('canvas')
    tela.width = LADO_DO_BAFO
    tela.height = LADO_DO_BAFO
    const c = tela.getContext('2d')
    // Sem canvas (o teste no Node) o bafo sai quadrado: só o lugar e o claro dele interessam ali.
    if (c === null) return Texture.WHITE
    c.putImageData(new ImageData(pixelsDoBafo(qual, tom), LADO_DO_BAFO, LADO_DO_BAFO), 0, 0)
    return Texture.from(tela, true)
  })
  texturas.set(tom, novas)
  return novas
}

/** Um bafo transparente, ainda sem lugar. O fogo pintado também sopra os dele por aqui. */
export const novoBafo = (qual: number, tom: TomDoBafo): Sprite => new Sprite({ texture: texturasDoTom(tom)[qual % QUANTOS_BAFOS], anchor: 0.5, alpha: 0, label: 'nuvem' })

/** A escala do bafo com `diametro` px de mundo. */
export const escalaDoBafo = (diametro: number): number => diametro / (LADO_DO_BAFO * OCUPA_DO_BAFO)

export interface Bafos {
  readonly no: Container
  readonly nuvens: Sprite[]
  readonly pose: PoseDaNuvem[]
  readonly coluna: boolean
  tom: TomDoBafo
}

export function criarBafos(coluna: boolean, tom: TomDoBafo): Bafos {
  const no = new Container({ label: 'vapor' })
  const pose = novaPoseDoVapor(coluna)
  const nuvens = pose.map((_, i) => novoBafo(i, tom))
  no.addChild(...nuvens)
  return { no, nuvens, pose, coluna, tom }
}

/** O que a peça pede da fumaça dela agora. */
export interface PedidoDaFumaca {
  readonly animacao: AnimacaoDoMovel
  readonly menor: number
  readonly parada: boolean
  /** A força da ficha, em partes da de fábrica. */
  readonly parte: number
  readonly nasce: number
  readonly acaba: number
  readonly tom: TomDoBafo
  readonly vento: DirecaoDoVento | undefined
}

/** Põe cada bafo no lugar do instante `tempoMs`. */
export function posarBafos(bafos: Bafos, tempoMs: number, pedido: PedidoDaFumaca): void {
  const { no, nuvens, pose, coluna } = bafos
  const { menor, parada } = pedido
  const vento = ventoDaFumaca(pedido.vento)
  if (bafos.tom !== pedido.tom) {
    bafos.tom = pedido.tom
    nuvens.forEach((nuvem, i) => { nuvem.texture = texturasDoTom(pedido.tom)[i % QUANTOS_BAFOS] })
  }
  const antes = coluna ? pose.map(({ idade }) => idade) : null
  if (coluna) escreverPoseDaColuna(tempoMs, menor, parada, pose, vento)
  else escreverPoseDoVapor(pedido.animacao, tempoMs, menor, parada, pose, vento)
  for (let i = 0; i < nuvens.length; i += 1) {
    const p = pose[i]
    const nuvem = nuvens[i]
    // O que acabou de nascer sai do rasgo por baixo dos mais velhos, que já subiram.
    if (antes !== null && p.idade < antes[i]) no.setChildIndex(nuvem, 0)
    nuvem.position.set(p.x, p.y)
    nuvem.rotation = p.giro
    nuvem.scale.set(escalaDoBafo(p.diametro))
    nuvem.alpha = Math.min(1, p.alpha * pedido.parte)
    nuvem.tint = corNaIdade(pedido.nasce, pedido.acaba, p.idade)
  }
}
