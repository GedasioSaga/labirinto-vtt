// @vitest-environment node
/**
 * B9b DO BALANCEADOR (docs/design/balanceador-completo/PLANO.md §6, B9b): as sobras que a Esperta passa a fazer, um caso
 * de robô por regra nova, Esperta contra Simples:
 *  (1) EMQ (L4 do laboratório): o dissipar puro (sem dano, tira as condições positivas do inimigo) sai no inimigo com a
 *      condição positiva; a Simples não o usa;
 *  (2) B6 item 1: a reação que rola o d20 da técnica (o Aparar, "anula com 5") sai quando a chance com o modificador da
 *      ficha é melhor que a do d20 puro; a Simples fica no d20;
 *  (3) B6 item 2: a Esperta guarda o SP do golpe que derruba em vez de gastar na esquiva; a Simples esquiva.
 * Sem mapa: os casos medem a escolha, não o andar.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../batalha/fichasDaFatiaB.testkit'
import type { SeloDaBatalha } from '../batalha/combate'
import type { MecanicaV1 } from '../batalha/mecanica/modelo'
import { comDano, tecnica } from '../laboratorio/personas.testkit'
import type { CartaoDaFicha, Personagem } from '../personagem'
import { lutadoresDe, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { comecarLuta, lutaContada, type PedidoDeLuta } from './lutaAutomatica'
import { OPCOES_DO_BALANCEADOR, type EstrategiaDoRobo, type OpcoesDoRobo } from './opcoesDoRobo'
import { golpesDoRobo } from './robo'

const SEMENTE = 9
const opcoesCom = (estrategia: EstrategiaDoRobo): OpcoesDoRobo => ({ ...OPCOES_DO_BALANCEADOR, mapa: false, estrategia })

/** A ficha com as técnicas dadas. */
function comTecnicas(base: Personagem, tecnicas: (dono: Personagem) => CartaoDaFicha[]): Personagem {
  return { ...base, abas: { ...base.abas, habilidades: tecnicas(base) } }
}

const golpeDe = (nome: string, dano: number, custoEmSp = 0) => (dono: Personagem): CartaoDaFicha =>
  tecnica(nome, dono, (golpe): MecanicaV1 => ({ ...golpe, custos: custoEmSp === 0 ? [] : [{ recurso: 'sp', quanto: { fixo: custoEmSp }, quando: 'aoUsar' }], dano: comDano(golpe, dano) }))

/** As vezes que a vaga de `nome` usou o cartão nas lutas contadas. */
function usosDe(pedido: PedidoDeLuta, nome: string, cartaoId: string): number {
  const luta = comecarLuta(pedido)
  const copia = luta.mesa().personagens().find((personagem) => personagem.nome === nome)
  const vaga = luta.mesa().vagas().find((uma) => uma.personagemId === copia?.id)
  if (vaga === undefined) throw new Error(`sem vaga para ${nome}`)
  return lutaContada(pedido).contadores.find((contador) => contador.vaga === vaga.id)?.usos[cartaoId] ?? 0
}

describe('B9b: as sobras da Esperta', () => {
  it('(1) EMQ: o dissipar puro vai no inimigo com a condição positiva; a Simples não dissipa', () => {
    const dissipar = (dono: Personagem): CartaoDaFicha =>
      tecnica('Dissipar', dono, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: undefined, efeitos: [{ tipo: 'tirarSelos', quais: 'positivos', lado: 'inimigos' }] }))
    const base = ficha('Atacante', { forca: 10, agilidade: 90 }, { hp: 500, sp: 100, escudo: 0 }, {})
    const quem = comTecnicas(base, (dono) => [dissipar(dono), golpeDe('Toque', 5)(dono)])
    const lutadores = lutadoresDe([
      { ficha: quem, lado: 'a' },
      { ficha: ficha('Comum', { forca: 10, agilidade: 5 }, { hp: 500, sp: 0, escudo: 0 }, {}), lado: 'b' },
      { ficha: ficha('Abençoado', { forca: 10, agilidade: 5 }, { hp: 500, sp: 0, escudo: 0 }, {}), lado: 'b' },
    ])
    const dissiparId = quem.abas.habilidades?.find((cartao) => cartao.nome === 'Dissipar')?.id
    const alvosDoDissipar = (estrategia: EstrategiaDoRobo): string[] => {
      const pedido: PedidoDeLuta = { sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: opcoesCom(estrategia) }
      const luta = comecarLuta(pedido)
      const personagens = luta.mesa().personagens()
      const vagas = luta.mesa().vagas()
      const nomeDoToken = (tokenId: string | undefined): string => personagens.find((personagem) => personagem.id === vagas.find((vaga) => vaga.tokenId === tokenId)?.personagemId)?.nome ?? '?'
      const tokenDe = (nome: string): string => vagas.find((vaga) => vaga.personagemId === personagens.find((personagem) => personagem.nome === nome)?.id)?.tokenId ?? '?'
      const cena = luta.cena()
      const bencao: SeloDaBatalha = { id: 'selo_bencao', tokenId: tokenDe('Abençoado'), nome: 'Abençoado', turnos: 3, total: 3, regras: { condId: 'cond_bencao', tipo: 'positiva', deNovo: 'renova' } }
      const turnos = { ...cena.turnos, selos: [...(cena.turnos.selos ?? []), bencao] }
      const carta = turnos.cartas.find((uma) => uma.tokenId === tokenDe('Atacante'))
      if (carta === undefined) throw new Error('o Atacante não tem carta')
      return golpesDoRobo({ turnos, regras: cena.regras ?? null, vagas, personagens, sistema: SISTEMA_DO_TESTE, golpesNaVez: 0 }, carta, pedido.opcoes)
        .flatMap((pedidoDoRobo) => (pedidoDoRobo.tipo === 'habilidade' && pedidoDoRobo.cartaoId === dissiparId ? pedidoDoRobo.alvos.map((alvo) => nomeDoToken(alvo.tokenId)) : []))
    }
    expect(alvosDoDissipar('esperta')).toEqual(['Abençoado'])
    expect(alvosDoDissipar('simples')).toEqual([])
  })

  it('(2) B6 item 1: com a Força alta, o Aparar (anula com 5) sai no golpe forte; a Simples fica no d20', () => {
    const aparar = (dono: Personagem): CartaoDaFicha =>
      tecnica('Aparar', dono, (modelo): MecanicaV1 => ({ ...modelo, custos: [], limite: {}, reacao: { defesa: { tipo: 'rola', atributos: ['forca'], anulaCom: 5 } } }), 'aparar')
    const defensor = comTecnicas(ficha('Defensor', { forca: 40, agilidade: 5 }, { hp: 100, sp: 30, escudo: 0 }, {}), (dono) => [aparar(dono), golpeDe('Pancada', 300)(dono)])
    const lutadores = lutadoresDe([
      { ficha: comTecnicas(ficha('Atacante', { forca: 10, agilidade: 90 }, { hp: 1000, sp: 0, escudo: 0 }, {}), (dono) => [golpeDe('Estocada', 40)(dono)]), lado: 'a' },
      { ficha: defensor, lado: 'b' },
    ])
    const apararId = defensor.abas.habilidades?.find((cartao) => cartao.nome === 'Aparar')?.id ?? '?'
    const pedido = (estrategia: EstrategiaDoRobo): PedidoDeLuta => ({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: opcoesCom(estrategia) })
    expect(usosDe(pedido('esperta'), 'Defensor', apararId)).toBeGreaterThan(0)
    expect(usosDe(pedido('simples'), 'Defensor', apararId)).toBe(0)
  })

  it('(3) B6 item 2: a Esperta guarda os 30 de SP do golpe que derruba em vez de esquivar; a Simples esquiva', () => {
    const esquiva = (dono: Personagem): CartaoDaFicha =>
      tecnica('Esquiva', dono, (modelo): MecanicaV1 => ({ ...modelo, custos: [{ recurso: 'sp', quanto: { fixo: 20 }, quando: 'aoUsar' }], limite: {}, efeitos: [] }), 'esquivaPerfeita')
    const defensor = comTecnicas(ficha('Defensor', { forca: 10, agilidade: 5 }, { hp: 100, sp: 30, escudo: 0 }, {}), (dono) => [esquiva(dono), golpeDe('Golpe Final', 200, 30)(dono)])
    const lutadores = lutadoresDe([
      { ficha: comTecnicas(ficha('Atacante', { forca: 10, agilidade: 90 }, { hp: 50, sp: 0, escudo: 0 }, {}), (dono) => [golpeDe('Estocada', 40)(dono)]), lado: 'a' },
      { ficha: defensor, lado: 'b' },
    ])
    const esquivaId = defensor.abas.habilidades?.find((cartao) => cartao.nome === 'Esquiva')?.id ?? '?'
    const pedido = (estrategia: EstrategiaDoRobo): PedidoDeLuta => ({ sistema: SISTEMA_DO_TESTE, lutadores, semente: SEMENTE, opcoes: opcoesCom(estrategia) })
    expect(usosDe(pedido('simples'), 'Defensor', esquivaId)).toBeGreaterThan(0)
    expect(usosDe(pedido('esperta'), 'Defensor', esquivaId)).toBe(0)
  })
})
