/**
 * O FIM DA LUTA DE TREINO (LOBBY v2, fatia T2; aceite em
 * docs/planos/lobby-jogadores-2026-11-05.md §8.2): vitória do Lado A, vitória
 * do Lado B, todos caídos e tempo. A luta derruba pela mesa em memória
 * (`ajustarPersonagem`), como a batalha faz, e cada cópia tem o id da vaga
 * (`treino_a1`, `treino_b2`): o mesmo inimigo duas vezes são dois lutadores.
 */
import { describe, expect, it } from 'vitest'
import type { SeloDaBatalha } from '../batalha/combate'
import { turnosVazios, type TurnosDaCena } from '../batalha/turnos'
import { traduzirCondicao } from '../condicoes/traducao'
import { ENCANTADO } from '../laboratorio/personas.testkit'
import { personagemDoArquivo, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import type { BatalhaDaCena } from '../../stores/batalha/tipos'
import { fimDaMesaDaJogada } from './duelo'
import { fimDaLuta, type TetosDaLuta } from './fimDaLuta'
import { criarMesaEmMemoria, montarLutadores, type EscolhaDaVaga, type MesaEmMemoria } from './mesaEmMemoria'

const TETOS: TetosDaLuta = { rodadas: 20, passos: 400 }
const NO_COMECO = { rodada: 1, passos: 0 }

function ficha(id: string, tipo: 'jogador' | 'npc', nome: string): Personagem {
  const lida = personagemDoArquivo({ id, tipo, nome, recursos: { hp: 100 }, maximos: { hp: 100 } })
  if (lida === null) throw new Error(`ficha ${id} inválida`)
  return lida
}

const ZE = ficha('pers_ze', 'jogador', 'Zé')
const LIA = ficha('pers_lia', 'jogador', 'Lia')
const MARINHEIRO = ficha('pers_marinheiro', 'npc', 'Marinheiro')

function mesaDe(escolhas: readonly EscolhaDaVaga[]): MesaEmMemoria {
  const montagem = montarLutadores(escolhas)
  if (!montagem.ok) throw new Error(`montagem recusada: lado ${montagem.lado} ${montagem.motivo}`)
  return criarMesaEmMemoria(SISTEMA_ONE_PIECE, montagem.lutadores)
}

/** A vida da cópia vai a 0 pela mesa, como o golpe da batalha. `false` = cópia que não existe. */
function derrubar(mesa: MesaEmMemoria, personagemId: string): boolean {
  return mesa.ajustarPersonagem(personagemId, (atual) => ({ ...atual, recursos: { ...atual.recursos, hp: 0 } }))
}

describe('fim da luta de treino', () => {
  it('vitória do Lado A: o único do Lado B cai (2×1)', () => {
    const mesa = mesaDe([
      { ficha: ZE, lado: 'a' },
      { ficha: LIA, lado: 'a' },
      { ficha: MARINHEIRO, lado: 'b' },
    ])
    expect(fimDaLuta(mesa, NO_COMECO, TETOS)).toBeNull()
    expect(derrubar(mesa, 'treino_b1')).toBe(true)
    expect(fimDaLuta(mesa, { rodada: 3, passos: 12 }, TETOS)).toEqual({ tipo: 'vitoria', vencedor: 'a' })
  })

  it('vitória do Lado B: o mesmo Marinheiro duas vezes no Lado A são dois lutadores; só acaba quando os dois caem', () => {
    const mesa = mesaDe([
      { ficha: MARINHEIRO, lado: 'a' },
      { ficha: ZE, lado: 'b' },
      { ficha: MARINHEIRO, lado: 'a' },
    ])
    expect(derrubar(mesa, 'treino_a1')).toBe(true)
    expect(fimDaLuta(mesa, { rodada: 2, passos: 5 }, TETOS)).toBeNull()
    expect(derrubar(mesa, 'treino_a2')).toBe(true)
    expect(fimDaLuta(mesa, { rodada: 2, passos: 6 }, TETOS)).toEqual({ tipo: 'vitoria', vencedor: 'b' })
  })

  it('todos caídos: os dois lados sem ninguém de pé é empate, mesmo já passado do teto', () => {
    const mesa = mesaDe([
      { ficha: ZE, lado: 'a' },
      { ficha: MARINHEIRO, lado: 'b' },
    ])
    expect(derrubar(mesa, 'treino_a1')).toBe(true)
    expect(derrubar(mesa, 'treino_b1')).toBe(true)
    expect(fimDaLuta(mesa, { rodada: TETOS.rodadas + 1, passos: TETOS.passos }, TETOS)).toEqual({ tipo: 'todosCaidos' })
  })

  it('tempo: os dois de pé, a rodada depois do teto ou os passos no teto acabam a luta; a última rodada ainda se joga', () => {
    const mesa = mesaDe([
      { ficha: ZE, lado: 'a' },
      { ficha: MARINHEIRO, lado: 'b' },
    ])
    expect(fimDaLuta(mesa, { rodada: TETOS.rodadas, passos: TETOS.passos - 1 }, TETOS)).toBeNull()
    expect(fimDaLuta(mesa, { rodada: TETOS.rodadas + 1, passos: 50 }, TETOS)).toEqual({ tipo: 'tempo', teto: 'rodadas' })
    expect(fimDaLuta(mesa, { rodada: 4, passos: TETOS.passos }, TETOS)).toEqual({ tipo: 'tempo', teto: 'passos' })
  })

  it('tempo: relógio torto (passos ou rodada NaN) acaba a luta em vez de deixá-la sem fim', () => {
    const mesa = mesaDe([
      { ficha: ZE, lado: 'a' },
      { ficha: MARINHEIRO, lado: 'b' },
    ])
    expect(fimDaLuta(mesa, { rodada: 3, passos: Number.NaN }, TETOS)).toEqual({ tipo: 'tempo', teto: 'passos' })
    expect(fimDaLuta(mesa, { rodada: Number.NaN, passos: 12 }, TETOS)).toEqual({ tipo: 'tempo', teto: 'rodadas' })
  })

  it('tempo: o golpe que derruba o último no passo do teto é vitória, não tempo', () => {
    const mesa = mesaDe([
      { ficha: ZE, lado: 'a' },
      { ficha: MARINHEIRO, lado: 'b' },
    ])
    expect(derrubar(mesa, 'treino_b1')).toBe(true)
    expect(fimDaLuta(mesa, { rodada: TETOS.rodadas + 1, passos: TETOS.passos }, TETOS)).toEqual({ tipo: 'vitoria', vencedor: 'a' })
  })
})

/** L6c: o selo do Encantado que `posPor` põe em `tokenId` (com o bloqueio "Luta por quem pôs"), como o host o guarda. */
function encantadoPor(tokenId: string, posPor: string): SeloDaBatalha {
  const montada = { id: 'cond_encantado', nome: ENCANTADO.nome, tipo: ENCANTADO.tipo, pecas: ENCANTADO.pecas, prazo: ENCANTADO.prazo, saidas: ENCANTADO.saidas }
  const traduzido = traduzirCondicao(montada, { quemPos: { personagemId: posPor } })
  const turnos = traduzido.turnos ?? null
  return { id: `selo_${tokenId}`, tokenId, nome: traduzido.nome, turnos, total: turnos, ...(traduzido.regras === undefined ? {} : { regras: traduzido.regras }), ...(traduzido.posPor === undefined ? {} : { posPor: traduzido.posPor }) }
}

describe('L6c (f): o duelo do site conta o fim pelo lado de agora', () => {
  it('o Lado B que só tem de pé o encantado do Zé já perdeu; pelo Esqueleto do Zé, idem; sem o selo, continua', () => {
    const mesa = mesaDe([
      { ficha: ZE, lado: 'a' },
      { ficha: MARINHEIRO, lado: 'b' },
      { ficha: LIA, lado: 'b' },
    ])
    expect(derrubar(mesa, 'treino_b1')).toBe(true)
    const lutadores = { vagas: mesa.vagas(), personagens: mesa.personagens() }
    const cenaCom = (turnos: Partial<TurnosDaCena>): BatalhaDaCena => ({ turnos: { ...turnosVazios(), rodada: 2, ...turnos }, registro: [], regras: null, caminhos: {}, trilhas: {}, zerados: 0, rev: 0, turnosRev: 0 })
    const jogada = (turnos: Partial<TurnosDaCena>) => ({ lutadores, posicoes: {}, montagem: false, cena: cenaCom(turnos), passos: 4 })
    expect(fimDaMesaDaJogada(SISTEMA_ONE_PIECE, jogada({ selos: [encantadoPor('treino_tok_b2', 'treino_a1')] }))).toEqual({ tipo: 'vitoria', vencedor: 'a' })
    const esqueleto = { tokenId: 'tok_esq', personagemId: 'inv_esq', donoTokenId: 'treino_tok_a1', donoPersonagemId: 'treino_a1', cartaoId: 'cart_esq', opcao: 'Esqueleto', ultra: false, nome: 'Esqueleto', blocos: 4, dano: 20, pedidoId: 'ped_esq', linhaId: 'lin_esq', linhaDoPedido: 'lin_esq' }
    expect(fimDaMesaDaJogada(SISTEMA_ONE_PIECE, jogada({ invocados: [esqueleto], selos: [encantadoPor('treino_tok_b2', 'inv_esq')] }))).toEqual({ tipo: 'vitoria', vencedor: 'a' })
    expect(fimDaMesaDaJogada(SISTEMA_ONE_PIECE, jogada({}))).toBeNull()
  })
})
