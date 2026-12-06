// @vitest-environment node
/**
 * Migração das habilidades, etapa Armas (docs/design/migracao-habilidades/PLANO.md, rodada 2), o balanceador com fichas
 * inventadas: a luta automática (o motor de verdade e o robô) com a arma de "usos por combate". O robô ataca com ela até
 * acabarem os usos e depois deixa a arma de fora (`armasUtilizaveis` em robo.ts), em vez de perder a vez pedindo o Atacar
 * que o host recusa.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { Personagem } from '../personagem'
import type { CarriedItem } from '../../types/map'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS = 40

const BUMERANGUE: CarriedItem = {
  id: 'vaga_bumerangue',
  nome: 'Bumerangue Inventado',
  tipo: 'arremesso',
  equipado: true,
  regra: { ataque: { dano: 30, soma: '', acao: 'Ação Simples', alvos: 1, usosPorCombate: 2 }, arremesso: { recarga: { acao: 'Ação Livre', rodadas: 0 }, volta: true } },
}

/** O registro de `PASSOS` passos da dona do Bumerangue (lado a) contra o Boneco de muita vida. */
function registro(dona: Personagem): string[] {
  const boneco = ficha('Boneco', { forca: 1, agilidade: 1 }, { hp: 5000, sp: 0, escudo: 0 }, {})
  const lutadores = lutadoresDe([{ ficha: dona, lado: 'a' }, { ficha: boneco, lado: 'b' }])
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: 'simples' } })
  for (let passo = 0; passo < PASSOS && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return luta.cena().registro.map((linha) => linha.texto)
}

describe('etapa Armas no balanceador', () => {
  it('usos por combate 2: o robô ataca 2 vezes com o Bumerangue e depois segue sem ele (com a mão nua), sem perder vezes', () => {
    const base = ficha('Inventada', { forca: 10, agilidade: 10 }, { hp: 500, sp: 50, escudo: 0 }, {})
    const linhas = registro({ ...base, mochila: [BUMERANGUE] })
    const comOBumerangue = linhas.filter((texto) => texto.startsWith('Inventada') && texto.includes('Bumerangue Inventado') && !texto.includes('volta'))
    const golpesDaDona = linhas.filter((texto) => texto.startsWith('Inventada') && /: \d+/u.test(texto))
    expect([comOBumerangue.length, golpesDaDona.length > comOBumerangue.length]).toEqual([2, true])
  })
})
