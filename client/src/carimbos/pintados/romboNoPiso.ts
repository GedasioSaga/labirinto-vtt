/**
 * ROMBO NO PISO (22/12/2026): o lugar em que o piso sumiu e o que havia embaixo aparece. Vai na ruína, no porão e em
 * cima da passagem secreta. A irmã é a do assoalho de tábua.
 *
 * Como lê a 25% de zoom: um buraco escuro de lados retos e bicos, com a beira de baixo à direita clara e cacos em volta.
 * O do assoalho, um buraco em farpas com uma tábua clara atravessada.
 *
 * Três coisas dizem que é fundo, e não mancha: os lados retos param nas JUNTAS do piso, e só os outros quebram em bicos;
 * a GROSSURA da laje aparece por dentro, clara do lado que olha para a luz e escura do outro (o contrário de um bloco em
 * pé); e a sombra da beira cai no fundo. O piso do mapa não gira, então o desenho só gira de 90 em 90 graus (o de tábua,
 * de 180), para os lados retos continuarem nas juntas. Tentado e largado: a rocha do fundo em pedaços de chão rachado
 * (lia como calçamento), a grossura em cor própria (acendia na laje escura), o fundo castanho (na masmorra, da mesma
 * claridade do piso, lia como lama) e a grossura da tábua medida por igual em volta da farpa (a ponta saía em cachos).
 *
 * Os oito desenhos: terra no fundo (0), rocha no fundo (1), comprido (2), em cunha (3), placa afundada quase sem buraco
 * (4), grande com ilhas de piso (5), dois buracos (6) e comprido com rocha (7).
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { capsula, dentroDe, menos, poligono, uniao, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { desvioDaProjecao, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { chapa, faceCaindo, ladosDaPedra, tampo, texturaDeFaces, type TonsDaPedra } from '../../texturas/meioTermo/moveis/pedraPartida'
import { emGrade, graoEm, lugaresDaBeira, paraFora, salto, vai, type Grade } from './_chaoSujo'
import { girar, porCaco, porTrinca } from './_entulho'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { espalharPunhado } from './_punhado'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.9
const MEIO = (CASAS * 56) / 2

/** Um canto em px, com o carimbo de pé, e o tamanho dos bicos do lado que sai dele: 0 = a junta, reta. */
type Canto = readonly [x: number, y: number, bico: number]

interface Rombo {
  readonly buracos: readonly (readonly Canto[])[]
  readonly ilhas: readonly (readonly Canto[])[]
  /** A laje que afundou inteira, sem quebrar o contorno. */
  readonly placa?: readonly Canto[]
  readonly fundo: 'terra' | 'rocha'
  readonly trincas: readonly (readonly [Ponto, Ponto])[]
  readonly cacos: number
}

const ROMBOS: readonly Rombo[] = [
  {
    buracos: [[[-25, -28, 0], [13, -28, 3], [28, -13, 0], [28, 0, 0], [41, 1, 3], [42, 15, 4], [31, 28, 0], [-4, 28, 4], [-15, 13, 3], [-13, 0, 0], [-31, 1, 4], [-36, -12, 4]]],
    ilhas: [],
    fundo: 'terra',
    trincas: [[[13, -28], [26, -46]], [[-31, 1], [-47, 14]], [[31, 28], [40, 43]]],
    cacos: 12,
  },
  {
    buracos: [[[-30, -28, 0], [2, -28, 3], [10, -38, 3], [26, -36, 4], [30, -26, 4], [38, -8, 3], [30, 2, 0], [29, 28, 3], [6, 30, 4], [-12, 27, 0], [-29, 28, 4], [-38, 12, 4], [-29, 0, 0]]],
    ilhas: [],
    fundo: 'rocha',
    trincas: [[[-30, -28], [-44, -40]], [[29, 28], [46, 36]]],
    cacos: 10,
  },
  {
    buracos: [[[-44, -18, 4], [-28, -20, 0], [6, -20, 3], [16, -12, 3], [44, -10, 4], [46, 4, 4], [30, 8, 0], [10, 9, 4], [-4, 18, 4], [-22, 16, 3], [-28, 8, 0], [-45, 7, 4], [-48, -6, 3]]],
    ilhas: [],
    fundo: 'terra',
    trincas: [[[6, -20], [16, -38]], [[-22, 16], [-30, 34]]],
    cacos: 12,
  },
  {
    buracos: [[[-40, -29, 0], [26, -28, 4], [38, -20, 4], [24, -2, 0], [14, 1, 5], [4, 18, 4], [0, 34, 3], [-9, 20, 4], [-14, 1, 0], [-28, 0, 4], [-42, -14, 3]]],
    ilhas: [],
    fundo: 'terra',
    trincas: [[[0, 34], [6, 48]], [[38, -20], [48, -34]], [[-28, 0], [-42, 14]]],
    cacos: 11,
  },
  {
    buracos: [[[-2, 15, 0], [29, 15, 0], [29, -11, 4], [17, -4, 4], [7, 6, 4]]],
    ilhas: [],
    placa: [[-29, -15, 0], [29, -15, 0], [29, 15, 0], [-29, 15, 0]],
    fundo: 'terra',
    trincas: [[[7, 6], [-12, -14]], [[-3, 3], [-26, 9]], [[-29, -15], [-43, -30]], [[29, 15], [44, 25]]],
    cacos: 9,
  },
  {
    buracos: [[[-40, -27, 3], [-20, -36, 4], [0, -30, 0], [28, -29, 4], [44, -16, 4], [40, 2, 0], [42, 20, 4], [28, 30, 4], [2, 28, 0], [-12, 36, 4], [-30, 30, 4], [-45, 12, 4], [-38, -4, 3]]],
    ilhas: [[[-16, -11, 3], [5, -14, 3], [11, 0, 0], [0, 11, 3], [-18, 5, 3]], [[20, 9, 2.5], [31, 6, 2.5], [29, 19, 2.5], [18, 18, 2]]],
    fundo: 'terra',
    trincas: [],
    cacos: 9,
  },
  {
    buracos: [[[-42, -20, 3], [-20, -28, 0], [0, -28, 4], [8, -14, 4], [-2, 2, 0], [-16, 12, 4], [-34, 8, 4]], [[18, 6, 3], [36, 2, 4], [42, 18, 4], [28, 30, 3], [14, 22, 3]]],
    ilhas: [],
    fundo: 'terra',
    trincas: [[[-2, 2], [18, 10]], [[-20, -28], [-14, -46]], [[-34, 8], [-44, 26]]],
    cacos: 11,
  },
  {
    buracos: [[[-27, -40, 4], [-4, -46, 4], [16, -40, 3], [28, -28, 0], [28, 0, 4], [18, 14, 4], [28, 28, 0], [14, 44, 4], [-10, 40, 4], [-28, 28, 0], [-22, 8, 4], [-28, -4, 0]]],
    ilhas: [],
    fundo: 'rocha',
    trincas: [[[28, 0], [44, -8]], [[-28, 28], [-44, 34]]],
    cacos: 10,
  },
]

/** Os lados quebrados viram bicos desiguais, um para fora e um para dentro; os das juntas ficam retos. */
function emBicos(cantos: readonly Canto[], sorte: (i: number, k: number) => number, salta: number): Ponto[] {
  return cantos.flatMap(([ax, ay, bico], i): Ponto[] => {
    const [bx, by] = cantos[(i + 1) % cantos.length]
    const longe = Math.hypot(bx - ax, by - ay)
    if (bico === 0) return [[ax, ay]]
    const n = Math.max(2, Math.round(longe / (bico * 1.7)))
    return Array.from({ length: n }, (_, k): Ponto => {
      if (k === 0) return [ax, ay]
      const id = salta + i * 20 + k
      const t = (k + (sorte(id, 1) - 0.5) * 0.6) / n
      const fora = (k % 2 === 0 ? -1 : 1) * bico * (0.25 + 0.6 * sorte(id, 2))
      return [ax + (bx - ax) * t - ((by - ay) / longe) * fora, ay + (by - ay) * t + ((bx - ax) / longe) * fora]
    })
  })
}

interface Obra {
  readonly c: ContextoDoCarimbo
  readonly cena: Cena
  readonly buraco: Grade
  readonly s: number
  readonly sorte: (i: number, k: number) => number
}

function buracoDe(contornos: readonly (readonly Ponto[])[], ilhas: readonly (readonly Ponto[])[], folga: number): Grade {
  const cheio = contornos.map((p) => poligono(p)).reduce(uniao)
  const f = ilhas.length === 0 ? cheio : menos(cheio, ilhas.map((p) => poligono(p)).reduce(uniao))
  const [x0, y0, x1, y1] = f.b
  return emGrade([x0 - folga, y0 - folga, x1 + folga, y1 + folga], 0.8, (x, y) => f.d(x, y))
}

const FRANJA = rgb('#4f483f')

/**
 * A terra que transbordou por cima da pedra, em volta do buraco: falhada, e com grão. Escura e rala, porque a cor dela tem
 * de ser quase a do piso do mapa: castanha e cheia, na masmorra ela lia como poça de lama.
 */
function porFranja({ c, cena, buraco, s }: Obra): void {
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const d = buraco.d(x, y)
    const alcance = Math.max(1.5, 6.5 + vai(x, y, 13, s) * 8)
    const k = 1 - d / alcance
    const grao = graoEm(x, y, 2.3, 640, 0.2 + 0.55 * k) * passoSuave(-1.6, 0, k)
    q[5] = d < -0.7 ? 0 : Math.max(passoSuave(0.1, 0.9, k + vai(x, y, 3, s + 9) * 0.35) * 0.34, grao * 0.5)
    q[3] += vai(x, y, 2, s + 13) * 0.1 - grao * 0.22
  }
  cena.partes.push(c.peca(buraco, { classe: 'liso', rgb: FRANJA }, { bisel: 0, contorno: 0, suave: 13, semente: 2, textura }))
}

/** A grossura do piso que aparece por dentro do buraco, em px: a menor e quanto ela varia. */
const GROSSURA = 2.6
const GROSSURA_VARIA = 2.2
const QUINA = rgb('#f4efe2')
const PE_DA_BEIRA = rgb('#7f7768')
const CONTRA_A_LUZ = rgb('#332e28')

interface Beira {
  /** Quanto a grossura cobre o ponto, de 0 a 1, e em que altura dela ele fica: 0 = na quina de cima, 1 = no pé. */
  readonly na: number
  readonly desce: number
  /** De -1 (de costas para a luz) a 1 (de frente para ela). */
  readonly luz: number
  /** De 0 a 1: quanto o piso do mapa aparece ali. */
  readonly piso: number
}

/**
 * A grossura do piso, por dentro do buraco. No lado que olha para a luz quem aparece é o próprio piso do mapa, e o fundo não
 * é pintado ali: assim a grossura é da cor da laje, clara ou escura. Pintada de bege, ela acendia no piso escuro.
 */
function beiraEm({ buraco, s }: Obra, x: number, y: number): Beira | undefined {
  const t = -buraco.d(x, y)
  if (t > GROSSURA + GROSSURA_VARIA + 0.4) return undefined
  const w = GROSSURA + GROSSURA_VARIA * (0.5 + 0.5 * vai(x, y, 8, s + 21))
  const na = passoSuave(w + 0.4, w - 0.4, t)
  if (na === 0) return undefined
  const [gx, gy] = paraFora(buraco, x, y)
  const luz = -(gx * LUZ_X + gy * LUZ_Y)
  return { na, desce: t / w, luz, piso: na * passoSuave(0, 0.35, luz) }
}

/** Do lado da luz, a quina clara e o pé dela, bem ralos em cima do piso do mapa; do outro lado, o escuro. */
function porBeirada(o: Obra): void {
  const { c, cena, buraco, s } = o
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const b = beiraEm(o, x, y)
    if (b === undefined) {
      q[5] = 0
      return
    }
    const k = Math.min(1, Math.abs(b.luz) * 1.15)
    const quina = b.luz > 0 ? k * passoSuave(0.62, 0.42, b.desce + 0.25 * vai(x, y, 5, s + 25)) : 0
    const escuro = b.luz > 0 ? b.piso * (1 - quina) : k
    for (let i = 0; i < 3; i += 1) q[i] = PE_DA_BEIRA[i] + (QUINA[i] - PE_DA_BEIRA[i]) * quina + (CONTRA_A_LUZ[i] - PE_DA_BEIRA[i]) * escuro
    q[5] = b.na * (b.luz > 0 ? 0.56 : 0.56 + 0.28 * k) - 0.3 * b.piso
  }
  cena.partes.push(c.peca(buraco, { classe: 'liso', rgb: PE_DA_BEIRA }, { bisel: 0, contorno: 0, semente: 4, textura }))
}

// O fundo é escuro e quase sem cor: com o meio-tom castanho, na laje escura ele ficava da mesma claridade do piso.
const TERRA_ESCURA = rgb('#2b2622')
const TERRA_CLARA = rgb('#574c41')
const PEDRISCO: TonsDaPedra = [rgb('#3c3934'), rgb('#524e48'), rgb('#6b665e')]
const TORRAO: TonsDaPedra = [rgb('#383029'), rgb('#4c423a'), rgb('#62564b')]

function porTerraNoFundo(o: Obra): void {
  const { c, cena, buraco, s, sorte } = o
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const t = -buraco.d(x, y)
    const nuvem = vai(x, y, 11, s + 31) * 0.5 + vai(x, y, 4, s + 33) * 0.35
    const claro = graoEm(x, y, 2.2, 700 + c.semente, 0.3)
    const escuro = graoEm(x + 23, y, 2.8, 710 + c.semente, 0.26)
    const k = Math.max(0, Math.min(1.3, 0.2 + nuvem * 0.6 + passoSuave(3, 16, t) * 0.22 + claro * 0.42 - escuro * 0.4))
    for (let i = 0; i < 3; i += 1) q[i] = TERRA_ESCURA[i] + (TERRA_CLARA[i] - TERRA_ESCURA[i]) * k
    q[5] = 1 - (beiraEm(o, x, y)?.piso ?? 0)
  }
  cena.partes.push(c.peca(buraco, { classe: 'liso', rgb: TERRA_ESCURA }, { bisel: 0, contorno: 0, semente: 3, textura }))
  const graos = espalharPunhado({ quantos: 70, ninhos: 12, alcance: 13, semente: 5710 + c.semente, raioMenor: 0.8, raioMaior: 4.6, vao: 0.6, limite: MEIO, lugar: (a, b) => [(a - 0.5) * 80, (b - 0.5) * 70] })
  for (const { x, y, raio, numero } of graos) {
    if (buraco.d(x, y) > -raio - 3.4) continue
    porCaco(c, cena, { x, y, raio, rumo: sorte(numero, 41) * VOLTA, comprido: 0.25 * sorte(numero, 42), numero: 500 + numero }, sorte(numero, 43) > 0.45 ? PEDRISCO : TORRAO, sorte)
  }
}

const ROCHA: TonsDaPedra = [rgb('#302d2a'), rgb('#47433e'), rgb('#645e55')]

/** A rocha que aparece no fundo: pedras grandes de faces chapadas, encostadas umas nas outras, com a terra entre elas. */
function porRochaNoFundo(o: Obra): void {
  const { c, cena, buraco, sorte } = o
  porTerraNoFundo(o)
  const pedras = espalharPunhado({ quantos: 64, ninhos: 64, alcance: 4, semente: 5730 + c.semente, raioMenor: 3.5, raioMaior: 15, vao: -3, limite: MEIO, lugar: (a, b) => [(a - 0.5) * 84, (b - 0.5) * 84] })
  for (const { x, y, raio, numero } of pedras) {
    if (buraco.d(x, y) > raio * 0.4) continue
    const cantos = 5 + Math.floor(sorte(numero, 81) * 2.99)
    const pontos = Array.from({ length: cantos }, (_, i): Ponto => {
      const a = ((i + (sorte(numero * 9 + i, 82) - 0.5) * 0.6) / cantos) * VOLTA + numero
      const r = raio * (0.84 + 0.36 * sorte(numero * 9 + i, 83))
      return [x + Math.cos(a) * r, y + Math.sin(a) * r]
    })
    const alto = raio * 0.5
    const faces = ladosDaPedra(pontos, x, y).map(({ rumo, beira }, i) => faceCaindo(Math.cos(rumo) * beira, Math.sin(rumo) * beira, 0, rumo, alto / (raio * (0.2 + 0.55 * sorte(numero * 5 + i, 86)))))
    const topo = tampo(alto, (sorte(numero, 84) - 0.5) * 0.5, (sorte(numero, 85) - 0.5) * 0.5)
    const forma = dentroDe(chapa(pontos, 1, 0.8, numero), buraco)
    const daPedra = texturaDeFaces(x, y, [topo, ...faces], ROCHA, 0.8)
    const textura: Textura = (u, v, px, py, p, q, escala) => {
      daPedra(u, v, px, py, p, q, escala)
      q[5] *= 1 - (beiraEm(o, px, py)?.piso ?? 0)
    }
    cena.partes.push(c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: ROCHA[1] }, { bisel: 0.9, contorno: 0.2, textura, semente: 600 + numero, projeta: { dist: 2.4, forca: 0.45, suave: 1.6 } }))
  }
}

const ESCURO_DO_FUNDO = rgb('#1a1410')

/** A sombra que a beira do piso faz no fundo: cai para baixo à direita, como todas. */
function porSombraDeDentro({ c, cena, buraco }: Obra, fundura: number, forca: number): void {
  const { x: sx, y: sy } = desvioDaProjecao(1)
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const perto = passoSuave(-4, 1.5, buraco.d(x - sx * fundura, y - sy * fundura))
    const longe = passoSuave(-6, 3, buraco.d(x - sx * fundura * 2, y - sy * fundura * 2))
    q[5] = Math.min(1, perto + longe * 0.4) * forca
  }
  cena.partes.push(c.peca(buraco, { classe: 'liso', rgb: ESCURO_DO_FUNDO }, { bisel: 0, contorno: 0, semente: 5, textura }))
}

const PLACA = rgb('#4c463c')
const GRANITO: TonsDaPedra = [rgb('#625d54'), rgb('#837d71'), rgb('#a39d8f')]

function porLascas({ c, cena, buraco, sorte }: Obra, quantas: number, tons: TonsDaPedra): void {
  const lascas = espalharPunhado({ quantos: quantas * 2, ninhos: Math.max(3, Math.round(quantas / 3)), alcance: 9, semente: 5760 + c.semente, raioMenor: 0.9, raioMaior: 5.6, vao: 1.4, limite: MEIO * 0.97, lugar: (a, b) => [(a - 0.5) * 96, (b - 0.5) * 96] })
  for (const { x, y, raio, numero } of lascas) {
    const d = buraco.d(x, y)
    if (d < raio * 0.4 || d > 13) continue
    porCaco(c, cena, { x, y, raio, rumo: sorte(numero, 61) * VOLTA, comprido: 0.15 + 0.3 * sorte(numero, 62), numero: 700 + numero }, tons, sorte, { z: 1.6 })
  }
}

/** A laje que afundou: a mesma pedra do piso, mais escura e rachada, com a sombra da beira de cima caindo nela. */
function porPlaca(o: Obra, placa: Grade): void {
  const { c, cena, s } = o
  const { x: sx, y: sy } = desvioDaProjecao(1)
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const [gx, gy] = paraFora(placa, x, y)
    const luz = -(gx * LUZ_X + gy * LUZ_Y)
    const t = -placa.d(x, y)
    // Ela desceu: a beira de cima à esquerda joga sombra nela, e a de baixo à direita mostra a grossura do piso.
    const sombra = passoSuave(-3.5, 1.5, placa.d(x - sx * 5, y - sy * 5))
    const fresta = passoSuave(1.5, 0.7, t)
    const beira = passoSuave(3, 2.2, t) * Math.max(0, luz)
    const escuro = Math.min(1, Math.max(sombra * 0.7, fresta * (luz > 0 ? 0.25 : 1)))
    for (let i = 0; i < 3; i += 1) {
      const base = PLACA[i] * (1 + vai(x, y, 9, s + 91) * 0.07 + vai(x, y, 2, s + 93) * 0.05)
      q[i] = base + (CONTRA_A_LUZ[i] - base) * escuro * (1 - beira) + (QUINA[i] - base) * beira
    }
    q[5] = 0.3 + 0.5 * escuro * (1 - beira) + 0.22 * beira
  }
  cena.partes.push(c.peca(placa, { classe: 'liso', rgb: PLACA }, { bisel: 0, contorno: 0, semente: 6, textura }))
}

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  const r = ROMBOS[c.semente % ROMBOS.length]
  const sorte = sorteioDaPeca(c.semente, 5700)
  // O piso do mapa nunca vira: o rombo gira de 90 em 90 graus, para os lados retos dele caírem nas juntas.
  const giro = Math.round(c.giro / (Math.PI / 2)) * (Math.PI / 2)
  const virado = (p: Ponto): Ponto => girar(giro, p[0], p[1])
  const contornos = r.buracos.map((b, i) => emBicos(b, sorte, i * 300).map(virado))
  const ilhas = r.ilhas.map((b, i) => emBicos(b, sorte, 900 + i * 300).map(virado))
  const buraco = buracoDe(contornos, ilhas, 15)
  const o: Obra = { c, cena, buraco, s: salto(c.semente, 5), sorte }
  cena.corDoPiso = [0x42, 0x3c, 0x37]
  const placa = r.placa === undefined ? undefined : buracoDe([emBicos(r.placa, sorte, 2000).map(virado)], [], 13)
  if (placa !== undefined) porFranja({ ...o, buraco: placa })
  porFranja(o)
  if (placa !== undefined) porPlaca(o, placa)
  r.trincas.forEach(([de, ate], i) => porTrinca(c, cena, virado(de), virado(ate), GRANITO, sorte, i + 1))
  if (r.fundo === 'rocha') porRochaNoFundo(o)
  else porTerraNoFundo(o)
  porSombraDeDentro(o, 4.5, 0.62)
  porBeirada(o)
  porLascas(o, r.cacos, GRANITO)
  // Os pedaços maiores da laje quebrada, largados na beira.
  lugaresDaBeira(buraco, -6, 24, 5790 + c.semente).slice(0, 3).forEach(({ x, y }, i) => {
    const raio = 4.4 + 3.4 * sorte(i, 71)
    if (Math.max(Math.abs(x), Math.abs(y)) > MEIO - raio * 1.2 || (placa !== undefined && placa.d(x, y) < raio)) return
    porCaco(c, cena, { x, y, raio, rumo: sorte(i, 72) * VOLTA, comprido: 0.1 + 0.25 * sorte(i, 73), numero: 800 + i }, GRANITO, sorte, { z: 2 })
  })
}

// ---------- o assoalho ----------

/** A largura da tábua do assoalho do mapa, em px. */
const TABUA = 56 / 6

/** Para cada tábua, de cima para baixo: onde ela acaba à esquerda e onde ela recomeça à direita, em px. */
interface RomboDeTabuas {
  readonly topo: number
  readonly tabuas: readonly (readonly [number, number])[]
}

const DE_TABUA: readonly RomboDeTabuas[] = [
  { topo: -3, tabuas: [[-12, 20], [-26, 31], [-34, 36], [-22, 41], [-30, 24], [-8, 12]] },
  { topo: -3, tabuas: [[-40, -18], [-30, 8], [-38, 20], [-20, 40], [-28, 30], [2, 38]] },
  { topo: -2, tabuas: [[-44, 34], [-36, 45], [-46, 38], [-10, 20]] },
  { topo: -4, tabuas: [[-8, 8], [-20, 18], [-14, 30], [-32, 26], [-24, 36], [-38, 18], [-12, 10]] },
  { topo: -2, tabuas: [[-20, 26], [-30, 14], [-14, 32], [-24, 20]] },
  { topo: -4, tabuas: [[-26, 4], [-36, 22], [-44, 30], [-30, 44], [-40, 34], [-22, 38], [-4, 24]] },
  { topo: -3, tabuas: [[4, 40], [-16, 34], [-34, 44], [-42, 16], [-26, 22], [-34, -6]] },
  { topo: -2, tabuas: [[-34, 16], [-24, 36], [-42, 26], [-12, 34], [-20, 8]] },
]

/** A tábua que caiu, deitada: as duas pontas em farpa. */
const TABUA_CAIDA: readonly Ponto[] = [[-17, -4], [-13, -1.5], [-19, 0.5], [-14, 4], [15, 4], [19, 1.6], [14, 0], [20, -2.6], [16, -4]]

function contornoDeTabuas(r: RomboDeTabuas, sorte: (i: number, k: number) => number): Ponto[] {
  const direita: Ponto[] = []
  const esquerda: Ponto[] = []
  r.tabuas.forEach(([e, d], j) => {
    const y0 = (r.topo + j) * TABUA
    // As farpas de cada ponta: finas, de comprimentos bem diferentes.
    const farpas = (x: number, para: number, id: number): Ponto[] => {
      const n = 3 + Math.floor(sorte(id, 1) * 2)
      const pontos: Ponto[] = [[x + para * 4 * sorte(id, 2), y0 + 0.4]]
      for (let k = 0; k < n; k += 1) {
        const bico = 2 + 8 * sorte(id * 7 + k, 3) ** 1.5
        pontos.push([x - para * bico, y0 + ((k + 0.5) / n) * TABUA])
        if (k < n - 1) pontos.push([x + para * 4 * sorte(id * 7 + k, 4), y0 + ((k + 1) / n) * TABUA])
      }
      pontos.push([x + para * 4 * sorte(id, 5), y0 + TABUA - 0.4])
      return pontos
    }
    direita.push(...farpas(d, 1, j * 2 + 1))
    esquerda.push(...farpas(e, -1, j * 2 + 2))
  })
  return [...direita, ...esquerda.reverse()]
}

const MADEIRA = rgb('#8d6d4a')
const FUNDO_DO_PORAO = rgb('#3a2d23')
const PO_DO_PORAO = rgb('#7d654c')
const MADEIRA_VIVA = rgb('#dcc194')
const MADEIRA_CAIDA = rgb('#94744f')
const BARROTE = rgb('#6a5038')
const LADO_NA_SOMBRA = rgb('#46321f')

/** A madeira quebrada: a ponta de cada tábua mostra o miolo claro, em fiapos que correm pelo veio, e a grossura dela. */
function porMadeiraViva({ c, cena, buraco, s }: Obra): void {
  const textura: Textura = (_u, _v, x, y, _p, q) => {
    const d = buraco.d(x, y)
    const [gx] = paraFora(buraco, x, y)
    const fiapo = vai(x * 0.22, y, 1.5, s + 61)
    if (d > 0) {
      // Em cima da tábua: o fiapo claro só nas pontas, nunca no lado que é junta.
      const naPonta = passoSuave(0.35, 0.8, Math.abs(gx))
      const comprido = 2.2 + 3.6 * (0.5 + 0.5 * vai(x * 0.1, y, 2.2, s + 63))
      const k = passoSuave(comprido, 0, d) * naPonta
      for (let i = 0; i < 3; i += 1) q[i] = MADEIRA_VIVA[i]
      q[3] += fiapo * 0.28
      q[5] = k * (0.62 + fiapo * 0.3)
      return
    }
    // A grossura da tábua é a mesma farpa um pouco afastada: medida por igual em volta da ponta, ela saía em cachos.
    const naLuz = passoSuave(-0.5, 0.4, buraco.d(x + 2, y + 1.5))
    const naSombra = passoSuave(-0.5, 0.4, buraco.d(x - 1.3, y - 1))
    const na = Math.max(naLuz, naSombra)
    const cor = naLuz >= naSombra ? MADEIRA_VIVA : LADO_NA_SOMBRA
    for (let i = 0; i < 3; i += 1) q[i] = MADEIRA[i] + (cor[i] - MADEIRA[i]) * 0.85
    q[3] += fiapo * 0.3
    q[5] = na * 0.92
  }
  cena.partes.push(c.peca(buraco, { classe: 'liso', rgb: MADEIRA }, { bisel: 0, contorno: 0, suave: 13, semente: 4, textura }))
}

/** O que se vê embaixo do assoalho: o pó escuro do porão, os barrotes atravessados e a tábua que caiu. */
function porPorao(o: Obra, r: RomboDeTabuas, virado: (p: Ponto) => Ponto): void {
  const { c, cena, buraco, s, sorte } = o
  const po: Textura = (_u, _v, x, y, _p, q) => {
    const farelo = graoEm(x, y, 2.3, 660, 0.28) - graoEm(x + 19, y, 3.2, 665, 0.2) * 0.7
    const k = Math.max(0, Math.min(1.2, 0.2 + vai(x, y, 12, s + 3) * 0.45 + vai(x, y, 4, s + 5) * 0.2 + farelo * 0.55))
    for (let i = 0; i < 3; i += 1) q[i] = FUNDO_DO_PORAO[i] + (PO_DO_PORAO[i] - FUNDO_DO_PORAO[i]) * k
  }
  cena.partes.push(c.peca(buraco, { classe: 'liso', rgb: FUNDO_DO_PORAO }, { bisel: 0, contorno: 0, semente: 3, textura: po }))
  for (const x of [-21 + (sorte(1, 1) - 0.5) * 8, 21 + (sorte(2, 1) - 0.5) * 8]) {
    const [bx] = virado([x, 0])
    const viga = dentroDe({ b: [bx - 5, -60, bx + 5, 60], d: (px) => Math.abs(px - bx) - 4.6 }, buraco)
    cena.partes.push(c.peca(viga, { classe: 'madeira', rgb: BARROTE }, { bisel: 1, contorno: 0.2, eixo: Math.PI / 2, tabua: 0, semente: 8 + Math.round(bx) }))
  }
  const [tx, ty] = virado([(sorte(3, 1) - 0.5) * 20, (r.topo + r.tabuas.length / 2) * TABUA + (sorte(3, 2) - 0.5) * 8])
  const rumo = 0.35 + sorte(3, 3) * 0.7 + (sorte(3, 4) > 0.5 ? Math.PI / 2 : 0)
  const [vx, vy] = [Math.cos(rumo), Math.sin(rumo)]
  const caida = TABUA_CAIDA.map(([a, b]): Ponto => [tx + a * vx - b * vy, ty + a * vy + b * vx])
  cena.partes.push(c.peca(dentroDe(poligono(caida), buraco), { classe: 'madeira', rgb: MADEIRA_CAIDA }, { bisel: 0.9, contorno: 0.24, eixo: rumo, tabua: 0, semente: 21, projeta: { dist: 3, forca: 0.45, suave: 1.6 } }))
}

/** As rachas que correm pelo veio, da farpa para dentro da tábua. */
function porRachasNoVeio({ c, cena, sorte }: Obra, r: RomboDeTabuas, virado: (p: Ponto) => Ponto): void {
  r.tabuas.forEach(([e, d], j) => {
    for (const [x, para, k] of [[d, 1, 0], [e, -1, 1]] as const) {
      const id = j * 2 + k
      if (sorte(id, 10) > 0.6) continue
      const y = (r.topo + j + 0.25 + 0.5 * sorte(id, 11)) * TABUA
      const ate = para * Math.min(MEIO - 1.5, x * para + 5 + 7 * sorte(id, 12))
      if ((ate - x) * para < 3) continue
      const de = virado([x + para, y])
      const fim = virado([ate, y + (sorte(id, 13) - 0.5) * 1.6])
      cena.partes.push(c.peca(capsula(de[0], de[1], fim[0], fim[1], 0.32), { classe: 'liso', rgb: LADO_NA_SOMBRA }, { bisel: 0, contorno: 0, alfa: 0.55, suave: 0.4, semente: 60 + id }))
    }
  })
}

/** As lascas compridas que voaram, quase todas deitadas com o veio: largas de um lado, em ponta do outro. */
function porLascasDeTabua({ c, cena, buraco, sorte }: Obra): void {
  for (let i = 0; i < 22; i += 1) {
    const [x, y] = [(sorte(i, 21) - 0.5) * 88, (sorte(i, 22) - 0.5) * 84]
    const d = buraco.d(x, y)
    if (d < 3 || d > 13) continue
    const rumo = (sorte(i, 23) - 0.5) * (sorte(i, 27) > 0.7 ? 2.6 : 0.9) + (sorte(i, 28) > 0.5 ? Math.PI : 0)
    const m = 2.6 + 4.6 * sorte(i, 24) ** 1.6
    const w = 0.42 + 0.5 * sorte(i, 25)
    const [lx, ly] = [Math.cos(rumo), Math.sin(rumo)]
    const canto = (a: number, b: number): Ponto => [x + lx * a - ly * b, y + ly * a + lx * b]
    const forma = poligono([canto(-m, w), canto(-m * 0.8, -w), canto(m * 0.3, -w * 0.7), canto(m, 0)])
    cena.sombras.push({ forma, z: 1, forca: 0.3, suave: 0.7 })
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: misturar(MADEIRA, MADEIRA_VIVA, sorte(i, 26)) }, { bisel: 0.4, contorno: 0.1, semente: 80 + i }))
  }
}

function montarAssoalho(c: ContextoDoCarimbo, cena: Cena): void {
  const r = DE_TABUA[c.semente % DE_TABUA.length]
  const sorte = sorteioDaPeca(c.semente, 5800)
  // As tábuas do piso correm sempre deitadas no mapa: o rombo só vira de cabeça para baixo.
  const giro = Math.cos(c.giro) < -0.01 ? Math.PI : 0
  const virado = (p: Ponto): Ponto => girar(giro, p[0], p[1])
  const o: Obra = { c, cena, buraco: buracoDe([contornoDeTabuas(r, sorte).map(virado)], [], 13), s: salto(c.semente, 7), sorte }
  cena.corDoPiso = [0x4a, 0x38, 0x2b]
  porPorao(o, r, virado)
  porSombraDeDentro(o, 4.4, 0.56)
  porMadeiraViva(o)
  porRachasNoVeio(o, r, virado)
  porLascasDeTabua(o)
}

export const carimbo = carimboPintado({ id: 'rombo-no-piso', nome: 'Rombo no piso', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })
export const assoalho = carimboPintado({ id: 'rombo-no-piso-assoalho', nome: 'Rombo no assoalho', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: montarAssoalho })

const DA_PEDRA: readonly Rgb[] = [FRANJA, QUINA, PE_DA_BEIRA, CONTRA_A_LUZ, TERRA_ESCURA, TERRA_CLARA, ESCURO_DO_FUNDO, PLACA, ...PEDRISCO, ...TORRAO, ...ROCHA, ...GRANITO]
const DA_MADEIRA: readonly Rgb[] = [MADEIRA, MADEIRA_VIVA, MADEIRA_CAIDA, BARROTE, LADO_NA_SOMBRA, FUNDO_DO_PORAO, PO_DO_PORAO]

export const paleta: readonly Rgb[] = [...DA_PEDRA, ...DA_MADEIRA]
