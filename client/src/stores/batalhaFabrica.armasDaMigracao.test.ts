// @vitest-environment node
/**
 * Migração das habilidades, etapa Armas (docs/design/migracao-habilidades/PLANO.md, rodada 2): as duas peças novas do
 * ATAQUE do item, pela loja da batalha de verdade, com fichas inventadas.
 * 1. "Usos por combate": depois de N Atacar com a arma nesta batalha, o próximo não sai (o motivo diz por quê).
 * 2. "Golpe furtivo": no Atacar com Surpresa, o dano multiplica pelo valor do item, depois do ×1,5 da Surpresa.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { PREFIXO_DA_ARMA_DA_MOCHILA } from '../lib/batalha/leituraDaFicha'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { numeroDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CarriedItem } from '../types/map'
import { criarBatalhaStore } from './batalhaFabrica'

const CENA = 'cena_das_armas'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ATRIBUTOS = { forca: 30, agilidade: 40, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }

/** A heroína com a arma equipada contra o Alvo (500 de vida, sem Escudo), a vez com ela. */
function batalhaCom(arma: CarriedItem) {
  const heroina: Personagem = { ...ficha('Heroína', ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {}), mochila: [arma] }
  const alvo = ficha('Alvo', { ...ATRIBUTOS, agilidade: 5 }, { hp: 500, sp: 0, escudo: 0 }, {})
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: heroina, lado: 'a' }, { ficha: alvo, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const turnos = loja.getState().cenas[CENA]?.turnos
  const cartaDaHeroina = turnos?.cartas.find((carta) => carta.nome === 'Heroína')?.id ?? ''
  const doAlvo = turnos?.cartas.find((carta) => carta.nome === 'Alvo')?.tokenId ?? ''
  loja.getState().darVez(CENA, cartaDaHeroina)
  // O dano do Atacar vai no pedido, como a mira o manda (o da arma, sem atributo); o host põe a Surpresa e os multiplicadores.
  const ataque = (surpresa: boolean): PedidoDeAcao => ({ tipo: 'atacar', armaId: `${PREFIXO_DA_ARMA_DA_MOCHILA}${arma.id}`, alvos: [{ tokenId: doAlvo, dano: arma.regra?.ataque?.dano ?? 0 }], surpresa, perfurante: false })
  const vez = () => {
    const agora = loja.getState().cenas[CENA]?.turnos
    return agora?.vez == null ? null : { cartaId: agora.vez, rodada: agora.rodada }
  }
  const vidaDoAlvo = () => numeroDaFicha(mesa.personagens().find((personagem) => personagem.nome === 'Alvo')?.recursos ?? {}, 'hp')
  return { loja, cartaDaHeroina, doAlvo, ataque, vez, vidaDoAlvo }
}

describe('etapa Armas: as peças novas do ataque do item', () => {
  it('usos por combate 1: o Bumerangue ataca uma vez; na vez seguinte da heroína o Atacar com ele é recusado com o motivo', () => {
    const bumerangue: CarriedItem = {
      id: 'vaga_bumerangue',
      nome: 'Bumerangue',
      tipo: 'arremesso',
      equipado: true,
      regra: { ataque: { dano: 10, soma: '', acao: 'Ação Simples', alvos: 1, usosPorCombate: 1 }, arremesso: { recarga: { acao: 'Ação Livre', rodadas: 0 }, volta: true } },
    }
    const { loja, cartaDaHeroina, doAlvo, ataque, vez } = batalhaCom(bumerangue)
    const primeira = vez()
    if (primeira === null) throw new Error('sem vez')
    expect(loja.getState().agir(CENA, MESTRE, primeira, ataque(false))).toBe(true)
    const golpeId = loja.getState().cenas[CENA]?.turnos.golpes?.[0]?.id ?? ''
    loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId, tokenId: doAlvo })
    loja.getState().passarVez(CENA, MESTRE)
    loja.getState().darVez(CENA, cartaDaHeroina)
    const segunda = vez()
    expect(segunda === null ? 'sem vez' : loja.getState().motivoDoAgir(CENA, MESTRE, segunda, ataque(false))).toBe('Bumerangue: o uso deste combate já foi')
  })

  it('golpe furtivo ×3: a Adaga Inventada (dano 20, sem atributo) com Surpresa tira 20 × 1,5 × 3 = 90', () => {
    const adaga: CarriedItem = { id: 'vaga_adaga', nome: 'Adaga Inventada', tipo: 'corpo', equipado: true, regra: { ataque: { dano: 20, soma: '', acao: 'Ação Simples', alvos: 1, furtivo: 3 } } }
    const { loja, ataque, vez, vidaDoAlvo } = batalhaCom(adaga)
    const agora = vez()
    if (agora === null) throw new Error('sem vez')
    expect(loja.getState().agir(CENA, MESTRE, agora, ataque(true))).toBe(true)
    expect(vidaDoAlvo()).toBe(500 - 90)
  })
})
