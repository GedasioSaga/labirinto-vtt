// @vitest-environment node
/**
 * L3 DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L3, teste 2): o "Age fora da vez" (FORA), pela
 * store do app (`criarBatalhaStore`) sobre a mesa em memória do treino, com a Mira, a Presa e o Bastião das personas. A
 * Mira usa o "Comando: Ataque!" (Ação Bônus) na Presa, que ganha o golpe fora da vez. No máximo 2 testes por caso.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from './combate'
import type { VezEsperada } from './ponte'
import { combatentesIniciais, type AutorDaAcao } from './turnos'
import { numeroDaFicha, type Personagem } from '../personagem'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../treino/mesaEmMemoria'
import { bastiao, comAs, comDano, mira, presa, SISTEMA_DO_LABORATORIO, tecnica } from '../laboratorio/personas.testkit'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from '../../stores/batalhaFabrica'

const CENA = 'cena_da_batalha'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const SP_DA_MORDIDA = 30

function batalha(daMira: Personagem, daPresa: Personagem): { loja: LojaDaBatalha; mesa: MesaEmMemoria } {
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadoresDe([{ ficha: daMira, lado: 'a' }, { ficha: daPresa, lado: 'a' }, { ficha: bastiao.ficha, lado: 'b' }]))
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
  for (let i = 0; i < 4; i += 1) {
    const { turnos } = cena(loja)
    if (turnos.vez === null) throw new Error('sem vez')
    const vez = { cartaId: turnos.vez, rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) return vez
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

function token(loja: LojaDaBatalha, nome: string): string {
  const achada = cena(loja).turnos.cartas.find((carta) => carta.nome === nome)
  if (achada === undefined) throw new Error(`sem a carta de ${nome}`)
  return achada.tokenId
}

function cartaoDe(mesa: MesaEmMemoria, dono: string, nome: string): string {
  const achado = mesa.personagens().find((personagem) => personagem.nome === dono)
  const cartao = achado === undefined ? undefined : Object.values(achado.abas).flat().find((candidato) => candidato.nome === nome)
  if (cartao === undefined) throw new Error(`sem a técnica ${nome} de ${dono}`)
  return cartao.id
}

function sp(mesa: MesaEmMemoria, nome: string): number {
  const achada = mesa.personagens().find((candidato) => candidato.nome === nome)
  if (achada === undefined) throw new Error(`sem ${nome}`)
  return numeroDaFicha(achada.recursos, 'sp')
}

/** A vez da Mira com 1 Ação Bônus dada pelo mestre (no One Piece a Bônus só existe quando o mestre dá). */
function vezDaMiraComBonus(loja: LojaDaBatalha): VezEsperada {
  const vez = naVezDe(loja, 'Mira')
  expect(loja.getState().darAcoesExtras(CENA, vez.cartaId, { simples: 0, bonus: 1, mov: 0, duracao: 'rodada' })).toBe(true)
  return vez
}

/** A técnica de apoio da Mira na Presa (sem dano: o golpe resolve na hora). */
function comandoNaPresa(loja: LojaDaBatalha, mesa: MesaEmMemoria, nome: string): PedidoDeAcao {
  return { tipo: 'habilidade', cartaoId: cartaoDe(mesa, 'Mira', nome), armaId: null, alvos: [{ tokenId: token(loja, 'Presa'), dano: null }], surpresa: false, perfurante: false, custo: null, acao: null }
}

const atacarOBastiao = (loja: LojaDaBatalha, contraDe: string): PedidoDeAcao => ({ tipo: 'atacar', armaId: null, alvos: [{ tokenId: token(loja, 'Bastião'), dano: 35 }], surpresa: false, perfurante: false, contraDe })

describe('o "Age fora da vez" (L3, FORA)', () => {
  it('(2) a Mira usa o Comando: Ataque!: a Presa ganha o golpe fora da vez, só o Atacar e de graça; o Desfazer tira', () => {
    const { loja, mesa } = batalha(mira.ficha, presa.ficha)
    const vez = vezDaMiraComBonus(loja)
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, vez, comandoNaPresa(loja, mesa, 'Comando: Ataque!'))).toBeNull()
    expect(loja.getState().agir(CENA, MESTRE, vez, comandoNaPresa(loja, mesa, 'Comando: Ataque!'))).toBe(true)
    const [ganho, ...outros] = cena(loja).turnos.contras ?? []
    expect(outros).toEqual([])
    expect(ganho).toMatchObject({ tokenId: token(loja, 'Presa'), atacanteTokenId: token(loja, 'Mira'), so: 'atacar', deGraca: true, origem: 'Comando: Ataque!' })
    if (ganho === undefined) return
    const linha = cena(loja).registro.find((item) => item.texto.includes('Comando: Ataque!'))
    expect(linha?.texto).toContain('Presa age fora da vez: só Atacar, de graça')
    // Só o permitido: o Mover e a Habilidade são recusados com o motivo.
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, null, { tipo: 'mover', contraDe: ganho.golpeId })).toBe('Esta ação fora da vez é só Atacar')
    const mordida: PedidoDeAcao = { tipo: 'habilidade', cartaoId: cartaoDe(mesa, 'Presa', 'Mordida'), armaId: null, alvos: [{ tokenId: token(loja, 'Bastião'), dano: 20 }], surpresa: false, perfurante: false, custo: null, acao: null, contraDe: ganho.golpeId }
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, null, mordida)).toBe('Esta ação fora da vez é só Atacar')
    // O Desfazer da linha do comando tira a ação guardada.
    if (linha === undefined) return
    expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    expect(cena(loja).turnos.contras ?? []).toEqual([])
    expect(loja.getState().agir(CENA, MESTRE, null, atacarOBastiao(loja, ganho.golpeId))).toBe(false)
  })

  it('só a técnica X, de graça: a Presa morde sem pagar o SP, o Atacar é recusado e a mordida fora da vez não gera outra ação', () => {
    const daPresa = comAs({ ...presa.ficha, abas: {} }, [
      // A Mordida que custa SP e que, sozinha, também daria uma ação fora da vez a quem usa (a cadeia que o teto barra).
      tecnica('Mordida', presa.ficha, (golpe) => ({ ...golpe, custos: [{ recurso: 'sp', quanto: { fixo: SP_DA_MORDIDA }, quando: 'aoUsar' }], dano: comDano(golpe, 20), efeitos: [{ tipo: 'foraDaVez', acao: 'qualquer', deGraca: false, de: 'quemUsa' }] })),
    ])
    const daMira = comAs(mira.ficha, [tecnica('Comando: Morda!', mira.ficha, (buff) => ({ ...buff, custos: [], efeitos: [{ tipo: 'foraDaVez', acao: { tecnica: 'mordida' }, deGraca: true, de: 'alvo' }] }), 'buff')])
    const { loja, mesa } = batalha(daMira, daPresa)
    const spAntes = sp(mesa, 'Presa')
    expect(loja.getState().agir(CENA, MESTRE, vezDaMiraComBonus(loja), comandoNaPresa(loja, mesa, 'Comando: Morda!'))).toBe(true)
    const ganho = cena(loja).turnos.contras?.[0]
    expect(ganho?.so).toEqual({ tecnica: 'mordida' })
    if (ganho === undefined) return
    expect(loja.getState().motivoDoAgir(CENA, MESTRE, null, atacarOBastiao(loja, ganho.golpeId))).toBe('Esta ação fora da vez é só mordida')
    const mordida: PedidoDeAcao = { tipo: 'habilidade', cartaoId: cartaoDe(mesa, 'Presa', 'Mordida'), armaId: null, alvos: [{ tokenId: token(loja, 'Bastião'), dano: 20 }], surpresa: false, perfurante: false, custo: null, acao: null, contraDe: ganho.golpeId }
    expect(loja.getState().agir(CENA, MESTRE, null, mordida)).toBe(true)
    expect(sp(mesa, 'Presa')).toBe(spAntes)
    expect(cena(loja).turnos.contras ?? []).toEqual([])
    expect(cena(loja).registro.some((item) => item.texto.includes('ninguém age fora da vez: o golpe fora da vez não gera outro'))).toBe(true)
  })
})
