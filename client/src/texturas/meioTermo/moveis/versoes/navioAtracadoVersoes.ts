/**
 * As VERSÕES do NAVIO PEQUENO de mapa de cidade (22/12/2026, item 16 do goal): o de dois mastros, o barco de pesca e o de
 * vela aberta, que está chegando. A de partida, de três mastros, é o `montarNavioAtracado` de `../navioAtracado.ts`.
 *
 * Cada uma tem a silhueta dela, que é o que se vê de longe: o de dois mastros é fino e leva o pau da proa; o de pesca é
 * curto e gordo, de convés aberto, com a rede e as caixas; o que chega tem as velas cheias em meia-lua e a esteira.
 */
import { passoSuave, rgb } from '../../../ruido'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { caixa, capsula, elipse, type Forma } from '../formas'
import { ruido, type Cena } from '../motor'
import { levada } from '../apoioDosCaixotes'
import { tingir } from '../apoioDosLivrosEPapeis'
import { limitar, liso, porTom, veio } from '../apoioDoBarcoENavio'
import { noBarco, novoNavioDeCidade, porCabo, porConvesAlto, porDisco, porFundo, porMastrosDeCidade, porPauDaProa, porSombraNoConves, porVergaDeCidade, type Casco, type NavioDeCidade, type NoAlto } from '../navioAtracado'
import type { VersoesDesenhadas } from '.'

// ---------- dois mastros ----------

const CASCO_DE_DOIS: Casco = { popa: -80, proa: 62, meiaBoca: 21.5, naPopa: 0.62, afina: 0.46, cheia: 1.9 }

/** A vela de proa, triangular, enrolada ao longo do pau. */
function porBujarrona(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, de: number, ate: number): void {
  const { k, pano } = n
  const [x0, x1] = [n.xEm(de), n.xEm(ate)]
  const meia = (x: number): number => 2.7 * k * (1 - 0.72 * limitar((x - x0) / (x1 - x0), 0, 1)) + 0.4
  const forma: Forma = { b: [x0, -3.2 * k, x1, 3.2 * k], d: (x, y) => Math.max((Math.abs(y) - meia(x)) * 0.95, x0 - x + (y * y) / (3 * k), x - x1) }
  noBarco(c, cena, n, forma, liso(pano[3]), { bisel: 1, contorno: 0.16, projeta: { dist: 1.8 * k, forca: 0.34, suave: 0.8 } }, (x, y, s) => {
    const doNo = Math.abs(Math.sin(((x - x0) / (6.4 * k)) * Math.PI)) * 2 * k
    porTom(s, pano, 3.8 + 0.8 * ruido(x * 0.2, y * 0.5) - 2 * passoSuave(k, 0.25 * k, doNo))
  })
}

const montarDois: MontarMovel = (c, cena) => {
  const n = novoNavioDeCidade(c, CASCO_DE_DOIS)
  porFundo(c, cena, n)
  porConvesAlto(c, cena, n, -78, -58)
  const pau = porPauDaProa(c, cena, n, 40, 82)
  cena.sombras.push({ forma: pau, z: 22 * n.k, solta: true, suave: 1.6, forca: 0.24 })
  porBujarrona(c, cena, n, 47, 76)
  porMastrosDeCidade(c, cena, n, [{ x: -30, meia: 30, grosso: 4 }, { x: 20, meia: 25 }])
}

// ---------- o barco de pesca ----------

const CASCO_DE_PESCA: Casco = { popa: -60, proa: 64, meiaBoca: 28, naPopa: 0.74, afina: 0.44, cheia: 2.5 }
const REDE = rgb('#8f9a86')

/** A rede amontoada no convés: um monte de malha com as boias. */
function porRede(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, cx: number, cy: number): void {
  const { k } = n
  const x = n.xEm(cx)
  const y = cy * k
  const [rx, ry] = [12.5 * k, 9.5 * k]
  const monte: Forma = { b: [x - rx, y - ry, x + rx, y + ry], d: (px, py) => (Math.hypot((px - x) / rx, (py - y) / ry) - 0.86 - 0.3 * ruido(px * 0.13 / k + 3, py * 0.13 / k + 9)) * ry }
  noBarco(c, cena, n, monte, liso(REDE), { bisel: 3 * k, contorno: 0.2, projeta: { dist: 2.4 * k, forca: 0.4, suave: 1.1 } }, (px, py, s) => {
    // A malha: dois feixes de fio cruzados, largos o bastante para não virar chuvisco de longe.
    const [a, b] = [(px + py) / (2.6 * k), (px - py) / (2.6 * k)]
    const torto = 1.4 * ruido(px * 0.11 / k, py * 0.11 / k)
    s[3] += 0.13 * (Math.sin(a * 2.2 + torto * 3) + Math.sin(b * 2.2 - torto * 3)) + 0.3 * ruido(px * 0.09 / k + 5, py * 0.09 / k)
  })
  for (const [dx, dy] of [[-9, 4], [-3, 8.2], [5, 6.8], [9.6, 0.5]] as const) noBarco(c, cena, n, elipse(x + dx * k, y + dy * k, 1.9 * k, 1.9 * k), liso(rgb('#b5663f')), { bisel: 1, contorno: 0.24, projeta: { dist: 1.2, forca: 0.36, suave: 0.6 } })
}

const montarPesca: MontarMovel = (c, cena) => {
  const n = novoNavioDeCidade(c, CASCO_DE_PESCA)
  const { k, madeira: { escada }, pano } = n
  porFundo(c, cena, n)
  // O porão aberto do meio, com o peixe do dia.
  const [x0, x1] = [n.xEm(-8), n.xEm(17)]
  noBarco(c, cena, n, caixa(x0, -11.5 * k, x1, 11.5 * k, 1.6), liso(escada[4]), { bisel: 1.2, contorno: 0.24, projeta: { dist: 2.2 * k, forca: 0.4, suave: 1 } }, (x, y, s) => porTom(s, escada, 4.2 + 0.6 * veio(x, y, 81)))
  noBarco(c, cena, n, caixa(x0 + 3 * k, -8.6 * k, x1 - 3 * k, 8.6 * k, 0.8), liso(escada[0]), { bisel: 0, contorno: 0, recesso: { k: 2.4 * k, forca: 0.3 } }, (x, y, s) => {
    const escama = ruido(x * 0.34 / k + 3, y * 0.8 / k + 1)
    porTom(s, escada, 0.8)
    tingir(s, [0xa9, 0xb4, 0xb2], 0.85 * passoSuave(-0.02, 0.14, escama))
  })
  porRede(c, cena, n, -34, 3)
  // Duas caixas na proa.
  for (const [cx, cy, ang] of [[34, -8, 0.2], [37, 7, -0.12]] as const) {
    const corpo = levada(caixa(-6.4 * k, -5.2 * k, 6.4 * k, 5.2 * k, 0.8), { x: n.xEm(cx), y: cy * k, ang })
    noBarco(c, cena, n, corpo, liso(escada[4]), { bisel: 1.1, contorno: 0.26, projeta: { dist: 2.6 * k, forca: 0.42, suave: 1 } }, (x, y, s) => {
      const v = (((y - cy * k) % (3.4 * k)) + 3.4 * k) % (3.4 * k)
      porTom(s, escada, 4.5 + 0.6 * veio(x, y, 83) - 1.3 * passoSuave(0.8, 0.2, Math.min(v, 3.4 * k - v)))
    })
  }
  // Um mastro só, com a retranca deitada para a popa e a vela enrolada nela: do alto, uma faixa clara no comprido.
  const antes = cena.partes.length
  const mastro = n.xEm(22)
  const popa = n.xEm(-56)
  for (const lado of [-1, 1]) porCabo(c, cena, n, [mastro, 0], [n.xEm(12), lado * 24 * k])
  porCabo(c, cena, n, [mastro, 0], [n.xEm(60), 0])
  const retranca = capsula(mastro, 0, popa, -6 * k, 1.5 * k)
  noBarco(c, cena, n, retranca, liso(escada[2]), { bisel: 1, contorno: 0.22 }, (x, y, s) => porTom(s, escada, 2.4 + 0.7 * veio(x, y, 85)))
  const ang = Math.atan2(-6 * k, popa - mastro)
  const a = Math.hypot(popa - mastro, 6 * k) / 2 - 5 * k
  const meio = { x: (mastro + popa) / 2 - 2 * k, y: -3 * k, ang }
  const gomo = 8.6 * k
  const cheia = (u: number): number => 3.5 * k * (1 - 0.35 * Math.abs(u / a) ** 2) * (0.74 + 0.26 * Math.sqrt(Math.abs(Math.sin((u / gomo) * Math.PI))))
  const rolo = levada({ b: [-a, -3.6 * k, a, 3.6 * k], d: (u, v) => Math.max((Math.abs(v) - cheia(limitar(u, -a, a))) * 0.9, Math.abs(u) - a) }, meio)
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  noBarco(c, cena, n, rolo, liso(pano[3]), { bisel: 1.1 * k, contorno: 0.16, projeta: { dist: 2.4 * k, forca: 0.36, suave: 1 } }, (x, y, s) => {
    const u = (x - meio.x) * co + (y - meio.y) * si
    const doNo = Math.abs(Math.sin((u / gomo) * Math.PI)) * gomo * 0.32
    porTom(s, pano, 3.8 + 0.9 * ruido(u * 0.12, y * 0.4) - 2.2 * passoSuave(1.1 * k, 0.25 * k, doNo))
  })
  porDisco(c, cena, n, mastro, 4 * k)
  porSombraNoConves(c, cena, n, [levada(retranca, n), levada(rolo, n)], antes)
}

// ---------- de vela aberta, chegando ----------

const CASCO_CHEGANDO: Casco = { popa: -50, proa: 77, meiaBoca: 22, naPopa: 0.66, afina: 0.48, cheia: 2 }
/** O comprimento da esteira (px): ela some antes da beira da pegada. */
const ESTEIRA = 32

/** A vela cheia vista de cima: presa na verga, ela avança em meia-lua para a proa e vira para baixo na beira. */
function porVelaCheia(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, x: number, meia: number, bojo: number, sem: number): Forma {
  const { k, luz, pano } = n
  const frente = (y: number): number => bojo * Math.sqrt(Math.max(0, 1 - (y / meia) ** 2)) ** 1.15 + 1.6 * k
  const forma: Forma = { b: [x - 1, -meia, x + bojo + 2 * k, meia], d: (px, py) => Math.max((px - x - frente(py)) * 0.86, x - 1 - px, Math.abs(py) - meia) }
  noBarco(c, cena, n, forma, liso(pano[3]), { bisel: 1.6 * k, contorno: 0.16, semente: sem, projeta: { dist: 5 * k, forca: 0.36, suave: 1.6 } }, (px, py, s) => {
    const f = limitar((px - x) / frente(py), 0, 1)
    // Quatro panos costurados: a costura corre da verga para a beira.
    const tira = (py / meia) * 2
    const daCostura = Math.abs(tira - Math.round(tira)) * meia * 0.5
    // O alto do bojo olha para cima; dali para a frente o pano vira para baixo.
    const vira = 1.7 * passoSuave(0.45, 1, f) * (luz[0] < 0 ? 1 : -0.25)
    porTom(s, pano, 4.5 - vira - 0.8 * passoSuave(0.16, 0, f) - 0.5 * (py / meia) * Math.sign(-luz[1]) * -1 + 0.8 * ruido(px * 0.06 + sem, py * 0.09) - 0.75 * passoSuave(0.9, 0.2, daCostura))
  })
  return levada(forma, n)
}

const montarChegando: MontarMovel = (c, cena) => {
  const n = novoNavioDeCidade(c, CASCO_CHEGANDO)
  const { k, casco } = n
  const espuma = (x: number, y: number, daBeira: number): number => {
    if (daBeira < 0) return 0
    const px = daBeira / k
    const batida = ruido(x * 0.085 / k + 2, y * 0.13 / k + 6)
    // O bigode da proa: a crista nasce na ponta, colada no casco, solta-se um pouco dele e desmancha antes do meio do navio.
    const atras = (casco.proa - x) / k
    const solta = 0.6 + atras * 0.075
    const crista = passoSuave(1.5 + atras * 0.012, 0.2, Math.abs(px - solta - 1.2 * batida))
    const bigode = atras > -4 ? (0.9 * crista + 0.4 * passoSuave(solta, 0, px)) * passoSuave(92, 26, atras) * passoSuave(-4, 2, atras) : 0
    // A esteira: a água batida atrás da popa. Ela some aos poucos, em fios compridos, e abre uma risca de cada lado.
    const depois = (casco.popa - x) / k
    if (depois < -4) return bigode
    const lado = Math.abs(y) / k
    const larga = 11 + depois * 0.3
    const some = passoSuave(ESTEIRA, 0, depois)
    const fios = 0.62 + 0.75 * ruido(x * 0.045 / k + 2, y * 0.3 / k + 6)
    const meio = 0.62 * fios * passoSuave(larga + 3, larga - 7, lado) * some * some
    const risca = 0.7 * passoSuave(1.9, 0.3, Math.abs(lado - larga - 1.4 - 1.6 * batida)) * some
    return Math.max(bigode, meio, risca)
  }
  porFundo(c, cena, n, espuma)
  porConvesAlto(c, cena, n, -48, -31)
  const alto: NoAlto = []
  const antes = cena.partes.length
  const mastros = [{ x: -19, meia: 27, bojo: 14 }, { x: 18, meia: 30, bojo: 16 }, { x: 50, meia: 20, bojo: 11 }] as const
  mastros.forEach(({ x, meia, bojo }, i) => {
    alto.push(porVelaCheia(c, cena, n, n.xEm(x), meia * k, bojo * k, 91 + i * 7))
    alto.push(porVergaDeCidade(c, cena, n, n.xEm(x), meia * k))
    porDisco(c, cena, n, n.xEm(x) - 3 * k, 3.5 * k)
  })
  porSombraNoConves(c, cena, n, alto, antes)
}

export const versoesDoNavioAtracado: VersoesDesenhadas = { dois: montarDois, pesca: montarPesca, chegando: montarChegando }
