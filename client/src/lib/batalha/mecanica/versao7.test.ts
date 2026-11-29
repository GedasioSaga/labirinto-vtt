import { describe, expect, it } from 'vitest'
import { condicaoDaFabrica, desviaComDesvantagem } from '../../condicoes/fabrica'
import { guardarMecanica } from './modelos'
import { lerMecanica, precisaDaVersao7, type MecanicaV2 } from './modelo'
import { pecaNova, pecasDo } from './pecas'

/**
 * CONDIÇÕES PERSONALIZÁVEIS, E2 (docs/design/condicoes-personalizaveis/PLANO.md §4): o teste da etapa. A versão 7 lê e
 * grava os campos novos; a mesma técnica marcada como 6 é recusada; a técnica de antes (6, sem chave nova) regrava
 * byte a byte igual.
 */

const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')

/** Uma técnica comum com tudo o que a 7 abre no golpe: a variação, a própria com pilhas, "só o nome", a Marca, o Diminui, a Pergunta e o tipo do golpe. */
const NO_GOLPE_V7 = {
  versao: 7,
  acao: 'simples',
  custos: [],
  limite: {},
  alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  efeitos: [
    { tipo: 'selo', nome: 'Envenenado', duracao: 3, ajuste: { rotulo: 'Punho Tóxico', saidas: [] } },
    { tipo: 'selo', nome: 'Gosma', duracao: 2, pilhas: 2, propria: { nome: 'Gosma', cor: ENVENENADO.cor, simbolo: ENVENENADO.simbolo, tipo: ENVENENADO.tipo, pecas: ENVENENADO.pecas, prazo: ENVENENADO.prazo, saidas: ENVENENADO.saidas } },
    { tipo: 'selo', nome: 'Lento', duracao: 2, semRegra: true },
  ],
  dano: { base: { fixo: 20 } },
  golpe: { causa: [{ tipo: 'congelamento', regra: { quando: 'teste', vezes: 2, teste: { atributo: 'resistencia', cd: { fixo: 12 } }, soOQueOTipoDiz: true, casas: 2 } }] },
  pecas: [
    { tipo: 'marca', vezes: 1, desvDesv: true },
    { tipo: 'diminui', semRegra: true },
    {
      tipo: 'pergunta',
      perguntas: [
        {
          texto: 'Como bate?',
          respostas: [
            { nome: 'Corta', dano: 0, condicao: { nome: 'Sangrando', turnos: 3, pilhas: 3 }, perfuracao: 0 },
            { nome: 'Queima', dano: 0, condicao: { nome: 'Queimando', turnos: 2, forca: 2 }, perfuracao: 0 },
          ],
        },
      ],
    },
  ],
}

/** A forma ligada: o jeito da marca, a condição do fim e o elemento com força. */
const NA_FORMA_V7 = {
  versao: 7,
  acao: 'bonus',
  custos: [],
  limite: {},
  alvo: { quem: 'si', forma: { tipo: 'um' } },
  teste: { tipo: 'naoErra' },
  efeitos: [],
  uso: 'manter',
  pecas: [
    { tipo: 'transformacao', marca: true, marcaComo: { nome: 'Alvo do Dragão', vezes: 1, quem: 'todos', some: false, turnos: 2, desvDesv: false }, fadigaCond: 'Exausto' },
    { tipo: 'imbuir', elementos: [{ id: 'fogo', condicao: { nome: 'Queimando', turnos: 3, forca: 2 } }] },
  ],
}

/** A técnica de antes, já no formato do disco da 6: a Marca x1 com vantagem e nome "Marcado", o Diminui "Lento", a Pergunta de partida e o tipo do golpe. */
const DE_ANTES_V6 = {
  versao: 6,
  acao: 'simples',
  custos: [],
  limite: {},
  alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  efeitos: [{ tipo: 'selo', nome: 'Cego', duracao: 1 }],
  dano: { base: { fixo: 20 }, multiplicadores: { concentracao: true, surpresa: true } },
  golpe: { causa: [{ tipo: 'veneno', regra: { quando: 'sempre', vezes: 3, porVez: 10 } }] },
  pecas: [{ tipo: 'marca', vantagem: true, vezes: 1 }, { tipo: 'diminui', valor: 5 }, { tipo: 'pergunta' }],
}

function lida(valor: unknown): MecanicaV2 {
  const resultado = lerMecanica(valor)
  if (resultado.tipo !== 'pecas') throw new Error(`não leu: ${JSON.stringify(resultado)}`)
  return resultado.mecanica
}

function regravada(valor: unknown): string {
  return JSON.stringify(guardarMecanica(lida(valor)))
}

describe('mecânica versão 7 (condições personalizáveis, E2)', () => {
  it('a 7 lê os campos novos e os grava de volta como 7, sem perder nada', () => {
    const golpe = lida(NO_GOLPE_V7)
    expect(golpe.versao).toBe(7)
    const [variacao, propria, soONome] = golpe.efeitos
    expect(variacao).toMatchObject({ nome: 'Envenenado', ajuste: { rotulo: 'Punho Tóxico', saidas: [] } })
    expect(propria).toMatchObject({ nome: 'Gosma', pilhas: 2, propria: { nome: 'Gosma', tipo: ENVENENADO.tipo } })
    expect(soONome).toMatchObject({ nome: 'Lento', semRegra: true })
    expect(golpe.golpe?.causa?.[0]?.regra).toMatchObject({ soOQueOTipoDiz: true })
    expect(pecasDo(golpe.pecas, 'marca')[0]).toMatchObject({ vezes: 1, desvDesv: true })
    expect(pecasDo(golpe.pecas, 'diminui')[0]?.semRegra).toBe(true)
    expect(pecasDo(golpe.pecas, 'pergunta')[0]?.perguntas[0]?.respostas.map((resposta) => resposta.condicao)).toEqual([
      { nome: 'Sangrando', turnos: 3, pilhas: 3 },
      { nome: 'Queimando', turnos: 2, forca: 2 },
    ])

    const forma = lida(NA_FORMA_V7)
    expect(pecasDo(forma.pecas, 'transformacao')[0]).toMatchObject({ marcaComo: { nome: 'Alvo do Dragão', vezes: 1, quem: 'todos', some: false, turnos: 2, desvDesv: false }, fadigaCond: 'Exausto' })
    expect(pecasDo(forma.pecas, 'imbuir')[0]?.elementos[0]?.condicao).toEqual({ nome: 'Queimando', turnos: 3, forca: 2 })

    // Gravar e ler de novo: a 7 continua 7, e a segunda volta é igual à primeira.
    for (const valor of [NO_GOLPE_V7, NA_FORMA_V7]) {
      const primeira = regravada(valor)
      expect(lida(JSON.parse(primeira)).versao).toBe(7)
      expect(regravada(JSON.parse(primeira))).toBe(primeira)
    }
    // A técnica na forma do disco (sem normalizar nada) volta byte a byte igual.
    expect(regravada(NA_FORMA_V7)).toBe(JSON.stringify(NA_FORMA_V7))
  })

  it('a mesma técnica marcada como 6 é recusada: os campos novos só existem na 7', () => {
    for (const valor of [NO_GOLPE_V7, NA_FORMA_V7, { ...DE_ANTES_V6, pecas: [{ tipo: 'marca', vezes: 1 }] }]) {
      const resultado = lerMecanica({ ...valor, versao: 6 })
      expect(resultado.tipo).toBe('invalida')
      expect(resultado.tipo === 'invalida' ? resultado.motivo : '').toContain('só existem na versão 7')
    }
  })

  it('a 6 sem chave nova regrava byte a byte igual, e a Marca de antes "Marcado" segue desviando pelo nome', () => {
    const antes = lida(DE_ANTES_V6)
    expect(antes.versao).toBe(6)
    expect(precisaDaVersao7(antes)).toBe(false)
    expect(regravada(DE_ANTES_V6)).toBe(JSON.stringify(DE_ANTES_V6))

    // D2: a Marca de antes, sem a chave e com o nome de partida ("Marcado"), desvia como hoje; a nova nasce sem.
    const marcaDeAntes = pecasDo(antes.pecas, 'marca')[0]
    if (marcaDeAntes === undefined) throw new Error('sem a Marca')
    expect(marcaDeAntes.desvDesv).toBeUndefined()
    expect(desviaComDesvantagem(marcaDeAntes)).toBe(true)
    expect(desviaComDesvantagem({ nome: 'Alvo pintado' })).toBe(false)
    const marcaNova = pecaNova('marca')
    expect(marcaNova.desvDesv).toBe(false)
    expect(desviaComDesvantagem(marcaNova)).toBe(false)
    expect(pecaNova('diminui').semRegra).toBe(true)
    // A peça nova grava a escolha, então a técnica que a usa vai para a 7.
    expect(guardarMecanica({ ...antes, pecas: [marcaNova, pecaNova('diminui')] }).versao).toBe(7)
  })
})
