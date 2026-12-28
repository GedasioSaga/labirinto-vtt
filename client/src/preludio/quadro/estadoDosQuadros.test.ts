/**
 * PRELÚDIO F3b, correções da revisão: o quadro da aba Quadro da sessão não muda
 * com o nome; o "Citar o quadro" acha os quadros da sessão mesmo com o filtro em
 * outra campanha dela; e quem relê o quadro vê o que o mestre deixou (a gravação
 * pendente termina antes, e a recusada vale). Dados inventados (o repositório é
 * público).
 */
import { describe, expect, it, vi } from 'vitest'
import { quadroNovo } from '../../lib/preparo/quadros'
import type { Quadro } from '../../lib/preparo/tipos'
import { agendarGravacaoDeFora, gravacaoPendente, usePreludio } from '../estado/preludio'
import {
  chaveDaGravacaoDoQuadro,
  gravarQuadroAtual,
  lerQuadroAtual,
  quadroDaSessao,
  quadroDaSessaoNaLixeira,
  quadrosDaCampanha,
  quadrosNaLixeira,
  quadroQueJaEstaNaSessao,
  quadrosParaCitar,
  quadrosSoltos,
  useQuadros,
  type ResumoDoQuadro,
} from './estadoDosQuadros'
import { quandoFoiParaALixeira } from './Quadros'

const discoFalso = vi.hoisted(() => ({ arquivos: new Map<string, string>(), recusar: false }))

vi.mock('../../lib/preparo/quadros', async (original) => ({
  ...(await original<typeof import('../../lib/preparo/quadros')>()),
  lerQuadro: vi.fn(async (id: string) => {
    const texto = discoFalso.arquivos.get(id)
    return texto === undefined ? { estado: 'novo' } : { estado: 'ok', valor: JSON.parse(texto) as Quadro, aviso: null }
  }),
  gravarQuadro: vi.fn(async (id: string, quadro: Quadro) => {
    if (discoFalso.recusar) throw new Error('disco cheio (inventado)')
    discoFalso.arquivos.set(id, JSON.stringify(quadro))
  }),
}))

const SESSAO = 'vb-sessao-inventada'
const VAZIO = { formas: 0, cartoes: 0, imagens: 0, setas: 0, molduras: 0, salas: 0, textos: 0 }

function resumo(id: string, nome: string, extra: Partial<ResumoDoQuadro> = {}): ResumoDoQuadro {
  return { id, nome, campanhaId: 'cp-ambar', sessaoId: null, contagem: VAZIO, leitura: null, planta: false, aviso: null, lixeira: null, ...extra }
}

describe('o quadro da sessão e a lista do "Citar o quadro"', () => {
  it('a aba Quadro fica no quadro de menor id mesmo quando o nome muda; citar acha os da sessão com o filtro em outra campanha dela', () => {
    // Em ordem de nome, como a lista guarda. A sessão tem dois quadros, os dois nascidos na campanha Âmbar.
    useQuadros.setState({
      lista: {
        t: 'pronta',
        quadros: [
          resumo('quadro-zzzz', 'Alfa do farol', { sessaoId: SESSAO }),
          resumo('quadro-bruma', 'Mapa da Bruma', { campanhaId: 'cp-bruma' }),
          resumo('quadro-planta', 'Planta da torre', { campanhaId: null, planta: true }),
          resumo('quadro-ambar', 'Rotas do Âmbar'),
          resumo('quadro-solto', 'Sem campanha', { campanhaId: null }),
          resumo('quadro-ruim', 'quadro-ruim', { campanhaId: null, contagem: null, aviso: 'não abriu' }),
          resumo('quadro-aaaa', 'Zeta do farol', { sessaoId: SESSAO }),
        ],
      },
    })
    expect(quadroDaSessao(useQuadros.getState().lista, SESSAO)?.id).toBe('quadro-aaaa')

    // Renomear para um nome que passa o outro reordena a lista; a aba continua no mesmo quadro.
    useQuadros.getState().renomear('quadro-aaaa', 'Aaa farol')
    const lista = useQuadros.getState().lista
    expect(lista.t === 'pronta' ? lista.quadros[0]?.id : null).toBe('quadro-aaaa')
    expect(quadroDaSessao(lista, SESSAO)?.id).toBe('quadro-aaaa')

    // Filtro na Bruma: o da aba primeiro, o outro da sessão, depois o resto do filtro por nome. Planta e arquivo ruim, nunca.
    expect(quadrosParaCitar(lista, 'cp-bruma', SESSAO).map((quadro) => quadro.id)).toEqual(['quadro-aaaa', 'quadro-zzzz', 'quadro-bruma', 'quadro-solto'])
    // Texto fora de sessão: só o filtro.
    expect(quadrosParaCitar(lista, 'cp-bruma', null).map((quadro) => quadro.id)).toEqual(['quadro-bruma', 'quadro-solto'])
  })

  it('a lista "Quadros" só tem os soltos (pedido de 16/11); o quadro de uma sessão que sumiu volta para ela', () => {
    useQuadros.setState({
      lista: {
        t: 'pronta',
        quadros: [
          resumo('quadro-da-sessao', 'Alfa do farol', { sessaoId: SESSAO }),
          resumo('quadro-orfao', 'Beta da sessão apagada', { sessaoId: 'vb-sessao-que-sumiu' }),
          resumo('quadro-personagens', 'Personagens'),
          resumo('quadro-lixo', 'Rabisco velho', { lixeira: '2026-11-09T12:00:00.000Z' }),
        ],
      },
    })
    const sessaoExiste = (sessaoId: string) => sessaoId === SESSAO
    expect(quadrosSoltos(useQuadros.getState().lista, null, sessaoExiste).map((quadro) => quadro.id)).toEqual(['quadro-orfao', 'quadro-personagens'])
    // A sessão continua achando o dela na aba Quadro.
    expect(quadroDaSessao(useQuadros.getState().lista, SESSAO)?.id).toBe('quadro-da-sessao')
  })
})

describe('lixeira e campanha do quadro (F3c)', () => {
  it('na lixeira, sai da lista, da sessão e do citar; restaurar devolve o arquivo igual, byte por byte', async () => {
    const id = 'quadro-da-sessao-inventada'
    const original: Quadro = { ...quadroNovo('Farol de Âmbar', { campanhaId: 'cp-ambar', sessaoId: SESSAO }), tldraw: { document: { store: {} } } }
    const bytesDeAntes = JSON.stringify(original)
    discoFalso.arquivos.set(id, bytesDeAntes)
    useQuadros.setState({ lista: { t: 'pronta', quadros: [resumo(id, 'Farol de Âmbar', { sessaoId: SESSAO })] } })

    expect(await useQuadros.getState().porNaLixeira(id, true)).toBeNull()
    expect((JSON.parse(discoFalso.arquivos.get(id) ?? '{}') as Quadro).lixeira).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    const naLixeira = useQuadros.getState().lista
    expect(quadrosDaCampanha(naLixeira, null)).toEqual([])
    expect(quadroDaSessao(naLixeira, SESSAO)).toBeUndefined()
    expect(quadroDaSessaoNaLixeira(naLixeira, SESSAO)?.id).toBe(id)
    expect(quadrosParaCitar(naLixeira, 'cp-ambar', SESSAO)).toEqual([])
    expect(quadrosNaLixeira(naLixeira).map((quadro) => quadro.id)).toEqual([id])

    // Restaurar tira a chave (não a deixa vazia): a reimportação volta a reconhecer o quadro como estava.
    expect(await useQuadros.getState().porNaLixeira(id, false)).toBeNull()
    expect(discoFalso.arquivos.get(id)).toBe(bytesDeAntes)
    expect(quadroDaSessao(useQuadros.getState().lista, SESSAO)?.id).toBe(id)
  })

  it('restaurar com a sessão já ocupada: acha o outro quadro; volta solto, ou volta para a sessão e solta o outro; a data ruim não derruba a lixeira', async () => {
    const antigo = 'aaaa-quadro-antigo-inventado'
    const novo = 'quadro-novo-inventado'
    discoFalso.arquivos.set(antigo, JSON.stringify({ ...quadroNovo('Ponte de Âmbar', { campanhaId: 'cp-ambar', sessaoId: SESSAO }), lixeira: '2026-11-09T12:00:00.000Z' }))
    discoFalso.arquivos.set(novo, JSON.stringify(quadroNovo('Ponte refeita', { campanhaId: 'cp-ambar', sessaoId: SESSAO })))
    useQuadros.setState({ lista: { t: 'pronta', quadros: [resumo(antigo, 'Ponte de Âmbar', { sessaoId: SESSAO, lixeira: '2026-11-09T12:00:00.000Z' }), resumo(novo, 'Ponte refeita', { sessaoId: SESSAO })] } })
    const daLixeira = quadrosNaLixeira(useQuadros.getState().lista)[0]
    if (daLixeira === undefined) throw new Error('a lixeira devia ter o quadro antigo')
    // O de menor id ganharia calado: agora a lista sabe que a sessão já tem o novo e pergunta.
    expect(quadroQueJaEstaNaSessao(useQuadros.getState().lista, daLixeira)?.id).toBe(novo)

    // "Fica o novo; este volta solto": o antigo sai da lixeira sem a sessão, e a aba continua no novo.
    expect(await useQuadros.getState().restaurarSolto(antigo)).toBeNull()
    const arquivo = JSON.parse(discoFalso.arquivos.get(antigo) ?? '{}') as Quadro
    expect('lixeira' in arquivo || 'sessaoId' in arquivo).toBe(false)
    expect(quadroDaSessao(useQuadros.getState().lista, SESSAO)?.id).toBe(novo)

    // A outra resposta: o novo sai da sessão (fica na lista, solto) e a aba passa ao que voltou.
    expect(await useQuadros.getState().soltarDaSessao(novo)).toBeNull()
    expect(quadroDaSessao(useQuadros.getState().lista, SESSAO)).toBeUndefined()
    expect(quadrosDaCampanha(useQuadros.getState().lista, 'cp-ambar').map((quadro) => quadro.id).sort()).toEqual([antigo, novo])

    // "lixeira" com texto que não é data (arquivo mexido à mão): a linha diz só "Na lixeira".
    expect(quandoFoiParaALixeira('')).toBe('Na lixeira')
    expect(quandoFoiParaALixeira('ontem')).toBe('Na lixeira')
    expect(quandoFoiParaALixeira('2026-11-09T12:00:00.000Z')).toMatch(/^Na lixeira desde \d{2}\/\d{2}/)
  })

  it('muda de campanha e fica sem campanha; o disco que recusa devolve o motivo e a lista não muda', async () => {
    const id = 'quadro-solto-inventado'
    discoFalso.arquivos.set(id, JSON.stringify(quadroNovo('Rotas da Bruma', { campanhaId: 'cp-ambar' })))
    useQuadros.setState({ lista: { t: 'pronta', quadros: [resumo(id, 'Rotas da Bruma')] } })

    expect(await useQuadros.getState().mudarCampanha(id, 'cp-bruma')).toBeNull()
    expect(quadrosDaCampanha(useQuadros.getState().lista, 'cp-bruma').map((quadro) => quadro.campanhaId)).toEqual(['cp-bruma'])
    expect(await useQuadros.getState().mudarCampanha(id, null)).toBeNull()
    expect('campanhaId' in (JSON.parse(discoFalso.arquivos.get(id) ?? '{}') as Quadro)).toBe(false)

    discoFalso.recusar = true
    expect(await useQuadros.getState().mudarCampanha(id, 'cp-ambar')).toMatch(/não foi gravado/)
    discoFalso.recusar = false
    await usePreludio.getState().salvarPendentes()
    const lista = useQuadros.getState().lista
    expect(lista.t === 'pronta' ? lista.quadros[0]?.campanhaId : 'sem lista').toBeNull()
  })
})

describe('reler o quadro', () => {
  it('a gravação que espera o relógio vai ao disco antes da leitura, e a que o disco recusou vale até gravar', async () => {
    const id = 'quadro-inventado'
    const chave = chaveDaGravacaoDoQuadro(id)
    const antes = quadroNovo('Quadro inventado')
    discoFalso.arquivos.set(id, JSON.stringify(antes))

    // A moldura nova espera os 800 ms: o disco ainda tem o de antes, mas quem relê vê a nova.
    const comMoldura: Quadro = { ...antes, nome: 'Com a Cena 3' }
    agendarGravacaoDeFora(chave, () => gravarQuadroAtual(id, comMoldura))
    expect((JSON.parse(discoFalso.arquivos.get(id) ?? '{}') as Quadro).nome).toBe('Quadro inventado')
    expect(await lerQuadroAtual(id)).toMatchObject({ t: 'disco', lido: { estado: 'ok', valor: { nome: 'Com a Cena 3' } } })

    // O disco recusa: quem relê vê o que não gravou, e não o de antes.
    discoFalso.recusar = true
    const recusado: Quadro = { ...antes, nome: 'Com a Cena 4' }
    agendarGravacaoDeFora(chave, () => gravarQuadroAtual(id, recusado))
    expect(await lerQuadroAtual(id)).toEqual({ t: 'naoGravado', quadro: recusado })
    expect(gravacaoPendente(chave)).toBe(true)

    // O disco volta ("Tentar de novo"): grava, e a leitura volta a ser a do disco.
    discoFalso.recusar = false
    expect(await usePreludio.getState().salvarPendentes()).toBe(true)
    expect(await lerQuadroAtual(id)).toMatchObject({ t: 'disco', lido: { valor: { nome: 'Com a Cena 4' } } })
  })
})
