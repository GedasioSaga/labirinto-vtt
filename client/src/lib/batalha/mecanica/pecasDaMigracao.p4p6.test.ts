// @vitest-environment node
/**
 * Migração das habilidades (docs/design/migracao-habilidades/PLANO.md, peças P4 a P6), com fichas inventadas: cada peça
 * nova leva a regra para o MESMO campo da linha que a tabela à mão usa (o motor já sabe jogar), e os leitores do motor
 * acham a regra pelo CARTÃO montado (R2), não só pelo id da tabela.
 */
import { describe, expect, it } from 'vitest'
import type { CartaoDaFicha } from '../../personagem'
import { ficha } from '../fichasDaFatiaB.testkit'
import { comDano, SISTEMA_DO_LABORATORIO as SISTEMA, tecnica } from '../../laboratorio/personas.testkit'
import { ataqueComOSelo, chavesDoDono, extraDeTodoGolpe, mecanicaDoCartao, perguntasDoGolpe, seloDaMecanica } from '../mecanicasAMao'
import { subidaDeParte } from '../transformacao'
import { lerMecanica, precisaDaVersao15, type MecanicaV1 } from './modelo'
import type { PecaImbuir, PecaSeloPelasRespostas } from './pecas'

const DONO = ficha('Inventada', { espirito: 20 }, { hp: 300, sp: 100, escudo: 0 }, {})
const GRUPO = 'Forma Inventada'

/** Usar liga a Parte seguinte do grupo (sem dano, sem alvo). */
const subida = (nome: string): CartaoDaFicha => tecnica(nome, DONO, (golpe): MecanicaV1 => ({ ...golpe, custos: [], dano: undefined, teste: { tipo: 'naoErra' }, alvo: { ...golpe.alvo, semAlvo: true }, efeitos: [{ tipo: 'sobeDeParte' }] }))
const parte = (n: number, tecnicas: CartaoDaFicha[]): CartaoDaFicha => ({ id: `cart_parte_inventada_${n}`, nome: `${GRUPO} (Parte ${n})`, campos: { grupo: GRUPO, requisito: 'Não gasta SP' }, extras: [], atributos: [], imagem: null, modificadores: [{ atributo: 'forca', delta: 5 * n }], subcartoes: tecnicas })

const BENCAO: PecaSeloPelasRespostas = {
  tipo: 'seloPelasRespostas',
  nome: 'Bênção Inventada',
  natureza: 'buff',
  turnos: { minimo: 1, maximo: 9 },
  atributo: { opcoes: ['forca', 'agilidade'], formula: 'Espírito * 0,2' },
  soNosAliados: true,
  reforcaOAtacar: { golpes: 3, formula: 'Espírito * 0,3', condicao: { nome: 'Queimando', turnos: 1 } },
}
const ELETRICO: PecaImbuir = { tipo: 'imbuir', sempre: true, elementos: [{ id: 'proprio', nome: 'Eletricidade', dano: 20, sp: 10, desvantagem: false }] }

describe('P4: sobe a Parte da forma', () => {
  it('a linha das peças é a da tabela à mão (sobeDeParte) e o motor sobe pelo cartão montado: Parte 1 -> 2; na última, o motivo', () => {
    const [sobe1, sobe3] = [subida('Subida Inventada'), subida('Subida Final')]
    const partes = [parte(1, [sobe1]), parte(2, []), parte(3, [sobe3])]
    const comParte = (ativa: CartaoDaFicha) => ({ ...DONO, abas: { ...DONO.abas, transformacoes: partes }, cartoesAtivos: [ativa.id] })
    const [p1, , p3] = partes
    if (p1 === undefined || p3 === undefined) throw new Error('faltou Parte')
    const sobe = subidaDeParte(comParte(p1), SISTEMA, sobe1.id)
    expect([mecanicaDoCartao(sobe1)?.sobeDeParte ?? null, sobe !== null && 'para' in sobe ? sobe.para.id : sobe, subidaDeParte(comParte(p3), SISTEMA, sobe3.id), precisaDaVersao15({ efeitos: [{ tipo: 'sobeDeParte' }] })]).toEqual([
      true,
      'cart_parte_inventada_2',
      { motivo: 'Já está na última Parte' },
      true,
    ])
  })
})

describe('P5 e P6: o selo pelas respostas e o Imbuir sem ligar', () => {
  it('P5: a linha é a da tabela à mão (perguntas, seloDasRespostas, seloSoNosAliados, ataqueBasico) e o motor acha o selo e o Atacar pelo cartão', () => {
    const cartao = tecnica('Bênção', DONO, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 20), efeitos: [], alvo: { quem: 'escolha', forma: { tipo: 'varios', max: 3 } }, pecas: [BENCAO] }))
    const dono = { ...DONO, abas: { ...DONO.abas, habilidades: [cartao] } }
    const linha = mecanicaDoCartao(cartao)
    const respostas = { turnos: 3, pecaSeloAtributo: 'forca' }
    const selos = [{ tokenId: 'tok_aliado', nome: 'Bênção Inventada', cartaoId: cartao.id }]
    expect([
      linha?.perguntas?.map((pergunta) => (pergunta.tipo === 'numero' ? [pergunta.chave, pergunta.minimo, pergunta.maximo] : [pergunta.chave, pergunta.opcoes.map((opcao) => opcao.valor)])),
      linha?.seloDasRespostas,
      linha?.seloSoNosAliados ?? null,
      seloDaMecanica(cartao, respostas, () => 4),
      ataqueComOSelo(chavesDoDono(dono), selos, 'tok_dono'),
    ]).toEqual([
      [
        ['turnos', 1, 9],
        ['pecaSeloAtributo', ['forca', 'agilidade']],
      ],
      { nome: 'Bênção Inventada', natureza: 'buff', turnosDe: 'turnos', mod: { atributoDe: 'pecaSeloAtributo', formula: 'Espírito * 0,2' } },
      true,
      { nome: 'Bênção Inventada', turnos: 3, natureza: 'buff', mods: [{ alvo: 'forca', delta: 4 }] },
      { enquanto: 'Bênção Inventada', golpes: 3, soma: 'Espírito * 0,3', selo: { nome: 'Queimando', turnos: 1, natureza: 'debuff' } },
    ])
  })

  it('P6: o Imbuir sem ligar numa técnica que não é "manter" vira a pergunta de todo golpe do dono (o Atacar soma e cobra); o leitor recusa o que o motor não faz', () => {
    const cartao = tecnica('Golpe Elétrico', DONO, (golpe) => ({ ...golpe, custos: [], dano: comDano(golpe, 30), pecas: [ELETRICO] }))
    const dono = { ...DONO, abas: { ...DONO.abas, habilidades: [cartao] } }
    const chave = mecanicaDoCartao(cartao)?.emTodoGolpe?.pergunta.chave ?? 'sem pergunta'
    const motivo = (imbuir: Record<string, unknown>): string => {
      const lida = lerMecanica({ versao: 15, acao: 'simples', custos: [], alvo: { quem: 'escolha', forma: { tipo: 'um' } }, teste: { tipo: 'reacao' }, efeitos: [], limite: {}, pecas: [{ tipo: 'imbuir', sempre: true, ...imbuir }] })
      return lida.tipo === 'invalida' ? lida.motivo : lida.tipo
    }
    expect([
      perguntasDoGolpe(null, chavesDoDono(dono)).map((pergunta) => pergunta.texto),
      extraDeTodoGolpe(chavesDoDono(dono), { [chave]: 'sim' }),
      mecanicaDoCartao(cartao)?.imbuir ?? null,
      motivo({ elementos: [{ id: 'proprio', nome: 'A', dano: 1, sp: 0, desvantagem: false }, { id: 'proprio', nome: 'B', dano: 1, sp: 0, desvantagem: false }] }).includes('um elemento só'),
      precisaDaVersao15({ pecas: [ELETRICO] }),
    ]).toEqual([['Imbuir eletricidade? (+20 de dano, -10 SP)'], { dano: 20, custoEmSp: 10, rotulos: ['eletricidade'], desvantagemNoAlvo: false, surpresaEmQuemNaoViu: null, selos: [] }, null, true, true])
  })
})
