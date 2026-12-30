import { empacotar, fbm, luz, misturar, mod, passoSuave } from '../ruido'
import { ateALinha, CASAS, comRebite, comRelevo, formaDoChao, LATAO, LATAO_FUNDO, LATAO_GASTO, metal, naVolta } from './_chaosDeMaquina'

/**
 * PISO DE LATÃO (29/12/2026, casa de máquinas): placas de 2 x 2 casas com o desenho batido no metal. Na primeira forma, uma engrenagem no
 * meio de cada placa, dentro de um aro, e nos cantos o quarto de um disco que fecha com o das vizinhas; na segunda, os losangos em relevo da
 * chapa de escada, com um cravo num cruzamento sim, noutro não. O latão é velho e apagado, gasto claro onde o pé passa: o desenho aparece pelo relevo, não
 * por outra cor.
 */

const PLACA = 2
const JUNTA = 0.026
/** O desenho batido: a largura do risco e a ladeira dele. */
const RISCO = 0.026
/** A engrenagem da placa (casas) e o aro em volta dela. */
const RODA = { ponta: 0.6, dente: 0.13, dentes: 12, furo: 0.2, cubo: 0.31 } as const
const ARO = 0.78
const DISCO = { raio: 0.4, dentro: 0.24 } as const
/** O losango: meia largura e meia altura do passo, o quanto da célula ele toma e a beira em rampa. */
const LOSANGO = { x: 0.5, y: 0.5, cheio: 0.74, rampa: 0.1 } as const

/** Quanto o ponto está dentro do risco, e a ladeira dele: `d` é a distância com sinal até a linha riscada. */
const noRisco = (d: number): number => passoSuave(RISCO, RISCO * 0.3, Math.abs(d))

interface Riscado { readonly quanto: number; readonly ladeira: number; readonly nx: number; readonly ny: number }
const SEM_RISCO: Riscado = { quanto: 0, ladeira: 0, nx: 0, ny: 0 }

/** O risco que manda no ponto, entre os círculos e a roda de centro a (dx, dy). */
function riscoDaRoda(dx: number, dy: number, linhas: readonly number[], raio: number): Riscado {
  let fica = SEM_RISCO
  for (const d of linhas) {
    const quanto = noRisco(d)
    if (quanto > fica.quanto) fica = { quanto, ladeira: d > 0 ? 1 : -1, nx: dx / raio, ny: dy / raio }
  }
  return fica
}

function engrenagens(u: number, v: number): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  const [i, j] = [Math.floor(x / PLACA), Math.floor(y / PLACA)]
  const [dx, dy] = [x - (i + 0.5) * PLACA, y - (j + 0.5) * PLACA]
  const r = Math.max(1e-6, Math.hypot(dx, dy))
  // A roda: o platô e a rampa do dente dão a volta com o ângulo. A vizinha anda meio dente.
  const setor = (2 * Math.PI) / RODA.dentes
  const t = mod(Math.atan2(dy, dx) + ((i + j) % 2) * (setor / 2), setor) / setor
  const contorno = RODA.ponta - RODA.dente * (1 - passoSuave(0.14, 0.3, t) * (1 - passoSuave(0.7, 0.86, t)))
  const [cx, cy] = [ateALinha(x, PLACA), ateALinha(y, PLACA)]
  const rDoCanto = Math.max(1e-6, Math.hypot(cx, cy))
  const daRoda = riscoDaRoda(dx, dy, [r - contorno, r - RODA.cubo, r - ARO], r)
  const doCanto = riscoDaRoda(cx, cy, [rDoCanto - DISCO.raio, rDoCanto - DISCO.dentro], rDoCanto)
  const risco = daRoda.quanto >= doCanto.quanto ? daRoda : doCanto
  let c = metal(LATAO, LATAO_GASTO, uu, vv, mod(i, CASAS / PLACA) * 5 + j, 0.55)
  // A roda fica um nada mais alta e gasta; entre ela e o aro o latão é fosco e escuro.
  c = luz(c, r < contorno ? 0.07 : r < ARO ? -0.14 : 0)
  c = misturar(comRelevo(c, risco.nx * risco.ladeira * risco.quanto, risco.ny * risco.ladeira * risco.quanto, 0.34), LATAO_FUNDO, risco.quanto * 0.72)
  c = misturar(c, LATAO_FUNDO, passoSuave(RODA.furo * 0.62, RODA.furo * 0.5, r) * 0.8)
  c = comRebite(c, cx, cy, 0.07, luz(LATAO_GASTO, -0.02))
  const beira = Math.min(Math.abs(cx), Math.abs(cy))
  return empacotar(misturar(c, luz(LATAO_FUNDO, -0.35), passoSuave(JUNTA, JUNTA * 0.4, beira) * (rDoCanto < 0.09 ? 0 : 0.85)))
}

function losangos(u: number, v: number): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  // Duas redes de losango, uma no meio da outra: a célula é a do centro mais perto na conta de |x| + |y|.
  const perto = (a: number, b: number): readonly [number, number, number] => { const [dx, dy] = [ateALinha(x - a, LOSANGO.x * 2), ateALinha(y - b, LOSANGO.y * 2)]; return [dx, dy, Math.abs(dx) / LOSANGO.x + Math.abs(dy) / LOSANGO.y] }
  const [um, outro] = [perto(0, 0), perto(LOSANGO.x, LOSANGO.y)]
  const [dx, dy, quanto] = um[2] <= outro[2] ? um : outro
  const n = mod(Math.round(x - dx), CASAS) * 9 + mod(Math.round(y - dy), CASAS)
  let c = metal(LATAO, LATAO_GASTO, uu, vv, n, 0.6)
  const naRampa = passoSuave(LOSANGO.cheio, LOSANGO.cheio + LOSANGO.rampa, quanto) * (1 - passoSuave(LOSANGO.cheio + LOSANGO.rampa, 0.99, quanto) * 0.6)
  c = comRelevo(luz(c, quanto < LOSANGO.cheio ? 0.08 : -0.1), -Math.sign(dx) * naRampa * 0.8, -Math.sign(dy) * naRampa * 0.8, 0.5)
  c = misturar(c, LATAO_FUNDO, passoSuave(LOSANGO.cheio + LOSANGO.rampa * 0.7, 1, quanto) * (0.62 + fbm(uu, vv, 9, 2, 5243) * 0.2))
  // O cravo, onde as pontas dos losangos se encontram. Em todos os cruzamentos eles viravam um pontilhado.
  return empacotar(comRebite(c, ateALinha(x - LOSANGO.x, LOSANGO.x * 2), ateALinha(y, LOSANGO.y * 2), 0.05, luz(LATAO_GASTO, 0.02)))
}

const forma = formaDoChao('piso-de-latao', 'Piso de latão')
export const textura = forma('piso-de-latao', 'Engrenagens', engrenagens)
export const comLosangos = forma('piso-de-latao-losangos', 'Losangos', losangos)
