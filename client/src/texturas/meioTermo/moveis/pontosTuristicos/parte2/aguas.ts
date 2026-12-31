/** AS TERMAS E A PRAIA (31/12/2026): a piscina com o mosaico no fundo, o trampolim, a quadra de areia e o quiosque de palha. Tudo visto de cima. */
import type { Rgb } from '../../../../ruido'
import { naRepeticao, type Obra } from '../../apoioDaLoja'
import { dentro, puxar } from '../../apoioDaTransmissao'
import { sorte, VOLTA } from '../../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../../dirigiveis/apoio'
import { anel, barra, cadeia, caixa, elipse, menos, uniao, type Forma, type Ponto } from '../../formas'
import { juntos, naCupula, naMedida, porRachadura, porSombraEmCima, usoDe, type VersaoDaMaquina, type VersoesDaMaquina } from '../../vapor/apoio'
import { CREME, daFeira, desbotada, emGomosDeLona, emTabuas, estrela, MADEIRA_ESCURA, OURO, porMato, sanefa, TERRA } from '../apoio'
import { AREIA_CLARA, BRANCO, emBlocos, emPalha, esfiapada, manchado, PALHA, PALHA_VELHA, porAgua, porPedras, porSombraDaBeira, redeDeLuz, ROCHA, TURQUESA } from './apoio'

// ---------- a piscina das termas ----------

const PISCINA = naMedida(6, 4)
type JeitoDaPiscina = 'mosaico' | 'redonda' | 'dePedra'

/** A bacia, `folga` px para dentro da pegada. */
function bacia(jeito: JeitoDaPiscina, folga: number): Forma {
  if (jeito === 'redonda') return elipse(0, 0, 164 - folga, 108 - folga)
  if (jeito === 'mosaico') return uniao(caixa(-116 + folga, -108 + folga, 116 - folga, 108 - folga, 8), uniao(elipse(-106, 0, 59 - folga, 74 - folga), elipse(106, 0, 59 - folga, 74 - folga)))
  return {
    b: [-164, -108, 164, 108],
    d: (x, y) => { const a = Math.atan2(y * 1.5, x); return (Math.hypot(x / 1.5, y) - (100 - folga + 6 * Math.sin(a * 3 + 1) + 4 * Math.sin(a * 5))) * 0.9 },
  }
}

/** O fundo: as pastilhas, o medalhão no meio e a grega na beira. */
function porFundo(o: Obra, dentroDela: Forma, pano: Cor, jeito: JeitoDaPiscina, n: number): void {
  const [cor, clara] = [rgbDe(pano), CREME]
  o.chapa(dentroDela, 0.8, jeito === 'dePedra' ? mais(AREIA_CLARA, ROCHA, 0.4) : clara, n, {
    camada: 1, contorno: 0.4,
    pincel: jeito === 'dePedra' ? manchado(0.24, 60, n) : (x, y, s) => {
      const beira = -dentroDela.d(x, y)
      const r = jeito === 'redonda' ? Math.hypot(x / 1.4, y) : Math.hypot(x, y)
      if (beira < 22 && beira > 8) puxar(s, cor, naRepeticao(x + y, 22) < 11 ? 0.95 : 0.5)
      const a = Math.atan2(y, x) / VOLTA
      if (r < 58) puxar(s, cor, r < 14 || (r > 44 && r < 52) || (r > 18 && r < 40 && naRepeticao(a * 16, 1) < 0.5) ? 0.9 : 0)
      else if (beira > 26 && naRepeticao(Math.floor(x / 26) + Math.floor(y / 26), 2) === 0) puxar(s, cor, 0.24)
      s[3] -= 0.13 * dentro(Math.min(naRepeticao(x, 13), naRepeticao(y, 13)) - 0.5, 1)
    },
  })
}

function piscina(jeito: JeitoDaPiscina): VersaoDaMaquina {
  const agua = bacia(jeito, jeito === 'dePedra' ? 16 : 17)
  // De que lado se entra: três degraus largos que somem na água.
  const degraus = (o: Obra, cor: Cor): void => {
    for (let i = 2; i >= 0; i -= 1) {
      const x = -156 + (jeito === 'redonda' ? 4 : 0)
      const forma: Forma = { b: agua.b, d: (px, py) => Math.max(agua.d(px, py), Math.hypot((px - x) * 1.1, py) - 34 - i * 15) }
      o.chapa(forma, 1 + (2 - i) * 0.5, mais(cor, TURQUESA, 0.14 + i * 0.2), 20 + i, { camada: 1, contorno: 0.44, bisel: 1.2 })
    }
  }
  return PISCINA.versao((o, _a, _b, { m }) => {
    const borda: Cor = mais(m.estrutura, CREME, 0.24)
    if (jeito !== 'dePedra') {
      o.sombra(bacia(jeito, 0), 5, 0.24)
      o.bloco(menos(bacia(jeito, 0), agua), 0, 5, borda, 2, { camada: 1, bisel: 2.6, contorno: 0.54, pincel: emBlocos(28, 28, 4, 0.16) })
      o.bloco(menos(bacia(jeito, 11), agua), 5, 7, mais(borda, BRANCO, 0.24), 3, { camada: 1, bisel: 2, contorno: 0.44 })
    }
    porFundo(o, agua, m.pano, jeito, 6)
    degraus(o, jeito === 'dePedra' ? ROCHA : borda)
    porAgua(o, agua, 2, 30, 2, { alfa: jeito === 'dePedra' ? 0.8 : 0.56, rasa: 30 })
    porSombraDaBeira(o, agua, 2.4, 34, 2, 9, 0.34)
    if (jeito === 'dePedra') {
      const volta = Array.from({ length: 30 }, (_, i): readonly [number, number, number] => { const a = (i / 30) * VOLTA; const r = 98 + 6 * Math.sin(Math.atan2(Math.sin(a) * 1.5, Math.cos(a) * 1.5) * 3 + 1); return [Math.cos(a) * r * 1.5, Math.sin(a) * r, a + Math.PI / 2] })
      porPedras(o, volta.filter((_, i) => i !== 15), 15, 12, mais(m.estrutura, ROCHA, 0.6), 200, 3)
      porMato(o, [[-120, -72], [88, 90], [140, 56], [-46, 100]], 14, 9, 300, 3)
      return
    }
    // A bica de bronze no alto, com o leque de água, e as bolas da beira.
    o.bloco(caixa(-22, -110, 22, -88, 6), 5, 18, borda, 40, { camada: 3, bisel: 3.4, contorno: 0.54 })
    o.bloco(uniao(elipse(0, -97, 10, 9), caixa(-4, -97, 4, -82, 3)), 18, 26, OURO, 42, { camada: 3, bisel: 3.4, contorno: 0.52, metal: 0.34 })
    o.chapa(elipse(0, -72, 17, 13), 3, BRANCO, 44, { camada: 3, alfa: 0.62, contorno: 0, suave: 5 })
    for (const [i, x] of [-74, 74].entries()) o.bloco(elipse(x, jeito === 'redonda' ? -89 : -99, 7, 7), 6, 15, OURO, 46 + i, { camada: 3, bisel: 3.6, contorno: 0.5, metal: 0.34 })
  }, {
    // A luz que passeia na água, por cima da parada: duas redes que se cruzam.
    pecas: ([[14, 6, 5.2], [-10, 9, 6.6]] as const).map(([x, y, s], i) => ({
      desenhar: (o: Obra) => {
        const menor = bacia(jeito, 34)
        const rede = redeDeLuz(44 + i * 12, 0.9, 70 + i)
        o.chapa(menor, 2.8, BRANCO, 50 + i, { camada: 2, alfa: 0.17, contorno: 0, bisel: 0, suave: 10, pincel: (px, py, q, z, topo) => { const antes = q[0]; puxar(q, TURQUESA, 0.9); rede(px, py, q, z, topo); q[0] = Math.min(antes, q[0]) } })
      },
      animacao: PISCINA.anda(x, y, s, i * 0.4),
      efeito: 'agua' as const,
    })),
    vapor: { x: 26, y: 4 },
  })
}
export const piscinaDeTermas: VersoesDaMaquina = { mosaico: piscina('mosaico'), redonda: piscina('redonda'), dePedra: piscina('dePedra') }

// ---------- o trampolim, com a prancha para baixo ----------

const TRAMPOLIM = naMedida(2, 5)
type JeitoDoTrampolim = 'baixo' | 'torre' | 'gasto'

function trampolimDe(jeito: JeitoDoTrampolim): VersaoDaMaquina {
  const gasto = jeito === 'gasto'
  return TRAMPOLIM.versao((o, _a, _b, { m }) => {
    const [pano, uso] = [gasto ? desbotada(m.pano, 0.5) : m.pano, usoDe(gasto ? 'gasta' : 'nova', 13)]
    const alta = jeito === 'torre'
    const z = alta ? 54 : 24
    o.sombra(caixa(-15, -40, 15, 136, 4), z, 0.26, true)
    o.sombra(caixa(-40, -134, 40, -20, 4), alta ? 40 : 14)
    // A base com os degraus de trás e o corrimão; na torre, a plataforma larga.
    o.bloco(caixa(-42, -112, 42, -16, 4), 0, alta ? 40 : 14, m.estrutura, 2, { camada: 1, bisel: 2.8, contorno: 0.56, pincel: juntos(emTabuas(12, 3), uso) })
    for (let i = 0; i < 4; i += 1) o.bloco(caixa(-24, -138 + i * 8, 24, -128 + i * 8, 2), i * 3, (alta ? 8 : 3) + i * (alta ? 9 : 3), mais(m.estrutura, CREME, 0.16 + i * 0.07), 4 + i, { camada: 1, bisel: 2, contorno: 0.54 })
    for (const l of [-1, 1]) {
      for (const [i, y] of [-106, -64, -22].entries()) o.bloco(elipse(l * 36, y, 5, 5), z - 12, z + 12, alta ? CREME : m.estrutura, 10 + i + l * 4, { camada: 3, bisel: 2.4, contorno: 0.54 })
      o.bloco(barra(l * 36, -108, l * 36, -20, 5), z + 8, z + 12, alta ? pano : CREME, 18 + l, { camada: 3, bisel: 2, contorno: 0.54, pincel: uso })
    }
    if (alta) o.bloco(caixa(-31, -104, 31, -24, 3), 40, 46, mais(m.estrutura, CREME, 0.4), 20, { camada: 2, bisel: 2, contorno: 0.5, pincel: emTabuas(10, 7, true) })
    // A prancha: a madeira clara, a lixa no meio e a listra da ponta.
    porSombraEmCima(o.em(6, 8), caixa(-15, -92, 15, -18, 3), 16, 24, 2, 0.3)
    const comprida = gasto ? 96 : 136
    const ponta: Forma = gasto ? { b: [-15, -96, 15, comprida + 4], d: (x, y) => Math.max(caixa(-15, -96, 15, comprida + 8, 2).d(x, y), y - comprida - 5 * Math.sin(x * 0.9)) } : caixa(-15, -96, 15, comprida, 6)
    o.bloco(ponta, z - 4, z, pano, 26, {
      camada: 4, bisel: 2.4, contorno: 0.58,
      pincel: juntos((x, y, s, _z, topo) => {
        if (!topo) return
        if (Math.abs(x) < 10 && y > -88 && y < comprida - 26) puxar(s, mais(CREME, AREIA_CLARA, 0.4), 0.92)
        if (y > comprida - 20 && y < comprida - 11) puxar(s, CREME, 0.95)
      }, manchado(0.06, 14, 5), uso),
    })
    o.bloco(caixa(-19, -30, 19, -21, 3), z, z + 5, OURO, 28, { camada: 4, bisel: 2, contorno: 0.54, metal: 0.3, pincel: uso })
    if (gasto) { porRachadura(o, [[-12, 40], [-2, 48], [8, 44]], 25, 30, { camada: 4, r: 1.2 }); porMato(o, [[-40, -14], [38, -110], [30, -8]], 13, 3, 34, 2) }
  })
}
export const trampolim: VersoesDaMaquina = { baixo: trampolimDe('baixo'), torre: trampolimDe('torre'), gasto: trampolimDe('gasto') }

// ---------- a quadra de areia ----------

const QUADRA = naMedida(9, 5)
type JeitoDaQuadra = 'rede' | 'traves' | 'gasta'

/** A bola de gomos das cores da feira. */
export function porBola(o: Obra, x: number, y: number, r: number, z: number, n: number, camada: number, cores: readonly [Cor, Cor] = [daFeira(0), CREME]): void {
  porSombraEmCima(o.em(x + r * 0.5, y + r * 0.7), elipse(0, 0, r, r), z, n, camada, 0.3)
  o.bloco(elipse(x, y, r, r), z, z + r * 1.6, cores[0], n + 1, { camada, bisel: r * 0.5, contorno: 0.54, pincel: juntos(emGomosDeLona(x - r * 0.2, y - r * 0.2, 6, rgbDe(cores[1])), naCupula(x, y, r, r, undefined, 0.36, 40)) })
}

function quadra(jeito: JeitoDaQuadra): VersaoDaMaquina {
  const gasta = jeito === 'gasta'
  return QUADRA.versao((o, a, b, { m }) => {
    const campo: Forma = { b: [-a, -b, a, b], d: (x, y) => caixa(-a + 6, -b + 6, a - 6, b - 6, 26).d(x, y) + 3 * Math.sin(x * 0.05) * Math.sin(y * 0.07 + 1) }
    o.chapa(campo, 0.3, AREIA_CLARA, 2, {
      camada: 1, contorno: 0, bisel: 0, suave: 7,
      pincel: juntos(manchado(0.1, 90, 3), manchado(0.06, 16, 5), (x, y, s) => {
        // O remexido dos pés: covas pequenas, mais juntas perto da rede.
        const [i, j] = [Math.floor(x / 22), Math.floor(y / 22)]
        const k = sorte(i * 71 + j * 13 + 5)
        if (k < 0.45) s[3] -= 0.12 * dentro(Math.hypot(naRepeticao(x, 22) - 6 - k * 20, naRepeticao(y, 22) - 11) - 4, 3)
      }),
    })
    const [cx, cy] = [a - 34, b - 32]
    const fita: Cor = gasta ? desbotada(m.pano, 0.5) : m.pano
    const linhas = [[[-cx, -cy], [cx, -cy]], [[cx, -cy], [cx, cy]], [[cx, cy], [-cx, cy]], [[-cx, cy], [-cx, -cy]]] as const
    for (const [i, [de, ate]] of linhas.entries()) {
      if (gasta && i === 2) { o.bloco(cadeia([[cx, cy], [cx - 120, cy + 4], [cx - 170, cy - 12]], 2.6), 0.6, 2, fita, 10 + i, { camada: 2, bisel: 1.2, contorno: 0.44 }); continue }
      o.bloco(barra(de[0], de[1], ate[0], ate[1], 5.4), 0.6, 2.2, fita, 10 + i, { camada: 2, bisel: 1.4, contorno: 0.46 })
    }
    if (jeito === 'traves') {
      o.bloco(barra(0, -cy, 0, cy, 4), 0.6, 1.8, fita, 16, { camada: 2, bisel: 1.2, contorno: 0.4 })
      o.bloco(anel(0, 0, 34, 34, 30, 30), 0.6, 1.8, fita, 17, { camada: 2, bisel: 1.2, contorno: 0.4 })
      for (const l of [-1, 1]) {
        const q = o.em(l * (cx + 2), 0, l < 0 ? Math.PI : 0)
        q.sombra(caixa(-4, -38, 24, 38, 3), 26, 0.2)
        q.chapa(caixa(0, -36, 24, 36, 3), 8, BRANCO, 20 + l, { camada: 3, alfa: 0.5, contorno: 0.3, pincel: (x, y, s) => { s[4] = Math.max(dentro(2.8 - Math.abs(naRepeticao(x, 7) - 3.5), 0.8), dentro(2.8 - Math.abs(naRepeticao(y, 7) - 3.5), 0.8)) > 0.4 ? 0.9 : 0.34 } })
        q.bloco(cadeia([[24, -36], [0, -38], [0, 38], [24, 36]], 3.6), 24, 30, CREME, 24 + l, { camada: 3, bisel: 2, contorno: 0.54 })
      }
    } else {
      // A rede de través: os dois postes com o enchimento, a malha e a fita de cima.
      const barriga = gasta ? 22 : 0
      const meio: Ponto = [barriga, 0]
      const linha: readonly Ponto[] = [[0, -b + 12], [meio[0] * 0.8, -40], meio, [meio[0] * 0.6, 46], [0, b - 12]]
      o.sombra(cadeia(linha, 5), 34, 0.24, true)
      o.chapa(cadeia(linha.map(([x, y]): Ponto => [x + 4, y]), 9), 20, CREME, 30, { camada: 3, alfa: 0.6, contorno: 0.24, pincel: (x, y, s) => { s[3] -= 0.3 * dentro(Math.min(naRepeticao(x + y, 6), naRepeticao(x - y, 6)) - 0.6, 0.8) } })
      o.bloco(cadeia(linha, 3), 30, 34, fita, 32, { camada: 3, bisel: 1.8, contorno: 0.54 })
      for (const l of [-1, 1]) {
        o.bloco(elipse(0, l * (b - 14), 11, 11), 0, 30, gasta ? desbotada(CREME) : mais(m.pano, CREME, 0.2), 34 + l, { camada: 3, bisel: 4, contorno: 0.56 })
        o.bloco(elipse(0, l * (b - 14), 6, 6), 30, 42, m.estrutura, 38 + l, { camada: 3, bisel: 2.6, contorno: 0.54 })
      }
    }
    porBola(o, gasta ? -168 : 96, gasta ? 74 : -46, 12, 2, 50, 4, [m.pano, CREME])
    if (gasta) porMato(o, [[-226, -96], [206, 104], [-60, 116]], 15, 2, 56, 3)
  })
}
export const quadraDeAreia: VersoesDaMaquina = { rede: quadra('rede'), traves: quadra('traves'), gasta: quadra('gasta') }

// ---------- o quiosque ----------

const QUIOSQUE = naMedida(3, 3)
type JeitoDoQuiosque = 'palha' | 'listrado' | 'fechado'
const COCO: Rgb = [0x7c, 0xa0, 0x54]
const SUCO: readonly Rgb[] = [[0xe8, 0x9c, 0x48], [0xd8, 0x5c, 0x5c], [0xf0, 0xd0, 0x5c]]

/** O coco verde aberto com o canudo, ou o copo de suco com a rodela. */
function porCopo(o: Obra, x: number, y: number, z: number, n: number): void {
  if (n % 2 === 0) {
    o.bloco(elipse(x, y, 7, 6.6), z, z + 8, COCO, n * 5, { camada: 3, bisel: 3, contorno: 0.52 })
    o.chapa(elipse(x, y, 3.8, 3.6), z + 8.4, CREME, n * 5 + 1, { camada: 3, contorno: 0.4 })
    o.chapa(barra(x, y, x + 6, y - 7, 1.8), z + 9, daFeira(0), n * 5 + 2, { camada: 3, contorno: 0.3 })
    return
  }
  o.bloco(elipse(x, y, 5.6, 5.6), z, z + 10, SUCO[n % 3], n * 5, { camada: 3, bisel: 1.8, contorno: 0.5, pincel: naCupula(x, y, 7, 7, undefined, 0.24, 50) })
  o.bloco(elipse(x + 4, y - 3, 3.4, 3.4), z + 10, z + 11.4, [0xf4, 0xe0, 0x80], n * 5 + 1, { camada: 3, bisel: 0.8, contorno: 0.44 })
}

function quiosque(jeito: JeitoDoQuiosque): VersaoDaMaquina {
  const fechado = jeito === 'fechado'
  return QUIOSQUE.versao((o, _a, _b, { m }) => {
    const uso = usoDe(fechado ? 'gasta' : 'nova', 19)
    o.sombra(elipse(0, 4, 62, 62), 20)
    o.sombra(elipse(0, -8, 66, 66), 60, 0.26, true)
    // O balcão redondo aparece por baixo do telhado, com os copos; em volta, os bancos.
    o.bloco(elipse(0, 6, 64, 64), 0, 22, m.estrutura, 2, { camada: 2, bisel: 3, contorno: 0.56, pincel: juntos((x, y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(4.8 - Math.abs(naRepeticao((Math.atan2(y - 6, x) / VOLTA) * 34, 1) - 0.5) * 11, 1) }, uso) })
    o.bloco(anel(0, 6, 66, 66, 47, 47), 22, 25, mais(m.estrutura, CREME, 0.32), 3, { camada: 2, bisel: 2.2, contorno: 0.52, pincel: uso })
    if (!fechado) {
      for (const [i, a] of [0.5, 0.95, 1.5, 2.05, 2.55].entries()) porCopo(o, Math.cos(a) * 57, 6 + Math.sin(a) * 57, 25, 10 + i)
      for (const [i, a] of [0.24, 1.22, 1.92, 2.94].entries()) {
        const [x, y] = [Math.cos(a) * 76, 4 + Math.sin(a) * 74]
        o.sombra(elipse(x, y, 8, 8), 12, 0.24)
        o.bloco(elipse(x, y, 9, 9), 0, 14, i % 2 === 0 ? m.pano : CREME, 80 + i, { camada: 2, bisel: 3.4, contorno: 0.56 })
      }
    } else for (const [i, a] of [0.7, 1.5, 2.3].entries()) o.em(Math.cos(a) * 58, 6 + Math.sin(a) * 58, a + Math.PI / 2).bloco(caixa(-20, -8, 20, 8, 2), 22, 30, desbotada(m.estrutura, 0.3), 80 + i, { camada: 3, bisel: 2, contorno: 0.54, pincel: juntos(emTabuas(6, i), uso) })
    // O telhado em três saias, cada uma fazendo sombra na de baixo.
    const palha = fechado ? PALHA_VELHA : PALHA
    porSombraEmCima(o.em(6, 9), elipse(0, -8, 64, 64), 26, 90, 3, 0.36)
    if (jeito === 'listrado') {
      o.bloco(sanefa(0, -8, 62, 18, 6), 44, 50, m.pano, 92, { camada: 5, bisel: 2.6, contorno: 0.56, pincel: juntos(emGomosDeLona(0, -8, 18, CREME), naCupula(0, -8, 78, 78, undefined, 0.4, 22)) })
      porSombraEmCima(o.em(3, 5), elipse(0, -8, 24, 24), 50, 94, 5, 0.26)
      o.bloco(sanefa(0, -8, 20, 9, 4), 52, 58, m.pano, 95, { camada: 5, bisel: 2.4, contorno: 0.54, pincel: juntos(emGomosDeLona(0, -8, 9, CREME), naCupula(0, -8, 26, 26, undefined, 0.3, 26)) })
    } else {
      for (const [i, r] of [64, 45, 26].entries()) {
        if (i > 0) porSombraEmCima(o.em(4, 6), esfiapada(0, -8, r, i), 44 + i * 7, 91 + i * 4, 5, 0.34)
        o.bloco(esfiapada(0, -8, r, i * 3 + 1, 3.4), 40 + i * 8, 48 + i * 8, mais(palha, CREME, i * 0.1), 92 + i * 4, { camada: 5, bisel: 3, contorno: 0.5, pincel: juntos(emPalha(0, -8, 40 + i), uso) })
      }
      o.bloco(elipse(0, -8, 8, 8), 64, 70, mais(palha, MADEIRA_ESCURA, 0.4), 106, { camada: 5, bisel: 3, contorno: 0.52 })
      if (!fechado) o.bloco(anel(0, -8, 10, 10, 6.4, 6.4), 68, 72, m.pano, 107, { camada: 5, bisel: 1.6, contorno: 0.5 })
    }
    if (jeito === 'listrado') o.bloco(estrela(0, -8, 9, 4.4, 5), 58, 63, OURO, 108, { camada: 5, bisel: 2, contorno: 0.5, metal: 0.36 })
    if (fechado) porMato(o, [[-66, 46], [60, 58]], 14, 3, 110, 3)
  })
}
export const quiosqueDePalha: VersoesDaMaquina = { palha: quiosque('palha'), listrado: quiosque('listrado'), fechado: quiosque('fechado') }
