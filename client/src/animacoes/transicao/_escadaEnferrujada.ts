import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, ThreeModule } from '../../transicoes/tipos'
import { clamp01, easeInOutSine, span } from '../../transicoes/curvas'
import { descartarCena, semente } from '../../transicoes/texturas'

/*
 * ESCADA ENFERRUJADA (pacote de animações): descer uma escada de mão de ferro,
 * vertical, presa num poço estreito de concreto, no escuro total. Pedido do
 * mestre em 07/12/2026 ("estilo resident evil 3 ... enferrujado e a pessoa
 * descendo devagar ... em um ambiente totalmente preto"). Feita do zero.
 *
 * Duas variantes com a mesma escada, o mesmo ritmo e o mesmo som:
 *   - 'primeira-pessoa' (A, o padrão): a câmera olha a escada e desce degrau por
 *     degrau; as luvas agarram os degraus, que sobem na tela.
 *   - 'silhueta' (B): uma figura escura desce degrau por degrau e a câmera, de
 *     fora do poço, acompanha devagar.
 *
 * Ritmo de cada degrau (1,4 s): mão esquerda desce um degrau, pausa, o pé desce
 * e o corpo vem junto (o peso assenta, a bota bate no ferro, o degrau range),
 * pausa, mão direita desce, pausa. Sete degraus, devagar (0,21 m/s), e o preto.
 *
 * Luz: só uma lâmpada fraca e quente lá em cima, na boca do poço. Quanto mais
 * fundo, menos luz chega: a descida vai sozinha para o escuro.
 *
 * O "_" no nome diz ao script do pacote que este arquivo é auxiliar.
 */

// ---------------------------------------------------------------------------
// Medidas (metros)
// ---------------------------------------------------------------------------

/** Distância entre degraus, de centro a centro (escada de marinheiro: 25 a 30 cm). */
const ESPACO = 0.3
const X_LONGARINA = 0.235
/** Eixo dos degraus: a escada fica afastada da parede pelos suportes. */
const Z_ESCADA = 0.17
const RAIO_DO_DEGRAU = 0.013
const COMPRIMENTO_DO_DEGRAU = 2 * X_LONGARINA + 0.03
const LONGARINA_ESPESSURA = 0.014
const LONGARINA_LARGURA = 0.055
const Y_TOPO = 4.4
const Y_FUNDO = -6.3
const MEIA_LARGURA_DO_POCO = 0.62
/** Até onde as paredes do lado avançam (o poço é aberto para quem olha de fora, na variante B). */
const FUNDO_DO_POCO = 1.15
/** Suportes da escada na parede, a cada 1,2 m. */
const PASSO_DOS_SUPORTES = 1.2

// ---------------------------------------------------------------------------
// Ritmo (segundos)
// ---------------------------------------------------------------------------

type Janela = readonly [number, number]
/** -1 = esquerda, 1 = direita. */
type Lado = -1 | 1

const DURACAO_DO_DEGRAU = 1.4
const DEGRAUS_DESCIDOS = 7
const INICIO_DA_DESCIDA = 0.8
const FIM_DA_DESCIDA = INICIO_DA_DESCIDA + DEGRAUS_DESCIDOS * DURACAO_DO_DEGRAU
const FADE_ENTRADA = 1.2
const FADE_SAIDA_INICIO = 10.0
const FADE_SAIDA_FIM = 11.4
/** Dentro de cada degrau: mão esquerda, pé (e o corpo), mão direita; uma pausa depois de cada. */
const MAO_ESQUERDA: Janela = [0, 0.26]
const PE: Janela = [0.38, 0.86]
const MAO_DIREITA: Janela = [1.0, 1.26]
/** Movimento reduzido: câmera parada e um corte seco no meio da descida. */
const CORTE_REDUZIDO = INICIO_DA_DESCIDA + (DEGRAUS_DESCIDOS / 2) * DURACAO_DO_DEGRAU
/** No começo as duas mãos estão no 3º degrau acima do pé de cima. */
const DEGRAU_DAS_MAOS = 3

export type Variante = 'primeira-pessoa' | 'silhueta'

/** O roteiro, para os testes e para as provas (gráfico do movimento e envoltória do som). */
export const ROTEIRO_DA_ESCADA_ENFERRUJADA = {
  espaco: ESPACO,
  duracaoDoDegrau: DURACAO_DO_DEGRAU,
  degraus: DEGRAUS_DESCIDOS,
  inicioDaDescida: INICIO_DA_DESCIDA,
  fimDaDescida: FIM_DA_DESCIDA,
  maoEsquerda: MAO_ESQUERDA,
  pe: PE,
  maoDireita: MAO_DIREITA,
  fadeEntradaFim: FADE_ENTRADA,
  fadeSaidaInicio: FADE_SAIDA_INICIO,
  fim: FADE_SAIDA_FIM,
  corteReduzido: CORTE_REDUZIDO,
} as const

/** Quando a bota pousa no degrau `k` (segundos da cena): é aí que bate o ferro e o degrau range. */
export function momentoDoPouso(k: number): number {
  return INICIO_DA_DESCIDA + k * DURACAO_DO_DEGRAU + PE[1]
}

/** Quando a mão do `lado` fecha no degrau de baixo, no degrau `k`. */
export function momentoDaMao(k: number, lado: Lado): number {
  return INICIO_DA_DESCIDA + k * DURACAO_DO_DEGRAU + (lado === -1 ? MAO_ESQUERDA : MAO_DIREITA)[1]
}

// ---------------------------------------------------------------------------
// Movimento (puro: só depende de t)
// ---------------------------------------------------------------------------

/** Em que degrau `k` e em que segundo `s` dele está o tempo t (k = -1 antes, k = N depois). */
function noDegrau(t: number): { k: number; s: number } {
  const w = (t - INICIO_DA_DESCIDA) / DURACAO_DO_DEGRAU
  if (w < 0) return { k: -1, s: 0 }
  if (w >= DEGRAUS_DESCIDOS) return { k: DEGRAUS_DESCIDOS, s: 0 }
  const k = Math.floor(w)
  return { k, s: (w - k) * DURACAO_DO_DEGRAU }
}

const dentro = (s: number, j: Janela) => s > j[0] && s < j[1]

/** Meia onda de 0 a 1 e de volta a 0, exatamente 0 fora do gesto (sin(π) deixaria um resto de 1e-16). */
const onda = (u: number) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u))

/**
 * Quantos degraus o corpo já desceu (0 a 7). Só anda na janela do pé: nas
 * pausas e enquanto as mãos trocam de degrau, o corpo fica parado. Reduzido,
 * não anda: corta de uma vez no meio.
 */
export function degrausDescidos(t: number, reduzir: boolean): number {
  if (reduzir) return t < CORTE_REDUZIDO ? 0 : DEGRAUS_DESCIDOS
  const { k, s } = noDegrau(t)
  if (k < 0) return 0
  if (k >= DEGRAUS_DESCIDOS) return DEGRAUS_DESCIDOS
  return k + easeInOutSine(span(s, PE[0], PE[1]))
}

/** Uma mão ou um pé: o degrau em que está (contínuo, no meio do gesto) e o gesto (0 a 1; -1 parado). */
interface Apoio {
  degrau: number
  gesto: number
}

/** Cada mão desce um degrau por degrau descido: a esquerda primeiro, a direita no fim. */
export function mao(t: number, lado: Lado, reduzir: boolean): Apoio {
  const janela = lado === -1 ? MAO_ESQUERDA : MAO_DIREITA
  if (reduzir) return { degrau: DEGRAU_DAS_MAOS - degrausDescidos(t, true), gesto: -1 }
  const { k, s } = noDegrau(t)
  if (k < 0) return { degrau: DEGRAU_DAS_MAOS, gesto: -1 }
  if (k >= DEGRAUS_DESCIDOS) return { degrau: DEGRAU_DAS_MAOS - DEGRAUS_DESCIDOS, gesto: -1 }
  const u = span(s, janela[0], janela[1])
  // Solta, afasta, desce e fecha: o degrau só muda no meio do gesto.
  return { degrau: DEGRAU_DAS_MAOS - k - easeInOutSine(span(u, 0.22, 0.86)), gesto: dentro(s, janela) ? u : -1 }
}

/**
 * Um pé por degrau, alternando (esquerdo nos pares, direito nos ímpares); cada
 * um desce dois degraus de uma vez, e o corpo desce um. No começo o esquerdo
 * está no degrau 0 e o direito no -1.
 */
export function pe(t: number, lado: Lado, reduzir: boolean): Apoio {
  const paridade = lado === -1 ? 0 : 1
  const inicial = lado === -1 ? 0 : -1
  const feitos = (k: number) => Math.floor((k + 1 - paridade) / 2)
  if (reduzir) return { degrau: inicial - 2 * feitos(t < CORTE_REDUZIDO ? 0 : DEGRAUS_DESCIDOS), gesto: -1 }
  const { k, s } = noDegrau(t)
  if (k < 0) return { degrau: inicial, gesto: -1 }
  if (k >= DEGRAUS_DESCIDOS) return { degrau: inicial - 2 * feitos(DEGRAUS_DESCIDOS), gesto: -1 }
  const antes = inicial - 2 * feitos(k)
  if (k % 2 !== paridade) return { degrau: antes, gesto: -1 }
  const u = span(s, PE[0], PE[1])
  return { degrau: antes - 2 * easeInOutSine(u), gesto: dentro(s, PE) ? u : -1 }
}

/** 1 = tela preta; entra do preto e volta ao preto. */
function fadeEm(t: number): number {
  return Math.max(1 - span(t, 0, FADE_ENTRADA), span(t, FADE_SAIDA_INICIO, FADE_SAIDA_FIM))
}

// Variante A: o olho, 1,34 m acima do pé de cima, 45 cm atrás dos degraus, olhando 38° para baixo.
const OLHO = 1.34
const Z_DO_OLHO = Z_ESCADA + 0.45
const INCLINACAO = -0.66
/** O corpo pende para o lado da mão que desce. */
const PENDER = 0.018
const ROLAR = 0.014
/** Olha mais para baixo enquanto o pé procura o degrau, e acena quando o peso assenta. */
const PROCURA = 0.05
const ACENO = 0.025

interface Pose {
  x: number
  y: number
  z: number
  inclinacao: number
  rolagem: number
}

/** A câmera da primeira pessoa: a altura só muda na janela do pé (nunca sobe); o resto é giro. */
export function poseDaPrimeiraPessoa(t: number, reduzir: boolean): Pose {
  const y = OLHO - ESPACO * degrausDescidos(t, reduzir)
  if (reduzir) return { x: 0, y, z: Z_DO_OLHO, inclinacao: INCLINACAO, rolagem: 0 }
  const { k, s } = noDegrau(t)
  if (k < 0 || k >= DEGRAUS_DESCIDOS) return { x: 0, y, z: Z_DO_OLHO, inclinacao: INCLINACAO, rolagem: 0 }
  const esquerda = onda(span(s, MAO_ESQUERDA[0], MAO_ESQUERDA[1]))
  const direita = onda(span(s, MAO_DIREITA[0], MAO_DIREITA[1]))
  const procura = onda(span(s, PE[0], PE[1]))
  const aceno = onda(span(s, PE[1], PE[1] + 0.4))
  return {
    x: PENDER * (direita - esquerda),
    y,
    z: Z_DO_OLHO,
    inclinacao: INCLINACAO - PROCURA * procura - ACENO * aceno,
    rolagem: ROLAR * (esquerda - direita),
  }
}

// Variante B: câmera de fora do poço, de três quartos, acompanhando devagar.
const SEGUE = 0.82
const CAMERA_B = { x: 0.9, y: 0.95, z: 3.1 } as const
const ALVO_B = { x: 0, y: 0.5, z: 0.3 } as const

/** Quanto a câmera de fora já desceu (0 a 1): uma curva só, lenta, sem parar em cada degrau. */
export function descidaDaCameraDeFora(t: number, reduzir: boolean): number {
  if (reduzir) return t < CORTE_REDUZIDO ? 0 : 1
  return easeInOutSine(span(t, INICIO_DA_DESCIDA - 0.3, FIM_DA_DESCIDA + 0.4))
}

// ---------------------------------------------------------------------------
// Texturas (canvas, com semente: a miniatura sai igual toda vez)
// ---------------------------------------------------------------------------

type Rgb = readonly [number, number, number]

function tela(largura: number, altura: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const g = canvas.getContext('2d')
  if (!g) throw new Error('canvas 2D indisponível')
  return [canvas, g]
}

const rgba = (c: Rgb, a: number) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`

/** Granulado por pixel: é o que dá o ar de textura de jogo antigo sem baixar a resolução. */
function granular(g: CanvasRenderingContext2D, largura: number, altura: number, rnd: () => number, forca: number) {
  const img = g.getImageData(0, 0, largura, altura)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * forca
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  g.putImageData(img, 0, 0)
}

/** Mancha redonda que some na borda, desenhada também do outro lado quando passa da beirada (a textura repete sem emenda). */
function mancha(g: CanvasRenderingContext2D, largura: number, altura: number, x: number, y: number, r: number, cor: Rgb, alfa: number) {
  for (const dx of [-largura, 0, largura]) {
    for (const dy of [-altura, 0, altura]) {
      const cx = x + dx
      const cy = y + dy
      if (cx + r < 0 || cx - r > largura || cy + r < 0 || cy - r > altura) continue
      const grd = g.createRadialGradient(cx, cy, 0, cx, cy, r)
      grd.addColorStop(0, rgba(cor, alfa))
      grd.addColorStop(1, rgba(cor, 0))
      g.fillStyle = grd
      g.fillRect(cx - r, cy - r, 2 * r, 2 * r)
    }
  }
}

/** Concreto cinza e áspero: agregado, poros e juntas de forma. Repete a cada 0,6 m e serve também de relevo. */
function texturaDeConcreto(THREE: ThreeModule): Three.CanvasTexture {
  const L = 256
  const [canvas, g] = tela(L, L)
  const rnd = semente(19)
  g.fillStyle = 'rgb(70, 69, 66)'
  g.fillRect(0, 0, L, L)
  for (let i = 0; i < 46; i++) {
    const claro = rnd() < 0.45
    mancha(g, L, L, rnd() * L, rnd() * L, 18 + rnd() * 60, claro ? [150, 148, 140] : [20, 20, 22], 0.05 + rnd() * 0.08)
  }
  // Agregado: grãos claros e escuros de tamanhos variados.
  for (let i = 0; i < 1500; i++) {
    const claro = rnd() < 0.55
    g.fillStyle = claro ? `rgba(170, 166, 158, ${0.1 + rnd() * 0.25})` : `rgba(28, 27, 26, ${0.15 + rnd() * 0.3})`
    const r = 0.5 + rnd() * rnd() * 2.6
    g.beginPath()
    g.ellipse(rnd() * L, rnd() * L, r, r * (0.6 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  // Poros (bolhas de ar do concreto): furo escuro com a borda de baixo pegando luz.
  for (let i = 0; i < 150; i++) {
    const x = rnd() * L
    const y = rnd() * L
    const r = 0.7 + rnd() * rnd() * 3.2
    g.fillStyle = 'rgba(205, 200, 190, 0.22)'
    g.beginPath()
    g.ellipse(x, y + r * 0.45, r, r * 0.85, 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(8, 8, 8, 0.78)'
    g.beginPath()
    g.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2)
    g.fill()
  }
  // Junta de forma (onde as tábuas da fôrma se encontraram): uma linha fina e torta.
  g.strokeStyle = 'rgba(12, 12, 12, 0.5)'
  g.lineWidth = 1.2
  g.beginPath()
  for (let x = 0; x <= L; x += 8) g.lineTo(x, L * 0.62 + Math.sin(x * 0.07) * 1.5 + (rnd() - 0.5) * 1.2)
  g.stroke()
  granular(g, L, L, rnd, 22)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

/**
 * Ferro enferrujado: laranja e marrom em manchas, cascas mais claras, pontos de
 * corrosão e tinta velha. As cores estão em valor LINEAR (o sRGB desejado
 * elevado a 2,2): o canvas entra no shader sem conversão e a saída em sRGB
 * clareia, então um laranja escrito em sRGB sairia desbotado, cor de madeira.
 */
function texturaDeFerrugem(THREE: ThreeModule, largura: number, altura: number, seed: number, depois?: (g: CanvasRenderingContext2D) => void): Three.CanvasTexture {
  const [canvas, g] = tela(largura, altura)
  const rnd = semente(seed)
  g.fillStyle = 'rgb(32, 6, 1)'
  g.fillRect(0, 0, largura, altura)
  const cores: Rgb[] = [
    [68, 13, 2],
    [9, 2, 1],
    [102, 25, 4],
    [8, 6, 5],
    [48, 8, 1],
  ]
  const escala = Math.max(largura, altura) / 128
  for (let i = 0; i < 110 * escala; i++) {
    const cor = cores[Math.floor(rnd() * cores.length)]
    mancha(g, largura, altura, rnd() * largura, rnd() * altura, (3 + rnd() * 16) * Math.min(1.6, escala), cor, 0.3 + rnd() * 0.45)
  }
  // Pontos de corrosão (furinhos escuros) e lascas vivas de ferrugem nova.
  for (let i = 0; i < 380 * escala; i++) {
    const vivo = rnd() < 0.4
    g.fillStyle = vivo ? `rgba(134, 32, 6, ${0.25 + rnd() * 0.35})` : `rgba(3, 1, 0, ${0.5 + rnd() * 0.4})`
    const r = 0.4 + rnd() * rnd() * 2
    g.beginPath()
    g.ellipse(rnd() * largura, rnd() * altura, r, r * (0.5 + rnd() * 0.6), rnd() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  depois?.(g)
  granular(g, largura, altura, rnd, 7)
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

/** UV em metros: a textura repete a cada `ladoU` × `ladoV` metros e não estica em peça comprida. */
function uvEmMetros(geo: Three.BufferGeometry, larguraU: number, alturaV: number, ladoU: number, ladoV: number): Three.BufferGeometry {
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * larguraU) / ladoU, (uv.getY(i) * alturaV) / ladoV)
  uv.needsUpdate = true
  return geo
}

// ---------------------------------------------------------------------------
// Manchas grandes da parede (cor por vértice): umidade, musgo e escorrido de ferrugem
// ---------------------------------------------------------------------------

/** Ruído de valor 2D com semente fixa, suave (interpolação cúbica). */
function ruidoDeValor(seed: number): (x: number, y: number) => number {
  const valor = (i: number, j: number) => {
    let h = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295
  }
  const suave = (a: number) => a * a * (3 - 2 * a)
  return (x, y) => {
    const i = Math.floor(x)
    const j = Math.floor(y)
    const fx = suave(x - i)
    const fy = suave(y - j)
    const a = valor(i, j) + (valor(i + 1, j) - valor(i, j)) * fx
    const b = valor(i, j + 1) + (valor(i + 1, j + 1) - valor(i, j + 1)) * fx
    return a + (b - a) * fy
  }
}

const ruidoA = ruidoDeValor(7)
const ruidoB = ruidoDeValor(31)
const fbm = (x: number, y: number) => 0.55 * ruidoA(x, y) + 0.3 * ruidoA(x * 2.1 + 5, y * 2.1) + 0.15 * ruidoB(x * 4.3, y * 4.3 + 9)

const MUSGO: Rgb = [0.2, 0.33, 0.13]
const ESCORRIDO: Rgb = [1.3, 0.46, 0.18]

/** Alturas dos suportes da escada (no meio entre dois degraus). */
function alturasDosSuportes(): number[] {
  const alturas: number[] = []
  for (let y = -PASSO_DOS_SUPORTES * 5 - 0.15; y < Y_TOPO - 0.3; y += PASSO_DOS_SUPORTES) alturas.push(y)
  return alturas
}

/**
 * A cor que multiplica o concreto num ponto da parede: manchas de umidade
 * (mais escuras para baixo), musgo verde-escuro só na parte funda e nos cantos,
 * e o escorrido laranja que a ferrugem deixa abaixo de cada suporte. `luz`
 * escurece o que fica longe da escada: só ela e o concreto perto dela aparecem.
 */
function corDaParede(u: number, y: number, canto: number, luz: number, suportes: number[], xDosSuportes: number[]): Rgb {
  const fundo = clamp01((0.2 - y) / 2.4)
  const umidade = clamp01((fbm(u * 1.6 + 3, y * 0.9) - 0.42) * 1.8 + fundo * 0.35)
  let r = 1 - 0.5 * umidade
  let g = r
  let b = r * 1.02
  const musgo = clamp01((fbm(u * 3.4 + 11, y * 2.6) - 0.62 + fundo * 0.6 + canto * 0.25) * 2.4) * clamp01(fundo * 1.4 + canto * 0.3 * fundo)
  r += (MUSGO[0] - r) * musgo
  g += (MUSGO[1] - g) * musgo
  b += (MUSGO[2] - b) * musgo
  let ferrugem = 0
  for (const ys of suportes) {
    const queda = ys - y
    if (queda <= 0 || queda > 1.3) continue
    for (const xs of xDosSuportes) {
      const largura = 0.04 + queda * 0.045
      const veio = 0.55 + 0.45 * ruidoB(u * 40, y * 3)
      ferrugem = Math.max(ferrugem, Math.exp(-(((u - xs) / largura) ** 2)) * (1 - queda / 1.3) * veio)
    }
  }
  r += (ESCORRIDO[0] * r - r) * ferrugem
  g += (ESCORRIDO[1] * g - g) * ferrugem
  b += (ESCORRIDO[2] * b - b) * ferrugem
  return [r * luz, g * luz, b * luz]
}

// ---------------------------------------------------------------------------
// Cena
// ---------------------------------------------------------------------------

/** Coloca uma peça de altura 1 (eixo Y) entre dois pontos. */
function entre(malha: Three.Object3D, a: Three.Vector3, b: Three.Vector3, eixoY: Three.Vector3, dir: Three.Vector3) {
  dir.subVectors(b, a)
  const comprimento = dir.length()
  malha.position.addVectors(a, b).multiplyScalar(0.5)
  if (comprimento > 1e-6) malha.quaternion.setFromUnitVectors(eixoY, dir.multiplyScalar(1 / comprimento))
  malha.scale.y = Math.max(1e-4, comprimento)
}

/**
 * Cotovelo ou joelho de um membro de dois ossos (de `raiz` até `ponta`), dobrando
 * para o lado de `polo`. Longe demais, o membro estica reto na direção da ponta.
 */
function articulacao(THREE: ThreeModule, raiz: Three.Vector3, ponta: Three.Vector3, a: number, b: number, polo: Three.Vector3, saida: Three.Vector3) {
  const dir = new THREE.Vector3().subVectors(ponta, raiz)
  const d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, dir.length()))
  dir.normalize()
  const ao = (a * a - b * b + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, a * a - ao * ao))
  const perp = polo.clone().addScaledVector(dir, -polo.dot(dir)).normalize()
  return saida.copy(raiz).addScaledVector(dir, ao).addScaledVector(perp, h)
}

/** Materiais e geometrias que a escada e as duas variantes dividem. */
interface Pecas {
  matLuva: Three.MeshStandardMaterial
  matManga: Three.MeshStandardMaterial
  matFigura: Three.MeshStandardMaterial
}

/** Raio do dedo dobrado em volta do degrau (do eixo do degrau ao meio do dedo). */
const R_DEDO = RAIO_DO_DEGRAU + 0.0115
const NO_DOS_DEDOS = (55 * Math.PI) / 180

/**
 * Uma luva agarrando o degrau, no referencial do degrau (x ao longo dele, z
 * para quem olha). Quatro dedos dobrados por cima e por trás do ferro, o
 * polegar por baixo, o dorso virado para a câmera. `abrir(a)` solta a mão
 * (0 = fechada, 1 = aberta).
 */
function criarLuva(THREE: ThreeModule, lado: Lado, mat: Three.Material) {
  const grupo = new THREE.Group()
  const polegarDoLado = lado === -1 ? 1 : -1
  const noY = R_DEDO * Math.sin(NO_DOS_DEDOS)
  const noZ = R_DEDO * Math.cos(NO_DOS_DEDOS)
  const dedos = new THREE.Group()
  dedos.position.set(0, noY, noZ)
  // Indicador, médio, anelar, mínimo: o médio é o mais comprido, o mínimo o mais fino.
  const dedosDaMao: [number, number, number][] = [
    [0.031, 205, 0.0105],
    [0.01, 220, 0.011],
    [-0.011, 208, 0.0105],
    [-0.03, 182, 0.0092],
  ]
  for (const [x, arco, tubo] of dedosDaMao) {
    const geo = new THREE.TorusGeometry(R_DEDO, tubo, 6, 14, (arco * Math.PI) / 180)
    geo.rotateZ(NO_DOS_DEDOS)
    geo.rotateY(-Math.PI / 2)
    geo.translate(x * polegarDoLado, -noY, -noZ)
    const dedo = new THREE.Mesh(geo, mat)
    dedo.castShadow = true
    dedos.add(dedo)
  }
  grupo.add(dedos)
  const baseDoPolegar = (15 * Math.PI) / 180
  const polegar = new THREE.Group()
  const pbY = R_DEDO * Math.sin(baseDoPolegar)
  const pbZ = R_DEDO * Math.cos(baseDoPolegar)
  polegar.position.set(0.046 * polegarDoLado, pbY, pbZ)
  const geoPolegar = new THREE.TorusGeometry(R_DEDO, 0.0112, 6, 10, (115 * Math.PI) / 180)
  geoPolegar.rotateZ(-(100 * Math.PI) / 180)
  geoPolegar.rotateY(-Math.PI / 2)
  geoPolegar.translate(0, -pbY, -pbZ)
  const pecaPolegar = new THREE.Mesh(geoPolegar, mat)
  pecaPolegar.castShadow = true
  polegar.add(pecaPolegar)
  grupo.add(polegar)
  // Dorso: dos nós dos dedos até o pulso, que fica abaixo e à frente do degrau.
  const pulso = new THREE.Vector3(0, -0.072, 0.066)
  const no = new THREE.Vector3(0, noY + 0.004, noZ + 0.006)
  // Um elipsoide (esfera de raio 0,5 esticada): dorso de mão, não caixa.
  const dorso = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), mat)
  entre(dorso, no, pulso, new THREE.Vector3(0, 1, 0), new THREE.Vector3())
  dorso.scale.set(0.082, dorso.scale.y + 0.02, 0.03)
  dorso.castShadow = true
  const palma = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), mat)
  palma.position.set(0.03 * polegarDoLado, -0.04, 0.04)
  palma.castShadow = true
  grupo.add(dorso, palma)
  return {
    grupo,
    pulso,
    abrir(a: number) {
      dedos.rotation.x = 1.25 * a
      polegar.rotation.x = -0.7 * a
    },
  }
}

/**
 * Escada de mão de ferro enferrujado num poço estreito de concreto, no escuro.
 * `variante` escolhe quem desce: a câmera (primeira pessoa) ou a figura.
 */
export function criarEscadaEnferrujada(variante: Variante): CriarCena {
  return (THREE, { reduzirMovimento }): CenaTransicao => {
    const primeiraPessoa = variante === 'primeira-pessoa'
    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x000000, primeiraPessoa ? 0.55 : 0.2)
    const camera = new THREE.PerspectiveCamera(primeiraPessoa ? 56 : 44, 1, 0.03, 30)
    scene.add(camera)
    const eixoY = new THREE.Vector3(0, 1, 0)
    const dir = new THREE.Vector3()

    // --- Luz -----------------------------------------------------------------
    // O escuro é o assunto. Uma lâmpada fraca e quente presa no alto do poço,
    // 1,6 m acima da cabeça no começo, um pouco à frente da escada: os degraus
    // fazem sombra no concreto, e a luz cai com o quadrado da distância, então
    // cada degrau descido é mais escuro (no fim chega ~1/4 da luz do começo).
    // Ambiente frio quase nulo: só para o ferro não virar um buraco preto.
    scene.add(new THREE.AmbientLight(0x1a2333, 0.08))
    const luz = new THREE.SpotLight(0xffc98c, 1, 0, 0.95, 1, 2)
    luz.name = 'luz-do-alto'
    luz.position.set(0.18, 2.9, 0.5)
    luz.target.position.set(0, -1.5, 0.12)
    luz.castShadow = true
    luz.shadow.mapSize.set(1024, 1024)
    luz.shadow.bias = -0.0005
    luz.shadow.normalBias = 0.015
    luz.shadow.camera.near = 0.2
    luz.shadow.camera.far = 14
    scene.add(luz, luz.target)

    // --- Materiais -------------------------------------------------------------
    // Tons escuros: o motor desliga o gerenciamento de cor e a saída clareia o que é escuro.
    const texConcreto = texturaDeConcreto(THREE)
    const matParede = new THREE.MeshStandardMaterial({ map: texConcreto, bumpMap: texConcreto, bumpScale: 1.6, roughness: 0.96, vertexColors: true })
    const texLongarina = texturaDeFerrugem(THREE, 64, 256, 43)
    texLongarina.repeat.set(1, (Y_TOPO - Y_FUNDO) / 0.7)
    const matLongarina = new THREE.MeshStandardMaterial({ map: texLongarina, bumpMap: texLongarina, bumpScale: 0.8, roughness: 0.86, metalness: 0.25 })
    const texDegrau = texturaDeFerrugem(THREE, 128, 64, 57, (g) => {
      // Em cima do degrau (u de 0,17 a 0,33 depois do giro), mão e bota gastaram a ferrugem: ferro escuro, liso.
      const gasto = g.createLinearGradient(128 * 0.12, 0, 128 * 0.38, 0)
      gasto.addColorStop(0, 'rgba(10, 8, 7, 0)')
      gasto.addColorStop(0.35, 'rgba(10, 8, 7, 0.7)')
      gasto.addColorStop(0.65, 'rgba(13, 10, 8, 0.7)')
      gasto.addColorStop(1, 'rgba(10, 8, 7, 0)')
      g.fillStyle = gasto
      g.fillRect(0, 0, 128, 64)
    })
    const matDegrau = new THREE.MeshStandardMaterial({ map: texDegrau, bumpMap: texDegrau, bumpScale: 0.6, roughness: 0.8, metalness: 0.3 })
    const matSuporte = new THREE.MeshStandardMaterial({ map: texLongarina, roughness: 0.9, metalness: 0.2, color: 0xb8b0a8 })
    const pecas: Pecas = {
      matLuva: new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: 0.55 }),
      matManga: new THREE.MeshStandardMaterial({ color: 0x060708, roughness: 0.92 }),
      matFigura: new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.86 }),
    }

    // --- Poço de concreto ----------------------------------------------------------
    const alturaDoPoco = Y_TOPO - Y_FUNDO
    const suportes = alturasDosSuportes()
    const xDosSuportes = [-X_LONGARINA, X_LONGARINA]
    const pintar = (geo: Three.BufferGeometry, ondeEsta: (i: number) => [number, number, number, number]) => {
      const pos = geo.getAttribute('position')
      const cores = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) {
        const [u, y, canto, luz] = ondeEsta(i)
        const c = corDaParede(u, y, canto, luz, suportes, xDosSuportes)
        cores.set(c, i * 3)
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cores, 3))
      return geo
    }
    const yMeio = (Y_TOPO + Y_FUNDO) / 2
    const geoFundo = new THREE.PlaneGeometry(2 * MEIA_LARGURA_DO_POCO, alturaDoPoco, 96, 210)
    pintar(geoFundo, (i) => {
      const p = geoFundo.getAttribute('position')
      const x = p.getX(i)
      // Fora das longarinas a parede afunda no escuro: a luz é pouca e não chega aos cantos.
      return [x, p.getY(i) + yMeio, clamp01((Math.abs(x) - 0.4) / 0.22), 1 - 0.82 * easeInOutSine(span(Math.abs(x), 0.26, 0.62))]
    })
    const fundo = new THREE.Mesh(uvEmMetros(geoFundo, 2 * MEIA_LARGURA_DO_POCO, alturaDoPoco, 0.6, 0.6), matParede)
    fundo.position.set(0, yMeio, 0)
    fundo.receiveShadow = true
    scene.add(fundo)
    for (const lado of [-1, 1] as const) {
      const geo = new THREE.PlaneGeometry(FUNDO_DO_POCO, alturaDoPoco, 24, 210)
      pintar(geo, (i) => {
        const p = geo.getAttribute('position')
        // Mancha diferente em cada lado; o canto com a parede do fundo é o mais úmido.
        const z = p.getX(i) + FUNDO_DO_POCO / 2
        return [lado * 3 + z * 0.8, p.getY(i) + yMeio, clamp01(1 - z / 0.35), 0.18 + 0.12 * clamp01(1 - z / 0.5)]
      })
      const parede = new THREE.Mesh(uvEmMetros(geo, FUNDO_DO_POCO, alturaDoPoco, 0.6, 0.6), matParede)
      parede.rotation.y = lado === -1 ? Math.PI / 2 : -Math.PI / 2
      parede.position.set(lado * MEIA_LARGURA_DO_POCO, yMeio, FUNDO_DO_POCO / 2)
      parede.receiveShadow = true
      scene.add(parede)
    }

    // --- Escada -----------------------------------------------------------------
    // Duas longarinas chatas (a face larga de lado) e degraus redondos atravessando.
    for (const lado of [-1, 1] as const) {
      const longarina = new THREE.Mesh(new THREE.BoxGeometry(LONGARINA_ESPESSURA, alturaDoPoco, LONGARINA_LARGURA), matLongarina)
      longarina.position.set(lado * X_LONGARINA, yMeio, Z_ESCADA)
      longarina.castShadow = true
      longarina.receiveShadow = true
      scene.add(longarina)
    }
    const geoDegrau = new THREE.CylinderGeometry(RAIO_DO_DEGRAU, RAIO_DO_DEGRAU, COMPRIMENTO_DO_DEGRAU, 14).rotateZ(Math.PI / 2)
    const rndDegrau = semente(97)
    for (let i = Math.ceil(Y_FUNDO / ESPACO) + 1; i * ESPACO < Y_TOPO - 0.2; i++) {
      const degrau = new THREE.Mesh(geoDegrau, matDegrau)
      degrau.position.set(0, i * ESPACO, Z_ESCADA)
      // Cada degrau um pouco girado: o gasto de cima não fica igual em todos.
      degrau.rotation.x = (rndDegrau() - 0.5) * 0.5
      degrau.castShadow = true
      degrau.receiveShadow = true
      scene.add(degrau)
    }
    // Suportes: barra chata da longarina até a parede, chapa e dois parafusos.
    const geoBraco = new THREE.BoxGeometry(LONGARINA_ESPESSURA, 0.05, Z_ESCADA)
    const geoChapa = new THREE.BoxGeometry(0.08, 0.13, 0.01)
    const geoParafuso = new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6).rotateX(Math.PI / 2)
    for (const y of suportes) {
      for (const x of xDosSuportes) {
        const braco = new THREE.Mesh(geoBraco, matSuporte)
        braco.position.set(x, y, Z_ESCADA / 2)
        const chapa = new THREE.Mesh(geoChapa, matSuporte)
        chapa.position.set(x, y, 0.005)
        braco.castShadow = chapa.castShadow = true
        scene.add(braco, chapa)
        for (const dy of [-0.042, 0.042]) {
          const parafuso = new THREE.Mesh(geoParafuso, matSuporte)
          parafuso.position.set(x, y + dy, 0.012)
          scene.add(parafuso)
        }
      }
    }

    // --- Quem desce ----------------------------------------------------------------
    const atualizarQuemDesce = primeiraPessoa ? montarBracos(THREE, scene, camera, pecas, reduzirMovimento, eixoY, dir) : montarFigura(THREE, scene, camera, pecas, reduzirMovimento, eixoY, dir)

    function atualizar(t: number) {
      atualizarQuemDesce(t)
      return { fade: fadeEm(t) }
    }

    function ajustarTela(aspecto: number) {
      camera.aspect = aspecto
      camera.fov = primeiraPessoa ? (aspecto < 0.8 ? 72 : 56) : aspecto < 0.8 ? 62 : 44
      camera.updateProjectionMatrix()
    }

    return { scene, camera, atualizar, ajustarTela, criarSom: (kit: KitDeSom) => somDaEscadaEnferrujada(kit), descartar: () => descartarCena(scene) }
  }
}

/** Variante A: a câmera é o olho; só os braços e as luvas aparecem. */
function montarBracos(THREE: ThreeModule, scene: Three.Scene, camera: Three.PerspectiveCamera, pecas: Pecas, reduzir: boolean, eixoY: Three.Vector3, dir: Three.Vector3) {
  const BRACO = 0.31
  const ANTEBRACO = 0.3
  const geoBraco = new THREE.CylinderGeometry(0.046, 0.05, 1, 10)
  const geoAntebraco = new THREE.CylinderGeometry(0.042, 0.046, 1, 10)
  const geoPunho = new THREE.CylinderGeometry(0.039, 0.041, 1, 10)
  const geoCotovelo = new THREE.SphereGeometry(0.047, 10, 8)
  const bracos = ([-1, 1] as const).map((lado) => {
    const luva = criarLuva(THREE, lado, pecas.matLuva)
    luva.grupo.name = lado === -1 ? 'mao-esquerda' : 'mao-direita'
    const braco = new THREE.Mesh(geoBraco, pecas.matManga)
    const antebraco = new THREE.Mesh(geoAntebraco, pecas.matManga)
    const punho = new THREE.Mesh(geoPunho, pecas.matLuva)
    const cotovelo = new THREE.Mesh(geoCotovelo, pecas.matManga)
    for (const m of [braco, antebraco, punho, cotovelo]) m.castShadow = true
    scene.add(luva.grupo, braco, antebraco, punho, cotovelo)
    return { lado, luva, braco, antebraco, punho, cotovelo }
  })
  const ombro = new THREE.Vector3()
  const pulso = new THREE.Vector3()
  const cotovelo = new THREE.Vector3()
  const fimDoPunho = new THREE.Vector3()
  const polo = new THREE.Vector3()

  return (t: number) => {
    const pose = poseDaPrimeiraPessoa(t, reduzir)
    camera.position.set(pose.x, pose.y, pose.z)
    camera.rotation.set(pose.inclinacao, 0, pose.rolagem, 'YXZ')
    for (const b of bracos) {
      const { degrau, gesto } = mao(t, b.lado, reduzir)
      // Solta (abre e afasta do degrau), desce, e fecha no de baixo.
      const u = Math.max(0, gesto)
      const aberta = gesto < 0 ? 0 : Math.min(easeInOutSine(span(u, 0, 0.26)), 1 - easeInOutSine(span(u, 0.78, 1)))
      const afasta = gesto < 0 ? 0 : onda(span(u, 0.08, 0.94))
      b.luva.grupo.position.set(b.lado * (0.125 + 0.014 * afasta), degrau * ESPACO + 0.012 * afasta, Z_ESCADA + 0.075 * afasta)
      b.luva.grupo.rotation.set(-0.25 * afasta, b.lado * 0.12, -b.lado * 0.14)
      b.luva.abrir(aberta)
      b.luva.grupo.updateMatrixWorld()
      pulso.copy(b.luva.pulso).applyMatrix4(b.luva.grupo.matrixWorld)
      ombro.set(pose.x + b.lado * 0.2, pose.y - 0.24, pose.z + 0.06)
      polo.set(b.lado, -0.8, 0.5)
      articulacao(THREE, ombro, pulso, BRACO, ANTEBRACO, polo, cotovelo)
      fimDoPunho.subVectors(cotovelo, pulso).setLength(0.075).add(pulso)
      entre(b.braco, ombro, cotovelo, eixoY, dir)
      entre(b.antebraco, cotovelo, fimDoPunho, eixoY, dir)
      entre(b.punho, fimDoPunho, pulso, eixoY, dir)
      b.cotovelo.position.copy(cotovelo)
    }
  }
}

/** Variante B: uma figura escura, simples, em silhueta contra o concreto. */
function montarFigura(THREE: ThreeModule, scene: Three.Scene, camera: Three.PerspectiveCamera, pecas: Pecas, reduzir: boolean, eixoY: Three.Vector3, dir: Three.Vector3) {
  const mat = pecas.matFigura
  const figura = new THREE.Group()
  figura.name = 'figura'
  scene.add(figura)
  const peca = (geo: Three.BufferGeometry, nome?: string) => {
    const m = new THREE.Mesh(geo, mat)
    m.castShadow = true
    if (nome) m.name = nome
    figura.add(m)
    return m
  }
  const quadril = peca(new THREE.SphereGeometry(0.15, 12, 10), 'quadril')
  quadril.scale.set(1.12, 0.78, 0.8)
  const tronco = peca(new THREE.CapsuleGeometry(0.15, 0.3, 4, 12))
  const pescoco = peca(new THREE.CylinderGeometry(0.048, 0.055, 1, 8))
  const cabeca = peca(new THREE.SphereGeometry(0.1, 14, 12), 'cabeca')
  cabeca.scale.set(0.92, 1.1, 1)
  const membro = (rTopo: number, rBase: number) => peca(new THREE.CylinderGeometry(rTopo, rBase, 1, 8))
  const junta = (r: number) => peca(new THREE.SphereGeometry(r, 10, 8))
  const lados = ([-1, 1] as const).map((lado) => ({
    lado,
    braco: membro(0.045, 0.05),
    antebraco: membro(0.038, 0.043),
    cotovelo: junta(0.046),
    mao: peca(new THREE.BoxGeometry(0.075, 0.1, 0.05)),
    coxa: membro(0.06, 0.075),
    canela: membro(0.045, 0.056),
    joelho: junta(0.06),
    bota: peca(new THREE.BoxGeometry(0.1, 0.085, 0.27)),
  }))
  const v = () => new THREE.Vector3()
  const [pelve, peito, ombro, pulso, quadrilDoLado, tornozelo, joint, polo, alvo, topoDoPescoco] = [v(), v(), v(), v(), v(), v(), v(), v(), v(), v()]

  return (t: number) => {
    const base = -ESPACO * degrausDescidos(t, reduzir)
    const { k, s } = noDegrau(t)
    const andando = !reduzir && k >= 0 && k < DEGRAUS_DESCIDOS
    const esquerda = andando ? onda(span(s, MAO_ESQUERDA[0], MAO_ESQUERDA[1])) : 0
    const direita = andando ? onda(span(s, MAO_DIREITA[0], MAO_DIREITA[1])) : 0
    const procura = andando ? onda(span(s, PE[0], PE[1])) : 0
    const pende = 0.025 * (direita - esquerda)
    // O corpo afasta um pouco da escada enquanto o pé procura o degrau de baixo.
    pelve.set(pende, base + 0.62, 0.48 + 0.04 * procura)
    peito.set(pende * 1.4, base + 1.1, 0.5 + 0.02 * procura)
    // A cápsula tem o comprimento dela: só posiciona e gira, sem esticar.
    entre(tronco, pelve, peito, eixoY, dir)
    tronco.scale.set(1.22, 1, 0.74)
    quadril.position.copy(pelve)
    topoDoPescoco.set(peito.x, peito.y + 0.2, peito.z - 0.01 - 0.03 * procura)
    entre(pescoco, peito, topoDoPescoco, eixoY, dir)
    // Olha para baixo enquanto procura o degrau com o pé.
    cabeca.position.set(topoDoPescoco.x, topoDoPescoco.y + 0.07 - 0.02 * procura, topoDoPescoco.z - 0.02 - 0.03 * procura)
    for (const l of lados) {
      const m = mao(t, l.lado, reduzir)
      const u = Math.max(0, m.gesto)
      const afasta = m.gesto < 0 ? 0 : onda(span(u, 0.08, 0.94))
      const yMao = m.degrau * ESPACO
      l.mao.position.set(l.lado * (0.125 + 0.014 * afasta), yMao - 0.012, Z_ESCADA + 0.012 + 0.075 * afasta)
      pulso.set(l.mao.position.x, yMao - 0.07, Z_ESCADA + 0.05 + 0.075 * afasta)
      ombro.set(peito.x + l.lado * 0.19, peito.y + 0.02, peito.z)
      polo.set(l.lado, -0.7, 0.6)
      articulacao(THREE, ombro, pulso, 0.32, 0.3, polo, joint)
      entre(l.braco, ombro, joint, eixoY, dir)
      entre(l.antebraco, joint, pulso, eixoY, dir)
      l.cotovelo.position.copy(joint)
      const p = pe(t, l.lado, reduzir)
      const solto = p.gesto < 0 ? 0 : onda(p.gesto)
      const yPe = p.degrau * ESPACO
      l.bota.position.set(l.lado * 0.11, yPe + RAIO_DO_DEGRAU + 0.04 + 0.02 * solto, Z_ESCADA + 0.07 + 0.12 * solto)
      l.bota.rotation.x = 0.35 * solto
      tornozelo.set(l.lado * 0.11, yPe + 0.1 + 0.02 * solto, Z_ESCADA + 0.14 + 0.12 * solto)
      quadrilDoLado.set(pelve.x + l.lado * 0.1, pelve.y - 0.04, pelve.z)
      polo.set(l.lado * 0.25, 0.2, -1)
      articulacao(THREE, quadrilDoLado, tornozelo, 0.44, 0.43, polo, joint)
      entre(l.coxa, quadrilDoLado, joint, eixoY, dir)
      entre(l.canela, joint, tornozelo, eixoY, dir)
      l.joelho.position.copy(joint)
    }
    const g = descidaDaCameraDeFora(t, reduzir)
    const desce = SEGUE * ESPACO * DEGRAUS_DESCIDOS * g
    camera.position.set(CAMERA_B.x, CAMERA_B.y - desce, CAMERA_B.z)
    alvo.set(ALVO_B.x, ALVO_B.y - desce, ALVO_B.z)
    camera.lookAt(alvo)
  }
}

// ---------------------------------------------------------------------------
// Som
// ---------------------------------------------------------------------------

/** O ar do poço: um ronco grave com a ressonância do tubo de concreto. */
const AR = 0.3
/**
 * O ar e a mixagem saem de 9,9 a 10,8 s, antes de a cortina terminar (11,4 s):
 * com a constante de 0,06 s, o volume já está mais de 50 dB abaixo quando o
 * motor fecha o som, e o eco do último degrau não é cortado.
 */
const SAIDA_DO_SOM: Janela = [FADE_SAIDA_INICIO - 0.1, FADE_SAIDA_FIM - 0.6]
const CONSTANTE_DO_VOLUME = 0.06
/** As pistas disparam um pouco antes do toque: o raspado da ferrugem vem antes da batida. */
const ANTECIPO_DA_PISTA = 0.2
/** Ganho da mixagem inteira: põe a escada no volume das transições aprovadas (conferido com scripts/conferir-som.cjs). */
const MIXAGEM = 1.4

export interface PistaDoSom {
  /** O instante do toque (segundos da cena). */
  t: number
  tipo: 'mao' | 'bota'
  lado: Lado
  k: number
}

/** As pistas, em ordem: mão esquerda, bota, mão direita, a cada degrau. */
export function pistasDoSom(): PistaDoSom[] {
  const pistas: PistaDoSom[] = []
  for (let k = 0; k < DEGRAUS_DESCIDOS; k++) {
    pistas.push({ t: momentoDaMao(k, -1), tipo: 'mao', lado: -1, k })
    pistas.push({ t: momentoDoPouso(k), tipo: 'bota', lado: k % 2 === 0 ? -1 : 1, k })
    pistas.push({ t: momentoDaMao(k, 1), tipo: 'mao', lado: 1, k })
  }
  return pistas
}

/** O que sai antes da cortina: 0 no meio, 1 quando a mixagem já calou. */
function saidaDoSom(t: number): number {
  return span(t, SAIDA_DO_SOM[0], SAIDA_DO_SOM[1])
}

/**
 * Pistas do som pelo tempo da cena (nunca relógio próprio: o motor escala a
 * duração e o som acompanha). A mão na barra (luva no ferro, um tilintar curto
 * e a ferrugem raspando), a bota no degrau (batida abafada, ferro grave e o
 * rangido do degrau sob o peso) e o eco grave do poço por baixo de tudo.
 */
function somDaEscadaEnferrujada(kit: KitDeSom) {
  const { ctx } = kit
  const mixagem = ctx.createGain()
  mixagem.gain.value = MIXAGEM
  mixagem.connect(kit.destino)
  // Eco do poço: três atrasos que se realimentam por um passa-baixa: o eco sai grave e longo.
  const poco = ctx.createGain()
  const abafa = ctx.createBiquadFilter()
  abafa.type = 'lowpass'
  abafa.frequency.value = 760
  const retorno = ctx.createGain()
  retorno.gain.value = 0.3
  const atrasos = [0.11, 0.17, 0.26].map((tempo) => {
    const d = ctx.createDelay(0.5)
    d.delayTime.value = tempo
    poco.connect(d)
    d.connect(abafa)
    return d
  })
  abafa.connect(retorno)
  retorno.connect(atrasos[0])
  retorno.connect(atrasos[1])
  const molhado = ctx.createGain()
  molhado.gain.value = 0.75
  abafa.connect(molhado).connect(mixagem)

  const ar = ctx.createBufferSource()
  ar.buffer = kit.ruido(2)
  ar.loop = true
  const arGrave = ctx.createBiquadFilter()
  arGrave.type = 'lowpass'
  arGrave.frequency.value = 150
  const ressonancia = ctx.createBiquadFilter()
  ressonancia.type = 'peaking'
  ressonancia.frequency.value = 58
  ressonancia.Q.value = 3
  ressonancia.gain.value = 9
  const arVolume = ctx.createGain()
  arVolume.gain.value = 0
  ar.connect(arGrave).connect(ressonancia).connect(arVolume).connect(mixagem)

  const pistas = pistasDoSom()
  let proxima = 0
  let arLigado = false
  let arAlvo = -1
  let mixAlvo = -1
  return {
    atualizar(t: number) {
      if (!arLigado) {
        ar.start(ctx.currentTime)
        arLigado = true
      }
      const saida = saidaDoSom(t)
      const alvoDoAr = Math.round(AR * (1 - Math.max(fadeEm(t), saida)) * 1000) / 1000
      if (alvoDoAr !== arAlvo) {
        arAlvo = alvoDoAr
        arVolume.gain.setTargetAtTime(alvoDoAr, ctx.currentTime, CONSTANTE_DO_VOLUME)
      }
      // A mixagem inteira (passos e eco) também sai antes da cortina: o eco do último degrau não é cortado.
      const alvoDaMix = Math.round(MIXAGEM * (1 - saida) * 1000) / 1000
      if (alvoDaMix !== mixAlvo) {
        mixAlvo = alvoDaMix
        mixagem.gain.setTargetAtTime(alvoDaMix, ctx.currentTime, CONSTANTE_DO_VOLUME)
      }
      while (proxima < pistas.length && t >= pistas[proxima].t - ANTECIPO_DA_PISTA) {
        const pista = pistas[proxima]
        proxima++
        // O toque cai no instante exato da cena, mesmo que o quadro chegue um pouco antes.
        const at = ctx.currentTime + Math.max(0, pista.t - t)
        if (pista.tipo === 'mao') maoNoFerro(kit, mixagem, poco, at, pista)
        else botaNoDegrau(kit, mixagem, poco, at, pista)
      }
    },
    reiniciar: () => {
      proxima = 0
      arAlvo = -1
      mixAlvo = -1
    },
  }
}

/** Saída de uma pista: panorâmica do lado do gesto, direto na mixagem e um envio para o eco do poço. */
function saidaDaPista(ctx: AudioContext, destino: AudioNode, poco: AudioNode, lado: Lado, volume: number, envio: number): AudioNode {
  const saida = ctx.createGain()
  saida.gain.value = volume
  const pan = ctx.createStereoPanner()
  pan.pan.value = lado * 0.28
  saida.connect(pan).connect(destino)
  const paraOPoco = ctx.createGain()
  paraOPoco.gain.value = envio
  saida.connect(paraOPoco).connect(poco)
  return saida
}

/** Envoltória sem clique: sobe do quase-zero e volta a ele antes do fim do som. */
function envoltoria(p: AudioParam, at: number, pico: number, ataque: number, queda: number) {
  p.value = 0.0001
  p.setValueAtTime(0.0001, at)
  p.exponentialRampToValueAtTime(pico, at + ataque)
  p.exponentialRampToValueAtTime(0.0001, at + ataque + queda)
}

/** Ferrugem raspando: ruído agudo com um grão irregular, que cresce até o toque e some nele. */
function raspado(kit: KitDeSom, destino: AudioNode, at: number, duracao: number, volume: number, frequencia: number, rnd: () => number) {
  const { ctx } = kit
  const fonte = ctx.createBufferSource()
  fonte.buffer = kit.ruido(duracao + 0.03)
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.frequency.value = frequencia
  filtro.Q.value = 0.9
  const ganho = ctx.createGain()
  // Nasce mudo: o ganho padrão é 1 e a primeira amostra da fonte passaria antes do primeiro agendamento (clique medido em 1,5 s).
  ganho.gain.value = 0
  const inicio = at - duracao
  // Entra em 40 ms: começando do silêncio mais depressa, o ruído agudo vira estalo (conferir-som marcou clique).
  ganho.gain.setValueAtTime(0, inicio)
  ganho.gain.linearRampToValueAtTime(volume * 0.3, inicio + 0.04)
  // Grão: o volume pula entre valores ao acaso a cada 12 ms (rampas, nunca degraus).
  for (let x = 0.052; x < duracao - 0.005; x += 0.012) ganho.gain.linearRampToValueAtTime(volume * (0.35 + 0.65 * rnd()) * Math.min(1, x / (duracao * 0.6)), inicio + x)
  ganho.gain.linearRampToValueAtTime(0, at + 0.015)
  fonte.connect(filtro).connect(ganho).connect(destino)
  fonte.start(inicio)
}

/** Parcial de uma barra de ferro batida: seno que sobe rápido e morre devagar. */
function parcial(ctx: AudioContext, destino: AudioNode, at: number, frequencia: number, volume: number, queda: number) {
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = frequencia
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, volume, 0.003, queda)
  osc.connect(ganho).connect(destino)
  osc.start(at)
  osc.stop(at + queda + 0.03)
}

/** Luva fechando no degrau: um toque surdo de couro no ferro, um tilintar curto e a ferrugem raspando antes. */
function maoNoFerro(kit: KitDeSom, destino: AudioNode, poco: AudioNode, at: number, pista: PistaDoSom) {
  const { ctx } = kit
  const rnd = semente(6271 + pista.k * 131 + (pista.lado === 1 ? 17 : 0))
  const saida = saidaDaPista(ctx, destino, poco, pista.lado, 0.62, 0.35)
  raspado(kit, saida, at, 0.12, 0.09, 2400 + rnd() * 500, rnd)
  const toque = ctx.createBufferSource()
  toque.buffer = kit.ruido(0.06)
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.frequency.value = 1500 + rnd() * 300
  filtro.Q.value = 1.3
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, 0.5, 0.003, 0.045)
  toque.connect(filtro).connect(ganho).connect(saida)
  toque.start(at)
  // O degrau preso na mão quase não soa: dois modos da barra, abafados e curtos.
  const f = 1180 + rnd() * 160
  parcial(ctx, saida, at, f, 0.05, 0.16)
  parcial(ctx, saida, at, f * 2.76, 0.022, 0.09)
}

/**
 * Bota no degrau: o grave da batida, os modos da barra abafados pela sola, a
 * ferrugem raspando quando a bota escorrega para o lugar, e o degrau rangendo
 * sob o peso (o suporte cede um pouco).
 */
function botaNoDegrau(kit: KitDeSom, destino: AudioNode, poco: AudioNode, at: number, pista: PistaDoSom) {
  const { ctx } = kit
  const rnd = semente(9001 + pista.k * 7919)
  const saida = saidaDaPista(ctx, destino, poco, pista.lado, 0.7, 0.75)
  raspado(kit, saida, at, 0.16, 0.08, 2000 + rnd() * 400, rnd)

  const batida = ctx.createOscillator()
  batida.type = 'sine'
  batida.frequency.setValueAtTime(96 + rnd() * 10, at)
  batida.frequency.exponentialRampToValueAtTime(50, at + 0.16)
  const ganhoBatida = ctx.createGain()
  envoltoria(ganhoBatida.gain, at, 0.6, 0.005, 0.3)
  batida.connect(ganhoBatida).connect(saida)
  batida.start(at)
  batida.stop(at + 0.34)

  // Ferro abafado: os modos de uma barra livre (1 : 2,76 : 5,40 : 8,93) por um passa-baixa.
  const sola = ctx.createBiquadFilter()
  sola.type = 'lowpass'
  sola.frequency.value = 1500
  sola.connect(saida)
  const f = 300 + rnd() * 45
  parcial(ctx, sola, at, f, 0.2, 0.5)
  parcial(ctx, sola, at, f * 2.76, 0.12, 0.34)
  parcial(ctx, sola, at, f * 5.4, 0.06, 0.2)
  parcial(ctx, sola, at, f * 8.93, 0.03, 0.12)

  const impacto = ctx.createBufferSource()
  impacto.buffer = kit.ruido(0.08)
  const filtroImpacto = ctx.createBiquadFilter()
  filtroImpacto.type = 'lowpass'
  filtroImpacto.frequency.value = 700
  const ganhoImpacto = ctx.createGain()
  envoltoria(ganhoImpacto.gain, at, 0.32, 0.002, 0.06)
  impacto.connect(filtroImpacto).connect(ganhoImpacto).connect(saida)
  impacto.start(at)

  // Rangido: trem de pulsos grave (dente de serra) por dois passa-faixas estreitos, com o tom cedendo.
  const pulso = ctx.createOscillator()
  pulso.type = 'sawtooth'
  const tom = 64 + rnd() * 14
  const inicio = at + 0.02
  pulso.frequency.setValueAtTime(tom, inicio)
  pulso.frequency.linearRampToValueAtTime(tom * 0.88, inicio + 0.12)
  pulso.frequency.linearRampToValueAtTime(tom * 1.06, inicio + 0.22)
  pulso.frequency.linearRampToValueAtTime(tom * 0.8, inicio + 0.4)
  const ganhoRangido = ctx.createGain()
  ganhoRangido.gain.value = 0.0001
  ganhoRangido.gain.setValueAtTime(0.0001, inicio)
  ganhoRangido.gain.exponentialRampToValueAtTime(0.24, inicio + 0.05)
  ganhoRangido.gain.exponentialRampToValueAtTime(0.14, inicio + 0.24)
  ganhoRangido.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.42)
  for (const [freq, q] of [
    [980 + rnd() * 120, 9],
    [2150 + rnd() * 200, 7],
  ]) {
    const banda = ctx.createBiquadFilter()
    banda.type = 'bandpass'
    banda.frequency.value = freq
    banda.Q.value = q
    pulso.connect(banda).connect(ganhoRangido)
  }
  ganhoRangido.connect(saida)
  pulso.start(inicio)
  pulso.stop(inicio + 0.45)
}
