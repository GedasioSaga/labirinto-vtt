/**
 * O LÍQUIDO ACESO (14/12/2026): o que se vê pelo vidro do tanque (`tanqueDeVidro.ts`). No fundo dele há um prato de vidro
 * fosco com uma lâmpada embaixo, e o líquido é turvo: quanto mais o olhar anda dentro dele antes de chegar ao prato, menos
 * luz chega. É essa conta que faz o claro do pé e o escuro do alto, sem degradê pintado à mão, e serve às duas vistas: de
 * cima o olhar desce a prumo; na 3/4 ele entra pela parede e desce para o fundo.
 *
 * O VULTO é uma pessoa embrulhada em pano e amarrada com três tiras, parada no líquido: só silhueta, de beira
 * desmanchada, com as dobras do pano mal se vendo. Sem rosto e sem ferida.
 */
import type { Rgb } from '../../../ruido'
import { elipse, type Ponto } from '../formas'
import { ruido } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { clarear, degrau, mistura, pintarTom, puxar } from '../doTubulao/chapa'
import { limitar, quina } from '../doCorpoEmPe/chapaEmPe'
import { silhuetaDoCorpo } from '../doCorpoEmPe/corpo'
import { arcoNaTampa, beiraDoVidro, reflexoDePe } from '../doLaboratorio/vidro'
import { ALTO_DO_VIDRO, ALTURA_DA_TAMPA, escalado, NIVEL, PE_DO_VIDRO, RAIO_DA_TAMPA, RAIO_DO_VIDRO, type Tanque } from './obra'

const FUNDO: Rgb = [0x55, 0x44, 0x68]
const MEIO: Rgb = [0x8c, 0x78, 0xa0]
/** O prato aceso, visto de perto: a cor da luz que o tanque dá. */
export const LAMPADA: Rgb = [0xdc, 0xcd, 0xe4]
const BORRA_DO_FUNDO: Rgb = [0x64, 0x52, 0x74]
/** O embrulho tem de cortar o lilás mesmo de longe: o miolo dele fica perto da metade da luz do líquido. */
const SOMBRA_DO_VULTO: Rgb = [0x46, 0x3a, 0x53]
const PANO: Rgb = [0x74, 0x67, 0x80]
const TIRA: Rgb = [0x4c, 0x40, 0x56]

const R = RAIO_DO_VIDRO

/** Quanto o olhar anda no líquido até a luz do prato cair a um terço (px), e até o próprio líquido tapar o que há atrás. */
const ALCANCE_DA_LAMPADA = 40
const ALCANCE_DO_TURVO = 32

/** A claridade (0 a 1) de quem entra no líquido em (x, y, z) e olha para dentro. */
function claridade(x: number, y: number, z: number, olhar: Olhar): number {
  const meia = Math.sqrt(Math.max(0, R * R - x * x))
  const ateOFundo = Math.max(0, z - PE_DO_VIDRO)
  const ateAtras = Math.max(0, y + meia)
  const anda = olhar === 0 ? ateOFundo : Math.min(ateOFundo, ateAtras)
  // A beira de trás do prato se adivinha, sem linha.
  const noPrato = olhar === 0 ? 1 : degrau(-9, 9, ateAtras - ateOFundo)
  const doMeio = (x * x + (olhar === 0 ? y * y : 0)) / (R * R)
  return 0.03 + 0.8 * Math.exp(-anda / ALCANCE_DA_LAMPADA) * noPrato + 0.16 * (1 - Math.exp(-anda / ALCANCE_DO_TURVO)) + (olhar === 0 ? 0.22 : 0.07) * (1 - doMeio)
}

function corDoLiquido(s: Float32Array, claro: number): void {
  const t = limitar(claro, 0, 1) * 2
  const cor = t < 1 ? mistura(FUNDO, MEIO, t) : mistura(MEIO, LAMPADA, t - 1)
  s[0] = cor[0]
  s[1] = cor[1]
  s[2] = cor[2]
}

/** As nuvens do líquido: o ruído entorta o próprio ruído, e elas sobem em penachos. */
function turvo(volta: number, alto: number): number {
  const tx = ruido(volta * 0.045 + 3, alto * 0.03) * 1.7
  return ruido(volta * 0.055 + tx, alto * 0.026 + tx * 0.6 + 9) + ruido(volta * 0.16 + tx, alto * 0.07) * 0.35
}

// ---------- o vulto ----------

/*
 * Rodada 4 (15/12): o vulto era uma cápsula de beiras paralelas, borrada a ~0,15 casa, e na mesa lia como sujeira no
 * vidro. Agora tem corpo: uma cabeça de ~0,35 casa sobre ombros de ~0,6 casa, que afinam até os pés, e a beira desfaz em
 * ~0,05 casa. Todas as medidas daqui são da tela, em px do protótipo (56 px = 1 casa), medidas dos pés para cima.
 */

/** A meia largura do corpo embrulhado a cada altura, dos pés aos ombros. Acima de OMBRO o ombro arredonda até FIM_DO_OMBRO. */
const CONTORNO: readonly Ponto[] = [[-1, 0], [0.6, 3.4], [3, 5.4], [10, 6.6], [22, 9.2], [34, 12.4], [44, 15.8], [48.5, 17.8], [51, 18.4]]
const OMBRO = 51
const FIM_DO_OMBRO = 59.6
/** A cabeça: o meio (dos pés para cima) e os raios. A largura dá ~0,36 casa; o alto dela fica logo abaixo do nível. */
const CABECA = { h: 65.6, rx: 10, rh: 10.4 } as const
/** Na janela: em que linha da tela ficam os pés (px do meio da pegada). */
const PES = 6
/** Onde a beira desfaz: ±1,4 px dá ~0,05 casa de desfoque (antes eram ~8 px). */
const DESFOQUE = 1.4
/** As três tiras que amarram o pano: a altura e quanto cada uma sobe de um lado ao outro. */
const TIRAS: readonly Ponto[] = [[11, 0.08], [31, -0.12], [46, 0.1]]
/** As três dobras do pano, em diagonal e mais claras que ele: a altura no meio, a inclinação, a largura e o tom. */
const DOBRAS: readonly (readonly [number, number, number, number])[] = [[20, 0.5, 2.8, 0.3], [39.5, -0.46, 2.8, 0.3], [50, 0.36, 2.6, 0.26]]

function meiaLargura(h: number): number {
  if (h <= CONTORNO[0][0] || h >= FIM_DO_OMBRO) return -6
  if (h > OMBRO) {
    // O ombro roliço: um quarto de elipse do mais largo até o pescoço.
    const t = (h - OMBRO) / (FIM_DO_OMBRO - OMBRO)
    return CONTORNO[CONTORNO.length - 1][1] * Math.sqrt(Math.max(0, 1 - t * t))
  }
  let i = 1
  while (CONTORNO[i][0] < h) i += 1
  const [[h0, w0], [h1, w1]] = [CONTORNO[i - 1], CONTORNO[i]]
  const t = (h - h0) / (h1 - h0)
  return w0 + (w1 - w0) * t * t * (3 - 2 * t)
}

/** A distância (px, negativa dentro) à cabeça: uma elipse pouco mais alta que larga. */
function ateACabeca(dx: number, h: number): number {
  return (Math.hypot(dx / CABECA.rx, (h - CABECA.h) / CABECA.rh) - 1) * CABECA.rx
}

/** O corpo pende um pouco, e a cabeça cai para um lado. */
function eixoDoVulto(h: number): number {
  return -2 + 0.05 * h + 2.5 * degrau(54, 70, h)
}

/** Distância à ponta solta de pano que pende do quadril, rente ao corpo, afinando para baixo (não alarga o vulto). */
const PONTA_SOLTA: readonly (readonly [number, number, number])[] = [[11, 38, 2.6], [14.2, 28, 2.2], [15, 19, 1.6], [14, 14, 0.6]]
function ateAPontaSolta(x: number, h: number): number {
  let menor = 1e3
  for (let i = 1; i < PONTA_SOLTA.length; i += 1) {
    const [ax, ah, ar] = PONTA_SOLTA[i - 1]
    const [bx, bh, br] = PONTA_SOLTA[i]
    const [dx, dh] = [bx - ax, bh - ah]
    const t = limitar(((x - ax) * dx + (h - ah) * dh) / (dx * dx + dh * dh), 0, 1)
    menor = Math.min(menor, Math.hypot(x - ax - dx * t, h - ah - dh * t) - ar - (br - ar) * t)
  }
  return menor
}

/** O vulto pela janela da frente: (x, Y) na tela, em px do protótipo. */
function pintarVulto(s: Float32Array, x: number, Y: number): void {
  const h = PES - Y
  if (h < -4 || h > CABECA.h + CABECA.rh + 4 || x < -24 || x > 26) return
  const dx = x - eixoDoVulto(h)
  const largo = meiaLargura(h)
  // O contorno é o corpo junto com a cabeça; o ruído só tremula a beira, sem engordar o desfoque.
  const doCorpo = Math.abs(dx) - largo
  const daCabeca = ateACabeca(dx, h)
  const beira = Math.min(doCorpo, daCabeca) + ruido(h * 0.16, dx < 0 ? 3.1 : 8.7) * 0.8
  const solta = ateAPontaSolta(x, h)
  const corpo = degrau(DESFOQUE, -DESFOQUE, beira)
  const pano = 0.5 * degrau(DESFOQUE, -DESFOQUE, solta)
  const cobre = Math.max(corpo, pano)
  if (cobre <= 0) return
  // Roliço: o meio pega mais claridade que os lados (a cabeça como bola). A luz do prato vem de baixo e lava os pés.
  const naCabeca = daCabeca < doCorpo
  const rolo = corpo <= pano ? 0.4 : naCabeca ? Math.sqrt(Math.max(0, -daCabeca / CABECA.rx)) : Math.sqrt(Math.max(0, 1 - (dx / Math.max(1, largo)) ** 2))
  let tom = 0.1 + 0.2 * rolo + ruido(x * 0.12, h * 0.1) * 0.2
  // As dobras diagonais do pano, um tom acima dele: só no corpo, a cabeça fica lisa (sem rosto).
  if (!naCabeca) for (const [em, sobe, larga, quanto] of DOBRAS) tom += quanto * quina(h - em - dx * sobe, larga)
  puxar(s, mistura(SOMBRA_DO_VULTO, PANO, limitar(tom, 0, 1)), cobre * (0.97 - 0.18 * degrau(16, -4, h)))
  if (!naCabeca) for (const [em, sobe] of TIRAS) puxar(s, TIRA, 0.26 * corpo * quina(h - em - dx * sobe + 0.022 * dx * dx + ruido(dx * 0.2, em) * 1.2, 2.2))
}

/**
 * O vulto visto de cima: a cabeça, logo abaixo da tampa, é uma bola escura de ~0,36 casa, e os ombros, mais fundos, uma
 * oval de ~0,6 casa em volta dela. Escuros o bastante para ler pelo líquido (antes era uma mancha cinza quase sumida).
 */
function pintarVultoDeCima(s: Float32Array, x: number, y: number): void {
  const ombros = (Math.hypot((x - 1) / 17, (y - 9) / 7.6) - 1) * 7.6 + ruido(x * 0.14 + 4, y * 0.14) * 0.9
  const cabeca = (Math.hypot(x - 2, y - 6) - CABECA.rx) + ruido(x * 0.2, y * 0.2 + 7) * 0.6
  // Os ombros estão mais fundos: desfazem um pouco mais e cobrem um pouco menos que a cabeça.
  const deOmbro = 0.8 * degrau(DESFOQUE * 1.4, -DESFOQUE * 1.4, ombros)
  const deCabeca = 0.92 * degrau(DESFOQUE, -DESFOQUE, cabeca)
  const cobre = Math.max(deOmbro, deCabeca)
  if (cobre <= 0) return
  // Uma dobra clara no pano dos ombros, e a cabeça com um fio de luz do lado da janela (de cima à esquerda), sem rosto.
  const dobra = deCabeca > deOmbro ? 0 : 0.3 * quina(x * 0.5 + y - 15, 1.8)
  const luzDaCabeca = deCabeca > deOmbro ? 0.24 * degrau(0.2, 0.9, (-(x - 2) * 0.7 - (y - 6) * 0.7) / CABECA.rx) : 0
  const tom = limitar(0.12 + dobra + luzDaCabeca + ruido(x * 0.2, y * 0.2) * 0.16, 0, 1)
  puxar(s, mistura(SOMBRA_DO_VULTO, PANO, tom), cobre)
}

// ---------- as peças ----------

/** A parede de vidro cheia, na 3/4. `vulto` = há alguém lá dentro. */
export function paredeCheia(q: Tanque, vulto: boolean): PecaNaVista {
  const { k } = q
  return {
    forma: silhuetaDoCorpo(escalado([[R, PE_DO_VIDRO - 1], [R, ALTO_DO_VIDRO]], k), 0, 0, 1),
    mat: q.matLatao,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 66100,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = limitar(X / k, -R, R)
        const naTela = Y / k
        const meia = Math.sqrt(Math.max(0, R * R - x * x))
        // Em que altura da parede da frente o olhar entra.
        const z = Math.min(meia - naTela, ALTO_DO_VIDRO)
        const ang = Math.asin(x / R)
        const nuvem = turvo(ang * R, z)
        corDoLiquido(s, claridade(x, meia, z, 1) + nuvem * 0.28)
        // A borra assentada no prato, em montes baixos.
        puxar(s, BORRA_DO_FUNDO, 0.62 * degrau(13, 1, z - PE_DO_VIDRO - ruido(ang * 3.1, 4.4) * 16))
        if (vulto) pintarVulto(s, x, naTela)
        // Acima do nível o vidro está vazio: um fio claro onde o líquido encosta.
        if (z > NIVEL - 3) {
          puxar(s, FUNDO, 0.55 * degrau(NIVEL - 0.6, NIVEL + 0.6, z))
          puxar(s, LAMPADA, 0.36 * quina(z - NIVEL, 1.1))
        }
        // O anel de cima faz sombra no alto da parede.
        clarear(s, 1 - 0.36 * degrau(ALTO_DO_VIDRO - 14, ALTO_DO_VIDRO - 2, z) - 0.14 * degrau(0.2, 1, x / R))
        beiraDoVidro(s, x / R, 1)
        reflexoDePe(s, ang, (z - PE_DO_VIDRO) / (ALTO_DO_VIDRO - PE_DO_VIDRO), 1)
        // Onde o vidro sai do anel, a luz da lâmpada escapa.
        puxar(s, LAMPADA, 0.7 * quina(z - PE_DO_VIDRO - 1.2, 1.9))
        s[4] = 0.5
      },
    },
  }
}

/** A tampa de vidro com o líquido embaixo dela. */
export function tampaDeVidro(q: Tanque, olhar: Olhar, vulto: boolean): PecaNaVista {
  const { k } = q
  const cy = -olhar * ALTURA_DA_TAMPA
  const noNivel = -olhar * NIVEL
  return {
    forma: elipse(0, cy * k, RAIO_DA_TAMPA * k, RAIO_DA_TAMPA * k),
    mat: q.matLatao,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: 66120,
      textura: (_u, _v, X, Y, _p, s) => {
        const x = X / k
        const y = Y / k - noNivel
        const r = Math.hypot(x, y)
        const [tx, ty] = [x / RAIO_DA_TAMPA, (Y / k - cy) / RAIO_DA_TAMPA]
        const daTampa = Math.hypot(tx, ty)
        if (r > R) {
          // Por cima do líquido, atrás: a parede de dentro do anel.
          pintarTom(q.latao, 0.12 + 0.3 * degrau(-0.5, 0.9, x / R), s)
          clarear(s, 0.86)
        } else {
          corDoLiquido(s, claridade(x, y, NIVEL, olhar) + turvo(x + 40, y + (olhar === 0 ? 0 : 60)) * 0.3)
          if (vulto && olhar === 0) pintarVultoDeCima(s, x, y)
          // O líquido sobe um fio no vidro.
          puxar(s, LAMPADA, 0.3 * quina(r - R + 1.4, 1.2))
        }
        // A sombra do anel, do lado da luz.
        const paraALuz = daTampa > 0.01 ? (-0.79 * tx - 0.61 * ty) / daTampa : 0
        clarear(s, 1 - 0.42 * degrau(0.78, 1, daTampa) * degrau(-0.2, 0.8, paraALuz))
        arcoNaTampa(s, tx, ty, 0.92)
        s[4] = 0.4
      },
    },
  }
}
