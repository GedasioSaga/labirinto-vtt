// @vitest-environment node
/**
 * L3 DO LABORATÓRIO (GUA, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L3, teste 3): o robô do balanceador e a guarda.
 * Bastião e Clériga contra 2 Marinheiros, 20 lutas (`rodarBalanco`, a luta automática do "Testar"): o Bastião põe o
 * "Guardado" na Clériga (nunca nele), a Guarda aparece nas "mais usadas" e a luta típica mostra o dano indo para ele
 * (`COBERTURA_DAS_OPCOES_DO_DANO_CURA.guarda`, opção `apoio`).
 */
import { describe, expect, it } from 'vitest'
import { bastiao, cleriga, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { rodarBalanco } from './balanceador'
import { lutadoresDe, MARINHEIRO } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 3012
const LUTAS = 20

describe('L3 do laboratório: o robô e a guarda', () => {
  it('em 20 lutas contra 2 Marinheiros, o Bastião usa a Guarda na Clériga e ela aparece nas mais usadas', () => {
    const lutadores = lutadoresDe([
      { ficha: bastiao.ficha, lado: 'a' },
      { ficha: cleriga.ficha, lado: 'a' },
      { ficha: MARINHEIRO, lado: 'b' },
      { ficha: MARINHEIRO, lado: 'b' },
    ])
    const balanco = rodarBalanco({ sistema: SISTEMA_DO_LABORATORIO, lutadores, semente: SEMENTE, n: LUTAS, opcoes: OPCOES_DO_BALANCEADOR })
    expect(balanco.tecnicas.map((tecnica) => `${tecnica.quem}: ${tecnica.nome}`)).toContain('Bastião: Guarda')
    const registro = balanco.tipica?.registro ?? []
    expect(registro.some((texto) => texto.includes('Guarda') && texto.includes('Clériga'))).toBe(true)
    expect(registro.some((texto) => texto.includes('foi para Bastião'))).toBe(true)
  })
})
