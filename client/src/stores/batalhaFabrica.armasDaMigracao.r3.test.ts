// @vitest-environment node
/**
 * Migração das habilidades, rodada 3 (docs/design/migracao-habilidades/PLANO.md), pela loja da batalha de verdade, com fichas
 * inventadas: o ataque do item com "o alvo reage mesmo sem dano". O Atacar com a arma de dano 0 que atordoa no acerto espera
 * a reação do alvo (sem a opção, o golpe sem dano não deixa reagir e o Atordoado pega sempre); quem não reage fica Atordoado,
 * quem se esquiva não.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { PREFIXO_DA_ARMA_DA_MOCHILA } from '../lib/batalha/leituraDaFicha'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import type { Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import type { CarriedItem } from '../types/map'
import { criarBatalhaStore } from './batalhaFabrica'

const CENA = 'cena_do_bumerangue'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ATRIBUTOS = { forca: 30, agilidade: 40, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }
const ATORDOA = { versao: 1, acao: 'livre', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: 'Atordoado', duracao: 1, natureza: 'debuff' }] }

const bumerangue = (reageSemDano: boolean): CarriedItem => ({
  id: 'vaga_bumerangue_tonto',
  nome: 'Bumerangue Tonto',
  tipo: 'arremesso',
  equipado: true,
  regra: { ataque: { dano: 0, soma: '', acao: 'Ação Simples', alvos: 1, ...(reageSemDano ? { reageSemDano: true as const } : {}) }, arremesso: { recarga: { acao: 'Ação Livre', rodadas: 0 }, volta: true }, aoAcertar: ATORDOA },
})

/** A heroína ataca o Alvo com o Bumerangue; devolve a loja, o golpe e "o Alvo está Atordoado?". */
function atacarCom(arma: CarriedItem) {
  const heroina: Personagem = { ...ficha('Heroína', ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {}), mochila: [arma] }
  const alvo = ficha('Alvo', ATRIBUTOS, { hp: 500, sp: 0, escudo: 0 }, {})
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: heroina, lado: 'a' }, { ficha: alvo, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const turnos = loja.getState().cenas[CENA]?.turnos
  const doAlvo = turnos?.cartas.find((carta) => carta.nome === 'Alvo')?.tokenId ?? ''
  loja.getState().darVez(CENA, turnos?.cartas.find((carta) => carta.nome === 'Heroína')?.id ?? '')
  const agora = loja.getState().cenas[CENA]?.turnos
  if (agora?.vez == null) throw new Error('sem vez')
  const pedido: PedidoDeAcao = { tipo: 'atacar', armaId: `${PREFIXO_DA_ARMA_DA_MOCHILA}${arma.id}`, alvos: [{ tokenId: doAlvo, dano: 0 }], surpresa: false, perfurante: false }
  if (!loja.getState().agir(CENA, MESTRE, { cartaId: agora.vez, rodada: agora.rodada }, pedido)) throw new Error('o Atacar não saiu')
  const golpeId = loja.getState().cenas[CENA]?.turnos.golpes?.[0]?.id ?? ''
  const atordoado = () => JSON.stringify([loja.getState().cenas[CENA]?.turnos.selos ?? [], mesa.personagens().find((p) => p.nome === 'Alvo')]).includes('Atordoado')
  const esperaAReacao = () => {
    const golpe = loja.getState().cenas[CENA]?.turnos.golpes?.[0]
    return golpe !== undefined && golpe.alvos[0]?.saida === undefined
  }
  return { loja, doAlvo, golpeId, atordoado, esperaAReacao }
}

describe('rodada 3: o alvo reage ao Atacar sem dano', () => {
  it('com a opção, o golpe de dano 0 espera a reação (sem Atordoado ainda) e, sem reagir, o alvo fica Atordoado; sem a opção, pega na hora', () => {
    const com = atacarCom(bumerangue(true))
    const antes = [com.esperaAReacao(), com.atordoado()]
    com.loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: com.golpeId, tokenId: com.doAlvo })
    const sem = atacarCom(bumerangue(false))
    expect([...antes, com.atordoado(), sem.esperaAReacao(), sem.atordoado()]).toEqual([true, false, true, false, true])
  })

  it('com a opção, o alvo que se esquiva não fica Atordoado', () => {
    const com = atacarCom(bumerangue(true))
    com.loja.getState().reagir(CENA, MESTRE, { tipo: 'rolar', golpeId: com.golpeId, tokenId: com.doAlvo, modificador: 30 })
    com.loja.getState().reagir(CENA, MESTRE, { tipo: 'escolher', golpeId: com.golpeId, tokenId: com.doAlvo, saida: 'esquiva' })
    const cena = com.loja.getState().cenas[CENA]
    const daReacao = (cena?.registro ?? []).map((linha) => linha.texto).find((texto) => texto.includes('Bumerangue Tonto')) ?? ''
    expect([cena?.turnos.golpes?.length ?? 0, daReacao, com.atordoado()]).toEqual([0, expect.stringMatching(/esquiv/iu), false])
  })
})
