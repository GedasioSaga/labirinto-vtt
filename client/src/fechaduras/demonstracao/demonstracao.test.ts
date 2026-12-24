import { describe, expect, it } from 'vitest'
import { ARROMBAR_SEM_TELA, maoDoArrombar } from '../arrombar/mao'
import { cofreSemTela, EXEMPLO_DO_COFRE, EXEMPLO_DO_COFRE_MUDO, maoDoCofre } from '../cofre/mao'
import { LOCK_PICK_SEM_TELA, maoDoLockPick } from '../lockpick/mao'
import { maoDoMecanismo, MECANISMO_SEM_TELA } from '../mecanismo/mao'
import { maoDasRunas, RUNAS_SEM_TELA } from '../runas/mao'
import { maoDaSenha, SENHA_SEM_TELA } from '../senha/mao'
import { jogarSozinha, TETO_DA_DEMONSTRACAO_MS } from './mao'

/** 60 quadros por segundo, 30, e o aparelho que engasga. */
const QUADROS_MS = [1000 / 60, 1000 / 30, 70] as const
const SEMENTES = Array.from({ length: 100 }, (_, i) => i * 7_919 + 1)

/** Cada tipo com a mão e o jogo de verdade; o tipo de cada partida fica fechado aqui dentro. */
const JOGOS: Readonly<Record<string, (semente: number, quadroMs: number) => { venceu: boolean; ms: number }>> = {
  lockpick: (semente, quadroMs) => jogarSozinha(LOCK_PICK_SEM_TELA, maoDoLockPick(), semente, quadroMs),
  arrombar: (semente, quadroMs) => jogarSozinha(ARROMBAR_SEM_TELA, maoDoArrombar(), semente, quadroMs),
  cofre: (semente, quadroMs) => jogarSozinha(cofreSemTela(EXEMPLO_DO_COFRE), maoDoCofre(), semente, quadroMs),
  'cofre sem o clique': (semente, quadroMs) => jogarSozinha(cofreSemTela(EXEMPLO_DO_COFRE_MUDO), maoDoCofre(), semente, quadroMs),
  runas: (semente, quadroMs) => jogarSozinha(RUNAS_SEM_TELA, maoDasRunas(), semente, quadroMs),
  mecanismo: (semente, quadroMs) => jogarSozinha(MECANISMO_SEM_TELA, maoDoMecanismo(), semente, quadroMs),
  senha: (semente, quadroMs) => jogarSozinha(SENHA_SEM_TELA, maoDaSenha(), semente, quadroMs),
}

describe('"Ver como é" das fechaduras: a mão joga a regra de verdade', () => {
  it.each(Object.keys(JOGOS))('%s: abre em 100 de 100 sementes, em qualquer aparelho, dentro de 15 s', (tipo) => {
    for (const quadroMs of QUADROS_MS) {
      const partidas = SEMENTES.map((semente) => JOGOS[tipo](semente, quadroMs))
      expect(partidas.filter((p) => p.venceu).length, `${tipo} a ${Math.round(quadroMs)} ms por quadro`).toBe(100)
      expect(Math.max(...partidas.map((p) => p.ms))).toBeLessThanOrEqual(TETO_DA_DEMONSTRACAO_MS)
    }
  })
})
