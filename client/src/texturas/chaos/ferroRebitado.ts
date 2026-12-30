import { empacotar, fbm, hash, luz, misturar, mod, passoSuave, rgb } from '../ruido'
import { ateALinha, CASAS, comFriso, comRebite, comRelevo, FERRO, FERRO_GASTO, formaDoChao, LATAO, LATAO_GASTO, metal, naVolta } from './_chaosDeMaquina'

/**
 * FERRO REBITADO (29/12/2026, casa de máquinas): o chão de chapa grossa quase preta, de 2 x 2 casas, com a fileira de rebites a cada quarto de
 * casa em volta. As chapas vão em fiada, como as de um casco, para as juntas não fazerem um xadrez. Na segunda forma as juntas deitadas levam
 * um friso de latão, a cada quatro casas: o ferro continua mandando, e o dourado só costura.
 */

const CHAPA = 2
const NA_VOLTA = CASAS / CHAPA
const FIADA = CHAPA / 2
/** A junta, o chanfro da beira da chapa e os rebites (casas). */
const JUNTA = { fio: 0.014, fim: 0.03, chanfro: 0.05 } as const
const REBITES = { daBeira: 0.14, passo: 0.25, raio: 0.036 } as const
const FERRUGEM = rgb('#5a4132')
const FRESTA = rgb('#17181a')
/** O friso corre em cima de uma junta sim, outra não. */
const FRISO = { meia: 0.085, raioDoParafuso: 0.034, passoDoParafuso: 0.5 } as const

function chapas(u: number, v: number, comLatao: boolean): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  const j = Math.floor(y / CHAPA)
  const xs = x + (j % 2) * FIADA
  const i = Math.floor(xs / CHAPA)
  const n = mod(i, NA_VOLTA) + j * NA_VOLTA
  const [dx, dy] = [xs - (i + 0.5) * CHAPA, y - (j + 0.5) * CHAPA]
  const [bx, by] = [CHAPA / 2 - Math.abs(dx), CHAPA / 2 - Math.abs(dy)]
  const beira = Math.min(bx, by)
  let c = metal(FERRO, FERRO_GASTO, uu, vv, n)
  // A ferrugem nasce na junta, e só em algumas chapas.
  if (hash(n, 1, 5221) < 0.5) c = misturar(c, FERRUGEM, passoSuave(0.34, 0.02, beira) * passoSuave(0.42, 0.75, fbm(uu, vv, 22, 3, 5222) * 0.5 + 0.5) * 0.55)
  // O chanfro: a beira cai para a junta, e o lado de cima à esquerda pega a luz.
  const queda = passoSuave(JUNTA.fim + JUNTA.chanfro, JUNTA.fim, beira) * 0.9
  c = bx < by ? comRelevo(c, -Math.sign(dx) * queda, 0, 0.42) : comRelevo(c, 0, -Math.sign(dy) * queda, 0.42)
  // Os rebites correm pela beira dos quatro lados; o do canto é um só.
  const perto = (d: number, b: number): number => (b < REBITES.daBeira * 2 ? d - Math.sign(d) * (CHAPA / 2 - REBITES.daBeira) : ateALinha(d, REBITES.passo))
  if (beira < REBITES.daBeira * 2) c = comRebite(c, perto(dx, bx), perto(dy, by), REBITES.raio, luz(FERRO_GASTO, 0.02))
  c = misturar(c, FRESTA, passoSuave(JUNTA.fim, JUNTA.fio, beira) * 0.85)
  if (!comLatao) return empacotar(c)
  const a = ateALinha(y, CHAPA * 2)
  return empacotar(comFriso(c, a, x, metal(LATAO, LATAO_GASTO, uu, vv, 90 + (Math.round(y / CHAPA) % NA_VOLTA)), FRISO))
}

const forma = formaDoChao('ferro-rebitado', 'Ferro rebitado')
export const textura = forma('ferro-rebitado', 'Escuro', (u, v) => chapas(u, v, false))
export const comFrisoDeLatao = forma('ferro-rebitado-latao', 'Com friso de latão', (u, v) => chapas(u, v, true))
