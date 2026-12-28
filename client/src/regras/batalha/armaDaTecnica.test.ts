/**
 * B38 (28/12/2026): a técnica que soma o Dano da Arma ou o Dano da Bala, de quem leva mais de uma arma. A conta pegava a
 * primeira equipada: um disco de arremesso de dano 0 e sem bala deixava a técnica só com o atributo. A arma marcada é a que
 * serve à fórmula, com a bala do pente dela, igual no mapa (mestre e jogadora), na Arena e no site; quem usa pode trocar.
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CURANDEIRA, ENTRADAS, MARUJO, usar, type EntradaDoContrato } from '../../components/batalha/contratoDoCombate.testkit'
import { armaPadraoNaBatalha, golpesDeHabilidade, type GolpeNaTela } from '../../components/batalha/dadosDoMenu'
import { MiraDoGolpe, type EscolhaDaMira } from '../../components/batalha/MiraDoGolpe'
import { sugestaoParaNpc } from '../../lib/batalha/golpe'
import { PREFIXO_DA_ARMA_DA_MOCHILA } from '../../lib/batalha/leituraDaFicha'
import { lerDanoDoCartao } from '../../lib/livros/saude'
import { novoCartao, type CartaoDaFicha, type Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { novaCarta, type TurnosDaCena } from '../../lib/batalha/turnos'
import type { CarriedItem } from '../../types/map'

const PERCEPCAO = 35
const DA_ARMA = 20
const DA_BALA = 10
const FORMULA = 'Dano da Bala + Dano da Arma + Percepção'
const TIRO: CartaoDaFicha = { ...novoCartao('Tiro Marcado'), id: 'cart_tiro_marcado', campos: { acao: 'Simples', efeito: '-', custo: '10 SP', tempo: '1', dano: FORMULA } }

const MUNICAO = 'item_bala_de_treino'
const DISCO: CarriedItem = { id: 'vaga_disco', nome: 'Disco de Treino', tipo: 'arremesso', equipado: true, regra: { ataque: { dano: 0, soma: '', acao: 'Ação Simples', alvos: 1 }, arremesso: { volta: true, recarga: { acao: 'Ação Livre', rodadas: 1 } } } }
const PISTOLA: CarriedItem = {
  id: 'vaga_pistola',
  nome: 'Pistola de Treino',
  tipo: 'fogo',
  equipado: true,
  pente: { balaId: MUNICAO, n: 3, nome: 'Bala de Treino', regra: { bala: { modo: 'soma', valor: DA_BALA } } },
  regra: { ataque: { dano: DA_ARMA, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }, pente: { capacidade: 6, aceita: [MUNICAO], recarga: { acao: 'Ação Simples', rodadas: 0 } } },
}
const idDaArma = (vaga: CarriedItem) => `${PREFIXO_DA_ARMA_DA_MOCHILA}${vaga.id}`

/** A atiradora com estas armas na mochila, nesta ordem. */
function atiradora(mochila: CarriedItem[], tipo: Personagem['tipo'] = 'jogador'): Personagem {
  return { ...CURANDEIRA, id: 'pers_atiradora_de_treino', nome: 'Atiradora de Treino', tipo, atributos: { ...CURANDEIRA.atributos, percepcao: PERCEPCAO }, abas: { habilidades: [TIRO] }, mochila }
}

function tiroDe(quem: Personagem): GolpeNaTela {
  const golpe = golpesDeHabilidade(quem, SISTEMA_ONE_PIECE, undefined, null, armaPadraoNaBatalha(quem, undefined)).find((candidato) => candidato.cartaoId === TIRO.id)
  if (golpe === undefined) throw new Error('o menu não trouxe o Tiro Marcado')
  return golpe
}

beforeEach(() => Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true))

describe('B38: duas armas, a primeira de dano 0 e sem bala', () => {
  let aberta: EntradaDoContrato | null = null
  afterEach(() => {
    aberta?.fechar()
    aberta = null
  })

  it.each(ENTRADAS)('$nome: o menu já marca a Pistola (35 + 20 + 10 = 65), oferece as duas, e é 65 que sai da vida', ({ montar }) => {
    const quem = atiradora([DISCO, PISTOLA])
    const entrada = montar({ a: [{ ficha: quem, casa: { col: 5, row: 4 }, daJogadora: true }], b: [{ ficha: MARUJO, casa: { col: 6, row: 4 } }] })
    aberta = entrada
    entrada.vezDe(quem.nome)
    const golpe = entrada.golpe(quem.nome, TIRO.id)
    expect([golpe.armaId, golpe.dano.valor]).toEqual([idDaArma(PISTOLA), PERCEPCAO + DA_ARMA + DA_BALA])
    expect(golpe.armas?.map((arma) => [arma.nome, arma.dano.valor, arma.nota])).toEqual([['Disco de Treino', PERCEPCAO, 'não usa bala'], ['Pistola de Treino', PERCEPCAO + DA_ARMA + DA_BALA, null]])
    const antes = entrada.recurso(MARUJO.nome, 'hp')
    expect(usar(entrada, quem.nome, TIRO.id, [MARUJO.nome])).toEqual({ ok: true, tela: null })
    entrada.ninguemReage()
    expect(antes - entrada.recurso(MARUJO.nome, 'hp')).toBe(PERCEPCAO + DA_ARMA + DA_BALA)
    // A bala gasta é a do pente da Pistola.
    expect(entrada.golpe(quem.nome, TIRO.id).balas?.map((bala) => bala.municao)).toEqual([2])
  })
})

describe('B38: a Padrão que não serve, nenhuma que serve, e quem mais faz a conta', () => {
  it('a Padrão fica marcada e a mira diz por quê e deixa trocar; sem bala nenhuma, a frase; o editor e o NPC usam a mesma escolha', () => {
    const golpe = tiroDe(atiradora([{ ...DISCO, armaPadrao: true }, PISTOLA]))
    expect([golpe.armaId, golpe.dano.valor]).toEqual([idDaArma(DISCO), PERCEPCAO])
    const pedidos: EscolhaDaMira[] = []
    const raiz = document.createElement('div')
    const root = createRoot(raiz)
    document.body.appendChild(raiz)
    act(() => root.render(createElement(MiraDoGolpe, { golpe, carga: 0, alvos: [{ tokenId: 'tok_alvo', nome: 'Alvo', lado: 'outro', caiu: false }], onLancar: (pedido) => pedidos.push(pedido) > 0, onVoltar: () => undefined })))
    const AVISO = 'Disco de Treino é a arma padrão e não usa bala: a bala conta 0.'
    expect(raiz.textContent).toContain(AVISO)
    act(() => [...raiz.querySelectorAll<HTMLElement>('label')].find((opcao) => opcao.textContent?.includes('Pistola de Treino'))?.click())
    expect(raiz.textContent).not.toContain(AVISO)
    act(() => raiz.querySelector<HTMLButtonElement>('button[type="submit"]')?.click())
    act(() => root.unmount())
    raiz.remove()
    expect(pedidos.map(({ alvos, armaId, balaId }) => [alvos[0]?.dano, armaId, balaId])).toEqual([[PERCEPCAO + DA_ARMA + DA_BALA, idDaArma(PISTOLA), `municao:${MUNICAO}`]])

    // Nenhuma usa bala: uma arma só, sem pergunta, e o porquê do número menor.
    const semBala = tiroDe(atiradora([DISCO]))
    expect([semBala.armas, semBala.avisoDaArma]).toEqual([undefined, 'Nenhuma arma equipada usa bala: a bala conta 0.'])

    // O editor e a sugestão do NPC: a mesma arma que a mira marca.
    const npc = atiradora([DISCO, PISTOLA], 'npc')
    const noEditor = lerDanoDoCartao(FORMULA, TIRO, npc, SISTEMA_ONE_PIECE)
    expect([noEditor?.valor, noEditor?.motivo]).toEqual([PERCEPCAO + DA_ARMA + DA_BALA, expect.stringContaining('dá para trocar')])
    const carta = novaCarta('tok_npc', npc.id, npc.nome)
    const turnos: TurnosDaCena = { cartas: [carta, novaCarta('tok_alvo', MARUJO.id, MARUJO.nome)], vez: carta.id, rodada: 1, desempate: 'd20', d20: {}, empates: {}, extras: {}, gastos: {} }
    const sugestao = sugestaoParaNpc(npc, { turnos, registro: [], regras: null }, { personagens: [npc, MARUJO], sistema: SISTEMA_ONE_PIECE, equipes: undefined, caidos: new Set() })
    expect(sugestao).toMatchObject({ cartaoId: TIRO.id, armaId: idDaArma(PISTOLA) })
  })
})
