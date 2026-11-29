/**
 * Fichas inventadas para os testes das 100 lutas (T4): o 2×1 da T3 (Zé e Lia
 * contra o Marinheiro) e o pedido montado; e o Vincent da marca. Só dados de teste; nada de ficha real.
 */
import { PREFIXO_DA_ARMA_DA_MOCHILA } from '../batalha/leituraDaFicha'
import { personagemDoArquivo, type Personagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import type { CarriedItem } from '../../types/map'
import { montarLutadores, type EscolhaDaVaga, type LutadoresDoTreino } from './mesaEmMemoria'

function ficha(dados: Record<string, unknown>): Personagem {
  const lida = personagemDoArquivo(dados)
  if (lida === null) throw new Error('ficha de teste inválida')
  return lida
}

function cartao(id: string, nome: string, campos: Record<string, string>): Record<string, unknown> {
  return { id, nome, campos }
}

/** O que muda de uma arma equipada para outra: o tipo do item, o atributo que soma e a ação do ataque. */
export interface OpcoesDaArmaEquipada {
  /** `corpo` (padrão), `fogo` (sem pente: atira sem bala) ou `arremesso`. */
  tipo?: 'corpo' | 'fogo' | 'arremesso'
  /** O id do atributo que soma ao dano; vazio = só o dano do item. Padrão: a Força (o cartão sem "Soma no ataque"). */
  soma?: string
  /** A ação do ataque ("Ação Simples"); padrão: nenhuma escrita, a do Atacar. */
  acao?: string
}

/**
 * A arma EQUIPADA na mochila, como a conversão do app a deixa (itens refeitos, E6a: o Atacar lê só a
 * vaga equipada; o cartão da aba Armas não vale mais na batalha). No pedido, o id é `idDaArma(vaga)`.
 */
export function armaEquipada(vagaId: string, nome: string, dano: number, opcoes: OpcoesDaArmaEquipada = {}): CarriedItem {
  return { id: vagaId, nome, tipo: opcoes.tipo ?? 'corpo', equipado: true, regra: { ataque: { dano, soma: opcoes.soma ?? 'forca', acao: opcoes.acao ?? '', alvos: 1 } } }
}

/** O id da arma da vaga no pedido do Atacar (`mochila:<vaga>`). */
export function idDaArma(vaga: Pick<CarriedItem, 'id'>): string {
  return `${PREFIXO_DA_ARMA_DA_MOCHILA}${vaga.id}`
}

/** As armas das fichas abaixo, equipadas (o cartão da aba Armas segue na ficha, como a conversão o deixa). */
export const ESPADA_NA_MOCHILA = armaEquipada('vaga_espada', 'Espada', 20)
export const BASTAO_NA_MOCHILA = armaEquipada('vaga_bastao', 'Bastão', 15)
export const SABRE_NA_MOCHILA = armaEquipada('vaga_sabre', 'Sabre', 30)

/** O Zé com a Força pedida (60 na ficha; o rascunho de build muda só ela). */
export function ze(forca: number): Personagem {
  return ficha({
    id: 'pers_ze',
    tipo: 'jogador',
    nome: 'Zé',
    recursos: { hp: 300, sp: 100 },
    maximos: { hp: 300, sp: 100 },
    atributos: { forca, agilidade: 40 },
    abas: {
      armas: [cartao('arma_espada', 'Espada', { dano: '20' })],
      habilidades: [cartao('tec_corte', 'Corte Duplo', { acao: 'Simples', custo: '30 SP', tempo: '2', dano: 'Força + 60' })],
    },
    mochila: [ESPADA_NA_MOCHILA],
  })
}

export const LIA = ficha({
  id: 'pers_lia',
  tipo: 'jogador',
  nome: 'Lia',
  recursos: { hp: 250, sp: 0 },
  maximos: { hp: 250, sp: 60 },
  atributos: { forca: 50, agilidade: 70 },
  abas: { armas: [cartao('arma_bastao', 'Bastão', { dano: '15' })] },
  mochila: [BASTAO_NA_MOCHILA],
})

export const MARINHEIRO = ficha({
  id: 'pers_marinheiro',
  tipo: 'npc',
  nome: 'Marinheiro',
  recursos: { hp: 600, sp: 0 },
  maximos: { hp: 600, sp: 0 },
  atributos: { forca: 80, agilidade: 30 },
  abas: { armas: [cartao('arma_sabre', 'Sabre', { dano: '30' })] },
  mochila: [SABRE_NA_MOCHILA],
})

/** A Rosa Fúnebre EQUIPADA na mochila do Vincent (itens refeitos, E6a: o Atacar lê só a vaga equipada), como a conversão deixa o cartão. */
export const ROSA_NA_MOCHILA = armaEquipada('vaga_rosa', 'Rosa Fúnebre', 20, { tipo: 'fogo', soma: 'percepcao', acao: 'Ação Simples' })

/**
 * O Vincent da marca (bug de 09/11 e o conserto da B3 do balanceador completo), inventado com os campos da ficha real que
 * importam: a Rosa Fúnebre (De fogo) e a passiva Olhar artístico com o custo "Teste de Percepção Cd 15 ou Gastar 30 de SP".
 */
export const VINCENT = vincentComOCusto('Teste de Percepção Cd 15 ou Gastar 30 de SP')

/** O mesmo Vincent com outro custo na passiva da marca (o teste sem CD, só o SP...). */
export function vincentComOCusto(custo: string): Personagem {
  return ficha({
    id: 'pers_vincent',
    tipo: 'jogador',
    nome: 'Vincent G.',
    recursos: { hp: 600, sp: 60 },
    maximos: { hp: 600, sp: 60 },
    atributos: { forca: 10, agilidade: 35, percepcao: 35 },
    abas: {
      armas: [{ id: 'arma_rosa', nome: 'Rosa Fúnebre', campos: { dano: '20', acao: 'Ação Simples', categoria: 'De fogo', atributoDoAtaque: 'Percepção' } }],
      habilidades: [
        {
          id: 'tec_olhar',
          nome: 'Olhar artístico',
          campos: {
            acao: 'Passiva',
            tipo: 'Passiva',
            efeito: 'Ao atingir inimigos com disparos de sua pistola, ao passar em um teste de percepção, Vincent pode realizar uma marca de tinta em seu alvo.',
            custo,
          },
        },
      ],
    },
    mochila: [ROSA_NA_MOCHILA],
  })
}

export const SISTEMA_DO_TESTE = SISTEMA_ONE_PIECE

/** As vagas e as cópias da escolha; montagem recusada = erro (é bug do teste). */
export function lutadoresDe(escolhas: readonly EscolhaDaVaga[]): LutadoresDoTreino {
  const montagem = montarLutadores(escolhas)
  if (!montagem.ok) throw new Error(`montagem recusada: lado ${montagem.lado} ${montagem.motivo}`)
  return montagem.lutadores
}

/** O 2×1 da T3, com o Zé na Força pedida. */
export function doisContraUm(forcaDoZe = 60): LutadoresDoTreino {
  return lutadoresDe([
    { ficha: ze(forcaDoZe), lado: 'a' },
    { ficha: LIA, lado: 'a' },
    { ficha: MARINHEIRO, lado: 'b' },
  ])
}
