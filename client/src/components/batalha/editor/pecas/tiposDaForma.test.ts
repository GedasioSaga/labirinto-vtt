// @vitest-environment node
/**
 * Transformações, etapa T2 (docs/design/transformacoes/PLANO.md): o editor da forma em 3 eixos. Os tipos do protótipo são
 * pontos de partida: o clique preenche os campos que a peça já tem (nenhum modo escondido), e o leitor aceita o resultado.
 * A frase do topo é a do quadro MECÂNICA, mais o que a forma libera e tranca na ficha.
 */
import { describe, expect, it } from 'vitest'
import { pecasDoCartao } from '../../../../lib/batalha/mecanica/leitura'
import { lerPecas, pecasParaGuardar, type PecaTransformacao } from '../../../../lib/batalha/mecanica/pecas'
import { formaMontada, kaelDragao, tecnica } from '../../../../lib/laboratorio/personas.testkit'
import { ABA_DAS_TECNICAS } from '../../../../lib/batalha/leituraDaFicha'
import { cartoesDaAba } from '../../../../lib/personagem'
import { comATecnicaTrancada } from './ligacoes'
import { formaDoTipo, fraseDaForma, type FormaNoEditor } from './tiposDaForma'

const KAEL = kaelDragao.ficha

/** A forma montada como o editor a abre (a peça dentro da mecânica). */
function formaNoEditor(nome: string, partes: Partial<PecaTransformacao>): FormaNoEditor & { id: string } {
  const cartao = formaMontada(nome, KAEL, partes)
  const mecanica = pecasDoCartao(cartao)
  const peca = mecanica?.pecas?.find((candidata) => candidata.tipo === 'transformacao')
  if (mecanica === null || peca?.tipo !== 'transformacao') throw new Error(`${nome} sem a peça`)
  return { peca, mecanica, id: cartao.id }
}

/** A peça passa pelo leitor e volta igual (o tipo não grava nada que a mecânica 15 recuse). */
function lidaDeVolta(peca: PecaTransformacao): unknown {
  const lidas = lerPecas(pecasParaGuardar([peca]))
  return lidas.ok ? lidas.pecas[0] : lidas.motivo
}

describe('T2: os tipos da forma preenchem os campos', () => {
  it('Despertar: liga sozinha com a vida abaixo de N% 1 vez por batalha, dura até desligar e não deixa desligar', () => {
    const { peca, mecanica } = formaDoTipo('despertar', formaNoEditor('Despertar', { dura: 3 }), 'Despertar')
    expect([peca.ligaSozinha?.quando, peca.ligaSozinha?.vezes, peca.dura, peca.travada, mecanica.limite.overload, mecanica.pecas?.[0] === peca, lidaDeVolta(peca)]).toEqual(['vidaAbaixo', 'umaPorBatalha', 0, true, undefined, true, peca])
  })

  it('Em níveis: põe o grupo (o nome da forma) e o "desce e cobra a Parte de baixo"; tira a Overload e o gatilho', () => {
    const despertar = formaDoTipo('despertar', formaNoEditor('Escamas', {}), 'Escamas')
    const { peca, mecanica } = formaDoTipo('niveis', despertar, 'Escamas')
    expect([peca.grupo, peca.semRecurso, peca.dura, peca.ligaSozinha, peca.travada, mecanica.limite.overload, lidaDeVolta(peca)]).toEqual(['Escamas', 'desceECobra', 0, undefined, undefined, undefined, peca])
  })
})

describe('T2: a frase do topo do editor', () => {
  it('a Ignição montada diz "x1,2 de Agilidade" e o que tranca: "sem Controle do Fogo"', () => {
    const ignicao = formaNoEditor('Ignição', { mods: [{ atributo: 'agilidade', valor: 120, modo: 'multiplica' }], acoes: 1, grupo: 'Lunariano' })
    const controle = comATecnicaTrancada(tecnica('Controle do Fogo', KAEL, (golpe) => golpe), { id: ignicao.id, nome: 'Ignição' }, true)
    const personagem = { abas: { ...KAEL.abas, [ABA_DAS_TECNICAS]: [...cartoesDaAba(KAEL, ABA_DAS_TECNICAS), controle] } }
    const frase = fraseDaForma(ignicao.peca, ignicao.mecanica, { cartao: { id: ignicao.id, nome: 'Ignição' }, personagem }).join(' ')
    expect([frase.includes('x1,2 de Agilidade'), frase.includes('sem Controle do Fogo')]).toEqual([true, true])
  })
})
