import { describe, expect, it } from 'vitest'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { agruparSaude } from './gruposDaSaude'
import { lerSaude, type CampoDaSaude } from './saude'
import { CARTAS_POR_IDEIA, FAMILIAS_DE_SENTIDO, FICHAS_DO_KIT, fichasComTextos, fichasDoKit, ideiaDaCarta, NOMES_DAS_IDEIAS } from './saudeEmLote.testkit'

/** O teto do pedido: com 40 fichas e 300 textos, ler e agrupar cabem em 1 segundo. */
const TETO_MS = 1_000

/** Uma palavra trocada, e a regra do jogo é outra: cada par tem de virar duas perguntas. */
const PARES_QUE_NAO_SE_JUNTAM: readonly [CampoDaSaude, string, string][] = [
  ['custo', 'Gasta 10 de SP no total', 'Gasta 30 de HP no total'],
  ['custo', 'Gasta 10 de SP por turno', 'Gasta 8 de SP'],
  ['custo', 'Gasta 10 de SP no total', 'Gasta 10 de SP por aliado'],
  ['acao', 'Gasta a ação bônus do turno', 'Gasta a ação completa do turno'],
  ['acao', 'Usa a ação bônus do turno', 'Não usa a ação bônus do turno'],
  ['tempo', '3 vezes por batalha, no máximo', '1 vez por dia, no máximo'],
  ['tempo', '1 vez por dia, no máximo', '1 vez por turno, no máximo'],
  ['tempo', 'Espera 3 turnos depois de usar', 'Dura 4 turnos depois de usar'],
  ['tempo', 'Espera 3 turnos para usar de novo', 'Espera 2 a 4 turnos para usar de novo'],
]

const gruposDosTextos = (campo: CampoDaSaude, textos: readonly string[]) => {
  const fichas = fichasComTextos(campo, textos)
  return agruparSaude(lerSaude(fichas, SISTEMA_ONE_PIECE).achados, fichas, SISTEMA_ONE_PIECE, new Set()).grupos
}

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

    // Parecidos na escrita, diferentes na regra: nunca na mesma pergunta.
    expect(PARES_QUE_NAO_SE_JUNTAM.filter(([campo, um, outro]) => gruposDosTextos(campo, [um, outro]).length !== 2)).toEqual([])

    // A pergunta mostra o jeito de escrever mais repetido, contado sem o número: "Só 2" e "Só 3" são o mesmo jeito.
    const [deUsos, ...resto] = gruposDosTextos('tempo', ['1 vez por batalha, no máximo', 'Só 3 vezes por batalha', 'Só 2 vezes por batalha'])
    expect(resto).toEqual([])
    expect(deUsos.modelo.texto).toBe('Só 2 vezes por batalha')
  })

  it('o sentido da frase entra na conta: quem devolve, nega, põe condição ou depende de outra coisa nunca fica na pergunta de quem gasta', () => {
    const errados = FAMILIAS_DE_SENTIDO.flatMap(({ nome, campo, certa, iguais, destoam }) => {
      const juntos = (outro: string): boolean => gruposDosTextos(campo, [certa, outro]).length === 1
      // Todo texto da tabela tem de chegar à fila: o que a batalha lê sozinha não provaria nada.
      const foraDaFila = [certa, ...iguais, ...destoam].filter((texto) => gruposDosTextos(campo, [texto]).length !== 1)
      return [
        ...foraDaFila.map((texto) => `${nome}: "${texto}" não chegou à fila`),
        ...destoam.filter(juntos).map((texto) => `${nome}: "${texto}" caiu na pergunta de "${certa}"`),
        ...iguais.filter((texto) => !juntos(texto)).map((texto) => `${nome}: "${texto}" saiu da pergunta de "${certa}"`),
      ]
    })
    expect(errados).toEqual([])

    // Os dois textos do erro visto na tela, e a frase em que só a ordem diz o que se gasta e o que se ganha.
    expect(gruposDosTextos('custo', ['até 30 de SP', 'Devolve 10 de SP para ele'])).toHaveLength(2)
    expect(gruposDosTextos('custo', ['Gasta 10 de SP e ganha 5 de HP', 'Ganha 10 de SP e gasta 5 de HP'])).toHaveLength(2)
    expect(gruposDosTextos('custo', ['Passa 10 de HP do aliado para o alvo', 'Passa 10 de HP do alvo para o aliado'])).toHaveLength(2)
    expect(gruposDosTextos('custo', ['Perde a munição', 'Perde toda a munição'])).toHaveLength(2)
    // A regra de sugestão junta por ela mesma ("ção Bônus" com "cao simples"), mas não quem põe condição, nem duas condições diferentes.
    expect(gruposDosTextos('acao', ['ção Bônus', 'cao simples', 'ção Bônus / se errar']).map((grupo) => grupo.cartas.length)).toEqual([2, 1])
    expect(gruposDosTextos('dano', ['2d6 + 10 se errar', '2d6 + 10 enquanto queimar', '2d6 + 10 no mar'])).toHaveLength(3)
  })
})
