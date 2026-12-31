/**
 * A MURALHA-BARRAGEM (31/12/2026, `docs/planos/megaestruturas/LISTA.md`): o alto, com a estrada e os trilhos do pórtico, a torre com a escada (sem ela,
 * o pilar do canhão), o paramento em degraus de concreto e o canhão de dois canos. A altura do chão nasce das duas primeiras
 * (`regras/muralha/geometria.ts`): o alto, a escada e o rombo são os de lá, em casas de 56 px. O LADO DA ÁGUA é o de cima do desenho.
 *
 * O paramento é o que diz o tamanho: cada degrau é mais baixo que o de trás, e o tubo que desce por ele tem a largura de uma casa.
 */
import type { Rgb } from '../../../ruido'
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { sorte } from '../basesNoCeu/apoio'
import { mais, type Cor } from '../dirigiveis/apoio'
import { anel, barra, caixa, elipse, menos, poligono, uniao, type Forma } from '../formas'
import { comTempo, CONCRETO, emBlocos, faixaEmRoda, faixaReta, FERRO, porEntulho, porMato } from '../basePorFora/apoio'
import { FULIGEM, juntos, naMedida, noTubo, porRachadura, porRebites, rebitesEmRoda, rebitesNaReta, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'

const CASA = 56
/** A altura do alto, em px do desenho. */
const ALTO = 78
const ASFALTO: Rgb = [0x5c, 0x5b, 0x5e]
const LIMO: Rgb = [0x5f, 0x6e, 0x4c]
/** O que fica mais embaixo na face recebe menos céu. */
const FUNDURA: Rgb = [0x4b, 0x4a, 0x52]
const LONA: Rgb = [0x6f, 0x70, 0x58]
const CLARO: Rgb = [0xff, 0xfb, 0xee]
/** O rombo da reta rompida, o mesmo de `ROMBO_DA_BARRAGEM`. */
const ROMBO = 3.2 * CASA

type Feitio = 'inteira' | 'gasta'
interface Tintas {
  readonly corpo: Cor
  readonly faixa: Cor
  readonly gasto: number
}

/** As juntas de dilatação, de cima a baixo, e o tom de cada bloco concretado. */
const emJuntas = (passo: number, n: number): Pincel => (x, _y, s, _z, topo) => {
  const u = naRepeticao(x + passo / 2, passo)
  s[3] -= (topo ? 0.2 : 0.3) * dentro(Math.min(u, passo - u) - 0.9, 1.1)
  s[3] += (sorte(Math.floor((x + passo / 2) / passo) * 17 + n) - 0.5) * 0.07
}
/** A água que escorre pela face deixa riscos escuros, e o limo no pé. */
const escorrido = (gasto: number, n: number): Pincel => (x, y, s, _z, topo) => {
  if (topo) return
  const risco = sorte(Math.floor(x / 9) * 31 + n)
  if (risco > 0.72 - gasto * 0.25) s[3] -= 0.1 + 0.1 * risco
  if (gasto > 0 && sorte(Math.floor(x / 15) * 7 + Math.floor(y / 40) + n) > 0.6) puxar(s, LIMO, 0.35)
}

// ---------- o alto ----------

function porAlto(o: Obra, x0: number, x1: number, { corpo, faixa, gasto }: Tintas, n: number, mordida?: Forma): void {
  const cortado = (f: Forma): Forma => (mordida === undefined ? f : menos(f, mordida))
  o.sombra(cortado(caixa(x0, -164, x1, 164, 1)), 76)
  o.bloco(cortado(caixa(x0, -164, x1, 166, 1)), 0, ALTO, corpo, n, { camada: 1, bisel: 2, contorno: 0.54, frente: 0.94, pincel: juntos(emJuntas(158, n), escorrido(gasto, n), comTempo(0.1 + gasto * 0.5, n)) })
  // Os contrafortes do lado da água, que seguram as grades de entrada.
  for (let i = 0, x = x0 + 46; x < x1 - 20; i += 1, x += 112) {
    o.bloco(cortado(caixa(x - 15, -168, x + 15, -136, 2)), ALTO - 20, ALTO + 6, mais(corpo, CLARO, 0.12), n + 20 + i, { camada: 2, bisel: 2.4, contorno: 0.56, pincel: comTempo(0.3 + gasto * 0.5, n + i) })
  }
  // A estrada, com o meio pintado na cor do mestre, e o passeio dos dois lados.
  o.chapa(cortado(caixa(x0, -66, x1, 74)), ALTO + 0.3, ASFALTO, n + 40, { camada: 2, alfa: 0.94, contorno: 0.4, bisel: 0, pincel: comTempo(0.12 + gasto * 0.5, n + 41) })
  for (let i = 0, x = x0 + 22; x < x1 - 30; i += 1, x += 74) {
    if (gasto > 0 && sorte(i * 11 + n) > 0.6) continue
    o.chapa(cortado(caixa(x, 1, x + 36, 7, 1)), ALTO + 0.6, mais(faixa, CLARO, 0.35), n + 44, { camada: 2, alfa: gasto > 0 ? 0.6 : 0.9, contorno: 0, bisel: 0 })
  }
  // Os trilhos do pórtico, que levanta as comportas.
  for (const y of [-112, 104]) {
    for (let x = x0 + 12; x < x1 - 6; x += 30) o.chapa(cortado(caixa(x - 4, y - 11, x + 4, y + 11, 1)), ALTO + 0.4, mais(corpo, FULIGEM, 0.45), n + 46, { camada: 2, alfa: 0.75, contorno: 0, bisel: 0 })
    for (const l of [-6, 6]) o.bloco(cortado(caixa(x0, y + l - 1.6, x1, y + l + 1.6)), ALTO, ALTO + 5, FERRO, n + 48, { camada: 2, bisel: 1, contorno: 0.4, metal: 0.25 })
  }
  for (const [y, alto] of [[-138, 17], [141, 13]] as const) {
    o.chapa(cortado(caixa(x0, y + 6, x1, y + 22)), ALTO + 0.4, FULIGEM, n + 50, { camada: 2, alfa: 0.28, contorno: 0, bisel: 0, suave: 5 })
    o.bloco(cortado(caixa(x0, y - 9, x1, y + 9, 1.5)), ALTO, ALTO + alto, mais(corpo, CLARO, 0.16), n + 52, { camada: 3, bisel: 2.2, contorno: 0.58, pincel: juntos(emBlocos(79, n), faixaReta(3.4, faixa, gasto * 0.8), comTempo(gasto * 0.7, n)) })
  }
}

const alto = (feitio: Feitio | 'rompida'): VersaoDaMaquina => naMedida(10, 6).versao((o, a, _b, { m }) => {
  const tintas: Tintas = { corpo: m.corpo, faixa: m.faixa, gasto: feitio === 'inteira' ? 0 : 1 }
  if (feitio === 'rompida' && a > ROMBO + 40) {
    const dentada = (x: number, para: number): Forma => uniao(uniao(elipse(x, -120, 34, 52), elipse(x - para * 12, -20, 40, 56)), uniao(elipse(x + para * 6, 74, 34, 48), elipse(x - para * 6, 146, 40, 40)))
    porAlto(o, -a, -ROMBO + 14, tintas, 1, dentada(-ROMBO + 14, 1))
    porAlto(o, ROMBO - 14, a, tintas, 100, dentada(ROMBO - 14, -1))
    // Os vergalhões à mostra e os blocos que ficaram nas duas margens do rombo.
    for (const lado of [-1, 1]) {
      for (let i = 0; i < 7; i += 1) {
        const y = -128 + i * 42
        o.em(lado * (ROMBO + 6), y, lado * (sorte(i + 300) - 0.5) * 0.8).bloco(caixa(lado > 0 ? -44 : 0, -2, lado > 0 ? 0 : 44, 2, 1), 44, 48, [0x86, 0x54, 0x3c], 200 + i, { camada: 3, bisel: 1, contorno: 0.42 })
      }
      porEntulho(o, [[lado * 148, -96], [lado * 128, -30], [lado * 152, 40], [lado * 122, 108], [lado * 150, 150]], tintas.corpo, 0, 240 + lado * 9, 1)
    }
    return
  }
  porAlto(o, -a, a, tintas, 1)
  if (feitio === 'inteira') return
  for (let i = 0, x = -a + 70; x < a - 40; i += 1, x += 170) {
    porRachadura(o, [[x, -60], [x + 16, -22], [x + 2, 14], [x + 24, 62]], ALTO + 1, 300 + i * 3, { camada: 3 })
    porMato(o, [[x + 74, -92], [x + 20, 122]], ALTO, 330 + i * 9, 3)
  }
})
export const barragemReta: VersoesDaMaquina = { inteira: alto('inteira'), gasta: alto('gasta'), rompida: alto('rompida') }

// ---------- a torre e o pilar ----------

const torre = (feitio: 'comEscada' | 'semEscada' | 'gasta'): VersaoDaMaquina => naMedida(9, 9).versao((o, a, _b, { m }) => {
  const gasto = feitio === 'gasta' ? 1 : 0
  const { corpo, faixa } = m
  const r = a - 6
  const comEscada = feitio !== 'semEscada'
  const vao = caixa(-CASA, -0.4 * CASA, CASA, a + 20)
  const cheio = elipse(0, 0, r, r)
  const forma = comEscada ? menos(cheio, vao) : cheio
  o.sombra(cheio, 84)
  o.bloco(menos(elipse(0, 0, r + 5, r + 5), comEscada ? vao : elipse(0, 0, 1, 1)), 0, 12, mais(corpo, CONCRETO, 0.4), 1, { camada: 1, bisel: 3, contorno: 0.54, pincel: comTempo(0.6, 1) })
  o.bloco(forma, 12, ALTO, corpo, 3, { camada: 2, bisel: 2.4, contorno: 0.56, frente: 0.94, pincel: juntos(faixaEmRoda(r - 62, r - 48, faixa, gasto * 0.7), escorrido(gasto, 5), comTempo(0.1 + gasto * 0.5, 4)) })
  // Os raios das juntas, e o piso de ferro no meio.
  for (let i = 0; i < 12; i += 1) {
    const t = (i / 12) * Math.PI * 2 + 0.13
    if (comEscada && Math.sin(t) > 0.8) continue
    o.chapa(barra(Math.cos(t) * 96, Math.sin(t) * 96, Math.cos(t) * (r - 30), Math.sin(t) * (r - 30), 1.2), ALTO + 0.3, FULIGEM, 20 + i, { camada: 2, alfa: 0.32, contorno: 0, bisel: 0 })
  }
  // O parapeito em roda, aberto a leste e a oeste, por onde a estrada passa.
  const passa = caixa(-a - 9, -72, a + 9, 80)
  const roda = menos(anel(0, 0, r, r, r - 24, r - 24), comEscada ? uniao(passa, vao) : passa)
  o.chapa(menos(anel(4, 8, r - 16, r - 16, r - 38, r - 38), passa), ALTO + 0.4, FULIGEM, 40, { camada: 2, alfa: 0.28, contorno: 0, bisel: 0, suave: 5 })
  o.bloco(roda, ALTO, ALTO + 18, mais(corpo, CLARO, 0.16), 42, { camada: 3, bisel: 2.6, contorno: 0.6, pincel: juntos(faixaEmRoda(r - 15, r - 9, faixa, gasto * 0.8), comTempo(gasto * 0.7, 43)) })
  if (comEscada) {
    const degraus = 11
    const [de, ate] = [-0.4 * CASA, a - 2]
    for (let i = 0; i < degraus; i += 1) {
      const y0 = de + ((ate - de) * i) / degraus
      o.bloco(caixa(-CASA, y0, CASA, y0 + (ate - de) / degraus + 0.5), 0, ALTO - ((ALTO - 5) * (i + 0.5)) / degraus, mais(corpo, i % 2 === 0 ? CLARO : CONCRETO, 0.2), 60 + i, { camada: 2, bisel: 1.6, contorno: 0.5, pincel: comTempo(0.12 + gasto * 0.4, 60 + i) })
    }
    for (const x of [-CASA - 5, CASA + 5]) o.bloco(caixa(x - 6, de - 4, x + 6, a - 4, 2), 0, ALTO + 8, mais(corpo, CLARO, 0.12), 80, { camada: 3, bisel: 2.2, contorno: 0.58, pincel: comTempo(gasto * 0.6, 81) })
  } else {
    // O trilho em que o canhão gira.
    o.bloco(anel(0, 0, 112, 112, 100, 100), ALTO, ALTO + 5, FERRO, 90, { camada: 2, bisel: 1.6, contorno: 0.5, metal: 0.25 })
    porRebites(o, rebitesEmRoda(0, 0, 122, 26, 2.2), ALTO + 1, FERRO, 92, 2)
  }
  if (gasto > 0) {
    porRachadura(o, [[-120, -90], [-84, -60], [-92, -22], [-60, 6]], ALTO, 100, { camada: 3 })
    porMato(o, [[-150, 60], [110, -120], [140, 70]], ALTO, 104, 3)
  }
})
export const barragemTorre: VersoesDaMaquina = { comEscada: torre('comEscada'), semEscada: torre('semEscada'), gasta: torre('gasta') }

// ---------- o paramento ----------

const DEGRAUS = 6
/** A meia largura da calha do vertedouro, em px. */
const CALHA = 1.7 * CASA

const paramento = (feitio: 'cego' | 'comTubos' | 'vertedouro' | 'gasto'): VersaoDaMaquina => naMedida(10, 6).versao((o, a, b, { m }) => {
  const { corpo, faixa } = m
  const gasto = feitio === 'gasto' ? 1 : 0
  const calha = caixa(-CALHA, -b - 9, CALHA, b + 9)
  const cortado = (f: Forma): Forma => (feitio === 'vertedouro' ? menos(f, calha) : f)
  o.sombra(cortado(caixa(-a, -b, a, b)), 26)
  for (let i = 0; i < DEGRAUS; i += 1) {
    const [y0, y1] = [-b + (2 * b * i) / DEGRAUS, -b + (2 * b * (i + 1)) / DEGRAUS]
    const z = 70 - (62 * i) / (DEGRAUS - 1)
    o.bloco(cortado(caixa(-a, y0, a, y1)), 0, z, mais(corpo, FUNDURA, 0.05 + i * 0.075), 4 + i * 5, {
      camada: 1, bisel: 2.2, contorno: 0.5, frente: 0.86, pincel: juntos(emJuntas(158, i), escorrido(gasto, i * 9), comTempo(0.1 + gasto * 0.45 + i * 0.05, i)),
    })
    // A sombra que cada degrau faz no de baixo.
    if (i > 0) o.chapa(cortado(caixa(-a, y0, a, y0 + 19)), z + 0.3, FULIGEM, 40 + i, { camada: 1, alfa: 0.46, contorno: 0, bisel: 0, suave: 7 })
  }
  if (feitio === 'comTubos') {
    // Os condutos descem do alto até a casa de força, presos por cintas.
    const quantos = Math.max(1, Math.round((2 * a) / 190))
    for (let i = 0; i < quantos; i += 1) {
      const x = -a + (2 * a * (i + 0.5)) / quantos + (sorte(i + 7) - 0.5) * 16
      const eixo = [[x, -b + 6], [x, b - 4]] as const
      o.chapa(barra(x + 13, -b + 10, x + 13, b, 50), 22, FULIGEM, 60 + i, { camada: 2, alfa: 0.34, contorno: 0, bisel: 0, suave: 6 })
      o.bloco(barra(x, -b + 6, x, b - 4, 50), 20, 62, mais(FERRO, CLARO, 0.16), 64 + i, { camada: 2, bisel: 5, contorno: 0.6, metal: 0.3, pincel: noTubo(eixo, 25) })
      for (let k = 0; k < 4; k += 1) {
        const y = -b + 34 + k * ((2 * b - 60) / 3)
        o.bloco(caixa(x - 31, y - 6, x + 31, y + 6, 2), 24, 68, faixa, 70 + i * 5 + k, { camada: 3, bisel: 2.4, contorno: 0.6, pincel: noTubo(eixo, 31) })
        porRebites(o, rebitesNaReta([x - 24, y], [x + 24, y], 5, 1.7), 68, FERRO, 90 + k, 3)
      }
    }
  }
  if (feitio === 'vertedouro') {
    // Os muros da calha, com a passarela da comporta no alto: a água que corre é a do rio, embaixo.
    for (const lado of [-1, 1]) {
      o.bloco(caixa(lado * (CALHA + 13) - 13, -b, lado * (CALHA + 13) + 13, b + 6, 2), 0, 76, mais(corpo, CLARO, 0.2), 60 + lado, { camada: 2, bisel: 3, contorno: 0.6, pincel: juntos(emBlocos(60, 3), comTempo(0.4, 61)) })
      o.bloco(caixa(lado * (CALHA + 13) - 17, -b - 3, lado * (CALHA + 13) + 17, -b + 40, 3), 0, 96, faixa, 64 + lado, { camada: 3, bisel: 3, contorno: 0.62, pincel: comTempo(0.3, 65) })
    }
    o.chapa(caixa(-CALHA, -b, CALHA, -b + 30), 1, FULIGEM, 68, { camada: 1, alfa: 0.4, contorno: 0, bisel: 0, suave: 9 })
  }
  if (gasto > 0) {
    for (let i = 0, x = -a + 60; x < a - 30; i += 1, x += 150) {
      porRachadura(o, [[x, -b + 10], [x + 22, -60], [x + 6, 0], [x + 30, 70]], 72, 80 + i * 4, { camada: 2 })
      porMato(o, [[x + 60, -30], [x + 10, 96], [x + 90, 60]], 44, 100 + i * 9, 2)
    }
  }
})
export const paramentoDaBarragem: VersoesDaMaquina = { cego: paramento('cego'), comTubos: paramento('comTubos'), vertedouro: paramento('vertedouro'), gasto: paramento('gasto') }

// ---------- o canhão ----------

const canhao = (feitio: 'pronto' | 'coberto' | 'quebrado'): VersaoDaMaquina => naMedida(6, 3).versao((o, a, b, { m }) => {
  const { corpo, faixa } = m
  const uso = feitio === 'quebrado' ? 0.8 : 0.25
  const CANO = mais(corpo, FERRO, 0.84)
  const blindagem = poligono([[-a + 12, -46], [-a + 44, -b + 6], [-26, -b + 6], [14, -50], [14, 50], [-26, b - 6], [-a + 44, b - 6], [-a + 12, 46]])
  o.sombra(blindagem, 34)
  // Os dois canos, com o freio de boca e a cinta: um deles, partido, na versão quebrada.
  for (const [i, y] of [-25, 25].entries()) {
    const caido = feitio === 'quebrado' && i === 1
    const [ate, desce] = caido ? [a * 0.54, 20] : [a - 22, 0]
    const meio: readonly [number, number] = [4 + (ate - 4) * 0.42, y + desce * 0.42]
    const [comeco, fim] = [[-6, y], [ate, y + desce]] as const // as const: dois pontos
    o.chapa(barra(4, y + 9, ate, y + desce + 13, 26), 2, FULIGEM, 10 + i, { camada: 1, alfa: 0.36, contorno: 0, bisel: 0, suave: 6 })
    o.bloco(barra(...comeco, ...fim, 24), 20, 42, CANO, 12 + i, { camada: 2, bisel: 4, contorno: 0.62, metal: 0.34, pincel: juntos(noTubo([comeco, fim], 12), comTempo(uso * 0.5, 12 + i)) })
    o.bloco(barra(...comeco, ...meio, 35), 18, 47, CANO, 16 + i, { camada: 2, bisel: 5, contorno: 0.62, metal: 0.34, pincel: juntos(noTubo([comeco, meio], 17.5), comTempo(uso * 0.5, 17)) })
    o.bloco(caixa(meio[0] - 6, meio[1] - 20, meio[0] + 6, meio[1] + 20, 2), 18, 50, faixa, 20 + i, { camada: 3, bisel: 2.4, contorno: 0.6 })
    if (caido) continue
    o.bloco(caixa(ate - 10, y - 18, ate + 17, y + 18, 4), 18, 48, mais(CANO, FULIGEM, 0.3), 24 + i, { camada: 3, bisel: 3.4, contorno: 0.64, metal: 0.3 })
    for (const x of [ate - 2, ate + 7]) o.chapa(caixa(x - 1.8, y - 14, x + 1.8, y + 14), 48.4, FULIGEM, 28 + i, { camada: 3, alfa: 0.8, contorno: 0, bisel: 0 })
  }
  o.bloco(blindagem, 6, 60, mais(corpo, FERRO, 0.34), 30, { camada: 3, bisel: 6, contorno: 0.66, metal: 0.14, pincel: juntos(comTempo(uso, 30)) })
  o.bloco(poligono([[-a + 34, -34], [-a + 56, -52], [-40, -52], [-14, -34], [-14, 34], [-40, 52], [-a + 56, 52], [-a + 34, 34]]), 60, 68, mais(corpo, CLARO, 0.14), 32, { camada: 3, bisel: 3.4, contorno: 0.6, pincel: comTempo(uso * 0.8, 33) })
  o.chapa(caixa(-62, -52, -48, 52), 68.4, faixa, 34, { camada: 3, alfa: 0.92, contorno: 0.3, bisel: 0 })
  // A escotilha e a luneta.
  o.bloco(elipse(-104, 12, 17, 17), 68, 74, mais(corpo, FERRO, 0.5), 36, { camada: 4, bisel: 3, contorno: 0.6, metal: 0.2 })
  o.bloco(caixa(-98, -34, -70, -22, 3), 68, 80, FERRO, 38, { camada: 4, bisel: 2.6, contorno: 0.6, metal: 0.3 })
  porRebites(o, rebitesNaReta([-34, -44], [-34, 44], 7, 2), 68.4, FERRO, 40, 4)
  if (feitio === 'coberto') {
    // A lona amarrada: cai pelos lados e deixa ver o volume dos canos.
    const dobras: Pincel = (x, y, s) => { s[3] += 0.08 * Math.sin(x / 13 + Math.sin(y / 17) * 1.4) + 0.05 * Math.sin(y / 9 + x / 31) }
    o.bloco(poligono([[-a + 6, -58], [-a + 40, -b + 2], [-10, -b + 2], [40, -52], [a - 14, -48], [a - 8, 48], [40, 54], [-10, b - 2], [-a + 40, b - 2], [-a + 6, 58]]), 8, 78, LONA, 50, { camada: 5, bisel: 9, contorno: 0.6, pincel: juntos(dobras, comTempo(0.4, 51)) })
    for (const x of [-96, -22, 58, 122]) o.chapa(barra(x, -b + (x > 20 ? 36 : 6), x + 8, b - (x > 20 ? 34 : 6), 2), 78.6, [0xb7, 0xa2, 0x78], 54, { camada: 5, alfa: 0.95, contorno: 0.4, bisel: 0 })
  }
  if (feitio === 'quebrado') {
    o.chapa(uniao(elipse(-46, 26, 30, 22), elipse(-28, 42, 20, 16)), 69, FULIGEM, 60, { camada: 4, alfa: 0.9, contorno: 0.4, bisel: 0, suave: 2 })
    porRachadura(o, [[-120, -44], [-96, -26], [-88, 0], [-60, 18]], 69, 62, { camada: 4 })
    porEntulho(o, [[a - 40, 40], [a - 66, 58], [a - 24, 16]], FERRO, 0, 66, 1)
  }
})
export const canhaoDeBarragem: VersoesDaMaquina = { pronto: canhao('pronto'), coberto: canhao('coberto'), quebrado: canhao('quebrado') }
