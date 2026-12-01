// @vitest-environment node
/**
 * L6c DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou" (b)): o Desfazer do Encantar e do
 * Erguer, pela store do app sobre a mesa em memória do treino. O Desfazer da linha da técnica tira o selo, e com ele o
 * lado de quem pôs (o "Luta por quem pôs"); no Erguer, a vida do caído volta a 0.
 */
import { describe, expect, it } from 'vitest'
import type { PedidoDeAcao } from '../lib/batalha/combate'
import { lutamPorQuemPos } from '../lib/batalha/condicoes'
import { combatentesIniciais, type AutorDaAcao } from '../lib/batalha/turnos'
import { brakka, comAs, encantar, erguer, morvath, rosa, SISTEMA_DO_LABORATORIO, yume } from '../lib/laboratorio/personas.testkit'
import { numeroDaFicha, type Personagem } from '../lib/personagem'
import { lutadoresDe } from '../lib/treino/fichasDeTreino.testkit'
import { criarMesaEmMemoria, type MesaEmMemoria } from '../lib/treino/mesaEmMemoria'
import { criarBatalhaStore, type BatalhaDaCena, type LojaDaBatalha } from './batalhaFabrica'

const CENA = 'cena_da_l6c'
const MESTRE: AutorDaAcao = { tipo: 'mestre' }
const ENCANTAR = encantar(yume.ficha)
const ERGUER = erguer(morvath.ficha)
const brakkaCaido: Personagem = { ...brakka.ficha, recursos: { ...brakka.ficha.recursos, hp: 0 } }

function batalha(): { loja: LojaDaBatalha; mesa: MesaEmMemoria; cena: () => BatalhaDaCena } {
  const lutadores = lutadoresDe([
    { ficha: comAs(yume.ficha, [ENCANTAR]), lado: 'a' },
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

/** Passa a vez até a de `nome` e usa nela a técnica `cartaoId` em `alvo`. */
function usarNaVezDe(loja: LojaDaBatalha, cena: () => BatalhaDaCena, nome: string, cartaoId: string, alvo: string): void {
  for (let i = 0; i < 8; i += 1) {
    const { turnos } = cena()
    const vez = { cartaId: turnos.vez ?? '', rodada: turnos.rodada }
    if (turnos.cartas.find((carta) => carta.id === turnos.vez)?.nome === nome) {
      const pedido: PedidoDeAcao = { tipo: 'habilidade', cartaoId, armaId: null, alvos: [{ tokenId: alvo, dano: null }], surpresa: false, perfurante: false, custo: null, acao: null, respostas: {} }
      expect(loja.getState().agir(CENA, MESTRE, vez, pedido)).toBe(true)
      return
    }
    expect(loja.getState().passarVez(CENA, MESTRE, vez)).toBe(true)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

function desfazerALinhaDe(loja: LojaDaBatalha, cena: () => BatalhaDaCena, tecnica: string): void {
  const linha = [...cena().registro].reverse().find((umaLinha) => umaLinha.texto.includes(tecnica) && umaLinha.desfeita === undefined)
  if (linha === undefined) throw new Error(`sem a linha de ${tecnica}: ${cena().registro.map((umaLinha) => umaLinha.texto).join(' | ')}`)
  expect(loja.getState().desfazer(CENA, linha.id, MESTRE)).toBe(true)
}

const selosDe = (cena: () => BatalhaDaCena, tokenId: string): string[] => (cena().turnos.selos ?? []).filter((selo) => selo.tokenId === tokenId).map((selo) => selo.nome)
const hpDe = (mesa: MesaEmMemoria, nome: string): number => numeroDaFicha(mesa.personagens().find((personagem) => personagem.nome === nome)?.recursos ?? {}, 'hp')

describe('L6c: o Desfazer do Encantar e do Erguer', () => {
  it('Encantar: o Desfazer tira o Encantado da Rosa, e ela volta ao lado dela', () => {
    const { loja, cena } = batalha()
    const rosaTok = tokenDe(cena, 'Rosa')
    usarNaVezDe(loja, cena, 'Yume', ENCANTAR.id, rosaTok)
    expect(selosDe(cena, rosaTok)).toContain('Encantado')
    expect(lutamPorQuemPos(cena().turnos.selos, cena().turnos.cartas).map((quem) => quem.personagemId)).toHaveLength(1)
    desfazerALinhaDe(loja, cena, 'Encantar')
    expect(selosDe(cena, rosaTok)).not.toContain('Encantado')
    expect(lutamPorQuemPos(cena().turnos.selos, cena().turnos.cartas)).toEqual([])
  })

  it('Erguer: o Desfazer tira o Erguido do Brakka e a vida dele volta a 0', () => {
    const { loja, mesa, cena } = batalha()
    const brakkaTok = tokenDe(cena, 'Brakka')
    usarNaVezDe(loja, cena, 'Morvath', ERGUER.id, brakkaTok)
    // O Erguer é um golpe no inimigo: o selo entra quando a reação dele fecha (aqui, "não reage").
    const golpe = cena().turnos.golpes?.[0]
    if (golpe === undefined) throw new Error('o Erguer não esperou a reação')
    expect(loja.getState().reagir(CENA, MESTRE, { tipo: 'naoReagir', golpeId: golpe.id, tokenId: brakkaTok })).toBe(true)
    expect(selosDe(cena, brakkaTok)).toContain('Erguido')
    expect(hpDe(mesa, 'Brakka')).toBeGreaterThan(0)
    desfazerALinhaDe(loja, cena, 'Erguer')
    expect(selosDe(cena, brakkaTok)).not.toContain('Erguido')
    expect(hpDe(mesa, 'Brakka')).toBe(0)
    expect(lutamPorQuemPos(cena().turnos.selos, cena().turnos.cartas)).toEqual([])
  })
})
