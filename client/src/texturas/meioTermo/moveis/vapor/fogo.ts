/**
 * AS MÁQUINAS DE FOGO, VAPOR E ÁGUA, vistas de cima (29/12/2026, o céu steampunk): a caldeira de fornalha, o tanque deitado e em pé, o
 * condensador com a serpentina na água e a torre de resfriamento.
 *
 * A brasa e a água são pintadas a meia força: o clarão da fornalha vem por cima, na tela (`pixi/maquinas/luzesDaMaquina.ts`). Quando o
 * mestre a apaga na ficha, o clarão some e a boca é pintada fria (`apagada`).
 */
import { ACO, naRepeticao, sorteado, tinta, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import type { ContextoDoMovel } from '../contexto'
import { anel, barra, cadeia, caixa, elipse, poligono, uniao, type Ponto } from '../formas'
import {
  AGUA_VIVA, CARVAO, FULIGEM, juntos, naCupula, naMedida, noTubo, porCanoFino, porCinta, porCorpoDeitado, porFornalha, porManometro, porOleo, porRachadura, porRebites, porRegistro, porSombraEmCima, rebitarCaixa, rebitesEmRoda, usoDe,
  type Desenho, type Estado, type VersoesDaMaquina,
} from './apoio'

/** Os pedaços de carvão espalhados num canto: cada um com o tamanho e o giro dele. */
export function porCarvao(o: Obra, onde: readonly (readonly [number, number, number])[], n: number, z = 0): void {
  for (const [i, [x, y, r]] of onde.entries()) {
    const lados = Array.from({ length: 6 }, (_, k): Ponto => { const a = (k * Math.PI) / 3 + sorteado(n + i); const raio = r * (0.76 + 0.34 * sorteado(n * 3 + i * 7 + k)); return [Math.cos(a) * raio, Math.sin(a) * raio] })
    o.em(x, y).bloco(poligono(lados), z, z + r, CARVAO, n + i, { camada: 2, bisel: r * 0.5, contorno: 0.5, pincel: (px, py, s, _z, topo) => { if (topo && px + py * 0.7 < -r * 0.3) s[3] += 0.2 } })
  }
}

/** A chaminé vista de cima: o tubo, a boca funda e o aro. */
function porChamine(o: Obra, x: number, y: number, r: number, [z0, z1]: Ponto, m: ContextoDoMovel['m'], n: number, camada = 6): void {
  o.sombra(elipse(x, y, r, r), z1 * 0.8, 0.2, true)
  porSombraEmCima(o, uniao(elipse(x + 5, y + 6, r, r), elipse(x + 10, y + 12, r, r)), z0 + 6, n + 3, camada)
  o.bloco(elipse(x, y, r, r), z0, z1, m.corpo, n, { camada, bisel: 1.6, contorno: 0.5, metal: 0.24 })
  o.bloco(anel(x, y, r + 1.6, r + 1.6, r - 3, r - 3), z1 - 3, z1 + 1, m.friso, n + 1, { camada, bisel: 1.4, contorno: 0.5, metal: 0.4 })
  o.chapa(elipse(x, y, r - 3.4, r - 3.4), z1 + 1.2, FULIGEM, n + 2, { camada, contorno: 0.5, pincel: (px, py, s) => { s[3] -= 0.12 - (0.14 * (px - x + py - y)) / r } })
}

// ---------- a caldeira de fornalha ----------

const CALDEIRA = naMedida(4, 2.4)
const CHAMINE: Ponto = [-34, 0]

const caldeiraQueEsta = (estado: Estado): Desenho => (o, a, _b, { m, apagada }) => {
  const [uso, acesa] = [usoDe(estado, 71), estado !== 'quebrada' && apagada !== true]
  const [de, ate]: readonly [Ponto, Ponto] = [[-52, 0], [74, 0]]
  o.sombra(caixa(-106, -50, 96, 50, 14), 44)
  // Os três berços em que o corpo descansa.
  for (const [i, x] of [-20, 26, 70].entries()) o.bloco(caixa(x - 6, -56, x + 6, 56, 3), 0, 12, m.corpo, 2 + i, { camada: 1, bisel: 1.6, contorno: 0.5, metal: 0.2 })
  porCorpoDeitado(o, de, ate, 48, [6, 56], m.corpo, 6, { camada: 3, bojo: 0.42, mais: uso })
  for (const [i, u] of [0.16, 0.42, 0.68, 0.94].entries()) porCinta(o, de, ate, u, 48, 56, m.friso, 10 + i * 3, 6, 4)
  // A caixa de fogo na ponta: a chapa grossa, a boca acesa virada para quem põe o carvão.
  o.bloco(caixa(-108, -52, -58, 52, 6), 0, 50, m.corpo, 24, { camada: 4, bisel: 3, contorno: 0.52, metal: 0.22, pincel: uso })
  rebitarCaixa(o, [-103, -47, -63, 47], 50, 13, m.friso, 26, 4)
  porFornalha(o, -84, 0, [12, 24], 50, m.friso, 30, { acesa, camada: 5 })
  porCarvao(o, [[-106, 58, 4], [-97, 61, 5.4], [-87, 59, 3.6], [-78, 62, 4.6]], 40)
  porChamine(o, ...CHAMINE, 15, [50, 84], m, 46)
  // O domo do vapor, o cano que sai dele, o manômetro e o registro.
  porCanoFino(o, [[14, 0], [Math.max(108, a - 2), 0]], 7, 56, m.canos, 50, { camada: 5 })
  porSombraEmCima(o, elipse(19, 6, 19, 19), 56, 53, 5)
  o.bloco(elipse(14, 0, 19, 19), 52, 70, m.friso, 54, { camada: 6, bisel: 2.6, contorno: 0.52, metal: 0.4, pincel: naCupula(14, 0, 19, 19) })
  porRebites(o, rebitesEmRoda(14, 0, 16.4, 12, 1.1), 70, m.corpo, 56, 6)
  porManometro(o, 48, -22, 11, 58, 58, acesa ? -0.8 : -2.5)
  porRegistro(o, 48, 22, 12, 62, 62)
  if (estado !== 'nova') porOleo(o, 30, 58, 13, 66)
}

export const caldeiraDeFornalha: VersoesDaMaquina = {
  acesa: CALDEIRA.versao(caldeiraQueEsta('nova'), { vapor: { x: CHAMINE[0], y: CHAMINE[1], fumaca: true } }),
  gasta: CALDEIRA.versao(caldeiraQueEsta('gasta'), { vapor: { x: CHAMINE[0], y: CHAMINE[1], fumaca: true } }),
  rachada: CALDEIRA.versao((o, a, b, c) => {
    caldeiraQueEsta('quebrada')(o, a, b, c)
    porRachadura(o, [[58, -40], [66, -28], [60, -16], [72, -4], [66, 10], [78, 24]], 58, 70, { r: 2.4, camada: 7 })
    porRachadura(o, [[66, 10], [58, 18], [60, 28]], 58, 72, { r: 1.6, camada: 7 })
  }, { vapor: { x: 67, y: 0 } }),
}

// ---------- o tanque de vapor ----------

const TANQUE = naMedida(3, 1.4)
const tanqueDeitado = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const [de, ate]: readonly [Ponto, Ponto] = [[-52, 0], [52, 0]]
  o.sombra(caixa(-76, -30, 76, 30, 16), 32)
  for (const [i, x] of [-34, 34].entries()) o.bloco(caixa(x - 6, -37, x + 6, 37, 2.4), 0, 10, m.friso, 2 + i, { camada: 1, bisel: 1.4, contorno: 0.48, metal: 0.24 })
  porCorpoDeitado(o, de, ate, 32, [5, 40], m.corpo, 4, { camada: 2, bojo: 0.7, mais: usoDe(estado, 81) })
  for (const [i, u] of [0.04, 0.5, 0.96].entries()) porCinta(o, de, ate, u, 32, 40, m.friso, 8 + i * 3, 5, 3)
  // A escotilha aparafusada, o manômetro e o registro.
  o.bloco(elipse(-26, 0, 14, 14), 40, 45, m.friso, 18, { camada: 4, bisel: 2, contorno: 0.52, metal: 0.36, pincel: naCupula(-26, 0, 14, 14) })
  porRebites(o, rebitesEmRoda(-26, 0, 11.2, 8, 1.3), 45, m.corpo, 20, 4)
  porManometro(o, 18, -14, 9, 43, 22, estado === 'nova' ? -0.9 : -2.5)
  porCanoFino(o, [[26, 14], [26, 37]], 4.6, 36, m.canos, 26, { camada: 4 })
  porRegistro(o, 26, 14, 9, 46, 30)
}
const EM_PE = naMedida(1.6, 1.6)
const tanqueEmPe: Desenho = (o, _a, _b, { m }) => {
  o.sombra(elipse(0, 0, 37, 37), 54)
  for (let i = 0; i < 4; i += 1) { const ang = Math.PI / 4 + (i * Math.PI) / 2; o.bloco(elipse(Math.cos(ang) * 38, Math.sin(ang) * 38, 5.6, 5.6), 0, 6, m.friso, 2 + i, { camada: 1, bisel: 1.6, contorno: 0.48, metal: 0.34 }) }
  o.bloco(elipse(0, 0, 37, 37), 4, 66, m.corpo, 8, { camada: 2, bisel: 2, contorno: 0.52, metal: 0.2, pincel: naCupula(0, 0, 38, 38) })
  o.bloco(anel(0, 0, 37.6, 37.6, 32.6, 32.6), 66, 68, m.friso, 10, { camada: 3, bisel: 1.4, contorno: 0.46, metal: 0.4 })
  porRebites(o, rebitesEmRoda(0, 0, 35, 16, 1.2), 68, m.corpo, 12, 3)
  porCanoFino(o, [[0, 0], [0, 43]], 6, 66, m.canos, 14, { camada: 4 })
  o.bloco(elipse(0, 0, 10, 10), 66, 76, m.friso, 18, { camada: 5, bisel: 2, contorno: 0.5, metal: 0.4, pincel: naCupula(0, 0, 10, 10) })
  porManometro(o, 17, -12, 8.4, 70, 20, -0.9)
  porRegistro(o, -16, -13, 8.6, 74, 24)
}

export const tanqueDeVapor: VersoesDaMaquina = {
  deitado: TANQUE.versao(tanqueDeitado('nova')),
  emPe: EM_PE.versao(tanqueEmPe),
  gasto: TANQUE.versao(tanqueDeitado('gasta')),
  furado: TANQUE.versao((o, a, b, c) => {
    tanqueDeitado('quebrada')(o, a, b, c)
    porRachadura(o, [[-8, -26], [-2, -16], [-8, -6], [2, 4], [-4, 14]], 42, 40, { r: 2, camada: 5 })
  }, { vapor: { x: -3, y: -6 } }),
}

// ---------- o condensador ----------

const CONDENSADOR = naMedida(3, 1.6)
/** A serpentina: seis voltas de cobre de um lado ao outro do banho. */
const SERPENTINA: readonly Ponto[] = Array.from({ length: 12 }, (_, i): Ponto => [-56 + Math.floor(i / 2) * 22, (Math.floor((i + 1) / 2) % 2 === 0 ? -1 : 1) * 21])

const banhoDoCondensador = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const seco = estado === 'quebrada'
  o.sombra(caixa(-80, -42, 80, 42, 5), 22)
  o.bloco(caixa(-80, -42, 80, 42, 5), 0, 20, m.corpo, 2, { camada: 1, bisel: 2.4, contorno: 0.52, metal: 0.22, pincel: usoDe(estado, 91) })
  rebitarCaixa(o, [-75, -37, 75, 37], 20, 15, m.friso, 4, 2)
  o.chapa(caixa(-69, -31, 69, 31, 3), 20.6, seco ? FULIGEM : AGUA_VIVA, 8, {
    camada: 2, contorno: 0.56,
    pincel: (x, y, s) => {
      if (seco) return
      const onda = Math.sin(x * 0.11 + Math.sin(y * 0.16) * 1.6) * Math.cos(y * 0.13 - x * 0.03)
      s[3] += 0.1 * onda - 0.14 * dentro(4 - (31 - Math.abs(y)), 5)
      if (onda > 0.72) s[3] += 0.12
    },
  })
  const serpentina = seco ? SERPENTINA.slice(0, 7) : SERPENTINA
  if (!seco) o.chapa(cadeia(SERPENTINA.map(([x, y]): Ponto => [x + 2.4, y + 3]), 5), 21, [0x2e, 0x6a, 0x78], 10, { camada: 2, alfa: 0.4, contorno: 0, suave: 1.6 })
  o.bloco(cadeia(serpentina, 4.8), 21, 27, m.canos, 12, { camada: 3, bisel: 0.7, contorno: 0.48, pincel: noTubo(serpentina, 4.8, usoDe(estado, 93), 0.58, 46) })
  // A entrada do vapor num canto e a saída da água no outro.
  porCanoFino(o, [[-56, -21], [-56, -43]], 5.4, 22, m.friso, 16, { camada: 4 })
  porCanoFino(o, [[54, seco ? 26 : -21], [54, seco ? 43 : -43]], 5.4, 22, m.friso, 20, { camada: 4 })
  porManometro(o, 74, 20, 8.4, 24, 26, estado === 'nova' ? -0.8 : -2.4)
}

export const condensador: VersoesDaMaquina = {
  novo: CONDENSADOR.versao(banhoDoCondensador('nova'), { vapor: { x: 10, y: 0 } }),
  gasto: CONDENSADOR.versao(banhoDoCondensador('gasta'), { vapor: { x: 10, y: 0 } }),
  seco: CONDENSADOR.versao((o, a, b, c) => {
    banhoDoCondensador('quebrada')(o, a, b, c)
    o.em(34, 6, 0.6).bloco(cadeia([[-16, -9], [-6, 8], [14, 4]], 4.8), 21, 27, c.m.canos, 30, { camada: 3, bisel: 0.8, contorno: 0.5, pincel: noTubo([[-16, -9], [-6, 8], [14, 4]], 4.8) })
  }),
}

// ---------- a torre de resfriamento ----------

const TORRE = naMedida(5, 5)
const [PE_DA_TORRE, CINTURA, BOCA] = [134, 104, 92]

const torreQue = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const uso = usoDe(estado, 101)
  o.sombra(elipse(0, 0, PE_DA_TORRE, PE_DA_TORRE), 60, 0.22)
  // A saia: a parede que sobe estreitando, vista de fora, com as nervuras de cima a baixo.
  o.bloco(elipse(0, 0, PE_DA_TORRE, PE_DA_TORRE), 0, 8, m.corpo, 2, { camada: 1, bisel: 3, contorno: 0.52, metal: 0.2, pincel: uso })
  porRebites(o, rebitesEmRoda(0, 0, PE_DA_TORRE - 7, 48, 1.9), 8, m.friso, 4, 1)
  for (const [i, r] of [126, 119, 112, CINTURA].entries()) {
    o.bloco(elipse(0, 0, r, r), 8 + i * 16, 24 + i * 16, m.corpo, 6 + i, {
      camada: 2 + i, bisel: 1.4, contorno: 0.36, metal: 0.2,
      pincel: juntos((x, y, s, _z, topo) => {
        const nervura = naRepeticao(Math.atan2(y, x) / (Math.PI / 20), 1) - 0.5
        s[3] -= (topo ? (0.26 * (x + y)) / PE_DA_TORRE : 0) + 0.3 * dentro(Math.abs(nervura) * 16 - 1.1, 1)
      }, uso),
    })
  }
  for (const [i, [r, z]] of ([[127, 24], [113, 56]] as const).entries()) o.bloco(anel(0, 0, r, r, r - 4, r - 4), z, z + 2, m.friso, 14 + i, { camada: 3 + i * 2, bisel: 1.2, contorno: 0.44, metal: 0.4 })
  // A boca: o aro largo, o fundo escuro com as telhas de gotejar e o brilho da água lá embaixo.
  o.bloco(anel(0, 0, CINTURA, CINTURA, BOCA - 6, BOCA - 6), 72, 80, m.friso, 20, { camada: 7, bisel: 3, contorno: 0.54, metal: 0.36, pincel: juntos((x, y, s, _z, topo) => { if (topo) s[3] -= (0.2 * (x + y)) / CINTURA }, uso) })
  porRebites(o, rebitesEmRoda(0, 0, 95, 30, 2), 80, m.corpo, 22, 7)
  o.chapa(elipse(0, 0, BOCA - 6, BOCA - 6), 80.4, [0x2f, 0x42, 0x4a], 24, {
    camada: 7, contorno: 0.6,
    pincel: (x, y, s) => {
      const r = Math.hypot(x, y)
      puxar(s, AGUA_VIVA, 0.46 * Math.max(0, 1 - r / 74))
      if (naRepeticao(x + 200, 11) < 2.6) tinta(s, [0x3c, 0x40, 0x46])
      if (naRepeticao(y + 200, 34) < 3.4) tinta(s, [0x4a, 0x4e, 0x54])
      // A sombra da beira cai para dentro, do lado da luz.
      s[3] -= 0.34 * dentro(r - 78 - (x + y) * 0.12 < 0 ? 4 : -4, 8) + (0.1 * (x + y)) / BOCA
    },
  })
  // O encanamento que sobe pela saia, e a escada de ferro do outro lado.
  for (const [i, ang] of [0.5, 2.55].entries()) {
    const [co, si] = [Math.cos(ang), Math.sin(ang)]
    porCanoFino(o, [[co * 138, si * 138], [co * 100, si * 100]], 6.4, 78, m.canos, 30 + i * 4, { camada: 8 })
  }
  const q = o.em(0, 0, -2.2)
  q.bloco(uniao(barra(98, -5, 134, -5, 2.2), barra(98, 5, 134, 5, 2.2)), 74, 78, ACO, 40, { camada: 8, bisel: 0.8, contorno: 0.46, metal: 0.3 })
  for (let i = 0; i < 6; i += 1) q.bloco(barra(101 + i * 6, -5, 101 + i * 6, 5, 1.8), 75, 79, ACO, 41, { camada: 8, bisel: 0.6, contorno: 0.42, metal: 0.3 })
}

export const torreDeResfriamento: VersoesDaMaquina = {
  nova: TORRE.versao(torreQue('nova'), { vapor: { x: 0, y: 0 } }),
  gasta: TORRE.versao(torreQue('gasta'), { vapor: { x: 0, y: 0 } }),
  quebrada: TORRE.versao((o, a, b, c) => {
    torreQue('quebrada')(o, a, b, c)
    // O rombo na boca, com os pedaços da chapa caídos ao pé.
    o.chapa(poligono([[62, 88], [70, 74], [80, 78], [92, 64], [108, 78], [98, 92], [84, 106], [74, 98]]), 82, FULIGEM, 50, { camada: 9, contorno: 0.56 })
    porRachadura(o, [[62, 88], [44, 92], [38, 104], [22, 112]], 82, 52, { r: 2.2, camada: 9 })
    porRachadura(o, [[92, 64], [106, 50], [104, 36]], 82, 54, { r: 2.2, camada: 9 })
    for (const [i, [x, y, ang]] of ([[118, 118, 0.4], [96, 130, 2]] as const).entries()) o.em(x, y, ang).bloco(poligono([[-15, -7], [8, -10], [16, 2], [4, 10], [-12, 7]]), 0, 4, c.m.corpo, 56 + i, { camada: 9, bisel: 1.6, contorno: 0.52, metal: 0.24, pincel: usoDe('quebrada', 5 + i) })
  }),
}

