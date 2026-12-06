// @vitest-environment node
/**
 * Migração das habilidades, rodada 2 (docs/design/migracao-habilidades/PLANO.md, M3), com fichas inventadas: a peça Reage
 * como sempre, a técnica usada na vez OU no lugar da reação sem defesa própria, que reage pelas saídas de partida (o d20,
 * esquivar, tomar cheio...) pagando o custo e a recarga dela, como a técnica de texto "Reação/Ação" de hoje.
 * - (a) a leitura e a gravação: a versão 15, a ida e volta, a técnica que não reage, a defesa montada junto, a frase;
 * - (b) o que a batalha faz com ela: o botão da caixa REAÇÃO com as saídas de sempre e a marcada da peça, e a reação
 *   "tomar cheio" que cobra o SP e põe a recarga.
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../fichasDaFatiaB.testkit'
import { tecnica } from '../../laboratorio/personas.testkit'
import { SISTEMA_DO_TESTE } from '../../treino/fichasDeTreino.testkit'
import { combateVazio, SAIDAS_DA_TECNICA, type GolpeDaBatalha } from '../combate'
import { reacoesDisponiveis, reagirComTecnica } from '../reacaoComTecnica'
import { pecasDoCartao } from './leitura'
import { lerMecanica, precisaDaVersao15, type MecanicaV1 } from './modelo'
import { pecasParaGuardar, type PecaDaMecanica } from './pecas'
import { fraseDaPeca } from './resumo'

const BASE = ficha('Inventada', { forca: 10 }, { hp: 500, sp: 100, escudo: 0 }, {})
const REAGE: PecaDaMecanica = { tipo: 'reageComoSempre', sugerida: 'esquiva' }
const CUSTO_SP = 9
const RECARGA = 2

const motivo = (mecanica: Record<string, unknown>): string => {
  const lida = lerMecanica({ versao: 15, uso: 'ativaOuReacao', acao: 'simples', custos: [], alvo: { quem: 'inimigos', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], limite: {}, ...mecanica })
  return lida.tipo === 'invalida' ? lida.motivo : lida.tipo
}

const reflexo = (): ReturnType<typeof tecnica> =>
  tecnica('Reflexo Inventado', BASE, (g): MecanicaV1 => ({
    ...g,
    uso: 'ativaOuReacao',
    acao: 'simples',
    custos: [{ recurso: 'sp', quanto: { fixo: CUSTO_SP }, quando: 'aoUsar' }],
    limite: { recarga: RECARGA },
    dano: undefined,
    teste: { tipo: 'naoErra' },
    efeitos: [{ tipo: 'selo', nome: 'Tonto', duracao: 1, natureza: 'debuff' }],
    pecas: [REAGE],
  }))

function golpeEm(tokenId: string, personagemId: string, dano = 100): GolpeDaBatalha {
  return { id: 'g1', linhaId: 'l1', cartaId: 'c-npc', rodada: 1, atacanteTokenId: 't-npc', atacantePersonagemId: null, autor: { tipo: 'mestre' }, nome: 'Soco', surpresa: false, overload: false, perfurante: false, alvos: [{ tokenId, personagemId, dano, podeReagir: true }] }
}

describe('M3 (a): a peça Reage como sempre, lida e gravada', () => {
  it('lê na versão 15 com ida e volta igual; recusa fora da reação, junto da defesa montada e a saída que não existe; a frase diz', () => {
    const pecas = pecasDoCartao(reflexo())
    expect([
      motivo({ pecas: pecasParaGuardar([REAGE]) }),
      pecas?.pecas,
      motivo({ pecas: [] }).includes('precisa dizer o que a técnica faz'),
      motivo({ uso: 'ativa', pecas: [REAGE] }).includes('só vale no lugar da reação'),
      motivo({ reacao: { defesa: { tipo: 'anula' } }, pecas: [REAGE] }).includes('não junta com a defesa montada'),
      motivo({ pecas: [{ tipo: 'reageComoSempre', sugerida: 'voar' }] }) === 'pecas',
      precisaDaVersao15({ pecas: [REAGE] }),
      pecas === null ? '' : fraseDaPeca(REAGE, pecas),
    ]).toEqual(['pecas', [REAGE], true, true, true, false, true, expect.stringContaining('as saídas de sempre')])
  })
})

describe('M3 (b): a reação de partida na batalha', () => {
  it('o botão traz as saídas de sempre com "esquivar" marcada; tomar cheio cobra o SP e põe a recarga', () => {
    const cartao = reflexo()
    const dono = { ...BASE, abas: { ...BASE.abas, habilidades: [cartao] } }
    const botao = reacoesDisponiveis(dono, SISTEMA_DO_TESTE, undefined).find((reacao) => reacao.cartao.id === cartao.id)
    const pedido = { tipo: 'tecnica' as const, golpeId: 'g1', tokenId: 't-dono', cartaoId: cartao.id, saida: 'cheio' as const, custo: null } // as const: os literais do pedido, não conversão
    const feita = reagirComTecnica(golpeEm('t-dono', dono.id), 't-dono', pedido, dono, SISTEMA_DO_TESTE, combateVazio(), null)
    expect([botao?.saidas, botao?.sugerida, botao?.motivo, feita?.alvo.saida, feita?.alvo.danoFinal, feita?.combate.recargas[cartao.id], feita?.custo]).toEqual([
      SAIDAS_DA_TECNICA,
      'esquiva',
      null,
      'cheio',
      100,
      // A recarga desce no começo da vez do dono: o motor guarda N + 1 (depoisDaTecnica, P1), como no golpe na vez.
      RECARGA + 1,
      [{ parte: 'recurso', chave: 'sp', valor: BASE.recursos.sp - CUSTO_SP }],
    ])
  })
})
