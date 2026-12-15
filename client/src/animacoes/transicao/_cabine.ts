import type * as Three from 'three'
import type { CenaTransicao, CriarCena, KitDeSom, ThreeModule } from '../../transicoes/tipos'
import { clamp01, easeInOutCubic, easeInOutSine, span } from '../../transicoes/curvas'
import { descartarCena, semente, texturaDeMadeira, texturaDeReboco } from '../../transicoes/texturas'

/*
 * CABINE (pacote de animações): a viagem da cabine de transporte (o elevador
 * entre cenas, `lib/cabine.ts`, desenhado no mapa pelo "Elevador antigo")
 * subindo ou descendo um andar. Pedido do dono em 14/12/2026 ("Elevadores e
 * plataformas, seria legal ter animação subindo e descendo"); item 3c de
 * `docs/planos/mecanicas-novas/PLANO.md`, no molde da escada enferrujada.
 *
 * Primeira pessoa, dentro da cabine, olhando a grade sanfonada da frente. Só a
 * câmera e a cabine andam; não há mão nem braço na tela (o molde do Resident
 * Evil das escadas). O roteiro, em 5 s:
 *   - a grade fecha da direita para a esquerda e trava;
 *   - o freio solta: a cabine cede um centímetro no cabo e a lâmpada pisca;
 *   - a viagem: acelera, anda constante e freia; a parede de tijolo do poço
 *     passa atrás da grade, com a sombra da grade presa nela, e a laje do
 *     andar passa com um sopro;
 *   - a chegada: o freio pega, a cabine passa um pouco do piso e assenta no
 *     cabo; o vão do andar novo enche a grade, e o preto.
 *
 * Subindo, o andar de chegada é mais claro e quente; descendo, mais escuro e
 * frio (o porão). O mostrador na parede da direita anda junto com a cabine.
 *
 * Tudo que se mexe é função pura do tempo (as exportadas abaixo): o teste, o
 * gráfico das provas e a cena leem as mesmas contas. O "_" no nome diz ao
 * script do pacote que este arquivo é auxiliar.
 */

export type Sentido = 1 | -1
type Janela = readonly [number, number]

// ---------------------------------------------------------------------------
// Roteiro (segundos da cena)
// ---------------------------------------------------------------------------

const DURACAO = 5
const FADE_ENTRADA = 0.6
/** A grade fecha nesta janela; o trinco bate no fim dela. */
const GRADE: Janela = [0.15, 0.95]
/** O freio solta: a cabine cede no cabo e a lâmpada pisca. */
const PARTIDA = 1.05
/** Do primeiro movimento ao freio pegar no andar de chegada. */
const VIAGEM: Janela = [1.15, 4.05]
/** A folga cede e volta antes de a viagem começar: na descida, a volta não pode subir a cabine já andando. */
const DURACAO_DA_FOLGA = VIAGEM[0] - PARTIDA
/** Aceleração e frenagem, em cosseno: o meio anda com velocidade constante. */
const RAMPA = 0.8
/** Depois do freio, a cabine assenta no cabo nesta janela. */
const ASSENTO = 0.5
const FADE_SAIDA: Janela = [4.35, DURACAO]
/** Movimento reduzido: a câmera fica parada e há um corte seco no meio da viagem. */
const CORTE_REDUZIDO = (VIAGEM[0] + VIAGEM[1]) / 2
/** Meia largura (s) do mergulho ao preto em volta do corte reduzido: o poço troca de andar com a tela escura, sem saltar. */
const MERGULHO_DO_CORTE = 0.25

// ---------------------------------------------------------------------------
// Medidas (metros e radianos)
// ---------------------------------------------------------------------------

/** De piso a piso: prédio antigo, pé-direito alto. */
const ANDAR = 3.4
/** Quanto a cabine cede no cabo quando o freio solta. */
const FOLGA = 0.012
/** Quanto a cabine passa do piso quando o freio pega (o cabo estica e volta). */
const BALANCO = 0.025
const FREQUENCIA_DO_BALANCO = 2.6
const AMORTECIMENTO = 0.14
/** O olho: 1,55 m acima do piso da cabine, perto do fundo, olhando a grade 6° para baixo. */
const OLHO = 1.55
const Z_DO_OLHO = 1.35
const INCLINACAO = -0.105
/** A cabeça acompanha o tranco do cabo (rad por metro de folga ou de balanço). */
const ACENO = 0.5
/** O chacoalho da cabine nas guias, só durante a viagem e proporcional à velocidade. */
const TREMOR = 0.0012
const TREMOR_ROLAGEM = 0.0012

const ESPESSURA_DA_LAJE = 0.36
const LARGURA_DO_VAO = 1
const ALTURA_DO_VAO = 2.1
/** Os vãos da grade sanfonada (8 barras) e os níveis de tesoura entre duas barras. */
const ELOS = 7
const NIVEIS = 5
const ALTURA_DO_X = 0.36
const Z_DA_GRADE = 0.26
/** A grade dobrada mora na direita; fechada, vai de +0,53 a -0,53 m. */
const X_DA_DOBRA = 0.53
const PASSO_DOBRADA = 0.02
const PASSO_FECHADA = (2 * X_DA_DOBRA) / ELOS
/** O ponteiro do mostrador vai do andar de agora ao de chegada (rad). */
const GIRO_DO_PONTEIRO = 0.8

export const ROTEIRO_DA_CABINE = {
  duracao: DURACAO,
  fadeEntrada: FADE_ENTRADA,
  grade: GRADE,
  partida: PARTIDA,
  viagem: VIAGEM,
  assento: ASSENTO,
  fadeSaida: FADE_SAIDA,
  corteReduzido: CORTE_REDUZIDO,
  andar: ANDAR,
  olho: OLHO,
} as const

const TEMPO_DA_VIAGEM = VIAGEM[1] - VIAGEM[0]
const AREA_DA_VIAGEM = TEMPO_DA_VIAGEM - RAMPA
/** Velocidade no meio da viagem (m/s): a cabine anda um andar inteiro. */
export const VELOCIDADE_MAXIMA = ANDAR / AREA_DA_VIAGEM

const onda = (u: number) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u))
const rampa = (x: number) => (1 - Math.cos((Math.PI * x) / RAMPA)) / 2
/** A integral da rampa de 0 a x. */
const areaDaRampa = (x: number) => x / 2 - (RAMPA / (2 * Math.PI)) * Math.sin((Math.PI * x) / RAMPA)

/** A velocidade da cabine em relação à máxima (0 a 1): sobe em cosseno, anda constante, freia em cosseno. */
export function ritmoDaViagem(t: number): number {
  const tau = t - VIAGEM[0]
  if (tau <= 0 || tau >= TEMPO_DA_VIAGEM) return 0
  if (tau < RAMPA) return rampa(tau)
  const resta = TEMPO_DA_VIAGEM - tau
  return resta < RAMPA ? rampa(resta) : 1
}

/** Quanto da viagem já foi feito (0 a 1), a integral de `ritmoDaViagem`. */
export function percurso(t: number): number {
  const tau = t - VIAGEM[0]
  if (tau <= 0) return 0
  if (tau >= TEMPO_DA_VIAGEM) return 1
  if (tau < RAMPA) return areaDaRampa(tau) / AREA_DA_VIAGEM
  if (tau <= TEMPO_DA_VIAGEM - RAMPA) return (RAMPA / 2 + tau - RAMPA) / AREA_DA_VIAGEM
  return 1 - areaDaRampa(TEMPO_DA_VIAGEM - tau) / AREA_DA_VIAGEM
}

/** O freio solta e a cabine cede no cabo: chega em 60 ms e volta no resto. Sempre para baixo; 0 fora. */
export function folga(t: number): number {
  const u = span(t, PARTIDA, PARTIDA + DURACAO_DA_FOLGA)
  if (u <= 0 || u >= 1) return 0
  const ataque = 0.06 / DURACAO_DA_FOLGA
  const forma = u < ataque ? Math.sin(((u / ataque) * Math.PI) / 2) : 1 - easeInOutSine((u - ataque) / (1 - ataque))
  return -FOLGA * forma
}

/** O freio pega: a cabine passa um pouco do piso no sentido da viagem e assenta. Termina em 0 exato. */
export function balanco(t: number): number {
  const u = span(t, VIAGEM[1], VIAGEM[1] + ASSENTO)
  if (u <= 0 || u >= 1) return 0
  const tau = u * ASSENTO
  return BALANCO * Math.sin(2 * Math.PI * FREQUENCIA_DO_BALANCO * tau) * Math.exp(-tau / AMORTECIMENTO) * (1 - u)
}

/** A altura do piso da cabine (m): 0 no andar de saída, `sentido * ANDAR` no de chegada. */
export function alturaDaCabine(t: number, reduzir: boolean, sentido: Sentido): number {
  if (reduzir) return t < CORTE_REDUZIDO ? 0 : sentido * ANDAR
  return sentido * (ANDAR * percurso(t) + balanco(t)) + folga(t)
}

/** A grade sanfonada: 0 = dobrada na direita, 1 = fechada e travada. Também no movimento reduzido (não mexe a câmera). */
export function gradeFechada(t: number): number {
  return easeInOutCubic(span(t, GRADE[0], GRADE[1]))
}

/** A lâmpada da cabine (1 = acesa): pisca quando o freio solta e quando pega. Sem piscar no movimento reduzido. */
export function luzDaLampada(t: number, reduzir: boolean): number {
  if (reduzir) return 1
  const piscada = (a: number, b: number, fundo: number) => fundo * onda(span(t, a, b))
  return 1 - Math.max(piscada(PARTIDA, PARTIDA + 0.12, 0.5), piscada(PARTIDA + 0.2, PARTIDA + 0.3, 0.25), piscada(VIAGEM[1], VIAGEM[1] + 0.1, 0.2))
}

/** 1 = tela preta; entra do preto e volta ao preto. No movimento reduzido, mergulha ao preto no corte (pico no instante dele). */
export function fadeDaCabine(t: number, reduzir = false): number {
  const bordas = Math.max(1 - span(t, 0, FADE_ENTRADA), span(t, FADE_SAIDA[0], FADE_SAIDA[1]))
  if (!reduzir) return bordas
  const mergulho = easeInOutSine(clamp01(1 - Math.abs(t - CORTE_REDUZIDO) / MERGULHO_DO_CORTE))
  return Math.max(bordas, mergulho)
}

/** O ponteiro do mostrador (rad): 0 no andar de saída, `sentido * GIRO` no de chegada, com o balanço do cabo. */
export function anguloDoPonteiro(t: number, reduzir: boolean, sentido: Sentido): number {
  return (GIRO_DO_PONTEIRO * alturaDaCabine(t, reduzir, sentido)) / ANDAR
}

export interface PoseDaCabine {
  y: number
  inclinacao: number
  rolagem: number
}

/** O olho: anda com a cabine, chacoalha um pouco na viagem e cede a cabeça nos trancos do cabo. */
export function poseDaCabine(t: number, reduzir: boolean, sentido: Sentido): PoseDaCabine {
  const y = alturaDaCabine(t, reduzir, sentido) + OLHO
  if (reduzir) return { y, inclinacao: INCLINACAO, rolagem: 0 }
  const g = ritmoDaViagem(t)
  const tremor = TREMOR * g * (0.6 * Math.sin(2 * Math.PI * 13.1 * t) + 0.4 * Math.sin(2 * Math.PI * 21.7 * t + 1.3))
  return {
    y: y + tremor,
    inclinacao: INCLINACAO + ACENO * (folga(t) - Math.abs(balanco(t))),
    rolagem: TREMOR_ROLAGEM * g * Math.sin(2 * Math.PI * 5.3 * t + 0.4),
  }
}

// ---------------------------------------------------------------------------
// Texturas (canvas em sRGB) e cores
// ---------------------------------------------------------------------------

/** Cor dada em sRGB, guardada linear: o motor desliga o gerenciamento e a saída em sRGB devolve o tom exato. */
function corLinear(THREE: ThreeModule, hex: number): Three.Color {
  return new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace).convertSRGBToLinear()
}

function tela(largura: number, altura: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const g = canvas.getContext('2d')
  if (!g) throw new Error('canvas 2D indisponível')
  return [canvas, g]
}

function grao(g: CanvasRenderingContext2D, largura: number, altura: number, rnd: () => number, quantos: number, forca: number) {
  for (let i = 0; i < quantos; i++) {
    const claro = rnd() < 0.5
    g.fillStyle = claro ? `rgba(255, 240, 220, ${forca * rnd()})` : `rgba(10, 6, 4, ${forca * 1.6 * rnd()})`
    g.fillRect(Math.floor(rnd() * largura), Math.floor(rnd() * altura), 1 + Math.floor(rnd() * 2), 1 + Math.floor(rnd() * 2))
  }
}

/** Tijolo velho do poço: 1 m x 2 m por ladrilho, tijolos de 25 x 6,25 cm, fuligem escorrida. Repete sem emenda. */
function texturaDeTijolo(THREE: ThreeModule): Three.CanvasTexture {
  const largura = 512
  const altura = 1024
  const [canvas, g] = tela(largura, altura)
  const rnd = semente(3407)
  g.fillStyle = '#3a312b'
  g.fillRect(0, 0, largura, altura)
  const tijolo = 128
  const fiada = 32
  const junta = 5
  for (let linha = 0; linha < altura / fiada; linha++) {
    const desloca = linha % 2 ? tijolo / 2 : 0
    for (let coluna = 0; coluna < largura / tijolo; coluna++) {
      const queimado = rnd() < 0.14 ? 0.68 : 1
      const tom = (0.8 + rnd() * 0.28) * queimado
      g.fillStyle = `rgb(${Math.round(108 * tom)}, ${Math.round(76 * tom)}, ${Math.round(63 * tom)})`
      const x = coluna * tijolo + desloca
      const y = linha * fiada
      for (const dx of [0, -largura]) g.fillRect(x + dx + junta / 2, y + junta / 2, tijolo - junta, fiada - junta)
    }
  }
  grao(g, largura, altura, rnd, 9000, 0.16)
  // Fuligem e umidade escorrendo de cima (em faixas verticais que repetem sem emenda).
  for (let i = 0; i < 26; i++) {
    const x = rnd() * largura
    const largo = 8 + rnd() * 46
    const y = rnd() * altura
    const comprido = 160 + rnd() * 520
    const alfa = 0.06 + rnd() * 0.14
    for (const dy of [0, -altura]) {
      for (const dx of [0, -largura, largura]) {
        const grad = g.createLinearGradient(0, y + dy, 0, y + dy + comprido)
        grad.addColorStop(0, `rgba(14, 10, 8, ${alfa})`)
        grad.addColorStop(1, 'rgba(14, 10, 8, 0)')
        g.fillStyle = grad
        g.fillRect(x + dx - largo / 2, y + dy, largo, comprido)
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

/** Concreto da laje e da verga: 1 m x 0,5 m, cinza morno com grão e manchas. */
function texturaDeConcreto(THREE: ThreeModule): Three.CanvasTexture {
  const [canvas, g] = tela(256, 128)
  const rnd = semente(911)
  g.fillStyle = '#5e5a54'
  g.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 18; i++) {
    const x = rnd() * 256
    const y = rnd() * 128
    const r = 10 + rnd() * 40
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, `rgba(30, 26, 22, ${0.08 + rnd() * 0.14})`)
    grad.addColorStop(1, 'rgba(30, 26, 22, 0)')
    g.fillStyle = grad
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  grao(g, 256, 128, rnd, 3200, 0.2)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** Ladrilho do corredor: 1 m x 1 m, 4 x 4 peças em xadrez gasto. */
function texturaDeLadrilho(THREE: ThreeModule, claro: string, escuro: string, seed: number): Three.CanvasTexture {
  const [canvas, g] = tela(256, 256)
  const rnd = semente(seed)
  g.fillStyle = '#2a2622'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? claro : escuro
      g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60)
    }
  }
  grao(g, 256, 256, rnd, 2600, 0.18)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}

/** O mostrador: meia-lua creme com três marcas grandes (andar de baixo, este, o de cima) e as pequenas entre elas. */
function texturaDoMostrador(THREE: ThreeModule): Three.CanvasTexture {
  const [canvas, g] = tela(256, 154)
  const grad = g.createRadialGradient(128, 130, 20, 128, 130, 150)
  grad.addColorStop(0, '#d2c49e')
  grad.addColorStop(1, '#8f8364')
  g.fillStyle = '#2b241c'
  g.fillRect(0, 0, 256, 154)
  g.fillStyle = grad
  g.beginPath()
  g.arc(128, 130, 112, Math.PI, 2 * Math.PI)
  g.lineTo(240, 146)
  g.lineTo(16, 146)
  g.closePath()
  g.fill()
  g.strokeStyle = '#3b2f22'
  g.lineCap = 'round'
  for (let i = -8; i <= 8; i++) {
    const grande = i % 4 === 0
    const a = (i / 4) * GIRO_DO_PONTEIRO - Math.PI / 2
    const r0 = grande ? 76 : 88
    g.lineWidth = grande ? 5 : 2
    g.beginPath()
    g.moveTo(128 + r0 * Math.cos(a), 130 + r0 * Math.sin(a))
    g.lineTo(128 + 100 * Math.cos(a), 130 + 100 * Math.sin(a))
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** UV em metros: o ladrilho de `ladoU` x `ladoV` metros repete sem esticar, e peças vizinhas casam. */
function uvDoMundo(geo: Three.BufferGeometry, ladoU: number, ladoV: number, eixoU: 'x' | 'z' = 'x', eixoV: 'y' | 'z' = 'y'): Three.BufferGeometry {
  const pos = geo.getAttribute('position')
  const uv = geo.getAttribute('uv')
  const ler = (i: number, eixo: 'x' | 'y' | 'z') => (eixo === 'x' ? pos.getX(i) : eixo === 'y' ? pos.getY(i) : pos.getZ(i))
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ler(i, eixoU) / ladoU, ler(i, eixoV) / ladoV)
  return geo
}

// ---------------------------------------------------------------------------
// A cena
// ---------------------------------------------------------------------------

/** O andar visto pela grade: o chão e a parede do corredor e a luz de lá. */
interface Andar {
  piso: [string, string]
  reboco: string
  luz: number
  forca: number
  arandela: number
}

const ANDAR_DO_PORAO: Andar = { piso: ['#4c564f', '#323b36'], reboco: '#5d625b', luz: 0xb4c4d0, forca: 0.55, arandela: 0x9fb2be }
const ANDAR_DE_SAIDA: Andar = { piso: ['#7a6652', '#4d4034'], reboco: '#857a6b', luz: 0xffd6a6, forca: 0.8, arandela: 0xe9c48c }
const ANDAR_DE_CIMA: Andar = { piso: ['#8a7058', '#5a4636'], reboco: '#9a8870', luz: 0xffc98c, forca: 1.1, arandela: 0xf3c27e }

const PROFUNDIDADE_DO_CORREDOR = 2.6
const MEIA_LARGURA_DO_CORREDOR = 0.95
const TETO_DO_CORREDOR = 2.7
const MEIA_LARGURA_DA_PAREDE = 1.3
const INTENSIDADE_DA_LAMPADA = 0.9

export function criarCabine(sentido: Sentido): CriarCena {
  return (THREE, { reduzirMovimento }): CenaTransicao => {
    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x000000, 0.16)
    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.03, 40)
    camera.name = 'olho'
    scene.add(camera)
    const cor = (hex: number) => corLinear(THREE, hex)
    const texturas: Three.Texture[] = []
    const guardar = <T extends Three.Texture>(tex: T) => {
      texturas.push(tex)
      return tex
    }
    scene.add(new THREE.AmbientLight(cor(0x5a6478), 0.22))

    // --- Materiais ---------------------------------------------------------------
    const texTijolo = guardar(texturaDeTijolo(THREE))
    const matTijolo = new THREE.MeshStandardMaterial({ map: texTijolo, bumpMap: texTijolo, bumpScale: 1.2, roughness: 0.95 })
    const matConcreto = new THREE.MeshStandardMaterial({ map: guardar(texturaDeConcreto(THREE)), roughness: 0.96 })
    const matFerro = new THREE.MeshStandardMaterial({ color: cor(0x3d4741), roughness: 0.5, metalness: 0.45 })
    const matFerroGasto = new THREE.MeshStandardMaterial({ color: cor(0x6f6a5e), roughness: 0.42, metalness: 0.55 })
    const matLatao = new THREE.MeshStandardMaterial({ color: cor(0x7f6b4b), roughness: 0.42, metalness: 0.45 })
    const texMadeira = guardar(texturaDeMadeira(THREE, 256, 512, '#4f3322', '#22150c', 811, true))
    texMadeira.colorSpace = THREE.SRGBColorSpace
    texMadeira.wrapS = texMadeira.wrapT = THREE.RepeatWrapping
    const matMadeira = new THREE.MeshStandardMaterial({ map: texMadeira, roughness: 0.7 })
    const matMoldura = new THREE.MeshStandardMaterial({ color: cor(0x2c1d13), roughness: 0.6 })

    // --- O poço: parede de tijolo com os vãos dos dois andares ------------------------
    const andares = sentido === 1 ? [0, ANDAR] : [-ANDAR, 0]
    const baixo = andares[0] - 1.6
    const alto = andares[1] + ALTURA_DO_VAO + 1.8
    const pedaco = (x0: number, x1: number, y0: number, y1: number) => {
      const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0)
      const malha = new THREE.Mesh(uvDoMundo(geo, 1, 2), matTijolo)
      malha.receiveShadow = true
      scene.add(malha)
    }
    const meioVao = LARGURA_DO_VAO / 2
    let fundoDoTrecho = baixo
    for (const y of andares) {
      pedaco(-MEIA_LARGURA_DA_PAREDE, MEIA_LARGURA_DA_PAREDE, fundoDoTrecho, y)
      pedaco(-MEIA_LARGURA_DA_PAREDE, -meioVao, y, y + ALTURA_DO_VAO)
      pedaco(meioVao, MEIA_LARGURA_DA_PAREDE, y, y + ALTURA_DO_VAO)
      fundoDoTrecho = y + ALTURA_DO_VAO
    }
    pedaco(-MEIA_LARGURA_DA_PAREDE, MEIA_LARGURA_DA_PAREDE, fundoDoTrecho, alto)

    for (const y of andares) {
      const nivel = Math.round(y / ANDAR)
      const andar = nivel < 0 ? ANDAR_DO_PORAO : nivel > 0 ? ANDAR_DE_CIMA : ANDAR_DE_SAIDA
      montarAndar(THREE, scene, y, andar, { matConcreto, matFerro, matFerroGasto, matMadeira }, guardar, cor)
    }

    // --- A cabine (anda inteira) ------------------------------------------------------
    const cabine = new THREE.Group()
    cabine.name = 'cabine'
    scene.add(cabine)
    for (const lado of [-1, 1] as const) {
      const parede = new THREE.Mesh(uvDoMundo(new THREE.PlaneGeometry(1.3, 2.3), 0.5, 1), matMadeira)
      parede.rotation.y = (-lado * Math.PI) / 2
      parede.position.set(lado * 0.65, 1.15, 0.85)
      parede.receiveShadow = true
      const corrimao = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.16, 12).rotateX(Math.PI / 2), matLatao)
      corrimao.position.set(lado * 0.595, 0.95, 0.85)
      corrimao.castShadow = true
      for (const y of [1.12, 2.02]) {
        const friso = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.045, 1.3), matMoldura)
        friso.position.set(lado * 0.64, y, 0.85)
        cabine.add(friso)
      }
      const poste = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 0.08), matFerro)
      poste.position.set(lado * 0.61, 1.15, 0.2)
      poste.castShadow = true
      cabine.add(parede, corrimao, poste)
    }
    const travessa = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.08), matFerro)
    travessa.position.set(0, 2.16, 0.2)
    cabine.add(travessa)
    for (const y of [0.05, 2.08]) {
      const trilho = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.025, 0.035), matFerroGasto)
      trilho.position.set(0, y, Z_DA_GRADE)
      trilho.castShadow = true
      cabine.add(trilho)
    }
    const atualizarGrade = montarGrade(THREE, cabine, matFerro, matLatao)
    const ponteiro = montarMostrador(THREE, cabine, matLatao, matMoldura, guardar)

    // A lâmpada de grade no teto, um pouco à frente do olho: ilumina a grade e joga a sombra dela na parede do poço.
    const lampada = new THREE.SpotLight(cor(0xffc98c), INTENSIDADE_DA_LAMPADA, 0, 1.05, 0.55, 2)
    lampada.name = 'lampada-da-cabine'
    lampada.position.set(0, 2.25, 1.1)
    lampada.target.position.set(0, 0.8, -0.6)
    lampada.castShadow = true
    lampada.shadow.mapSize.set(1024, 1024)
    lampada.shadow.bias = -0.0005
    lampada.shadow.normalBias = 0.02
    lampada.shadow.camera.near = 0.1
    lampada.shadow.camera.far = 6
    cabine.add(lampada, lampada.target)

    // O motor multiplica a intensidade das luzes pontuais depois de montar (luzes legadas): a base é lida no 1º quadro.
    let fatorDaLuz: number | null = null

    function atualizar(t: number) {
      const pose = poseDaCabine(t, reduzirMovimento, sentido)
      cabine.position.y = alturaDaCabine(t, reduzirMovimento, sentido)
      camera.position.set(0, pose.y, Z_DO_OLHO)
      camera.rotation.set(pose.inclinacao, 0, pose.rolagem, 'YXZ')
      atualizarGrade(gradeFechada(t))
      ponteiro.rotation.x = anguloDoPonteiro(t, reduzirMovimento, sentido)
      if (fatorDaLuz === null) fatorDaLuz = lampada.intensity / INTENSIDADE_DA_LAMPADA
      lampada.intensity = INTENSIDADE_DA_LAMPADA * fatorDaLuz * luzDaLampada(t, reduzirMovimento)
      return { fade: fadeDaCabine(t, reduzirMovimento) }
    }

    function ajustarTela(aspecto: number) {
      camera.aspect = aspecto
      camera.fov = aspecto < 0.8 ? 80 : 62
      camera.updateProjectionMatrix()
    }

    return {
      scene,
      camera,
      atualizar,
      ajustarTela,
      criarSom: (kit: KitDeSom) => somDaCabine(kit, sentido),
      descartar: () => {
        descartarCena(scene)
        for (const tex of texturas) tex.dispose()
      },
    }
  }
}

interface MateriaisDoAndar {
  matConcreto: Three.Material
  matFerro: Three.Material
  matFerroGasto: Three.Material
  matMadeira: Three.Material
}

/** O andar: laje, verga, batentes, soleira, o corredor atrás do vão e a luz dele, que entra na cabine quando ela passa. */
function montarAndar(THREE: ThreeModule, scene: Three.Scene, y: number, andar: Andar, mats: MateriaisDoAndar, guardar: <T extends Three.Texture>(tex: T) => T, cor: (hex: number) => Three.Color) {
  const laje = new THREE.Mesh(uvDoMundo(new THREE.BoxGeometry(2 * MEIA_LARGURA_DA_PAREDE, ESPESSURA_DA_LAJE, 0.05).translate(0, y - ESPESSURA_DA_LAJE / 2, 0.025), 1, 0.5), mats.matConcreto)
  const verga = new THREE.Mesh(uvDoMundo(new THREE.BoxGeometry(LARGURA_DO_VAO + 0.2, 0.14, 0.04).translate(0, y + ALTURA_DO_VAO + 0.07, 0.02), 1, 0.5), mats.matConcreto)
  laje.receiveShadow = verga.receiveShadow = true
  const soleira = new THREE.Mesh(new THREE.BoxGeometry(LARGURA_DO_VAO + 0.1, 0.025, 0.1), mats.matFerroGasto)
  soleira.position.set(0, y - 0.0085, 0.05)
  scene.add(laje, verga, soleira)
  for (const lado of [-1, 1]) {
    const batente = new THREE.Mesh(new THREE.BoxGeometry(0.05, ALTURA_DO_VAO, 0.05), mats.matFerro)
    batente.position.set(lado * (LARGURA_DO_VAO / 2 + 0.025), y + ALTURA_DO_VAO / 2, 0.025)
    batente.receiveShadow = true
    scene.add(batente)
  }

  const p = PROFUNDIDADE_DO_CORREDOR
  const m = MEIA_LARGURA_DO_CORREDOR
  const texPiso = guardar(texturaDeLadrilho(THREE, andar.piso[0], andar.piso[1], 300 + Math.round(y * 10)))
  const texReboco = guardar(texturaDeReboco(THREE, andar.reboco, 77 + Math.round(y * 10)))
  texReboco.colorSpace = THREE.SRGBColorSpace
  const matPiso = new THREE.MeshStandardMaterial({ map: texPiso, roughness: 0.6 })
  const matReboco = new THREE.MeshStandardMaterial({ map: texReboco, roughness: 0.92 })
  const piso = new THREE.Mesh(uvDoMundo(new THREE.PlaneGeometry(2 * m, p).rotateX(-Math.PI / 2), 1, 1, 'x', 'z'), matPiso)
  piso.position.set(0, y, -p / 2)
  const teto = new THREE.Mesh(new THREE.PlaneGeometry(2 * m, p).rotateX(Math.PI / 2), matReboco)
  teto.position.set(0, y + TETO_DO_CORREDOR, -p / 2)
  const fundo = new THREE.Mesh(uvDoMundo(new THREE.PlaneGeometry(2 * m, TETO_DO_CORREDOR), 1, 1), matReboco)
  fundo.position.set(0, y + TETO_DO_CORREDOR / 2, -p)
  scene.add(piso, teto, fundo)
  for (const lado of [-1, 1]) {
    const parede = new THREE.Mesh(uvDoMundo(new THREE.PlaneGeometry(p, TETO_DO_CORREDOR), 1, 1), matReboco)
    parede.rotation.y = (-lado * Math.PI) / 2
    parede.position.set(lado * m, y + TETO_DO_CORREDOR / 2, -p / 2)
    scene.add(parede)
  }
  const porta = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.95, 0.05), mats.matMadeira)
  porta.position.set(0.3, y + 0.975, -p + 0.03)
  const macaneta = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), mats.matFerroGasto)
  macaneta.position.set(0.0, y + 1.0, -p + 0.07)
  // A arandela acesa no fundo: o ponto de luz que diz "tem gente morando ali".
  const arandela = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.11), new THREE.MeshBasicMaterial({ color: cor(andar.arandela) }))
  arandela.position.set(-0.5, y + 1.72, -p + 0.014)
  // O halo da arandela no reboco: soma luz (não esconde o que está atrás) e não escreve profundidade.
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshBasicMaterial({ map: guardar(texturaDeHalo(THREE)), color: cor(andar.arandela), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  halo.position.set(-0.5, y + 1.72, -p + 0.01)
  scene.add(porta, macaneta, arandela, halo)

  // A luz do teto do corredor, perto do vão, apontada para o fundo: acende o chão, a porta e o reboco.
  const luz = new THREE.SpotLight(cor(andar.luz), andar.forca, 0, 1.1, 0.8, 2)
  luz.name = 'luz-do-andar'
  luz.position.set(0, y + 2.55, -0.45)
  luz.target.position.set(0, y + 0.5, -p)
  scene.add(luz, luz.target)
}

/** O brilho redondo de uma lâmpada na parede: branco no meio, some até a borda. */
function texturaDeHalo(THREE: ThreeModule): Three.CanvasTexture {
  const [canvas, g] = tela(64, 64)
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.16)')
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * A grade sanfonada: 12 barras chatas e a tesoura de elos entre elas, em duas
 * malhas instanciadas (duas chamadas de desenho). Devolve quem a abre e fecha.
 */
function montarGrade(THREE: ThreeModule, cabine: Three.Group, matFerro: Three.Material, matLatao: Three.Material): (fecha: number) => void {
  const barras = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 1.98, 0.02), matFerro, ELOS + 1)
  const elos = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 1, 0.005), matFerro, ELOS * NIVEIS * 2)
  barras.name = 'grade-barras'
  elos.name = 'grade-elos'
  for (const malha of [barras, elos]) {
    malha.castShadow = true
    // As instâncias andam: a esfera de recorte calculada uma vez ficaria velha.
    malha.frustumCulled = false
    cabine.add(malha)
  }
  const puxador = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.12, 0.04), matLatao)
  puxador.castShadow = true
  cabine.add(puxador)

  const matriz = new THREE.Matrix4()
  const posicao = new THREE.Vector3()
  const giro = new THREE.Quaternion()
  const escala = new THREE.Vector3(1, 1, 1)
  const euler = new THREE.Euler()
  const eixo = new THREE.Vector3(1, 1, 1)
  let ultimo = -1
  return (fecha: number) => {
    if (fecha === ultimo) return
    ultimo = fecha
    const passo = PASSO_DOBRADA + (PASSO_FECHADA - PASSO_DOBRADA) * fecha
    const xDa = (i: number) => X_DA_DOBRA - i * passo
    for (let i = 0; i <= ELOS; i++) {
      matriz.compose(posicao.set(xDa(i), 1.06, Z_DA_GRADE), giro.identity(), eixo.set(1, 1, 1))
      barras.setMatrixAt(i, matriz)
    }
    let n = 0
    for (let i = 0; i < ELOS; i++) {
      const dx = xDa(i + 1) - xDa(i)
      const comprimento = Math.hypot(dx, ALTURA_DO_X)
      const angulo = Math.atan2(dx, ALTURA_DO_X)
      for (let j = 0; j < NIVEIS; j++) {
        const yMeio = 0.2 + j * ALTURA_DO_X + ALTURA_DO_X / 2
        for (const [sinal, z] of [[-1, 0.012], [1, 0.024]] as const) {
          giro.setFromEuler(euler.set(0, 0, sinal * angulo))
          escala.set(1, comprimento, 1)
          matriz.compose(posicao.set(xDa(i) + dx / 2, yMeio, Z_DA_GRADE + z), giro, escala)
          elos.setMatrixAt(n++, matriz)
        }
      }
    }
    barras.instanceMatrix.needsUpdate = true
    elos.instanceMatrix.needsUpdate = true
    puxador.position.set(xDa(ELOS) + 0.01, 1.08, Z_DA_GRADE + 0.03)
  }
}

/** O mostrador de andar na parede da direita: chapa de latão, meia-lua creme e o ponteiro. Devolve o pivô do ponteiro. */
function montarMostrador(THREE: ThreeModule, cabine: Three.Group, matLatao: Three.Material, matMoldura: Three.Material, guardar: <T extends Three.Texture>(tex: T) => T): Three.Object3D {
  const chapa = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.26), matLatao)
  chapa.position.set(0.638, 1.45, 0.55)
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshStandardMaterial({ map: guardar(texturaDoMostrador(THREE)), roughness: 0.55 }))
  face.rotation.y = -Math.PI / 2
  face.position.set(0.631, 1.47, 0.55)
  const pivo = new THREE.Group()
  pivo.name = 'ponteiro'
  pivo.position.set(0.628, 1.47 - 0.041, 0.55)
  const agulha = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.072, 0.006), matMoldura)
  agulha.position.y = 0.036
  const eixo = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 12).rotateZ(Math.PI / 2), matMoldura)
  pivo.add(agulha, eixo)
  cabine.add(chapa, face, pivo)
  return pivo
}

// ---------------------------------------------------------------------------
// Som
// ---------------------------------------------------------------------------

/** O ar do poço, grave e baixo, por baixo de tudo. */
const AR = 0.38
/** A mixagem cala de 4,3 a 4,7 s, antes de a cortina terminar: o eco da chegada não é cortado pelo motor. */
const SAIDA_DO_SOM: Janela = [FADE_SAIDA[0] - 0.05, FADE_SAIDA[1] - 0.3]
const CONSTANTE_DO_VOLUME = 0.06
/** As pistas disparam um pouco antes do toque e caem no instante exato pelo relógio do áudio. */
const ANTECIPO_DA_PISTA = 0.15
/** Ganho da mixagem inteira (conferido com scripts/conferir-som.cjs contra as transições aprovadas). */
const MIXAGEM = 1.5

export interface PistaDaCabine {
  /** O instante do toque (segundos da cena). */
  t: number
  tipo: 'elo' | 'trinco' | 'freio' | 'laje' | 'chegada'
  /** O elo da grade (1 a 10); 0 nas outras. */
  k: number
}

/** O instante em que a função crescente `f` passa de `alvo`, entre `a` e `b`. */
function quandoPassa(f: (t: number) => number, alvo: number, a: number, b: number): number {
  let lo = a
  let hi = b
  for (let i = 0; i < 40; i++) {
    const meio = (lo + hi) / 2
    if (f(meio) < alvo) lo = meio
    else hi = meio
  }
  return (lo + hi) / 2
}

/** As pistas, em ordem: os elos da grade abrindo, o trinco, o freio soltando, a laje passando e a chegada. */
export function pistasDaCabine(sentido: Sentido): PistaDaCabine[] {
  const pistas: PistaDaCabine[] = []
  for (let k = 1; k < ELOS; k++) pistas.push({ t: quandoPassa(gradeFechada, k / ELOS, GRADE[0], GRADE[1]), tipo: 'elo', k })
  pistas.push({ t: GRADE[1], tipo: 'trinco', k: 0 })
  pistas.push({ t: PARTIDA, tipo: 'freio', k: 0 })
  // O sopro quando o olho cruza o meio da laje entre os dois andares.
  const meioDaLaje = sentido === 1 ? ANDAR - ESPESSURA_DA_LAJE / 2 : -ESPESSURA_DA_LAJE / 2
  pistas.push({ t: quandoPassa(percurso, (meioDaLaje - OLHO) / (sentido * ANDAR), VIAGEM[0], VIAGEM[1]), tipo: 'laje', k: 0 })
  pistas.push({ t: VIAGEM[1], tipo: 'chegada', k: 0 })
  return pistas.sort((a, b) => a.t - b.t)
}

function saidaDoSom(t: number): number {
  return span(t, SAIDA_DO_SOM[0], SAIDA_DO_SOM[1])
}

/**
 * O som pelo tempo da cena (nunca relógio próprio: o motor escala a duração e
 * o som acompanha). Contínuos: o ronco do motor e o gemido que sobe com a
 * velocidade, o chacoalho da cabine nas guias e o ar do poço. Pistas: os elos
 * da grade, o trinco, o freio, o sopro da laje e o freio pegando na chegada.
 */
function somDaCabine(kit: KitDeSom, sentido: Sentido) {
  const { ctx } = kit
  const mixagem = ctx.createGain()
  mixagem.gain.value = MIXAGEM
  mixagem.connect(kit.destino)
  // Eco curto do poço de tijolo: dois atrasos que se realimentam por um passa-baixa.
  const poco = ctx.createGain()
  const abafa = filtro(ctx, 'lowpass', 1400, 0.7)
  const retorno = ctx.createGain()
  retorno.gain.value = 0.22
  for (const tempo of [0.045, 0.083]) {
    const atraso = ctx.createDelay(0.3)
    atraso.delayTime.value = tempo
    poco.connect(atraso)
    atraso.connect(abafa)
    retorno.connect(atraso)
  }
  abafa.connect(retorno)
  const molhado = ctx.createGain()
  molhado.gain.value = 0.5
  abafa.connect(molhado).connect(mixagem)

  const ronco = ctx.createOscillator()
  ronco.type = 'sawtooth'
  ronco.frequency.value = 50
  const roncoVolume = mudo(ctx)
  ronco.connect(filtro(ctx, 'lowpass', 190, 0.7)).connect(roncoVolume).connect(mixagem)
  const gemido = ctx.createOscillator()
  gemido.type = 'triangle'
  gemido.frequency.value = 120
  const gemidoVolume = mudo(ctx)
  gemido.connect(filtro(ctx, 'bandpass', 260, 2)).connect(gemidoVolume).connect(mixagem)
  const chacoalho = ctx.createBufferSource()
  chacoalho.buffer = kit.ruido(2)
  chacoalho.loop = true
  const chacoalhoVolume = mudo(ctx)
  chacoalho.connect(filtro(ctx, 'bandpass', 700, 1.1)).connect(chacoalhoVolume).connect(mixagem)
  const ar = ctx.createBufferSource()
  ar.buffer = kit.ruido(2)
  ar.loop = true
  const arVolume = mudo(ctx)
  ar.connect(filtro(ctx, 'lowpass', 160, 0.7)).connect(arVolume).connect(mixagem)

  const pistas = pistasDaCabine(sentido)
  let proxima = 0
  let ligado = false
  const alvos = new Map<AudioParam, number>()
  const mirar = (param: AudioParam, valor: number) => {
    const v = Math.round(valor * 1000) / 1000
    if (alvos.get(param) === v) return
    alvos.set(param, v)
    param.setTargetAtTime(v, ctx.currentTime, CONSTANTE_DO_VOLUME)
  }
  return {
    atualizar(t: number) {
      if (!ligado) {
        for (const fonte of [ronco, gemido, chacoalho, ar]) fonte.start(ctx.currentTime)
        ligado = true
      }
      const saida = saidaDoSom(t)
      const g = ritmoDaViagem(t)
      const motor = span(t, PARTIDA - 0.02, PARTIDA + 0.1) * (1 - span(t, VIAGEM[1], VIAGEM[1] + 0.25))
      mirar(roncoVolume.gain, 0.155 * motor * (0.45 + 0.55 * g))
      mirar(gemido.frequency, 120 + 110 * g)
      mirar(gemidoVolume.gain, 0.06 * g)
      mirar(chacoalhoVolume.gain, 0.085 * g)
      mirar(arVolume.gain, AR * span(t, 0, FADE_ENTRADA) * (1 - saida))
      mirar(mixagem.gain, MIXAGEM * (1 - saida))
      while (proxima < pistas.length && t >= pistas[proxima].t - ANTECIPO_DA_PISTA) {
        const pista = pistas[proxima]
        proxima++
        tocarPista(kit, mixagem, poco, ctx.currentTime + Math.max(0, pista.t - t), pista)
      }
    },
    reiniciar: () => {
      proxima = 0
      alvos.clear()
    },
  }
}

function filtro(ctx: BaseAudioContext, tipo: BiquadFilterType, hz: number, q: number): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = tipo
  f.frequency.value = hz
  f.Q.value = q
  return f
}

/** Ganho que nasce calado: o padrão é 1, e a primeira amostra passaria antes do primeiro agendamento. */
function mudo(ctx: BaseAudioContext): GainNode {
  const ganho = ctx.createGain()
  ganho.gain.value = 0
  return ganho
}

/** Envoltória sem clique: sobe do quase-zero e volta a ele antes do fim do som. */
function envoltoria(p: AudioParam, at: number, pico: number, ataque: number, queda: number) {
  p.value = 0.0001
  p.setValueAtTime(0.0001, at)
  p.exponentialRampToValueAtTime(pico, at + ataque)
  p.exponentialRampToValueAtTime(0.0001, at + ataque + queda)
}

/** A saída de uma pista: panorâmica, direto na mixagem e um envio para o eco do poço. */
function saidaDaPista(ctx: BaseAudioContext, destino: AudioNode, poco: AudioNode, pan: number, envio: number): AudioNode {
  const saida = ctx.createGain()
  const panoramica = ctx.createStereoPanner()
  panoramica.pan.value = pan
  saida.connect(panoramica).connect(destino)
  const paraOPoco = ctx.createGain()
  paraOPoco.gain.value = envio
  saida.connect(paraOPoco).connect(poco)
  return saida
}

/** Ruído filtrado com envoltória: tique de metal, estalo, sopro. */
function rajada(kit: KitDeSom, destino: AudioNode, at: number, tipo: BiquadFilterType, hz: number, q: number, volume: number, ataque: number, queda: number) {
  const { ctx } = kit
  const fonte = ctx.createBufferSource()
  fonte.buffer = kit.ruido(ataque + queda + 0.05)
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, volume, ataque, queda)
  fonte.connect(filtro(ctx, tipo, hz, q)).connect(ganho).connect(destino)
  fonte.start(at)
  fonte.stop(at + ataque + queda + 0.04)
}

/** Seno que cai de `de` para `para` Hz: o baque grave do freio e do trinco. */
function baque(ctx: BaseAudioContext, destino: AudioNode, at: number, de: number, para: number, volume: number, queda: number) {
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(de, at)
  osc.frequency.exponentialRampToValueAtTime(para, at + queda)
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, volume, 0.004, queda)
  osc.connect(ganho).connect(destino)
  osc.start(at)
  osc.stop(at + queda + 0.05)
}

/** Parcial de ferro batido: seno que sobe rápido e morre devagar. */
function parcial(ctx: BaseAudioContext, destino: AudioNode, at: number, hz: number, volume: number, queda: number) {
  const osc = ctx.createOscillator()
  osc.frequency.value = hz
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, volume, 0.003, queda)
  osc.connect(ganho).connect(destino)
  osc.start(at)
  osc.stop(at + queda + 0.03)
}

/** O sopro da laje passando: ruído com o passa-faixa subindo e descendo em meio segundo. */
function sopro(kit: KitDeSom, destino: AudioNode, at: number) {
  const { ctx } = kit
  const meia = 0.25
  const fonte = ctx.createBufferSource()
  fonte.buffer = kit.ruido(2 * meia + 0.1)
  const passa = filtro(ctx, 'bandpass', 300, 0.8)
  passa.frequency.setValueAtTime(300, at - meia)
  passa.frequency.exponentialRampToValueAtTime(950, at)
  passa.frequency.exponentialRampToValueAtTime(300, at + meia)
  const ganho = mudo(ctx)
  ganho.gain.setValueAtTime(0, at - meia)
  ganho.gain.linearRampToValueAtTime(0.2, at)
  ganho.gain.linearRampToValueAtTime(0, at + meia)
  fonte.connect(passa).connect(ganho).connect(destino)
  fonte.start(at - meia)
  fonte.stop(at + meia + 0.05)
}

function tocarPista(kit: KitDeSom, mixagem: AudioNode, poco: AudioNode, at: number, pista: PistaDaCabine) {
  const { ctx } = kit
  switch (pista.tipo) {
    case 'elo': {
      // A tesoura abrindo: cada elo dá um tique curto, e o som anda da direita para a esquerda com a barra da frente.
      const saida = saidaDaPista(ctx, mixagem, poco, 0.35 - (0.7 * pista.k) / ELOS, 0.25)
      rajada(kit, saida, at, 'bandpass', 3000 + 90 * pista.k, 6, 0.22, 0.002, 0.03)
      parcial(ctx, saida, at, 1850 + 37 * pista.k, 0.05, 0.06)
      return
    }
    case 'trinco': {
      const saida = saidaDaPista(ctx, mixagem, poco, -0.35, 0.5)
      rajada(kit, saida, at, 'bandpass', 1800, 2, 0.55, 0.002, 0.05)
      parcial(ctx, saida, at, 1250, 0.2, 0.14)
      parcial(ctx, saida, at, 2630, 0.1, 0.09)
      baque(ctx, saida, at, 170, 90, 0.35, 0.1)
      return
    }
    case 'freio': {
      // O relé estala e o freio solta com um tranco grave no cabo.
      const saida = saidaDaPista(ctx, mixagem, poco, 0, 0.6)
      rajada(kit, saida, at, 'highpass', 4000, 0.7, 0.22, 0.001, 0.012)
      baque(ctx, saida, at + 0.02, 85, 52, 0.45, 0.28)
      parcial(ctx, saida, at + 0.02, 640, 0.08, 0.2)
      return
    }
    case 'laje':
      sopro(kit, saidaDaPista(ctx, mixagem, poco, 0, 0.2), at)
      return
    case 'chegada': {
      // O freio pega: baque grave, a grade chacoalha no trilho e o cabo range assentando.
      const saida = saidaDaPista(ctx, mixagem, poco, 0, 0.7)
      baque(ctx, saida, at, 72, 40, 0.6, 0.34)
      rajada(kit, saida, at, 'lowpass', 420, 0.7, 0.35, 0.003, 0.12)
      for (let i = 0; i < 5; i++) rajada(kit, saida, at + 0.03 + i * 0.055, 'bandpass', 2900 + 140 * i, 6, 0.14 * (1 - i / 6), 0.002, 0.03)
      rangido(ctx, saida, at + 0.06)
      return
    }
  }
}

/** O cabo rangendo ao assentar: serra num passa-faixa estreito, com a nota escorregando. */
function rangido(ctx: BaseAudioContext, destino: AudioNode, at: number) {
  const osc = ctx.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(232, at)
  osc.frequency.linearRampToValueAtTime(205, at + 0.34)
  const ganho = ctx.createGain()
  envoltoria(ganho.gain, at, 0.05, 0.05, 0.3)
  osc.connect(filtro(ctx, 'bandpass', 900, 8)).connect(ganho).connect(destino)
  osc.start(at)
  osc.stop(at + 0.4)
}
