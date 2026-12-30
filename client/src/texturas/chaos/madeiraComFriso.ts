import { empacotar, fbm, hash, luz, misturar, mod, passoSuave, rgb, type Rgb } from '../ruido'
import { CASAS, comFriso, comRebite, comRelevo, formaDoChao, LATAO, LATAO_GASTO, ateALinha, metal, naVolta } from './_chaosDeMaquina'

/**
 * MADEIRA COM FRISO DE LATÃO (29/12/2026, casa de máquinas): o soalho da cabine e do salão, de tábua escura e avermelhada de meia casa, com o
 * friso de latão aparafusado a cada duas casas. As tábuas têm quatro casas de comprido e as emendas saltam de uma para a outra. A segunda
 * forma é a mesma virada, para o corredor que corre no outro rumo.
 */

const TABUA = 0.5
const COMPRIDA = 4
const FILEIRAS = CASAS / TABUA
const FRISO = { meia: 0.05, raioDoParafuso: 0.026, passoDoParafuso: 1 } as const
/** O friso cobre uma junta a cada quatro tábuas. */
const PASSO_DO_FRISO = TABUA * 4
const TONS: readonly Rgb[] = [rgb('#5d3f2c'), rgb('#573a29'), rgb('#634430'), rgb('#533829'), rgb('#5f422f')]
const VEIO: Rgb = rgb('#3e281c')
const FRESTA: Rgb = rgb('#21150f')
const PREGO: Rgb = rgb('#54504a')

function deitada(u: number, v: number): number {
  const [uu, vv] = [naVolta(u), naVolta(v)]
  const [x, y] = [uu * CASAS, vv * CASAS]
  const j = Math.floor(y / TABUA) % FILEIRAS
  // A emenda anda um tanto por fileira, sempre em casa inteira: assim o ladrilho fecha.
  const xs = x + [0, 2, 1, 3][j % 4]
  const i = mod(Math.floor(xs / COMPRIDA), CASAS / COMPRIDA)
  const n = j * 3 + i
  const [dx, dy] = [ateALinha(xs, COMPRIDA), y - (Math.floor(y / TABUA) + 0.5) * TABUA]
  // O veio comprido da madeira: o ruído esticado ao longo da tábua, cada uma com o seu.
  const veio = fbm(uu * 2, vv * 24 + hash(n, 0, 5251) * 8, 4, 3, 5252)
  let c = luz(TONS[Math.floor(hash(n, 1, 5253) * TONS.length) % TONS.length], (hash(n, 2, 5254) - 0.5) * 0.1 + fbm(uu, vv, 6, 2, 5255) * 0.06)
  c = misturar(c, VEIO, passoSuave(0.02, 0.6, veio) * 0.42)
  const [beira, topo] = [TABUA / 2 - Math.abs(dy), Math.abs(dx)]
  c = comRelevo(c, 0, -Math.sign(dy) * passoSuave(0.05, 0.015, beira) * 0.6, 0.34)
  c = misturar(c, FRESTA, Math.max(passoSuave(0.02, 0.007, beira), passoSuave(0.018, 0.006, topo)) * 0.85)
  c = comRebite(c, Math.abs(dx) - 0.1, Math.abs(dy) - 0.13, 0.02, PREGO)
  return empacotar(comFriso(c, ateALinha(y, PASSO_DO_FRISO), x, metal(LATAO, LATAO_GASTO, uu, vv, 60 + Math.round(y / PASSO_DO_FRISO) % 4, 0.6), FRISO))
}

const forma = formaDoChao('madeira-com-friso', 'Madeira com friso de latão')
export const textura = forma('madeira-com-friso', 'Deitada', deitada)
export const emPe = forma('madeira-com-friso-em-pe', 'Em pé', (u, v) => deitada(v, u))
