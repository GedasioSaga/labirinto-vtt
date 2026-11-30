// @vitest-environment node
/**
 * L4 DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L4, teste 1, a outra metade; SOS 1 e 2): o
 * "Enquanto" da passiva. O Limiar Sangrento do Brakka (+20 de Força enquanto a vida dele estiver abaixo de 30%) liga
 * ao cair abaixo e desliga ao curar, conferido a cada leitura da mesma ficha. O dano que sai com ele, na luta de verdade,
 * é o caso do robô (`lib/treino/roboDoEnquanto.test.ts`).
 */
import { describe, expect, it } from 'vitest'
import { comOBonusDasPassivas } from './passivaEnquanto'
import { brakkaComOLimiar, LIMIAR_DO_LIMIAR } from '../laboratorio/limiarSangrento.testkit'
import { SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'

describe('o "Enquanto" da passiva (L4, SOS 1 e 2): o Limiar Sangrento', () => {
  it('(1) liga ao cair abaixo de 30% e desliga ao curar, a cada leitura da mesma ficha', () => {
    const forcaA = (hp: number): number => (comOBonusDasPassivas(undefined, brakkaComOLimiar(hp), SISTEMA_DO_LABORATORIO, undefined)?.['forca'] ?? []).reduce((soma, parte) => soma + parte.delta, 0)
    // Cheio (600), caído (150, 25%), curado (480, 80%): o +20 só no meio.
    expect([600, 150, 480].map(forcaA)).toEqual([0, LIMIAR_DO_LIMIAR, 0])
  })
})
