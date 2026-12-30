/**
 * A OFICINA E O QUE LEVA CARGA, vistos de cima (29/12/2026, o céu steampunk): o guindaste de corrente, a bancada de inventor e o elevador de
 * grade.
 */
import type { Rgb } from '../../../ruido'
import { ACO, naRepeticao, tinta, type Obra } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import type { MateriaisDoMovel } from '../contexto'
import { anel, barra, cadeia, caixa, capsula, elipse, menos, poligono, uniao, type Ponto } from '../formas'
import {
  FULIGEM, naCupula, naMedida, noTubo, PAPEL_AZUL, porCanoFino, porCorpoDeitado, porManometro, porOleo, porRachadura, porRebites, porRodinha, porSombraEmCima, rebitesEmRoda, rebitesNaReta, usoDe, VERMELHO_DO_REGISTRO,
  type Desenho, type Estado, type VersoesDaMaquina,
} from './apoio'

const TRACO_CLARO: Rgb = [0xd8, 0xe4, 0xea]
const COURO: Rgb = [0x8a, 0x62, 0x46]

/** A corrente: os elos deitados e em pé, um depois do outro. */
export function porCorrente(o: Obra, [ax, ay]: Ponto, [bx, by]: Ponto, z: number, n: number, camada = 5): void {
  const ang = Math.atan2(by - ay, bx - ax)
  const longo = Math.hypot(bx - ax, by - ay)
  o.em(ax, ay, ang).bloco(caixa(0, -2.4, longo, 2.4, 2), z, z + 3, ACO, n, {
    camada, bisel: 0.6, contorno: 0.5, metal: 0.3,
    pincel: (x, y, s, _z, topo) => {
      if (!topo) return
      const u = naRepeticao(x, 8)
      if (u < 4.6 ? Math.hypot((u - 2.3) / 2.3, y / 2.4) < 0.56 : Math.abs(y) > 1) { tinta(s, FULIGEM); s[3] = Math.min(s[3], 0.92) }
    },
  })
}

// ---------- o guindaste ----------

const GUINDASTE = naMedida(3, 2)
const MASTRO: Ponto = [-44, 0]

/** O caixote pendurado: as tábuas, as cintas de ferro e a corrente que o abraça. */
function porCarga(o: Obra, x: number, y: number, m: MateriaisDoMovel, n: number): void {
  o.sombra(caixa(x - 17, y - 15, x + 17, y + 15, 2), 30, 0.26, true)
  o.bloco(caixa(x - 17, y - 15, x + 17, y + 15, 2), 12, 34, m.madeira, n, { camada: 3, bisel: 1.6, contorno: 0.52, pincel: (_x, py, s, _z, topo) => { if (topo && naRepeticao(py - y + 15, 7.6) < 1) s[3] -= 0.34 } })
  for (const lado of [-10, 10]) o.bloco(caixa(x + lado - 2, y - 15.6, x + lado + 2, y + 15.6, 0.8), 34, 35, m.corpo, n + 2, { camada: 3, bisel: 0.8, contorno: 0.48, metal: 0.24 })
}

const guindasteQue = (estado: Estado, carregado: boolean): Desenho => (o, _a, _b, { m }) => {
  const uso = usoDe(estado, 171)
  o.sombra(elipse(...MASTRO, 30, 30), 34)
  o.sombra(barra(-78, 0, 74, 0, 18), 70, 0.2, true)
  const base = o.em(...MASTRO)
  base.bloco(elipse(0, 0, 31, 31), 0, 10, m.corpo, 2, { camada: 1, bisel: 2.6, contorno: 0.54, metal: 0.22, pincel: uso })
  porRebites(base, rebitesEmRoda(0, 0, 26.6, 12, 1.9), 10, m.friso, 4, 1)
  if (carregado) porCarga(o, 64, 0, m, 6)
  // A lança de treliça: as duas longarinas e o ziguezague entre elas.
  const zigue = Array.from({ length: 9 }, (_, i): Ponto => [-20 + i * 11, i % 2 === 0 ? -9 + i * 0.5 : 9 - i * 0.5])
  o.bloco(cadeia(zigue, 1.7), 46, 49, m.corpo, 12, { camada: 5, bisel: 0.8, contorno: 0.5, metal: 0.24, pincel: uso })
  o.bloco(uniao(barra(-34, -11, 74, -5.4, 5), barra(-34, 11, 74, 5.4, 5)), 46, 53, m.friso, 14, { camada: 6, bisel: 1.4, contorno: 0.54, metal: 0.36, pincel: uso })
  // O contrapeso e o tambor da corrente.
  o.bloco(caixa(-82, -21, -60, 21, 4), 30, 54, m.corpo, 18, { camada: 6, bisel: 2.4, contorno: 0.54, metal: 0.22, pincel: uso })
  porRebites(o, uniao(rebitesNaReta([-78, -16], [-78, 16], 4, 1.5), rebitesNaReta([-64, -16], [-64, 16], 4, 1.5)), 54, m.friso, 20, 6)
  porSombraEmCima(base, elipse(5, 6, 20, 20), 12, 21, 5)
  base.bloco(elipse(0, 0, 19, 19), 10, 58, m.corpo, 22, { camada: 7, bisel: 2.6, contorno: 0.54, metal: 0.24, pincel: naCupula(0, 0, 21, 21, uso, 0.5) })
  porRodinha(base, 0, 0, 18, 1.7, 58, m.friso, 24, { camada: 7, raios: 5 })
  porCorpoDeitado(o, [-16, -7], [-16, 7], 6, [52, 60], ACO, 28, { camada: 7 })
  porCorrente(o, [-14, 0], [58, 0], 54, 30, 7)
  o.bloco(elipse(64, 0, 9, 9), 50, 57, m.friso, 32, { camada: 7, bisel: 1.8, contorno: 0.54, metal: 0.4, pincel: (x, y, s, _z, topo) => { if (topo && Math.abs(Math.hypot(x - 64, y) - 6) < 1.1) s[3] -= 0.32 } })
  o.bloco(elipse(64, 0, 3, 3), 57, 60, ACO, 34, { camada: 7, bisel: 1.2, contorno: 0.46, metal: 0.4 })
  // O gancho aparece ao lado da roldana, quando não há carga.
  if (!carregado) o.bloco(menos(anel(68, 15, 7, 7, 3.4, 3.4), caixa(68, 6, 80, 14)), 20, 25, VERMELHO_DO_REGISTRO, 36, { camada: 4, bisel: 1.6, contorno: 0.54, metal: 0.24 })
}

export const guindasteDeCorrente: VersoesDaMaquina = {
  livre: GUINDASTE.versao(guindasteQue('nova', false)),
  carregado: GUINDASTE.versao(guindasteQue('nova', true)),
  gasto: GUINDASTE.versao(guindasteQue('gasta', false)),
  quebrado: GUINDASTE.versao((o, _a, _b, { m }) => {
    const uso = usoDe('quebrada', 173)
    const base = o.em(...MASTRO)
    o.sombra(elipse(...MASTRO, 30, 30), 34)
    base.bloco(elipse(0, 0, 31, 31), 0, 10, m.corpo, 2, { camada: 1, bisel: 2.6, contorno: 0.54, metal: 0.22, pincel: uso })
    porRebites(base, rebitesEmRoda(0, 0, 26.6, 12, 1.9), 10, m.friso, 4, 1)
    base.bloco(elipse(0, 0, 19, 19), 10, 40, m.corpo, 22, { camada: 3, bisel: 2.6, contorno: 0.54, metal: 0.24, pincel: naCupula(0, 0, 21, 21, uso, 0.5) })
    o.bloco(caixa(-82, -21, -60, 21, 4), 4, 26, m.corpo, 18, { camada: 3, bisel: 2.4, contorno: 0.54, metal: 0.22, pincel: uso })
    // A lança dobrada, caída no chão, com a corrente solta do lado.
    const q = o.em(-16, 8, 0.3)
    q.sombra(barra(0, 0, 92, 0, 16), 5)
    q.bloco(cadeia(Array.from({ length: 9 }, (_, i): Ponto => [i * 10.4, i % 2 === 0 ? -8 : 8]), 1.7), 2, 5, m.corpo, 24, { camada: 4, bisel: 0.8, contorno: 0.5, metal: 0.24 })
    q.bloco(uniao(cadeia([[0, -10], [40, -8], [58, -14], [90, -6]], 2.5), cadeia([[0, 10], [40, 9], [60, 4], [90, 5]], 2.5)), 3, 9, m.friso, 26, { camada: 5, bisel: 1.4, contorno: 0.54, metal: 0.34, pincel: uso })
    porCorrente(o, [-20, -20], [22, -34], 1, 30, 5)
    porCorrente(o, [21, -34], [52, -24], 1, 31, 5)
    o.bloco(menos(anel(62, -22, 8, 8, 4, 4), caixa(56, -34, 68, -24)), 1, 6, VERMELHO_DO_REGISTRO, 36, { camada: 6, bisel: 1.6, contorno: 0.54, metal: 0.24 })
    porOleo(o, -30, 40, 13, 38)
  }),
}

// ---------- a bancada de inventor ----------

const BANCADA = naMedida(2.6, 1.2)
/** O tampo da bancada: a altura em que as coisas pousam. */
const TAMPO = 32

/** A planta azul, com a roda e as cotas riscadas em branco. */
function porPlanta(o: Obra, x: number, y: number, ang: number, n: number, rasgada = false): void {
  const folha = rasgada ? poligono([[-17, -11], [17, -11], [15, -3], [9, 1], [12, 5], [4, 11], [-17, 11]]) : caixa(-17, -11, 17, 11, 0.8)
  o.em(x, y, ang).chapa(folha, TAMPO + 0.4, PAPEL_AZUL, n, {
    camada: 3, contorno: 0.36,
    pincel: (px, py, s) => {
      const r = Math.hypot(px + 6, py)
      puxar(s, TRACO_CLARO, 0.8 * Math.max(dentro(Math.abs(r - 6.6) - 0.35), dentro(Math.abs(r - 2.4) - 0.35), dentro(Math.abs(py) - 0.3) * dentro(Math.abs(px + 6) - 8.6)))
      if (px > 5) puxar(s, TRACO_CLARO, 0.7 * dentro(Math.abs(naRepeticao(py + 11, 4) - 2) - 0.35) * dentro(Math.abs(px - 10.5) - 4))
    },
  })
}

/** A luminária de braço, vista de cima: a base, o braço dobrado e a cúpula com a luz por baixo. */
function porLuminaria(o: Obra, x: number, y: number, m: MateriaisDoMovel, n: number, caida = false): void {
  o.bloco(elipse(x, y, 5, 5), TAMPO, TAMPO + 4, m.friso, n, { camada: 3, bisel: 1.6, contorno: 0.5, metal: 0.4 })
  if (caida) { o.bloco(cadeia([[x, y], [x - 12, y + 10], [x - 6, y + 20]], 1.4), TAMPO + 1, TAMPO + 4, m.friso, n + 1, { camada: 4, contorno: 0.5, metal: 0.34 }); return }
  o.bloco(cadeia([[x, y], [x - 7, y + 9], [x - 18, y + 8]], 1.4), TAMPO + 16, TAMPO + 19, m.friso, n + 1, { camada: 5, bisel: 0.7, contorno: 0.5, metal: 0.36 })
  porSombraEmCima(o, elipse(x - 16, y + 12, 9, 9), TAMPO + 1, n + 2, 4)
  o.bloco(elipse(x - 19, y + 8, 8.6, 8.6), TAMPO + 16, TAMPO + 24, m.friso, n + 3, { camada: 6, bisel: 2, contorno: 0.54, metal: 0.4, pincel: naCupula(x - 19, y + 8, 8.6, 8.6) })
}

function porTampo(o: Obra, m: MateriaisDoMovel, estado: Estado): void {
  o.sombra(caixa(-70, -31, 70, 31, 2), TAMPO)
  for (const [i, x] of [-60, 60].entries()) o.bloco(caixa(x - 6, -29, x + 6, 29, 2), 0, TAMPO - 4, m.corpo, 2 + i, { camada: 1, bisel: 1.4, contorno: 0.5, metal: 0.24 })
  o.bloco(caixa(-70, -31, 70, 31, 2), TAMPO - 5, TAMPO, m.madeira, 4, {
    camada: 2, bisel: 1.8, contorno: 0.54,
    pincel: (x, y, s, z, topo) => { if (topo && naRepeticao(y + 31, 12.4) < 0.9) s[3] -= 0.3; if (topo && estado === 'quebrada') usoDe(estado, 181)?.(x, y, s, z, topo) },
  })
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) o.bloco(menos(caixa(Math.min(sx * 70, sx * 60), Math.min(sy * 31, sy * 21), Math.max(sx * 70, sx * 60), Math.max(sy * 31, sy * 21), 2), elipse(sx * 58, sy * 19, 8, 8)), TAMPO, TAMPO + 1, m.friso, 8 + sx + sy, { camada: 2, bisel: 0.9, contorno: 0.5, metal: 0.4 })
}

/** O torno de bancada, preso na beira. */
function porMorsa(o: Obra, x: number, y: number, m: MateriaisDoMovel, n: number): void {
  o.bloco(caixa(x - 9, y - 7, x + 9, y + 1, 1.6), TAMPO, TAMPO + 12, m.corpo, n, { camada: 4, bisel: 1.6, contorno: 0.54, metal: 0.26 })
  o.bloco(caixa(x - 9, y + 4, x + 9, y + 10, 1.6), TAMPO, TAMPO + 12, m.corpo, n + 1, { camada: 4, bisel: 1.6, contorno: 0.54, metal: 0.26 })
  o.bloco(capsula(x, y + 8, x, y + 15, 1.7), TAMPO + 3, TAMPO + 7, ACO, n + 2, { camada: 4, bisel: 0.9, contorno: 0.5, metal: 0.36 })
  o.bloco(capsula(x - 6, y + 15, x + 6, y + 15, 1.3), TAMPO + 4, TAMPO + 7, ACO, n + 3, { camada: 5, bisel: 0.8, contorno: 0.5, metal: 0.36 })
}

const emUso: Desenho = (o, _a, _b, { m }) => {
  porTampo(o, m, 'nova')
  porPlanta(o, -14, -10, -0.1, 20)
  porMorsa(o, -50, 14, m, 24)
  // O braço de latão que ela está montando: a mão de três dedos, o punho e os cabos soltos.
  const q = o.em(12, 13, -0.14)
  porCorpoDeitado(q, [-20, 0], [4, 0], 6.4, [TAMPO, TAMPO + 9], m.friso, 30, { camada: 4 })
  q.bloco(elipse(-22, 0, 7.4, 7.4), TAMPO, TAMPO + 11, m.corpo, 34, { camada: 5, bisel: 2, contorno: 0.54, metal: 0.28, pincel: naCupula(-22, 0, 7.4, 7.4) })
  q.bloco(elipse(8, 0, 6, 6), TAMPO, TAMPO + 9, m.corpo, 36, { camada: 5, bisel: 1.8, contorno: 0.54, metal: 0.28 })
  for (const [i, ang] of [-0.55, 0, 0.55].entries()) q.em(8, 0, ang).bloco(cadeia([[5, 0], [12, 0], [17, -3 + i * 3]], 1.9), TAMPO + 2, TAMPO + 6, m.friso, 38 + i, { camada: 5, bisel: 1, contorno: 0.52, metal: 0.38 })
  porCanoFino(q, [[-28, 2], [-36, 8], [-44, 4]], 1.3, TAMPO + 2, m.canos, 42, { camada: 4, flanges: false })
  porRodinha(o, 32, -16, 14, 1.4, TAMPO + 1, m.friso, 44, { camada: 4, raios: 4 })
  porRodinha(o, 47, 4, 10, 1.3, TAMPO + 1, m.canos, 48, { camada: 4, raios: 0 })
  o.em(-40, -20, 0.5).bloco(uniao(capsula(-8, 0, 8, 0, 1.6), caixa(6, -4, 11, 4, 1)), TAMPO + 1, TAMPO + 5, ACO, 52, { camada: 4, bisel: 1, contorno: 0.52, metal: 0.36 })
  porLuminaria(o, 60, -22, m, 56)
}

const arrumada: Desenho = (o, _a, _b, { m }) => {
  porTampo(o, m, 'nova')
  // As ferramentas na prateleira de couro, cada uma no lugar dela.
  o.bloco(caixa(-62, -27, 14, -15, 2), TAMPO, TAMPO + 2, COURO, 20, { camada: 3, bisel: 1.2, contorno: 0.48 })
  for (const [i, x] of [-55, -44, -33, -22, -11, 0].entries()) {
    o.bloco(capsula(x, -25, x, -13, 1.7), TAMPO + 2, TAMPO + 5, ACO, 24 + i, { camada: 4, bisel: 0.9, contorno: 0.52, metal: 0.36 })
    o.bloco(capsula(x, -13, x, -7, 2.4), TAMPO + 2, TAMPO + 6, i % 2 === 0 ? m.madeira : VERMELHO_DO_REGISTRO, 34 + i, { camada: 4, bisel: 1.2, contorno: 0.52 })
  }
  porMorsa(o, -50, 14, m, 44)
  // As plantas enroladas e o livro de anotações.
  for (const [i, y] of [10, 17, 24].entries()) porCorpoDeitado(o, [-26, y], [8, y - 1 + i], 3, [TAMPO, TAMPO + 5], i === 1 ? PAPEL_AZUL : [0xd6, 0xc6, 0x9e], 48 + i, { camada: 4 })
  o.bloco(caixa(20, 5, 42, 25, 1.4), TAMPO, TAMPO + 4, COURO, 54, { camada: 4, bisel: 1.4, contorno: 0.54 })
  porRodinha(o, 31, 15, 9, 1.2, TAMPO + 4, m.friso, 56, { camada: 5, raios: 0 })
  porLuminaria(o, 60, -22, m, 60)
}

const revirada: Desenho = (o, _a, _b, { m }) => {
  porTampo(o, m, 'quebrada')
  porPlanta(o, -20, 4, 0.5, 20, true)
  porPlanta(o, 24, -14, -0.7, 22, true)
  porMorsa(o, -50, 14, m, 24)
  for (const [i, [x, y, dentes, cobre]] of ([[2, 20, 14, false], [44, 14, 11, true], [-36, -20, 9, true], [16, 4, 8, false]] as const).entries()) porRodinha(o, x, y, dentes, 1.4, TAMPO + 1, cobre ? m.canos : m.friso, 30 + i * 4, { camada: 4, raios: dentes > 10 ? 4 : 0 })
  o.chapa(uniao(elipse(30, 22, 13, 8), elipse(42, 25, 7, 4)), TAMPO + 0.3, FULIGEM, 48, { camada: 3, alfa: 0.6, contorno: 0.1, suave: 0.8 })
  o.em(29, 21, 0.4).bloco(uniao(caixa(-6, -4, 5, 4, 1.4), caixa(4, -2, 8, 2, 0.8)), TAMPO, TAMPO + 7, [0x6c, 0x84, 0x8c], 50, { camada: 4, bisel: 1.4, contorno: 0.54 })
  porLuminaria(o, 60, -22, m, 54, true)
}

export const bancadaDeInventor: VersoesDaMaquina = {
  emUso: BANCADA.versao(emUso),
  arrumada: BANCADA.versao(arrumada),
  revirada: BANCADA.versao(revirada),
}

// ---------- o elevador de grade ----------

const ELEVADOR = naMedida(2, 2)
type Porta = 'fechada' | 'aberta' | 'caida'

const elevadorCom = (porta: Porta): Desenho => (o, _a, _b, { m }) => {
  const estado: Estado = porta === 'caida' ? 'quebrada' : 'nova'
  const uso = usoDe(estado, 191)
  const torto = porta === 'caida' ? 0.12 : 0
  o.bloco(caixa(-54, -54, 54, 54, 2), 0, 3, m.corpo, 1, { camada: 1, bisel: 1.8, contorno: 0.54, metal: 0.2, pincel: uso })
  o.chapa(caixa(-45, -45, 45, 45, 2), 3.2, FULIGEM, 3, { camada: 1, contorno: 0.6 })
  // O piso da gaiola: a chapa vazada.
  const piso = o.em(0, 0, torto)
  piso.sombra(caixa(-42, -42, 42, 42, 2), 14, 0.22, true)
  piso.bloco(caixa(-42, -42, 42, 42, 2), 5, 9, m.friso, 4, {
    camada: 2, bisel: 1.6, contorno: 0.54, metal: 0.26,
    pincel: (x, y, s, z, topo) => {
      if (topo && Math.max(Math.abs(x), Math.abs(y)) < 36) {
        const [u, v] = [naRepeticao(x + y, 9) - 4.5, naRepeticao(x - y, 9) - 4.5]
        s[3] -= 0.3 * dentro(Math.max(Math.abs(u), Math.abs(v)) - 2.2, 1)
      }
      uso?.(x, y, s, z, topo)
    },
  })
  // As grades dos três lados e, embaixo, a porta sanfonada.
  const grade = (q: Obra, de: number, ate: number, y: number, n: number, camada = 5): void => {
    q.bloco(caixa(de, y - 1.7, ate, y + 1.7, 1), 9, 14, m.corpo, n, { camada, bisel: 0.9, contorno: 0.52, metal: 0.24 })
    q.bloco(caixa(de, y - 1.7, ate, y + 1.7, 1), 44, 48, m.corpo, n + 1, { camada: camada + 1, bisel: 0.9, contorno: 0.52, metal: 0.24 })
    const quantas = Math.max(2, Math.round((ate - de) / 8))
    for (let i = 0; i <= quantas; i += 1) q.bloco(elipse(de + ((ate - de) * i) / quantas, y, 1.9, 1.9), 12, 50, m.friso, n + 2, { camada: camada + 1, bisel: 0.9, contorno: 0.5, metal: 0.36 })
  }
  for (const [i, giro] of [Math.PI, Math.PI / 2, -Math.PI / 2].entries()) grade(piso.em(0, 0, giro), -40, 40, 40, 10 + i * 4)
  if (porta === 'fechada') grade(piso, -40, 40, 40, 24)
  if (porta === 'aberta') grade(piso, 18, 40, 40, 24)
  if (porta === 'caida') grade(o.em(8, 46, 0.2), -36, 32, 0, 24, 3)
  for (const [i, [x, y]] of ([[-40, -40], [40, -40], [-40, 40], [40, 40]] as const).entries()) piso.bloco(elipse(x, y, 5, 5), 5, 54, m.friso, 30 + i, { camada: 7, bisel: 1.8, contorno: 0.54, metal: 0.4, pincel: naCupula(x, y, 5, 5) })
  // A viga do alto com a roldana e os cabos.
  if (porta !== 'caida') {
    o.sombra(caixa(-54, -7, 54, 7), 60, 0.16, true)
    porSombraEmCima(o, caixa(-50, 4, 54, 18), 10, 36, 4, 0.3)
    o.bloco(caixa(-55, -6, 55, 6, 2), 56, 62, m.corpo, 38, { camada: 8, bisel: 1.8, contorno: 0.54, metal: 0.24, pincel: noTubo([[-55, 0], [55, 0]], 9) })
    porRebites(o, uniao(rebitesNaReta([-48, 0], [-22, 0], 3, 1.5), rebitesNaReta([22, 0], [48, 0], 3, 1.5)), 62, m.friso, 40, 8)
    o.bloco(elipse(0, 0, 13, 13), 60, 66, m.friso, 42, { camada: 8, bisel: 2, contorno: 0.54, metal: 0.4, pincel: (x, y, s, _z, topo) => { if (topo && Math.abs(Math.hypot(x, y) - 9) < 1.3) s[3] -= 0.34 } })
    o.bloco(elipse(0, 0, 3.4, 3.4), 66, 69, ACO, 44, { camada: 8, bisel: 1.2, contorno: 0.5, metal: 0.4 })
    porManometro(piso, 29, -29, 7.4, 20, 46, -1, 7)
  } else {
    porCanoFino(o, [[-6, -10], [10, 2], [2, 14], [22, 20]], 1.8, 10, ACO, 48, { camada: 7, flanges: false })
  }
}

export const elevadorDeGrade: VersoesDaMaquina = {
  fechado: ELEVADOR.versao(elevadorCom('fechada')),
  aberto: ELEVADOR.versao(elevadorCom('aberta')),
  caido: ELEVADOR.versao((o, a, b, c) => { elevadorCom('caida')(o, a, b, c); porRachadura(o.em(0, 0, 0.12), [[-30, -20], [-18, -12], [-20, 0], [-6, 8]], 9, 60, { camada: 4 }) }),
}
