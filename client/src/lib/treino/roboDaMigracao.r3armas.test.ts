// @vitest-environment node
/**
 * Migração das habilidades, rodada 3 (docs/design/migracao-habilidades/PLANO.md), o balanceador com fichas inventadas: a luta
 * automática (o motor de verdade e o robô) com a arma de dano 0 que atordoa no acerto e tem "o alvo reage mesmo sem dano". O
 * Boneco reage ao Atacar dela (o robô rola a reação), em vez de tomar o Atordoado sem reagir.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { Personagem } from '../personagem'
import type { CarriedItem } from '../../types/map'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'

const SEMENTE = 9
const PASSOS = 16
const ATORDOA = { versao: 1, acao: 'livre', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: 'Atordoado', duracao: 1, natureza: 'debuff' }] }

const bumerangue = (reageSemDano: boolean): CarriedItem => ({
  id: 'vaga_bumerangue_tonto',
  nome: 'Bumerangue Tonto',
  tipo: 'arremesso',
  equipado: true,
  regra: { ataque: { dano: 0, soma: '', acao: 'Ação Simples', alvos: 1, ...(reageSemDano ? { reageSemDano: true as const } : {}) }, arremesso: { recarga: { acao: 'Ação Livre', rodadas: 0 }, volta: true }, aoAcertar: ATORDOA },
})

/** As linhas do registro com o Bumerangue, em `PASSOS` passos da dona (lado a) contra o Boneco. */
function comOBumerangue(reageSemDano: boolean): string[] {
  const base = ficha('Inventada', { forca: 10, agilidade: 10 }, { hp: 500, sp: 50, escudo: 0 }, {})
  const dona: Personagem = { ...base, mochila: [bumerangue(reageSemDano)] }
  const boneco = ficha('Boneco', { forca: 1, agilidade: 30 }, { hp: 5000, sp: 0, escudo: 0 }, {})
  const luta = comecarLuta({ sistema: SISTEMA_DO_TESTE, lutadores: lutadoresDe([{ ficha: dona, lado: 'a' }, { ficha: boneco, lado: 'b' }]), semente: SEMENTE, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia: 'simples' } })
  for (let passo = 0; passo < PASSOS && luta.resumo() === null; passo++) {
    if (luta.passo() === null) break
  }
  return luta.cena().registro.map((linha) => linha.texto).filter((texto) => texto.includes('Bumerangue Tonto') && !texto.includes('volta'))
}

describe('rodada 3 no balanceador: o alvo reage mesmo sem dano', () => {
  it('o robô ataca com o Bumerangue de dano 0 e o Boneco reage (não é "sem reação"), em vez de tomar o Atordoado sem reagir', () => {
    const linhas = comOBumerangue(true)
    expect([linhas.length > 0, linhas.filter((texto) => texto.includes('sem reação')).length, linhas]).toEqual([true, 0, linhas])
  })
})
