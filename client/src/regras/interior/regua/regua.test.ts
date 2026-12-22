import { describe, expect, it } from 'vitest'
import type { Prop, TipoMobilia } from '../../../types/map'
import { criarMovel } from '../../../lib/doMobilia/catalogo'
import { girar } from '../gradeDaSala'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from '../salasDeProva.fixture'
import { comAjuste, conferirSala, type AjusteDaRegua, type Falta, type SalaParaConferir } from './faltas'
import type { IdDaRegra, ModeloDaRegua } from './tabela'

/*
 * A RÉGUA DO MOBILIAR contra salas montadas à mão: a boa passa sem falta nenhuma, e cada defeito acende a regra dele na
 * peça certa. O giro é o do app (0 = a frente para o sul, 90 = para o oeste, 270 = para o leste).
 */

type Movel = readonly [tipo: TipoMobilia, x: number, y: number, giro?: number]

const ORIGEM = { x: 3 * GRADE_DE_PROVA, y: 2 * GRADE_DE_PROVA }

/** A sala de `w` x `h` casas com a porta na parede de baixo, começando em `porta` casas do lado oeste. */
function sala(modelo: ModeloDaRegua, w: number, h: number, porta: number, moveis: readonly Movel[], giro = 0): SalaParaConferir {
  const vazia = salaDeProva({ nome: 'prova', pontos: retangulo(w, h), portas: [{ aresta: 2, casa: w - 1 - porta }], giro }, { material: 'madeira', thickness: 'medium' })
  const centro = { x: ORIGEM.x + (w / 2) * GRADE_DE_PROVA, y: ORIGEM.y + (h / 2) * GRADE_DE_PROVA }
  const props = moveis.map(([tipo, x, y, r = 0], i): Prop => {
    const p = girar({ x: ORIGEM.x + x * GRADE_DE_PROVA, y: ORIGEM.y + y * GRADE_DE_PROVA }, centro, giro)
    return { ...criarMovel(tipo, p, GRADE_DE_PROVA, `m${i}`), rotation: r + giro }
  })
  return { mapa: { ...vazia.mapa, props }, salaId: vazia.salaId, modelo, epoca: 'moderno' }
}

const conferir = (s: SalaParaConferir, ajuste: AjusteDaRegua = {}): readonly Falta[] => conferirSala(s, comAjuste(ajuste)) ?? []
const nomes = (faltas: readonly Falta[]): string[] => faltas.map((f) => `${f.regra}:${f.tipo ?? '-'}`)

/** A roda da lareira: o sofá de frente, as poltronas dos lados, a estante e o baú na parede, a porta livre. */
const RODA: readonly Movel[] = [
  ['lareira', 3.5, 0.7],
  ['sofa', 3.5, 3.4, 180],
  ['poltrona', 1.6, 2.2, 270],
  ['poltrona', 5.4, 2.2, 90],
  ['bau', 6.5, 3.4, 90],
]
const ESTANTE: Movel = ['estanteDeLivros', 0.45, 3.7, 270]
const BOA: readonly Movel[] = [...RODA, ESTANTE]

describe('a régua do Mobiliar', () => {
  it('a sala de estar boa passa sem falta, e a mesma sala com cama e duas geladeiras reprova', () => {
    expect(conferir(sala('salaDeEstar', 7, 5, 5, BOA))).toEqual([])

    // A foto de 22/12: a cama de casal atrás do sofá e as duas geladeiras ao lado da porta.
    const ruim = conferir(sala('salaDeEstar', 7, 5, 3, [['sofa', 3.5, 2], ['camaDeCasal', 5.8, 1.2], ['mesaQuadrada', 3.5, 0.7], ['geladeira', 2.4, 4.45, 180], ['geladeira', 4.6, 4.45, 180]]))
    expect(nomes(ruim)).toEqual(expect.arrayContaining(['foraDoLugar:camaDeCasal', 'foraDoLugar:geladeira', 'duasIguais:geladeira']))
    expect(ruim.find((f) => f.tipo === 'camaDeCasal')).toEqual({ regra: 'foraDoLugar', peca: 'm1', tipo: 'camaDeCasal', numero: 4, limite: 0 })
    // A mesma cama num quarto está no lugar dela.
    expect(nomes(conferir(sala('quarto', 5, 5, 3, [['camaDeCasal', 1.7, 1.2], ['guardaRoupa', 4, 0.5]])))).not.toContain('foraDoLugar:camaDeCasal')
  })

  it('cada defeito montado à mão acende a regra dele, na peça dele', () => {
    const naEstar = (...a_mais: readonly Movel[]): SalaParaConferir => sala('salaDeEstar', 7, 5, 5, [...BOA, ...a_mais])
    const casos: readonly (readonly [IdDaRegra, TipoMobilia | '-', SalaParaConferir])[] = [
      ['semEssencial', '-', sala('quarto', 4, 4, 2, [['guardaRoupa', 1, 0.5]])],
      ['assentoSemAlvo', 'poltrona', sala('salaDeEstar', 7, 5, 5, BOA.map((m) => (m[0] === 'poltrona' && m[1] < 3 ? ['poltrona', 1.6, 2.2, 90] : m)))],
      ['cadeiraLongeDaMesa', 'cadeira', sala('taverna', 7, 5, 5, [['mesaQuadrada', 2, 2], ['cadeira', 2, 3.6, 180], ['cadeira', 1.2, 2, 270]])],
      ['mesaSemAssento', 'escrivaninha', sala('escritorio', 5, 4, 3, [['escrivaninha', 2, 0.6], ['cadeira', 4.4, 1, 90]])],
      ['costasLonge', 'estanteDeLivros', sala('salaDeEstar', 7, 5, 5, [...RODA, ['estanteDeLivros', 1.4, 3.7, 270]])],
      ['frenteTapada', 'estanteDeLivros', naEstar(['caixa', 1.15, 3.7])],
      ['portaTapada', 'bau', naEstar(['bau', 5.5, 4.4])],
      ['camaNaPorta', 'catre', sala('quarto', 4, 4, 1, [['catre', 1.5, 1.4]])],
      ['semCaminho', 'guardaRoupa', sala('quarto', 7, 3, 5, [['camaDeCasal', 3, 1.2], ['mesaQuadrada', 3, 2.4], ['guardaRoupa', 1.1, 0.5]])],
      ['pequenaSolta', 'caixa', sala('deposito', 7, 6, 5, [['prateleiraDeDeposito', 2, 0.5], ['caixa', 3.5, 3]])],
      ['ocupacaoMinima', '-', sala('salaDeEstar', 7, 5, 5, [['sofa', 3.5, 0.7], ['mesaDeCentro', 3.5, 2.2]])],
      ['ocupacaoMaxima', '-', sala('quarto', 4, 4, 2, [['camaDeCasal', 1.2, 1.2], ['camaDeCasal', 2.8, 1.2, 0], ['guardaRoupa', 1, 3], ['guardaRoupa', 0.6, 2.8]])],
      ['maiorVazio', '-', sala('loja', 9, 8, 5, [['balcao', 1.5, 0.6], ['prateleiraDeDeposito', 8.5, 2, 90]])],
      ['mesasEmGrade', 'mesaQuadrada', sala('taverna', 9, 5, 7, [['mesaQuadrada', 2, 2.5], ['mesaQuadrada', 4.5, 2.5], ['mesaQuadrada', 7, 2.5]])],
      ['duasIguais', 'piano', sala('taverna', 9, 5, 7, [['piano', 2, 0.7], ['piano', 6, 0.7]])],
      ['repeticao', 'estanteDeLivros', sala('escritorio', 9, 5, 7, [1.2, 3.3, 5.4, 7.5].map((x): Movel => ['estanteDeLivros', x, 0.45]))],
      ['simetria', '-', sala('escritorio', 9, 5, 4, [1.5, 7.5].flatMap((x): Movel[] => [['estanteDeLivros', x, 0.45], ['vaso', x, 2], ['bau', x, 4.5, 180]]))],
    ]
    for (const [regra, tipo, s] of casos) expect(nomes(conferir(s)), regra).toContain(`${regra}:${tipo}`)
  })

  it('a sala girada dá as mesmas faltas, e cada regra se desliga ou muda de valor pela tabela', () => {
    const torta: readonly Movel[] = [...RODA, ['estanteDeLivros', 1.4, 3.7, 270], ['camaDeCasal', 5.8, 1.2]]
    const reta = conferir(sala('salaDeEstar', 7, 5, 5, torta))
    expect(nomes(reta)).toEqual(expect.arrayContaining(['foraDoLugar:camaDeCasal', 'costasLonge:estanteDeLivros']))
    expect(nomes(conferir(sala('salaDeEstar', 7, 5, 5, torta, 30)))).toEqual(nomes(reta))
    expect(nomes(conferir(sala('salaDeEstar', 7, 5, 5, torta), { costasLonge: { ligada: false } }))).toEqual(nomes(reta).filter((n) => n !== 'costasLonge:estanteDeLivros'))
    expect(nomes(conferir(sala('salaDeEstar', 7, 5, 5, torta), { costasLonge: { valor: 2 } }))).not.toContain('costasLonge:estanteDeLivros')
  })
})
