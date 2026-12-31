/**
 * A MURALHA COM ANDAR (31/12/2026): a reta, que estica, a quina, a torre redonda com a escada e o portão com a passarela por cima do vão. A altura
 * do chão nasce da peça (`regras/muralha/geometria.ts`): o alto em que se anda, o rombo, a escada e o vão são os de lá, em casas de 56 px.
 *
 * O LADO DE FORA é o de cima do desenho: ele tem o parapeito com as ameias, e o de dentro, só a beira baixa, por onde se vê o pátio.
 */
import { naRepeticao, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, porLanterna, puxar } from '../apoioDaTransmissao'
import { sorte } from '../basesNoCeu/apoio'
import { mais, rgbDe, type Cor } from '../dirigiveis/apoio'
import { anel, caixa, dentroDe, elipse, menos, uniao, type Forma } from '../formas'
import { FULIGEM, juntos, naMedida, porRachadura, porSombraEmCima, type VersaoDaMaquina, type VersoesDaMaquina } from '../vapor/apoio'
import { comTempo, CONCRETO, emBlocos, emLajes, faixaEmRoda, faixaNoLado, faixaReta, LANTERNA_APAGADA, porEntulho, porMato, porMedalhao } from '../basePorFora/apoio'

/** A meia largura do corpo de pedra, o pé dele e a altura do passadiço, em px. */
const [CORPO, PE, ALTO] = [130, 138, 60]
/** O parapeito de fora, do lado de cima, e a beira de dentro. */
const [PARAPEITO, BEIRA] = [30, 20]
const [ALTO_DO_PARAPEITO, ALTO_DO_MERLAO] = [ALTO + 10, ALTO + 22]
const PASSO_DO_MERLAO = 46
const BRANCO: readonly [number, number, number] = [0xff, 0xff, 0xf6]

const soNoLado = (pincel: Pincel): Pincel => (x, y, s, z, topo) => { if (!topo) pincel(x, y, s, z, topo) }
/** O passadiço é de pedra gasta de tanto andar, mais escura que o muro: é o que separa o alto do parapeito. */
const doPassadico = (corpo: Cor): Cor => mais(corpo, CONCRETO, 0.62)
/** O corpo é pintado com a cor do passadiço em cima e a da pedra branca nos lados. */
const ladoBranco = (corpo: Cor): Pincel => soNoLado((_x, _y, s) => { puxar(s, rgbDe(corpo), 0.92) })

/** As lajes retas do passadiço, em fiadas desencontradas. */
export const emLajotas = (fiada: number, pedra: number, n: number): Pincel => (x, y, s, _z, topo) => {
  if (!topo) return
  const f = Math.floor(y / fiada)
  const u = x / pedra + (f % 2 === 0 ? 0 : 0.5)
  s[3] -= 0.17 * dentro(Math.min(u - Math.floor(u), Math.ceil(u) - u) * pedra - 0.6, 1) + 0.17 * dentro(fiada / 2 - Math.abs(naRepeticao(y, fiada) - fiada / 2) - 0.6, 1)
  s[3] += (sorte(Math.floor(u) * 7 + f * 131 + n) - 0.5) * 0.11
}

interface Tintas {
  readonly corpo: Cor
  readonly faixa: Cor
  readonly gasto: number
}

/** O parapeito com as ameias entre `x0` e `x1`, na obra `q`, que já tem o parapeito em cima do eixo x e o lado de fora para cima. */
function porParapeito(q: Obra, x0: number, x1: number, { corpo, faixa, gasto }: Tintas, n: number, faltam: readonly number[] = []): void {
  const meia = PARAPEITO / 2
  q.chapa(caixa(x0, meia - 4, x1, meia + 13), ALTO + 0.3, FULIGEM, n, { camada: 2, alfa: 0.3, contorno: 0, bisel: 0, suave: 5 })
  q.bloco(caixa(x0, -meia, x1, meia, 1.5), ALTO, ALTO_DO_PARAPEITO, mais(corpo, BRANCO, 0.1), n + 1, {
    camada: 2, bisel: 2.2, contorno: 0.56, pincel: juntos(emBlocos(46, n), faixaReta(5, faixa, gasto * 0.8), comTempo(gasto * 0.7, n)),
  })
  const quantos = Math.max(1, Math.round((x1 - x0) / PASSO_DO_MERLAO))
  const passo = (x1 - x0) / quantos
  for (let i = 0; i < quantos; i += 1) {
    const x = x0 + (i + 0.5) * passo
    const toco = faltam.includes(i)
    const inteiro = caixa(x - 14, -meia - 1, x + 14, meia - 6, 2)
    const forma = toco ? menos(inteiro, uniao(elipse(x + 8, -4, 13, 9), elipse(x - 10, 6, 8, 7))) : inteiro
    if (!toco) q.chapa(caixa(x - 12, meia - 8, x + 18, meia + 2, 2), ALTO_DO_PARAPEITO + 0.3, FULIGEM, n + 2, { camada: 3, alfa: 0.3, contorno: 0, bisel: 0, suave: 3 })
    q.bloco(forma, ALTO_DO_PARAPEITO, toco ? ALTO_DO_PARAPEITO + 4 : ALTO_DO_MERLAO, mais(corpo, BRANCO, 0.3), n + 10 + i, { camada: 3, bisel: 2.4, contorno: 0.56, pincel: comTempo(gasto * 0.7, n + i) })
  }
}

/** A beira baixa do lado de dentro, com a faixa pintada. */
const porBeira = (q: Obra, x0: number, x1: number, { corpo, faixa, gasto }: Tintas, n: number): void =>
  q.bloco(caixa(x0, -BEIRA / 2, x1, BEIRA / 2, 1.5), ALTO, ALTO + 5, mais(corpo, BRANCO, 0.1), n, { camada: 2, bisel: 2, contorno: 0.54, pincel: juntos(emBlocos(46, n), faixaReta(3.6, faixa, gasto * 0.8), comTempo(gasto * 0.7, n)) })

const doCorpo = ({ corpo, faixa, gasto }: Tintas, n: number): Pincel => juntos(ladoBranco(corpo), soNoLado(emBlocos(46, n)), faixaNoLado(36, 48, faixa), emLajotas(29, 52, n), comTempo(0.3 + gasto * 0.6, n))

/** Um trecho reto de `x0` a `x1`; `roido` diz qual das pontas está quebrada. */
function porTrecho(o: Obra, x0: number, x1: number, tintas: Tintas, n: number, roido: -1 | 0 | 1 = 0, faltam: readonly number[] = []): void {
  const { corpo, gasto } = tintas
  const ponta = roido > 0 ? x1 : x0
  const mordida = uniao(uniao(elipse(ponta, -92, 30, 34), elipse(ponta - roido * 8, 6, 34, 52)), elipse(ponta + roido * 4, 104, 30, 34))
  const cortado = (f: Forma): Forma => (roido === 0 ? f : menos(f, mordida))
  o.sombra(cortado(caixa(x0, -CORPO, x1, CORPO, 1)), 62)
  o.bloco(cortado(caixa(x0, -PE, x1, PE, 1.5)), 0, 7, mais(corpo, CONCRETO, 0.4), n, { camada: 1, bisel: 2.4, contorno: 0.52, pincel: comTempo(0.5 + gasto * 0.4, n) })
  o.bloco(cortado(caixa(x0, -CORPO, x1, CORPO, 1.5)), 7, ALTO, doPassadico(corpo), n + 2, { camada: 1, bisel: 1.6, contorno: 0.52, frente: 0.96, pincel: doCorpo(tintas, n) })
  const [p0, p1] = [roido < 0 ? x0 + 30 : x0, roido > 0 ? x1 - 30 : x1]
  porParapeito(o.em(0, -CORPO + PARAPEITO / 2), p0, p1, tintas, n + 20, faltam)
  porBeira(o.em(0, CORPO - BEIRA / 2), p0, p1, tintas, n + 60)
}

type Feitio = 'nova' | 'gasta' | 'rompida' | 'emblema' | 'semEscada'
const tintasDe = (m: Readonly<Record<string, Cor>>, feitio: Feitio): Tintas => ({ corpo: m.corpo, faixa: m.faixa, gasto: feitio === 'gasta' || feitio === 'rompida' ? 1 : 0 })

// ---------- a reta ----------

function reta(feitio: 'nova' | 'gasta' | 'rompida'): VersaoDaMaquina {
  return naMedida(10, 5).versao((o, a, _b, { m }) => {
    const tintas = tintasDe(m, feitio)
    if (feitio === 'rompida' && a > 140) {
      // O rombo é o de `moldeDaReta`: de -1,6 a 1,9 casa.
      const [de, ate] = [-1.6 * 56, 1.9 * 56]
      porTrecho(o, -a, de + 12, tintas, 1, 1, [1])
      porTrecho(o, ate - 12, a, tintas, 100, -1, [2])
      porEntulho(o, [[-58, -84], [-20, -112], [22, -96], [66, -70], [-44, -20], [6, -44], [48, 4], [84, 40], [-66, 58], [-12, 34], [30, 78], [-34, 104], [70, 112], [10, 128]], tintas.corpo, 0, 200, 1)
      porEntulho(o.em(4, 6), [[-40, -60], [30, -18], [-8, 74], [58, 52]], mais(tintas.corpo, CONCRETO, 0.5), 5, 240, 1)
      for (const [i, [x, y, ang]] of ([[-24, -66, 0.4], [44, 34, -0.5], [-30, 66, 1.1]] as const).entries()) o.em(x, y, ang).bloco(caixa(-20, -12, 18, 12, 2), 0, 15, tintas.corpo, 260 + i, { camada: 1, bisel: 3, contorno: 0.56, pincel: comTempo(0.6, 260 + i) })
      return
    }
    porTrecho(o, -a, a, tintas, 1, 0, feitio === 'gasta' ? [1, 5, 6, 10] : [])
    if (feitio !== 'gasta') return
    for (let i = 0, x = -a + 66; x < a - 40; i += 1, x += 150) {
      const lado = i % 2 === 0 ? 1 : -1
      porRachadura(o, [[x, lado * 88], [x + 14, lado * 58], [x + 4, lado * 34], [x + 22, lado * 6]], ALTO, 300 + i * 3, { camada: 2 })
      porMato(o, [[x + 60, lado * -78], [x - 24, lado * 96]], ALTO, 320 + i * 20, 2)
      porMato(o, [[x + 80, CORPO + 4]], 7, 340 + i * 20, 1)
    }
  })
}
export const muralhaReta: VersoesDaMaquina = { nova: reta('nova'), gasta: reta('gasta'), rompida: reta('rompida') }

// ---------- a quina ----------

function quina(feitio: 'nova' | 'gasta' | 'emblema'): VersaoDaMaquina {
  return naMedida(5, 5).versao((o, a, b, { m }) => {
    const tintas = tintasDe(m, feitio)
    const { corpo, gasto } = tintas
    const comPe = uniao(caixa(-a, -PE, PE, PE, 1.5), caixa(-PE, -PE, PE, b, 1.5))
    const forma = uniao(caixa(-a, -CORPO, CORPO, CORPO, 1.5), caixa(-CORPO, -CORPO, CORPO, b, 1.5))
    o.sombra(forma, 62)
    o.bloco(comPe, 0, 7, mais(corpo, CONCRETO, 0.4), 1, { camada: 1, bisel: 2.4, contorno: 0.52, pincel: comTempo(0.5 + gasto * 0.4, 1) })
    o.bloco(forma, 7, ALTO, doPassadico(corpo), 3, { camada: 1, bisel: 1.6, contorno: 0.52, frente: 0.96, pincel: doCorpo(tintas, 5) })
    porParapeito(o.em(0, -CORPO + PARAPEITO / 2), -a, CORPO - PARAPEITO, tintas, 20, gasto > 0 ? [2] : [])
    porParapeito(o.em(CORPO - PARAPEITO / 2, 0, Math.PI / 2), -CORPO + PARAPEITO, b, tintas, 60, gasto > 0 ? [3] : [])
    // O cunhal de fora, mais alto, e o pilarete onde as duas beiras de dentro se encontram.
    o.bloco(caixa(CORPO - PARAPEITO - 6, -CORPO - 4, CORPO + 4, -CORPO + PARAPEITO + 6, 3), ALTO, ALTO_DO_MERLAO + 4, mais(corpo, BRANCO, 0.3), 90, { camada: 3, bisel: 3, contorno: 0.58, pincel: comTempo(gasto * 0.7, 90) })
    o.bloco(caixa(CORPO - PARAPEITO + 3, -CORPO + 5, CORPO - 5, -CORPO + PARAPEITO - 3, 2), ALTO_DO_MERLAO + 4, ALTO_DO_MERLAO + 8, tintas.faixa, 92, { camada: 3, bisel: 2.2, contorno: 0.54 })
    o.bloco(caixa(-CORPO - 4, CORPO - BEIRA, -CORPO + BEIRA, CORPO + 4, 2), ALTO, ALTO + 9, mais(corpo, BRANCO, 0.2), 94, { camada: 3, bisel: 2.2, contorno: 0.54 })
    if (feitio === 'emblema') porMedalhao(o, 10, -10, 62, ALTO, corpo, tintas.faixa, 'emblema', 100, 2)
    if (gasto > 0) {
      porRachadura(o, [[40, -70], [22, -40], [38, -14], [16, 16]], ALTO, 110, { camada: 2 })
      porMato(o, [[78, 40], [-70, -72], [-90, 74]], ALTO, 114, 2)
    }
  })
}
export const muralhaQuina: VersoesDaMaquina = { nova: quina('nova'), gasta: quina('gasta'), comEmblema: quina('emblema') }

// ---------- a torre ----------

const [RAIO, RAIO_DO_PE, DEGRAUS] = [188, 196, 8]
/** A escada de `moldeDaTorre`: 2 casas de largura, de 0,1 para fora do pé até 0,4 do meio. */
const POCO = { x: 56, topo: 22, pe: 198 }

function torre(feitio: 'nova' | 'gasta' | 'emblema' | 'semEscada'): VersaoDaMaquina {
  const comEscada = feitio !== 'semEscada'
  return naMedida(7, 7).versao((o, _a, _b, { m }) => {
    const tintas = tintasDe(m, feitio)
    const { corpo, faixa, gasto } = tintas
    const poco = caixa(-POCO.x, POCO.topo, POCO.x, 220)
    const furada = (f: Forma): Forma => (comEscada ? menos(f, poco) : f)
    o.sombra(elipse(0, 0, RAIO, RAIO), 66)
    o.bloco(furada(elipse(0, 0, RAIO_DO_PE, RAIO_DO_PE)), 0, 7, mais(corpo, CONCRETO, 0.4), 1, { camada: 1, bisel: 2.6, contorno: 0.52, pincel: comTempo(0.5 + gasto * 0.4, 2) })
    if (comEscada) {
      const fundo = (POCO.pe - POCO.topo) / DEGRAUS
      for (let i = 0; i < DEGRAUS; i += 1) {
        const y1 = POCO.pe - i * fundo
        o.bloco(caixa(-POCO.x, y1 - fundo, POCO.x, y1, 1), 0, 6 + i * 7, mais(corpo, CONCRETO, 0.3), 6 + i, {
          camada: 1, bisel: 2, contorno: 0.56, pincel: juntos(comTempo(0.3 + gasto * 0.5, 6 + i), (_x, _y, s) => { s[3] -= 0.2 * (1 - i / DEGRAUS) }),
        })
      }
      // A parede do poço tapa a luz, que vem da esquerda.
      o.chapa(caixa(-POCO.x, POCO.topo, -POCO.x + 26, POCO.pe - 10), ALTO - 1, FULIGEM, 16, { camada: 1, alfa: 0.34, contorno: 0, bisel: 0, suave: 7 })
    }
    o.bloco(furada(elipse(0, 0, RAIO, RAIO)), 7, ALTO, doPassadico(corpo), 18, {
      camada: 1, bisel: 1.6, contorno: 0.52, frente: 0.96, pincel: juntos(ladoBranco(corpo), faixaNoLado(36, 48, faixa), emLajes(RAIO, 27, 50, 5), comTempo(0.3 + gasto * 0.6, 7)),
    })
    // A roda de pedra no meio, onde o canhão gira.
    const meio = -58
    o.chapa(furada(anel(0, meio, 78, 78, 70, 70)), ALTO + 0.4, faixa, 20, { camada: 1, contorno: 0.34, bisel: 0.5, pincel: comTempo(gasto * 0.6, 8) })
    if (feitio === 'emblema') porMedalhao(o, 0, meio, 58, ALTO, corpo, faixa, 'emblema', 22, 2)
    // De fora, o parapeito com as ameias; de dentro, a beira rente, por onde a muralha encosta de qualquer lado.
    const deFora = caixa(-220, -220, 220, -6)
    o.chapa(dentroDe(anel(0, 0, 162, 162, 150, 150), deFora), ALTO + 0.3, FULIGEM, 26, { camada: 2, alfa: 0.3, contorno: 0, bisel: 0, suave: 5 })
    o.bloco(dentroDe(anel(0, 0, RAIO + 2, RAIO + 2, 160, 160), deFora), ALTO, ALTO_DO_PARAPEITO, mais(corpo, BRANCO, 0.1), 28, {
      camada: 2, bisel: 2.2, contorno: 0.56, pincel: juntos(emLajes(RAIO + 2, 32, 40, 9), faixaEmRoda(170, 180, faixa, gasto * 0.8), comTempo(gasto * 0.7, 9)),
    })
    const quantos = 12
    for (let i = 0; i < quantos; i += 1) {
      const toco = gasto > 0 && (i === 3 || i === 8)
      const q = o.em(0, 0, -Math.PI + 0.06 + ((i + 0.5) / quantos) * (Math.PI - 0.12))
      const inteiro = caixa(166, -14, RAIO + 4, 14, 2)
      q.bloco(toco ? menos(inteiro, elipse(176, 6, 14, 12)) : inteiro, ALTO_DO_PARAPEITO, toco ? ALTO_DO_PARAPEITO + 4 : ALTO_DO_MERLAO, mais(corpo, BRANCO, 0.3), 40 + i, { camada: 3, bisel: 2.4, contorno: 0.56, pincel: comTempo(gasto * 0.7, 40 + i) })
    }
    const deDentro = furada(dentroDe(anel(0, 0, RAIO, RAIO, 172, 172), caixa(-220, 6, 220, 220)))
    o.bloco(deDentro, ALTO, ALTO + 4, mais(corpo, BRANCO, 0.1), 60, { camada: 2, bisel: 1.8, contorno: 0.5, pincel: juntos(faixaEmRoda(177, 184, faixa, gasto * 0.8), comTempo(gasto * 0.7, 10)) })
    if (comEscada) for (const [i, lado] of [-1, 1].entries()) o.bloco(caixa(lado * (POCO.x + 6) - 6, POCO.topo - 8, lado * (POCO.x + 6) + 6, 176, 2), ALTO, ALTO + 8, mais(corpo, BRANCO, 0.2), 64 + i, { camada: 2, bisel: 2, contorno: 0.54, pincel: comTempo(gasto * 0.6, 64 + i) })
    if (gasto > 0) {
      porRachadura(o, [[-128, -44], [-98, -34], [-84, -56], [-58, -46], [-40, -66]], ALTO, 70, { camada: 2 })
      porRachadura(o, [[120, 40], [96, 58], [100, 84]], ALTO, 73, { camada: 2 })
      porEntulho(o, [[82, -88], [98, -70], [70, -74]], corpo, ALTO, 76, 2)
      porMato(o, [[-120, 66], [110, -20], [-30, -130], [-96, 118]], ALTO, 80, 2)
    }
  })
}
export const muralhaTorre: VersoesDaMaquina = { comEscada: torre('nova'), comEmblema: torre('emblema'), gasta: torre('gasta'), semEscada: torre('semEscada') }

// ---------- o portão ----------

/** O vão de `moldeDoPortao` (4 casas) e a passarela por cima dele (2 casas). */
const [VAO, PASSARELA] = [112, 56]

function portao(feitio: 'nova' | 'gasta' | 'emblema'): VersaoDaMaquina {
  return naMedida(10, 5).versao((o, a, _b, { m, apagada }) => {
    const tintas = tintasDe(m, feitio)
    const { corpo, faixa, gasto } = tintas
    // O escuro embaixo da passarela, no chão por onde se passa.
    o.chapa(caixa(-VAO, -PASSARELA + 12, VAO, PASSARELA + 26), 0.3, FULIGEM, 1, { camada: 1, alfa: 0.36, contorno: 0, bisel: 0, suave: 9 })
    porTrecho(o, -a, -VAO, tintas, 4, 0, gasto > 0 ? [1] : [])
    porTrecho(o, VAO, a, tintas, 104, 0, gasto > 0 ? [2] : [])
    // As duas pilastras do vão, com a lanterna no alto do lado de fora.
    for (const [i, lado] of [-1, 1].entries()) {
      const x = lado * (VAO + 11)
      o.bloco(caixa(x - 13, -PE - 1, x + 13, -PASSARELA - 2, 2.4), 0, ALTO_DO_MERLAO, corpo, 200 + i, { camada: 3, bisel: 3, contorno: 0.58, frente: 0.96, pincel: juntos(faixaNoLado(36, 48, faixa), comTempo(gasto * 0.7, 200 + i)) })
      o.bloco(caixa(x - 9, -PE + 4, x + 9, -PASSARELA - 7, 2), ALTO_DO_MERLAO, ALTO_DO_MERLAO + 4, faixa, 204 + i, { camada: 3, bisel: 2.2, contorno: 0.54 })
      porLanterna(o, x, -PE + 18, 9, ALTO_DO_MERLAO + 4, 208 + i * 6, { camada: 4, ...(apagada === true ? { vidro: LANTERNA_APAGADA } : {}) })
      o.bloco(caixa(x - 11, PASSARELA + 2, x + 11, PE, 2.4), 0, ALTO + 9, corpo, 220 + i, { camada: 3, bisel: 3, contorno: 0.56, frente: 0.96, pincel: juntos(faixaNoLado(36, 48, faixa), comTempo(gasto * 0.7, 220 + i)) })
    }
    // A passarela, com a guarda dos dois lados.
    porSombraEmCima(o.em(0, 6), caixa(-VAO, -PASSARELA, VAO, PASSARELA), 20, 230, 2, 0.2)
    o.bloco(caixa(-VAO - 24, -PASSARELA, VAO + 24, PASSARELA, 1.5), ALTO - 14, ALTO + 1, doPassadico(corpo), 232, { camada: 2, bisel: 1.8, contorno: 0.54, frente: 0.96, pincel: juntos(ladoBranco(corpo), faixaNoLado(ALTO - 9, ALTO - 3, faixa), emLajotas(28, 52, 9), comTempo(0.3 + gasto * 0.6, 12)) })
    for (const [i, lado] of [-1, 1].entries()) {
      o.bloco(caixa(-VAO - 2, lado * (PASSARELA - 7) - 7, VAO + 2, lado * (PASSARELA - 7) + 7, 2), ALTO + 1, ALTO + (lado < 0 ? 12 : 7), mais(corpo, BRANCO, 0.2), 236 + i, { camada: 3, bisel: 2.2, contorno: 0.56, pincel: juntos(emBlocos(46, 236 + i), comTempo(gasto * 0.7, 236 + i)) })
    }
    if (feitio === 'emblema') porMedalhao(o, 0, -PASSARELA - 14, 40, ALTO + 8, corpo, faixa, 'emblema', 240, 4)
    else o.bloco(caixa(-46, -PASSARELA - 14, 46, -PASSARELA + 4, 3), ALTO - 6, ALTO + 14, faixa, 240, { camada: 4, bisel: 2.6, contorno: 0.56, pincel: comTempo(gasto * 0.7, 240) })
    if (gasto > 0) {
      porRachadura(o, [[-60, -20], [-38, -6], [-44, 14], [-20, 26]], ALTO + 1, 250, { camada: 3 })
      porMato(o, [[-190, 70], [200, -60], [176, 96]], ALTO, 254, 2)
    }
  })
}
export const muralhaPortao: VersoesDaMaquina = { nova: portao('nova'), comEmblema: portao('emblema'), gasta: portao('gasta') }
