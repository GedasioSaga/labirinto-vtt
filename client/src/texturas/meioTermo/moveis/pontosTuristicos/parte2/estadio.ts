/** O ESTÁDIO (31/12/2026): o campo com a pista em volta, a arquibancada reta, a torre de luz e o placar. Tudo visto de cima. */
import type { Rgb } from '../../../../ruido'
import { naRepeticao } from '../../apoioDaLoja'
import { dentro, puxar } from '../../apoioDaTransmissao'
import { sorte, VOLTA } from '../../basesNoCeu/apoio'
import { mais, type Cor } from '../../dirigiveis/apoio'
import { anel, barra, cadeia, caixa, elipse, menos, uniao, type Forma, type Ponto } from '../../formas'
import { juntos, naCupula, naMedida, porRachadura, porSombraEmCima, usoDe, type VersaoDaMaquina, type VersoesDaMaquina } from '../../vapor/apoio'
import { CREME, daFeira, deFerro, desbotada, emTabuas, LAMPADA, MADEIRA_ESCURA, porLampadas, porMato, TERRA } from '../apoio'
import { BRANCO, manchado, porClaro, TINTA_ESCURA } from './apoio'

// ---------- o campo ----------

const CAMPO = naMedida(24, 15)
type JeitoDoCampo = 'gramado' | 'deTerra' | 'gasto'
const GRAMA: Rgb = [0x70, 0x9a, 0x50]
const GRAMA_CLARA: Rgb = [0x84, 0xac, 0x5c]
const SAIBRO: Rgb = [0xb4, 0x6e, 0x52]
const CHAO_BATIDO: Rgb = [0xc2, 0xa0, 0x70]

function campo(jeito: JeitoDoCampo): VersaoDaMaquina {
  const gasto = jeito === 'gasto'
  return CAMPO.versao((o, a, b, { m }) => {
    const fora = caixa(-a + 6, -b + 6, a - 6, b - 6, 190)
    const relva = caixa(-a + 104, -b + 92, a - 104, b - 92, 116)
    // A pista de saibro com as raias, e a borda clara.
    o.bloco(fora, 0, 1.4, mais(CREME, TERRA, 0.24), 2, { camada: 1, bisel: 2, contorno: 0.4 })
    o.chapa(caixa(-a + 14, -b + 14, a - 14, b - 14, 184), 1.6, jeito === 'deTerra' ? mais(SAIBRO, CHAO_BATIDO, 0.5) : SAIBRO, 3, {
      camada: 1, contorno: 0.3,
      pincel: juntos(manchado(0.12, 90, 3), manchado(0.08, 16, 4), (x, y, s) => {
        const d = relva.d(x, y)
        if (d > 4 && d < 74) puxar(s, CREME, (gasto ? 0.34 : 0.8) * dentro(10.3 - Math.abs(naRepeticao(d - 4, 23) - 11.5), 1.1))
      }),
    })
    o.bloco(relva, 1.6, 2.4, jeito === 'deTerra' ? CHAO_BATIDO : GRAMA, 5, {
      camada: 1, bisel: 1.6, contorno: 0.4,
      pincel: juntos((x, y, s, _z, topo) => {
        if (!topo) return
        if (jeito === 'deTerra') { s[3] += 0.05 * Math.sin(Math.hypot(x, y) * 0.16); return }
        // As faixas do corte da grama, uma clara e uma escura.
        puxar(s, GRAMA_CLARA, naRepeticao(Math.floor((x + 1200) / 92), 2) === 0 ? 0.8 : 0)
        s[3] += 0.05 * Math.sin(y * 0.9 + sorte(Math.floor(x / 5)) * 6)
        if (gasto) for (const [cx, cy, r] of [[-440, 0, 90], [430, 20, 100], [20, -20, 80], [-160, 190, 70], [240, -190, 60]] as const) puxar(s, CHAO_BATIDO, 0.86 * dentro(Math.hypot(x - cx, (y - cy) * 1.2) - r * 0.6 - 9 * Math.sin(Math.atan2(y - cy, x - cx) * 3 + r) - 5 * Math.sin(Math.atan2(y - cy, x - cx) * 7), 30))
      }, manchado(0.12, 120, 6), manchado(0.07, 14, 7)),
    })
    // As riscas de cal.
    const [cx, cy, z] = [530, 292, 2.8]
    const cal: Cor = gasto ? mais(BRANCO, GRAMA, 0.34) : BRANCO
    const risca = (forma: Forma, n: number): void => o.chapa(forma, z, cal, n, { camada: 1, contorno: 0, bisel: 0, alfa: gasto ? 0.6 : 0.9, suave: 0.8 })
    risca(menos(caixa(-cx, -cy, cx, cy, 2), caixa(-cx + 6, -cy + 6, cx - 6, cy - 6, 1)), 10)
    risca(caixa(-3, -cy, 3, cy), 11)
    risca(anel(0, 0, 92, 92, 86, 86), 12)
    risca(elipse(0, 0, 8, 8), 13)
    for (const l of [-1, 1]) {
      const q = o.em(l * cx, 0, l > 0 ? Math.PI : 0)
      const daArea = (longe: number, meia: number, n: number): void => q.chapa(menos(caixa(0, -meia, longe, meia), caixa(0, -meia + 6, longe - 6, meia - 6)), z, cal, n + l, { camada: 1, contorno: 0, bisel: 0, alfa: gasto ? 0.6 : 0.9, suave: 0.8 })
      daArea(170, 172, 16)
      daArea(66, 88, 20)
      q.chapa({ b: [164, -80, 240, 80], d: (x, y) => Math.max(Math.abs(Math.hypot(x - 116, y) - 88) - 3, 168 - x) }, z, cal, 24 + l, { camada: 1, contorno: 0, bisel: 0, alfa: gasto ? 0.6 : 0.9, suave: 0.8 })
      // O gol, com a rede.
      q.sombra(caixa(-40, -44, 0, 44, 3), 22, 0.2)
      q.chapa(caixa(-38, -42, 0, 42, 4), 10, BRANCO, 28 + l, { camada: 2, alfa: 0.5, contorno: 0.3, pincel: (x, y, s) => { s[4] = Math.max(dentro(3.2 - Math.abs(naRepeticao(x, 8) - 4), 0.8), dentro(3.2 - Math.abs(naRepeticao(y, 8) - 4), 0.8)) > 0.4 ? 0.9 : 0.3 } })
      q.bloco(cadeia([[-38, -42], [0, -45], [0, 45], [-38, 42]], 4), 18, 26, m.pano, 32 + l, { camada: 2, bisel: 2.4, contorno: 0.54 })
      for (const v of [-1, 1]) o.bloco(elipse(l * cx, v * cy, 7, 7), 3, 20, m.pano, 36 + l + v * 3, { camada: 2, bisel: 2.6, contorno: 0.54 })
    }
    if (gasto) porMato(o, [[-560, -230], [-300, 330], [520, 250], [120, -330], [580, -40]], 22, 3, 50, 2)
  })
}
export const campoDoEstadio: VersoesDaMaquina = { gramado: campo('gramado'), deTerra: campo('deTerra'), gasto: campo('gasto') }

// ---------- a arquibancada reta, com o degrau mais baixo embaixo ----------

const LONGA = naMedida(8, 3.5)
const DEGRAUS = 5
type JeitoDaLonga = 'madeira' | 'pedra' | 'almofadas'

function longa(jeito: JeitoDaLonga): VersaoDaMaquina {
  return LONGA.versao((o, a, b, { m }) => {
    const dePedra = jeito === 'pedra'
    const base: Cor = dePedra ? mais(m.estrutura, CREME, 0.1) : m.estrutura
    const [x, y0, y1] = [a - 3, -b + 5, b - 5]
    const fundo = (y1 - y0) / DEGRAUS
    o.sombra(caixa(-x, y0, x, y1, 2), 16, 0.24)
    const escadas = [-x / 2 + 12, x / 2 - 12]
    const corredor = uniao(caixa(escadas[0] - 19, y0 - 4, escadas[0] + 19, y1 + 4), caixa(escadas[1] - 19, y0 - 4, escadas[1] + 19, y1 + 4))
    for (let i = 0; i < DEGRAUS; i += 1) {
      const [de, ate, z] = [y1 - i * fundo, y1 - (i + 1) * fundo, 3 + i * 4]
      o.bloco(caixa(-x, y0, x, de, 2), i === 0 ? 0 : z - 4, z, mais(base, dePedra ? [0xf0, 0xe6, 0xd2] : CREME, 0.05 + i * 0.055), 10 + i, {
        camada: 1, bisel: 2.4, contorno: 0.5,
        pincel: (px, py, s, _z, topo) => {
          if (!topo) return
          const t = Math.floor((px + i * 13) / 34)
          s[3] += (sorte(t + i * 41) - 0.5) * (dePedra ? 0.12 : 0.09)
          if (dePedra) s[3] -= 0.2 * dentro(Math.min(naRepeticao(px + i * 13, 34), 34 - naRepeticao(px + i * 13, 34)) - 0.6, 1)
          else s[3] -= 0.16 * dentro(Math.abs(naRepeticao(py - y0, fundo / 3) - fundo / 6) - fundo / 6 + 0.7, 1)
          if (i < DEGRAUS - 1) s[3] -= 0.3 * dentro(py - ate - 6, 6)
        },
      })
      if (dePedra) continue
      const banco = menos(caixa(-x + 6, ate + 4, x - 6, de - fundo * 0.42, 2), corredor)
      if (jeito === 'madeira') { o.bloco(banco, z, z + 5, i % 2 === 0 ? m.pano : CREME, 30 + i, { camada: 2, bisel: 2.4, contorno: 0.5, pincel: (_x, py, s, _z, topo) => { if (topo) s[3] -= 0.12 * dentro(Math.abs(py - ate - 4 - fundo * 0.26) - 0.7, 1) } }); continue }
      o.bloco(banco, z, z + 3, mais(base, MADEIRA_ESCURA, 0.12), 30 + i, { camada: 2, bisel: 1.8, contorno: 0.48 })
      for (let j = 0; j < 13; j += 1) {
        const px = -x + 20 + j * ((2 * x - 40) / 12)
        if (corredor.d(px, 0) < 13 || sorte(j * 7 + i * 31) < 0.14) continue
        o.em(px, ate + 4 + fundo * 0.27, (sorte(j + i * 17) - 0.5) * 0.2).bloco(caixa(-12, -9, 12, 9, 4), z + 3, z + 7, [mais(m.pano, CREME, 0.2), CREME, mais(daFeira(1), CREME, 0.2), mais(m.pano, CREME, 0.2)][Math.floor(sorte(j * 3 + i * 11) * 4)], 100 + i * 30 + j, { camada: 2, bisel: 3, contorno: 0.48 })
      }
    }
    for (const [k, ex] of escadas.entries()) for (let i = 0; i < DEGRAUS * 2; i += 1) {
      const y = y1 - 8 - (i * (y1 - y0 - 14)) / (DEGRAUS * 2)
      o.bloco(caixa(ex - 16, y - 8, ex + 16, y + 8, 1.6), 3 + i * 2, 5 + i * 2, dePedra ? mais(base, CREME, 0.3) : mais(m.estrutura, CREME, 0.36), 300 + i + k * 20, { camada: 3, bisel: 1.6, contorno: 0.48 })
    }
    o.bloco(caixa(-x, y0, x, y0 + 7, 1.6), 22, 27, dePedra ? base : m.pano, 350, { camada: 3, bisel: 2.2, contorno: 0.52 })
  })
}
export const arquibancadaLonga: VersoesDaMaquina = { madeira: longa('madeira'), pedra: longa('pedra'), almofadas: longa('almofadas') }

// ---------- a torre de luz, que olha para baixo ----------

const TORRE = naMedida(2, 2)
type JeitoDaTorreDeLuz = 'quatro' | 'aro' | 'apagada'

function torreDe(jeito: JeitoDaTorreDeLuz): VersaoDaMaquina {
  const apagada = jeito === 'apagada'
  return TORRE.versao((o, _a, _b, { m }) => {
    const ferro: Cor = apagada ? desbotada(m.estrutura, 0.3) : deFerro(m.estrutura)
    const uso = usoDe(apagada ? 'gasta' : 'nova', 27)
    o.sombra(caixa(-36, -46, 36, 24, 4), 12)
    o.sombra(caixa(-46, -8, 46, 40, 6), 90, 0.24, true)
    // O pé de concreto e o mastro em treliça.
    o.bloco(caixa(-38, -50, 38, 26, 5), 0, 7, mais(CREME, [0x90, 0x90, 0x90], 0.6), 2, { camada: 1, bisel: 2.6, contorno: 0.54, pincel: juntos(manchado(0.1, 24, 3), uso) })
    const cantos: readonly Ponto[] = [[-27, -39], [27, -39], [27, 15], [-27, 15]]
    o.bloco(uniao(barra(-27, -39, 27, 15, 5), barra(27, -39, -27, 15, 5)), 10, 30, ferro, 4, { camada: 2, bisel: 2, contorno: 0.54, metal: 0.2, pincel: uso })
    o.bloco(menos(caixa(-30, -42, 30, 18, 2), caixa(-23, -35, 23, 11, 2)), 30, 44, ferro, 5, { camada: 2, bisel: 2.2, contorno: 0.56, metal: 0.2, pincel: uso })
    for (const [i, [x, y]] of cantos.entries()) o.bloco(elipse(x, y, 6.4, 6.4), 7, 48, ferro, 6 + i, { camada: 2, bisel: 2.8, contorno: 0.54, metal: 0.2, pincel: uso })
    // O painel no alto, virado para o campo, e os refletores.
    porSombraEmCima(o.em(6, 9), caixa(-48, -12, 48, 38, 6), 44, 12, 3, 0.32)
    if (!apagada) porClaro(o, 0, 26, 58, 48, LAMPADA, 13, 4, 0.36)
    const lugares: readonly Ponto[] = jeito === 'aro' ? Array.from({ length: 6 }, (_, i): Ponto => { const a = (i / 6) * VOLTA + 0.5; return [Math.cos(a) * 25, 12 + Math.sin(a) * 25] }) : [[-26, 0], [26, 0], [-26, 27], [26, 27]]
    if (jeito === 'aro') o.bloco(anel(0, 12, 37, 37, 13, 13), 74, 84, m.pano, 14, { camada: 5, bisel: 3, contorno: 0.56, pincel: uso })
    else o.bloco(caixa(-50, -18, 50, 46, 7), 74, 84, apagada ? desbotada(m.pano, 0.5) : m.pano, 14, { camada: 5, bisel: 3, contorno: 0.58, pincel: juntos((_x, y, s, _z, topo) => { if (topo) s[3] += 0.08 - 0.003 * y }, uso) })
    const r = jeito === 'aro' ? 10 : 15.4
    for (const [i, [x, y]] of lugares.entries()) {
      o.bloco(elipse(x, y, r + 2.6, r * 0.84 + 2.6), 84, 88, mais(ferro, TINTA_ESCURA, 0.3), 20 + i * 4, { camada: 5, bisel: 1.8, contorno: 0.56, metal: 0.3 })
      o.chapa(elipse(x, y, r, r * 0.84), 88.4, apagada ? [0x6a, 0x72, 0x76] : [0xff, 0xf0, 0xc0], 21 + i * 4, { camada: 5, contorno: 0.44, pincel: juntos(naCupula(x, y, r, r, undefined, apagada ? 0.3 : 0.12, apagada ? 26 : 50), (px, _y, s) => { s[3] -= 0.1 * dentro(2.4 - Math.abs(naRepeticao(px - x, 6) - 3), 0.8) }) })
      if (apagada && i % 3 === 0) porRachadura(o, [[x - 8, y - 5], [x, y], [x + 3, y + 8]], 89, 40 + i * 2, { camada: 5, r: 1 })
    }
    if (apagada) porMato(o, [[-34, 24], [36, -44]], 14, 6, 50, 3)
  })
}
export const torreDeLuz: VersoesDaMaquina = { quatro: torreDe('quatro'), aro: torreDe('aro'), apagada: torreDe('apagada') }

// ---------- o placar ----------

const PLACAR = naMedida(5, 1.5)
type JeitoDoPlacar = 'eletrico' | 'madeira' | 'quebrado'
/** O quadro escuro: `lib/mobilia/letreiros.ts` escreve dentro dele. */
export const QUADRO_DO_PLACAR = { x: 116, y: 22 } as const

function placar(jeito: JeitoDoPlacar): VersaoDaMaquina {
  const quebrado = jeito === 'quebrado'
  return PLACAR.versao((o, _a, _b, { m }) => {
    const uso = usoDe(quebrado ? 'gasta' : 'nova', 33)
    o.sombra(caixa(-134, -34, 134, 34, 4), 60)
    // As duas pernas aparecem atrás, com a escora.
    for (const l of [-1, 1]) o.bloco(caixa(l * 92 - 9, -40, l * 92 + 9, 34, 2), 0, 40, m.estrutura, 2 + l, { camada: 1, bisel: 2.4, contorno: 0.56, pincel: uso })
    const moldura = caixa(-136, -35, 136, 35, jeito === 'madeira' ? 3 : 9)
    o.bloco(moldura, 40, 52, quebrado ? desbotada(m.pano, 0.44) : m.pano, 6, { camada: 3, bisel: 3.4, contorno: 0.58, pincel: juntos(jeito === 'madeira' ? emTabuas(12, 3) : undefined, uso) })
    const { x, y } = QUADRO_DO_PLACAR
    o.bloco(caixa(-x - 4, -y - 4, x + 4, y + 4, 4), 52, 54, jeito === 'madeira' ? mais(m.estrutura, CREME, 0.24) : mais(CREME, MADEIRA_ESCURA, quebrado ? 0.4 : 0.1), 8, { camada: 3, bisel: 1.6, contorno: 0.5, pincel: uso })
    o.chapa(caixa(-x, -y, x, y, 2.4), 54.4, jeito === 'madeira' ? [0x34, 0x48, 0x40] : [0x22, 0x28, 0x34], 9, { camada: 3, contorno: 0.54, pincel: juntos(manchado(0.12, 40, 5), jeito === 'madeira' ? undefined : (px, py, s) => { s[3] -= 0.1 * dentro(Math.min(naRepeticao(px, 7), naRepeticao(py, 7)) - 0.6, 0.8) }) })
    if (jeito === 'madeira') { for (const [i, px] of [-60, 60].entries()) o.bloco(elipse(px, -31, 5, 4), 52, 58, daFeira(1), 12 + i, { camada: 4, bisel: 2, contorno: 0.5, metal: 0.3 }); return }
    const pontos: Ponto[] = [...Array.from({ length: 12 }, (_, i): Ponto[] => [[-121 + i * 22, -30.4], [-121 + i * 22, 30.4]]).flat(), [-129, -10], [-129, 10], [129, -10], [129, 10]]
    porLampadas(o, pontos, 3, 54, 20, 4, (i) => quebrado && i % 3 !== 0)
    if (quebrado) { porRachadura(o, [[40, -22], [54, -6], [48, 6], [66, 22]], 55, 100, { camada: 4, r: 1.4 }); porRachadura(o, [[54, -6], [84, -12]], 55, 102, { camada: 4, r: 1 }) }
  })
}
export const placarDoEstadio: VersoesDaMaquina = { eletrico: placar('eletrico'), madeira: placar('madeira'), quebrado: placar('quebrado') }
