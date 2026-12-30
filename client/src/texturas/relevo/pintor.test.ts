import { expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { relevoDoAndar } from '../../regras/relevo/dePe'
import { porMontanha } from '../../regras/relevo/gestos'
import { CARA_PADRAO, numeroDoMaterial } from '../../regras/relevo/medidas'
import { cenaDoRelevo, comACaraDoRelevo, comOGestoNoRelevo } from '../../regras/relevo/noMapa'
import type { RelevoParaPintar } from './cenaDaPintura'
import { relevoParaPintar } from './daMalha'
import { criarPintor } from './pintor'

const GRID = 64
/** Azulejos de 16 x 16 quadrados. */
const NIVEL = 2

const pedraDe = (cena: RelevoParaPintar): (Uint8Array | null)[] => {
  const pintor = criarPintor()
  pintor.trocarCena(cena, null)
  return [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => pintor.pintarAzulejo(NIVEL, i, j).pedra)
}

it('a neve do alto desce inteira pela pedra: o chão de baixo não põe a cor dele na beira', () => {
  const vazio = createEmptyMap('neve', 'Neve', 32, 32, GRID)
  const comPico = comOGestoNoRelevo(vazio, 0, porMontanha(cenaDoRelevo(vazio, 0), { x: 16, y: 16, raio: 8, altura: 6, andares: 1, irregular: 0.5, escadas: false, semente: 7 })).map
  const relevo = relevoDoAndar(comACaraDoRelevo(comPico, 0, { neveAcimaDe: 6 }), 0)
  if (relevo === undefined) throw new Error('o mapa tem uma montanha')
  const { sombra, beiraClara } = CARA_PADRAO
  const { malha } = relevo
  const cena = relevoParaPintar(malha, { grade: GRID, base: undefined, cara: { sombra, beiraClara, mato: 0, nevoa: 0 }, nevoaDe: 0, reservas: new Uint8Array(malha.L * malha.A), chaoPintado: () => numeroDoMaterial('grama') })
  const soNeve = pedraDe({ ...cena, rocha: cena.rocha.map(() => numeroDoMaterial('neve')) })
  const outros = pedraDe(cena).map((pedra, k) => pedra?.filter((v, o) => v !== soNeve[k]?.[o]).length)
  expect(outros).toEqual([0, 0, 0, 0])
})
