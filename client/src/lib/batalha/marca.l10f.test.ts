// @vitest-environment node
/**
 * L10f do laboratório (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L10, "Na L10f"; achado da jornada do CRI): a
 * técnica MONTADA que põe o Marcado ajustado só nela ("crita com 1 a 4") tem a frase gerada falando da marca ("a marca sai
 * com esse golpe"). A leitura de texto da marca de antes (`lerMarca`, o R1 "técnica que marca ao acertar") a pegava pela
 * palavra: o golpe mandava a marca de antes pelo nome, e o selo da peça, com o ajuste, não ia (o alvo ficava "Marcado",
 * sem o crítico). Montada vale pela peça, não pelo texto (`cartaoMontado`). A técnica de texto segue lida como antes.
 */
import { describe, expect, it } from 'vitest'
import { SISTEMA_DO_LABORATORIO, tecnica, bastiaoProvocador } from '../laboratorio/personas.testkit'
import { novoCartao } from '../personagem'
import { cartaoComTextoGerado } from './mecanica/textoGerado'
import { lerMarca } from './marca'
import { pecasDoCartao, selosDasPecas } from './mecanica/leitura'

const MARCA_ATE_4 = { tipo: 'marca' as const, mult: 2, quem: 'todos' as const, sai: true, desvDesv: true, critaAte: 4 }

describe('L10f: a técnica montada com o Marcado ajustado não vira a marca de antes', () => {
  it('a frase fala da marca, mas a leitura de texto não a pega; o selo da peça vai com o ajuste. A de texto segue marcando', () => {
    const montada = tecnica('Provocar', bastiaoProvocador.ficha, (golpe) => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, efeitos: [{ tipo: 'selo', nome: 'Marcado', duracao: 2, ajuste: { rotulo: 'Provocar', pecas: [MARCA_ATE_4] } }] }))
    // O "Salvar na ficha" do editor gera a frase da técnica pela mecânica.
    const provocar = cartaoComTextoGerado(novoCartao('Provocar'), montada, SISTEMA_DO_LABORATORIO, 'tecnica')
    expect(Object.values(provocar.campos).join(' ').toLowerCase(), 'a frase gerada fala da marca').toMatch(/\bmarca\b/)
    const pecas = pecasDoCartao(provocar)
    expect(pecas === null ? null : selosDasPecas(pecas).noAlvo[0]?.ajuste?.pecas, 'o selo da peça leva o ajuste').toEqual([MARCA_ATE_4])
    expect(lerMarca(provocar, SISTEMA_DO_LABORATORIO), 'montada: vale a peça, não o texto').toBeNull()
    // A técnica de texto (sem mecânica) que fala da marca segue sendo a marca de antes.
    const deTexto = { ...novoCartao('Desenhar o Alvo'), campos: { efeito: 'Põe uma marca no alvo.' } }
    expect(lerMarca(deTexto, SISTEMA_DO_LABORATORIO)).toEqual({ tipo: 'aoAcertar' })
  })
})
