/**
 * ESPANTALHO VISTO DE CIMA (22/12/2026, item 16 do goal, família "Horta e quintal"): o que fica fincado no meio da plantação
 * e do canteiro, com os braços abertos. Esta é a versão DE BRAÇOS DE PANO; as outras três (de braços de palha, com um corvo
 * no ombro e caído) estão em `versoes/espantalhoDeCimaVersoes.ts`. O `espantalho` de antes é visto de frente, em pé.
 *
 * COMO LÊ A 25% DE ZOOM: o disco claro do chapéu com uma barra de cada lado, e a SOMBRA em cruz caída no chão, longe dele.
 * É ela que assusta: de cima, um chapéu com braços podia ser um boneco deitado; a sombra solta diz que está no alto.
 *
 * POR QUE É ASSIM: a sombra é mais comprida do que a altura da ficha pede, de propósito: curta, a cruz ficava embaixo dele.
 * O chapéu fica um pouco fora do meio e torto, com a copa amassada e a fita só aparecendo de um lado. Os braços caem um nada
 * nas pontas, cada um de um jeito, porque é pano pendurado numa vara.
 *
 * O QUE NÃO SERVIU: chapéu de anéis centrados (lia como alvo ou como prato); fiapos em roda na aba (faziam dele um sol).
 *
 * Lugares: `pano` (o casaco) e `madeira` (a vara). A palha, a fita e o remendo são fixos. Cresce por igual com a pegada.
 */
import { hash, passoSuave, type Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { cadeia, elipse, elipseGirada, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type Projecao, type Textura } from './motor'
import { degrausDaLuz, escadaDoPano, PALHA, porFeixe, porTalo, type Escada } from './apoioDaHortaEQuintal'
import { porCorda, porDegrau, tonsDaCerca } from './apoioDasCercas'
import { claridade, liso, luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'

/** A pegada de partida, em px (1,2 x 0,7 casa). */
export const PARTIDA: Ponto = [67.2, 39.2]
/** O escuro levantado: pardo e apagado, que serve ao pano frio e à palha. */
export const ESCURO_DO_ESPANTALHO: Rgb = [0x48, 0x41, 0x3a]
/** A altura dos braços e a do alto do chapéu, em casas: é daqui que sai a cruz no chão. */
export const ALTURA_DOS_BRACOS = 1.22
const ALTURA_DO_CHAPEU = 1.56

const FITA: Escada = [[0x40, 0x32, 0x28], [0x57, 0x44, 0x36], [0x6e, 0x57, 0x45], [0x8a, 0x70, 0x5b]]
const REMENDO: Escada = [[0x52, 0x2e, 0x2d], [0x71, 0x3b, 0x3a], [0x8f, 0x4a, 0x49], [0xa6, 0x62, 0x5c], [0xb9, 0x7c, 0x72]]
const LINHA: Rgb = [0x4c, 0x36, 0x2e]
/** O lado da casa do xadrez do remendo (px). */
const XADREZ = 1.9

const VOLTA = Math.PI * 2

// ---------- o casaco ----------

/** A meia largura do casaco a `u` px do pescoço: o ombro, o braço que afina e o punho que abre um nada. */
const OMBRO = 9.2
const BRACO = 5.3
const PUNHO = 21.6

/** O casaco de braços abertos: uma forma só, do punho de cá ao de lá, com o pano caindo nas pontas. */
function formaDoCasaco(sem: number): Forma {
  const lado = (x: number): number => (x < 0 ? 1 : 2)
  /** O meio do braço desce um nada na ponta, um mais que o outro. */
  const meio = (u: number, l: number): number => (l === 1 ? 1.5 : 0.7) * (u / PUNHO) ** 2 - 0.4
  const meia = (u: number): number => BRACO + (OMBRO - BRACO) * passoSuave(13, 4, u) + 0.7 * passoSuave(PUNHO - 3, PUNHO, u)
  return {
    b: [-PUNHO - 1.2, -OMBRO - 1.4, PUNHO + 1.2, OMBRO + 2.6],
    d(x, y) {
      const l = lado(x)
      const u = Math.abs(x)
      const v = y - meio(u, l)
      const beira = meia(u) + 1.1 * ruido(x * 0.17 + sem, (v > 0 ? 5 : 1) + sem)
      const fim = PUNHO + 1.4 * ruido(v * 0.42 + l * 7, sem) - 0.3
      return Math.max(Math.abs(v) - beira, u - fim)
    },
  }
}

/** O pano vestido na vara: o volume do braço, as pregas que saem do pescoço e as rugas perto do punho. */
export function texDoCasaco(c: ContextoDoMovel, escada: Escada, sem: number): Textura {
  const luz = luzNaCoisa(c.giro, 0)
  const altura = (x: number, y: number): number => {
    const u = Math.abs(x)
    const w = BRACO + (OMBRO - BRACO) * passoSuave(13, 4, u)
    const v = Math.min(0.98, Math.abs(y - 0.3) / (w + 0.6))
    // A vara por baixo levanta um lombo no meio do braço; dali o pano cai para os lados.
    const lombo = 3.6 * Math.sqrt(1 - v * v) + 1.1 * Math.exp(-((y * 0.7) ** 2))
    const rugas = passoSuave(8, 16, u) * 0.72 * Math.sin(u * 1.32 + y * 0.55 * Math.sign(x) + 2.4 * ruido(x * 0.2 + sem, y * 0.24))
    const pregas = passoSuave(18, 7, u) * 0.8 * Math.sin(y * 1.15 + 3 * ruido(x * 0.1, y * 0.1 + sem))
    return lombo + rugas + pregas
  }
  return (_u, _v, x, y, _p, s) => {
    const h = altura(x, y)
    const claro = claridade(luz, (altura(x + 0.4, y) - h) / 0.4, (altura(x, y + 0.4) - h) / 0.4)
    porDegrau(s, escada, 2.75 + 0.82 * degrausDaLuz(claro) + 0.8 * ruido(x * 0.13 + sem, y * 0.13) + 0.35 * ruido(x * 1.1, y * 1.1 + sem))
  }
}

/** O remendo do ombro, costurado com linha clara em pontos largos. */
export function porRemendo(c: ContextoDoMovel, cena: Cena, x: number, y: number, ang: number, a: number): void {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (u: number, v: number): Ponto => [x + u * co - v * si, y + u * si + v * co]
  const forma = poligono([em(-a, -a * 0.82), em(a * 0.9, -a * 0.95), em(a * 1.04, a * 0.78), em(a * 0.1, a), em(-a * 0.94, a * 0.86)])
  const luz = luzNaCoisa(c.giro, 0)
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const [dx, dy] = [px - x, py - y]
    // Xadrez miúdo: liso, a mancha vermelha lia como sangue.
    const casa = Math.floor((dx * co + dy * si) / XADREZ + 40) + Math.floor((dy * co - dx * si) / XADREZ + 40)
    porDegrau(s, REMENDO, 2.6 + (casa % 2 === 0 ? 0.55 : -0.45) + 0.8 * ((dx * luz[0] + dy * luz[1]) / a) + 0.8 * ruido(px * 0.5 + 9, py * 0.5))
  }
  cena.partes.push(c.peca(forma, liso(REMENDO[2]), { bisel: 0.5, contorno: 0.16, projeta: { dist: 0.7, forca: 0.34, suave: 0.5 }, semente: 21, textura }))
  // Um ponto escuro de cada lado, mordendo a beira: claros, faziam do remendo uma bandeira, depois uma flor.
  const lados: readonly (readonly [Ponto, Ponto])[] = [[[-a, -a * 0.82], [a * 0.9, -a * 0.95]], [[a * 0.9, -a * 0.95], [a * 1.04, a * 0.78]], [[a * 1.04, a * 0.78], [-a * 0.94, a * 0.86]], [[-a * 0.94, a * 0.86], [-a, -a * 0.82]]]
  lados.forEach(([de, ate], l) => {
    const [nx, ny] = [(ate[1] - de[1]) / a / 2, (de[0] - ate[0]) / a / 2]
    const t = 0.32 + 0.36 * hash(l, 1, 771)
    const [u, v] = [de[0] + (ate[0] - de[0]) * t, de[1] + (ate[1] - de[1]) * t]
    cena.partes.push(c.peca(cadeia([em(u - nx * 0.5, v - ny * 0.5), em(u + nx * 0.8, v + ny * 0.8)], 0.4), liso(LINHA), { bisel: 0, contorno: 0, alfa: 0.7, semente: 22 }))
  })
}

// ---------- a mão de palha ----------

/** Onde a palha é amarrada na vara, onde ela acaba e onde a vara aparece (px do pescoço). */
const AMARRA = 24.3
const PONTA = 33
const FIM_DA_VARA = 29.6

/** A mão de um lado (-1 ou 1): o feixe aberto em leque, a vara saindo do pano por cima dele e a corda. */
function porMao(c: ContextoDoMovel, cena: Cena, lado: -1 | 1, sem: number): Forma {
  const cai = lado === -1 ? 1.1 : 0.4
  const palha = porFeixe(c, cena, { de: [lado * (AMARRA - 1.6), cai], ate: [lado * PONTA, cai + (lado === -1 ? 1.4 : -0.6)], pe: 2.5, ponta: 6.6, sem, tom: 3.7, desigual: 0.44 }, { projeta: { dist: 1, forca: 0.3, suave: 0.8 } })
  // A palha que ficou para dentro da manga e escapa pelo punho.
  porFeixe(c, cena, { de: [lado * (PUNHO - 3), cai - 1], ate: [lado * (PUNHO + 3.4), cai - 3.2], pe: 1.5, ponta: 2.4, sem: sem + 5, tom: 3.1 })
  porFeixe(c, cena, { de: [lado * (PUNHO - 3), cai + 1.4], ate: [lado * (PUNHO + 3), cai + 4], pe: 1.4, ponta: 2.2, sem: sem + 6, tom: 2.7 })
  return palha
}

/** A vara atravessada: aparece entre o pano e a palha, e a ponta dela sai do meio do feixe. */
function porVara(c: ContextoDoMovel, cena: Cena, sem: number): void {
  const { escada } = tonsDaCerca(c.m.madeira)
  porTalo(c, cena, { pontos: [[-FIM_DA_VARA, 1.2], [0, -0.2], [FIM_DA_VARA + 0.6, 0.3]], r: 1.75, rDaPonta: 1.55, escada, tom: 2.5, sem }, { contorno: 0.24, projeta: { dist: 1.1, forca: 0.44, suave: 0.6 } })
  for (const lado of [-1, 1] as const) {
    const y = lado === -1 ? 1.1 : 0.3
    for (let i = 0; i < 2; i += 1) {
      const x = lado * (AMARRA + i * 1.7)
      porCorda(c, cena, [[x - 0.4, y - 3.1], [x + 0.2, y], [x + 0.5, y + 3.1]], 0.85, Math.PI / 2, i)
    }
  }
}

// ---------- o chapéu ----------

export interface Chapeu {
  readonly x: number
  readonly y: number
  /** O raio da aba (px). */
  readonly r: number
  readonly giro: number
  readonly sem: number
  /** Quanto ele pende (0 = na cabeça; 1 = largado de lado no chão). */
  readonly pende?: number
}

/** A aba de palha trançada, torta e desfiada, a fita, e a copa amassada, mais clara. Devolve a forma da aba, para a sombra. */
export function porChapeu(c: ContextoDoMovel, cena: Cena, q: Chapeu, projeta: Projecao): Forma {
  const { x: x0, y: y0, r, giro, sem } = q
  const pende = q.pende ?? 0
  const luz = luzNaCoisa(c.giro, 0)
  const PASSOS = 96
  // A aba: oval, ondulada, com uma falha de um lado e fiapos na beira.
  const falha = giro + 0.9
  const beira = Float32Array.from({ length: PASSOS + 1 }, (_v, i) => {
    const a = ((i % PASSOS) / PASSOS) * VOLTA
    let daFalha = a - falha
    daFalha -= Math.round(daFalha / VOLTA) * VOLTA
    return r * (1 + 0.035 * Math.cos(2 * (a - giro)) + 0.09 * ruido(Math.cos(a) * 1.7 + sem, Math.sin(a) * 1.7) - 0.13 * Math.exp(-((daFalha / 0.16) ** 2))) + 0.55 * (hash(i % PASSOS, sem, 772) - 0.5)
  })
  const aba: Forma = {
    b: [x0 - r * 1.1, y0 - r * 1.1, x0 + r * 1.1, y0 + r * 1.1],
    d(x, y) {
      const [dx, dy] = [x - x0, y - y0]
      const h = Math.sqrt(dx * dx + dy * dy)
      if (h < r * 0.7) return h - r * 0.8
      const a = Math.atan2(dy, dx)
      const t = (a < 0 ? a / VOLTA + 1 : a / VOLTA) * PASSOS
      const i = Math.min(PASSOS - 1, Math.floor(t))
      return h - beira[i] - (beira[i + 1] - beira[i]) * (t - i)
    },
  }
  // A aba cai na frente e atrás e levanta dos lados, como a de um chapéu velho.
  const alturaDaAba = (x: number, y: number): number => {
    const [dx, dy] = [(x - x0) / r, (y - y0) / r]
    const h2 = dx * dx + dy * dy
    const [ao, de] = [dx * Math.cos(giro) + dy * Math.sin(giro), dy * Math.cos(giro) - dx * Math.sin(giro)]
    return r * (-0.24 * h2 + 0.26 * (ao * ao - de * de) * h2)
  }
  const texDaAba: Textura = (_u, _v, x, y, _p, s, escala) => {
    const [dx, dy] = [x - x0, y - y0]
    const h = Math.sqrt(dx * dx + dy * dy)
    const a = Math.atan2(dy, dx)
    const alto = alturaDaAba(x, y)
    const claro = claridade(luz, (alturaDaAba(x + 0.4, y) - alto) / 0.4, (alturaDaAba(x, y + 0.4) - alto) / 0.4)
    // A trança vai em volta, em carreiras de 2,1 px que nunca fecham (é uma espiral), e cada ponto dela pega a luz sozinho.
    const carreira = (h + (a / VOLTA) * 2.1 + 0.9 * ruido(dx * 0.12 + sem, dy * 0.12)) / 2.1
    const naCarreira = Math.abs(carreira - Math.floor(carreira) - 0.5) * 2
    const ponto = Math.floor((a * h) / 2.6 + Math.floor(carreira) * 0.5)
    const miudo = escala < 1.5 ? 0.6 : 1
    let tom = 3.35 + 1.05 * degrausDaLuz(claro) + 1.1 * ruido(dx * 0.11 + sem * 3, dy * 0.11) + miudo * (0.75 * (hash(ponto, Math.floor(carreira), 773) - 0.5) - 0.75 * passoSuave(0.6, 1, naCarreira))
    tom -= 0.8 * passoSuave(r * 0.9, r * 1.02, h)
    porDegrau(s, PALHA, tom)
  }
  cena.partes.push(c.peca(aba, liso(PALHA[4]), { bisel: 0, contorno: 0.14, projeta, semente: sem % 97, textura: texDaAba }))
  // Os fiapos soltos: dois juntos na falha e um ou outro longe. Em roda, faziam do chapéu um sol.
  for (const [i, onde] of [0.72, 1.02, 3.3, 3.46, 5.1].entries()) {
    const a = giro + onde + 0.2 * hash(i, sem, 774)
    const [co, si] = [Math.cos(a), Math.sin(a)]
    const vira = (hash(i, sem, 775) - 0.5) * 3.4
    const ate = 1 + 1.3 * hash(i, sem, 776)
    const noFiapo = (longe: number, lado: number): Ponto => [x0 + co * longe - si * lado, y0 + si * longe + co * lado]
    const fiapo = cadeia([noFiapo(r * 0.92, 0), noFiapo(r + ate * 0.5, vira * 0.4), noFiapo(r + ate * 0.8, vira)], 0.42)
    cena.partes.push(c.peca(fiapo, liso(PALHA[4]), { bisel: 0, contorno: 0, semente: 31 + i }))
  }
  // A copa fica fora do meio: para trás, ou para o lado em que o chapéu caiu.
  const [mx, my] = [x0 + Math.cos(giro + 2.4) * r * (0.07 + 0.2 * pende), y0 + Math.sin(giro + 2.4) * r * (0.07 + 0.2 * pende)]
  const [ra, rb] = [r * 0.55, r * 0.49]
  const daCopa = (k: number, sai = 0): Forma => elipseGirada(mx + Math.cos(giro + 0.6) * sai, my + Math.sin(giro + 0.6) * sai, ra * k, rb * k, giro)
  const texDaFita: Textura = (_u, _v, x, y, _p, s) => {
    const paraALuz = ((x - mx) * luz[0] + (y - my) * luz[1]) / ra
    porDegrau(s, FITA, 1.7 + 1.5 * paraALuz + 0.8 * ruido(x * 0.5 + sem, y * 0.5))
  }
  // A ponta da fita, solta em cima da aba.
  const p = giro + 0.25
  const [fx, fy] = [Math.cos(p), Math.sin(p)]
  const naFita = (ao: number, de: number): Ponto => [mx + fx * ao - fy * de, my + fy * ao + fx * de]
  const pontaDaFita = poligono([naFita(ra * 0.9, -1.2), naFita(r * 0.84, 0.1), naFita(r * 0.8, 1.4), naFita(r * 0.9, 2.6), naFita(ra * 0.9, 1.7)])
  cena.partes.push(c.peca(pontaDaFita, liso(FITA[2]), { bisel: 0.5, contorno: 0.16, projeta: { dist: 0.8, forca: 0.36, suave: 0.6 }, semente: 24 }))
  cena.partes.push(c.peca(daCopa(1.13, 0.3), liso(FITA[2]), { bisel: 0, contorno: 0.16, projeta: { dist: 2.6, forca: 0.4, suave: 1.4 }, semente: 25, textura: texDaFita }))
  // A copa: o alto liso, a beira que cai e o amassado de quem a pegava com os dedos.
  const alturaDaCopa = (x: number, y: number): number => {
    const [dx, dy] = [x - mx, y - my]
    const [ao, de] = [(dx * Math.cos(giro) + dy * Math.sin(giro)) / ra, (dy * Math.cos(giro) - dx * Math.sin(giro)) / rb]
    const h2 = ao * ao + de * de
    const vinco = Math.exp(-((de / 0.2) ** 2)) * passoSuave(0.95, 0.2, Math.abs(ao + 0.12))
    return r * (0.44 * Math.sqrt(Math.max(0, 1 - h2 * h2 * 0.98)) - 0.13 * vinco)
  }
  const texDaCopa: Textura = (_u, _v, x, y, _p, s, escala) => {
    const alto = alturaDaCopa(x, y)
    const claro = claridade(luz, (alturaDaCopa(x + 0.4, y) - alto) / 0.4, (alturaDaCopa(x, y + 0.4) - alto) / 0.4)
    const h = Math.hypot(x - mx, y - my)
    const carreira = (h + (Math.atan2(y - my, x - mx) / VOLTA) * 2.1) / 2.1
    const naCarreira = Math.abs(carreira - Math.floor(carreira) - 0.5) * 2
    porDegrau(s, PALHA, 4.15 + 0.95 * degrausDaLuz(claro) + 0.9 * ruido(x * 0.2 + sem, y * 0.2) - (escala < 1.5 ? 0.25 : 0.5) * passoSuave(0.62, 1, naCarreira))
  }
  cena.partes.push(c.peca(daCopa(1), liso(PALHA[4]), { bisel: 0, contorno: 0.12, projeta: { dist: 0.6, forca: 0.3, suave: 0.6 }, semente: 26, textura: texDaCopa }))
  return aba
}

// ---------- de pé ----------

/** A cruz no chão: o corpo arrastado do pé até o ombro, os braços e o chapéu soltos no alto. */
export function sombraEmCruz(c: ContextoDoMovel, cena: Cena, bracos: readonly Forma[], chapeu: Forma): void {
  const corpo = elipse(0, 0, 6.4, 5.6)
  cena.sombras.push(contato(elipse(0, 1, 4, 3.4), 0.34), { forma: corpo, z: ALTURA_DO_CHAPEU * c.g, forca: 0.3, suave: 1.8 })
  for (const forma of bracos) cena.sombras.push({ forma, z: ALTURA_DOS_BRACOS * c.g, solta: true, forca: 0.32, suave: 1.7 })
  cena.sombras.push({ forma: chapeu, z: ALTURA_DO_CHAPEU * c.g, solta: true, forca: 0.32, suave: 2 })
}

/** O casaco de pé com o chapéu: a versão de pano e a do corvo. */
export function porDePano(c: ContextoDoMovel, cena: Cena): void {
  cena.corDoPiso = ESCURO_DO_ESPANTALHO
  const maos = [porMao(c, cena, -1, 41), porMao(c, cena, 1, 52)]
  porVara(c, cena, 7)
  const casaco = formaDoCasaco(3)
  const escada = escadaDoPano(c.m.pano.rgb)
  cena.partes.push(c.peca(casaco, liso(escada[3]), { bisel: 0, contorno: 0.16, projeta: { dist: 1.8, forca: 0.44, suave: 1 }, semente: 3, textura: texDoCasaco(c, escada, 3) }))
  porRemendo(c, cena, 16.8, 0.1, 0.2, 3.8)
  const aba = porChapeu(c, cena, { x: -0.6, y: -0.8, r: 12.7, giro: 0.5, sem: 13 }, { dist: 3.4, forca: 0.5, suave: 2 })
  sombraEmCruz(c, cena, [casaco, ...maos], aba)
}

export const montarEspantalhoDeCima: MontarMovel = (c, cena) => {
  noTamanho(c, cena, PARTIDA, (nela) => porDePano(c, nela))
}
