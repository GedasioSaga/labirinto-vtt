/**
 * A cidade que já vem pronta na página, na folha de provas e no teste: feita com os mesmos gestos do mestre
 * (praça, ruas, bairro, muralha), com semente. Três desenhos de rua, porque a cidade de verdade não é grade:
 * em volta da praça, cruz torta com travessas, e duas ruas compridas com degraus.
 */
import { comprimento, mistura, sorte } from './contas.js'
import { criarEstado, porBairro, porMuralha, porPraca, porRua } from './cidade.js'

const VOLTA = Math.PI * 2

const TRACADOS = ['redondo', 'grade', 'torto']
/** A cidade murada com as escolhas do mestre; sem nenhuma, a de sempre. */
export function cidadeMurada(semente, jeito = null) {
  if (!jeito) return cenaPronta(semente)
  const { tamanho = 100, tracado, muralhas = 1, torres, ruas = 4, praca = 100, campo = 0 } = jeito
  const [largura, altura] = [200, 185].map((v) => Math.round((v * tamanho) / 100) + campo * 2)
  return { ...cenaPronta(semente, { largura, altura, muralha: muralhas > 0, dupla: muralhas > 1, torres, avenidas: ruas, daPraca: praca / 100, campo, ...(tracado ? { jeito: TRACADOS.indexOf(tracado) } : null) }), jeito }
}

export function cenaPronta(semente, { largura = 200, altura = 185, muralha = true, paleta = 'barro', jeito = Math.floor(sorte(semente, 1) * 3), dupla = false, torres, avenidas = 4, daPraca: escalaDaPraca = 1, campo = 0 } = {}) {
  const q = (k) => sorte(semente, 2, k) - 0.5
  const cx = largura / 2 + q(0) * 10
  const cy = altura / 2 + q(1) * 10
  const mx = largura / 2
  const my = altura / 2
  const ondas = [q(2) * 0.17, q(3) * 0.13, q(4) * VOLTA, q(5) * VOLTA]
  /** Ponto na direção `a`, na fração `f` do caminho até a beira do bairro (80 x 75, com ondas). */
  const beira = (a, folga = 0) => {
    const r = 1 + ondas[0] * Math.sin(2 * a + ondas[2]) + ondas[1] * Math.sin(3 * a + ondas[3])
    const s = (Math.abs(Math.cos(a)) ** 2.5 + Math.abs(Math.sin(a)) ** 2.5) ** (-1 / 2.5)
    return [mx + Math.cos(a) * ((mx - 20 - campo) * r * s * 1.03 + folga), my + Math.sin(a) * ((my - 17.5 - campo) * r * s * 1.03 + folga)]
  }
  const rumo = (a, f) => {
    const [x, y] = beira(a)
    return [mistura(cx, x, f), mistura(cy, y, f)]
  }
  const ateOMapa = (a) => {
    const [x, y] = beira(a)
    const dx = x - cx
    const dy = y - cy
    const t = Math.min(dx > 0 ? (largura - cx) / dx : -cx / dx, dy > 0 ? (altura - cy) / dy : -cy / dy)
    return [cx + dx * t, cy + dy * t]
  }

  let e = criarEstado(largura, altura, semente)
  const gesto = (r) => { e = r.estado }
  const praca = []
  const lados = 5 + Math.floor(sorte(semente, 3) * 3)
  for (let k = 0; k < lados; k += 1) {
    const a = ((k + q(10 + k) * 0.35) / lados) * VOLTA
    praca.push([cx + Math.cos(a) * (10.5 + q(20 + k) * 3) * escalaDaPraca, cy + Math.sin(a) * (9 + q(30 + k) * 3) * escalaDaPraca])
  }
  gesto(porPraca(e, praca))

  const giro = q(6) * 0.5
  const daPraca = (a) => [cx + Math.cos(a) * 9.5 * escalaDaPraca, cy + Math.sin(a) * 8.5 * escalaDaPraca]
  const saida = (a, largo, k) => {
    const meio = rumo(a + q(40 + k) * 0.35, 0.55)
    gesto(porRua(e, [daPraca(a), meio, rumo(a + q(50 + k) * 0.12, 1.04), ateOMapa(a + q(50 + k) * 0.12)], { largura: largo, chao: largo > 3 ? 'paralelepipedo' : 'cascalho' }))
  }
  // As duas ruas largas: de um lado a outro do mapa, passando pela praça.
  for (let k = 0; k < avenidas; k += 1) saida(giro + (k / avenidas) * VOLTA + (q(60 + k) * 0.3 * 4) / Math.max(4, avenidas), k % 2 ? 3.5 : 4, k)

  if (jeito === 0) {
    const anel = []
    for (let k = 0; k < 14; k += 1) anel.push(rumo((k / 14) * VOLTA, 0.56 + q(70 + k) * 0.07))
    gesto(porRua(e, [...anel, anel[0]], { largura: 3 }))
    for (let k = 0; k < 4; k += 1) {
      const a = giro + ((k + 0.5) / 4) * VOLTA + q(90 + k) * 0.3
      gesto(porRua(e, [rumo(a, 0.56), rumo(a + q(94 + k) * 0.2, 0.76), rumo(a, 0.94)], { largura: 2.5, chao: 'cascalho' }))
    }
  } else {
    const deitada = (f, k) => [0.06, 0.35, 0.65, 0.94].map((t, i) => [mistura(20 + campo, largura - 20 - campo, t), mistura(17 + campo, altura - 17 - campo, f) + q(100 + k * 4 + i) * 9])
    const empe = (f, k) => [0.06, 0.35, 0.65, 0.94].map((t, i) => [mistura(20 + campo, largura - 20 - campo, f) + q(140 + k * 4 + i) * 9, mistura(17 + campo, altura - 17 - campo, t)])
    const nosDois = jeito === 1
    const cortar = (linha) => linha.filter(([x, y]) => {
      const [bx, by] = beira(Math.atan2((y - my) * (mx - 20 - campo), (x - mx) * (my - 17.5 - campo)))
      return comprimento(x - mx, y - my) < comprimento(bx - mx, by - my) + 1
    })
    // No terceiro desenho as travessas correm inclinadas, e a cidade perde o ar de tabuleiro.
    const inclina = (linha, f) => linha.map(([x, y]) => [x + (y - my) * f, y - (x - mx) * f])
    const travessas = nosDois ? [deitada(0.27, 0), deitada(0.74, 1), empe(0.27, 2), empe(0.75, 3)] : [inclina(deitada(0.24, 0), 0.28), inclina(deitada(0.77, 1), 0.22), inclina(empe(0.23, 2), 0.2), inclina(empe(0.78, 3), 0.3)]
    for (const t of travessas) {
      const linha = cortar(t)
      if (linha.length > 1) gesto(porRua(e, linha, { largura: 3, chao: 'cascalho' }))
    }
  }

  const contorno = []
  const muro = []
  for (let k = 0; k < 40; k += 1) contorno.push(beira((k / 40) * VOLTA))
  const quinas = 13 + Math.floor(sorte(semente, 7) * 4)
  for (let k = 0; k <= quinas; k += 1) muro.push(beira(((k % quinas) / quinas) * VOLTA + q(200 + (k % quinas)) * 0.12, 5.2 + q(220 + (k % quinas)) * 1.4))
  gesto(porBairro(e, contorno, { semente, paleta, escolhas: { tamanho: 0.4, aperto: 0.9 } }))
  const doMuro = torres ? { cadaTorre: torres } : {}
  if (muralha) gesto(porMuralha(e, muro, doMuro))
  // A de dentro é a muralha velha: a cidade cresceu para fora dela.
  if (dupla) gesto(porMuralha(e, Array.from({ length: 12 }, (_, k) => rumo(((k % 11) / 11) * VOLTA + q(240 + (k % 11)) * 0.12, 0.66 + q(260 + (k % 11)) * 0.04)), doMuro))
  return e
}
