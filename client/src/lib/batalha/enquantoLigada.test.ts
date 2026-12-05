// @vitest-environment node
/**
 * L4 do laboratório ("Ficou da 9b-SOS" (d), docs/design/laboratorio-de-mecanicas/PLANO.md §6): o estado "técnica ligada"
 * no "Enquanto" da passiva. O `retratoDoDono` não tinha as ligadas (que pedem a ordem: os selos que ele pôs com um
 * cartão), então o "Enquanto a Forma estiver ligada" ficava "não sei" e nunca ligava. Com a ordem, liga pela forma ativa
 * e pelo selo que ele pôs; sem a ordem, segue "não sei" (não liga).
 */
import { describe, expect, it } from 'vitest'
import { ficha, sistema } from './fichasDaFatiaB.testkit'
import { retratoDoDono } from './requisitos/montar'
import { enquantoVale, type SoSe } from './requisitos/soSe'
import type { TurnosDaCena } from './turnos'

const ENQUANTO_A_FORMA: SoSe = [{ id: 's1', tipo: 'ligada', cartao: { id: 'c-forma', nome: 'Forma Sombria' } }]
const ENQUANTO_A_MELODIA: SoSe = [{ id: 's1', tipo: 'ligada', cartao: { id: 'c-melodia', nome: 'Melodia' } }]
const SEM_SELOS: Pick<TurnosDaCena, 'selos'> = { selos: [] }

describe('o "Enquanto" com a técnica ligada (L4, 9b-SOS (d))', () => {
  it('liga pela forma ativa e pelo selo que ele pôs, com a ordem; sem a forma, não', () => {
    const dono = ficha('Dono', {}, { hp: 100, sp: 0, escudo: 0 }, {})
    const comAForma = { ...dono, cartoesAtivos: ['c-forma'] }
    const daMelodia: Pick<TurnosDaCena, 'selos'> = { selos: [{ id: 'selo-1', tokenId: 'tok-aliado', nome: 'Melodia', turnos: 2, total: 2, donoId: dono.id, cartaoId: 'c-melodia' }] }
    expect([
      enquantoVale(ENQUANTO_A_FORMA, retratoDoDono(comAForma, sistema, undefined, [], SEM_SELOS)),
      enquantoVale(ENQUANTO_A_FORMA, retratoDoDono(dono, sistema, undefined, [], SEM_SELOS)),
      enquantoVale(ENQUANTO_A_MELODIA, retratoDoDono(dono, sistema, undefined, [], daMelodia)),
      // Sem a ordem (quem lê não sabe): "não sei", não liga.
      enquantoVale(ENQUANTO_A_FORMA, retratoDoDono(comAForma, sistema, undefined, [])),
    ]).toEqual([true, false, true, false])
  })
})
