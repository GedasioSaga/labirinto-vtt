/**
 * A PARTE PARADA DA BOMBA DE PISTÃO (14/12/2026): a chapa da base, os dois cilindros de latão, o cavalete do balancim, o
 * volante deitado com os seis raios, o manômetro, a alavanca de partida (com o pano amarrado, parada) e a poça roxa
 * que pinga da junta do cilindro da esquerda. Cada grupo sai com o lugar dele, para a ordem de pintura (`emOrdem`).
 */
import type { Rgb } from '../../../ruido'
import { caixa, capsula, elipse, uniao, type Forma, type Ponto } from '../formas'
import { contato, ruido, type MaterialDaPeca, type Sombra } from '../motor'
import { naTela, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, pintarTom, puxar } from '../doTubulao/chapa'
import { noOlhar, sombraDoCorpo, type Ponto3 } from '../doCorpoEmPe/corpo'
import { barraNoAr, bolaDeFerro, sombraDaBarra } from '../doCorpoEmPe/barras'
import { torneado } from '../doTanqueDeVidro/ferragem'
import { caixaNoObjeto, pecaDoSolido } from './solido'
import {
  ALAVANCA,
  BASE,
  CILINDROS,
  comoTanque,
  EIXO,
  GRAUS,
  MANOMETRO,
  noLugar,
  noObjeto,
  paraATela,
  PERFIL_DO_CILINDRO,
  presoAoBalancim,
  RAIO_DO_FLANGE,
  TOMADA_DO_MANOMETRO,
  VOLANTE,
  type Bomba,
  type Posta,
} from './obra'

/** O que vaza da junta: roxo de veneno, no tom mais escuro que ainda não some no piso. */
/** O composto que vazou da junta: violeta apagado (#4a3a55), sem brilho, que some na chapa. */
const VAZAMENTO: Rgb = [0x4a, 0x3a, 0x55]
const MOSTRADOR: Rgb = [0x9e, 0x96, 0x84]
const ZONA_VERMELHA: Rgb = [0x7a, 0x2e, 0x34]
const PONTEIRO: Rgb = [0x2a, 0x26, 0x2e]
/** O trapo: pano cru encardido (o vinho vivo lia como alicate), com manchas de graxa. */
const PANO: Rgb = [0x8a, 0x7a, 0x62]
const PANO_CLARO: Rgb = [0x9c, 0x8c, 0x72]
const GRAXA_NO_PANO: Rgb = [0x5a, 0x4a, 0x48]
const VIDRO_DO_MOSTRADOR: MaterialDaPeca = { classe: 'liso', rgb: MOSTRADOR }
const TECIDO: MaterialDaPeca = { classe: 'liso', rgb: PANO }

/**
 * A poça baixa na chapa, embaixo da junta do cilindro da esquerda (na frente do pé do flange), em px do objeto: o meio e
 * os dois raios (~0,35 x 0,2 casa). Só ela: o fio que descia pela frente da base e a poça no chão liam, de cima, como um
 * risco violeta, o ponto mais saturado da peça.
 */
const POCA_NA_JUNTA = { x: -59, y: 29.5, rx: 9.8, ry: 5.6 } as const
/** O chanfro da chapa da base (0,06 casa) e a fileira de rebites: a que distância da beira e o passo entre eles. */
const CHANFRO = 3.4
const REBITES = { dentro: 6.6, passo: 12.5, raio: 1.75 } as const

/** Quanto do ponto (px do objeto) está na poça: cheia no miolo e sumindo na chapa, com lóbulos moles pelo ângulo. */
function naPoca(ox: number, oy: number): number {
  const { x, y, rx, ry } = POCA_NA_JUNTA
  const [dx, dy] = [(ox - x) / rx, (oy - y) / ry]
  const a = Math.atan2(dy, dx)
  const lobos = 0.16 * ruido(Math.cos(a) * 1.4 + 3, Math.sin(a) * 1.4) + 0.06 * Math.sin(a * 3 + 0.7)
  return degrau(1.05, 0.55, Math.hypot(dx, dy) - lobos)
}

/** O rebite mais perto numa linha de `de` a `ate` (px da tela): a distância ao centro dele, ao longo e de través. */
function rebiteNaLinha(ao: number, atravessa: number, de: number, ate: number): [number, number] {
  const n = Math.max(1, Math.round((ate - de) / REBITES.passo))
  const passo = (ate - de) / n
  const i = Math.max(0, Math.min(n, Math.round((ao - de) / passo)))
  return [ao - (de + i * passo), atravessa]
}

/**
 * A chapa da base: o chanfro claro em cima e à esquerda (escuro do outro lado), a fileira de rebites em volta do tampo, a
 * língua roxa que sai da junta do cilindro da esquerda e o fio que desce dela pela frente da chapa.
 */
function base(q: Bomba, olhar: Olhar): PecaNaVista {
  const { k } = q
  const sol = caixaNoObjeto(paraATela(q), BASE.x0, BASE.x1, BASE.y0, BASE.y1, 0, BASE.alto)
  const [a, b] = [noLugar(q, BASE.x0, BASE.y0, 0), noLugar(q, BASE.x1, BASE.y1, 0)]
  const [sx0, sx1, sy0, sy1] = [Math.min(a[0], b[0]) / k, Math.max(a[0], b[0]) / k, Math.min(a[1], b[1]) / k, Math.max(a[1], b[1]) / k]
  const borda = REBITES.dentro
  return pecaDoSolido(sol, olhar, {
    tons: q.ferro,
    mat: q.matFerro,
    semente: 74000,
    quina: CHANFRO * k,
    ferrugem: 0.6,
    porCima: (s, p, n) => {
      const [ox, oy] = noObjeto(q, p[0] / k, p[1] / k)
      if (n[2] > 0.5) {
        // O chanfro, pelo lado da tela: a luz vem de cima à esquerda, qualquer que seja o giro.
        const [x, y] = [p[0] / k, p[1] / k]
        const [esq, dir, cima, baixo] = [x - sx0, sx1 - x, y - sy0, sy1 - y]
        const claro = Math.max(degrau(CHANFRO, 0.4, esq), degrau(CHANFRO, 0.4, cima))
        const escuro = Math.max(degrau(CHANFRO, 0.4, dir), degrau(CHANFRO, 0.4, baixo))
        puxar(s, q.ferro.faixa, 0.5 * claro * (1 - escuro))
        puxar(s, q.ferro.sombra, 0.5 * escuro)
        puxar(s, q.ferro.sombra, 0.35 * degrau(0.9, 0, Math.abs(Math.min(esq, dir, cima, baixo) - CHANFRO)))
        // Os rebites: cabeça redonda clara em cima à esquerda, com a sombra curta embaixo à direita.
        const linhas: [number, number][] = [
          rebiteNaLinha(x, y - (sy0 + borda), sx0 + borda, sx1 - borda),
          rebiteNaLinha(x, y - (sy1 - borda), sx0 + borda, sx1 - borda),
          rebiteNaLinha(y, x - (sx0 + borda), sy0 + borda, sy1 - borda),
          rebiteNaLinha(y, x - (sx1 - borda), sy0 + borda, sy1 - borda),
        ]
        for (let i = 0; i < 4; i += 1) {
          const [u, v] = i < 2 ? linhas[i] : [linhas[i][1], linhas[i][0]]
          const d = Math.hypot(u, v)
          if (d > REBITES.raio + 1.4) continue
          const sombra = Math.hypot(u - 0.7, v - 0.7)
          if (d > REBITES.raio) {
            puxar(s, q.ferro.sombra, 0.5 * degrau(REBITES.raio + 1.2, REBITES.raio, sombra))
            continue
          }
          pintarTom(q.ferro, 0.48 - (0.42 * (u * 0.62 + v * 0.48)) / REBITES.raio, s)
          break
        }
      }
      // A poça baixa só no tampo da chapa: nada desce pela frente.
      const roxo = n[2] > 0.5 ? naPoca(ox, oy) : 0
      if (roxo > 0.01) puxar(s, VAZAMENTO, 0.85 * roxo)
    },
  })
}

/** Um cilindro de latão em pé, com a tampa, o flange e a gaxeta por onde a haste sai. */
function cilindro(q: Bomba, olhar: Olhar, i: number): PecaNaVista {
  const [x, y] = CILINDROS[i]
  const [cx, cy] = naTela(q.quartos, x * q.k, y * q.k)
  return torneado(comoTanque(q), olhar, 74010 + i, { perfil: PERFIL_DO_CILINDRO, cx, cy, ferrugem: 0.3, projeta: 1.4 })
}

/**
 * O cavalete: duas pernas abertas para os lados e um pouco desencontradas (na 3/4 fazem um V de cabeça para baixo em vez
 * de uma vara só), a travessa e o eixo.
 */
function cavalete(q: Bomba, olhar: Olhar): Posta[] {
  const { k } = q
  // Os pés vão para a direita do eixo e bem abertos: o cilindro da direita fica logo à esquerda do cavalete.
  const pe = (lado: number): Ponto3 => [EIXO.x + 13 + lado * 1, lado * 33, BASE.alto]
  const alto = (lado: number): Ponto3 => [EIXO.x, lado * EIXO.meio, EIXO.z - 3]
  const naPerna = (lado: number, t: number): Ponto3 => {
    const [a, b] = [pe(lado), alto(lado)]
    return noLugar(q, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)
  }
  // Pernas grossas (~0,22 casa) e mais em pé (pés a 33 px do eixo, não 40): finas, na 3/4 sumiam e o balancim parecia uma laje solta no ar.
  const perna = (lado: number): PecaNaVista => barraNoAr(naPerna(lado, 0), naPerna(lado, 1), 6.2 * k, olhar, q.escuro, q.matFerro, { semente: 74020 + lado, claro: 0.5, ferrugem: 0.6 })
  // A travessa passa por cima dos cilindros (a 40 ela cortava o da direita).
  const meioDaPerna = (78 - BASE.alto) / (EIXO.z - 3 - BASE.alto)
  const travessa = barraNoAr(naPerna(-1, meioDaPerna), naPerna(1, meioDaPerna), 2.4 * k, olhar, q.escuro, q.matFerro, { semente: 74023, claro: 0.45, ferrugem: 0.5 })
  const eixo = barraNoAr(noLugar(q, EIXO.x, -EIXO.meio, EIXO.z), noLugar(q, EIXO.x, EIXO.meio, EIXO.z), 3 * k, olhar, q.ferro, q.matFerro, { semente: 74024, claro: 0.7, ferrugem: 0.3 })
  return [
    { pecas: [perna(-1)], x: EIXO.x, y: -24, z: EIXO.z - 3, vez: 0 },
    { pecas: [travessa], x: EIXO.x, y: -1, z: 78, vez: 0 },
    { pecas: [eixo], x: EIXO.x, y: -0.5, z: EIXO.z + 3, vez: 0 },
    { pecas: [perna(1)], x: EIXO.x, y: 24, z: EIXO.z - 3, vez: 0 },
  ]
}

/** O volante deitado: o pé, a árvore, os seis raios, o cubo, o aro e o pino da manivela. */
function volante(q: Bomba, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const { x, y, z, fora, dentro, meiaAltura: m } = VOLANTE
  const [cx, cy] = naTela(q.quartos, x * k, y * k)
  const pe = pecaDoSolido(caixaNoObjeto(paraATela(q), x - 7, x + 7, y - 7, y + 7, BASE.alto, BASE.alto + 6), olhar, { tons: q.escuro, mat: q.matFerro, semente: 74030, quina: 1.1 * k, ferrugem: 0.6 })
  const arvore = barraNoAr(noLugar(q, x, y, BASE.alto + 5), noLugar(q, x, y, z - 4), 3.4 * k, olhar, q.ferro, q.matFerro, { semente: 74031, claro: 0.6, ferrugem: 0.4 })
  const a0 = Math.atan2(VOLANTE.pino[1] - y, VOLANTE.pino[0] - x)
  const raios = Array.from({ length: VOLANTE.raios }, (_, i) => {
    const a = a0 + (i * Math.PI * 2) / VOLANTE.raios
    const [ux, uy] = [Math.cos(a), Math.sin(a)]
    return barraNoAr(noLugar(q, x + ux * 5, y + uy * 5, z), noLugar(q, x + ux * (dentro + 0.8), y + uy * (dentro + 0.8), z), 1.9 * k, olhar, q.ferro, q.matFerro, { semente: 74032 + i, claro: 0.55, ferrugem: 0.5 })
  })
  const cubo = torneado(comoTanque(q), olhar, 74040, {
    perfil: [
      [6.4, z - 5],
      [6.4, z + 5],
      [5, z + 6.4],
      [2.4, z + 6.6],
    ],
    cx,
    cy,
    ferro: true,
    ferrugem: 0.5,
    projeta: 0.8,
  })
  const aro = torneado(comoTanque(q), olhar, 74041, {
    perfil: [
      [fora - 0.8, z - m],
      [fora, z - m + 0.8],
      [fora, z + m - 0.8],
      [fora - 0.8, z + m],
      [dentro + 0.8, z + m],
      [dentro, z + m - 0.8],
      [dentro, z - m],
    ],
    cx,
    cy,
    ferro: true,
    ferrugem: 0.55,
    projeta: 1.2,
    furo: { r: dentro, de: z - m, ate: z + m },
  })
  const [px, py] = VOLANTE.pino
  const topoDoPino = noLugar(q, px, py, z + 7)
  const pino = barraNoAr(noLugar(q, px, py, z + 1), topoDoPino, 2 * k, olhar, q.ferro, q.matFerro, { semente: 74042, claro: 0.7, ferrugem: 0.3 })
  return [pe, arvore, ...raios, cubo, aro, pino, bolaDeFerro(topoDoPino, 2.6 * k, olhar, q.ferro, q.matFerro, 74043)]
}

/** O mostrador do manômetro, virado para cima: o fundo creme velho, a faixa vinho do perigo e o ponteiro. */
function mostrador(q: Bomba, olhar: Olhar): PecaNaVista {
  const { k } = q
  const [x0, y0] = noOlhar(noLugar(q, MANOMETRO.x, MANOMETRO.y, MANOMETRO.z + 0.6), olhar)
  const R = MANOMETRO.r * k
  const angulo = (q.versao === 'parada' ? -150 : 8) * GRAUS
  const [px, py] = naTela(q.quartos, Math.cos(angulo), Math.sin(angulo))
  const [vx, vy] = naTela(q.quartos, Math.cos(-150 * GRAUS) * 0.3, Math.sin(-150 * GRAUS) * 0.3)
  return {
    forma: elipse(x0, y0, R, R),
    mat: VIDRO_DO_MOSTRADOR,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 74050,
      textura: (_u, _v, X, Y, _p, s) => {
        const dx = (X - x0) / R
        const dy = (Y - y0) / R
        const r = Math.hypot(dx, dy)
        for (let c = 0; c < 3; c += 1) s[c] = MOSTRADOR[c]
        clarear(s, 0.9 + 0.12 * degrau(1, 0.2, r))
        // A faixa do perigo, do lado do fim da escala.
        const [ox, oy] = noObjeto(q, dx, dy)
        const a = Math.atan2(oy, ox) / GRAUS
        puxar(s, ZONA_VERMELHA, 0.75 * degrau(18, 26, a) * degrau(80, 72, a) * degrau(0.56, 0.62, r) * degrau(0.84, 0.78, r))
        // O ponteiro: do miolo à ponta, com o rabicho curto do outro lado.
        const t = Math.max(-0.25, Math.min(0.8, dx * px + dy * py))
        const fora = Math.hypot(dx - px * t, dy - py * t)
        puxar(s, PONTEIRO, 0.9 * degrau(0.1, 0.05, fora))
        puxar(s, PONTEIRO, 0.9 * degrau(0.16, 0.1, r))
        // O vidro: o reflexo da janela, pequeno, em cima à esquerda.
        puxar(s, [0xd6, 0xd2, 0xc8], 0.55 * Math.exp(-((dx + 0.38) ** 2 + (dy + 0.42) ** 2) / 0.03))
        puxar(s, [0x5a, 0x52, 0x50], 0.3 * degrau(0.8, 1, r) * degrau(-0.2, 0.6, dx * vx + dy * vy + 0.3))
        assentar(s)
        s[3] = 0
      },
    },
  }
}

/** O manômetro: o cano que vem do cilindro, a caixa de latão no alto de uma haste e o mostrador. */
function manometro(q: Bomba, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const { x, y, z, r } = MANOMETRO
  const [cx, cy] = naTela(q.quartos, x * k, y * k)
  const cano = barraNoAr(noLugar(q, x, y, 18), noLugar(q, TOMADA_DO_MANOMETRO[0], TOMADA_DO_MANOMETRO[1], 18), 1.4 * k, olhar, q.latao, q.matLatao, { semente: 74051, claro: 0.6, ferrugem: 0.3 })
  const caixaDoMostrador = torneado(comoTanque(q), olhar, 74052, {
    perfil: [
      [1.8, BASE.alto],
      [1.8, z - 5],
      [6.6, z - 3.6],
      [7.2, z - 1.4],
      [7.2, z + 0.4],
      [6.2, z + 1],
      [r, z + 1],
    ],
    cx,
    cy,
    ferrugem: 0.3,
    projeta: 0.8,
  })
  return [cano, caixaDoMostrador, mostrador(q, olhar)]
}

/**
 * O trapo amarrado na alavanca (parada: não ligue): o nó apertado no braço, o pano caído uns 0,3 casa, largo, torto e de
 * barra rasgada, e uma ponta solta para o lado. Pano cru encardido com manchas de graxa.
 */
function pano(q: Bomba, olhar: Olhar): PecaNaVista {
  const { k } = q
  const [a, b] = [ALAVANCA.pe, ALAVANCA.ponta]
  const t = 0.72
  const no: Ponto3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  const naTelaDe = (d: Ponto3): Ponto => noOlhar(noLugar(q, no[0] + d[0], no[1] + d[1], no[2] + d[2]), olhar)
  const [nx, ny] = naTelaDe([0, 0, 0])
  // O nó: uma volta apertada em torno do braço da alavanca, comprida no rumo dele. As duas pontas caem dele lado a lado,
  // em fita que afina, uma mais comprida que a outra e abrindo pouco (antes o corpo largo com a ponta de lado lia como
  // um bonequinho creme).
  const [ex, ey] = naTelaDe([(b[0] - a[0]) * 0.06, (b[1] - a[1]) * 0.06, (b[2] - a[2]) * 0.06])
  const no2 = capsula(2 * nx - ex, 2 * ny - ey, ex, ey, 2.7 * k)
  const ponta = (passos: readonly Ponto3[], raios: readonly number[]): Forma => {
    const p = passos.map(naTelaDe)
    return p.slice(1).reduce<Forma>((f, q2, i) => uniao(f, capsula(p[i][0], p[i][1], q2[0], q2[1], raios[i] * k)), elipse(p[0][0], p[0][1], raios[0] * k, raios[0] * k))
  }
  const esquerda = ponta([[-0.8, 0.4, -1], [-2, 1.2, -6.5], [-2.8, 1.8, -12.5]], [2.1, 1.8, 1.4])
  const direita = ponta([[1, 0.6, -1], [2.2, 1.4, -5.5], [3.4, 2, -9.5]], [2, 1.6, 1.3])
  const base = uniao(uniao(no2, esquerda), direita)
  // A barra rasgada: o pano come a beira em dentes moles.
  const forma: Forma = { b: base.b, d: (x, y) => base.d(x, y) + 0.6 * k * ruido((x * 0.9) / k + 3, (y * 0.9) / k) }
  return {
    forma,
    mat: TECIDO,
    o: {
      bisel: 0,
      contorno: 0.3,
      metal: 0,
      semente: 74060,
      projeta: { dist: 0.9 * k, forca: 0.3, suave: 0.6 * k },
      textura: (_u, _v, X, Y, peca, s) => {
        for (let c = 0; c < 3; c += 1) s[c] = PANO[c]
        const luz = (-(X - nx) * 0.79 - (Y - ny) * 0.61) / (4.5 * k)
        puxar(s, PANO_CLARO, 0.3 * degrau(-0.2, 0.9, luz))
        // As dobras: escuras e moles, no rumo em que o pano cai.
        clarear(s, 0.8 + 0.3 * degrau(-0.3, 0.4, ruido(((X - nx) * 0.5) / k + peca.su, ((Y - ny) * 0.16) / k)))
        // A graxa: duas ou três manchas tortas.
        puxar(s, GRAXA_NO_PANO, 0.75 * degrau(0.18, 0.36, ruido(((X - nx) * 0.32) / k + 7, ((Y - ny) * 0.24) / k - 2)))
        assentar(s)
      },
    },
  }
}

/** A alavanca de partida no suporte, com o punho; parada, com o pano amarrado. */
function alavanca(q: Bomba, olhar: Olhar): PecaNaVista[] {
  const { k } = q
  const [a, b] = [ALAVANCA.pe, ALAVANCA.ponta]
  const suporte = pecaDoSolido(caixaNoObjeto(paraATela(q), a[0] - 3, a[0] + 3, a[1] - 3, a[1] + 3, BASE.alto, BASE.alto + 5), olhar, { tons: q.escuro, mat: q.matFerro, semente: 74061, quina: 1 * k, ferrugem: 0.6 })
  const ponta = noLugar(q, b[0], b[1], b[2])
  const braco = barraNoAr(noLugar(q, a[0], a[1], a[2]), ponta, 1.6 * k, olhar, q.ferro, q.matFerro, { semente: 74062, claro: 0.6, ferrugem: 0.4 })
  const punho = bolaDeFerro(ponta, 2.8 * k, olhar, q.escuro, q.matFerro, 74063)
  return q.versao === 'parada' ? [suporte, braco, punho, pano(q, olhar)] : [suporte, braco, punho]
}

/** A parte parada inteira, em grupos com o lugar de cada um. */
export function partesParadas(q: Bomba, olhar: Olhar): Posta[] {
  return [
    { pecas: [base(q, olhar)], x: 0, y: 0, z: -1, vez: 1 },
    ...CILINDROS.map(([x, y], i): Posta => ({ pecas: [cilindro(q, olhar, i)], x, y, z: 71.4, vez: 0 })),
    ...cavalete(q, olhar),
    { pecas: volante(q, olhar), x: VOLANTE.x, y: VOLANTE.y, z: VOLANTE.z + 9, vez: 0 },
    { pecas: manometro(q, olhar), x: MANOMETRO.x, y: MANOMETRO.y, z: MANOMETRO.z + 1, vez: 0 },
    { pecas: alavanca(q, olhar), x: ALAVANCA.ponta[0], y: ALAVANCA.ponta[1], z: ALAVANCA.ponta[2], vez: 0 },
  ]
}

/** As sombras no chão: a da base rente, as dos cilindros, a do volante, a do cavalete e a do balancim. */
export function sombrasDaBomba(q: Bomba): Sombra[] {
  const { k } = q
  const [ax, ay] = naTela(q.quartos, BASE.x0 * k, BASE.y0 * k)
  const [bx, by] = naTela(q.quartos, BASE.x1 * k, BASE.y1 * k)
  const chapa = contato(caixa(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), 1.2 * k), 0.34)
  const cilindros = CILINDROS.map(([x, y]) => {
    const [cx, cy] = naTela(q.quartos, x * k, y * k)
    return sombraDoCorpo(cx, cy, RAIO_DO_FLANGE * k, [22.4 * k, 71.4 * k], 4 * k, 0.26)
  })
  const [fx, fy] = naTela(q.quartos, VOLANTE.x * k, VOLANTE.y * k)
  const roda = sombraDoCorpo(fx, fy, 7 * k, [VOLANTE.fora * k, (VOLANTE.z + VOLANTE.meiaAltura) * k], 4 * k, 0.2)
  const cavalete = sombraDaBarra(noLugar(q, EIXO.x, 0, 0), noLugar(q, EIXO.x, 0, EIXO.z), 8 * k, 0.18)
  const esquerda = presoAoBalancim(q, -60, 0, 0)
  const direita = presoAoBalancim(q, 60, 0, 0)
  const viga = sombraDaBarra(noLugar(q, esquerda[0], 0, esquerda[2]), noLugar(q, direita[0], 0, direita[2]), 5 * k, 0.2)
  return [chapa, ...cilindros, roda, cavalete, viga]
}
