/**
 * TELHADO ROMPIDO (22/12/2026, item 16 do goal), 6 x 5 casas: o que sobrou do telhado de uma casa em ruína, para pousar por
 * cima do cômodo que o mestre já desenhou. Nasce na camada de cima, como a copa das árvores: esconde a parede e quem está
 * debaixo das telhas, e pelo rombo se vê o resto.
 *
 * Como lê a 25% de zoom: uma moldura de telha com um buraco no meio e riscos de madeira de um lado ao outro. O que diz
 * "telhado" é a água clara contra a escura, com a cumeeira no meio; o que diz "rompido" são os caibros no vazio, e dois
 * deles partidos no ar.
 *
 * As irmãs, cada uma com id próprio porque muda o uso: a do canto caído, com o monte de telhas no chão; a que é quase só a
 * armação; a queimada, com brasa na beira; e a de palha.
 *
 * NÃO pinta sombra no chão: ela está um andar acima dele, e quem a faz é o programa, pela silhueta e pela altura.
 */
import { hash, limitar01, misturar, rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Projecao } from '../../texturas/meioTermo/moveis/motor'
import { tingir } from '../../texturas/meioTermo/moveis/apoioDosLivrosEPapeis'
import { sorteioDaPeca, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'
import {
  MADEIRA_VELHA,
  MEIA_CASA,
  naCasa,
  naTela,
  PALHA,
  porCaibro,
  porColmo,
  porRipas,
  porRipasAosTrechos,
  porTelhas,
  porTelhaSolta,
  queimada,
  redondo,
  TELHA,
  type Casa,
  type Tons,
} from './_telhadoRompido'

/** As cores de partida, para o painel mostrar. */
export const paleta: readonly string[] = ['#bd7757', '#8f503b', '#6e5745', '#c8ae7e']

/** A diagonal de 6 x 5 casas: o desenho cabe no quadro em qualquer giro. */
const CASAS = 7.8
const ALTURA = 1.5
const [MEIA_X, MEIA_Y] = MEIA_CASA
/** A sombra que a cobertura faz na armação: ela está logo abaixo. */
const DA_COBERTURA: Projecao = { dist: 9, forca: 0.42, suave: 4 }

/** O que restou de um caibro numa água: inteiro, só o pedaço preso na cumeeira, só o do beiral, ou nada. */
type Resto = 1 | 0 | readonly ['cume' | 'beiral', number]
/** Um caibro: onde cruza a cumeeira e o que restou dele na água de cima e na de baixo. */
type Par = readonly [x: number, cima: Resto, baixo: Resto]

interface Arranjo {
  /** O rombo: o meio e as meias medidas (px da casa). */
  readonly rombo: readonly [number, number, number, number]
  readonly caibros: readonly Par[]
  /** A viga da cumeeira: os trechos que ainda estão lá, e que pontas partiram. */
  readonly viga: readonly (readonly [number, number, boolean, boolean])[]
}

/** Metade dos desenhos é a outra espelhada: a mesma casa vista da outra empena. */
function espelhado(a: Arranjo): Arranjo {
  return {
    rombo: [-a.rombo[0], a.rombo[1], a.rombo[2], a.rombo[3]],
    caibros: a.caibros.map(([x, cima, baixo]): Par => [-x, cima, baixo]),
    viga: a.viga.map(([x0, x1, p0, p1]) => [-x1, -x0, p1, p0] as const),
  }
}

const doDesenho = (arranjos: readonly Arranjo[], semente: number): Arranjo => {
  const a = arranjos[(semente >> 1) % arranjos.length]
  return semente % 2 === 0 ? a : espelhado(a)
}

interface Quebra {
  readonly cor: Tons[number]
  readonly brilho: number
}

const LARGURA_DO_CAIBRO = 9
const LARGURA_DA_VIGA = 13

/** A armação: a viga da cumeeira por baixo e os caibros por cima dela, cada um com o que restou. */
function porArmacao(casa: Casa, tons: Tons, { caibros, viga }: Pick<Arranjo, 'caibros' | 'viga'>, sem: number, quebra?: Quebra, larga = LARGURA_DO_CAIBRO): void {
  viga.forEach(([x0, x1, p0, p1], i) => porCaibro(casa, tons, { de: [x0, 0], ate: [x1, 0], larga: LARGURA_DA_VIGA, partidas: [p0, p1] }, sem + i, quebra))
  caibros.forEach(([x, cima, baixo], i) => {
    for (const [lado, resto] of [[-1, cima], [1, baixo]] as const) {
      if (resto === 0) continue
      const h = (k: number): number => hash(i * 2 + (lado > 0 ? 1 : 0), sem + k, 5131) - 0.5
      const [cume, beiral] = [lado * 1.5, lado * (MEIA_Y - 5)]
      const torto = h(1) * 3
      if (resto === 1) porCaibro(casa, tons, { de: [x + h(2) * 2, cume], ate: [x + torto, beiral], larga: larga + h(3) * 1.6, partidas: [false, false] }, sem + 20 + i * 5 + lado, quebra)
      else {
        const [preso, quanto] = resto
        // O pedaço partido cede: a ponta solta sai do prumo.
        const solta = x + torto + h(4) * 22
        const fim = preso === 'cume' ? lado * MEIA_Y * quanto : lado * MEIA_Y * (1 - quanto)
        porCaibro(casa, tons, { de: [x, preso === 'cume' ? cume : beiral], ate: [solta, fim], larga: larga + h(3) * 1.6, partidas: [false, true] }, sem + 20 + i * 5 + lado, quebra)
      }
    }
  })
}

/** As telhas que escorregaram: umas por cima da cobertura, na beira do rombo, outras presas nas ripas. */
function porSoltasNaBeira(casa: Casa, tons: Tons, [x, y, a, b]: Arranjo['rombo'], quantas: number, semente: number): void {
  const h = sorteioDaPeca(semente, 5141)
  for (let i = 0; i < quantas; i += 1) {
    const ang = ((i + 0.8 * h(i, 1)) / quantas) * VOLTA
    const longe = 0.86 + 0.32 * h(i, 2)
    const [hx, hy] = [x + Math.cos(ang) * a * longe, y + Math.sin(ang) * b * longe]
    if (Math.abs(hx) > MEIA_X - 9 || Math.abs(hy) > MEIA_Y - 12) continue
    porTelhaSolta(casa, tons, { x: hx, y: hy, vira: (h(i, 3) - 0.5) * 2.4, sem: semente * 40 + i, meia: h(i, 4) < 0.26 })
  }
}

// ---------- o rombo no meio ----------

const NO_MEIO: readonly Arranjo[] = [
  {
    rombo: [4, 2, 116, 91],
    caibros: [[-88, 1, 1], [-40, 1, ['cume', 0.4]], [8, ['beiral', 0.5], 1], [56, 1, 1], [102, 1, 1]],
    viga: [[-160, -52, false, true], [-6, 160, true, false]],
  },
  {
    rombo: [-10, -6, 108, 96],
    caibros: [[-96, 1, 1], [-46, ['beiral', 0.42], 1], [2, 1, 1], [50, 1, ['beiral', 0.36]], [96, 1, 1]],
    viga: [[-160, 160, false, false]],
  },
]

function telhado(id: string, nome: string, montar: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  return carimboPintado({ id, nome, casas: CASAS, altura: ALTURA, sombra: 'deitada', montar })
}

export const carimbo = telhado('telhado-rompido', 'Telhado rompido', (c, cena) => {
  const casa = naCasa(c, cena)
  const a = doDesenho(NO_MEIO, c.semente)
  const sem = 11 + c.semente * 17
  const rombo = redondo(...a.rombo)
  porArmacao(casa, MADEIRA_VELHA, a, sem)
  porRipas(casa, MADEIRA_VELHA, rombo, sem)
  porTelhas(casa, { rombo, tons: TELHA, sem }, DA_COBERTURA)
  porSoltasNaBeira(casa, TELHA, a.rombo, 15, c.semente)
})

// ---------- o canto caído ----------

const NO_CANTO: readonly Arranjo[] = [
  {
    rombo: [112, 88, 142, 126],
    caibros: [[-36, 1, 1], [10, 1, ['cume', 0.34]], [56, ['cume', 0.5], 0], [104, ['beiral', 0.42], 0]],
    viga: [[-160, 74, false, true]],
  },
  {
    rombo: [98, 100, 150, 116],
    caibros: [[-44, 1, 1], [4, 1, ['cume', 0.6]], [52, 1, ['cume', 0.22]], [100, ['cume', 0.7], 0]],
    viga: [[-160, 122, false, true]],
  },
]

/** O monte onde o canto veio abaixo: o pó, os caibros caídos e as telhas, mais juntas e mais inteiras no meio. */
function porMonte(casa: Casa, x: number, y: number, semente: number): void {
  const h = sorteioDaPeca(semente, 5151)
  const [cx, cy] = naTela(casa, x, y)
  casa.cena.partes.push(
    casa.c.peca(elipse(cx, cy, 74, 66), { classe: 'liso', rgb: [0x7c, 0x62, 0x50] }, {
      bisel: 0,
      contorno: 0,
      semente: 1,
      textura: (_u, _v, px, py, _p, s) => {
        const longe = Math.hypot((px - cx) / 74, (py - cy) / 66)
        const grao = ruido(px * 0.05 + semente, py * 0.05) + 0.6 * ruido(px * 0.17, py * 0.17 + semente)
        s[5] = 0.74 * limitar01((0.86 + 0.42 * grao - longe) * 2.6)
        const vermelho = limitar01(0.4 + 0.8 * ruido(px * 0.11 + 9, py * 0.11))
        tingir(s, rgb('#9a5f49'), vermelho * 0.6)
        s[3] += 0.3 * grao + 0.24 * ruido(px * 0.7, py * 0.7)
      },
    }),
  )
  const paus = [[-34, 22, 0.5, 88], [18, -26, 2.2, 74], [26, 30, -0.2, 58]] as const
  paus.forEach(([dx, dy, ang, L], i) => {
    const gira = ang + (h(i, 1) - 0.5) * 0.7
    const [ox, oy] = [Math.cos(gira) * L * 0.5, Math.sin(gira) * L * 0.5]
    porCaibro(casa, MADEIRA_VELHA, { de: [x + dx - ox, y + dy - oy], ate: [x + dx + ox, y + dy + oy], larga: 8.4, partidas: [i !== 0, true] }, 300 + semente * 9 + i, undefined, 6)
  })
  const quantas = 58
  for (let i = 0; i < quantas; i += 1) {
    // Do lado de fora para o meio: as últimas ficam por cima.
    const longe = Math.sqrt(1 - (i + 0.5) / quantas) * 0.98
    const ang = i * 2.39996 + (h(i, 2) - 0.5) * 1.1
    const espalha = 0.82 + 0.4 * h(i, 3)
    porTelhaSolta(casa, TELHA, {
      x: x + Math.cos(ang) * 62 * longe * espalha,
      y: y + Math.sin(ang) * 54 * longe * espalha,
      vira: (h(i, 4) - 0.5) * VOLTA,
      sem: 600 + semente * 70 + i,
      noChao: true,
      meia: h(i, 5) < 0.42,
    })
  }
}

export const cantoCaido = telhado('telhado-rompido-canto-caido', 'Telhado com o canto caído', (c, cena) => {
  const casa = naCasa(c, cena)
  const a = doDesenho(NO_CANTO, c.semente)
  const sem = 23 + c.semente * 17
  const rombo = redondo(...a.rombo)
  porMonte(casa, Math.sign(a.rombo[0]) * 86, 66, c.semente)
  porArmacao(casa, MADEIRA_VELHA, a, sem)
  porRipas(casa, MADEIRA_VELHA, rombo, sem)
  porTelhas(casa, { rombo, tons: TELHA, sem }, DA_COBERTURA)
  porSoltasNaBeira(casa, TELHA, a.rombo, 17, c.semente)
})

// ---------- quase só a armação ----------

const A_ARMACAO: readonly Arranjo[] = [
  {
    rombo: [0, 0, 1, 1],
    caibros: [[-152, 1, 1], [-101, 1, 1], [-50, 1, ['cume', 0.5]], [0, 1, 1], [51, ['beiral', 0.44], 1], [101, 1, ['beiral', 0.5]], [152, 1, 1]],
    viga: [[-164, 164, false, false]],
  },
  {
    rombo: [0, 0, 1, 1],
    caibros: [[-152, 1, 1], [-101, ['cume', 0.36], 1], [-50, 1, 1], [0, 1, ['beiral', 0.62]], [51, 1, 1], [101, ['beiral', 0.3], ['cume', 0.4]], [152, 1, 1]],
    viga: [[-164, 78, false, true], [104, 164, true, false]],
  },
]
/** As telhas que ficaram: um canto e dois remendos. */
const REMENDOS = [
  [[-138, -112, 66, 56], [128, 108, 58, 46], [30, -122, 40, 26]],
  [[142, -96, 58, 62], [-126, 118, 72, 40], [-20, 116, 34, 28]],
] as const

export const soOsCaibros = telhado('telhado-rompido-caibros', 'Armação de telhado sem as telhas', (c, cena) => {
  const casa = naCasa(c, cena)
  const a = doDesenho(A_ARMACAO, c.semente)
  const vira = c.semente % 2 === 0 ? 1 : -1
  const sem = 31 + c.semente * 17
  const remendos = REMENDOS[(c.semente >> 1) % REMENDOS.length].map(([x, y, rx, ry]) => [x * vira, y, rx, ry] as const)
  // As duas vigas de cima da parede, onde os caibros pousam.
  for (const lado of [-1, 1]) porCaibro(casa, MADEIRA_VELHA, { de: [-MEIA_X, lado * (MEIA_Y - 9)], ate: [MEIA_X, lado * (MEIA_Y - 9)], larga: 11, partidas: [false, false] }, sem + 3 + lado)
  porArmacao(casa, MADEIRA_VELHA, a, sem)
  porRipasAosTrechos(casa, MADEIRA_VELHA, a.caibros.map(([x]) => x).sort((p, q) => p - q), sem)
  porTelhas(casa, { rombo: remendos, tons: TELHA, sem }, DA_COBERTURA)
  const h = sorteioDaPeca(c.semente, 5161)
  remendos.forEach(([x, y, rx, ry], j) => {
    for (let i = 0; i < 4; i += 1) {
      const ang = VOLTA * h(i, j * 5 + 1)
      const [hx, hy] = [x + Math.cos(ang) * rx * (0.95 + 0.4 * h(i, j * 5 + 2)), y + Math.sin(ang) * ry * (0.95 + 0.4 * h(i, j * 5 + 2))]
      if (Math.abs(hx) < MEIA_X - 9 && Math.abs(hy) < MEIA_Y - 12) porTelhaSolta(casa, TELHA, { x: hx, y: hy, vira: (h(i, j * 5 + 3) - 0.5) * 2.6, sem: 900 + c.semente * 20 + j * 5 + i })
    }
  })
})

// ---------- o queimado ----------

const BRASA = rgb('#e6793f')
const FULIGEM = rgb('#3a3431')
const TELHA_TISNADA: Tons = [misturar(TELHA[0], FULIGEM, 0.55), misturar(TELHA[1], FULIGEM, 0.5), misturar(TELHA[2], rgb('#8d7468'), 0.5)]

const NO_FOGO: readonly Arranjo[] = [
  {
    rombo: [6, 2, 122, 97],
    caibros: [[-90, 1, 1], [-42, ['cume', 0.46], ['beiral', 0.4]], [6, 1, ['cume', 0.3]], [54, ['beiral', 0.5], 1], [102, 1, 1]],
    viga: [[-160, 24, false, true]],
  },
  {
    rombo: [-12, 4, 118, 99],
    caibros: [[-98, 1, 1], [-48, 1, ['cume', 0.5]], [0, ['beiral', 0.44], ['beiral', 0.3]], [48, 1, 1], [94, ['cume', 0.4], 1]],
    viga: [[-160, -34, false, true], [30, 160, true, false]],
  },
]

export const queimado = telhado('telhado-rompido-queimado', 'Telhado queimado, com brasa', (c, cena) => {
  const casa = naCasa(c, cena)
  const a = doDesenho(NO_FOGO, c.semente)
  const sem = 47 + c.semente * 17
  const rombo = redondo(...a.rombo)
  const carvao = queimada(MADEIRA_VELHA, 0.82)
  const brasa: Quebra = { cor: BRASA, brilho: 0.8 }
  porArmacao(casa, carvao, a, sem, brasa)
  porRipas(casa, carvao, rombo, sem, 0.5, brasa)
  porTelhas(casa, { rombo, tons: TELHA, sem, queima: { fuligem: FULIGEM, brasa: BRASA } }, DA_COBERTURA)
  porSoltasNaBeira(casa, TELHA_TISNADA, a.rombo, 13, c.semente)
})

// ---------- o de palha ----------

const DE_COLMO: readonly Arranjo[] = [
  {
    rombo: [-4, 2, 112, 88],
    caibros: [[-104, 1, 1], [-66, 1, ['cume', 0.44]], [-28, 1, 1], [12, ['beiral', 0.4], 1], [50, 1, 1], [90, 1, ['beiral', 0.46]]],
    viga: [[-160, 160, false, false]],
  },
  {
    rombo: [12, -4, 106, 92],
    caibros: [[-90, 1, 1], [-50, ['cume', 0.5], 1], [-10, 1, 1], [30, 1, ['cume', 0.36]], [70, ['beiral', 0.5], 1], [108, 1, 1]],
    viga: [[-160, 40, false, true], [74, 160, true, false]],
  },
]

export const dePalha = telhado('telhado-rompido-de-palha', 'Telhado de palha rompido', (c, cena) => {
  const casa = naCasa(c, cena)
  const a = doDesenho(DE_COLMO, c.semente)
  const sem = 59 + c.semente * 17
  porArmacao(casa, MADEIRA_VELHA, a, sem, undefined, 6.4)
  // As varas de través, onde o colmo era amarrado.
  const h = sorteioDaPeca(c.semente, 5171)
  for (let i = 0; i < 6; i += 1) {
    const hy = (i < 3 ? -1 : 1) * (34 + (i % 3) * 32)
    const corta = -60 + 130 * h(i, 1)
    if (h(i, 2) < 0.45) porCaibro(casa, MADEIRA_VELHA, { de: [-150, hy], ate: [150, hy + (h(i, 3) - 0.5) * 5], larga: 4.4, partidas: [false, false] }, sem + 90 + i)
    else {
      porCaibro(casa, MADEIRA_VELHA, { de: [-150, hy], ate: [corta - 16, hy + (h(i, 4) - 0.5) * 9], larga: 4.4, partidas: [false, true] }, sem + 90 + i)
      if (h(i, 5) < 0.7) porCaibro(casa, MADEIRA_VELHA, { de: [corta + 30, hy + (h(i, 6) - 0.5) * 9], ate: [150, hy], larga: 4.4, partidas: [true, false] }, sem + 100 + i)
    }
  }
  porColmo(casa, { rombo: redondo(...a.rombo), tons: PALHA, sem }, { ...DA_COBERTURA, dist: 11 })
})
