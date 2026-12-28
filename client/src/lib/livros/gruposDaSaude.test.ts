import { describe, expect, it } from 'vitest'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { agruparSaude } from './gruposDaSaude'
import { lerSaude } from './saude'
import { CARTAS_POR_IDEIA, FICHAS_DO_KIT, fichasDoKit, ideiaDaCarta, NOMES_DAS_IDEIAS } from './saudeEmLote.testkit'

/** O teto do pedido: com 40 fichas e 300 textos, ler e agrupar cabem em 1 segundo. */
const TETO_MS = 1_000

describe('Corrigir em lote: os grupos', () => {
  it('40 fichas e 300 textos viram um grupo por ideia, sem misturar, em até 1 s; a carta pulada sai da fila', () => {
    const fichas = fichasDoKit()
    const antes = performance.now()
    const { achados } = lerSaude(fichas, SISTEMA_ONE_PIECE)
    const { grupos, puladas } = agruparSaude(achados, fichas, SISTEMA_ONE_PIECE, new Set())
    const levou = performance.now() - antes

    expect(fichas).toHaveLength(FICHAS_DO_KIT)
    expect(achados.filter((achado) => achado.leitura.estado === 'naoLe')).toHaveLength(300)
    expect(grupos.map((grupo) => [...new Set(grupo.cartas.map((carta) => ideiaDaCarta(carta.cartaoId)))]).filter((ideias) => ideias.length > 1), 'grupo com duas ideias').toEqual([])
    expect(grupos.map((grupo) => `${ideiaDaCarta(grupo.cartas[0].cartaoId)} ${grupo.cartas.length}`).sort()).toEqual(NOMES_DAS_IDEIAS.map((ideia) => `${ideia} ${CARTAS_POR_IDEIA}`).sort())
    expect(puladas).toBe(0)
    expect(levou).toBeLessThan(TETO_MS)

    // "2 vezes" e "3 vezes" são a mesma pergunta, e a pergunta mostra o jeito de escrever mais repetido.
    const usos = grupos.find((grupo) => ideiaDaCarta(grupo.modelo.cartaoId) === 'usos')
    if (usos === undefined) throw new Error('sem o grupo dos usos')
    expect(usos.cartas.some((carta) => carta.texto.includes('2 vezes')) && usos.cartas.some((carta) => carta.texto.includes('3 vezes'))).toBe(true)
    expect(usos.modelo.texto).toBe(usos.escritos[0].texto)

    // Pular o grupo inteiro e uma ficha de outro: saem da fila, e o que sobra continua igual.
    const daFicha = grupos[1].cartas.filter((carta) => carta.personagemId === grupos[1].cartas[0].personagemId)
    const depois = agruparSaude(achados, fichas, SISTEMA_ONE_PIECE, new Set([...grupos[0].cartas, ...daFicha].map((carta) => carta.marca)))
    expect(depois.puladas).toBe(CARTAS_POR_IDEIA + daFicha.length)
    expect(depois.grupos).toHaveLength(NOMES_DAS_IDEIAS.length - 1)
    expect(depois.grupos.flatMap((grupo) => grupo.cartas)).toHaveLength(300 - CARTAS_POR_IDEIA - daFicha.length)
    // Os maiores primeiro: o que perdeu uma ficha vai para o fim.
    expect(depois.grupos.at(-1)?.chave).toBe(grupos[1].chave)

    // Negação não se junta com quem não a tem: "não usa a ação bônus" é o contrário.
    const comNao = fichas.map((ficha) => ({ ...ficha, abas: { ...ficha.abas, habilidades: ficha.abas.habilidades.map((carta) => (carta.id === 'bonus-01' ? { ...carta, campos: { acao: 'Não usa a ação bônus do turno' } } : carta)) } }))
    const doContrario = agruparSaude(lerSaude(comNao, SISTEMA_ONE_PIECE).achados, comNao, SISTEMA_ONE_PIECE, new Set()).grupos.find((grupo) => grupo.cartas.some((carta) => carta.cartaoId === 'bonus-01'))
    expect(doContrario?.cartas).toHaveLength(1)
  })
})
