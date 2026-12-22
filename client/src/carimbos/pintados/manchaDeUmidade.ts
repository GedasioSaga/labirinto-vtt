/**
 * MANCHA DE UMIDADE E MOFO (22/12/2026): a água que subiu pelo piso, secou e deixou a marca. Vai no canto, no pé da
 * parede, embaixo do que pinga e no caminho mais pisado. As irmãs: a escura (para o piso escuro, onde a marrom some), o
 * chão ainda molhado, com limo na beira, e o mofo.
 *
 * Como lê a 25% de zoom: uma nódoa mais escura que o piso, de beira em lóbulos, com o meio mais claro e pingos em volta.
 * O mofo lê como placas verde-oliva de miolo preto.
 *
 * É transparente (de 30 a 45%): a junta do piso tem de aparecer por baixo, senão ela vira tapete. Quem diz "água que
 * secou" é a MARÉ: a linha escura bem na beira, onde a sujeira parou, outra mais velha por dentro, falhada, e um halo
 * pálido por fora. Um lado fica carregado e o outro quase some. Tentado e largado: mancha chapada com contorno por igual
 * (lia como adesivo), dois lóbulos iguais em cima (coração), brilho branco em volta do molhado (gelatina) e limo em
 * placas lisas (camuflagem).
 *
 * Os oito desenhos: com ilhas claras (0 e 5), redonda (1), compridas de corredor (2 e 6), salpicadas (3 e 7) e em
 * cotovelo (4).
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { elipseGirada, type Forma } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, Textura } from '../../texturas/meioTermo/moveis/motor'
import { barriga, caixaDe, emGrade, folha, graoEm, juntos, noGiro, paraFora, salto, vai, type Disco } from './_chaoSujo'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { espalharPunhado } from './_punhado'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.9
const MEIO = (CASAS * 56) / 2
/** Quanto do quadro os lóbulos usam: o halo em volta deles também tem de caber. */
const CABE = 0.92
/** O tom para onde o motor puxa o que ficaria preto demais: o do piso escurecido. */
const PISO: Rgb = [0x45, 0x43, 0x40]

interface Nodoa {
  readonly lobulos: readonly Disco[]
  /** Onde o piso ficou limpo no meio da mancha. */
  readonly ilhas: readonly Disco[]
  /** Quantos pingos em volta, e em quantos ninhos. */
  readonly pingos: number
  readonly ninhos: number
}

const NODOAS: readonly Nodoa[] = [
  { lobulos: [[-0.5, 0.12, 0.22], [-0.14, -0.08, 0.31], [0.26, 0.08, 0.28], [0.6, -0.1, 0.15], [0.1, 0.36, 0.18], [-0.36, -0.34, 0.13]], ilhas: [[-0.1, -0.06, 0.13], [0.3, 0.1, 0.1], [-0.48, 0.12, 0.07], [0.08, 0.32, 0.06]], pingos: 18, ninhos: 4 },
  { lobulos: [[0, 0, 0.52], [0.22, 0.2, 0.28], [-0.26, 0.16, 0.28], [0.04, -0.28, 0.3], [-0.2, -0.2, 0.28]], ilhas: [[-0.16, -0.06, 0.15], [0.14, 0.1, 0.12], [0.02, -0.28, 0.07]], pingos: 12, ninhos: 3 },
  { lobulos: [[-0.72, 0.05, 0.1], [-0.46, -0.04, 0.18], [-0.16, 0.05, 0.21], [0.14, -0.02, 0.18], [0.4, 0.07, 0.17], [0.7, -0.02, 0.11]], ilhas: [[-0.14, 0.05, 0.1], [0.42, 0.06, 0.07]], pingos: 16, ninhos: 5 },
  { lobulos: [[-0.3, 0.1, 0.24], [-0.02, -0.08, 0.2], [0.18, 0.12, 0.11]], ilhas: [[-0.28, 0.06, 0.08]], pingos: 46, ninhos: 8 },
  { lobulos: [[-0.42, -0.38, 0.19], [-0.42, 0.0, 0.23], [-0.14, 0.28, 0.25], [0.26, 0.34, 0.19], [0.54, 0.18, 0.12]], ilhas: [[-0.4, 0.02, 0.1], [-0.02, 0.32, 0.11]], pingos: 18, ninhos: 4 },
  { lobulos: [[-0.3, -0.16, 0.33], [0.28, 0.22, 0.28], [0.02, 0.08, 0.18], [0.1, -0.4, 0.1]], ilhas: [[-0.32, -0.14, 0.15], [0.3, 0.22, 0.1]], pingos: 16, ninhos: 4 },
  { lobulos: [[-0.68, -0.08, 0.12], [-0.4, 0.02, 0.18], [-0.1, -0.05, 0.16], [0.18, 0.04, 0.2], [0.46, -0.02, 0.15], [0.7, 0.08, 0.09], [0.2, 0.28, 0.11]], ilhas: [[-0.4, 0.03, 0.08], [0.2, 0.05, 0.1]], pingos: 16, ninhos: 4 },
  { lobulos: [[-0.34, -0.24, 0.19], [0.18, 0.06, 0.22], [-0.2, 0.36, 0.13], [0.42, -0.36, 0.08]], ilhas: [[0.2, 0.06, 0.09]], pingos: 40, ninhos: 7 },
]

interface Tinta {
  readonly miolo: Rgb
  readonly beira: Rgb
  readonly halo: Rgb
  readonly forca: number
}

interface Geometria {
  /** A mancha, a mais larga e pálida em volta dela, a mais velha dentro dela, e o piso que ficou limpo. */
  readonly corpo: Forma
  readonly larga: Forma
  readonly velha: Forma
  readonly limpo: Forma
  readonly onde: number
}

function medir(c: ContextoDoCarimbo, n: Nodoa): Geometria {
  const lobulos = noGiro(n.lobulos, c.giro, MEIO * CABE)
  const s = salto(c.semente, 1)
  const deLobulos = juntos(lobulos, 9)
  const deIlhas = juntos(noGiro(n.ilhas, c.giro, MEIO * CABE), 5)
  const torto = (campo: (x: number, y: number) => number, x: number, y: number, quanto: number, k: number): number =>
    campo(x + vai(x, y, 13, s + k) * quanto, y + vai(x, y, 13, s + k + 14) * quanto)
  const caixa = caixaDe(lobulos, 15)
  // Duas ordens de barriga: as grandes fazem a mancha, as pequenas mordem a beira delas.
  const beira = (x: number, y: number, k: number): number => barriga(x, y, 12, s + k) * 5.5 + barriga(x, y, 5, s + k + 2) * 2 + vai(x, y, 2.6, s + k + 4) * 0.5
  return {
    corpo: emGrade(caixa, 1, (x, y) => torto(deLobulos, x, y, 4, 3) + 1.5 - beira(x, y, 5)),
    larga: emGrade(caixa, 1, (x, y) => torto(deLobulos, x, y, 6, 43) - 2.5 - barriga(x, y, 15, s + 47) * 7 - barriga(x, y, 6, s + 49) * 1.6),
    velha: emGrade(caixa, 1, (x, y) => torto(deLobulos, x, y, 7, 63) + 13 - beira(x, y, 65) * 1.3),
    limpo: emGrade(caixa, 1, (x, y) => torto(deIlhas, x, y, 5, 23) - 1 + barriga(x, y, 8, s + 13) * 4 + vai(x, y, 3, s + 19) * 1.4),
    onde: s,
  }
}

/** A linha que a água deixa onde parou: firme na beira, some para dentro. */
function linhaDaMare(t: number, largura: number): number {
  return t < 0 ? 0 : passoSuave(largura, 0.3, t)
}

function porMancha(c: ContextoDoCarimbo, cena: Cena, tinta: Tinta, g: Geometria): void {
  const s = g.onde
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const d = g.corpo.d(x, y)
    // A mancha nunca seca por igual: um lado fica carregado e o outro quase some, com a beira junto.
    const lado = 1 + 0.5 * vai(x, y, 36, s + 81)
    const nuvem = vai(x, y, 13, s + 31) * 0.6 + vai(x, y, 5, s + 33) * 0.4
    const poro = graoEm(x, y, 2.2, 600 + c.semente, 0.04 + 0.3 * Math.max(0, nuvem))
    const dLarga = Math.min(g.larga.d(x, y), d + 2)
    const palida = (0.12 + 0.04 * nuvem + 0.09 * linhaDaMare(-dLarga, 2)) * passoSuave(0.5, -0.5, dLarga) * lado
    const firme = passoSuave(0.5, -0.5, d)
    const falha = passoSuave(-0.35, 0.25, vai(x, y, 17, s + 41))
    const mare = linhaDaMare(-d, 3.4) * (0.35 + 0.65 * passoSuave(-0.5, 0.2, vai(x, y, 15, s + 83)))
    const larga = passoSuave(15, 0, -d)
    const dVelha = g.velha.d(x, y)
    const mareVelha = linhaDaMare(-dVelha, 3) * falha
    const limpa = passoSuave(1, -3, g.limpo.d(x, y))
    const naIlha = passoSuave(2.2, 0.2, Math.abs(g.limpo.d(x, y))) * falha
    const cheia = ((0.2 + larga * 0.1 + nuvem * 0.09 + poro * 0.12) * lado + mare * 0.2 + passoSuave(0.5, -0.5, dVelha) * 0.05 + mareVelha * 0.1 + naIlha * 0.05) * (1 - limpa * 0.78)
    const forca = palida + (Math.max(palida, cheia) - palida) * firme
    const k = Math.min(1, mare + mareVelha * 0.8 + poro * 0.6) * firme
    for (let i = 0; i < 3; i += 1) q[i] = tinta.halo[i] + (tinta.miolo[i] + (tinta.beira[i] - tinta.miolo[i]) * k - tinta.halo[i]) * firme
    q[5] = Math.max(0, forca) * tinta.forca
  }
  cena.partes.push(c.peca(g.larga, { classe: 'liso', rgb: tinta.miolo }, { bisel: 0, contorno: 0, semente: 1, textura, suave: 3 }))
}

function porPingos(c: ContextoDoCarimbo, cena: Cena, n: Nodoa, tinta: Tinta, g: Geometria): void {
  const sorte = sorteioDaPeca(c.semente, 5200)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const pingos = espalharPunhado({
    quantos: n.pingos,
    ninhos: n.ninhos,
    alcance: 10,
    semente: 5210 + c.semente,
    raioMenor: 0.6,
    raioMaior: 3.2,
    vao: 0.9,
    limite: MEIO * 0.95,
    lugar: (a, b) => {
      const rumo = b * VOLTA
      const [x, y] = [Math.cos(rumo) * MEIO * (0.5 + 0.36 * a), Math.sin(rumo) * MEIO * (0.32 + 0.36 * a)]
      return [x * co - y * si, x * si + y * co]
    },
  })
  for (const { x, y, raio, numero } of pingos) {
    if (g.corpo.d(x, y) < raio + 0.8) continue
    cena.partes.push(c.peca(elipseGirada(x, y, raio * (1 + 0.4 * sorte(numero, 1)), raio, sorte(numero, 2) * VOLTA), { classe: 'liso', rgb: misturar(tinta.miolo, tinta.beira, 0.5) }, { bisel: 0, contorno: 0.24, alfa: (0.22 + 0.2 * sorte(numero, 3)) * tinta.forca, semente: 50 + numero }))
  }
}

function manchada(id: string, nome: string, tinta: Tinta): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const n = NODOAS[c.semente % NODOAS.length]
    const g = medir(c, n)
    cena.corDoPiso = PISO
    porMancha(c, cena, tinta, g)
    porPingos(c, cena, n, tinta, g)
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
}

// ---------- molhado ----------

const AGUA = rgb('#3f483c')
const LIMO = rgb('#566838')
const CEU = rgb('#dfe6d6')

function molhada(c: ContextoDoCarimbo, cena: Cena): void {
  const n = NODOAS[c.semente % NODOAS.length]
  const g = medir(c, n)
  const s = g.onde
  cena.corDoPiso = PISO
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const d = g.corpo.d(x, y)
    const t = -d
    const nuvem = vai(x, y, 13, s + 31) * 0.7 + vai(x, y, 5, s + 33) * 0.3
    const limpa = passoSuave(1, -3, g.limpo.d(x, y))
    const filme = passoSuave(0.6, -0.6, d) * (1 - limpa * 0.7)
    // O limo não é tinta: são grãos de verde que se juntam na beira do molhado e em ninhos.
    const ninho = passoSuave(-0.5, 0.9, vai(x, y, 9, s + 71) * 0.9 + 0.75 * passoSuave(8, 0.5, Math.abs(t - 1)) - 0.35)
    const grao = Math.max(graoEm(x, y, 2.1, 610 + c.semente, 0.7 * ninho), graoEm(x + 9, y, 3.3, 615 + c.semente, 0.5 * ninho * ninho)) * passoSuave(3.5, 0, d)
    const tapete = passoSuave(0.35, 1, ninho) * filme
    const [gx, gy] = paraFora(g.corpo, x, y)
    const ceu = passoSuave(0.62, 0.95, gx * LUZ_X + gy * LUZ_Y) * passoSuave(1.3, 0.3, Math.abs(t - 4 - nuvem * 2)) * passoSuave(0.2, 0.5, vai(x, y, 8, s + 77)) * filme
    const verde = Math.min(1, tapete * 0.7 + grao)
    for (let i = 0; i < 3; i += 1) {
      const base = AGUA[i] + (LIMO[i] - AGUA[i]) * verde
      q[i] = base + (CEU[i] - base) * ceu * 0.5
    }
    q[3] += (grao - 0.4) * 0.18 * ninho
    q[5] = Math.max(0.09 * passoSuave(0.5, -0.5, g.larga.d(x, y)) * (1 + 0.6 * nuvem), filme * (0.31 + nuvem * 0.07 + tapete * 0.14), grao * 0.62)
  }
  cena.partes.push(c.peca(g.larga, { classe: 'liso', rgb: AGUA }, { bisel: 0, contorno: 0, semente: 1, textura, suave: 3 }))
  porPingos(c, cena, n, { miolo: AGUA, beira: LIMO, halo: AGUA, forca: 1.1 }, g)
}

// ---------- mofo ----------

const MOFO = rgb('#6f7d4b')
const MOFO_CLARO = rgb('#869362')
const MOFO_ESCURO = rgb('#3f4830')
const PRETO_DO_MOFO = rgb('#2f3228')

function mofada(c: ContextoDoCarimbo, cena: Cena): void {
  const n = NODOAS[c.semente % NODOAS.length]
  const lobulos = noGiro(n.lobulos, c.giro, MEIO * CABE)
  cena.corDoPiso = MOFO_ESCURO
  // As colônias: redondas, de tamanhos bem diferentes, as maiores no meio dos lóbulos.
  const colonias = espalharPunhado({
    quantos: 40,
    ninhos: lobulos.length + 1,
    alcance: 19,
    semente: 5410 + c.semente,
    raioMenor: 1.2,
    raioMaior: 13,
    vao: -4,
    limite: MEIO * 0.94,
    lugar: (a) => {
      const l = lobulos[Math.min(lobulos.length - 1, Math.floor(a * lobulos.length))]
      return [l.x, l.y]
    },
  })
  const s = salto(c.semente, 1)
  const campo = juntos(colonias, 3)
  const corpo = emGrade(caixaDe(colonias, 8), 1, (x, y) => campo(x, y) + vai(x, y, 7, s + 3) * 2.2 + vai(x, y, 2.6, s + 7) * 1.3)
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const t = -corpo.d(x, y)
    const pelo = vai(x, y, 1.5, s + 11)
    const nuvem = vai(x, y, 7, s + 13)
    // A colônia cresce em anel: a beira nova é clara e felpuda, o miolo velho escurece e solta os pontinhos pretos.
    const borda = passoSuave(-0.4, 0.6, t + pelo * 1.9 + vai(x, y, 3.2, s + 17) * 1.4)
    const halo = passoSuave(-4.5, 0, t + nuvem * 3 + pelo) * 0.17
    const miolo = passoSuave(2.5, 7.5, t + nuvem * 3)
    const ponto = Math.max(graoEm(x, y, 2.3, 670 + c.semente, 0.05 + 0.7 * miolo), graoEm(x, y, 3.6, 675 + c.semente, 0.45 * miolo))
    const k = passoSuave(-0.4, 1, nuvem * 0.6 + pelo * 0.3 + passoSuave(3.5, 0, t) * 0.7)
    for (let i = 0; i < 3; i += 1) {
      const cor = MOFO[i] + (MOFO_CLARO[i] - MOFO[i]) * k + (MOFO_ESCURO[i] - MOFO[i]) * miolo * 0.8
      q[i] = cor + (PRETO_DO_MOFO[i] - cor) * ponto
    }
    q[3] += pelo * 0.08
    q[5] = Math.max(halo, borda * (0.46 + 0.22 * miolo + nuvem * 0.1), ponto * 0.8 * passoSuave(-3, 0, t))
  }
  cena.partes.push(c.peca(folha(corpo.b), { classe: 'liso', rgb: MOFO }, { bisel: 0, contorno: 0, semente: 1, textura }))
}

const ENCARDIDA: Tinta = { miolo: rgb('#66513a'), beira: rgb('#4c3b28'), halo: rgb('#7a6446'), forca: 1 }
const ESCURA: Tinta = { miolo: rgb('#3a332c'), beira: rgb('#2c2722'), halo: rgb('#5b5146'), forca: 1.1 }

export const carimbo = manchada('mancha-de-umidade', 'Mancha de umidade', ENCARDIDA)
export const escura = manchada('mancha-de-umidade-escura', 'Mancha de umidade escura', ESCURA)
export const molhado = carimboPintado({ id: 'mancha-de-umidade-molhado', nome: 'Chão molhado com limo', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: molhada })
export const mofo = carimboPintado({ id: 'mancha-de-umidade-mofo', nome: 'Mancha de mofo', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: mofada })

export const paleta: readonly Rgb[] = [ENCARDIDA, ESCURA].flatMap((t) => [t.miolo, t.beira, t.halo]).concat([AGUA, LIMO, CEU, MOFO, MOFO_CLARO, MOFO_ESCURO, PRETO_DO_MOFO])
