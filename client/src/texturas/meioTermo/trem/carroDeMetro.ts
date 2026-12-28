/**
 * O CARRO DE METRÔ visto de cima: o teto claro com a faixa da cor escolhida nas beiras, dois aparelhos de ar, a sanfona de passagem entre
 * os carros e quatro portas de cada lado. O da ponta tem a cabine, com o para-brisa e os faróis; o de trás é o mesmo virado. Desenho
 * próprio, sem marca nem pintura de empresa.
 */
import type { TipoDeVagao } from '../../../types/mapa/trens'
import { abaulado, ACO, caixa, comAlfa, disco, encher, FERRO, gastar, MEIO_ENGATE, mistura, pePor, type Pincel, risco, tons } from './comum'

const TETO = '#cdc7b8'
const CREME = '#e9dcbc'
const VIDRO = '#456272'
const BORRACHA = '#4a4148'

/** As portas de cada lado: o meio de cada uma, do meio do carro para a frente, e o vão, em casas. Iguais nos dois sentidos. */
export const PORTAS_DO_CARRO = { meios: [-2.75, -0.95, 0.95, 2.75], vao: 0.9, folha: 0.13 } as const

/** A passagem entre os carros: um fole de borracha que fecha com o do vizinho. */
function sanfona(g: Pincel, ponta: 1 | -1, meio: number): void {
  const borracha = tons(BORRACHA)
  const x = ponta > 0 ? meio - 0.1 : -meio - MEIO_ENGATE
  caixa(g, x, -0.62, MEIO_ENGATE + 0.1, 1.24, 0.08)
  encher(g, abaulado(g, borracha, 0.62), borracha.fundo, 0.05)
  for (let i = 1; i < 5; i += 1) risco(g, x + (i * (MEIO_ENGATE + 0.1)) / 5, -0.56, x + (i * (MEIO_ENGATE + 0.1)) / 5, 0.56, comAlfa(borracha.luz, 0.4), 0.035)
}

/** O engate da testa que não tem vizinho. */
function engateDaTesta(g: Pincel, meio: number): void {
  const ferro = tons(FERRO)
  caixa(g, meio - 0.2, -0.14, MEIO_ENGATE, 0.28, 0.06)
  encher(g, ferro.sombra, ferro.fundo, 0.05)
  caixa(g, meio + 0.16, -0.2, 0.18, 0.4, 0.06)
  encher(g, ferro.cor, ferro.fundo, 0.045)
}

function aparelhoDeAr(g: Pincel, x: number): void {
  const chapa = tons('#b9b4a8')
  pePor(g, () => {
    caixa(g, x - 0.68, -0.46, 1.36, 0.92, 0.1)
    encher(g, abaulado(g, chapa, 0.46), chapa.fundo, 0.05)
  }, 0.35, 0.1)
  for (const k of [-0.33, 0.33]) {
    disco(g, x + k, 0, 0.25)
    encher(g, tons(FERRO).sombra, chapa.fundo, 0.04)
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2 + k
      risco(g, x + k, 0, x + k + Math.cos(ang) * 0.21, Math.sin(ang) * 0.21, comAlfa(ACO, 0.7), 0.05)
    }
  }
}

export function pintarMetro(g: Pincel, l: number, a: number, cor: string, tipo: Extract<TipoDeVagao, 'metroPonta' | 'metro' | 'metroCauda'>): void {
  // O de trás é a ponta que olha para o outro lado: a luz pintada é igual nos dois sentidos.
  if (tipo === 'metroCauda') g.scale(-1, 1)
  const [t, teto] = [tons(cor), tons(TETO)]
  const [meio, m] = [l / 2, a / 2]
  const temCabine = tipo !== 'metro'
  sanfona(g, -1, meio)
  if (temCabine) engateDaTesta(g, meio)
  else sanfona(g, 1, meio)
  // O corpo na cor escolhida: do alto ele aparece como a faixa em volta do teto. A testa da cabine é mais redonda.
  const corpo = (folga: number, daTesta: number): void => {
    g.beginPath()
    g.roundRect(-meio + folga, -m + folga, l - 2 * folga, a - 2 * folga, [0.16, daTesta, daTesta, 0.16])
  }
  corpo(0, temCabine ? 0.52 : 0.16)
  encher(g, abaulado(g, t, m), t.fundo, 0.06)
  // As portas, na beira: a folha fechada, clara, com o risco do meio.
  for (const x of PORTAS_DO_CARRO.meios) {
    for (const lado of [-1, 1]) {
      const y = lado > 0 ? m - PORTAS_DO_CARRO.folha - 0.02 : -m + 0.02
      caixa(g, x - PORTAS_DO_CARRO.vao / 2, y, PORTAS_DO_CARRO.vao, PORTAS_DO_CARRO.folha, 0.03)
      encher(g, mistura(t.luz, TETO, 0.6), t.fundo, 0.035)
      risco(g, x, y, x, y + PORTAS_DO_CARRO.folha, t.fundo, 0.035)
    }
  }
  // O teto, com as nervuras de fora a fora.
  corpo(0.17, temCabine ? 0.42 : 0.12)
  encher(g, abaulado(g, teto, m - 0.17), teto.fundo, 0.045)
  g.save()
  corpo(0.17, temCabine ? 0.42 : 0.12)
  g.clip()
  for (const y of [-0.62, -0.31, 0.31, 0.62]) risco(g, -meio, y, meio, y, comAlfa(teto.fundo, 0.22), 0.035)
  // A faixa da linha corre o teto, dos dois lados.
  for (const lado of [-1, 1]) risco(g, -meio, lado * (m - 0.29), meio, lado * (m - 0.29), comAlfa(cor, 0.85), 0.11)
  g.restore()
  for (const x of [-1.85, temCabine ? 1.35 : 1.85]) aparelhoDeAr(g, x)
  if (temCabine) {
    // A cabine: a tampa na cor do trem, o para-brisa curvo e a luz de cada lado.
    g.save()
    corpo(0.04, 0.5)
    g.clip()
    g.fillStyle = abaulado(g, t, m)
    g.fillRect(meio - 0.92, -m, 0.92, a)
    risco(g, meio - 0.92, -m, meio - 0.92, m, t.fundo, 0.05)
    risco(g, meio - 0.8, -m, meio - 0.8, m, comAlfa(CREME, 0.85), 0.07)
    g.restore()
    g.beginPath()
    g.moveTo(meio - 0.52, -m + 0.3)
    g.quadraticCurveTo(meio - 0.1, 0, meio - 0.52, m - 0.3)
    g.lineTo(meio - 0.27, m - 0.34)
    g.quadraticCurveTo(meio + 0.06, 0, meio - 0.27, -m + 0.34)
    g.closePath()
    encher(g, VIDRO, t.fundo, 0.04)
    for (const lado of [-1, 1]) {
      risco(g, meio - 0.36, lado * 0.52, meio - 0.24, lado * 0.24, 'rgba(226,240,238,.65)', 0.045)
      disco(g, meio - 0.2, lado * (m - 0.2), 0.085)
      encher(g, '#fff3cf', mistura('#c79a4b', t.fundo, 0.3), 0.03)
    }
  }
  gastar(g, l, a, 4601, 0.35)
}
