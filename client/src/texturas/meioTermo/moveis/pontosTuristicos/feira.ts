/** A FEIRA (30/12/2026): o carrinho de doces, a bilheteria, o portal com o letreiro e as barracas de jogo grandes, que se juntam à de sempre. */
import { misturar, type Rgb } from '../../../ruido'
import type { Obra } from '../apoioDaLoja'
import { dentro } from '../apoioDaTransmissao'
import { sorte } from '../basesNoCeu/apoio'
import { mais, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, elipse, poligono, uniao, type Ponto } from '../formas'
import { juntos, naCupula, naMedida, porSombraEmCima, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { CREME, daFeira, emGomosDeLona, emListras, emTabuas, estrela, MADEIRA_ESCURA, OURO, porBandeirinhas, porFlamula, porLampadas, porTelhadinho, sanefa } from './apoio'

// ---------- o carrinho de doces ----------

const CARRINHO = naMedida(1.5, 1)
type Doce = 'algodaoDoce' | 'pipoca' | 'sorvete'
const ALGODAO: readonly Rgb[] = [[0xf0, 0xb0, 0xc0], [0xa8, 0xd0, 0xdc], [0xf2, 0xe0, 0xa0]]
const PIPOCA: Rgb = [0xf6, 0xea, 0xbe]
const SABORES: readonly Rgb[] = [[0xe8, 0xa0, 0xa8], [0xf4, 0xea, 0xd0], [0x8c, 0x5e, 0x44], [0xa8, 0xc4, 0x8e]]

/** O caixote com as duas rodas, o friso e a alça. */
function porCorpoDoCarrinho(o: Obra, pano: Cor, madeira: Cor): void {
  o.sombra(caixa(-33, -21, 27, 21, 4), 20)
  for (const l of [-1, 1]) {
    o.bloco(caixa(-24, l * 21 - 4, 6, l * 21 + 4, 4), 0, 12, madeira, 2 + l, { camada: 1, bisel: 2, contorno: 0.56 })
    o.bloco(elipse(-9, l * 21, 4, 3.6), 12, 14, OURO, 5 + l, { camada: 1, bisel: 1.4, contorno: 0.46, metal: 0.3 })
  }
  o.bloco(uniao(uniao(barra(26, -13, 37, -13, 3.6), barra(26, 13, 37, 13, 3.6)), barra(37, -13, 37, 13, 3.8)), 14, 17, madeira, 8, { camada: 2, bisel: 1.6, contorno: 0.54 })
  o.bloco(caixa(-34, -18, 27, 18, 4), 6, 20, pano, 9, { camada: 2, bisel: 2.8, contorno: 0.56 })
  o.bloco(caixa(-31, -15, 24, 15, 3), 20, 21.4, CREME, 10, { camada: 2, bisel: 1.4, contorno: 0.46 })
}

function carrinho(doce: Doce): VersaoDaMaquina {
  return CARRINHO.versao((o, _a, _b, { m }) => {
    porCorpoDoCarrinho(o, m.pano, m.estrutura)
    if (doce === 'algodaoDoce') {
      // As nuvens de açúcar em volta da bacia.
      o.bloco(elipse(8, 0, 13, 12), 21, 25, [0xb4, 0xb8, 0xba], 20, { camada: 3, bisel: 2, contorno: 0.52, metal: 0.26 })
      for (const [i, [x, y, r]] of ([[-21, -9, 10.4], [-22, 9, 9.6], [-7, -1, 11], [10, 1, 8]] as const).entries()) {
        const cor = ALGODAO[i % ALGODAO.length]
        porSombraEmCima(o.em(x + 2.6, y + 3.4), elipse(0, 0, r, r), 25, 24 + i * 4, 3, 0.26)
        o.bloco({ b: [x - r - 3, y - r - 3, x + r + 3, y + r + 3], d: (px, py) => Math.hypot(px - x, py - y) - r - 1.5 * Math.sin(Math.atan2(py - y, px - x) * 7 + i) }, 25, 33, cor, 25 + i * 4, {
          camada: 3, bisel: 5, contorno: 0.42, pincel: naCupula(x, y, r + 2, r + 2, (px, py, s, _z, topo) => { if (topo) s[3] += 0.09 * Math.sin(Math.hypot(px - x, py - y) * 1.3 + Math.atan2(py - y, px - x) * 2) }, 0.26, 24),
        })
      }
      return
    }
    if (doce === 'pipoca') {
      o.bloco(caixa(-26, -12, 10, 12, 2), 21, 24, OURO, 20, { camada: 3, bisel: 1.6, contorno: 0.54, metal: 0.3 })
      o.chapa(caixa(-23, -9, 7, 9, 1.4), 24.4, mais(PIPOCA, OURO, 0.3), 21, { camada: 3, contorno: 0.5 })
      for (let i = 0; i < 26; i += 1) {
        const [x, y] = [-21 + sorte(i * 3 + 1) * 26, -7 + sorte(i * 3 + 2) * 14]
        o.bloco(uniao(elipse(x, y, 3.2, 2.8), elipse(x + 1.8, y + 1.2, 2.2, 2)), 25 + (i % 3), 27 + (i % 3), misturar(PIPOCA, [0xe0, 0xb4, 0x60], sorte(i) * 0.36), 22 + i, { camada: 3, bisel: 1.6, contorno: 0.36 })
      }
      // O toldinho listrado de trás, com a sanefa.
      o.bloco(caixa(-31, -22, 15, -11, 2), 34, 38, m.pano, 60, { camada: 4, bisel: 1.8, contorno: 0.56, pincel: emListras(6.6, CREME, false, -31) })
      for (let i = 0; i < 3; i += 1) o.bloco(poligono([[13 + i * 1, -9 + i * 8], [21, -9 + i * 8], [20, -3 + i * 8], [14, -3 + i * 8]]), 21, 27, i % 2 === 0 ? m.pano : CREME, 64 + i, { camada: 3, bisel: 1, contorno: 0.48 })
      return
    }
    for (const [i, [x, y]] of ([[-22, -7], [-22, 7], [-8, -7], [-8, 7]] as const).entries()) {
      o.bloco(elipse(x, y, 7.4, 6.6), 21, 23, [0xb8, 0xbc, 0xbe], 20 + i * 3, { camada: 3, bisel: 1.4, contorno: 0.52, metal: 0.3 })
      o.bloco(elipse(x, y, 5.8, 5), 23, 26, SABORES[i], 21 + i * 3, { camada: 3, bisel: 2.6, contorno: 0.42, pincel: naCupula(x, y, 6, 6, undefined, 0.3, 30) })
    }
    // O guarda-sol em gomos, que deixa os potes à vista.
    porSombraEmCima(o.em(15, 5), elipse(0, 0, 19, 19), 24, 40, 4, 0.3)
    o.bloco(sanefa(12, 0, 18, 8, 3), 40, 46, m.pano, 41, { camada: 5, bisel: 2.2, contorno: 0.56, pincel: juntos(emGomosDeLona(12, 0, 8, CREME), naCupula(12, 0, 22, 22, undefined, 0.26, 18)) })
    o.bloco(elipse(12, 0, 3.4, 3.4), 46, 50, OURO, 43, { camada: 5, bisel: 1.8, contorno: 0.5, metal: 0.36 })
  })
}
export const carrinhoDeDoces: VersoesDaMaquina = { algodaoDoce: carrinho('algodaoDoce'), pipoca: carrinho('pipoca'), sorvete: carrinho('sorvete') }

// ---------- a bilheteria ----------

const BILHETERIA = naMedida(2, 2)
type JeitoDaBilheteria = 'listrada' | 'madeira' | 'pedra'

/** O bilhete picotado, com a estrela. */
function porBilhete(o: Obra, x: number, y: number, ang: number, k: number, z: number, cor: Rgb, n: number, camada: number): void {
  const q = o.em(x, y, ang)
  const forma = caixa(-13 * k, -7.4 * k, 13 * k, 7.4 * k, 1.6)
  q.bloco({ b: forma.b, d: (px, py) => Math.max(forma.d(px, py), 2.6 * k - Math.hypot(Math.abs(px) - 13 * k, py)) }, z, z + 1.6, cor, n, { camada, bisel: 1, contorno: 0.5 })
  q.chapa(estrela(0, 0, 5 * k, 2.2 * k, 5), z + 2, CREME, n + 1, { camada, contorno: 0.34 })
}

function bilheteriaDe(jeito: JeitoDaBilheteria): VersaoDaMaquina {
  return BILHETERIA.versao((o, _a, _b, { m }) => {
    const parede: Cor = jeito === 'pedra' ? m.estrutura : mais(m.estrutura, CREME, 0.2)
    o.sombra(caixa(-42, -46, 42, 28, 3), 44)
    o.bloco(caixa(-43, -46, 43, 30, 3), 0, 30, parede, 2, { camada: 1, bisel: 2.4, contorno: 0.56 })
    // O balcão da frente, com a janelinha, os bilhetes e a campainha.
    o.bloco(caixa(-46, 26, 46, 47, 3), 0, 18, jeito === 'pedra' ? mais(m.estrutura, CREME, 0.3) : m.estrutura, 4, { camada: 2, bisel: 2.6, contorno: 0.56, pincel: emTabuas(7, 9) })
    o.chapa(caixa(-24, 22, 24, 30, 2), 18.6, [0x34, 0x2c, 0x2e], 6, { camada: 2, contorno: 0.5 })
    porBilhete(o, -21, 38, -0.2, 0.72, 18.6, [0xd8, 0xa4, 0x46], 8, 3)
    porBilhete(o, -8, 40, 0.24, 0.72, 19.4, [0xc0, 0x5a, 0x4c], 11, 3)
    o.bloco(elipse(25, 38, 5.4, 5.4), 18.6, 24, OURO, 14, { camada: 3, bisel: 2.6, contorno: 0.52, metal: 0.36 })
    const q = o.em(0, -9)
    porSombraEmCima(q.em(6, 9), caixa(-47, -40, 47, 40, 3), 19, 20, 3, 0.32)
    porTelhadinho(q, 48, 40, 44, 10, m.pano, jeito === 'listrada' ? CREME : mais(m.pano, MADEIRA_ESCURA, jeito === 'madeira' ? 0.16 : 0.3), 22, 4, jeito === 'listrada' ? 13 : 8)
    // A de pedra tem um pináculo em cada canto do telhado.
    if (jeito === 'pedra') {
      for (const [i, [x, y]] of ([[-44, -36], [44, -36], [-44, 36], [44, 36]] as const).entries()) {
        q.bloco(caixa(x - 9, y - 9, x + 9, y + 9, 2), 20, 56, m.estrutura, 40 + i * 3, { camada: 5, bisel: 2.8, contorno: 0.54 })
        q.bloco(elipse(x, y, 5.4, 5.4), 56, 62, OURO, 41 + i * 3, { camada: 5, bisel: 2.4, contorno: 0.5, metal: 0.36 })
      }
    }
    // A sanefa da frente e o bilhete dourado no alto.
    o.bloco({ b: [-50, 27, 50, 40], d: (x, y) => Math.max(Math.abs(x) - 50, 27 - y, y - 32 - 6 * Math.abs(Math.sin(((x + 50) / 100) * Math.PI * 6))) }, 44, 48, jeito === 'pedra' ? OURO : m.pano, 26, { camada: 4, bisel: 1.8, contorno: 0.54, pincel: jeito === 'pedra' ? undefined : emListras(16.7, CREME, false, -50) })
    porSombraEmCima(q.em(3, 4), caixa(-22, -13, 22, 13, 3), 54, 28, 5, 0.3)
    porBilhete(q, 0, 0, -0.14, 1.7, 55, [0xe0, 0xb0, 0x54], 30, 5)
    if (jeito === 'listrada') porFlamula(q, -38, -30, 26, 56, daFeira(2), 36, 6)
  })
}
export const bilheteria: VersoesDaMaquina = { listrada: bilheteriaDe('listrada'), madeira: bilheteriaDe('madeira'), pedra: bilheteriaDe('pedra') }

// ---------- o portal ----------

const PORTAL = naMedida(6, 1.5)
type JeitoDoPortal = 'comLuzes' | 'comBandeiras' | 'madeira'
/** A tábua do letreiro: `lib/mobilia/letreiros.ts` escreve dentro dela. */
const TABUA_PINTADA = { x: 106, y0: -24, y1: 20 } as const
/** Na de madeira ela é mais alta: sem lâmpada nem bandeirinha em volta, o nome toma o lugar todo. */
const TABUA_DE_MADEIRA = { x: 106, y0: -28, y1: 27 } as const

function portal(jeito: JeitoDoPortal): VersaoDaMaquina {
  return PORTAL.versao((o, _a, _b, { m }) => {
    const rustico = jeito === 'madeira'
    const TABUA = rustico ? TABUA_DE_MADEIRA : TABUA_PINTADA
    const torre = rustico ? m.estrutura : mais(m.estrutura, CREME, 0.24)
    // As duas torres, com o telhado em gomos e a flâmula.
    for (const l of [-1, 1]) {
      const q = o.em(l * 134, 0)
      q.sombra(caixa(-24, -28, 24, 30, 3), 60)
      q.bloco(caixa(-25, -28, 25, 32, 4), 0, 34, torre, 2 + l, { camada: 1, bisel: 3, contorno: 0.56, pincel: rustico ? emTabuas(10, 5, true, 60) : (_x, y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(Math.abs(y - 24) - 1, 1.2) } })
    }
    // O arco e a tábua do nome, com a sombra que cai no caminho.
    o.sombra(caixa(-112, -14, 112, 18, 3), 52, 0.2, true)
    o.bloco(caixa(-114, -9, 114, 13, 3), 40, 46, m.estrutura, 10, { camada: 2, bisel: 2.4, contorno: 0.56 })
    const curva = (x: number): number => 9 * (1 - (x / (TABUA.x + 8)) ** 2)
    const tabua = { b: [-TABUA.x - 8, TABUA.y0 - 18, TABUA.x + 8, TABUA.y1 + 7] as const, d: (x: number, y: number) => Math.max(Math.abs(x) - TABUA.x - 6, TABUA.y0 - 6 - curva(x) - y, y - TABUA.y1 - 6) }
    o.bloco(tabua, 46, 52, rustico ? mais(m.estrutura, MADEIRA_ESCURA, 0.2) : m.pano, 12, { camada: 3, bisel: 3, contorno: 0.58 })
    o.bloco({ b: tabua.b, d: (x, y) => Math.max(tabua.d(x, y) + 4, -(tabua.d(x, y) + 7)) }, 52, 54, OURO, 14, { camada: 3, bisel: 1.4, contorno: 0.5, metal: 0.32 })
    // Escura também na de madeira: a letra do nome é branca, e no pinho claro ela sumia de longe.
    o.chapa({ b: tabua.b, d: (x, y) => tabua.d(x, y) + 8 }, 52.6, rustico ? mais(m.estrutura, MADEIRA_ESCURA, 0.62) : mais(m.pano, MADEIRA_ESCURA, 0.3), 16, { camada: 3, contorno: 0.4, pincel: rustico ? emTabuas(12, 11, false, 90) : undefined })
    if (jeito === 'comLuzes') {
      const luzes: Ponto[] = [...Array.from({ length: 11 }, (_, i): Ponto => { const x = -100 + i * 20; return [x, TABUA.y0 - 1.6 - curva(x)] }), ...Array.from({ length: 11 }, (_, i): Ponto => [100 - i * 20, TABUA.y1 + 1.6])]
      porLampadas(o, luzes, 3.6, 54, 60, 4)
    }
    for (const l of [-1, 1]) {
      const q = o.em(l * 134, 0)
      porSombraEmCima(q.em(5, 8), elipse(0, 0, 30, 30), 40, 20 + l, 4, 0.3)
      if (rustico) porTelhadinho(q.em(0, 1), 29, 30, 60, 10, m.pano, mais(m.pano, MADEIRA_ESCURA, 0.2), 24 + l * 3, 5, 9)
      else {
        q.bloco(sanefa(0, 0, 29, 12, 4), 60, 64, OURO, 24 + l * 3, { camada: 5, bisel: 1.6, contorno: 0.54, metal: 0.24 })
        q.bloco(elipse(0, 0, 29, 29), 64, 74, m.pano, 25 + l * 3, { camada: 5, bisel: 2.2, contorno: 0.54, pincel: juntos(emGomosDeLona(0, 0, 12, CREME), naCupula(0, 0, 32, 32, undefined, 0.4, 24)) })
        porFlamula(q, 0, 0, 27, 76, l === 1 ? daFeira(1) : daFeira(2), 34 + l * 4, 6)
      }
    }
    if (jeito === 'comBandeiras') {
      porBandeirinhas(o, [-108, 28], [0, 32], 50, 100, 4, 12)
      porBandeirinhas(o, [0, 32], [108, 28], 50, 130, 4, 12, (i) => daFeira(i + 2))
    }
  })
}
export const portalDoPasseio: VersoesDaMaquina = { comLuzes: portal('comLuzes'), comBandeiras: portal('comBandeiras'), madeira: portal('madeira') }

// ---------- as barracas de jogo ----------

const BARRACA = naMedida(3, 2)
type Jogo = 'tiroAoAlvo' | 'argolas' | 'pescaria'
const AGUA_DA_TINA: Rgb = [0x6c, 0xb0, 0xbc]

/** O bichinho de prêmio, de pano, visto de cima. */
function porPremio(o: Obra, x: number, y: number, cor: Rgb, n: number): void {
  const q = o.em(x, y, (sorte(n) - 0.5) * 0.8)
  for (const l of [-1, 1]) q.bloco(elipse(l * 5, -5.4, 3, 3), 24, 28, mais(cor, MADEIRA_ESCURA, 0.12), n + l + 1, { camada: 3, bisel: 1.4, contorno: 0.48 })
  q.bloco(elipse(0, 0, 7.4, 7), 24, 30, cor, n + 3, { camada: 3, bisel: 3.4, contorno: 0.5 })
  q.bloco(elipse(0, 2.6, 3.4, 2.8), 30, 32, CREME, n + 4, { camada: 3, bisel: 1.4, contorno: 0.4 })
}

function barraca(jogo: Jogo): VersaoDaMaquina {
  return BARRACA.versao((o, _a, _b, { m }) => {
    o.sombra(caixa(-78, -50, 78, 50, 3), 28)
    // O estrado, os lados e o balcão da frente.
    o.bloco(caixa(-78, -50, 78, 50, 3), 0, 5, mais(m.madeira, MADEIRA_ESCURA, 0.28), 2, { camada: 1, bisel: 2, contorno: 0.56, pincel: emTabuas(12, 3) })
    for (const l of [-1, 1]) o.bloco(caixa(l * 76 - 4, -48, l * 76 + 4, 44, 2), 5, 26, m.madeira, 4 + l, { camada: 2, bisel: 2, contorno: 0.54 })
    o.bloco(caixa(-80, 36, 80, 52, 3), 5, 22, m.madeira, 8, { camada: 2, bisel: 2.8, contorno: 0.56, pincel: emTabuas(8, 5, false, 70) })
    o.bloco(caixa(-80, 46, 80, 53, 2), 22, 25, m.toldo, 9, { camada: 2, bisel: 1.6, contorno: 0.52, pincel: emListras(16, CREME, false, -80) })
    if (jogo === 'tiroAoAlvo') {
      for (const [i, x] of [-52, -18, 17, 52].entries()) {
        const r = i % 2 === 0 ? 14 : 12
        porSombraEmCima(o.em(x + 3, 12), elipse(0, 0, r, r), 6, 20 + i * 5, 2, 0.32)
        for (const [j, k] of [1, 0.66, 0.32].entries()) o.bloco(elipse(x, 8 + (i % 2) * 4, r * k, r * k), 10 + j * 1.6, 12 + j * 1.6, j % 2 === 0 ? mais(m.toldo, [0xc0, 0x40, 0x3a], 0.3) : CREME, 21 + i * 5 + j, { camada: 2, bisel: 1.2, contorno: 0.5 })
      }
      for (const [i, x] of [-30, 34].entries()) o.em(x, 40, i === 0 ? 0.1 : -0.16).bloco(uniao(caixa(-17, -1.8, 9, 1.8, 1), poligono([[7, -2.4], [19, -4], [19, 4], [7, 2.4]])), 23, 26, MADEIRA_ESCURA, 44 + i, { camada: 3, bisel: 1.2, contorno: 0.5 })
    } else if (jogo === 'argolas') {
      for (let i = 0; i < 8; i += 1) {
        const [x, y] = [-56 + (i % 4) * 37 + (i > 3 ? 14 : 0), i > 3 ? 20 : 1]
        porSombraEmCima(o.em(x + 3, y + 4), elipse(0, 0, 6, 6), 6, 20 + i * 4, 2, 0.3)
        o.bloco(elipse(x, y, 5.6, 5.6), 5, 20, [0x6c, 0x92, 0x70], 21 + i * 4, { camada: 2, bisel: 2, contorno: 0.54 })
        o.bloco(elipse(x, y, 2.6, 2.6), 20, 25, CREME, 22 + i * 4, { camada: 2, bisel: 1, contorno: 0.46 })
        if (i % 3 === 0) o.bloco(anel(x + 2, y + 1, 10, 9.4, 7.4, 6.8), 12, 14, daFeira(i), 23 + i * 4, { camada: 2, bisel: 1, contorno: 0.5 })
      }
      for (const [i, x] of [-44, -34, 40].entries()) o.bloco(anel(x, 42 - (i % 2) * 2, 9, 8, 6.4, 5.4), 23 + i, 25 + i, daFeira(i + 1), 60 + i, { camada: 3, bisel: 1, contorno: 0.5 })
    } else {
      // A tina de água com os peixes de madeira e as varinhas no balcão.
      o.bloco(caixa(-64, -8, 64, 30, 13), 5, 15, mais(m.madeira, CREME, 0.16), 20, { camada: 2, bisel: 2.8, contorno: 0.56 })
      o.chapa(caixa(-58, -2, 58, 24, 9), 15.4, AGUA_DA_TINA, 21, { camada: 2, contorno: 0.54, pincel: (x, y, s) => { s[3] += 0.12 * Math.sin(x * 0.24 + Math.sin(y * 0.3) * 1.6) - 0.12 * dentro(y - 6, 10) } })
      for (const [i, [x, y, a]] of ([[-41, 8, 0.3], [-12, 15, -0.5], [17, 6, 2.8], [42, 14, 0.1]] as const).entries()) {
        o.em(x, y, a).bloco(uniao(elipse(0, 0, 10, 5.6), poligono([[-8, 0], [-16, -6], [-16, 6]])), 16, 18.4, daFeira(i), 30 + i * 3, { camada: 2, bisel: 2.2, contorno: 0.5 })
        o.em(x, y, a).chapa(elipse(5.4, -1.8, 1.3, 1.3), 18.8, [0x2a, 0x22, 0x22], 31 + i * 3, { camada: 2, contorno: 0.1 })
      }
      for (const [i, x] of [-36, 30].entries()) {
        o.bloco(barra(x, 44, x + 26, 12, 2.6), 24, 26, MADEIRA_ESCURA, 50 + i, { camada: 3, bisel: 1, contorno: 0.48 })
        o.bloco(elipse(x, 44, 3.6, 3.6), 24, 27, OURO, 54 + i, { camada: 3, bisel: 1.4, contorno: 0.46 })
      }
    }
    // Os prêmios embaixo da ponta do toldo, e o toldo listrado por cima do fundo.
    for (let i = 0; i < 6; i += 1) porPremio(o, -58 + i * 23.4 + (sorte(i + 5) - 0.5) * 6, -14 + (i % 2) * 3, daFeira(i + (jogo === 'argolas' ? 2 : 0)), 70 + i * 6)
    porSombraEmCima(o.em(4, 8), caixa(-84, -54, 84, -16, 3), 30, 120, 4, 0.34)
    o.bloco({ b: [-84, -55, 84, -10], d: (x, y) => Math.max(Math.abs(x) - 83, -55 - y, y + 18 - 6 * Math.abs(Math.sin(((x + 83) / 166) * Math.PI * 9))) }, 40, 48, m.toldo, 122, {
      camada: 5, bisel: 2.6, contorno: 0.56, pincel: juntos(emListras(166 / 9, CREME, false, -83), (_x, y, s, _z, topo) => { if (topo) s[3] += 0.16 - 0.3 * Math.max(0, (y + 40) / 26) - 0.18 * dentro(Math.abs(y + 41) - 0.9, 1.4) }),
    })
    porFlamula(o, 70, -44, 11, 50, daFeira(1), 130, 6)
    o.bloco(estrela(0, -38, 11, 5, 5), 48, 51, OURO, 136, { camada: 6, bisel: 1.8, contorno: 0.52, metal: 0.3 })
  })
}
export const barracasDeJogo: VersoesDaMaquina = { tiroAoAlvo: barraca('tiroAoAlvo'), argolas: barraca('argolas'), pescaria: barraca('pescaria') }
