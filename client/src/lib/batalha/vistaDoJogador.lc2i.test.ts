// @vitest-environment node
/**
 * LC-2 (i) DO LABORATÓRIO, o 23 e o E6 (docs/design/laboratorio-de-mecanicas/PLANO.md §6 LC, "Ficou da LC-2" (i)): a
 * condição CRIADA PELO MESTRE num selo que a jogadora vê chega à tela dela (`EstadoParaJogador.condicoesCriadas`), só com
 * o que ela pode ver: a do NPC fora da vista dela não sai, nem o "Confira" e a origem da que sai. Com ela, a mira da
 * jogadora apaga o alvo com o "Não pode ser alvo" criado, como o host recusaria, e o seletor do editor dela a lista,
 * sem o "Criar".
 */
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'
import { alvosDoRecorte } from '../../components/batalha/dadosDoMenu'
import { useCatalogoDoSeletor, virarCondicaoNovaRegistrado } from '../../components/batalha/editor/pecas/condicoesNoSeletor'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'
import type { CondicaoPropria } from '../../types/map'
import { montarCondicao } from '../condicoes/montadaDaAntiga'
import { receberCondicoesDoMestre } from '../condicoes/recebidasDoMestre'
import { traduzirCondicao } from '../condicoes/traducao'
import { brakka, cleriga, rosa, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { motivoDoNaoAlvoNosSelos } from './condicoes'
import type { SeloDaBatalha } from './combate'
import { turnosVazios } from './turnos'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'

const ROSA = 'p_rosa'
const BRAKKA = 'p_brakka'
const CLERIGA = 'p_cleriga'
const personagens = [
  { ...rosa.ficha, id: ROSA, tipo: 'jogador' as const }, // as const: o literal do tipo da ficha, não conversão
  { ...brakka.ficha, id: BRAKKA, tipo: 'npc' as const }, // as const: idem
  { ...cleriga.ficha, id: CLERIGA, tipo: 'npc' as const }, // as const: idem
]
const cartas = [ROSA, BRAKKA, CLERIGA].map((id) => ({ id: `carta_${id}`, tokenId: `tok_${id}`, personagemId: id }))

/** A Névoa do mestre: "Não pode ser alvo", com o que só o mestre lê (o Confira e de que jogador veio). */
const NEVOA: CondicaoPropria = {
  id: 'cond_nevoa',
  nome: 'Névoa',
  cor: '#9aa5b1',
  simbolo: 'olho',
  tipo: 'positiva',
  pecas: [{ tipo: 'bloqueio', itens: { naoAlvo: true } }],
  confira: 'anotação do mestre',
  origem: { jogador: 'Caio', personagemId: 'p_caio' },
}
/** A criada no NPC que a Bia NÃO vê (a Clériga fora do recorte dela). */
const SEGREDO: CondicaoPropria = { id: 'cond_segredo', nome: 'Pacto Oculto', cor: '#552244', simbolo: 'xis', pecas: [{ tipo: 'bloqueio', itens: { naoTecnica: true } }] }
/** A criada que nenhum selo usa. */
const SOBRA: CondicaoPropria = { id: 'cond_sobra', nome: 'Sobra Guardada', cor: '#224455', simbolo: 'gota' }

function seloDa(condicao: CondicaoPropria, tokenId: string): SeloDaBatalha {
  const traduzido = traduzirCondicao(montarCondicao(condicao))
  return { id: `selo_${condicao.id}`, tokenId, nome: traduzido.nome, turnos: null, total: null, ...(traduzido.regras === undefined ? {} : { regras: traduzido.regras }) }
}

/** A Bia joga a Rosa e vê o Brakka; a Clériga está fora da vista dela. */
function daBia(criadas?: readonly CondicaoPropria[]): ContextoDoJogador {
  return {
    playerId: 'jog_bia',
    meusTokens: new Set([`tok_${ROSA}`]),
    tokensNoRecorte: new Map([[`tok_${ROSA}`, 'Rosa'], [`tok_${BRAKKA}`, 'Brakka']]),
    meusPersonagens: new Set([ROSA]),
    aliados: new Set(),
    equipes: undefined,
    personagens,
    sistema: SISTEMA_DO_LABORATORIO,
    ...(criadas === undefined ? {} : { condicoesCriadas: criadas }),
  }
}

const cena = { turnos: { ...turnosVazios(), cartas, vez: `carta_${ROSA}`, selos: [seloDa(NEVOA, `tok_${BRAKKA}`), seloDa(SEGREDO, `tok_${CLERIGA}`)] }, registro: [], regras: null }

afterEach(() => {
  receberCondicoesDoMestre([])
})

describe('LC-2 (i): a condição criada pelo mestre na tela da jogadora da LAN', () => {
  it('só a criada do selo à vista sai, sem o que é do mestre; pelo fio, a mira da Bia apaga o Brakka com o motivo da Névoa', () => {
    const vista = vistaParaJogador(cena, daBia([NEVOA, SEGREDO, SOBRA]))
    expect(vista.condicoesCriadas).toEqual([{ id: 'cond_nevoa', nome: 'Névoa', cor: '#9aa5b1', simbolo: 'olho', tipo: 'positiva', pecas: NEVOA.pecas }])
    const texto = JSON.stringify(vista)
    for (const segredo of ['Pacto Oculto', 'cond_segredo', 'Sobra Guardada', 'anotação do mestre', 'p_caio']) expect(texto).not.toContain(segredo)
    // Sem criadas no contexto (o robô, a Arena, o host de antes): o estado de antes, byte a byte.
    expect(JSON.stringify(vistaParaJogador(cena, daBia()))).toBe(JSON.stringify(vistaParaJogador(cena, daBia([]))))
    expect('condicoesCriadas' in vistaParaJogador(cena, daBia())).toBe(false)

    const lido = lerEstadoParaJogador(JSON.parse(texto))
    expect(lido?.condicoesCriadas?.map((condicao) => condicao.nome)).toEqual(['Névoa'])
    const quemAge = lido?.cartas.find((carta) => carta.tokenId === `tok_${ROSA}`) ?? null
    const alvos = alvosDoRecorte({ cartas: lido?.cartas ?? [], quemAge, personagens: [personagens[0]], sistema: SISTEMA_DO_LABORATORIO, nomeDe: () => '', imagemDe: () => null })
    const doBrakka = alvos.find((alvo) => alvo.tokenId === `tok_${BRAKKA}`)
    expect(motivoDoNaoAlvoNosSelos(doBrakka?.selosDoNaoAlvo, { area: false, ajuda: false })).toBe('Névoa: não pode ser alvo de golpe')
    expect(motivoDoNaoAlvoNosSelos(doBrakka?.selosDoNaoAlvo, { area: true, ajuda: false })).toBeNull()
  })

  it('fora do app, o seletor do editor da jogadora lista as recebidas do mestre, sem o "Criar"', () => {
    const Lista = () => createElement('ul', null, useCatalogoDoSeletor().opcoes.map((opcao) => createElement('li', { key: opcao.nome }, `${opcao.nome}|${opcao.criada ? 'criada' : 'fabrica'}|${opcao.frase}`)))
    expect(renderToString(createElement(Lista))).not.toContain('Névoa')
    receberCondicoesDoMestre([NEVOA])
    const html = renderToString(createElement(Lista))
    expect(html).toContain('Névoa|criada|')
    expect(html).toContain('Invisível|fabrica|')
    expect(virarCondicaoNovaRegistrado()).toBeNull()
  })
})
