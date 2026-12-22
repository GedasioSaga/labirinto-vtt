/**
 * As versões do ESPANTALHO VISTO DE CIMA (22/12/2026, item 16 do goal, família "Horta e quintal"). A 1ª, de braços de pano, é
 * `montarEspantalhoDeCima`; aqui ficam as outras três:
 *
 * - DE BRAÇOS DE PALHA: dois feixes grossos amarrados na vara, de colete no lugar do casaco;
 * - COM UM CORVO NO OMBRO: o de pano, com o pássaro de través no braço direito e a sombra dele no pano;
 * - CAÍDO: a vara partiu e ele está de costas no chão, de cara para cima, com o chapéu rolado e a palha saindo. É o único
 *   que mostra o rosto, e o único de sombra curta: sem a cruz no chão, ele não está mais de guarda.
 *
 * Todas são desenhadas na pegada de partida e crescem por igual. Lugares: `pano` e `madeira`.
 */
import type { VersoesDesenhadas } from '.'
import { hash, passoSuave, type Rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { cadeia, elipse, elipseGirada, poligono, type Forma, type Ponto } from '../formas'
import { contato, ruido, type Cena, type Textura } from '../motor'
import { curvaMole, degrausDaLuz, escadaDoPano, porFeixe, porTalo, type Escada } from '../apoioDaHortaEQuintal'
import { porCavacos, porCorda, porDegrau, porLascas, tonsDaCerca } from '../apoioDasCercas'
import { claridade, liso, luzNaCoisa, noTamanho } from '../apoioDosLivrosEPapeis'
import { ALTURA_DOS_BRACOS, ESCURO_DO_ESPANTALHO, PARTIDA, porChapeu, porDePano, porRemendo, sombraEmCruz, texDoCasaco } from '../espantalhoDeCima'

const naPartida = (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel => (c, cena) => {
  noTamanho(c, cena, PARTIDA, (nela) => {
    nela.corDoPiso = ESCURO_DO_ESPANTALHO
    desenhar(c, nela)
  })
}

// ---------- de braços de palha ----------

/** O braço de palha de um lado: três feixes, um saindo de dentro do outro, com a corda em cada emenda. */
function bracoDePalha(c: ContextoDoMovel, cena: Cena, lado: -1 | 1, sem: number): Forma[] {
  const cai = lado === -1 ? 1.4 : 0.5
  const y = (x: number): number => cai * (x / 33) ** 2 * 1.6 - 0.2
  const feixe = (de: number, ate: number, pe: number, ponta: number, k: number, tom: number): Forma =>
    porFeixe(c, cena, { de: [lado * de, y(de)], ate: [lado * ate, y(ate) + (hash(k, sem, 781) - 0.5) * 1.6], pe, ponta, sem: sem + k * 3, tom, desigual: 0.34 }, { projeta: { dist: 1.2, forca: 0.36, suave: 0.8 } })
  const formas = [feixe(23, 33.2, 3, 6.2, 1, 3.5), feixe(13.4, 26.6, 4, 5.4, 2, 3.8), feixe(4, 17, 4.6, 6.2, 3, 4)]
  for (const [i, onde] of [14.6, 24.2].entries()) {
    for (let k = 0; k < 2; k += 1) {
      const x = lado * (onde + k * 1.7)
      const meia = 4.2 - i * 0.7
      porCorda(c, cena, [[x - 0.5, y(onde) - meia], [x + 0.3, y(onde)], [x + 0.4, y(onde) + meia]], 0.95, Math.PI / 2, k + i)
    }
  }
  return formas
}

/** O colete: as duas metades do pano no ombro, abertas na frente, com a palha do peito no meio. */
function porColete(c: ContextoDoMovel, cena: Cena): Forma {
  const escada = escadaDoPano(c.m.pano.rgb)
  const forma: Forma = {
    b: [-13.4, -13, 13.4, 14.4],
    d: (x, y) => {
      const [dx, dy] = [x / 11.6, (y - 0.7) / 11.9]
      const h = (Math.abs(dx) ** 2.6 + Math.abs(dy) ** 2.6) ** (1 / 2.6)
      return (h - 1 - 0.13 * ruido(x * 0.24 + 4, y * 0.24)) * 11.4
    },
  }
  cena.partes.push(c.peca(forma, liso(escada[3]), { bisel: 0, contorno: 0.16, projeta: { dist: 1.6, forca: 0.42, suave: 1 }, semente: 5, textura: texDoCasaco(c, escada, 9) }))
  return forma
}

const palha = naPartida((c, cena) => {
  const { escada } = tonsDaCerca(c.m.madeira)
  // A vara passa por dentro da palha: só as pontas aparecem.
  porTalo(c, cena, { pontos: [[-30.6, 1.6], [0, 0], [31, 0.5]], r: 1.6, escada, tom: 2.4, sem: 9 }, { contorno: 0.22 })
  const bracos = [...bracoDePalha(c, cena, -1, 61), ...bracoDePalha(c, cena, 1, 74)]
  const colete = porColete(c, cena)
  const aba = porChapeu(c, cena, { x: 0.5, y: -1.1, r: 12.3, giro: 2.5, sem: 29 }, { dist: 3.4, forca: 0.5, suave: 2 })
  sombraEmCruz(c, cena, [colete, ...bracos], aba)
})

// ---------- com o corvo ----------

/** As penas: ardósia quase preta, com o brilho frio nas asas. */
const PENAS: Escada = [[0x2b, 0x2b, 0x31], [0x37, 0x38, 0x40], [0x48, 0x4b, 0x55], [0x64, 0x69, 0x76], [0x90, 0x97, 0xa3]]
const BICO: Rgb = [0x8a, 0x7e, 0x6a]
const OLHO: Rgb = [0xdc, 0xd6, 0xc0]

/** Um corvo pousado, visto de cima, com o bico para `rumo`: o rabo em leque, as duas asas fechadas e a cabeça virada. */
function porCorvo(c: ContextoDoMovel, cena: Cena, x: number, y: number, rumo: number, t: number): Forma {
  const luz = luzNaCoisa(c.giro, 0)
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (u: number, v: number): Ponto => [x + (u * co - v * si) * t, y + (u * si + v * co) * t]
  const mole = (pontos: readonly Ponto[]): Forma => {
    const volta = [...pontos, pontos[0], pontos[1]]
    return poligono(curvaMole(volta, 4).slice(4))
  }
  /** As penas correm para o rabo; de um lado da espinha a asa olha para a luz, do outro foge dela. */
  const daAsa = (lado: number, tom: number, listra: number): Textura => (_u, _v, px, py, _p, s) => {
    const [dx, dy] = [(px - x) / t, (py - y) / t]
    const [u, v] = [dx * co + dy * si, dy * co - dx * si]
    const paraALuz = (-si * luz[0] + co * luz[1]) * lado
    const pena = Math.abs(((v * 1.1 + u * 0.24 * lado) % 1) + 1) % 1
    porDegrau(s, PENAS, tom + 1.15 * paraALuz + 0.8 * ruido(u * 0.4 + 3, v * 0.6) - listra * passoSuave(0.7, 0.95, pena) * passoSuave(2, -3, u))
  }
  const rabo = poligono([em(-5, -1.7), em(-11.4, -2.9), em(-12.2, -1), em(-12.5, 1), em(-11.6, 2.9), em(-5, 1.8)])
  const corpo = mole([em(5.2, 0), em(3.6, -3), em(-1, -4), em(-6.6, -2.4), em(-8.4, 0), em(-6.6, 2.4), em(-1, 4), em(3.6, 3)])
  const asa = (l: number): Forma => mole([em(3.8, 2 * l), em(1.6, 4.3 * l), em(-4, 4 * l), em(-10.6, 1.4 * l), em(-6, 0.5 * l), em(0, 0.4 * l)])
  const cabeca = elipseGirada(...em(6.4, -0.8), 3.1 * t, 2.7 * t, rumo - 0.4)
  const bico = poligono([em(8.6, -2.6), em(13, -3), em(9.2, -0.4)])
  const P = c.peca
  const L = cena.partes
  L.push(P(rabo, liso(PENAS[2]), { bisel: 0, contorno: 0.2, projeta: { dist: 1.6, forca: 0.44, suave: 0.9 }, semente: 41, textura: daAsa(1, 1.5, 0.9) }))
  L.push(P(corpo, liso(PENAS[1]), { bisel: 0, contorno: 0.2, projeta: { dist: 2.6, forca: 0.5, suave: 1.3 }, semente: 42, textura: daAsa(1, 1.2, 0) }))
  for (const l of [1, -1]) L.push(P(asa(l), liso(PENAS[2]), { bisel: 0.6, contorno: 0.16, projeta: { dist: 0.6, forca: 0.36, suave: 0.6 }, semente: 43 + l, textura: daAsa(l, 2.2, 1) }))
  L.push(P(bico, liso(BICO), { bisel: 0.5, contorno: 0.2, projeta: { dist: 1.6, forca: 0.4, suave: 0.8 }, semente: 46 }))
  const [cx, cy] = em(6.4, -0.8)
  const daCabeca: Textura = (_u, _v, px, py, _p, s) => {
    porDegrau(s, PENAS, 1.9 + 1.5 * (((px - cx) * luz[0] + (py - cy) * luz[1]) / (3 * t)))
  }
  L.push(P(cabeca, liso(PENAS[2]), { bisel: 0, contorno: 0.18, projeta: { dist: 1, forca: 0.36, suave: 0.8 }, semente: 47, textura: daCabeca }))
  const olho = em(7.6, -2.3)
  L.push(P(elipse(olho[0], olho[1], 0.55 * t, 0.55 * t), liso(OLHO), { bisel: 0, contorno: 0, semente: 48 }))
  return corpo
}

const corvo = naPartida((c, cena) => {
  porDePano(c, cena)
  const corpo = porCorvo(c, cena, 20.4, -0.6, -1.12, 1.12)
  cena.sombras.push({ forma: corpo, z: (ALTURA_DOS_BRACOS + 0.1) * c.g, solta: true, forca: 0.32, suave: 1.8 })
})

// ---------- caído ----------

const SACO: Escada = [[0x6a, 0x5a, 0x46], [0x8a, 0x78, 0x5e], [0xa8, 0x95, 0x76], [0xc0, 0xae, 0x8d], [0xd2, 0xc3, 0xa4]]
const COSTURA: Rgb = [0x4c, 0x3d, 0x33]

/** O casaco de costas no chão: os ombros, as duas mangas abertas e a barra em farrapos. */
function formaDoCaido(ang: number): Forma {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return {
    b: [-26, -15, 26, 19],
    d(x, y) {
      const [u, v] = [x * co + y * si, y * co - x * si]
      const a = Math.abs(u)
      // A manga: cai para o lado do pé, mais larga no punho.
      const manga = Math.max(Math.abs(v + 1.6 - 0.09 * a) - (4.4 + 0.05 * a + 0.9 * ruido(u * 0.2 + 3, v > 0 ? 1.5 : 4.5)), a - 21.4 - 0.9 * ruido(v * 0.6, u > 0 ? 3 : 8))
      const barra = 10.8 + 5 * ruido(u * 0.36 + 2.5, 7.7) + 1.6 * Math.abs(((u + 40) % 5.6) - 2.8)
      const corpo = Math.max(a - 7.2 - 0.13 * (v + 5) - 0.8 * ruido(v * 0.2, u > 0 ? 2 : 6), -5.6 - v, v - barra)
      return Math.min(manga, corpo * 0.9)
    },
  }
}

/** A cabeça de saco, de cara para cima: dois olhos em X e a boca costurada. */
function porCara(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, ang: number): Forma {
  const luz = luzNaCoisa(c.giro, 0)
  const forma: Forma = {
    b: [x - r * 1.2, y - r * 1.2, x + r * 1.2, y + r * 1.2],
    d: (px, py) => {
      const [dx, dy] = [px - x, py - y]
      const h = Math.hypot(dx, dy) || 1e-6
      return h - r * (1 + 0.16 * ruido((dx / h) * 1.5 + 6, (dy / h) * 1.5 + 2))
    },
  }
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const [dx, dy] = [(px - x) / r, (py - y) / r]
    const h2 = Math.min(0.96, dx * dx + dy * dy)
    const k = 0.75 / Math.sqrt(1 - h2)
    porDegrau(s, SACO, 2.6 + 0.9 * degrausDaLuz(claridade(luz, -dx * k, -dy * k)) + 0.9 * ruido(px * 0.4, py * 0.4 + 3))
  }
  cena.partes.push(c.peca(forma, liso(SACO[3]), { bisel: 0, contorno: 0.16, projeta: { dist: 1.8, forca: 0.44, suave: 1.1 }, semente: 61, textura }))
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (u: number, v: number): Ponto => [x + (u * co - v * si) * r, y + (u * si + v * co) * r]
  const risco = (pontos: readonly Ponto[], m: number): void => {
    cena.partes.push(c.peca(cadeia(pontos, m), liso(COSTURA), { bisel: 0, contorno: 0, semente: 62 }))
  }
  for (const l of [-1, 1]) {
    risco([em(0.36 * l - 0.17, -0.3), em(0.36 * l + 0.17, 0.04)], 0.62)
    risco([em(0.36 * l + 0.17, -0.3), em(0.36 * l - 0.17, 0.04)], 0.62)
  }
  risco(curvaMole([em(-0.46, 0.36), em(0, 0.52), em(0.46, 0.34)], 4), 0.5)
  for (const u of [-0.26, 0.02, 0.28]) risco([em(u, 0.34), em(u + 0.02, 0.64)], 0.42)
  return forma
}

const caido = naPartida((c, cena) => {
  const tons = tonsDaCerca(c.m.madeira)
  const ang = -0.2
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const em = (u: number, v: number): Ponto => [u * co - v * si, u * si + v * co]
  // O pé partido da vara, com as lascas novas, e os cavacos.
  porCavacos(c, cena, tons, [[...em(-7, 13.5), 7, 4]], 340)
  const pe = em(1.6, 12.8)
  porLascas(c, cena, tons, { x: pe[0], y: pe[1], rumo: ang + Math.PI / 2, meia: 1.9, comprida: 5.4, sem: 33 })
  // As mãos e a palha da barra saem por baixo do pano.
  const palhas = [
    porFeixe(c, cena, { de: em(-19, -0.4), ate: em(-31.5, 2), pe: 2.4, ponta: 6, sem: 84, desigual: 0.5 }),
    porFeixe(c, cena, { de: em(19, -0.2), ate: em(31.6, -0.8), pe: 2.4, ponta: 6.2, sem: 95, desigual: 0.5 }),
    porFeixe(c, cena, { de: em(-1, 7), ate: em(-3, 16.2), pe: 4.4, ponta: 7.2, sem: 97, tom: 3.2, desigual: 0.4 }),
  ]
  porTalo(c, cena, { pontos: [em(-26, 0.2), em(0, -1.4), em(26, -1)], r: 1.6, escada: tons.escada, tom: 2.4, sem: 5 }, { contorno: 0.22 })
  const casaco = formaDoCaido(ang)
  const escada = escadaDoPano(c.m.pano.rgb)
  const daCasa = texDoCasaco(c, escada, 21)
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    // O corpo é chato no chão: as rugas do braço servem, viradas para o lado do pano.
    const [a, b] = [x * co + y * si, y * co - x * si]
    if (b > 3.4 && Math.abs(a) < 9) {
      const prega = Math.sin(a * 0.95 + 2.6 * ruido(a * 0.13, b * 0.1 + 5))
      porDegrau(s, escada, 2.5 + 0.85 * prega + 0.9 * ruido(x * 0.15 + 4, y * 0.15) - 0.6 * passoSuave(5, 9, Math.abs(a)))
      return
    }
    daCasa(u, v, a * 0.98, b + 1.4, p, s, escala)
  }
  cena.partes.push(c.peca(casaco, liso(escada[3]), { bisel: 0.8, contorno: 0.16, projeta: { dist: 1.4, forca: 0.42, suave: 0.9 }, semente: 7, textura }))
  porRemendo(c, cena, ...em(3, 7.8), 0.3, 3)
  // A corda que fazia de cinto.
  porCorda(c, cena, [em(-8.6, 3.4), em(0, 4.2), em(8.4, 3)], 0.95, ang, 1)
  const [cx, cy] = em(-2.4, -9.4)
  const cara = porCara(c, cena, cx, cy, 6.8, ang - 0.18)
  const aba = porChapeu(c, cena, { x: 18.4, y: -6.6, r: 11.6, giro: -0.5, sem: 37, pende: 0.7 }, { dist: 2.4, forca: 0.48, suave: 1.4 })
  for (const forma of [casaco, cara, ...palhas]) cena.sombras.push({ forma, z: 6, forca: 0.32, suave: 1.3 })
  cena.sombras.push(contato(casaco, 0.32), { forma: aba, z: 10, suave: 1.6 })
})

export const versoesDoEspantalhoDeCima: VersoesDesenhadas = { palha, corvo, caido }
