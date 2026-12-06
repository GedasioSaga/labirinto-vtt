// @vitest-environment node
/**
 * Migração das habilidades, rodada 2 (docs/design/migracao-habilidades/PLANO.md, M1), com fichas inventadas:
 * - (a) o dano dividido com as somas inteiras em cada alvo: a linha é a `divide` da tabela à mão, e só a base se divide;
 * - (b) o selo do efeito com o nome INTEIRO de uma condição do catálogo acima do teto do selo (o nome inventado segue recusado);
 * - (c) a CD do teste da Marca na passiva: a passiva montada rola o teste contra ela (sem CD, só o "rolei fora").
 */
import { describe, expect, it } from 'vitest'
import { ficha } from '../fichasDaFatiaB.testkit'
import { comDano, tecnica } from '../../laboratorio/personas.testkit'
import { SISTEMA_DO_TESTE } from '../../treino/fichasDeTreino.testkit'
import { lerMarca, motivoDaMarca } from '../marca'
import { mecanicaDoCartao } from '../mecanicasAMao'
import { divisaoDasPecas, pecasDoCartao } from './leitura'
import { lerMecanica, precisaDaVersao15, type MecanicaV1 } from './modelo'
import { fraseDaPeca, fraseDoAlvo } from './resumo'

const BASE = ficha('Inventada', { forca: 10, percepcao: 4 }, { hp: 500, sp: 100, escudo: 0 }, {})
/** Uma condição das fichas com o nome acima do teto do selo (24 letras). */
const DO_CATALOGO = 'Preso no Campo de Contenção'

const motivo = (mecanica: Record<string, unknown>): string => {
  const lida = lerMecanica({ versao: 15, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, efeitos: [], limite: {}, ...mecanica })
  return lida.tipo === 'invalida' ? lida.motivo : lida.tipo
}

describe('M1 (a): o dano dividido com as somas inteiras em cada alvo', () => {
  it('a linha é a divide da tabela à mão, a divisão sai das peças (não divide de novo), a frase diz e a leitura recusa sem o dividir', () => {
    const forma = { tipo: 'varios' as const, max: 3, dividirDano: true as const, somaInteira: true as const }
    const lua = tecnica('Lua Inventada', BASE, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 40), alvo: { ...g.alvo, forma } }))
    const pecas = pecasDoCartao(lua)
    expect([
      mecanicaDoCartao(lua)?.divide,
      pecas === null ? 'sem peças' : divisaoDasPecas(pecas),
      pecas === null ? '' : fraseDoAlvo(pecas),
      motivo({ alvo: { quem: 'escolha', forma: { tipo: 'varios', max: 3, somaInteira: true } } }).includes('dano dividido'),
      precisaDaVersao15({ alvo: { quem: 'escolha', forma } }),
    ]).toEqual([{ teto: 3 }, null, expect.stringContaining('as somas vão inteiras em cada um'), true, true])
  })
})

describe('M1 (b): o selo com o nome inteiro de uma do catálogo', () => {
  it('a técnica salva com o nome do catálogo acima de 24 letras e o selo da linha é ele; um nome inventado do mesmo tamanho segue recusado', () => {
    const campo = tecnica('Campo Inventado', BASE, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 5), efeitos: [{ tipo: 'selo', nome: DO_CATALOGO, duracao: 'ateTirar', natureza: 'debuff' }] }))
    expect([
      DO_CATALOGO.length > 24,
      mecanicaDoCartao(campo)?.selo,
      motivo({ efeitos: [{ tipo: 'selo', nome: 'Preso no Campo Inventadoo', duracao: 2 }] }).includes('de 1 a 24 letras'),
      precisaDaVersao15({ efeitos: [{ tipo: 'selo', nome: DO_CATALOGO, duracao: 'ateTirar' }] }),
    ]).toEqual([true, { nome: DO_CATALOGO, turnos: null, natureza: 'debuff' }, true, true])
  })
})

describe('M1 (c): a CD do teste da Marca na passiva', () => {
  it('a passiva montada lê o teste com a CD (o "teste" vale), a frase diz a CD, a técnica que não é passiva e a CD sem teste são recusadas', () => {
    const marca = { tipo: 'marca' as const, quando: 'pergunta' as const, paga: 30, teste: 'percepcao', cd: 15, como: 'ou' as const, nome: 'Marcado', vezes: 2, quem: 'todos' as const, some: true, turnos: 3 }
    const olho = tecnica('Olho Inventado', BASE, (g): MecanicaV1 => ({ ...g, uso: 'passiva', acao: 'livre', custos: [], limite: {}, dano: undefined, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, efeitos: [], pecas: [marca] }))
    const leitura = lerMarca(olho, SISTEMA_DO_TESTE)
    const pecas = pecasDoCartao(olho)
    expect([
      leitura?.tipo === 'passiva' ? leitura.teste?.cd : 'não é passiva',
      leitura?.tipo === 'passiva' ? motivoDaMarca(leitura, 'teste', 100) : 'não é passiva',
      pecas === null ? '' : fraseDaPeca(marca, pecas),
      motivo({ pecas: [marca] }).includes('só vale na passiva'),
      motivo({ uso: 'passiva', acao: 'livre', alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, pecas: [{ ...marca, teste: '' }] }).includes('precisa de um teste'),
      precisaDaVersao15({ pecas: [marca] }),
    ]).toEqual([15, null, expect.stringContaining('contra CD 15'), true, true, true])
  })
})
