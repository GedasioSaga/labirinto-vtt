/**
 * O PORTO DO CÉU E AS PEÇAS SOLTAS (30/12/2026): a torre de atracar (3 x 3 casas, com a prancha virada para a direita), a hélice e o motor
 * fora do dirigível, a âncora de céu, a escada de corda e os sacos de lastro.
 */
import { naRepeticao, type Obra } from '../apoioDaLoja'
import { dentro, FERRUGEM } from '../apoioDaTransmissao'
import { anel, cadeia, caixa, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import type { MateriaisDoMovel } from '../contexto'
import { FULIGEM, juntos, naCupula, naMedida, porRebites, porSombraEmCima, rebitesEmRoda, usoDe, VIDRO_AMBAR, type Estado, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { beira, CLARO, ESCURO, mais, panoUsado, pintura, porCabo, porHelice, porMotor, porRombo, tabuado, type Cor } from './apoio'

const TORRE = naMedida(3, 3)
const oitavado = (r: number): Ponto[] => Array.from({ length: 8 }, (_, i): Ponto => { const a = ((i + 0.5) * Math.PI) / 4; return [Math.cos(a) * r, Math.sin(a) * r] })

type FeitaDe = 'ferro' | 'madeira' | 'pedra'

/** A torre: as quatro pernas abertas, o tablado oitavado com o corrimão, a prancha, o mastro do cone de atracar e o guincho. */
function torre(feitaDe: FeitaDe, estado: Estado): VersaoDaMaquina {
  return TORRE.versao((o, _a, _b, { m }) => {
    const pernas: Cor = feitaDe === 'pedra' ? [0x8e, 0x88, 0x80] : feitaDe === 'madeira' ? m.madeira : m.ferro
    if (feitaDe === 'pedra') {
      o.sombra(elipse(0, 0, 70, 70), 60, 0.3)
      o.bloco(elipse(0, 0, 70, 70), 0, 44, pernas, 2, { camada: 1, bisel: 2, contorno: 0.5, frente: 0.82, pincel: (x, y, s, z) => {
        const [a, d] = [Math.atan2(y, x), Math.hypot(x, y)]
        const fiada = Math.floor(z / 9)
        s[3] -= 0.18 * dentro(Math.abs(naRepeticao(a * 70 + fiada * 11, 22) - 11) - 0.7, 1) + (d > 58 ? 0 : 0.1) + 0.12 * dentro(Math.abs(naRepeticao(z, 9)) - 0.8, 1)
      } })
    } else {
      for (const [i, [x, y]] of ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).entries()) {
        o.sombra(caixa(x * 70 - 6, y * 70 - 6, x * 70 + 6, y * 70 + 6, 2), 56, 0.26)
        o.bloco(cadeia([[x * 72, y * 72], [x * 44, y * 44]], 5), 0, 40, pernas, 4 + i, { camada: 1, bisel: 1.6, contorno: 0.5, metal: 0.16 })
        o.bloco(caixa(x * 72 - 8, y * 72 - 8, x * 72 + 8, y * 72 + 8, 2), 0, 5, [0x8a, 0x84, 0x7c], 10 + i, { camada: 1, bisel: 1.6, contorno: 0.48 })
      }
      for (const [i, [a, b]] of ([[[-70, -70], [70, 70]], [[70, -70], [-70, 70]]] as const).entries()) o.bloco(cadeia([a, b], 2.4), 14, 18, pernas, 16 + i, { camada: 1, bisel: 0.9, contorno: 0.46, metal: 0.16 })
      o.bloco(beira(caixa(-66, -66, 66, 66, 2), 2.4), 20, 24, pernas, 18, { camada: 1, bisel: 0.9, contorno: 0.46, metal: 0.16 })
    }
    // A prancha por onde se passa para o dirigível.
    o.sombra(caixa(40, -13, 84, 13), 50, 0.18, true)
    o.bloco(caixa(36, -13, 83, 13, 2), 46, 49, m.madeira, 22, { camada: 2, bisel: 1, contorno: 0.48, pincel: (x, y, s) => { s[3] -= 0.18 * dentro(Math.abs(naRepeticao(x, 8) - 4) - 0.5, 0.8) + 0.1 * dentro(Math.abs(Math.abs(y) - 10) - 0.6, 0.8) } })
    for (const y of [-12, 12]) o.bloco(cadeia([[40, y], [82, y]], 1.3), 56, 58, m.ferro, 24 + y, { camada: 3, contorno: 0.46, metal: 0.24 })
    const tablado = poligono(oitavado(57))
    o.bloco(tablado, 44, 50, m.madeira, 30, { camada: 2, bisel: 1.4, contorno: 0.5, pincel: juntos(tabuado(8, 5), estado === 'nova' ? undefined : panoUsado(estado, 31)) })
    o.bloco(menos(beira(tablado, 1.6, 2), caixa(44, -12, 70, 12)), 58, 61, m.ferro, 32, { camada: 3, bisel: 0.9, contorno: 0.48, metal: 0.26 })
    for (const [i, [x, y]] of oitavado(55).entries()) o.bloco(elipse(x, y, 2.6, 2.6), 50, 62, m.ferro, 34 + i, { camada: 3, bisel: 1, contorno: 0.48, metal: 0.3 })
    // O alçapão da escada, com a sombra dela.
    o.chapa(caixa(-46, -16, -22, 10, 2), 50.4, FULIGEM, 44, { camada: 3, contorno: 0.54 })
    for (let i = 0; i < 4; i += 1) o.bloco(caixa(-44, -12 + i * 6, -24, -9.6 + i * 6, 0.6), 44 + i, 47 + i, m.madeira, 46 + i, { camada: 3, contorno: 0.46 })
    // O guincho do cabo e o mastro, com o cone aberto em que o nariz encaixa.
    o.bloco(caixa(-22, 22, 8, 40, 3), 50, 56, m.ferro, 52, { camada: 3, bisel: 1.2, contorno: 0.48, metal: 0.2 })
    o.bloco(caixa(-17, 24, 3, 38, 6), 56, 64, [0xa8, 0x90, 0x64], 53, { camada: 3, bisel: 2.6, contorno: 0.48, pincel: (x, _y, s) => { s[3] -= 0.14 * dentro(Math.abs(naRepeticao(x, 3.4) - 1.7) - 0.4, 0.8) } })
    porSombraEmCima(o.em(9, 9), elipse(6, -4, 17, 17), 51, 55, 3)
    o.bloco(elipse(6, -4, 6, 6), 50, 78, m.ferro, 56, { camada: 4, bisel: 1.6, contorno: 0.48, metal: 0.3 })
    const q = o.em(6, -4)
    q.bloco(anel(0, 0, 18, 18, 12.4, 12.4), 78, 84, m.latao, 58, { camada: 5, bisel: 2, contorno: 0.5, metal: 0.36 })
    q.chapa(elipse(0, 0, 12.6, 12.6), 78, FULIGEM, 60, { camada: 5, contorno: 0.5, pincel: naCupula(0, 0, 12, 12, undefined, -0.4, 0) })
    for (let i = 0; i < 4; i += 1) q.bloco(cadeia([[Math.cos(i * 1.571 + 0.78) * 4, Math.sin(i * 1.571 + 0.78) * 4], [Math.cos(i * 1.571 + 0.78) * 14, Math.sin(i * 1.571 + 0.78) * 14]], 1.4), 80, 82, m.latao, 62 + i, { camada: 5, contorno: 0.44, metal: 0.3 })
    porRebites(q, rebitesEmRoda(0, 0, 15.4, 12, 0.9), 84, m.latao, 66, 5)
    porCabo(o, [-8, 31], [6, 8], 66, 68, 4, 0.9)
    for (const [i, [x, y]] of ([[30, -40], [30, 40]] as const).entries()) {
      o.bloco(elipse(x, y, 5.6, 5.6), 50, 66, m.latao, 70 + i * 3, { camada: 4, bisel: 1.2, contorno: 0.5, metal: 0.3 })
      o.chapa(elipse(x, y, 3.6, 3.6), 66.4, estado === 'nova' ? VIDRO_AMBAR : [0x7a, 0x74, 0x68], 71 + i * 3, { camada: 4, contorno: 0.42, pincel: naCupula(x, y, 3.6, 3.6, undefined, 0.3, 30) })
    }
    if (estado === 'nova') return
    o.chapa(poligono([[-20, -48], [-6, -50], [-2, -30], [-16, -28]]), 50.6, FULIGEM, 80, { camada: 3, contorno: 0.56 })
    o.em(-34, 30, 0.5).bloco(caixa(-15, -4, 15, 4, 1), 50, 52, mais(m.madeira, ESCURO, 0.2), 82, { camada: 3, contorno: 0.5 })
  })
}
export const torreDeAtracar: VersoesDaMaquina = { deFerro: torre('ferro', 'nova'), deMadeira: torre('madeira', 'nova'), dePedra: torre('pedra', 'nova'), gasta: torre('madeira', 'gasta') }

// ---------- a hélice e o motor soltos ----------

const HELICE = naMedida(2, 2)
const daHelice = (estado: Estado): VersaoDaMaquina => {
  const desenhar = (o: Obra, m: MateriaisDoMovel): void => porHelice(o, 0, 0, 53, 6, m.pas, 10, { cubo: m.cubo, parada: estado !== 'nova', ...(estado === 'quebrada' ? { faltam: [1, 3] } : {}) })
  return HELICE.versao((o, _a, _b, { m }) => {
    o.sombra(elipse(0, 0, 14, 14), 6, 0.3)
    o.sombra(elipse(0, 0, 40, 40), 8, 0.12, true)
    o.bloco(elipse(0, 0, 14, 14), 0, 6, m.cubo, 2, { camada: 1, bisel: 1.6, contorno: 0.5, metal: 0.26, pincel: usoDe(estado, 3) })
    if (estado === 'nova') return
    desenhar(o, m)
    if (estado === 'quebrada') porRombo(o, [[-3, -3], [3, -4], [4, 3], [-2, 4]], 14, 6, m.cubo, 8)
  }, { pecas: estado === 'nova' ? [{ desenhar: (o, _a, _b, { m }) => desenhar(o, m), animacao: HELICE.gira(0, 0, 1.4) }] : [] })
}
export const heliceDeAeronave: VersoesDaMaquina = { girando: daHelice('nova'), parada: daHelice('gasta'), quebrada: daHelice('quebrada') }

const MOTOR = naMedida(4, 2)
const doMotor = (estado: Estado): VersaoDaMaquina => MOTOR.versao((o, _a, _b, { m }) => {
  o.sombra(caixa(-106, -30, 52, 30, 20), 24, 0.28)
  // Os dois cavaletes em que o motor descansa fora do dirigível.
  for (const [i, x] of [-78, 4].entries()) o.bloco(caixa(x - 5, -40, x + 5, 40, 2), 0, 8, m.madeira, 2 + i, { camada: 1, bisel: 1.2, contorno: 0.48 })
  porMotor(o, 56, 0, 162, 34, [8, 26], { casco: pintura(m.casco), nariz: mais(m.casco, CLARO, 0.8), latao: m.latao }, 10, estado, 3)
  if (estado === 'quebrada') porRombo(o, [[-60, -10], [-40, -20], [-26, -6], [-34, 12], [-56, 10]], 28, 40, m.latao, 6)
}, {
  pecas: [{ desenhar: (o, _a, _b, { m }) => porHelice(o, 56, 0, 50, 28, mais(m.casco, ESCURO, 0.42), 50, { cubo: m.latao, parada: estado === 'quebrada', ...(estado === 'quebrada' ? { faltam: [2] } : {}) }), animacao: MOTOR.gira(56, 0, estado === 'gasta' ? 2.2 : 1.2) }].slice(0, estado === 'quebrada' ? 0 : 1),
  vapor: { x: -104, y: 0, ...(estado === 'quebrada' ? { fumaca: true as const } : {}) },
})
export const motorDeAeronave: VersoesDaMaquina = { ligado: doMotor('nova'), gasto: doMotor('gasta'), avariado: doMotor('quebrada') }

// ---------- a âncora, a escada e o lastro ----------

const ANCORA = naMedida(1.6, 1.2)
const daAncora = (cor: 'ferro' | 'latao', estado: Estado): VersaoDaMaquina => ANCORA.versao((o, _a, _b, { m }) => {
  const metal = cor === 'latao' ? m.argola : m.ferro
  const uso = usoDe(estado, 5)
  // O rolo do cabo, e a fateixa de quatro garras com a argola.
  o.sombra(elipse(-26, 6, 17, 17), 6, 0.28)
  for (const [i, r] of [16, 11, 6].entries()) o.bloco(menos(elipse(-26, 6, r, r), elipse(-26, 6, r - 4.4, r - 4.4)), i * 1.4, 4 + i * 1.4, [0xb4, 0x9e, 0x74], 2 + i, { camada: 1, bisel: 1.6, contorno: 0.46, pincel: (x, y, s) => { s[3] -= 0.13 * dentro(Math.abs(naRepeticao(Math.atan2(y - 6, x + 26) * r, 4) - 2) - 0.5, 0.8) } })
  o.bloco(cadeia([[-18, -8], [-10, -16], [0, -10], [4, -2]], 1.9), 2, 5, [0xb4, 0x9e, 0x74], 8, { camada: 1, bisel: 1, contorno: 0.46 })
  const q = o.em(16, 2, 0.16)
  q.sombra(elipse(6, 0, 20, 20), 8, 0.2, true)
  for (let i = 0; i < 4; i += 1) {
    const g = q.em(8, 0, i * 1.5708 + 0.785)
    g.bloco(cadeia([[0, 0], [13, 0], [18, -4], [19, -9]], 2.5), 3, 7, metal, 12 + i, { camada: 2, bisel: 1.4, contorno: 0.52, metal: 0.24, pincel: uso })
    g.bloco(poligono([[14.6, -8], [19.6, -17], [23, -8.4]]), 7, 9.4, metal, 18 + i, { camada: 2, bisel: 1.2, contorno: 0.5, metal: 0.24, pincel: uso })
  }
  q.bloco(cadeia([[8, 0], [-10, 0]], 2.8), 7, 11, metal, 24, { camada: 3, bisel: 1.4, contorno: 0.52, metal: 0.26, pincel: uso })
  q.bloco(anel(-13, 0, 5, 5, 2.8, 2.8), 8, 10.6, m.argola, 26, { camada: 3, bisel: 0.9, contorno: 0.48, metal: 0.34 })
  q.bloco(elipse(8, 0, 5, 5), 8, 13, m.argola, 28, { camada: 3, bisel: 1.6, contorno: 0.5, metal: 0.36, pincel: naCupula(8, 0, 5, 5) })
})
export const ancoraDeCeu: VersoesDaMaquina = { deFerro: daAncora('ferro', 'nova'), deLatao: daAncora('latao', 'nova'), enferrujada: daAncora('ferro', 'gasta') }

const ESCADA = naMedida(0.8, 3)
const daEscada = (estado: Estado): VersaoDaMaquina => ESCADA.versao((o, _a, b, { m }) => {
  const [fim, passo] = [b - 4, 14]
  const degraus = Math.floor((2 * fim) / passo)
  const onda = (y: number): number => 1.6 * Math.sin(y * 0.05)
  for (const lado of [-1, 1]) {
    const corda = Array.from({ length: 16 }, (_, i): Ponto => { const y = -fim + (2 * fim * i) / 15; return [lado * 14 + onda(y), y] })
    const inteira = estado === 'quebrada' && lado === 1 ? corda.slice(0, 11) : corda
    o.sombra(cadeia(inteira, 1.8), 3, 0.24)
    o.bloco(cadeia(inteira, 1.8), 1, 4, m.corda, 2 + lado, { camada: 1, bisel: 1, contorno: 0.46, pincel: (_x, y, s) => { s[3] -= 0.12 * dentro(Math.abs(naRepeticao(y, 4) - 2) - 0.5, 0.8) } })
  }
  for (let i = 0; i < degraus; i += 1) {
    if (estado === 'quebrada' && (i === 3 || i === 7)) continue
    const y = -fim + 9 + i * passo
    const torto = estado === 'nova' ? 0 : ((i * 37) % 5 - 2) * 0.05
    const q = o.em(onda(y), y, torto + (estado === 'quebrada' && y > 34 ? 0.34 : 0))
    q.sombra(caixa(-18, -2.8, 18, 2.8, 1.4), 5, 0.22)
    q.bloco(caixa(-18, -2.8, 18, 2.8, 1.4), 3, 6, m.madeira, 10 + i, { camada: 2, bisel: 1.1, contorno: 0.48 })
    for (const x of [-14, 14]) q.chapa(uniao(cadeia([[x - 2.4, -3], [x + 2.4, 3]], 0.9), cadeia([[x + 2.4, -3], [x - 2.4, 3]], 0.9)), 6.6, m.corda, 40 + i + x, { camada: 2, contorno: 0.4 })
  }
})
export const escadaDeCorda: VersoesDaMaquina = { nova: daEscada('nova'), gasta: daEscada('gasta'), arrebentada: daEscada('quebrada') }

const LASTRO = naMedida(1.6, 1.2)
const doLastro = (jeito: 'cheios' | 'gastos' | 'furado'): VersaoDaMaquina => LASTRO.versao((o, _a, _b, { m }) => {
  if (jeito === 'furado') {
    const areia = uniao(uniao(elipse(24, 14, 15, 11), elipse(34, 20, 8, 6)), elipse(12, 20, 9, 6))
    o.chapa(areia, 0.6, [0xc8, 0xae, 0x7c], 2, { camada: 1, contorno: 0.24, bisel: 2.4, suave: 1.6 })
  }
  for (const [i, [x, y, ang]] of ([[-24, -8, -0.2], [4, 9, 0.24], [18, -12, 0.06]] as const).entries()) {
    const q = o.em(x, y, ang)
    q.sombra(caixa(-14, -12, 14, 12, 9), 12, 0.28)
    q.bloco(caixa(-14, -12, 14, 12, 9), 0, 13 + i, m.pano, 6 + i * 5, { camada: 1 + i, bisel: 4.6, contorno: 0.5, pincel: juntos(naCupula(0, 0, 17, 15, (px, py, s) => { s[3] += 0.05 * Math.sin(px * 0.7 + py * 0.3) }, 0.3, 14), jeito === 'cheios' ? undefined : panoUsado('gasta', i)) })
    // A boca amarrada com o cabo, e a argola de pendurar na borda do cesto.
    q.bloco(elipse(0, 0, 4.6, 4.6), 13 + i, 18 + i, m.pano, 8 + i * 5, { camada: 1 + i, bisel: 1.8, contorno: 0.5 })
    q.bloco(anel(0, 0, 5.4, 5.4, 3.2, 3.2), 15 + i, 17 + i, m.corda, 9 + i * 5, { camada: 1 + i, bisel: 0.9, contorno: 0.48 })
    q.bloco(anel(0, -9, 3.4, 3.4, 2, 2), 14 + i, 15.4 + i, jeito === 'cheios' ? [0xc2, 0x9e, 0x62] : FERRUGEM, 10 + i * 5, { camada: 1 + i, contorno: 0.46, metal: 0.3 })
  }
  if (jeito === 'furado') o.chapa(poligono([[8, 14], [16, 11], [18, 17], [11, 19]]), 14, FULIGEM, 30, { camada: 4, contorno: 0.5 })
})
export const sacosDeLastro: VersoesDaMaquina = { cheios: doLastro('cheios'), gastos: doLastro('gastos'), furado: doLastro('furado') }
