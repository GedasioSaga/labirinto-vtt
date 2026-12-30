/**
 * OS DE CARGA E DE GUERRA (30/12/2026), os dois de 14 x 7 casas, com a frente à direita.
 *
 * CARGA: dois balões lado a lado e, no vão entre eles, o convés à mostra com a boca do porão, os caixotes e o guindaste da popa.
 * GUERRA: um balão só, encouraçado de chapas rebitadas entre os gomos, o esporão na proa, os canhões nos dois bordos e a torre em cima.
 * Cada canhão desenhado atira na mesa: o lugar deles no casco é o mesmo da regra (`canhoesDoCasco`, `regras/veiculo/canhoesDeBordo.ts`).
 */
import { canhoesDoCasco, LADO_DOS_CANHOES_PX, type FormaDoDirigivel } from '../../../../lib/mobilia/dirigivel'
import { discosDaImagem } from '../../../../lib/mobilia/pintura'
import type { Obra } from '../apoioDaLoja'
import { naRepeticao, sorteado } from '../apoioDaLoja'
import { dentro } from '../apoioDaTransmissao'
import { barra, cadeia, caixa, elipse, poligono, uniao, type Ponto } from '../formas'
import { juntos, naCupula, naMedida, porRebites, porSombraEmCima, porVigia, rebitesNaReta, type Estado, type PecaDaVersao, type VersaoDaMaquina } from '../vapor/apoio'
import {
  beira, comCava, doLombo, entreAros, ESCURO, flamula, lombo, mais, panoUsado, pintura, porAro, porBraco, porCabo, porChamuscado, porCorpo, porEscadaEnrolada, porFundoDaBandeira, porHelice, porMedalhao, porMotor, porRemendos, porRombo, tabuado,
  tintaUsada, type Cor,
} from './apoio'

const GRANDE = naMedida(14, 7)

interface Rotor { readonly x: number; readonly y: number; readonly r: number }

const dasHelices = (rotores: readonly Rotor[], estado: Estado, segundos: number, pas: number, cor: (casco: Cor) => Cor): PecaDaVersao[] => (estado === 'quebrada' ? rotores.slice(1) : rotores).map(({ x, y, r }, i) => ({
  desenhar: (o, _a, _b, { m }) => porHelice(o, x, y, r, 74, cor(m.casco), 300 + i * 20, { pas, cubo: m.detalhes }),
  animacao: GRANDE.gira(x, y, segundos),
  sentido: y < 0 ? 1 : -1,
}))

/** Onde o avariado queimou: em cima do balão, do lado da 1ª hélice, que é a que quebrou. */
const queimado = (rotores: readonly Rotor[], x: number, y: number): Ponto => [Math.sign(rotores[0].x) * x, y]

// ---------- o de carga ----------

const DECK = lombo([[-372, 60], [-352, 84], [-200, 96], [160, 96], [280, 78], [350, 36], [380, 6]])
const DOBRADO = lombo([[-318, 16], [-292, 40], [-210, 60], [-60, 66], [120, 64], [240, 48], [306, 22], [320, 8]])
const NO_LADO = 104

const DA_CARGA: Readonly<Record<number, readonly Rotor[]>> = {
  2: [{ x: -346, y: -146, r: 44 }, { x: -346, y: 146, r: 44 }],
  4: [{ x: 344, y: -146, r: 42 }, { x: 344, y: 146, r: 42 }, { x: -346, y: -146, r: 42 }, { x: -346, y: 146, r: 42 }],
  6: [{ x: 344, y: -146, r: 42 }, { x: 344, y: 146, r: 42 }, { x: -346, y: -146, r: 42 }, { x: -346, y: 146, r: 42 }, { x: 0, y: -158, r: 34 }, { x: 0, y: 158, r: 34 }],
}

function porCaixote(o: Obra, x: number, y: number, meio: number, ang: number, n: number, z = 14): void {
  const cor: readonly [number, number, number] = sorteado(n) > 0.5 ? [0xa2, 0x7e, 0x54] : [0x8c, 0x6c, 0x4a]
  o.em(x, y, ang).bloco(caixa(-meio, -meio, meio, meio, 1.4), z, z + meio * 1.4, cor, n, {
    camada: 2, bisel: 1.6, contorno: 0.5,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      const beirada = meio - Math.max(Math.abs(px), Math.abs(py))
      s[3] += beirada < 3.4 ? 0.09 : -0.08 - 0.14 * dentro(Math.abs(naRepeticao(py, 6) - 3) - 0.4, 0.8)
      if (beirada > 3.4) s[3] += 0.2 * dentro(Math.abs(px - py) - 1.8, 1)
    },
  })
}

export function dirigivelDeCarga(estado: Estado, forma: FormaDoDirigivel): VersaoDaMaquina {
  const rotores = DA_CARGA[forma.helices] ?? DA_CARGA[4]
  return GRANDE.versao((o, _a, _b, { m }) => {
    const casco = pintura(m.casco)
    o.sombra(doLombo(DECK), 14, 0.26)
    for (const b of [1, -1]) o.sombra(caixa(-290, b * NO_LADO - 52, 280, b * NO_LADO + 52, 50), 44, 0.14, true)
    o.bloco(doLombo(DECK), 3, 13, m.gondola, 10, { camada: 1, bisel: 1.4, contorno: 0.5, pincel: tabuado(9, 4) })
    o.bloco(beira(doLombo(DECK), 1.6, 2), 13, 16, m.detalhes, 12, { camada: 2, bisel: 0.9, contorno: 0.46, metal: 0.3 })
    // A boca do porão, com a grade levantada de um lado, e a carga amarrada no vão.
    o.chapa(caixa(-66, -26, 34, 26, 3), 13.4, [0x34, 0x2c, 0x28], 16, { camada: 2, contorno: 0.6, pincel: (_x, y, s) => { s[3] += 0.16 * dentro(-y - 8, 14) } })
    o.bloco(beira(caixa(-66, -26, 34, 26, 3), 3), 13, 18, m.gondola, 17, { camada: 2, bisel: 1.4, contorno: 0.5 })
    porCaixote(o, -44, -8, 11, 0.1, 21, 6)
    porCaixote(o, 6, 8, 12, -0.12, 23, 6)
    for (const [i, [x, y, r, g]] of ([[78, -16, 13, 0.06], [80, 14, 11, -0.1], [110, -4, 14, 0.02], [142, 12, 10, 0.3], [-110, -14, 12, -0.08], [-112, 14, 13, 0.05], [176, -8, 11, -0.2]] as const).entries()) porCaixote(o, x, y, r, g, 30 + i)
    for (const [i, x] of [214, 236].entries()) o.bloco(elipse(x, i === 0 ? -8 : 9, 10, 10), 13, 27, [0x7e, 0x5e, 0x42], 44 + i, { camada: 2, bisel: 1.8, contorno: 0.5, pincel: (px, py, s, _z, topo) => { if (topo) s[3] -= 0.24 * dentro(Math.abs(Math.hypot(px - x, py - (i === 0 ? -8 : 9)) - 7.6) - 0.6, 0.9) } })
    // A casa do leme na proa.
    o.bloco(caixa(268, -24, 316, 24, 10), 13, 30, casco, 48, { camada: 2, bisel: 1.6, contorno: 0.5, pincel: tintaUsada(estado, 49) })
    o.chapa(caixa(296, -19, 312, 19, 6), 30.4, [0x9c, 0xb8, 0xc0], 50, { camada: 2, contorno: 0.5, pincel: (x, y, s) => { s[3] += 0.18 * dentro(Math.abs(x * 0.6 + y - 180) - 4, 2) } })
    if (forma.escada) porEscadaEnrolada(o, 344, 0, Math.PI / 2, 16, 54, 2)
    // As vigas de través, por cima do vão: é nelas que os dois balões se prendem.
    for (const [i, x] of [-236, -30, 196].entries()) o.bloco(caixa(x - 4, -NO_LADO, x + 4, NO_LADO, 2), 40, 44, m.detalhes, 58 + i, { camada: 3, bisel: 1.2, contorno: 0.48, metal: 0.28 })
    for (const [i, { x, y, r }] of rotores.entries()) porBraco(o, [x + (x > 0 ? -60 : x < 0 ? 60 : 0), y * 0.62], [x, y], 60, m.detalhes, 64 + i + r, 4, 4)
    for (const b of [1, -1] as const) {
      const q = o.em(0, b * NO_LADO)
      const passo = 610 / forma.gomos
      porCorpo(q, DOBRADO, [26, 62], m.balao, 80 + b * 10, { camada: 5, forca: 0.56, reflexo: 22, pincel: juntos(entreAros(-306, passo), (x, _y, s, _z, topo) => { if (topo && (x < -250 || x > 262)) { s[0] = casco[0]; s[1] = casco[1]; s[2] = casco[2] } }, panoUsado(estado, 81 + b)) })
      for (let i = 1; i < forma.gomos; i += 1) porAro(q, DOBRADO, -306 + passo * i, 5, 62.4, m.detalhes, 100 + b * 20 + i, 5)
      for (const x of [-250, 262]) porAro(q, DOBRADO, x, 8, 62.6, m.detalhes, 140 + b + x, 5)
      porMedalhao(q, forma.emblema, 92, 0, 28, 64, casco, m.detalhes, 150 + b * 4)
    }
    porFundoDaBandeira(o, forma.emblema, discosDaImagem('dirigivelDeCarga')[2], 49, m.casco)
    // O guindaste da popa: o pé no convés, a lança de treliça para fora e o gancho.
    o.bloco(elipse(-300, 0, 17, 17), 13, 40, m.detalhes, 170, { camada: 5, bisel: 1.8, contorno: 0.5, metal: 0.3, pincel: naCupula(-300, 0, 17, 17) })
    const lanca: Ponto = [-384, 74]
    porSombraEmCima(o.em(8, 9), barra(-300, 0, lanca[0], lanca[1], 10), 20, 172, 5)
    for (const d of [-5, 5]) o.bloco(cadeia([[-300, d], [lanca[0], lanca[1] + d * 0.3]], 1.8), 44, 47, m.detalhes, 174 + d, { camada: 5, bisel: 0.9, contorno: 0.48, metal: 0.3 })
    for (let i = 0; i < 7; i += 1) { const t = (i + 0.5) / 7; const [x, y] = [-300 + (lanca[0] + 300) * t, lanca[1] * t]; o.chapa(cadeia([[x - 3, y - 4 * (1 - t)], [x + 3, y + 5 * (1 - t)]], 0.9), 47.4, m.detalhes, 182 + i, { camada: 5, contorno: 0.4 }) }
    porCabo(o, lanca, [lanca[0] + 3, lanca[1] + 22], 46, 190, 5, 1)
    o.bloco(cadeia([[lanca[0] + 3, lanca[1] + 22], [lanca[0] + 7, lanca[1] + 28], [lanca[0] + 1, lanca[1] + 31]], 1.8), 40, 43, [0x50, 0x52, 0x56], 191, { camada: 5, contorno: 0.5 })
    if (estado === 'gasta') porRemendos(o, [[-140, -NO_LADO - 12, 23, 16, 0.14], [34, NO_LADO + 14, 21, 15, -0.2], [168, -NO_LADO + 16, 17, 13, 0.22], [-216, NO_LADO - 6, 15, 17, -0.1]], 63, 200)
    if (estado !== 'quebrada') return
    porRombo(o, [[-150, 84], [-128, 76], [-112, 90], [-122, 112], [-138, 104], [-154, 108]], 64, 200, m.detalhes)
    porChamuscado(o, ...queimado(rotores, 236, -NO_LADO), 44, 28, 64, 204)
    porHelice(o, rotores[0].x, rotores[0].y, rotores[0].r, 66, mais(m.casco, ESCURO, 0.5), 206, { pas: 4, cubo: m.detalhes, faltam: [1], parada: true })
  }, {
    pecas: [flamula(GRANDE, 258, 0, 52, 50, forma.emblema), ...dasHelices(rotores, estado, 1.5, 4, (casco) => mais(casco, ESCURO, 0.42))],
    vapor: estado === 'quebrada' ? { x: queimado(rotores, 236, 0)[0], y: -NO_LADO, fumaca: true } : { x: -262, y: 0 },
  })
}

// ---------- o de guerra ----------

const COURACA = lombo([[-330, 26], [-300, 58], [-210, 86], [-40, 98], [120, 94], [230, 70], [296, 40], [322, 22]])
const BARCO = lombo([[-384, 26], [-366, 54], [-240, 74], [160, 78], [290, 56], [350, 24], [366, 10]])
const DA_GUERRA: Readonly<Record<number, readonly Rotor[]>> = {
  2: [{ x: -276, y: -142, r: 50 }, { x: -276, y: 142, r: 50 }],
  4: [{ x: 232, y: -138, r: 48 }, { x: 232, y: 138, r: 48 }, { x: -276, y: -142, r: 50 }, { x: -276, y: 142, r: 50 }],
  6: [{ x: 252, y: -136, r: 44 }, { x: 252, y: 136, r: 44 }, { x: -302, y: -144, r: 44 }, { x: -302, y: 144, r: 44 }, { x: -212, y: -148, r: 40 }, { x: -212, y: 148, r: 40 }],
}
const FERRO_DO_CANO: readonly [number, number, number] = [0x54, 0x56, 0x5c]

/** O canhão de bordo: a casamata encostada no casco e o cano para fora. */
function porCanhao(o: Obra, x: number, lado: 1 | -1, n: number, chapa: Cor, latao: Cor): void {
  const q = o.em(x, lado * LADO_DOS_CANHOES_PX, (lado * Math.PI) / 2)
  q.sombra(caixa(0, -5, 58, 5, 3), 26, 0.16, true)
  q.bloco(barra(4, 0, 54, 0, 10), 30, 38, FERRO_DO_CANO, n, { camada: 3, bisel: 3, contorno: 0.52, metal: 0.34 })
  q.bloco(barra(44, 0, 55, 0, 14), 29, 39, FERRO_DO_CANO, n + 1, { camada: 3, bisel: 2.4, contorno: 0.52, metal: 0.34 })
  q.bloco(barra(26, 0, 30, 0, 13), 29, 39, latao, n + 2, { camada: 3, bisel: 1, contorno: 0.46, metal: 0.4 })
  q.bloco(caixa(-10, -15, 16, 15, 6), 28, 42, chapa, n + 3, { camada: 3, bisel: 1.8, contorno: 0.5, metal: 0.16 })
  porRebites(q, rebitesNaReta([11, -10], [11, 10], 4, 1.1), 42, latao, n + 4, 3)
}

export function dirigivelDeGuerra(estado: Estado, forma: FormaDoDirigivel): VersaoDaMaquina {
  const rotores = DA_GUERRA[forma.helices] ?? DA_GUERRA[4]
  return GRANDE.versao((o, _a, _b, { m }) => {
    const casco = pintura(m.casco, 0.05)
    const chapa = mais(m.casco, [0x5c, 0x5e, 0x64], 0.42)
    const uso = tintaUsada(estado, 11)
    o.sombra(doLombo(BARCO), 16, 0.28)
    o.sombra(doLombo(COURACA), 44, 0.16, true)
    // O barco de baixo, que passa na popa e na proa, com o esporão.
    o.bloco(poligono([[330, -20], [391, 0], [330, 20]]), 8, 20, FERRO_DO_CANO, 6, { camada: 1, bisel: 4, contorno: 0.54, metal: 0.36 })
    o.bloco(doLombo(BARCO), 4, 18, m.gondola, 10, { camada: 1, bisel: 1.6, contorno: 0.5, pincel: tabuado(9, 6) })
    o.bloco(beira(doLombo(BARCO), 2.4, 2), 18, 21, chapa, 12, { camada: 2, bisel: 1, contorno: 0.5, metal: 0.24 })
    for (const b of [1, -1]) porVigia(o, -354, b * 26, 7, 18, 14 + b * 3, { camada: 2 })
    if (forma.escada) porEscadaEnrolada(o, 338, 0, Math.PI / 2, 18, 18, 2)
    for (const [i, { x, y, r }] of rotores.entries()) {
      porBraco(o, [x + (x > 0 ? -8 : 22), Math.sign(y) * 60], [x - 10, y], 34, chapa, 20 + i, 6, 2)
      if (!(i === 0 && estado === 'quebrada')) porMotor(o, x, y, r * 1.5, r * 0.36, [36, 52], { casco: chapa, nariz: m.detalhes, latao: m.detalhes }, 24 + i * 12, estado, 4)
    }
    for (const [i, x] of canhoesDoCasco('dirigivelDeGuerra', forma.helices).entries()) for (const lado of [1, -1] as const) porCanhao(o, x, lado, 100 + i * 12 + lado * 6, chapa, m.detalhes)
    // O balão encouraçado: gomo de pano e chapa rebitada, um sim e um não.
    const passo = 616 / forma.gomos
    porCorpo(o, COURACA, [30, 66], m.balao, 180, { camada: 5, forca: 0.56, reflexo: 20, pincel: juntos(entreAros(-312, passo), panoUsado(estado, 181)) })
    for (let i = 0; i < forma.gomos; i += 2) {
      const [de, ate] = [Math.max(COURACA.de, -312 + passo * i), Math.min(COURACA.ate, -312 + passo * (i + 1))]
      const parte = lombo([[de, COURACA.raio(de)], [(de + ate) / 2, COURACA.raio((de + ate) / 2)], [ate, COURACA.raio(ate)]])
      porCorpo(o, { ...parte, de, ate }, [66, 69], casco, 190 + i, { camada: 5, forca: 0.56, reflexo: 30, metal: 0.2, bisel: 1.6, pincel: juntos((x, y, s) => { s[3] -= 0.2 * dentro(Math.abs(naRepeticao(y + 24, 48) - 24) - 0.6, 0.9) * (x > de + 5 && x < ate - 5 ? 1 : 0) }, uso) })
      for (const x of [de + 6, ate - 6]) { const alto = COURACA.raio(x) * 0.86; porRebites(o, rebitesNaReta([x, -alto], [x, alto], Math.max(3, Math.round(alto / 7)), 1.3), 69, chapa, 220 + i + (x > (de + ate) / 2 ? 1 : 0), 5) }
    }
    for (let i = 1; i < forma.gomos; i += 1) porAro(o, COURACA, -312 + passo * i, 5, 69, m.detalhes, 240 + i, 5)
    // As aletas da popa, a torre de dois canos na frente e o ninho do vigia.
    for (const b of [1, -1]) o.bloco(poligono(comCava([[-250, b * 70, 0], [-300, b * 104, b * -4], [-366, b * 96, 0], [-316, b * 34, 0]])), 60, 64, casco, 256 + b, { camada: 5, bisel: 1.6, contorno: 0.5, pincel: uso })
    o.bloco(elipse(-10, 0, 30, 30), 70, 76, chapa, 260, { camada: 6, bisel: 2, contorno: 0.5, metal: 0.24 })
    porSombraEmCima(o.em(8, 8), uniao(barra(0, -8, 62, -8, 9), barra(0, 8, 62, 8, 9)), 71, 262, 6)
    for (const y of [-8, 8]) o.bloco(barra(0, y, 62, y, 7), 80, 86, FERRO_DO_CANO, 264 + y, { camada: 6, bisel: 2.4, contorno: 0.52, metal: 0.34 })
    o.bloco(caixa(-28, -19, 18, 19, 11), 76, 90, casco, 270, { camada: 6, bisel: 2.4, contorno: 0.52, metal: 0.2, pincel: uso })
    porRebites(o, rebitesNaReta([-20, -13], [-20, 13], 5, 1.3), 90, m.detalhes, 272, 6)
    porMedalhao(o, forma.emblema, MEDALHAO_DA_GUERRA, 0, 29, 70, m.balao, m.detalhes, 274)
    porFundoDaBandeira(o, forma.emblema, discosDaImagem('dirigivelDeGuerra')[1], 77, m.casco)
    if (estado === 'gasta') porRemendos(o, [[-150, 42, 23, 17, -0.16], [-86, -50, 20, 15, 0.2], [60, 56, 18, 13, 0.14], [196, -30, 15, 13, -0.2]], 71, 280)
    if (estado !== 'quebrada') return
    porRombo(o, [[-120, 26], [-98, 18], [-78, 30], [-84, 54], [-102, 48], [-124, 56]], 72, 280, m.detalhes)
    porChamuscado(o, ...queimado(rotores, 196, -46), 46, 28, 72, 284)
    porHelice(o, rotores[0].x, rotores[0].y, rotores[0].r, 60, FERRO_DO_CANO, 288, { pas: 4, cubo: m.detalhes, faltam: [0, 1], parada: true })
  }, {
    pecas: [flamula(GRANDE, 300, 0, 56, 78, forma.emblema), ...dasHelices(rotores, estado, 1.1, 4, () => FERRO_DO_CANO)],
    vapor: estado === 'quebrada' ? { x: queimado(rotores, 196, 0)[0], y: -46, fumaca: true } : { x: -334, y: 0 },
  })
}
const MEDALHAO_DA_GUERRA = 122
