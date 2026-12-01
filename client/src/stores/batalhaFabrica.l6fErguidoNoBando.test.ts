// @vitest-environment node
/**
 * L6f DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou da L6e" (a)): o caído erguido entra de
 * verdade na carta do bando de quem o ergueu, pela store do app sobre a mesa em memória do treino. O Erguer marca o selo,
 * as cartas próprias saem da ordem e voltam ao lugar com o Desfazer, com o mestre tirando o selo ou com o erguido caindo
 * de novo; nunca apaga a ficha nem o token (o fim da luta também não).
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { brakka, comAs, erguer, morvath, rosa, SISTEMA_DO_LABORATORIO, yume } from '../lib/laboratorio/personas.testkit'
import { numeroDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { semOsCaidos } from './batalha/naMesa'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_l6f'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ERGUER = erguer(morvath.ficha)
const brakkaCaido: Personagem = { ...brakka.ficha, recursos: { ...brakka.ficha.recursos, hp: 0 } }

function batalha(): { loja: LojaDaBatalha; mesa: MesaEmMemoria; cena: () => BatalhaDaCena } {
  const lutadores = lutadoresDe([
    { ficha: yume.ficha, lado: 'a' },
    { ficha: comAs(morvath.ficha, [ERGUER]), lado: 'a' },
    { ficha: rosa.ficha, lado: 'b' },
    { ficha: brakkaCaido, lado: 'b' },
  ])
  const mesa = criarMesaEmMemoria(SISTEMA_DO_LABORATORIO, lutadores)
  const loja = criarBatalhaStore(mesa, { rolarD20: () => 10, outraBatalhaLigada: () => false })
  const tokens = mesa.tokens()
  loja.getState().ligar(CENA, {}, { combatentes: combatentesIniciais(tokens, mesa.personagens(), mesa.sistema(), new Set(tokens.map((token) => token.id))), regras: null, desempate: 'd20' })
  const cena = (): BatalhaDaCena => {
    const atual = loja.getState().cenas[CENA]
    if (atual === undefined) throw new Error('a batalha não ligou')
    return atual
  }
  return { loja, mesa, cena }
}

function tokenDe(cena: () => BatalhaDaCena, nome: string): string {
  const carta = cena().turnos.cartas.find((candidata) => candidata.nome === nome)
  if (carta === undefined) throw new Error(`sem a carta de ${nome}`)
  return carta.tokenId
}

/** Passa a vez até a do Morvath e ergue o Brakka. Devolve o token do Brakka e a ordem de antes. */
function erguerOBrakka(loja: LojaDaBatalha, cena: () => BatalhaDaCena): { brakkaTok: string; ordemAntes: string[] } {
  const brakkaTok = tokenDe(cena, 'Brakka')
  for (let i = 0; i < 8; i += 1) {
    const { turnos } = cena()
    const vez = { cartaId: turnos.vez ?? '', rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === 'Morvath') {
      const ordemAntes = turnos.cartas.map((carta) => carta.id)
      const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId: ERGUER.id, armaId: null, alvos: [{ tokenId: brakkaTok, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: {} }
      expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
      return { brakkaTok, ordemAntes }
    }
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error('a vez do Morvath não chegou')
}

const nomesDaOrdem = (cena: () => BatalhaDaCena): string[] => cena().turnos.cartas.map((carta) => carta.nome ?? carta.id)
const membrosDe = (cena: () => BatalhaDaCena): string[] => (cena().turnos.invocados ?? []).map((invocado) => invocado.nome)
const hpDe = (mesa: MesaEmMemoria, nome: string): number => numeroDaFicha(mesa.personagens().find((personagem) => personagem.nome === nome)?.recursos ?? {}, 'hp')

describe('L6f: o erguido na carta do bando de quem ergueu', () => {
  it('o Erguer tira a carta do Brakka e o põe no bando do Morvath; o Desfazer devolve a carta ao mesmo lugar', () => {
    const { loja, cena } = batalha()
    const { ordemAntes } = erguerOBrakka(loja, cena)
    expect(nomesDaOrdem(cena)).not.toContain('Brakka')
    expect(nomesDaOrdem(cena)).toContain('Bando de Morvath')
    expect(nomesDaOrdem(cena).indexOf('Bando de Morvath')).toBe(nomesDaOrdem(cena).indexOf('Morvath') + 1)
    expect(membrosDe(cena)).toEqual(['Brakka'])
    const membro = cena().turnos.invocados?.[0]
    expect(membro?.donoPersonagemId).toBe(cena().turnos.cartas.find((carta) => carta.nome === 'Morvath')?.personagemId)
    expect(membro?.blocos).toBeGreaterThan(0)
    const linha = [...cena().registro].reverse().find((umaLinha) => umaLinha.texto.includes('Erguer'))
    if (linha === undefined) throw new Error('sem a linha do Erguer')
    expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    expect(cena().turnos.cartas.map((carta) => carta.id)).toEqual(ordemAntes)
    expect(membrosDe(cena)).toEqual([])
  })

  it('o mestre tira o Erguido ou o Brakka cai de novo: a carta dele volta (caído) e a ficha e o token ficam, também no fim da luta', () => {
    const { loja, mesa, cena } = batalha()
    const { brakkaTok, ordemAntes } = erguerOBrakka(loja, cena)
    // Cair de novo: o selo sai na linha do dano (a parte "selo" volta com o Desfazer) e o bando o devolve.
    const brakkaId = cena().turnos.invocados?.[0]?.personagemId ?? ''
    mesa.ajustarPersonagem(brakkaId, (atual) => ({ ...atual, recursos: { ...atual.recursos, hp: 0 } }))
    const caidos = semOsCaidos(mesa, CENA, cena().turnos)
    expect(caidos.partes.map((parte) => parte.tipo)).toEqual(['selo'])
    expect((caidos.turnos.selos ?? []).filter((selo) => selo.tokenId === brakkaTok).map((selo) => selo.nome)).not.toContain('Erguido')
    expect(mesa.tokens().some((token) => token.id === brakkaTok)).toBe(true)
    // O mestre tira o selo pela tela: a carta volta ao lugar, sem o bando.
    mesa.ajustarPersonagem(brakkaId, (atual) => ({ ...atual, recursos: { ...atual.recursos, hp: 50 } }))
    const erguido = (cena().turnos.selos ?? []).find((selo) => selo.tokenId === brakkaTok && selo.nome === 'Erguido')
    if (erguido === undefined) throw new Error('sem o Erguido')
    expect(loja.getState().tirarSelo(CENA, erguido.id)).toBe(true)
    expect(cena().turnos.cartas.map((carta) => carta.id)).toEqual(ordemAntes)
    expect(membrosDe(cena)).toEqual([])
    // O fim da luta com ele no bando não apaga a ficha (o invocado de verdade sairia).
    const linha = [...cena().registro].reverse().find((umaLinha) => umaLinha.texto.includes('tirou'))
    if (linha === undefined) throw new Error('sem a linha do mestre')
    expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
    expect(membrosDe(cena)).toEqual(['Brakka'])
    loja.getState().desligar(CENA)
    expect(hpDe(mesa, 'Brakka')).toBe(50)
    expect(mesa.tokens().some((token) => token.id === brakkaTok)).toBe(true)
  })
})
