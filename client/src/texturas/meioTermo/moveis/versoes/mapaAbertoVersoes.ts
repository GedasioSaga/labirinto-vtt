/**
 * As VERSÕES do mapa aberto (22/12/2026, item 16 do goal): a 1ª, mapa de ilha, é o desenho de `../mapaAberto.ts`.
 *
 * - NÁUTICA: a carta do piloto: quase toda mar, a costa nos dois cantos, os rumos saindo de duas rosas, a moldura de
 *   graus em claro e escuro, o COMPASSO de latão aberto em cima e um peso redondo segurando a ponta. Só um lado enrola.
 * - CASTELO: a planta de quem constrói (ou assalta) um castelo: a muralha grossa com torres redondas, o portão, a torre
 *   de menagem, as casas no pátio e o fosso; o papel tem os VINCOS de dobra e uma régua de madeira em cima.
 * - ENROLADO: o mapa fechado: o tubo grosso com a fita azul em laço, a beira que não fechou mostrando o mar e a costa e
 *   um rolo menor atravessado por baixo.
 */
import { misturar, type Rgb } from '../../../ruido'
import { caixa, elipse, poligono, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { levada, porNoLugar, type Lugar } from '../apoioDosCaixotes'
import {
  claridade, distanciaAoTraco, ESCURO_DO_PAPEL, laco, liso, LUZ_MAXIMA_DO_PAPEL, luzNaCoisa, noLugar, noTamanho, risco, rolo, tingir, traco, vareta, voltaDaFita, type Risco, type Rolo,
} from '../apoioDosLivrosEPapeis'
import { COSTA, folhaDoMapa, ilha, MAR, PAPEL_DO_MAPA, PAPEL_DO_MAPA_FUNDO, PEGADA_DO_MAPA, pontaEnrolada, rosaDosVentos, rota, tingirCosta } from '../mapaAberto'
import type { VersoesDesenhadas } from '.'

const LATAO: MaterialDaPeca = { classe: 'metal', rgb: [0xa8, 0x88, 0x4c] }
const ACO: MaterialDaPeca = { classe: 'metal', rgb: [0x9c, 0xa2, 0xa4] }

// ---------- a carta náutica ----------

/** Os rumos: raios finos saindo de um ponto, de 1/16 em 1/16 de volta. */
function rumos(cx: number, cy: number): Risco {
  const passo = Math.PI / 8
  return (px, py, s, escala) => {
    const [x, y] = [px - cx, py - cy]
    const longe = Math.hypot(x, y)
    if (longe < 2) return
    const a = Math.atan2(y, x)
    const d = Math.sin(Math.abs(a - Math.round(a / passo) * passo)) * longe
    tingir(s, COSTA, 0.34 * traco(d, 0.24, escala))
  }
}

/** A moldura de graus: dois fios e, entre eles, os tijolinhos claros e escuros. */
function molduraDeGraus(a: number, b: number): Risco {
  return (px, py, s, escala) => {
    const d = Math.max(Math.abs(px) - a, Math.abs(py) - b)
    if (d < -1.8) return
    if (d < 0) tingir(s, PAPEL_DO_MAPA, 0.9)
    if (d < -0.4 && d > -1.4) {
      const ao = Math.abs(px) - a > Math.abs(py) - b ? py : px
      if ((Math.floor(ao / 2.2) & 1) === 0) tingir(s, COSTA, 0.75)
    }
    tingir(s, COSTA, 0.8 * Math.max(traco(d, 0.3, escala), traco(d + 1.7, 0.26, escala)))
  }
}

const CABO = ilha(-15.5, -9.5, 10, 6.6, 1.9, 0.9)
const PONTA_DE_TERRA = ilha(12, 11.5, 11, 5.4, 0.4, 0.9)
const ILHEU = ilha(4.6, -4.6, 2, 1.4, 2.9, 0.8)

const desenhoNautico: Risco = (x, y, s, escala) => {
  tingirCosta(Math.min(CABO(x, y), PONTA_DE_TERRA(x, y), ILHEU(x, y)) + ruido(x * 0.8 + 9, y * 0.8) * 0.9, s, escala)
}

/** O compasso aberto: a cabeça redonda, as duas pernas de latão e as pontas de aço. */
function compasso(c: ContextoDoMovel, cena: Cena, cabeca: Ponto, pes: readonly [Ponto, Ponto], sem: number): void {
  const P = c.peca
  const L = cena.partes
  const sombra = { dist: 1.5, forca: 0.42, suave: 0.7 }
  pes.forEach((pe, i) => {
    const em = (t: number): Ponto => [cabeca[0] + (pe[0] - cabeca[0]) * t, cabeca[1] + (pe[1] - cabeca[1]) * t]
    const ponta = vareta(em(0.6), em(1), 0.36)
    const perna = vareta(em(0.05), em(0.66), 0.78)
    cena.sombras.push({ forma: perna, z: 2, forca: 0.2 })
    L.push(P(ponta, ACO, { bisel: 0.36, contorno: 0.2, metal: 0.24, tom: 0.86, semente: sem + i, projeta: sombra }))
    L.push(P(perna, LATAO, { bisel: 0.45, contorno: 0.22, metal: 0.16, tom: i === 0 ? 1.02 : 0.92, semente: sem + 2 + i, projeta: sombra }))
  })
  L.push(P(elipse(cabeca[0], cabeca[1], 1.75, 1.75), LATAO, { bisel: 0.5, contorno: 0.24, metal: 0.16, tom: 0.98, semente: sem + 5, projeta: sombra }))
  L.push(P(elipse(cabeca[0], cabeca[1], 0.6, 0.6), ACO, { bisel: 0.5, contorno: 0.3, metal: 0.24, tom: 0.7, semente: sem + 6 }))
}

/** O peso de latão: o disco com o degrau e o botão no meio. */
function pesoRedondo(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, sem: number): void {
  const P = c.peca
  const corpo = elipse(x, y, r, r)
  cena.sombras.push({ forma: corpo, z: 5, forca: 0.3 })
  cena.partes.push(
    P(corpo, LATAO, { bisel: r * 0.24, contorno: 0.24, metal: 0.18, tom: 0.88, semente: sem, projeta: { dist: 1.9, forca: 0.44, suave: 0.9 } }),
    P(elipse(x, y, r * 0.62, r * 0.62), LATAO, { bisel: 0.4, contorno: 0.24, metal: 0.24, recesso: { k: 0.6, forca: 0.24 }, semente: sem + 1 }),
    P(elipse(x, y, r * 0.3, r * 0.3), LATAO, { bisel: r * 0.14, contorno: 0.24, metal: 0.16, tom: 1.04, semente: sem + 2, projeta: { dist: 0.9, forca: 0.34, suave: 0.5 } }),
  )
}

// ---------- a planta de castelo ----------

const PEDRA_NA_PLANTA: Rgb = [0x6a, 0x54, 0x40]
/** A muralha, no sentido do relógio a partir do portão, e as torres dela. */
const MURALHA: readonly Ponto[] = [[-3.4, 6.2], [-11.4, 5.6], [-12, -4.8], [-3.6, -6.8], [5.4, -5.4], [6.2, 5.4], [0.4, 6.2]]
const TORRES: readonly Ponto[] = [[-11.4, 5.6], [-12, -4.8], [-3.6, -6.8], [5.4, -5.4], [6.2, 5.4]]

const plantaDoCastelo: Risco = (px, py, s, escala) => {
  const daMuralha = distanciaAoTraco(px, py, MURALHA)
  const dentro = poligono(MURALHA).d(px, py) < 0
  let torre = Infinity
  for (const [x, y] of TORRES) torre = Math.min(torre, Math.hypot(px - x, py - y))
  const portao = Math.min(Math.hypot(px + 3.4, py - 6.2), Math.hypot(px - 0.4, py - 6.2))
  // O fosso em volta, o pátio claro, a muralha grossa e as torres em anel.
  const fora = Math.min(daMuralha, torre - 1, portao)
  if (!dentro && fora < 3.2) tingir(s, MAR, 0.75 * Math.min(1, (3.2 - fora) * escala))
  if (dentro) tingir(s, [0xec, 0xe0, 0xbc], 0.6)
  if (py > 6.4 && Math.abs(px + 1.5) < 1.3) tingir(s, [0xc0, 0xa2, 0x70], 0.9)
  tingir(s, PEDRA_NA_PLANTA, 0.95 * traco(daMuralha, 0.75, escala))
  tingir(s, PAPEL_DO_MAPA, 0.9 * traco(torre, 1.5, escala))
  tingir(s, PEDRA_NA_PLANTA, 0.95 * Math.max(traco(torre - 1.6, 0.55, escala), traco(portao, 1.2, escala)))
}

/** A torre de menagem, as casas do pátio e o poço: caixas de traço fino. */
const casasDoPatio: readonly Risco[] = [
  risco([[-1.2, -3.6], [2.9, -3.2], [2.6, 0.7], [-1.5, 0.3]], 0.62, PEDRA_NA_PLANTA, 0.95, true),
  risco([[0.8, -3.4], [0.5, 0.5]], 0.34, PEDRA_NA_PLANTA, 0.8),
  risco([[-10, 1.4], [-6.6, 1.7], [-6.8, 4.2], [-10.2, 3.9]], 0.36, PEDRA_NA_PLANTA, 0.85, true),
  risco([[-8.4, 1.6], [-8.6, 4]], 0.28, PEDRA_NA_PLANTA, 0.7),
  risco([[-9.8, -3.2], [-5.4, -4.4], [-4.8, -2.2], [-9.2, -1]], 0.36, PEDRA_NA_PLANTA, 0.85, true),
  (px, py, s, escala) => tingir(s, PEDRA_NA_PLANTA, 0.85 * traco(Math.hypot(px + 4.4, py - 1.6) - 0.9, 0.32, escala)),
]

/** Do lado da planta: a seta do norte, a escala e as notas de medida. */
const notasDaPlanta: readonly Risco[] = [
  risco([[13, -2.4], [13, -7.4]], 0.32, COSTA, 0.85),
  risco([[11.7, -5.8], [13, -7.6], [14.3, -5.8]], 0.36, COSTA, 0.9),
  ...[0, 1, 2, 3].map((i) => risco([[10.8, 0.2 + i * 1.9], [i % 2 === 0 ? 15.4 : 14, 0.2 + i * 1.9]], 0.38, COSTA, 0.62)),
]

/** Os vincos de quem dobrou a planta em seis: o papel sobe de um lado do vinco e desce do outro. */
function vincos(c: ContextoDoMovel): Risco {
  const luz = luzNaCoisa(c.giro, 0)
  const dobra = (d: number): number => (Math.abs(d) > 2.4 ? 0 : -Math.sign(d) * 0.3 * (1 - Math.abs(d) / 2.4))
  return (px, py, s, escala) => {
    s[3] = Math.min(LUZ_MAXIMA_DO_PAPEL, s[3] + claridade(luz, dobra(px + 6.2) + dobra(px - 6.2), dobra(py)))
    s[3] -= 0.1 * Math.max(traco(px + 6.2, 0.24, escala), traco(px - 6.2, 0.24, escala), traco(py, 0.24, escala))
  }
}

/** A régua de madeira com os riscos da medida. */
function regua(c: ContextoDoMovel, cena: Cena, q: Lugar, meio: number, sem: number): void {
  const forma = caixa(-meio, -1.35, meio, 1.35, 0.3)
  cena.sombras.push(contato(levada(forma, q), 0.24))
  porNoLugar(c, cena, q)(forma, { classe: 'madeira', rgb: [0xb4, 0x8a, 0x54] }, { tabua: 0, bisel: 0.4, contorno: 0.24, semente: sem, projeta: { dist: 1, forca: 0.4, suave: 0.6 } })
  porNoLugar(c, cena, q)(forma, liso([0x5c, 0x44, 0x2c]), {
    tabua: 0,
    bisel: 0,
    contorno: 0,
    semente: sem + 1,
    textura: noLugar(q, (px, py, s, escala) => {
      const i = Math.round(px / 1.5)
      const fundo = i % 4 === 0 ? 0.35 : -0.5
      s[5] = py < fundo ? 0.8 * traco(px - i * 1.5, 0.24, escala) : 0
    }),
  })
}

// ---------- o mapa enrolado ----------

const TUBO: Rolo = { x: 0, y: 1, ang: -0.1, meio: 16.6, r: 4, cor: PAPEL_DO_MAPA, sem: 9741, bocas: [1], beira: -0.72 }
const TUBO_DE_BAIXO: Rolo = { x: 0.8, y: 3.2, ang: 0.36, meio: 14.8, r: 2.6, cor: misturar(PAPEL_DO_MAPA, PAPEL_DO_MAPA_FUNDO, 0.5), sem: 9751, bocas: [-1, 1] }
const AZUL_DA_FITA: Rgb = [0x4c, 0x62, 0x82]
/** Quanto a beira solta do mapa sai de trás do tubo (px). */
const SOBRA = 4.6

/**
 * A beira solta, do lado da luz: a última volta do mapa que não fechou com o resto e mostra o desenho de dentro, o mar,
 * a costa e o fim da rota. É ela que diz que o rolo é um MAPA, e não um pergaminho.
 */
function beiraSolta(c: ContextoDoMovel, cena: Cena, q: Rolo): void {
  const { meio, r, sem } = q
  const luz = luzNaCoisa(c.giro, q.ang)
  const alto = -r - SOBRA
  const tira = poligono([[-meio + 0.4, 0], [meio - 0.6, 0], [meio - 1, -r], [meio - 0.4, alto + 0.5], [meio * 0.35, alto], [-meio * 0.3, alto + 0.6], [-meio + 0.2, alto + 0.1], [-meio + 0.7, -r]])
  cena.sombras.push(contato(levada(tira, q), 0.28), { forma: levada(tira, q), z: 2, forca: 0.22 })
  porNoLugar(c, cena, q)(tira, liso(PAPEL_DO_MAPA), {
    tabua: 0,
    bisel: 0,
    contorno: 0.18,
    semente: sem + 9,
    projeta: { dist: 1, forca: 0.34, suave: 0.7 },
    textura: noLugar(q, (px, py, s, escala) => {
      // O papel sobe da beira até sumir na volta do tubo.
      const subida = Math.max(0, Math.min(1, (py - alto) / SOBRA))
      tingirCosta(py - alto - 1.9 - 0.8 * Math.sin(px * 0.42 + 0.4) - 0.5 * Math.sin(px * 1.1 + 1) + ruido(px, py) * 0.6, s, escala)
      s[3] += claridade(luz, 0, 0.35 * subida * subida) + ruido(px * 0.2 + sem, py * 0.3) * 0.08 - 0.44 * Math.max(0, subida - 0.75)
    }),
  })
}

// ---------- as três ----------

export const versoesDoMapaAberto: VersoesDesenhadas = {
  nautica: (c, movel) => {
    noTamanho(c, movel, PEGADA_DO_MAPA, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      folhaDoMapa(c, cena, 18.2, 10, 9701, [
        desenhoNautico,
        rumos(-6.6, 3.6),
        rumos(9.6, -3.4),
        rosaDosVentos(-6.6, 3.6, 3.2),
        rota([[-9.4, -1.6], [-4, -2.6], [1, -1], [4, 2.4], [7.6, 3.4]]),
        molduraDeGraus(16.6, 8.9),
      ], [[1, -1, 1.2]])
      pontaEnrolada(c, cena, -1, 17.2, 10.2, 2.1, 9711)
      compasso(c, cena, [2.6, -7], [[-1.8, 5.6], [9.6, 3.8]], 9721)
      pesoRedondo(c, cena, 14.6, 6.6, 2.9, 9731)
    })
  },
  castelo: (c, movel) => {
    noTamanho(c, movel, PEGADA_DO_MAPA, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      folhaDoMapa(c, cena, 18.6, 10.2, 9761, [plantaDoCastelo, ...casasDoPatio, ...notasDaPlanta], [[-1, 1, 1.1], [1, -1, 1.2]], vincos(c))
      regua(c, cena, { x: 11.4, y: 8.2, ang: -0.22 }, 7, 9771)
    })
  },
  enrolado: (c, movel) => {
    noTamanho(c, movel, PEGADA_DO_MAPA, (cena) => {
      cena.corDoPiso = ESCURO_DO_PAPEL
      rolo(c, cena, TUBO_DE_BAIXO)
      beiraSolta(c, cena, TUBO)
      const por = rolo(c, cena, TUBO)
      voltaDaFita(c, por, TUBO, -1.4, 1.1, AZUL_DA_FITA)
      laco(por, -1.4, 0.4, 0.12, 1.1, AZUL_DA_FITA, 9745)
    })
  },
}
