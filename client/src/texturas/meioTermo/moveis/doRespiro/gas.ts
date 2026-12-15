/**
 * O GÁS E A BORRA DO RESPIRO (14/12/2026): a baforada que sobe das lâminas e o roxo grosso que escorre delas. A baforada
 * sobe sempre para o alto da tela, seja qual for o giro; a borra é coisa do respiro, e gira com ele.
 *
 * A BAFORADA é uma peça só, sem contorno e meio transparente: a soma de bolas macias que crescem e se desfazem subindo,
 * roídas por um ruído. A cor é a da pintura (roxo-acinzentado), um tom acima do lado da luz.
 */
import { hash, type Rgb } from '../../../ruido'
import type { Ponto3 } from '../doCorpoEmPe/corpo'
import { distanciaDosFios, pintarBorra, pocaDeBorra, type FioDeBorra, type PontoDaBorra } from '../doTubulao/borra'
import { degrau, puxar } from '../doTubulao/chapa'
import type { Caixa as CaixaDaForma, Forma, Ponto } from '../formas'
import { ruido } from '../motor'
import { LUZ, type PecaNaVista } from '../tubosEmDuasVistas'
import type { Obra } from './obra'
import { alturaDaPersiana, type Caixa } from './persiana'

const GAS: Rgb = [0x6a, 0x55, 0x76]
const GAS_NA_LUZ: Rgb = [0x98, 0x84, 0x9e]
const GAS_NA_SOMBRA: Rgb = [0x56, 0x44, 0x64]
/** O mais cheio que ela fica. */
const ALFA = 0.56
/** A meia largura da caixa numa pegada de uma casa: as medidas daqui são ditas nela. */
const MEIA_CAIXA = 26.6

/** Até onde a baforada pode ir, numa pegada de uma casa (px), a partir do meio dela. É fixa: o pino do vapor cai no meio. */
const CAIXA_DA_BAFORADA: CaixaDaForma = [-25.6, -45.6, 25.6, 12]

/** As bolas da baforada, numa pegada de uma casa (px): onde estão, o raio e quanto pesam. Sobem 0,6 casa. */
const BOLAS = [
  { x: -14, y: 1, r: 6.4, peso: 0.95 },
  { x: -4, y: -1, r: 7, peso: 1 },
  { x: 8, y: 0.5, r: 6.6, peso: 1 },
  { x: 16, y: 2, r: 5, peso: 0.7 },
  { x: -11, y: -9, r: 8.6, peso: 0.9 },
  { x: 1, y: -11, r: 9.6, peso: 1 },
  { x: 11, y: -8, r: 7.6, peso: 0.85 },
  { x: -8, y: -19, r: 10.4, peso: 0.95 },
  { x: 6, y: -20, r: 11.4, peso: 1 },
  { x: -2, y: -29, r: 10.4, peso: 0.85 },
  { x: 11, y: -30, r: 8.4, peso: 0.72 },
  { x: -12, y: -28, r: 6.6, peso: 0.6 },
] as const

/** O meio da caixa da baforada na vista de cima: é nele que a 3/4 procura a altura de onde ela sai. */
export function meioDaBaforada(c: Caixa): number {
  return ((CAIXA_DA_BAFORADA[1] + CAIXA_DA_BAFORADA[3]) / 2) * (c.a / MEIA_CAIXA)
}

export function baforadaNaVista(o: Obra, c: Caixa): PecaNaVista {
  const k = c.a / MEIA_CAIXA
  const sai = -o.olhar * alturaDaPersiana(o.d)
  const bolas = BOLAS.map((b, i) => ({
    x: (b.x + (hash(i, o.semente, 691) - 0.5) * 5) * k,
    y: (b.y + (hash(i, o.semente, 692) - 0.5) * 4) * k + sai,
    r: b.r * (1.1 + 0.3 * hash(i, o.semente, 693)) * k,
    peso: b.peso,
  }))
  const [x0, y0, x1, y1] = CAIXA_DA_BAFORADA
  const b: CaixaDaForma = [x0 * k, y0 * k + sai, x1 * k, y1 * k + sai]
  return {
    // A beira é o próprio desfiado da textura; a forma só diz até onde ela pode ir.
    forma: { b, d: (x, y) => Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3]) },
    mat: o.moldura.mat,
    o: {
      bisel: 0,
      contorno: 0,
      metal: 0,
      semente: o.semente + 300,
      textura: (_u, _v, X, Y, peca, s) => {
        let cheio = 0
        let luz = 0
        for (let i = 0; i < bolas.length; i += 1) {
          const q = bolas[i]
          const dx = (X - q.x) / q.r
          const dy = (Y - q.y) / q.r
          const l = dx * dx + dy * dy
          if (l >= 1) continue
          const f = (1 - l) * (1 - l) * q.peso
          cheio += f
          luz += f * (dx * LUZ[0] + dy * LUZ[1])
        }
        if (cheio < 0.02) {
          s[5] = 0
          return
        }
        const fiapo = ruido((X * 0.1) / k + peca.su, (Y * 0.075) / k + peca.sv) + 0.5 * ruido((X * 0.24) / k + peca.sv, (Y * 0.2) / k + 3)
        const lado = luz / cheio + fiapo * 0.5
        for (let i = 0; i < 3; i += 1) s[i] = GAS[i]
        puxar(s, GAS_NA_LUZ, 0.75 * degrau(0.02, 0.42, lado))
        puxar(s, GAS_NA_SOMBRA, 0.7 * degrau(0.02, 0.4, -lado))
        // O ruído só rói onde há gás: na beira da bola ele desenharia um arco.
        s[5] = degrau(0.04, 0.8, cheio + fiapo * 0.6 * degrau(0, 0.4, cheio)) * ALFA
      },
    },
  }
}

const COMO_ESTA = (x: number, y: number): Ponto => [x, y]

/**
 * Um fio que desce pela caixa. Sai da sombra debaixo da lâmina e se perde na poça, em `beira` (contada no rumo em que ele
 * desce): com as duas pontas inteiras, ele pareceria um dente espetado na moldura.
 */
function escorridoNaVista(o: Obra, fios: readonly FioDeBorra[], beira: number): PecaNaVista {
  const { d } = o
  const [paraX, paraY] = o.girado([0, 1, 0])
  const nasce = fios[0].de[0] * paraX + fios[0].de[1] * paraY
  const pontas = fios.flatMap((f) => [f.de, f.ate])
  const folga = 3 * d
  const forma: Forma = {
    b: [Math.min(...pontas.map((p) => p[0])) - folga, Math.min(...pontas.map((p) => p[1])) - folga, Math.max(...pontas.map((p) => p[0])) + folga, Math.max(...pontas.map((p) => p[1])) + folga],
    d: (x, y) => distanciaDosFios(fios, 0.5 * d, x, y),
  }
  const ponto: PontoDaBorra = { dentro: 0, encosta: 0, base: 0.1, onda: 0 }
  const passo = 0.7 * d
  return {
    forma,
    mat: o.moldura.mat,
    o: {
      bisel: 0,
      contorno: 0.1,
      metal: 0,
      semente: o.semente + 320,
      textura: (_u, _v, X, Y, peca, s) => {
        const dentro = -forma.d(X, Y)
        // O fio é fino: conta como se fosse mais fundo, para ter miolo; e cai pouco para os lados, para não virar dente.
        ponto.dentro = dentro * 2.2
        ponto.encosta = (0.55 * (forma.d(X - passo * 0.79, Y - passo * 0.61) + dentro)) / passo
        ponto.onda = ruido((X * 0.2) / d + peca.su, (Y * 0.12) / d)
        pintarBorra(s, ponto, d, 1)
        const desce = X * paraX + Y * paraY
        s[5] = degrau(nasce - 0.6 * d, nasce + 2.4 * d, desce) * (1 - degrau(beira - 0.4 * d, beira + 2.2 * d, desce))
      },
    },
  }
}

/** A poça no pé da caixa (entra antes dela) e os fios que escorrem das lâminas por cima da moldura (entram depois). */
export function borraNaVista(o: Obra, c: Caixa): { readonly poca: PecaNaVista[]; readonly fios: PecaNaVista[] } {
  const k = c.a / MEIA_CAIXA
  const { d } = o
  const z = alturaDaPersiana(d)
  const naTela = (p: Ponto3): Ponto => {
    const [x, y, alto] = o.girado(p)
    return [x, y - o.olhar * alto]
  }
  const sorte = (i: number): number => hash(i, o.semente, 694) - 0.5
  const x1 = (-9 + sorte(1) * 10) * k
  const x2 = (7 + sorte(2) * 10) * k
  const noChao = (x: number, y: number): Ponto => naTela([x, c.b + y * k, 0])
  const poca = pocaDeBorra(
    {
      barrigas: [
        { de: noChao(x1 - 5 * k, 1), ate: noChao(x2 + 6 * k, 1.6), r0: 2.8 * k, r1: 3.6 * k },
        { de: noChao(x1, 2), ate: noChao(x1 - 1.5 * k, 7 + sorte(3) * 3), r0: 3.4 * k, r1: 2.3 * k },
        { de: noChao((x1 + x2) / 2, 2), ate: noChao((x1 + x2) / 2 + sorte(10) * 5 * k, 4.6 + sorte(11) * 3), r0: 3 * k, r1: 3.4 * k },
        { de: noChao(x2, 3), ate: noChao(x2 + 2 * k, 10.4 + sorte(4) * 3), r0: 3.2 * k, r1: 1.7 * k },
      ],
      gotas: [0, 1].map((i) => {
        const [x, y] = noChao((i === 0 ? x1 - 9 * k : (x1 + x2) / 2) + sorte(5 + i) * 4 * k, 8.4 + sorte(7 + i) * 4)
        return { x, y, r: (1.5 - i * 0.4) * k }
      }),
    },
    0,
    0,
    COMO_ESTA,
    1,
    o.moldura.mat,
    () => 0.25,
  )
  // O fio desce da última lâmina, passa por cima da moldura e, se a frente aparece, continua pelo lado da caixa.
  const frente = o.olhar === 1 && Math.round(o.girado([0, 1, 0])[1]) === 1
  const fio = (x: number, sobe: number, r: number): FioDeBorra[] => {
    // Transborda da lâmina, afina descendo quase a prumo e engrossa de novo antes da poça.
    const vira = hash(Math.round(x), o.semente, 695) > 0.5 ? 1 : -1
    const noAlto = (anda: number, falta: number): Ponto => naTela([x + anda * vira * d, c.b - sobe * falta * d, z])
    const passos = [
      { em: noAlto(0.2, 1), r },
      { em: noAlto(0.45, 0.62), r: r * 0.72 },
      { em: noAlto(-0.1, 0.28), r: r * 0.66 },
      { em: noAlto(-0.15, 0), r: r * 0.86 },
      ...(frente ? [{ em: naTela([x, c.b, 0]), r: r * 1.15 }] : []),
      ...(o.olhar === 0 || frente ? [{ em: naTela([x, c.b + 2.6 * d, 0]), r: r * 1.5 }] : []),
    ]
    return passos.slice(1).map((p, i) => ({ de: passos[i].em, ate: p.em, r0: passos[i].r * d, r1: p.r * d }))
  }
  const fios = [fio(x1, 9.4, 1.5), fio(x2, 8, 1.9), fio(x2 + (6 + sorte(9) * 3) * k, 6, 1)]
  // De costas para quem olha, o fio acaba na quina de cima da caixa, e não no chão.
  const [beiraX, beiraY] = naTela([0, c.b, o.olhar === 0 || frente ? 0 : z])
  const [paraX, paraY] = o.girado([0, 1, 0])
  return { poca, fios: fios.map((f) => escorridoNaVista(o, f, beiraX * paraX + beiraY * paraY)) }
}
