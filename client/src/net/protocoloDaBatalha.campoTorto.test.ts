// @vitest-environment node
/**
 * 0.6.39: UM CAMPO COM DEFEITO PERDE SÓ ELE (docs/planos/consertos-0.6.39/BATALHA-VIAGEM-CASA.md, Defeito 1), na batalha
 * One Piece que o jogador recebe: o combate dele (`meus`), a rolagem, os selos, o bando, as ações, as regras, a linha do
 * registro e a mira na mesa. Antes, cada um destes apagava o bloco inteiro, e a linha e a regra, a batalha toda.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { ATACANTE_SEM_NOME } from '../lib/batalha/vistaDoJogador'
import { parseBatalhaEstado, parseBatalhaMira, parseBatalhaMiraNaMesa } from './protocoloDaBatalha'

const CARTA_DA_ANA = { id: 'c-ana', tokenId: 'tok-ana', nome: 'Ana', lado: 'eu', personagemId: 'p-ana', selos: [{ nome: 'Sangrando', turnos: 2, mods: [{ alvo: 'forca', delta: -5 }], natureza: 'buff' }] }
const CARTA_DO_BANDO = { id: 'c-bando', tokenId: 'c-bando', nome: 'Bando de Ana', lado: 'eu', bando: { donoTokenId: 'tok-ana', membros: [{ tokenId: 'tok-lobo', nome: 'Lobo', vida: { atual: 3, maximo: 9 } }] } }
const LINHA = { id: 'l1', rodada: 1, autor: 'Mestre', texto: 'Começou', podeDesfazer: false }
const ITEM = { vagaId: 'v1', nome: 'Poção', resumo: 'cura', quantos: 2, gasta: true, acao: 'simples', quem: 'si', reacao: 'nunca', alcance: 3, tetoDeAlvos: 2, area: { forma: { tipo: 'raio', casas: 2 }, quem: 'todos' }, reviver: true, cura: true, semAlvo: true, salta: { casas: 2, saltos: 1, escolhe: true }, dano: 10 }
const AJUDA = { id: 'a1', papel: 'pede', frase: 'ajuda', nomeDe: 'Ana', nomePara: 'Bia', tecnica: 'Escudo', estado: 'recusado', prazoS: null, motivo: 'não quis', paga: { recurso: 'sp', n: 5 } }
const MEU = {
  personagemId: 'p-ana', recargas: {}, usos: {}, overload: false, carga: 0, concentrouNestaVez: false, armas: null, limiteDeArmas: null,
  lembretes: [{ cartaoId: 'k1', tokenId: 'tok-ana', tipo: 'ativar', chave: 'k1:vida', rodada: 1 }],
  lembradas: ['k1:vida'], passivasAtivas: ['k1'], evoluidas: ['k2'],
  invocacoes: [{ id: 'i1', cartaoId: 'k3', opcao: 'Lobo', nome: 'Lobo', rotulo: 'Lobo', posto: true }],
  formasEsperando: [{ id: 'f1', cartaoId: 'k4', nome: 'Lobo' }],
  acumuladores: { carga: 2 }, semReacao: true,
  marcas: [{ id: 'm1', tokenId: 'tok-ana', alvoTokenId: 'tok-ogro', cartaoId: 'k5' }],
  ajudas: [AJUDA], itens: [ITEM],
}
const ROLAGEM = { d20: 12, modificador: 2, total: 14, vezes: 1, vantagem: { modo: 'vantagem', outro: 5 }, d20DaEsquiva: 9, critaAte: 9, critico: 2 }
const REACAO = { golpeId: 'g1', tokenId: 'tok-ana', atacante: 'Ogro', nome: 'Pancada', dano: 7, rolagem: ROLAGEM }
const ACOES = { simples: { usadas: 0, total: 1 }, movimento: { usadas: 0, total: 1 }, bonus: { usadas: 0, total: 1 }, blocos: { andados: 0, limite: 4 }, ataqueExtra: { usadas: 0, total: 1, liberado: true } }

function estado(extra: Record<string, unknown> = {}) {
  return { rodada: 1, turno: { n: 1, m: 2 }, vez: 'c-ana', proxima: 'c-bando', minhaVez: true, vezForaDaVista: false, cartas: [CARTA_DA_ANA, CARTA_DO_BANDO], registro: [LINHA], regras: null, acoes: ACOES, meus: [MEU], reacoes: [REACAO], ...extra }
}

const lerEstado = (valor: unknown) => parseBatalhaEstado({ type: 'batalha.estado', estado: valor })?.estado ?? null

function sem<T extends object>(objeto: T, campo: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(objeto).filter(([chave]) => chave !== campo))
}

let aviso: MockInstance<typeof console.warn>
beforeEach(() => {
  aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => aviso.mockRestore())
const avisou = (campo: string): boolean => aviso.mock.calls.some((chamada) => String(chamada[0]).includes(`"${campo}"`))

it('o recorte válido chega igual, sem aviso nenhum', () => {
  expect(lerEstado(estado())).toEqual(estado())
  expect(aviso).not.toHaveBeenCalled()
})

describe('o combate dele: o campo torto sai sozinho e o resto fica', () => {
  it.each(['lembretes', 'lembradas', 'passivasAtivas', 'evoluidas', 'invocacoes', 'formasEsperando', 'acumuladores', 'semReacao', 'marcas', 'ajudas', 'itens'])('meus.%s', (campo) => {
    expect(lerEstado(estado({ meus: [{ ...MEU, [campo]: 'torto' }] }))).toEqual(estado({ meus: [sem(MEU, campo)] }))
    expect(avisou(campo)).toBe(true)
  })

  it.each(['alcance', 'tetoDeAlvos', 'area', 'reviver', 'cura', 'semAlvo', 'salta', 'dano'])('meus.itens.%s', (campo) => {
    expect(lerEstado(estado({ meus: [{ ...MEU, itens: [{ ...ITEM, [campo]: 'torto' }] }] }))).toEqual(estado({ meus: [{ ...MEU, itens: [sem(ITEM, campo)] }] }))
    expect(avisou(campo)).toBe(true)
  })

  it.each(['motivo', 'paga'])('meus.ajudas.%s', (campo) => {
    expect(lerEstado(estado({ meus: [{ ...MEU, ajudas: [{ ...AJUDA, [campo]: 7 }] }] }))).toEqual(estado({ meus: [{ ...MEU, ajudas: [sem(AJUDA, campo)] }] }))
    expect(avisou(campo)).toBe(true)
  })
})

describe('a reação, a carta, as ações, as regras e o registro', () => {
  it.each(['vantagem', 'd20DaEsquiva', 'critaAte', 'critico'])('reacoes.rolagem.%s', (campo) => {
    expect(lerEstado(estado({ reacoes: [{ ...REACAO, rolagem: { ...ROLAGEM, [campo]: 99 } }] }))).toEqual(estado({ reacoes: [{ ...REACAO, rolagem: sem(ROLAGEM, campo) }] }))
    expect(avisou(campo)).toBe(true)
  })

  it('o atacante sem nome não tira a caixa de reação: ela abre com "Alguém"', () => {
    expect(lerEstado(estado({ reacoes: [{ ...REACAO, atacante: '' }] }))).toEqual(estado({ reacoes: [{ ...REACAO, atacante: ATACANTE_SEM_NOME }] }))
  })

  it.each(['mods', 'natureza'])('cartas.selos.%s', (campo) => {
    const [selo] = CARTA_DA_ANA.selos
    const comSelo = (novo: unknown) => estado({ cartas: [{ ...CARTA_DA_ANA, selos: [novo] }, CARTA_DO_BANDO] })
    expect(lerEstado(comSelo({ ...selo, [campo]: 'torto' }))).toEqual(comSelo(sem(selo, campo)))
    expect(avisou(campo)).toBe(true)
  })

  it('cartas.bando: a vida do membro e o dono tortos saem, e a vida de invocado alheio segue forjada (não passa)', () => {
    const [membro] = CARTA_DO_BANDO.bando.membros
    const comBando = (bando: unknown, lado = 'eu') => estado({ cartas: [CARTA_DA_ANA, { ...CARTA_DO_BANDO, lado, bando }] })
    expect(lerEstado(comBando({ donoTokenId: 7, membros: [{ ...membro, vida: 'cheia' }] }))).toEqual(comBando({ membros: [sem(membro, 'vida')] }))
    expect(lerEstado(comBando({ membros: [membro] }, 'outro'))).toEqual(comBando({ membros: [sem(membro, 'vida')] }, 'outro'))
  })

  it('acoes.ataqueExtra torto sai, e as ações da vez ficam', () => {
    expect(lerEstado(estado({ acoes: { ...ACOES, ataqueExtra: { usadas: -1 } } }))).toEqual(estado({ acoes: sem(ACOES, 'ataqueExtra') }))
  })

  it('a linha torta do registro sai sozinha; as regras tortas viram "sem regras"', () => {
    expect(lerEstado(estado({ registro: [{ ...LINHA, rodada: 'um' }, LINHA] }))).toEqual(estado())
    expect(lerEstado(estado({ regras: 'nenhuma' }))).toEqual(estado())
    expect(avisou('registro') && avisou('regras')).toBe(true)
  })

  it('o obrigatório torto ainda recusa o recorte: a rodada, a vez e o nome da carta', () => {
    expect(lerEstado(estado({ rodada: 0 }))).toBeNull()
    expect(lerEstado(estado({ vez: 'c-ninguem' }))).toBeNull()
    expect(lerEstado(estado({ cartas: [{ ...CARTA_DA_ANA, nome: 7 }, CARTA_DO_BANDO] }))).toBeNull()
  })
})

describe('a mira de um colega na mesa', () => {
  const MIRA = { type: 'batalha.miraNaMesa', tokenId: 'tok-bia', forma: { tipo: 'volta', ate: 2 }, cor: 'azul', acendeQuemUsa: false, direcao: 'leste', ponto: { col: 1, row: 2 }, centroId: 'tok-ogro' }

  it('direção, ponto e centro tortos saem, e a mira aparece; no pedido do jogador, torto ainda recusa', () => {
    expect(parseBatalhaMiraNaMesa(MIRA)).not.toBeNull()
    expect(parseBatalhaMiraNaMesa({ ...MIRA, direcao: 'cima', ponto: 'ali', centroId: '' })).toEqual(sem(sem(sem(MIRA, 'direcao'), 'ponto'), 'centroId'))
    const pedido = { type: 'batalha.mira', tokenId: 'tok-ana', acao: { tipo: 'atacar', armaId: null } }
    expect(parseBatalhaMira({ ...pedido, ponto: { col: 1, row: 2 } })).not.toBeNull()
    expect(parseBatalhaMira({ ...pedido, ponto: 'ali' })).toBeNull()
  })
})
