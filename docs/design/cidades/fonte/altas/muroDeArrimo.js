/** O que a montanha e a caverna têm em comum: o muro de arrimo na face do andar, a capa de laje em cima dele e a boca da mina. */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { tingir } from '../../../relevo/fonte/pintorDaRocha.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { entre, mistura, ruido, sorte } from '../contas.js'
import { suave } from '../pincel.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
const CINZA = 2
const tinta = new Float32Array(3)

/** Muro de fiadas numa face de largura `w`; `desceu` vai de 0, em cima... `daBeira`: quanto falta até o andar de cima. */
export function pintarMuro(cor, c, x, y, daBeira, w, [gx, gy], passo, luz = 1) {
  tingir(CINZA, claridadeDoMuro(x, y, daBeira, daBeira / w, gx, gy, passo) * luz, tinta)
  for (let k = 0; k < 3; k += 1) cor[c + k] = tinta[k]
}

function claridadeDoMuro(x, y, desceu, u, gx, gy, passo) {
  const sol = -(gx * SX + gy * SY)
  const perto = entre(1.4 - passo * 7, 0.1, 1)
  // As pedras correm pelo eixo em que o muro é mais comprido; a emenda dos dois eixos cai no meio de uma quina.
  const corre = Math.abs(gx) > Math.abs(gy) ? y : x
  const fiada = Math.floor(desceu / 0.5)
  const s = corre / 0.95 + (fiada % 2) * 0.5 + sorte(181, fiada) * 0.3
  const pedra = Math.floor(s)
  const [fs, fd] = [s - pedra, desceu / 0.5 - fiada]
  const junta = Math.min(Math.min(fs, 1 - fs) * 1.9, Math.min(fd, 1 - fd))
  let L = mistura(71, 38, u ** 0.85) + sol * 9
  L += (sorte(182, pedra, fiada) - 0.5) * 13 * perto + ruido(x * 5, y * 5) * 7 * perto + ruido(x * 0.6, y * 0.6) * 8
  L -= 15 * perto * (1 - suave(0.03, 0.16 + passo, junta))
  // Contrafortes de tantos em tantos quadrados.
  const forte = corre / 5.2 - Math.floor(corre / 5.2)
  return L + 6 * (suave(0.4, 0.44, forte) - suave(0.56, 0.6, forte)) - 7 * (suave(0.56, 0.6, forte) - suave(0.66, 0.72, forte))
}

/** A capa de laje em cima do muro, na beira do andar; de `longe` (0 a 1) ela se mostra mais larga e mais clara. */
export function pintarCapa(cor, c, x, y, dentro, [gx, gy], passo, escurecer, longe = 0) {
  const larga = 0.62 + 0.5 * longe
  const cobre = 1 - suave(larga - passo, larga + passo, dentro)
  if (cobre <= 0) {
    escurecer(c, 0.2 * (1 - suave(0.62, 1, dentro)))
    return
  }
  const corre = (Math.abs(gx) > Math.abs(gy) ? y : x) / 1.05
  const f = corre - Math.floor(corre)
  tingir(CINZA, 77 + 12 * longe + (sorte(183, Math.floor(corre)) - 0.5) * 10 + ruido(x * 5, y * 5) * 6 - 16 * (1 - suave(0.02, 0.07 + passo, Math.min(f, 1 - f))) - 8 * suave(0.45, 0.62, dentro), tinta)
  for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], tinta[k], cobre)
}

const cai = [0, 0]
/** O que cai pela parede: `[quanto cobre, quanto é espuma]`, em fios que descem mais fechados no meio. `d`: quanto se está dentro do rio. */
export function fiosDaQueda(queda, x, y, desceu, u, passo, d = 1) {
  const deLado = (y - queda.y) * queda.rx - (x - queda.x) * queda.ry
  const fio = ruido(deLado * 2.6, desceu * 0.3) * 0.9 + ruido(deLado * 7, desceu * 0.5 + 9) * 0.6 * entre(1.3 - passo * 5, 0, 1)
  // Só a largura do rio que chega: o da garganta passa ao pé da mesma parede e não cai.
  cai[0] = suave(-0.05, 0.35, d + fio * 0.3) * (1 - suave(1.25, 1.75, Math.abs(deLado) + fio * 0.25))
  cai[1] = entre(0.6 + fio * 0.9 + 0.3 * u * u, 0, 1)
  return cai
}

/** A boca da mina: a moldura de madeira na face e o escuro lá dentro. `giro` aponta para fora. */
export function pintarBocaDaMina(cor, T, m) {
  const [nx, ny] = [Math.cos(m.giro), Math.sin(m.giro)]
  const r = 4
  const [i0, i1] = [Math.max(0, Math.floor((m.x - r - T.x0) / T.passo)), Math.min(S - 1, Math.ceil((m.x + r - T.x0) / T.passo))]
  const [j0, j1] = [Math.max(0, Math.floor((m.y - r - T.y0) / T.passo)), Math.min(S - 1, Math.ceil((m.y + r - T.y0) / T.passo))]
  for (let j = j0; j <= j1; j += 1) {
    for (let i = i0; i <= i1; i += 1) {
      const [dx, dy] = [T.x0 + (i + 0.5) * T.passo - m.x, T.y0 + (j + 0.5) * T.passo - m.y]
      const sai = dx * nx + dy * ny
      const lado = Math.abs(dy * nx - dx * ny)
      const c = (j * S + i) * 3
      if (sai > 3.4 || sai < -2.6 || lado > 1.7) continue
      if (sai > 0.3) {
        trilho(c, sai, dy * nx - dx * ny, T.passo)
        continue
      }
      const boca = (1 - suave(1.02, 1.02 + T.passo, lado)) * suave(-2.2, -2.2 + T.passo, sai)
      if (boca > 0) for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], [24, 20, 20][k] + entre((sai + 1.4) * 22, 0, 40), boca)
      const esteio = Math.max((suave(0.98, 1.02, lado) - suave(1.36, 1.36 + T.passo, lado)) * suave(-2.5, -2.45, sai), (1 - suave(1.5, 1.5 + T.passo, lado)) * (suave(-2.55, -2.5, sai) - suave(-2.14, -2.1, sai)))
      if (esteio > 0) for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], [138, 104, 72][k] * (0.95 + ruido(sai * 5, lado * 14) * 0.4), esteio)
    }
  }

  /** Os dois trilhos e os dormentes que saem da boca. */
  function trilho(c, sai, v, passo) {
    const dormente = sai / 0.62 - Math.floor(sai / 0.62)
    const some = 1 - suave(2.6, 3.4, sai)
    const madeira = (1 - suave(0.62, 0.62 + passo, Math.abs(v))) * suave(0.3, 0.36, dormente) * (1 - suave(0.64, 0.7, dormente)) * some
    const ferro = (1 - suave(0.06, 0.06 + passo, Math.abs(Math.abs(v) - 0.42))) * some
    for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(mistura(cor[c + k], [112, 84, 60][k], madeira * 0.9), [120, 116, 114][k], ferro)
  }
}
