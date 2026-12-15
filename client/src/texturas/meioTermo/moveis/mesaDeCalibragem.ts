/**
 * MESA DE CALIBRAGEM (14/12/2026, as peças de torre militar em ruína), de 2 x 1,5 casas, vista de frente e um nada do
 * alto, para o tampo aparecer: a mesa de nogueira onde as bússolas são estudadas. No meio, o BERÇO de latão segura a
 * esfera de vidro ABERTA em duas metades, uma em cada braço do garfo, e a agulha fica no pino, entre elas. Na frente, o
 * TRILHO graduado com o ÍMÃ em ferradura, de ferro pintado de vinho e as pontas nuas, correndo nele. À esquerda, o
 * CADERNO aberto com as linhas de anotação (sem letra) e o lápis, debaixo da LÂMPADA de mesa, que tem o pé pesado e a
 * cúpula de latão. À direita, a BANDEJA de latão com as CINCO AGULHAS enfileiradas e, por cima dela, a LUPA no braço
 * preso na quina de trás. No tampo, os RISCOS do compasso de pontas: dois arcos e o furinho do centro.
 *
 * Todas as agulhas apontam a ponta vermelha para baixo na folha, a frente da mesa, como as da estante de bússolas.
 *
 * DE FRENTE na 3/4 (perfil `EM_PE`): cada instrumento mostra a silhueta, e debaixo do tampo aparece o chão, com a sombra
 * da mesa. DE CIMA na vista de cima (15/12/2026, a crítica: a de cima repetia a elevação de frente): o tampo inteiro
 * de 2 x 1,5 casas com os instrumentos vistos do alto, os riscos do compasso perto do berço, só as pontas das pernas
 * nas quinas e a sombra para baixo à direita.
 *
 * MATERIAIS: `tampo` (a mesa inteira: tampo, saia, gaveta e pernas) e `instrumentos` (o latão do berço, do trilho, da
 * lâmpada, da lupa, da bandeja e dos pinos). O vidro, as agulhas, o papel e o ímã têm cor própria. ESCALA: o
 * desenho é feito em 112 x 84 (56 por casa) e cresce inteiro com o lado mais justo, centrado.
 */
import type { Rgb } from '../../ruido'
import { batida, naEscala, por, tingir as porTom, tonsDe, type EscalaDeTons, type Pintura, type Prancheta } from './canhaoColossal'
import type { MontarMovel } from './contexto'
import { agulha } from './doBussola/vidro'
import { latao, lataoDeTraves, madeira, PARA_A_FRENTE, sombraNoFundo, type TonsDaEstante } from './doEstanteDeBussolas/bussolas'
import { anel, barra, caixa, cadeia, capsula, dentroDe, elipse, poligono, uniao, type Forma, type Ponto } from './formas'
import { contato, ruido } from './motor'
import { pisoDaCor, suave, tingir } from './pedraDeMuralha'

// ---------- as medidas (px do desenho: 56 por casa; origem no meio da pegada, y para baixo) ----------

const LARGURA = 112
const ALTURA = 84
/** O tampo visto do alto (de trás para a frente), a beira dele de frente, a saia entre as pernas e o chão. */
const TAMPO = { x0: -54, x1: 54, y0: -10, y1: 12 } as const
const BEIRA = { y0: 12, y1: 15.4 } as const
const SAIA = { x: 45.6, y1: 20.4 } as const
const CHAO = 41.6
/** As pernas da frente (o x do meio e a meia largura do bloco de cima) e a travessa entre elas. */
const PERNA = { x: 48.4, meia: 2.6 } as const
const TRAVESSA = { y0: 34.4, y1: 35.9 } as const

// ---------- as cores próprias ----------

const PISO_DE_LUZ: Rgb = pisoDaCor([0x3a, 0x2e, 0x32])
const SOMBRA: Rgb = [0x1e, 0x17, 0x1c]
const PAPEL: Rgb = [0x96, 0x88, 0x6a]
const PAPEL_NA_SOMBRA: Rgb = [0x66, 0x58, 0x48]
const TINTA_DE_LAPIS: Rgb = [0x4a, 0x40, 0x44]
const CAPA: Rgb = [0x4e, 0x26, 0x2a]
const VINHO_DO_IMA: Rgb = [0x6d, 0x33, 0x37]
const VINHO_NA_LUZ: Rgb = [0x9a, 0x58, 0x54]
const FERRO_NU: Rgb = [0x7c, 0x7a, 0x82]
/** O vidro da lupa: o meio azulado e a luz dele. */
const VIDRO_MEIO: Rgb = [0x52, 0x56, 0x6c]
const VIDRO_LUZ: Rgb = [0xb0, 0xaa, 0xb8]
const AMBAR: Rgb = [0xd8, 0xaa, 0x6c]
const AMBAR_FUNDO: Rgb = [0x8a, 0x5e, 0x3c]
/** Os riscos do compasso, gravados claros na madeira. */
const RISCO: Rgb = [0xa0, 0x80, 0x60]

// ---------- a mesa ----------

/** O tampo de cima: as tábuas ao comprido, mais acesas na frente, com as duas emendas tortas. */
function pintarTampo(tons: EscalaDeTons): Pintura {
  const pinta = madeira(tons, 0.26, true, 3)
  return (x, y, s, p) => {
    pinta(x, y, s, p)
    const f = (y - TAMPO.y0) / (TAMPO.y1 - TAMPO.y0)
    porTom(s, tons, 0.19 + 0.1 * f + ruido(x * 0.05 + 3, y * 0.9) * 0.06 + ruido(x * 0.2, y * 2.4 + 3) * 0.03 - x * 0.0007 + batida(x * 2.5, y * 2.5, p) * 0.2)
    for (const [y0, torto] of [[-3.4, 0.016], [4.6, -0.012]] as const) {
      tingir(s, SOMBRA, 0.42 * suave(0.28, 0.05, Math.abs(y - y0 - x * torto)))
    }
  }
}

/** A mesa: a sombra no chão, as pernas, a travessa, a saia com a gaveta, a beira e o tampo. */
function mesa(pr: Prancheta, t: TonsDaEstante): void {
  const m = t.madeira
  pr.cena.sombras.push(contato(naEscala(caixa(-49, SAIA.y1, 52, CHAO, 4), pr.k), 0.24))
  for (const lado of [-1, 1]) pr.cena.sombras.push(contato(naEscala(elipse(lado * PERNA.x + 0.8, CHAO - 0.3, 3.6, 1.2), pr.k), 0.36))
  por(pr, caixa(-PERNA.x, TRAVESSA.y0, PERNA.x, TRAVESSA.y1, 0.4), madeira(m, 0.16, true, 11), { contorno: 0.32, bisel: 0.35, projeta: { dist: 0.7, forca: 0.3 } })
  for (const lado of [-1, 1]) {
    const x = lado * PERNA.x
    // A perna torneada: o bloco quadrado de cima, o bojo, o anel e a ponta afinando até o pé redondo.
    const perna = uniao(
      uniao(caixa(x - PERNA.meia, BEIRA.y1 - 0.2, x + PERNA.meia, 21.6, 0.4), capsula(x, 21.6, x, 38.6, 1.55)),
      uniao(uniao(elipse(x, 26.4, 2.35, 3.3), elipse(x, 32.6, 2.05, 0.75)), elipse(x, 39.9, 2.2, 1.7)),
    )
    por(pr, perna, (px, py, s) => {
      const tr = (px - x) / PERNA.meia
      porTom(s, m, 0.24 - 0.16 * tr - 0.08 * tr * tr + ruido(py * 0.3 + lado, tr * 2) * 0.05 - (py - 20) * 0.003)
    }, { contorno: 0.34, bisel: 0.4, projeta: { dist: 0.6, forca: 0.3 } })
  }
  // A saia entre as pernas, recuada, com a gaveta rasa e o puxador de latão.
  por(pr, caixa(-SAIA.x, BEIRA.y1 - 0.2, SAIA.x, SAIA.y1, 0.3), (x, y, s, p) => {
    madeira(m, 0.14, true, 17)(x, y, s, p)
    tingir(s, SOMBRA, 0.3 * suave(BEIRA.y1 + 1.6, BEIRA.y1, y))
  }, { contorno: 0.32 })
  por(pr, caixa(-9.5, 16.2, 9.5, 19.6, 0.4), madeira(m, 0.22, true, 19), { contorno: 0.34, bisel: 0.35, projeta: { dist: 0.4, forca: 0.3 } })
  por(pr, elipse(0, 17.9, 1.0, 0.9), latao(t.latao, 0, 17.9, 1, 0.46), { contorno: 0.36, projeta: { dist: 0.35, forca: 0.32 } })
  // A beira do tampo, de frente: o fio de cima aceso e gasto, embaixo a sombra.
  por(pr, caixa(TAMPO.x0, BEIRA.y0, TAMPO.x1, BEIRA.y1, 0.5), (x, y, s, p) => {
    const f = (y - BEIRA.y0) / (BEIRA.y1 - BEIRA.y0)
    const gasto = suave(0, 0.5, ruido(x * 0.09 + 5, 5))
    porTom(s, m, 0.22 + 0.2 * suave(0.3, 0, f) * (0.55 + 0.45 * gasto) - 0.1 * f + ruido(x * 0.05, y) * 0.05 - x * 0.0007 + batida(x * 2.5, y * 2.5, p) * 0.2)
  }, { contorno: 0.34, bisel: 0.45, projeta: { dist: 0.8, forca: 0.34 } })
  por(pr, caixa(TAMPO.x0, TAMPO.y0, TAMPO.x1, TAMPO.y1 + 0.2, 0.6), pintarTampo(m), { contorno: 0.34, bisel: 0.3 })
}

/** Os riscos do compasso de pontas no tampo: dois arcos achatados e o furinho do centro. */
function riscos(pr: Prancheta): void {
  const [cx, cy] = [-8.5, 2.6]
  for (const [rx, a0, a1] of [[9.2, 150, 390], [13.6, 196, 338], [5.4, 0, 250]] as const) {
    const ry = rx * 0.4
    const pontos: Ponto[] = []
    for (let a = a0; a <= a1; a += 12) pontos.push([cx + Math.cos((a * Math.PI) / 180) * rx, cy + Math.sin((a * Math.PI) / 180) * ry])
    por(pr, cadeia(pontos, 0.13), (x, y, s) => tingir(s, RISCO, 0.8 + 0.2 * ruido(x * 2, y * 2)), { contorno: 0, alfa: 0.4 })
  }
  por(pr, elipse(cx, cy, 0.32, 0.22), (_x, _y, s) => tingir(s, SOMBRA, 1), { contorno: 0 })
}

// ---------- os instrumentos ----------

/** A LÂMPADA de mesa: o pé pesado, a haste, o pescoço curvo e a cúpula de latão, acesa por baixo. */
function lampada(pr: Prancheta, t: TonsDaEstante): void {
  const [bx, by] = [-41, -4.6]
  const pe = uniao(elipse(bx, by, 5.2, 1.9), caixa(bx - 5.2, by, bx + 5.2, by + 1.6, 0.5))
  const haste = capsula(bx, by - 0.6, bx, -29.4, 0.75)
  const pescoco = cadeia([[bx, -29.4], [bx + 2.4, -32.6], [bx + 6.4, -33.8], [bx + 9.6, -32.6]], 0.7)
  const [cx, cy] = [bx + 10.4, -30.4]
  const cupula = uniao(dentroDe(elipse(cx, cy, 4.4, 3.6), { b: [cx - 5, cy - 4, cx + 5, cy + 0.4], d: (_x, y) => y - cy - 0.2 }), poligono([[cx - 4.4, cy], [cx + 4.4, cy], [cx + 6.2, cy + 2.4], [cx - 6.2, cy + 2.4]]))
  const boca = elipse(cx, cy + 2.4, 6.2, 1.5)
  sombraNoFundo(pr, uniao(pe, caixa(bx - 1, by - 2, bx + 9, by + 1.2, 1)), 2.4, 1.0, 0.34, 1)
  por(pr, pe, lataoDeTraves(t.latao, bx, 5.2, 0.34), { contorno: 0.36, bisel: 0.45 })
  por(pr, elipse(bx, by - 0.4, 3.6, 1.2), latao(t.latao, bx, by - 0.4, 3.6, 0.46), { contorno: 0.3 })
  por(pr, haste, lataoDeTraves(t.latao, bx, 0.75, 0.4), { contorno: 0.34, projeta: { dist: 0.6, forca: 0.3 } })
  por(pr, pescoco, latao(t.latao, bx + 4, -33, 5, 0.42), { contorno: 0.34, projeta: { dist: 0.6, forca: 0.3 } })
  por(pr, elipse(bx, -29.4, 1.25, 1.25), latao(t.latao, bx, -29.4, 1.25, 0.48), { contorno: 0.36 })
  // A boca acesa por dentro e a lâmpada, âmbar fraco: quem ilumina é a luz da mesa, não a pintura.
  por(pr, boca, (x, y, s) => {
    const d = Math.hypot((x - cx) / 6.2, (y - cy - 2.4) / 1.5)
    tingir(s, AMBAR_FUNDO, 1)
    tingir(s, AMBAR, 0.75 * suave(1, 0.1, d))
  }, { contorno: 0.3 })
  por(pr, cupula, (x, y, s, p) => {
    const u = (x - cx) / 6.2
    porTom(s, t.latao, 0.44 - 0.3 * u + 0.12 * suave(cy - 3.6, cy - 1, y) * (u < 0 ? 1 : 0.2) - 0.08 * suave(cy, cy + 2.4, y) + batida(x * 4, y * 4, p) * 0.3)
  }, { contorno: 0.36, bisel: 0.4, projeta: { dist: 0.8, forca: 0.34 } })
  por(pr, elipse(cx, cy - 3.9, 0.9, 0.7), latao(t.latao, cx, cy - 3.9, 0.9, 0.5), { contorno: 0.36 })
}

/** O CADERNO aberto: a capa de couro, as duas folhas curvas, as linhas de anotação sem letra, o esboço e o lápis. */
function caderno(pr: Prancheta, t: TonsDaEstante): void {
  const [x0, x1, y0, y1, meio] = [-39.6, -19.4, 2.8, 10.2, -29.4]
  const capa = poligono([[x0 - 0.6, y0 - 0.2], [x1 + 0.6, y0 - 0.4], [x1 + 1.0, y1 + 0.6], [x0 - 0.9, y1 + 0.7]])
  sombraNoFundo(pr, capa, 1.0, 0.6, 0.36)
  por(pr, capa, (x, y, s) => {
    tingir(s, CAPA, 1)
    tingir(s, [0x6e, 0x40, 0x3e], 0.3 * suave(0.6, -0.4, ruido(x * 0.4, y * 0.4)))
  }, { contorno: 0.34, bisel: 0.25 })
  for (const lado of [-1, 1] as const) {
    const [a, b] = lado < 0 ? [x0, meio - 0.25] : [meio + 0.25, x1]
    const folha = poligono([[a, y0 + (lado < 0 ? 0.3 : -0.1)], [b, y0 + 0.5], [b, y1 + 0.1], [a, y1 + (lado < 0 ? 0.1 : 0.25)]])
    por(pr, folha, (x, y, s) => {
      // A folha encurva para a lombada: escurece junto dela e acende na beira de fora.
      const daLombada = Math.abs(x - meio) / Math.abs(b - a)
      tingir(s, PAPEL, 1)
      tingir(s, PAPEL_NA_SOMBRA, 0.55 * suave(0.3, 0, daLombada) + 0.15 * suave(0.3, 0.9, ruido(x * 0.5 + lado, y * 0.5)))
      // As linhas de anotação: riscos curtos de lápis, sem letra, que acabam cada um num ponto.
      const linha = Math.round((y - y0 - 1.3) / 1.18)
      const naLinha = linha >= 0 && linha <= 5 ? suave(0.2, 0.06, Math.abs(y - (y0 + 1.3 + linha * 1.18))) : 0
      const fim = a + 1.1 + Math.abs(b - a - 2.2) * (0.45 + 0.5 * ((Math.sin(linha * 7.3 + lado * 3.1) + 1) / 2))
      const traco = suave(0.3, -0.2, ruido(x * 0.9 + linha * 4.1, lado * 3))
      if (x > Math.min(a, b) + 1.1 && x < fim) tingir(s, TINTA_DE_LAPIS, 0.55 * naLinha * traco)
    }, { contorno: 0.3 })
  }
  // O esboço do círculo com o rumo, na folha da direita, e o lápis atravessado.
  por(pr, anel(-23.8, 7.6, 2.3, 1.05, 2.0, 0.8), (_x, _y, s) => tingir(s, TINTA_DE_LAPIS, 1), { contorno: 0, alfa: 0.6 })
  por(pr, barra(-23.8, 6.3, -23.8, 8.9, 0.2), (_x, _y, s) => tingir(s, TINTA_DE_LAPIS, 1), { contorno: 0, alfa: 0.6 })
  por(pr, capsula(-36.6, 11.2, -26.4, 9.4, 0.42), (x, y, s) => {
    tingir(s, [0x5e, 0x3a, 0x30], 1)
    tingir(s, [0x8a, 0x6a, 0x4c], 0.5 * suave(10.2, 9.8, y + (x + 31) * 0.17))
  }, { contorno: 0.34, projeta: { dist: 0.4, forca: 0.32 } })
  por(pr, elipse(-26.2, 9.38, 0.5, 0.36), latao(t.latao, -26.2, 9.38, 0.5, 0.4), { contorno: 0.3 })
}

/** O vidro das metades: claro e ralo (o que está atrás aparece), mais denso só na beira da cúpula. */
const VIDRO_CLARO: Rgb = [0xc6, 0xc4, 0xd0]
const VIDRO_GROSSO: Rgb = [0x7e, 0x82, 0x98]
const REFLEXO: Rgb = [0xec, 0xe8, 0xea]

/** A vírgula de luz na cúpula: a cabeça redonda em `a0` (no raio `R`) e o rabo que afina pela curva, para o lado `giro`. */
function virgula(cx: number, cy: number, R: number, cabeca: number, a0: number, giro: number): Forma {
  const fora: Ponto[] = []
  const dentro: Ponto[] = []
  for (let i = 0; i <= 8; i += 1) {
    const f = i / 8
    const a = a0 + giro * f * 0.85
    const w = cabeca * 0.85 * (1 - f) + 0.06
    fora.push([cx + Math.cos(a) * (R + w), cy + Math.sin(a) * (R + w)])
    dentro.push([cx + Math.cos(a) * (R - w), cy + Math.sin(a) * (R - w)])
  }
  return uniao(elipse(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, cabeca, cabeca), poligono([...fora, ...dentro.reverse()]))
}

/**
 * Uma metade da esfera de vidro, virada um pouco para quem olha: a cúpula clara e translúcida (o garfo e o que está
 * atrás aparecem por ela), a boca oca mais clara ainda, a beira de vidro acesa em volta da boca e a vírgula de luz no alto.
 */
function meiaEsfera(pr: Prancheta, cx: number, cy: number, r: number, lado: -1 | 1): void {
  const rb = r * 0.5
  const boca = elipse(cx, cy, rb, r)
  const cupula: Forma = uniao(dentroDe(elipse(cx, cy, r, r), { b: [cx - r, cy - r, cx + r, cy + r], d: (x) => (x - cx) * -lado }), boca)
  sombraNoFundo(pr, cupula, 1.6, 1.2, 0.14, 0.9)
  por(pr, cupula, (x, y, s) => {
    const d = Math.hypot(x - cx, y - cy) / r
    tingir(s, VIDRO_CLARO, 1)
    tingir(s, VIDRO_GROSSO, 0.75 * suave(0.72, 1.0, d))
  }, { contorno: 0.26, alfa: 0.44 })
  // A boca: o oco, onde o vidro é uma parede só; a do fundo pega a luz do lado de fora e embaixo.
  por(pr, elipse(cx, cy, rb - 0.4, r - 0.4), (x, y, s) => {
    const [u, v] = [((x - cx) / rb) * lado, (y - cy) / r]
    tingir(s, VIDRO_CLARO, 1)
    tingir(s, REFLEXO, 0.45 * suave(0.3, 0.95, u * 0.6 + v * 0.7))
  }, { contorno: 0, alfa: 0.3 })
  por(pr, anel(cx, cy, rb, r, rb - 0.42, r - 0.42), (_x, y, s) => {
    tingir(s, VIDRO_CLARO, 1)
    tingir(s, REFLEXO, 0.5 + 0.5 * suave(0.3, -0.8, (y - cy) / r))
  }, { contorno: 0.22, alfa: 0.9 })
  // A vírgula: no alto da cúpula, do lado de fora (a luz vem de cima, à esquerda).
  const a0 = ((lado < 0 ? 222 : 292) * Math.PI) / 180
  por(pr, virgula(cx, cy, r * 0.74, r * 0.12, a0, lado < 0 ? -1 : 1), (_x, _y, s) => tingir(s, REFLEXO, 1), { contorno: 0, alfa: 0.92 })
}

/** O BERÇO de latão: o pé redondo, a coluna, o garfo em arco e, nas pontas dele, as duas metades da esfera aberta. */
function berco(pr: Prancheta, t: TonsDaEstante): void {
  const [x, chao, cy] = [1, 0.6, -18]
  const [r, afasta, braco] = [6.0, 5.6, 11.8]
  const pe = uniao(elipse(x, chao, 5.4, 1.8), caixa(x - 5.4, chao, x + 5.4, chao + 1.3, 0.4))
  const coluna = uniao(capsula(x, chao - 0.5, x, cy + braco - 0.8, 0.95), elipse(x, chao - 4.6, 1.6, 0.8))
  const garfo = dentroDe(anel(x, cy, braco + 0.6, braco, braco - 0.6, braco - 1.2), { b: [x - braco - 1, cy - 1, x + braco + 1, cy + braco + 1], d: (_px, y) => cy - y - 0.2 })
  sombraNoFundo(pr, uniao(pe, caixa(x - 1, chao - 2, x + 11, chao + 1.4, 1)), 2.2, 0.9, 0.34, 1)
  por(pr, pe, lataoDeTraves(t.latao, x, 5.4, 0.34), { contorno: 0.36, bisel: 0.45 })
  por(pr, elipse(x, chao - 0.3, 3.6, 1.2), latao(t.latao, x, chao - 0.3, 3.6, 0.46), { contorno: 0.3 })
  por(pr, coluna, lataoDeTraves(t.latao, x, 1.6, 0.4), { contorno: 0.34, projeta: { dist: 0.6, forca: 0.3 } })
  por(pr, garfo, latao(t.latao, x, cy, 10, 0.4), { contorno: 0.36, bisel: 0.35, projeta: { dist: 0.7, forca: 0.32 } })
  // O pino da agulha, que sobe do fundo do garfo, e a agulha nele, para a frente.
  por(pr, capsula(x, cy + braco - 1, x, cy + 0.4, 0.34), lataoDeTraves(t.latao, x, 0.34, 0.44), { contorno: 0.34 })
  meiaEsfera(pr, x - afasta, cy, r, -1)
  meiaEsfera(pr, x + afasta, cy, r, 1)
  agulha(pr, { cx: x, cy, comprimento: 8.2, largura: 1.7, angulo: PARA_A_FRENTE, encurta: 0.88, pino: t.latao })
  // As dobradiças nas pontas do garfo, por cima da beira das metades.
  for (const lado of [-1, 1]) {
    const hx = x + lado * (braco - 0.3)
    por(pr, caixa(hx - 1.1, cy - 1.0, hx + 1.1, cy + 1.0, 0.4), latao(t.latao, hx, cy, 1.4, 0.46), { contorno: 0.36, projeta: { dist: 0.4, forca: 0.3 } })
  }
}

/** O TRILHO graduado de latão, na frente do tampo, e o ÍMÃ em ferradura no carrinho que corre nele. */
function trilhoEIma(pr: Prancheta, t: TonsDaEstante): void {
  const [x0, x1, yTopo, yFrente, yBaixo] = [-13, 25, 8.0, 9.2, 10.5]
  sombraNoFundo(pr, caixa(x0, yTopo, x1, yBaixo, 0.3), 0.9, 0.5, 0.34)
  por(pr, caixa(x0, yFrente, x1, yBaixo, 0.3), lataoDeTraves(t.latao, (x0 + x1) / 2, 40, 0.3), { contorno: 0.34, bisel: 0.25 })
  por(pr, caixa(x0, yTopo, x1, yFrente + 0.1, 0.3), (x, y, s, p) => {
    // A graduação: um risco a cada 1,5 e o comprido a cada cinco.
    const u = (x - x0 - 1) / 1.5
    const n = Math.round(u)
    const risco = suave(0.16, 0.05, Math.abs(u - n) * 1.5) * (n % 5 === 0 ? 1 : suave(yTopo + 0.65, yTopo + 0.5, y))
    porTom(s, t.latao, 0.52 - 0.004 * (x - x0) + batida(x * 4, y * 4, p) * 0.3 - (x > x0 + 0.6 && x < x1 - 0.6 ? 0.3 * risco : 0))
  }, { contorno: 0.32 })
  for (const px of [x0 + 0.9, x1 - 0.9]) por(pr, caixa(px - 0.9, yTopo - 0.5, px + 0.9, yBaixo + 0.1, 0.3), latao(t.latao, px, yTopo, 1.2, 0.4), { contorno: 0.36 })
  // O carrinho e o ímã em pé nele, de pontas para baixo.
  const ix = 13.6
  por(pr, caixa(ix - 3.2, yTopo - 1.4, ix + 3.2, yFrente + 0.6, 0.4), latao(t.latao, ix, yTopo - 1, 3.2, 0.4), { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.5, forca: 0.32 } })
  const arco = dentroDe(anel(ix, 0.6, 3.6, 3.4, 1.6, 1.5), { b: [ix - 4, -3, ix + 4, 0.8], d: (_x, y) => y - 0.6 })
  const ima = uniao(arco, uniao(caixa(ix - 3.6, 0.5, ix - 1.6, yTopo - 1.3, 0.2), caixa(ix + 1.6, 0.5, ix + 3.6, yTopo - 1.3, 0.2)))
  sombraNoFundo(pr, ima, 1.0, 0.7, 0.34)
  por(pr, ima, (x, y, s) => {
    const deLado = Math.abs(x - ix)
    const acende = x < ix ? suave(3.6, 2.4, deLado) : 0
    tingir(s, VINHO_DO_IMA, 1)
    tingir(s, VINHO_NA_LUZ, 0.55 * acende + 0.35 * suave(-1.2, -2.8, y) * suave(0.5, -0.5, (x - ix) / 3.6))
    // As pontas nuas, o ferro sem tinta, e a tinta lascada na beira delas.
    tingir(s, FERRO_NU, suave(yTopo - 2.9, yTopo - 2.6, y + 0.25 * ruido(x * 2, 3)))
  }, { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.6, forca: 0.32 } })
}

/** A BANDEJA de latão, com o fundo rebaixado mais escuro, e as CINCO AGULHAS enfileiradas, todas para a frente. */
function bandeja(pr: Prancheta, t: TonsDaEstante): void {
  const [x0, x1, y0, y1] = [29.2, 49.2, 1.6, 9.4]
  const aba = poligono([[x0 + 0.3, y0], [x1 - 0.3, y0], [x1, y1], [x0, y1]])
  sombraNoFundo(pr, uniao(aba, caixa(x0, y1, x1, y1 + 1, 0.3)), 1.1, 0.7, 0.36)
  por(pr, caixa(x0, y1 - 0.2, x1, y1 + 1.0, 0.3), lataoDeTraves(t.latao, (x0 + x1) / 2, 20, 0.32), { contorno: 0.34, bisel: 0.25 })
  por(pr, aba, latao(t.latao, x0 + 4, y0, 14, 0.46), { contorno: 0.34, bisel: 0.3 })
  por(pr, caixa(x0 + 1.1, y0 + 0.9, x1 - 1.1, y1 - 0.8, 0.3), (x, y, s, p) => {
    porTom(s, t.latao, 0.3 + 0.08 * suave(y0 + 2.5, y1, y) + batida(x * 3, y * 3, p) * 0.12)
    tingir(s, SOMBRA, 0.3 * suave(y0 + 2.2, y0 + 0.9, y))
  }, { contorno: 0.3 })
  const comprimentos = [6.2, 5.6, 6.5, 5.4, 6.0]
  for (const [i, comprimento] of comprimentos.entries()) {
    agulha(pr, { cx: x0 + 3.0 + i * 3.5, cy: (y0 + y1) / 2 + 0.2, comprimento, largura: 1.55, angulo: PARA_A_FRENTE, pino: t.latao })
  }
}

/** A LUPA no braço: a garra na quina de trás, o poste, a junta, o braço e a lente com o aro de latão. */
function lupa(pr: Prancheta, t: TonsDaEstante): void {
  const [gx, junta] = [47.4, -27.2]
  const [lx, ly, rx, ry] = [39.4, -0.6, 5.0, 3.4]
  const garra = caixa(gx - 2, TAMPO.y0 - 0.6, gx + 2, TAMPO.y0 + 3.2, 0.5)
  sombraNoFundo(pr, garra, 2.0, 1.4, 0.3, 1)
  // A sombra da lente cai no fundo da bandeja, mais abaixo: ela paira um palmo acima das agulhas.
  sombraNoFundo(pr, elipse(lx, ly, rx - 0.4, ry - 0.6), 1.6, 6.4, 0.2, 1.2)
  por(pr, garra, latao(t.latao, gx, TAMPO.y0, 2.4, 0.4), { contorno: 0.36, bisel: 0.35 })
  por(pr, capsula(gx, TAMPO.y0 + 1, gx, junta, 0.7), lataoDeTraves(t.latao, gx, 0.7, 0.42), { contorno: 0.34, projeta: { dist: 0.6, forca: 0.3 } })
  por(pr, capsula(gx, junta, lx + 1.2, ly - ry - 0.2, 0.6), latao(t.latao, (gx + lx) / 2, junta + 8, 8, 0.42), { contorno: 0.34, projeta: { dist: 0.6, forca: 0.3 } })
  por(pr, elipse(gx, junta, 1.3, 1.3), latao(t.latao, gx, junta, 1.3, 0.5), { contorno: 0.36 })
  // A lente: o vidro claro e fraco, com o reflexo comprido em cima, e o aro por cima.
  // A lente: o vidro azulado bem transparente (a mesa aparece através dela), o reflexo comprido em cima, à esquerda, e
  // o fio de luz devolvida embaixo, à direita.
  por(pr, elipse(lx, ly, rx - 0.6, ry - 0.55), (x, y, s) => {
    const [u, v] = [(x - lx) / rx, (y - ly) / ry]
    tingir(s, VIDRO_MEIO, 1)
    tingir(s, VIDRO_LUZ, 0.9 * suave(0.22, 0.04, Math.abs(u * 0.55 + v * 0.8 + 0.38)) + 0.5 * suave(0.6, 0.78, u * 0.5 + v * 0.75))
  }, { contorno: 0, alfa: 0.38 })
  por(pr, anel(lx, ly, rx, ry, rx - 0.6, ry - 0.55), latao(t.latao, lx, ly, rx, 0.44), { contorno: 0.36, bisel: 0.3, projeta: { dist: 0.6, forca: 0.32 } })
  por(pr, elipse(lx + 1.2, ly - ry, 0.75, 0.6), latao(t.latao, lx + 1.2, ly - ry, 0.75, 0.5), { contorno: 0.36 })
}

/** A luz da lâmpada no caderno, pintada fraca: quem ilumina de verdade é a tabela de luz. */
function pocaDeLuz(pr: Prancheta): void {
  por(pr, elipse(-29.4, 5.6, 13.4, 5.4), (_x, _y, s) => tingir(s, AMBAR, 1), { contorno: 0, alfa: 0.1, suave: 4 })
}

/** A 3/4: a mesa de frente, um nada do alto. */
function mesaDeFrente(c: Parameters<MontarMovel>[0], cena: Parameters<MontarMovel>[1]): void {
  const pr: Prancheta = { c, cena, k: Math.min(c.w / LARGURA, c.h / ALTURA) }
  const t: TonsDaEstante = { madeira: tonsDe(c.m.tampo.rgb, [0.95, 0.9, 0.92], 0.5), latao: tonsDe(c.m.instrumentos.rgb) }
  cena.corDoPiso = PISO_DE_LUZ
  mesa(pr, t)
  riscos(pr)
  caderno(pr, t)
  pocaDeLuz(pr)
  trilhoEIma(pr, t)
  bandeja(pr, t)
  lampada(pr, t)
  berco(pr, t)
  lupa(pr, t)
}

// ---------- a vista de cima (15/12/2026) ----------

/** O tampo visto do alto: a pegada quase inteira (2 x 1,5 casas), com uma folga embaixo e à direita para a sombra. */
const TAMPO_DE_CIMA = { x0: -55, x1: 53, y0: -40.5, y1: 37.5 } as const
/** A altura do tampo (px), para a sombra no chão. */
const ALTO_DO_TAMPO = 30
/** O berço visto do alto: o meio, o raio de cada metade, quanto elas se afastam e o raio do garfo. */
const BERCO_DE_CIMA = { x: 2, y: -12, r: 6, afasta: 5.6, braco: 12.2 } as const
/** O centro dos riscos do compasso, perto do berço, e os arcos [raio, de, até] em graus. */
const RISCOS_DE_CIMA = { x: -6, y: 6, arcos: [[7.2, 160, 400], [11.2, 200, 330], [4.2, 10, 250]] } as const

/** As tábuas ao comprido vistas do alto, com as duas emendas tortas e a luz do alto, à esquerda. */
function pintarTampoDeCima(tons: EscalaDeTons): Pintura {
  const T = TAMPO_DE_CIMA
  return (x, y, s, p) => {
    porTom(s, tons, 0.27 + ruido(x * 0.05 + 3, y * 0.5) * 0.07 + ruido(x * 0.2, y * 1.6 + 3) * 0.03 - (x - T.x0) * 0.0007 - (y - T.y0) * 0.001 + batida(x * 2.5, y * 2.5, p) * 0.2)
    for (const [y0, torto] of [[-14.5, 0.012], [12.5, -0.01]] as const) tingir(s, SOMBRA, 0.42 * suave(0.32, 0.05, Math.abs(y - y0 - x * torto)))
  }
}

/** O tampo, a sombra no chão e só as pontas das pernas, saindo nas quinas. */
function mesaDeCimaSo(pr: Prancheta, t: TonsDaEstante): void {
  const T = TAMPO_DE_CIMA
  const tampo = caixa(T.x0, T.y0, T.x1, T.y1, 3)
  const pes: readonly Ponto[] = [[T.x0 + 1.2, T.y0 + 1.2], [T.x1 - 1.2, T.y0 + 1.2], [T.x0 + 1.2, T.y1 - 1.2], [T.x1 - 1.2, T.y1 - 1.2]]
  pr.cena.sombras.push({ forma: naEscala(tampo, pr.k), z: ALTO_DO_TAMPO * pr.k, solta: true })
  for (const [x, y] of pes) {
    pr.cena.sombras.push(contato(naEscala(elipse(x + 0.6, y + 0.6, 2.9, 2.9), pr.k), 0.36))
    pr.cena.sombras.push({ forma: naEscala(elipse(x, y, 1.6, 1.6), pr.k), z: ALTO_DO_TAMPO * pr.k })
  }
  // A ponta de cada perna (o pé torneado) sai um nada da quina arredondada do tampo.
  for (const [x, y] of pes) por(pr, elipse(x, y, 2.7, 2.7), (px, py, s) => porTom(s, t.madeira, 0.2 + (0.3 * ((px - x) * -0.7 + (py - y) * -0.72)) / 2.7), { contorno: 0.34 })
  por(pr, tampo, pintarTampoDeCima(t.madeira), { contorno: 0.34, bisel: 1.1 })
}

/** Os riscos do compasso perto do berço: arcos finos e claros gravados na madeira, e o furinho do centro. */
function riscosDeCima(pr: Prancheta): void {
  const R = RISCOS_DE_CIMA
  for (const [r, a0, a1] of R.arcos) {
    const pontos: Ponto[] = []
    for (let a = a0; a <= a1; a += 8) pontos.push([R.x + Math.cos((a * Math.PI) / 180) * r, R.y + Math.sin((a * Math.PI) / 180) * r])
    por(pr, cadeia(pontos, 0.17), (x, y, s) => tingir(s, RISCO, 0.8 + 0.2 * ruido(x * 2, y * 2)), { contorno: 0, alfa: 0.42 })
  }
  por(pr, elipse(R.x, R.y, 0.34, 0.34), (_x, _y, s) => tingir(s, SOMBRA, 1), { contorno: 0 })
}

/** A lâmpada vista do alto: o pé pesado, o pescoço curvo e a cúpula redonda de latão, alta, com a sombra longe. */
function lampadaDeCima(pr: Prancheta, t: TonsDaEstante): void {
  const [bx, by, cx, cy] = [-44, -29, -31, -20]
  const pescoco = cadeia([[bx, by], [bx + 3.4, by - 2.2], [bx + 8.6, by - 1.0], [cx - 1, cy - 1]], 0.75)
  sombraNoFundo(pr, elipse(bx, by, 6, 6), 1.2, 1.0, 0.36, 0.9)
  sombraNoFundo(pr, pescoco, 7.6, 6, 0.2, 1.2)
  sombraNoFundo(pr, elipse(cx, cy, 6.2, 6.2), 7.6, 6, 0.26, 1.6)
  por(pr, elipse(bx, by, 6, 6), latao(t.latao, bx, by, 6, 0.38), { contorno: 0.36, bisel: 0.7 })
  por(pr, elipse(bx, by, 3.4, 3.4), latao(t.latao, bx, by, 3.4, 0.48), { contorno: 0.3 })
  por(pr, pescoco, latao(t.latao, bx + 6, by, 6, 0.44), { contorno: 0.34 })
  por(pr, elipse(cx, cy, 6.2, 6.2), latao(t.latao, cx, cy, 6.2, 0.46), { contorno: 0.36, bisel: 0.9 })
  por(pr, elipse(cx, cy, 0.9, 0.9), latao(t.latao, cx, cy, 0.9, 0.52), { contorno: 0.36 })
}

/** O caderno aberto visto do alto: a capa, as duas folhas com as linhas de anotação, o esboço do rumo e o lápis. */
function cadernoDeCima(pr: Prancheta, t: TonsDaEstante): void {
  const [x0, x1, y0, y1, meio] = [-47, -19, -11, 11, -33]
  const capa = poligono([[x0 - 0.8, y0 - 0.6], [x1 + 0.8, y0 - 0.9], [x1 + 1.2, y1 + 0.8], [x0 - 1.1, y1 + 0.9]])
  sombraNoFundo(pr, capa, 0.8, 0.7, 0.36)
  por(pr, capa, (x, y, s) => {
    tingir(s, CAPA, 1)
    tingir(s, [0x6e, 0x40, 0x3e], 0.3 * suave(0.6, -0.4, ruido(x * 0.4, y * 0.4)))
  }, { contorno: 0.34, bisel: 0.3 })
  for (const lado of [-1, 1] as const) {
    const [a, b] = lado < 0 ? [x0, meio - 0.3] : [meio + 0.3, x1]
    por(pr, caixa(Math.min(a, b), y0, Math.max(a, b), y1, 0.3), (x, y, s) => {
      const daLombada = Math.abs(x - meio) / Math.abs(b - a)
      tingir(s, PAPEL, 1)
      tingir(s, PAPEL_NA_SOMBRA, 0.5 * suave(0.22, 0, daLombada) + 0.15 * suave(0.3, 0.9, ruido(x * 0.5 + lado, y * 0.5)))
      const linha = Math.round((y - y0 - 2.2) / 2.3)
      const naLinha = linha >= 0 && linha <= 7 ? suave(0.32, 0.1, Math.abs(y - (y0 + 2.2 + linha * 2.3))) : 0
      const fim = Math.min(a, b) + 1.4 + (Math.abs(b - a) - 2.8) * (0.45 + 0.5 * ((Math.sin(linha * 7.3 + lado * 3.1) + 1) / 2))
      if (x > Math.min(a, b) + 1.4 && x < fim) tingir(s, TINTA_DE_LAPIS, 0.55 * naLinha * suave(0.3, -0.2, ruido(x * 0.9 + linha * 4.1, lado * 3)))
    }, { contorno: 0.3 })
  }
  por(pr, anel(-25, 5.6, 3.2, 3.2, 2.85, 2.85), (_x, _y, s) => tingir(s, TINTA_DE_LAPIS, 1), { contorno: 0, alfa: 0.6 })
  por(pr, barra(-25, 2.6, -25, 8.6, 0.22), (_x, _y, s) => tingir(s, TINTA_DE_LAPIS, 1), { contorno: 0, alfa: 0.6 })
  por(pr, capsula(-44, 9.8, -30, 6.6, 0.55), (x, y, s) => {
    tingir(s, [0x5e, 0x3a, 0x30], 1)
    tingir(s, [0x8a, 0x6a, 0x4c], 0.5 * suave(8.6, 8.0, y + (x + 37) * 0.23))
  }, { contorno: 0.34, projeta: { dist: 0.5, forca: 0.32 } })
  por(pr, elipse(-29.8, 6.55, 0.62, 0.62), latao(t.latao, -29.8, 6.55, 0.62, 0.4), { contorno: 0.3 })
}

/** Uma metade da esfera vista do alto: o domo para fora (meio disco de vidro claro) e a beira da boca de frente. */
function meiaEsferaDeCima(pr: Prancheta, cx: number, cy: number, r: number, lado: -1 | 1): void {
  const domo = dentroDe(elipse(cx, cy, r, r), { b: [cx - r, cy - r, cx + r, cy + r], d: (x) => (x - cx) * -lado })
  sombraNoFundo(pr, domo, 4.4, 3.4, 0.16, 1)
  por(pr, domo, (x, y, s) => {
    const d = Math.hypot(x - cx, y - cy) / r
    tingir(s, VIDRO_CLARO, 1)
    tingir(s, VIDRO_GROSSO, 0.75 * suave(0.72, 1.0, d))
  }, { contorno: 0.26, alfa: 0.44 })
  por(pr, caixa(cx - 0.5, cy - r + 0.3, cx + 0.5, cy + r - 0.3, 0.5), (_x, y, s) => {
    tingir(s, VIDRO_CLARO, 1)
    tingir(s, REFLEXO, 0.5 + 0.5 * suave(0.3, -0.8, (y - cy) / r))
  }, { contorno: 0.22, alfa: 0.85 })
  const a0 = ((lado < 0 ? 215 : 250) * Math.PI) / 180
  por(pr, virgula(cx, cy, r * 0.72, r * 0.12, a0, lado < 0 ? -1 : 1), (_x, _y, s) => tingir(s, REFLEXO, 1), { contorno: 0, alfa: 0.9 })
}

/** O berço visto do alto: o pé redondo, o garfo (de cima, uma barra), as duas metades nas pontas e a agulha no pino. */
function bercoDeCima(pr: Prancheta, t: TonsDaEstante): void {
  const { x, y, r, afasta, braco } = BERCO_DE_CIMA
  sombraNoFundo(pr, elipse(x, y, 5.4, 5.4), 1.0, 0.8, 0.34, 0.8)
  por(pr, elipse(x, y, 5.4, 5.4), latao(t.latao, x, y, 5.4, 0.38), { contorno: 0.36, bisel: 0.5 })
  const garfo = caixa(x - braco, y - 0.65, x + braco, y + 0.65, 0.6)
  sombraNoFundo(pr, garfo, 3.2, 2.5, 0.26, 0.8)
  por(pr, garfo, lataoDeTraves(t.latao, x, braco, 0.44), { contorno: 0.36 })
  meiaEsferaDeCima(pr, x - afasta, y, r, -1)
  meiaEsferaDeCima(pr, x + afasta, y, r, 1)
  agulha(pr, { cx: x, cy: y, comprimento: 8.2, largura: 1.7, angulo: PARA_A_FRENTE, pino: t.latao })
  for (const lado of [-1, 1]) {
    const hx = x + lado * (braco - 0.4)
    por(pr, caixa(hx - 1.1, y - 1.1, hx + 1.1, y + 1.1, 0.4), latao(t.latao, hx, y, 1.4, 0.46), { contorno: 0.36, projeta: { dist: 0.4, forca: 0.3 } })
  }
}

/** O trilho graduado visto do alto, na frente, e o ímã em ferradura deitado no carrinho, de pontas para a frente. */
function trilhoEImaDeCima(pr: Prancheta, t: TonsDaEstante): void {
  const [x0, x1, y0, y1] = [-13, 25, 21, 24]
  sombraNoFundo(pr, caixa(x0, y0, x1, y1, 0.3), 0.8, 0.7, 0.34)
  por(pr, caixa(x0, y0, x1, y1, 0.3), (x, y, s, p) => {
    const u = (x - x0 - 1) / 1.5
    const n = Math.round(u)
    const risco = suave(0.16, 0.05, Math.abs(u - n) * 1.5) * (n % 5 === 0 ? 1 : suave(y0 + 1.3, y0 + 1.1, y))
    porTom(s, t.latao, 0.5 - 0.004 * (x - x0) - 0.06 * ((y - y0) / (y1 - y0)) + batida(x * 4, y * 4, p) * 0.3 - (x > x0 + 0.6 && x < x1 - 0.6 ? 0.3 * risco : 0))
  }, { contorno: 0.32, bisel: 0.3 })
  for (const px of [x0 + 0.9, x1 - 0.9]) por(pr, caixa(px - 0.9, y0 - 0.4, px + 0.9, y1 + 0.4, 0.3), latao(t.latao, px, y0, 1.2, 0.4), { contorno: 0.36 })
  const ix = 13.6
  const carrinho = caixa(ix - 3.4, y0 - 2.6, ix + 3.4, y1 + 0.6, 0.5)
  sombraNoFundo(pr, carrinho, 0.9, 0.7, 0.34)
  por(pr, carrinho, latao(t.latao, ix, y0 - 1, 3.4, 0.42), { contorno: 0.36, bisel: 0.3 })
  const arco = dentroDe(anel(ix, y0 - 0.5, 3.6, 3.4, 1.6, 1.5), { b: [ix - 4, y0 - 4.2, ix + 4, y0 - 0.3], d: (_x, y) => y - (y0 - 0.5) })
  const ima = uniao(arco, uniao(caixa(ix - 3.6, y0 - 0.6, ix - 1.6, y1 + 2.4, 0.2), caixa(ix + 1.6, y0 - 0.6, ix + 3.6, y1 + 2.4, 0.2)))
  sombraNoFundo(pr, ima, 1.0, 0.8, 0.34)
  por(pr, ima, (x, y, s) => {
    tingir(s, VINHO_DO_IMA, 1)
    tingir(s, VINHO_NA_LUZ, 0.5 * suave(0.6, -0.6, ((x - ix) * -0.7 + (y - y0) * -0.72) / 3.6))
    tingir(s, FERRO_NU, suave(y1 + 0.6, y1 + 0.9, y + 0.25 * ruido(x * 2, 3)))
  }, { contorno: 0.36, bisel: 0.3 })
}

/** A bandeja vista do alto: a aba de latão, o fundo rebaixado e as cinco agulhas enfileiradas, para a frente. */
function bandejaDeCima(pr: Prancheta, t: TonsDaEstante): void {
  const [x0, x1, y0, y1] = [29, 49, -5, 12]
  sombraNoFundo(pr, caixa(x0, y0, x1, y1, 1), 1.0, 0.8, 0.36)
  por(pr, caixa(x0, y0, x1, y1, 1), latao(t.latao, x0 + 4, y0 + 2, 14, 0.46), { contorno: 0.34, bisel: 0.4 })
  por(pr, caixa(x0 + 1.4, y0 + 1.4, x1 - 1.4, y1 - 1.4, 0.5), (x, y, s, p) => {
    porTom(s, t.latao, 0.3 + batida(x * 3, y * 3, p) * 0.12)
    tingir(s, SOMBRA, 0.3 * suave(y0 + 3, y0 + 1.4, y) + 0.22 * suave(x0 + 3, x0 + 1.4, x))
  }, { contorno: 0.3 })
  const comprimentos = [6.2, 5.6, 6.5, 5.4, 6.0]
  for (const [i, comprimento] of comprimentos.entries()) {
    agulha(pr, { cx: x0 + 3.0 + i * 3.5, cy: (y0 + y1) / 2 + 0.6, comprimento, largura: 1.55, angulo: PARA_A_FRENTE, pino: t.latao })
  }
}

/** A lupa vista do alto: a garra na quina de trás, o poste, o braço que desce até a lente, que paira sobre a bandeja. */
function lupaDeCima(pr: Prancheta, t: TonsDaEstante): void {
  const [gx, gy, jx, jy, lx, ly, r] = [47.4, -38.4, 44, -20, 39.6, 1.6, 5.2]
  const braco = cadeia([[gx, gy], [jx, jy], [lx + 2.2, ly - r + 0.4]], 0.62)
  sombraNoFundo(pr, caixa(gx - 2.2, gy - 1.8, gx + 2.2, gy + 2.6, 0.5), 0.9, 0.7, 0.34)
  sombraNoFundo(pr, braco, 7, 5.5, 0.2, 1.2)
  sombraNoFundo(pr, anel(lx, ly, r, r, r - 0.7, r - 0.7), 2.6, 2.0, 0.26, 0.9)
  por(pr, caixa(gx - 2.2, gy - 1.8, gx + 2.2, gy + 2.6, 0.5), latao(t.latao, gx, gy, 2.4, 0.4), { contorno: 0.36, bisel: 0.35 })
  por(pr, braco, latao(t.latao, jx, jy, 12, 0.44), { contorno: 0.34 })
  for (const [x, y] of [[gx, gy], [jx, jy]] as const) por(pr, elipse(x, y, 1.3, 1.3), latao(t.latao, x, y, 1.3, 0.5), { contorno: 0.36 })
  por(pr, elipse(lx, ly, r - 0.6, r - 0.6), (x, y, s) => {
    const [u, v] = [(x - lx) / r, (y - ly) / r]
    tingir(s, VIDRO_MEIO, 1)
    tingir(s, VIDRO_LUZ, 0.9 * suave(0.22, 0.04, Math.abs(u * 0.7 + v * 0.7 + 0.4)) + 0.5 * suave(0.6, 0.78, u * 0.6 + v * 0.6))
  }, { contorno: 0, alfa: 0.36 })
  por(pr, anel(lx, ly, r, r, r - 0.6, r - 0.6), latao(t.latao, lx, ly, r, 0.44), { contorno: 0.36, bisel: 0.3 })
}

/** A vista de cima: o tampo inteiro e os instrumentos vistos do alto. */
function mesaDeCima(c: Parameters<MontarMovel>[0], cena: Parameters<MontarMovel>[1]): void {
  const pr: Prancheta = { c, cena, k: Math.min(c.w / LARGURA, c.h / ALTURA) }
  const t: TonsDaEstante = { madeira: tonsDe(c.m.tampo.rgb, [0.95, 0.9, 0.92], 0.5), latao: tonsDe(c.m.instrumentos.rgb) }
  cena.corDoPiso = PISO_DE_LUZ
  mesaDeCimaSo(pr, t)
  riscosDeCima(pr)
  cadernoDeCima(pr, t)
  por(pr, elipse(-31, -2, 15, 12), (_x, _y, s) => tingir(s, AMBAR, 1), { contorno: 0, alfa: 0.1, suave: 4 })
  trilhoEImaDeCima(pr, t)
  bandejaDeCima(pr, t)
  bercoDeCima(pr, t)
  lampadaDeCima(pr, t)
  lupaDeCima(pr, t)
}

/** A mesa de calibragem inteira (sem versões além desta, `montada`): de frente na 3/4, do alto na vista de cima. */
export const montarMesaDeCalibragem: MontarMovel = (c, cena) => (c.vista === 'tres-quartos' ? mesaDeFrente(c, cena) : mesaDeCima(c, cena))
