/**
 * LEITOR TOLERANTE NA BATALHA (Fase 2 da arrumação, item 2): o recorte (`batalha.estado`) e os efeitos (`batalha.efeitos`)
 * que o jogador lê. Um campo opcional torto sai sozinho, com aviso (a rota e o nome do campo, nunca o valor), e o resto
 * do pacote vale. Campo obrigatório torto ainda recusa aquele pacote.
 *
 * Os testes de "hoje" (caracterização) gravam o pacote válido: ele tem de continuar dando o mesmo.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { parseBatalhaEfeitos, parseBatalhaEstado } from './protocoloDaBatalha'

const CARTA_DA_ANA = { id: 'c-ana', tokenId: 'tok-ana', nome: 'Ana', lado: 'eu', equipe: { nome: 'Azul', cor: '#3366ff' }, personagemId: 'p-ana', extra: 'rodada', escudo: 5, escudoMax: 10, forma: 'Lobo', ladoNaLuta: 1, companionDe: 'Bia' }
const CARTA_DO_OGRO = { id: 'c-ogro', tokenId: 'tok-ogro', nome: 'Ogro', lado: 'outro', vida: { atual: 3, maximo: 9 } }
const LINHA = { id: 'l1', rodada: 1, autor: 'Mestre', texto: 'Começou', podeDesfazer: false, desfeita: { por: 'Mestre' } }
const GOLPE = { golpeId: 'g1', atacanteTokenId: 'tok-ogro', nome: 'Pancada', alvos: [{ tokenId: 'tok-ana', d20: 12, total: 14, saida: 'metade' }], variante: 'Forte' }
const CONTRA = { golpeId: 'g1', tokenId: 'tok-ana', atacanteTokenId: 'tok-ogro', origem: 'Aparar', so: 'atacar', deGraca: true, seguraAVez: true, oportunidade: 'tok-ogro' }

/** Um recorte válido com os opcionais de cada leitor (carta, registro, golpe, contra e o próprio estado). */
function estado(extra: Record<string, unknown> = {}) {
  return {
    rodada: 1,
    turno: { n: 0, m: 2 },
    vez: 'c-ogro',
    proxima: 'c-ana',
    minhaVez: false,
    vezForaDaVista: false,
    cartas: [CARTA_DA_ANA, CARTA_DO_OGRO],
    registro: [LINHA],
    regras: null,
    golpes: [GOLPE],
    contras: [CONTRA],
    judge: { x: 1, y: 2 },
    muralhas: [{ casas: [{ col: 1, row: 1 }], visao: true }],
    ...extra,
  }
}

const NUMERO = { rotulo: 'FOR', de: 10, para: 12, nota: '+2' }
const TRANSFORMACAO = { seq: 1, tipo: 'transformacao', tokenId: 'tok-ana', forma: 'Lobo', imagem: null, numeros: [NUMERO] }
const TESTE_DA_MARCA = { tokenId: 'tok-ana', lado: 'quemUsa', atributo: 'Percepção', d20: 15, modificador: 0, total: 15, outro: 3, contra: { tipo: 'cd', cd: 15 }, passou: true }
const TESTE = { seq: 2, tipo: 'teste', origem: 'marca', testes: [TESTE_DA_MARCA] }

function lerEstado(valor: unknown) {
  return parseBatalhaEstado({ type: 'batalha.estado', estado: valor })?.estado ?? null
}

function lerEfeitos(efeitos: unknown[]) {
  return parseBatalhaEfeitos({ type: 'batalha.efeitos', efeitos })?.efeitos ?? null
}

function semCampo<T extends Record<string, unknown>>(objeto: T, campo: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(objeto).filter(([chave]) => chave !== campo))
}

let aviso: MockInstance<typeof console.warn>
beforeEach(() => {
  aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => aviso.mockRestore())

function avisos(): string[] {
  return aviso.mock.calls.map((chamada) => String(chamada[0]))
}

describe('batalha: hoje (caracterização)', () => {
  it('o recorte válido chega igual, com os opcionais da carta, do registro, do golpe, do contra e do estado', () => {
    expect(lerEstado(estado())).toEqual(estado())
    expect(aviso).not.toHaveBeenCalled()
  })

  it('os efeitos válidos chegam iguais, com os números da forma e o outro d20 do teste', () => {
    expect(lerEfeitos([TRANSFORMACAO, TESTE])).toEqual([TRANSFORMACAO, TESTE])
    expect(aviso).not.toHaveBeenCalled()
  })
})

describe('batalha: opcional torto sai sozinho', () => {
  it('o recorte e os efeitos chegam sem o campo torto, com aviso do nome (antes o pacote inteiro sumia)', () => {
    const torto = estado({
      cartas: [{ ...CARTA_DA_ANA, forma: 7 }, { ...CARTA_DO_OGRO, personagemId: 'p-ogro' }],
      registro: [{ ...LINHA, desfeita: 'Mestre' }],
      golpes: [{ ...GOLPE, variante: 5, alvos: [{ ...GOLPE.alvos[0], saida: 'voar' }] }],
      contras: [{ ...CONTRA, so: 'fugir' }],
      judge: 'perto',
      acoes: {},
      muralhas: [{ casas: [], visao: true }],
    })
    expect(lerEstado(torto)).toEqual({
      ...semCampo(semCampo(estado(), 'judge'), 'muralhas'),
      cartas: [semCampo(CARTA_DA_ANA, 'forma'), CARTA_DO_OGRO],
      registro: [semCampo(LINHA, 'desfeita')],
      golpes: [{ ...semCampo(GOLPE, 'variante'), alvos: [semCampo(GOLPE.alvos[0], 'saida')] }],
      contras: [semCampo(CONTRA, 'so')],
    })
    const tortosNoEstado = ['forma', 'personagemId', 'desfeita', 'variante', 'saida', 'so', 'judge', 'acoes', 'muralhas']
    expect(tortosNoEstado.filter((campo) => !avisos().some((texto) => texto.includes('jogador:batalha.estado') && texto.includes(`"${campo}"`)))).toEqual([])
    expect(avisos().some((texto) => texto.includes('fugir') || texto.includes('perto'))).toBe(false)

    const efeitos = lerEfeitos([{ ...TRANSFORMACAO, numeros: [] }, { ...TESTE, testes: [{ ...TESTE_DA_MARCA, outro: 0 }] }])
    expect(efeitos).toEqual([semCampo(TRANSFORMACAO, 'numeros'), { ...TESTE, testes: [semCampo(TESTE_DA_MARCA, 'outro')] }])
    expect(['numeros', 'outro'].every((campo) => avisos().some((texto) => texto.includes('jogador:batalha.efeitos') && texto.includes(`"${campo}"`)))).toBe(true)

    // Obrigatório torto ainda recusa aquele pacote, e só ele.
    expect(lerEstado(estado({ rodada: 0 }))).toBeNull()
    expect(lerEfeitos([{ ...TRANSFORMACAO, tokenId: '' }])).toBeNull()
  })
})
