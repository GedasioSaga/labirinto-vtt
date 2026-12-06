// @vitest-environment node
/**
 * Transformações, etapa M1 (docs/design/transformacoes/PLANO.md, D1 e D12): a forma montada pelo Salvar do editor
 * (`formaMontada` do laboratório) na store do app, sobre a mesa em memória. Tudo entra por `agir` e `desligar`.
 *
 * D1: a Fadiga que tira 50% de todos os atributos, contada com a ficha SEM a forma (Agi 40 + 20 da forma -> tira 20).
 * D12: o Desfazer recusado na forma "não deixa desligar antes do fim da batalha"; o Encerrar desliga.
 * M2b (D1, `fadigaMaximos`): a mesma Fadiga também no máximo de HP e de SP; o atual acima é cortado e não volta.
 */
import { describe, expect, it } from 'vitest'
import { maximoComposto } from '../lib/ajusteDaFicha'
import { proporcaoParaJogador, recursoDeVida, vidaDoPersonagem } from '../lib/vidaDaFicha'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { formaMontada } from '../lib/laboratorio/personas.testkit'
import type { VezEsperada } from '../lib/batalha/ponte'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { numeroDaFicha, type CartaoDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ATRIBUTOS = { forca: 30, agilidade: 40, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

function batalha(dono: Personagem): { loja: LojaDaBatalha; mesa: MesaEmMemoria } {
  const lobo = ficha('Lobo', ATRIBUTOS, { hp: 500, sp: 50, escudo: 0 }, {})
  const mesa = criarMesaEmMemoria(SISTEMA_DO_TESTE, lutadoresDe([{ ficha: dono, lado: 'a' }, { ficha: lobo, lado: 'b' }]))
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  const combatentes = combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id)))
  loja.getState().ligar(CENA, {}, { combatentes, regras: null, desempate: 'd20' })
  return { loja, mesa }
}

function cena(loja: LojaDaBatalha): BatalhaDaCena {
  const atual = loja.getState().cenas[CENA]
  if (atual === undefined) throw new Error('a batalha não ligou')
  return atual
}

function naVezDe(loja: LojaDaBatalha, nome: string): VezEsperada {
  for (let i = 0; i < 10; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

function kael(mesa: MesaEmMemoria): Personagem {
  const achada = mesa.personagens().find((candidato) => candidato.nome === 'Kael')
  if (achada === undefined) throw new Error('sem Kael')
  return achada
}

/** A ficha do Kael com a forma na aba Transformações, e a forma. */
function comAForma(partes: Parameters<typeof formaMontada>[2]): { dono: Personagem; forma: CartaoDaFicha } {
  const base = ficha('Kael', ATRIBUTOS, { hp: 500, sp: 200, escudo: 0 }, {})
  const forma = formaMontada('Fúria', base, partes)
  return { dono: { ...base, abas: { ...base.abas, transformacoes: [forma] } }, forma }
}

describe('M1: a Fadiga em % e o "não deixa desligar" na store', () => {
  it('D1: ao desfazer, a Fadiga tira 50% de cada atributo da ficha sem a forma (Agi -20, For -15) e o HP atual não muda', () => {
    const { dono, forma } = comAForma({ mods: [{ atributo: 'agilidade', valor: 20 }], fadiga: true, fadigaTurnos: 2, fadigaPorcento: 50 })
    const { loja, mesa } = batalha(dono)
    const vez = naVezDe(loja, 'Kael')
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'transformar', cartaoId: forma.id, acao: 'livre', trocarImagem: false })).toBe(true)
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'destransformar', cartaoId: forma.id })).toBe(true)
    const tokenId = cena(loja).turnos.cartas.find((carta) => carta.nome === 'Kael')?.tokenId
    const mods = (cena(loja).turnos.selos ?? []).filter((selo) => selo.tokenId === tokenId && selo.nome === 'Fadiga').flatMap((selo) => selo.mods ?? [])
    const de = (alvo: string): number | undefined => mods.find((mod) => mod.alvo === alvo)?.delta
    expect([de('agilidade'), de('forca'), de('percepcao'), mods.length, numeroDaFicha(kael(mesa).recursos, 'hp')]).toEqual([-20, -15, -10, 8, 500])
  })

  it('D12: o Desfazer da forma travada é recusado (ela segue ligada) e o Encerrar a desliga', () => {
    const { dono, forma } = comAForma({ travada: true })
    const { loja, mesa } = batalha(dono)
    const vez = naVezDe(loja, 'Kael')
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'transformar', cartaoId: forma.id, acao: 'livre', trocarImagem: false })).toBe(true)
    const desfez = loja.getState().agir(CENA, MESTRE, vez, { tipo: 'destransformar', cartaoId: forma.id })
    const ligadaDepoisDoDesfazer = kael(mesa).cartoesAtivos.includes(forma.id)
    loja.getState().desligar(CENA)
    expect([desfez, ligadaDepoisDoDesfazer, kael(mesa).cartoesAtivos.includes(forma.id)]).toEqual([false, true, false])
  })
})

/** Passa a vez até a Fadiga do Kael sair (ou o teto de vezes); devolve quantas Fadigas sobraram. */
function ateAFadigaAcabar(loja: LojaDaBatalha): number {
  const fadigas = (): number => {
    const tokenId = cena(loja).turnos.cartas.find((carta) => carta.nome === 'Kael')?.tokenId
    return (cena(loja).turnos.selos ?? []).filter((selo) => selo.tokenId === tokenId && selo.nome === 'Fadiga').length
  }
  for (let i = 0; i < 8 && fadigas() > 0; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) break
    expect(loja.getState().passarVez(CENA, MESTRE, { cartaId: turnos.vez, rodada: turnos.rodada })).toBe(true)
  }
  return fadigas()
}

/** [máximo de HP, HP atual, máximo de SP, a barra de vida que o recorte do jogador recebe (em centésimos)] do Kael na mesa. */
function hpESp(mesa: MesaEmMemoria): number[] {
  const atual = kael(mesa)
  const recurso = recursoDeVida(SISTEMA_DO_TESTE)
  const vida = recurso === null ? null : vidaDoPersonagem(atual, recurso)
  return [maximoComposto(atual, 'hp').total, numeroDaFicha(atual.recursos, 'hp'), maximoComposto(atual, 'sp').total, vida === null ? -1 : proporcaoParaJogador(vida).current]
}

describe('M2b: a Fadiga também no máximo de HP e SP (D1, fadigaMaximos)', () => {
  it('ao desfazer, o máximo de HP e de SP cai 50% e o HP atual é cortado; quando a Fadiga acaba, o máximo volta e o atual não', () => {
    const { dono, forma } = comAForma({ fadiga: true, fadigaTurnos: 1, fadigaPorcento: 50, fadigaMaximos: true })
    const { loja, mesa } = batalha(dono)
    const vez = naVezDe(loja, 'Kael')
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'transformar', cartaoId: forma.id, acao: 'livre', trocarImagem: false })).toBe(true)
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'destransformar', cartaoId: forma.id })).toBe(true)
    const durante = hpESp(mesa)
    const sobraram = ateAFadigaAcabar(loja)
    expect([durante, sobraram, hpESp(mesa)]).toEqual([[250, 250, 100, 100], 0, [500, 250, 200, 50]])
  })

  it('o Encerrar com a Fadiga de pé devolve o máximo de HP e de SP (o atual cortado fica)', () => {
    const { dono, forma } = comAForma({ fadiga: true, fadigaTurnos: 3, fadigaPorcento: 50, fadigaMaximos: true })
    const { loja, mesa } = batalha(dono)
    const vez = naVezDe(loja, 'Kael')
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'transformar', cartaoId: forma.id, acao: 'livre', trocarImagem: false })).toBe(true)
    expect(loja.getState().agir(CENA, MESTRE, vez, { tipo: 'destransformar', cartaoId: forma.id })).toBe(true)
    const durante = hpESp(mesa)
    loja.getState().desligar(CENA)
    expect([durante, hpESp(mesa)]).toEqual([[250, 250, 100, 100], [500, 250, 200, 50]])
  })
})
