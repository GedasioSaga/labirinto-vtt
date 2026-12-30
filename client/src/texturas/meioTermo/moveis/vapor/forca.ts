/**
 * AS MÁQUINAS QUE FAZEM FORÇA, vistas de cima (29/12/2026, o céu steampunk): o motor a vapor com o volante deitado, a biela e a cruzeta, a
 * turbina de pás, o gerador de bobinas de cobre, o compressor de ar, a prensa de parafuso, os pistões em fila e o ventilador de chão.
 *
 * O volante é deitado porque de cima só assim a volta se percebe. A nova e a gasta andam; a quebrada fica parada, com o estrago à vista.
 */
import { ACO, naRepeticao, tinta, type Obra } from '../apoioDaLoja'
import { COBRE, dentro } from '../apoioDaTransmissao'
import type { MateriaisDoMovel } from '../contexto'
import { anel, barra, caixa, capsula, elipse, elipseGirada, menos, poligono, uniao, type Forma, type Ponto } from '../formas'
import {
  BRASA_CLARA, FULIGEM, juntos, naCupula, naMedida, noTubo, porCanoFino, porCinta, porCorpoDeitado, porEstrado, porManometro, porOleo, porRachadura, porRebites, rebitesEmRoda, rebitesNaReta, usoDe,
  type Desenho, type Estado, type VersoesDaMaquina,
} from './apoio'

const CIRCULO = 2 * Math.PI
const raiosEm = (quantos: number, r0: number, r1: number, larga: number, giro = 0): Forma => {
  const um = (i: number): Forma => { const a = giro + (i * CIRCULO) / quantos; return barra(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, larga) }
  return Array.from({ length: quantos - 1 }, (_, i) => um(i + 1)).reduce(uniao, um(0))
}

/** Um volante de máquina, deitado: o aro largo com o friso, os raios e o cubo. */
function porVolanteDeMaquina(o: Obra, r: number, z: number, m: MateriaisDoMovel, n: number, { raios = 6, camada = 4, aro = 9, estado = 'nova' }: { raios?: number; camada?: number; aro?: number; estado?: Estado } = {}): void {
  const uso = usoDe(estado, n)
  o.bloco(raiosEm(raios, 3, r - aro + 1, Math.max(3, r * 0.11)), z, z + 3, m.corpo, n, { camada, bisel: 1.2, contorno: 0.46, metal: 0.2, pincel: uso })
  o.bloco(anel(0, 0, r, r, r - aro, r - aro), z, z + 6, m.corpo, n + 1, { camada, bisel: 1.8, contorno: 0.5, metal: 0.24, pincel: juntos((x, y, s, _z, topo) => { if (topo) s[3] -= (0.16 * (x + y)) / r }, uso) })
  o.bloco(anel(0, 0, r - aro * 0.3, r - aro * 0.3, r - aro * 0.62, r - aro * 0.62), z + 6, z + 7, m.friso, n + 2, { camada, bisel: 0.7, contorno: 0.34, metal: 0.4 })
  o.bloco(elipse(0, 0, r * 0.2, r * 0.2), z, z + 8, m.friso, n + 3, { camada, bisel: 1.6, contorno: 0.48, metal: 0.36, pincel: naCupula(0, 0, r * 0.2, r * 0.2, undefined, 0.4) })
  o.chapa(elipse(0, 0, r * 0.07, r * 0.07), z + 8.2, FULIGEM, n + 4, { camada, contorno: 0.3 })
}

// ---------- o motor a vapor ----------

const MOTOR = naMedida(3.6, 2)
/** O eixo do volante, o raio do pino e o comprimento da haste: a cruzeta vai de -6 a 38, e a vareta dela nunca sai de dentro do cilindro. */
const EIXO_DO_MOTOR: Ponto = [-46, 0]
const [PINO, HASTE] = [22, 62]
const VOLTA_DO_MOTOR = 4.2
const FIM_DA_HASTE = EIXO_DO_MOTOR[0] + PINO + HASTE

const chaoDoMotor = (estado: Estado): Desenho => (o, a, b, { m }) => {
  porEstrado(o, a, b, m.corpo, 1)
  if (estado !== 'nova') porOleo(o, -20, 40, 15, 12)
  o.sombra(elipse(...EIXO_DO_MOTOR, 46, 46), 16, 0.26, true)
  o.bloco(elipse(...EIXO_DO_MOTOR, 14, 14), 5, 11, m.corpo, 14, { camada: 2, bisel: 1.6, contorno: 0.46 })
  // As duas guias por onde a cruzeta corre, e o berço do cilindro.
  for (const [i, y] of [-12.5, 12.5].entries()) o.bloco(caixa(-16, y - 2.6, 52, y + 2.6, 1.4), 5, 12, m.friso, 16 + i, { camada: 2, bisel: 1.2, contorno: 0.46, metal: 0.34 })
  for (const [i, x] of [56, 88].entries()) o.bloco(caixa(x - 5, -26, x + 5, 26, 2), 5, 10, m.corpo, 20 + i, { camada: 2, bisel: 1.2, contorno: 0.46 })
  o.sombra(caixa(48, -22, 96, 22, 6), 30, 0.22, true)
}

const volanteDoMotor = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const q = o.em(...EIXO_DO_MOTOR)
  porVolanteDeMaquina(q, 46, 12, m, 24, { estado })
  // O disco do pino, por cima do cubo.
  q.bloco(uniao(capsula(0, 0, PINO, 0, 7), elipse(0, 0, 12, 12)), 20, 24, m.corpo, 30, { camada: 5, bisel: 1.4, contorno: 0.48, metal: 0.26 })
  q.bloco(elipse(PINO, 0, 4.4, 4.4), 24, 30, m.friso, 32, { camada: 5, bisel: 1.4, contorno: 0.46, metal: 0.4 })
}

/** A haste, do pino (0, 0) à ponta: os dois olhais e o corpo que afina no meio. */
function porHaste(o: Obra, ate: number, m: MateriaisDoMovel): void {
  const corpo = poligono([[0, -4.4], [ate / 2, -2.8], [ate, -3.8], [ate, 3.8], [ate / 2, 2.8], [0, 4.4]])
  o.bloco(uniao(corpo, elipse(0, 0, 7.2, 7.2)), 26, 31, m.friso, 34, { camada: 6, bisel: 1.3, contorno: 0.5, metal: 0.38, pincel: (_x, y, s, _z, topo) => { if (topo) s[3] -= 0.16 * dentro(Math.abs(y) - 1, 0.8) } })
  o.bloco(elipse(0, 0, 3.4, 3.4), 31, 33, ACO, 36, { camada: 6, bisel: 1, contorno: 0.44, metal: 0.4 })
}

const hasteDoMotor: Desenho = (o, _a, _b, { m }) => porHaste(o.em(EIXO_DO_MOTOR[0] + PINO, 0), HASTE, m)
const cruzetaDoMotor: Desenho = (o, _a, _b, { m }) => {
  o.bloco(caixa(FIM_DA_HASTE, -2.6, FIM_DA_HASTE + 58, 2.6, 1), 24, 28, ACO, 38, { camada: 6, bisel: 1, contorno: 0.44, metal: 0.4, pincel: noTubo([[FIM_DA_HASTE, 0], [FIM_DA_HASTE + 58, 0]], 2.6) })
  o.bloco(caixa(FIM_DA_HASTE - 7, -14, FIM_DA_HASTE + 7, 14, 3), 26, 33, m.friso, 40, { camada: 7, bisel: 1.8, contorno: 0.5, metal: 0.36 })
  o.bloco(elipse(FIM_DA_HASTE, 0, 4.2, 4.2), 33, 35, ACO, 42, { camada: 7, bisel: 1.2, contorno: 0.46, metal: 0.4 })
}

const cilindroDoMotor = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const [de, ate]: readonly [Ponto, Ponto] = [[50, 0], [95, 0]]
  porCorpoDeitado(o, de, ate, 21, [12, 36], m.corpo, 44, { camada: 8, mais: usoDe(estado, 5) })
  for (const [i, u] of [0.07, 0.5, 0.93].entries()) porCinta(o, de, ate, u, 21, 36, m.friso, 48 + i * 3, 5, 8)
  // A caixa das válvulas ao lado, com o cano que a alimenta e o escape de onde sai o bafo.
  o.bloco(caixa(56, -44, 90, -24, 3), 10, 32, m.friso, 58, { camada: 8, bisel: 2, contorno: 0.48, metal: 0.3, pincel: usoDe(estado, 7) })
  porRebites(o, rebitesNaReta([60, -40], [86, -40], 5, 1), 32, m.friso, 60, 8)
  porCanoFino(o, [[73, -34], [73, -52]], 5, 30, m.friso, 62, { camada: 8 })
  porManometro(o, 73, 12, 9, 39, 66, estado === 'nova' ? -0.9 : -2.4, 9)
  if (estado === 'quebrada') porRachadura(o, [[58, -8], [64, 0], [61, 6], [68, 16]], 38, 70, { camada: 9 })
}

const partesDoMotor = (estado: Estado) => [
  { desenhar: volanteDoMotor(estado), animacao: MOTOR.gira(...EIXO_DO_MOTOR, VOLTA_DO_MOTOR) },
  { desenhar: hasteDoMotor, animacao: MOTOR.biela(EIXO_DO_MOTOR, PINO, HASTE, VOLTA_DO_MOTOR, 'haste') },
  { desenhar: cruzetaDoMotor, animacao: MOTOR.biela(EIXO_DO_MOTOR, PINO, HASTE, VOLTA_DO_MOTOR, 'cruzeta') },
  { desenhar: cilindroDoMotor(estado), animacao: MOTOR.anda(0, 0, VOLTA_DO_MOTOR) },
]

/** A haste partida: um toco no pino e o outro pedaço caído no estrado. */
const motorQuebrado: Desenho = (o, a, b, c) => {
  chaoDoMotor('quebrada')(o, a, b, c)
  volanteDoMotor('quebrada')(o, a, b, c)
  porHaste(o.em(EIXO_DO_MOTOR[0] + PINO, 0, 0.5), 24, c.m)
  o.em(6, 36, -0.34).bloco(poligono([[-22, -3], [-15, -4.4], [18, -3], [22, 0], [18, 3], [-17, 3.6], [-24, 1]]), 6, 10, c.m.friso, 72, { camada: 3, bisel: 1.2, contorno: 0.5, metal: 0.34 })
  cruzetaDoMotor(o.em(-20, 0), a, b, c)
  cilindroDoMotor('quebrada')(o, a, b, c)
}

export const motorAVapor: VersoesDaMaquina = {
  girando: MOTOR.versao(chaoDoMotor('nova'), { pecas: partesDoMotor('nova'), vapor: { x: 73, y: -50 } }),
  gasto: MOTOR.versao(chaoDoMotor('gasta'), { pecas: partesDoMotor('gasta'), vapor: { x: 73, y: -50 } }),
  quebrado: MOTOR.versao(motorQuebrado),
}

// ---------- a turbina ----------

const TURBINA = naMedida(2.6, 2.6)

const cascoDaTurbina = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const uso = usoDe(estado, 21)
  o.sombra(elipse(0, 0, 66, 66), 24)
  // A voluta: o vapor entra pelo cano do canto e dá a volta no casco.
  porCanoFino(o, [[34, 56], [71, 56]], 11, 6, m.friso, 2, { camada: 1 })
  o.bloco(elipse(0, 0, 67, 67), 0, 12, m.corpo, 6, { camada: 2, bisel: 2.4, contorno: 0.5, metal: 0.2, pincel: uso })
  porRebites(o, rebitesEmRoda(0, 0, 62.6, 24, 1.6), 12, m.friso, 8, 2)
  o.bloco(anel(0, 0, 57, 57, 45, 45), 12, 26, m.corpo, 10, { camada: 3, bisel: 2.6, contorno: 0.52, metal: 0.24, pincel: juntos((x, y, s, _z, topo) => { if (topo) s[3] -= (0.2 * (x + y)) / 57 }, uso) })
  o.bloco(anel(0, 0, 53, 53, 49, 49), 26, 28, m.friso, 12, { camada: 3, bisel: 1.2, contorno: 0.42, metal: 0.42 })
  o.chapa(elipse(0, 0, 45, 45), 12.4, FULIGEM, 14, { camada: 3, contorno: 0.5 })
  if (estado !== 'nova') porOleo(o, -50, 58, 14, 16)
}

/** As pás viradas, a coroa de fora e o cubo em ponta. */
const rotorDaTurbina = (faltam: readonly number[] = []): Desenho => (o, _a, _b, { m }) => {
  const PAS = 18
  o.bloco(elipse(0, 0, 43.5, 43.5), 15, 18, ACO, 18, {
    camada: 4, contorno: 0.4, metal: 0.3, bisel: 0.8,
    pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      const r = Math.hypot(x, y)
      const volta = ((Math.atan2(y, x) / CIRCULO + 1) * PAS + r * 0.036) % PAS
      const t = volta - Math.floor(volta)
      if (r < 39 && (t < 0.14 || faltam.includes(Math.floor(volta)))) { tinta(s, FULIGEM); s[3] = Math.min(s[3], 0.9); return }
      s[3] += r < 39 ? 0.2 - 0.52 * t : -0.12
    },
  })
  o.bloco(anel(0, 0, 43.5, 43.5, 39.4, 39.4), 18, 20, m.friso, 20, { camada: 4, bisel: 1, contorno: 0.44, metal: 0.4 })
  o.bloco(elipse(0, 0, 15, 15), 18, 24, m.friso, 22, { camada: 5, bisel: 2, contorno: 0.5, metal: 0.4, pincel: naCupula(0, 0, 15, 15) })
  porRebites(o, rebitesEmRoda(0, 0, 11, 6, 1.3), 24, m.corpo, 24, 5)
  o.bloco(elipse(0, 0, 5, 5), 24, 30, m.corpo, 26, { camada: 5, bisel: 1.8, contorno: 0.46, metal: 0.3 })
}

const turbinaQue = (estado: Estado) => TURBINA.versao(cascoDaTurbina(estado), { pecas: [{ desenhar: rotorDaTurbina(), animacao: TURBINA.gira(0, 0, estado === 'nova' ? 2.6 : 4) }], vapor: { x: 52, y: 40 } })

export const turbinaAVapor: VersoesDaMaquina = {
  girando: turbinaQue('nova'),
  gasta: turbinaQue('gasta'),
  quebrada: TURBINA.versao((o, a, b, c) => {
    cascoDaTurbina('quebrada')(o, a, b, c)
    rotorDaTurbina([2, 3, 4, 10, 11])(o, a, b, c)
    porRachadura(o, [[-62, -22], [-54, -18], [-50, -26], [-44, -16]], 28, 30)
    for (const [i, [x, y, ang]] of ([[58, -52, 0.5], [-60, 50, 2.2]] as const).entries()) o.em(x, y, ang).bloco(poligono([[-13, -3], [12, -5], [13, 2], [-10, 4]]), 0, 3, ACO, 34 + i, { camada: 5, bisel: 1, contorno: 0.48, metal: 0.36 })
  }),
}

// ---------- o gerador ----------

const GERADOR = naMedida(2.4, 1.8)
/** Uma bobina: o carretel de cobre enrolado, com as duas abas. */
function porBobina(o: Obra, x: number, y: number, ang: number, [mx, my]: Ponto, z: number, n: number, m: MateriaisDoMovel, queimada = false): void {
  const q = o.em(x, y, ang)
  q.bloco(caixa(-mx, -my, mx, my, 2), z, z + 9, queimada ? FULIGEM : m.bobina, n, {
    camada: 4, bisel: 2, contorno: 0.48, metal: 0.3,
    pincel: noTubo([[-mx, 0], [mx, 0]], my + 1, (px, _py, s, _z, topo) => { if (topo && naRepeticao(px, 2.4) < 0.7) s[3] -= 0.26 }, 0.42, 34),
  })
  for (const lado of [-1, 1]) q.bloco(caixa(lado * mx - 1.4, -my - 1.6, lado * mx + 1.4, my + 1.6, 0.8), z, z + 10.4, m.corpo, n + 1, { camada: 4, bisel: 0.8, contorno: 0.44 })
}

const estatorDoGerador = (estado: Estado): Desenho => (o, a, b, { m }) => {
  const uso = usoDe(estado, 31)
  porEstrado(o, a, b, m.corpo, 1)
  o.sombra(elipse(-14, 0, 46, 44), 20, 0.24, true)
  o.bloco(anel(-14, 0, 45, 45, 31, 31), 5, 14, m.corpo, 4, { camada: 3, bisel: 2, contorno: 0.5, metal: 0.22, pincel: uso })
  o.chapa(elipse(-14, 0, 31, 31), 5.6, FULIGEM, 6, { camada: 3, contorno: 0.46 })
  for (let i = 0; i < 8; i += 1) {
    const ang = (i + 0.5) * (Math.PI / 4)
    porBobina(o, -14 + Math.cos(ang) * 38, Math.sin(ang) * 38, ang + Math.PI / 2, [9.4, 6], 12, 10 + i * 3, m, estado === 'quebrada' && i > 5)
  }
  // Os dois polos com o borne de latão e os cabos que levam a corrente.
  o.bloco(caixa(38, -30, 58, 30, 3), 5, 14, m.corpo, 40, { camada: 3, bisel: 1.6, contorno: 0.48, pincel: uso })
  for (const [i, y] of [-18, 18].entries()) {
    porCanoFino(o, [[48, y], [30, y * 1.5]], 2, 14, COBRE, 42 + i * 3, { camada: 4, flanges: false })
    o.bloco(elipse(48, y, 6.4, 6.4), 14, 22, m.friso, 50 + i, { camada: 5, bisel: 2, contorno: 0.5, metal: 0.4, pincel: naCupula(48, y, 6.4, 6.4) })
  }
  porManometro(o, 48, 0, 8, 17, 54, estado === 'nova' ? -0.7 : -2.6, 5)
}

const rotorDoGerador: Desenho = (o, _a, _b, { m }) => {
  const q = o.em(-14, 0)
  q.bloco(elipse(0, 0, 27, 27), 9, 14, m.corpo, 56, { camada: 5, bisel: 1.8, contorno: 0.5, metal: 0.24 })
  for (let i = 0; i < 4; i += 1) q.em(0, 0, (i * Math.PI) / 2).bloco(caixa(9, -7, 24, 7, 2.4), 14, 19, m.bobina, 58 + i, { camada: 5, bisel: 1.8, contorno: 0.48, metal: 0.34, pincel: (_x, y, s, _z, topo) => { if (topo && naRepeticao(y, 2.6) < 0.7) s[3] -= 0.24 } })
  q.bloco(anel(0, 0, 27, 27, 24.4, 24.4), 14, 16, m.friso, 64, { camada: 5, bisel: 0.9, contorno: 0.42, metal: 0.4 })
  q.bloco(elipse(0, 0, 8, 8), 14, 24, m.friso, 66, { camada: 6, bisel: 2, contorno: 0.5, metal: 0.4, pincel: naCupula(0, 0, 8, 8) })
  q.chapa(uniao(barra(-4, 0, 4, 0, 1.4), barra(0, -4, 0, 4, 1.4)), 24.3, FULIGEM, 68, { camada: 6, contorno: 0.2 })
}

const geradorQue = (estado: Estado) => GERADOR.versao(estatorDoGerador(estado), { pecas: [{ desenhar: rotorDoGerador, animacao: GERADOR.gira(-14, 0, estado === 'nova' ? 3 : 5) }] })

export const geradorDeCobre: VersoesDaMaquina = {
  girando: geradorQue('nova'),
  gasto: geradorQue('gasta'),
  queimado: GERADOR.versao((o, a, b, c) => {
    estatorDoGerador('quebrada')(o, a, b, c)
    rotorDoGerador(o, a, b, c)
    o.chapa(elipseGirada(18, -26, 20, 15, 0.6), 24, FULIGEM, 70, { camada: 7, alfa: 0.34, contorno: 0, suave: 4 })
  }),
}

// ---------- o compressor ----------

const COMPRESSOR = naMedida(2.2, 1.4)
const RODA_DO_COMPRESSOR: Ponto = [32, -17]

const tanqueDoCompressor = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  const [de, ate]: readonly [Ponto, Ponto] = [[-38, 14], [38, 14]]
  const uso = usoDe(estado, 41)
  o.sombra(caixa(-52, -6, 52, 34, 12), 26)
  for (const [i, x] of [-28, 28].entries()) o.bloco(caixa(x - 5, -8, x + 5, 37, 2), 0, 9, m.corpo, 2 + i, { camada: 1, bisel: 1.2, contorno: 0.46 })
  porCorpoDeitado(o, de, ate, 20, [5, 28], m.friso, 4, { camada: 2, bojo: 0.62, mais: uso })
  for (const [i, u] of [0.12, 0.88].entries()) porCinta(o, de, ate, u, 20, 28, m.corpo, 8 + i * 3, 5, 3)
  // A bomba de ar: o bloco de aletas em cima do tanque, e o cano de cobre que desce para ele.
  o.sombra(caixa(-40, -34, 6, -4, 3), 34, 0.22, true)
  o.bloco(caixa(-40, -36, 6, -8, 3), 10, 32, m.corpo, 16, { camada: 3, bisel: 1.6, contorno: 0.5, metal: 0.2, pincel: juntos((x, _y, s, _z, topo) => { if (topo && naRepeticao(x + 40, 5.2) < 1.5) s[3] -= 0.32 }, uso) })
  o.bloco(elipse(-17, -22, 9, 9), 32, 38, m.friso, 18, { camada: 4, bisel: 2, contorno: 0.48, metal: 0.4, pincel: naCupula(-17, -22, 9, 9) })
  porCanoFino(o, [[-36, -14], [-48, -10], [-46, 8]], 3.4, 30, m.canos, 20, { camada: 5 })
  porManometro(o, 2, 14, 9, 31, 24, estado === 'nova' ? -0.8 : -2.5, 5)
  o.bloco(caixa(4, -20, 26, -14, 2), 18, 24, ACO, 28, { camada: 3, bisel: 1.2, contorno: 0.46, metal: 0.36 })
  o.sombra(elipse(...RODA_DO_COMPRESSOR, 19, 19), 24, 0.24, true)
  if (estado === 'quebrada') porRachadura(o, [[-26, 8], [-20, 16], [-24, 22], [-16, 28]], 30, 30)
}
const rodaDoCompressor = (estado: Estado): Desenho => (o, _a, _b, { m }) => porVolanteDeMaquina(o.em(...RODA_DO_COMPRESSOR), 19.5, 24, m, 34, { raios: 5, camada: 6, aro: 5, estado })
const compressorQue = (estado: Estado) => COMPRESSOR.versao(tanqueDoCompressor(estado), { pecas: [{ desenhar: rodaDoCompressor(estado), animacao: COMPRESSOR.gira(...RODA_DO_COMPRESSOR, 2.4) }] })

export const compressorDeAr: VersoesDaMaquina = {
  ligado: compressorQue('nova'),
  gasto: compressorQue('gasta'),
  furado: COMPRESSOR.versao((o, a, b, c) => { tanqueDoCompressor('quebrada')(o, a, b, c); rodaDoCompressor('quebrada')(o, a, b, c) }, { vapor: { x: -20, y: 16 } }),
}

// ---------- a prensa ----------

const PRENSA = naMedida(2, 2)

const corpoDaPrensa = (estado: Estado): Desenho => (o, a, b, { m }) => {
  const uso = usoDe(estado, 51)
  porEstrado(o, a, b, m.corpo, 1, 7)
  o.bloco(caixa(-33, -33, 33, 33, 3), 7, 14, ACO, 4, { camada: 2, bisel: 1.6, contorno: 0.48, metal: 0.26, pincel: uso })
  // O lingote quente na mesa: aparece entre as travessas.
  if (estado !== 'quebrada') o.bloco(caixa(-25, 17, -8, 28, 2), 14, 18, BRASA_CLARA, 6, { camada: 2, bisel: 1.4, contorno: 0.44 })
  for (const [i, [x, y]] of ([[-40, -40], [40, -40], [-40, 40], [40, 40]] as const).entries()) {
    o.sombra(elipse(x, y, 8, 8), 46, 0.2)
    o.bloco(elipse(x, y, 8.5, 8.5), 7, 44, m.friso, 8 + i, { camada: 3, bisel: 2.4, contorno: 0.5, metal: 0.4, pincel: naCupula(x, y, 8.5, 8.5) })
  }
  const travessa = uniao(barra(-40, -40, 40, 40, 13), barra(-40, 40, 40, -40, 13))
  o.bloco(travessa, 38, 46, m.corpo, 16, { camada: 4, bisel: 2.2, contorno: 0.52, metal: 0.24, pincel: uso })
  // A porca de latão que prende a travessa em cada coluna.
  o.bloco(rebitesEmRoda(0, 0, 56.6, 4, 7.4, Math.PI / 4), 46, 50, m.friso, 17, { camada: 4, bisel: 2, contorno: 0.52, metal: 0.4 })
  o.chapa(rebitesEmRoda(0, 0, 56.6, 4, 2.6, Math.PI / 4), 50.2, FULIGEM, 19, { camada: 4, contorno: 0.36 })
  o.bloco(elipse(0, 0, 21, 21), 40, 54, m.corpo, 18, { camada: 5, bisel: 2.4, contorno: 0.52, metal: 0.24, pincel: uso })
  porRebites(o, rebitesEmRoda(0, 0, 17.6, 10, 1.4), 54, m.friso, 20, 5)
  porCanoFino(o, [[0, -20], [0, -54]], 5, 42, m.friso, 22, { camada: 5 })
  o.sombra(elipse(0, 0, 32, 32), 62, 0.18, true)
}
/** O volante do parafuso: os quatro braços com o peso de latão na ponta. */
const volanteDaPrensa: Desenho = (o, _a, _b, { m }) => {
  o.bloco(raiosEm(4, 4, 31, 5.4, 0.3), 58, 62, m.friso, 26, { camada: 6, bisel: 1.6, contorno: 0.5, metal: 0.36 })
  for (let i = 0; i < 4; i += 1) {
    const ang = 0.3 + (i * Math.PI) / 2
    const [x, y] = [Math.cos(ang) * 33, Math.sin(ang) * 33]
    o.bloco(elipse(x, y, 6.6, 6.6), 56, 65, m.corpo, 28 + i, { camada: 6, bisel: 2.4, contorno: 0.52, metal: 0.3, pincel: naCupula(x, y, 6.6, 6.6) })
  }
  o.bloco(elipse(0, 0, 9, 9), 58, 68, m.friso, 34, { camada: 6, bisel: 2, contorno: 0.5, metal: 0.4, pincel: naCupula(0, 0, 9, 9) })
}
const prensaQue = (estado: Estado) => PRENSA.versao(corpoDaPrensa(estado), { pecas: [{ desenhar: volanteDaPrensa, animacao: PRENSA.gira(0, 0, 6) }], vapor: { x: 0, y: -52 } })

export const prensaAVapor: VersoesDaMaquina = {
  girando: prensaQue('nova'),
  gasta: prensaQue('gasta'),
  quebrada: PRENSA.versao((o, a, b, c) => {
    corpoDaPrensa('quebrada')(o, a, b, c)
    volanteDaPrensa(o.em(5, 4, 0.5), a, b, c)
    porRachadura(o, [[-34, -30], [-27, -27], [-25, -19], [-17, -16]], 47, 40)
  }),
}

// ---------- os pistões em fila ----------

const PISTOES = naMedida(3, 1.4)
const LUGAR_DOS_PISTOES = [-57, -19, 19, 57] as const
const CURSO_DO_PISTAO = -13

const blocoDosPistoes = (estado: Estado): Desenho => (o, a, b, { m }) => {
  porEstrado(o, a, b, m.corpo, 1)
  o.chapa(caixa(-76, 0, 76, 33, 3), 5.6, FULIGEM, 4, { camada: 2, contorno: 0.5 })
  // O eixo que os quatro empurram, com um mancal entre eles.
  porCorpoDeitado(o, [-80, 28], [80, 28], 4.4, [6, 14], ACO, 6, { camada: 2 })
  for (const [i, x] of [-76, -38, 0, 38, 76].entries()) o.bloco(caixa(x - 4, 21, x + 4, 36, 2), 5, 17, m.friso, 8 + i, { camada: 3, bisel: 1.4, contorno: 0.48, metal: 0.34 })
  if (estado !== 'nova') porOleo(o, 30, 16, 10, 16)
}
const pistao = (x: number, n: number): Desenho => (o, _a, _b, { m }) => {
  o.bloco(caixa(x - 3.2, -16, x + 3.2, 18, 1), 12, 17, ACO, n, { camada: 4, bisel: 1, contorno: 0.46, metal: 0.4, pincel: noTubo([[x, -16], [x, 18]], 3.4) })
  o.bloco(caixa(x - 9, 14, x + 9, 25, 3), 13, 21, m.friso, n + 1, { camada: 5, bisel: 1.8, contorno: 0.5, metal: 0.36 })
  o.chapa(elipse(x, 19.5, 2.4, 2.4), 21.4, FULIGEM, n + 2, { camada: 5, contorno: 0.36 })
}
const cilindrosEmFila = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  for (const [i, x] of LUGAR_DOS_PISTOES.entries()) {
    porCorpoDeitado(o, [x, -33], [x, -3], 14, [8, 28], m.corpo, 40 + i * 5, { camada: 6, mais: usoDe(estado, i) })
    porCinta(o, [x, -33], [x, -3], 0.9, 14, 28, m.friso, 43 + i * 5, 5, 6)
  }
  porCanoFino(o, [[-80, -29], [80, -29]], 5, 27, m.canos, 62, { camada: 7 })
  for (const [i, x] of LUGAR_DOS_PISTOES.entries()) o.bloco(elipse(x, -29, 7.4, 7.4), 30, 36, m.friso, 66 + i, { camada: 7, bisel: 1.8, contorno: 0.48, metal: 0.4, pincel: naCupula(x, -29, 7.4, 7.4) })
}
const pistoesQue = (estado: Estado) => PISTOES.versao(blocoDosPistoes(estado), {
  pecas: [
    ...LUGAR_DOS_PISTOES.map((x, i) => ({ desenhar: pistao(x, 20 + i * 4), animacao: PISTOES.anda(0, CURSO_DO_PISTAO, estado === 'nova' ? 1.6 : 2.4, i % 2 === 0 ? 0 : 0.5) })),
    { desenhar: cilindrosEmFila(estado), animacao: PISTOES.anda(0, 0, 2) },
  ],
  vapor: { x: 78, y: -30 },
})

export const pistoesEmFila: VersoesDaMaquina = {
  batendo: pistoesQue('nova'),
  gastos: pistoesQue('gasta'),
  travados: PISTOES.versao((o, a, b, c) => {
    blocoDosPistoes('quebrada')(o, a, b, c)
    for (const [i, x] of LUGAR_DOS_PISTOES.entries()) if (i !== 2) pistao(x, 20 + i * 4)(o.em(0, [0, -9, 0, -4][i]), a, b, c)
    // O terceiro soltou da haste e ficou caído na vala.
    pistao(0, 32)(o.em(16, 12, 1.2), a, b, c)
    cilindrosEmFila('quebrada')(o, a, b, c)
    porRachadura(o, [[12, -20], [18, -14], [15, -8], [23, -3]], 30, 80, { camada: 8 })
  }),
}

// ---------- o ventilador de chão ----------

const VENTILADOR = naMedida(2, 2)

const pocoDoVentilador = (estado: Estado): Desenho => (o, _a, _b, { m }) => {
  o.bloco(caixa(-54, -54, 54, 54, 4), 0, 3, m.corpo, 1, { camada: 1, bisel: 1.8, contorno: 0.5, metal: 0.22, pincel: usoDe(estado, 61) })
  porRebites(o, uniao(rebitesNaReta([-47, -47], [47, -47], 2, 2.6), rebitesNaReta([-47, 47], [47, 47], 2, 2.6)), 3, m.friso, 3, 2)
  o.chapa(elipse(0, 0, 47, 47), 3.4, FULIGEM, 5, { camada: 2, contorno: 0.6, pincel: (x, y, s) => { s[3] -= 0.1 + (0.12 * (x + y)) / 47 } })
}
const pasDoVentilador = (pas: number): Desenho => (o, _a, _b, { m }) => {
  for (let i = 0; i < pas; i += 1) {
    const q = o.em(0, 0, (i * CIRCULO) / 5)
    q.bloco(poligono([[5, -4], [22, -14], [40, -13], [44, -4], [41, 9], [24, 8], [6, 5]]), 4, 6, m.pas, 8 + i, { camada: 3, bisel: 1.6, contorno: 0.46, metal: 0.34, pincel: (x, y, s, _z, topo) => { if (topo) s[3] -= 0.02 * y + 0.003 * x } })
  }
  o.bloco(elipse(0, 0, 10, 10), 5, 9, m.friso, 16, { camada: 3, bisel: 2, contorno: 0.48, metal: 0.4, pincel: naCupula(0, 0, 10, 10) })
}
const arosDaGrade = uniao(uniao(anel(0, 0, 48, 48, 43.5, 43.5), anel(0, 0, 33, 33, 31, 31)), anel(0, 0, 19, 19, 17, 17))
/** A grade por cima: quem passa pisa nela, e o vão entre as barras deixa ver a pá correndo. */
const gradeDoVentilador: Desenho = (o, _a, _b, { m }) => {
  o.bloco(raiosEm(8, 12, 46, 2.2, Math.PI / 8), 9, 11, m.corpo, 20, { camada: 5, bisel: 0.8, contorno: 0.46, metal: 0.24 })
  o.bloco(arosDaGrade, 9, 12, m.corpo, 22, { camada: 5, bisel: 0.9, contorno: 0.48, metal: 0.26 })
  o.bloco(elipse(0, 0, 13, 13), 9, 13, m.friso, 24, { camada: 5, bisel: 1.8, contorno: 0.48, metal: 0.4 })
  porRebites(o, rebitesEmRoda(0, 0, 9, 6, 1.2), 13, m.corpo, 26, 5)
}
const ventiladorQue = (estado: Estado) => VENTILADOR.versao(pocoDoVentilador(estado), {
  pecas: [{ desenhar: pasDoVentilador(5), animacao: VENTILADOR.gira(0, 0, estado === 'nova' ? 2.4 : 5) }, { desenhar: gradeDoVentilador, animacao: VENTILADOR.anda(0, 0, 4) }],
})

export const ventiladorDeChao: VersoesDaMaquina = {
  girando: ventiladorQue('nova'),
  gasto: ventiladorQue('gasta'),
  quebrado: VENTILADOR.versao((o, a, b, c) => {
    pocoDoVentilador('quebrada')(o, a, b, c)
    pasDoVentilador(3)(o.em(0, 0, 0.7), a, b, c)
    // A grade arrancada, encostada torta num canto.
    const pedaco = poligono([[-60, -60], [6, -60], [-2, -34], [8, -18], [-4, 2], [10, 20], [2, 38], [12, 60], [-60, 60]])
    o.em(6, 5, 0.34).bloco(menos(uniao(raiosEm(8, 12, 46, 2.6, Math.PI / 8), arosDaGrade), pedaco), 9, 12, c.m.corpo, 40, { camada: 6, bisel: 1, contorno: 0.5, metal: 0.26, pincel: usoDe('quebrada', 63) })
  }),
}
