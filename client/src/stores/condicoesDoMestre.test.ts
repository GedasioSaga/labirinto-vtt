/**
 * L5f DO LABORATÓRIO (docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, "Ficou da L5e" (e)): o Desfazer do aviso do
 * "Pôr condição" do mestre, com a ficha na aventura. 2 pilhas da Toxina estouram na hora (a vida cai 30, o Paralisado
 * entra); o Desfazer do aviso tira o Paralisado e devolve a vida. Dados inventados; 1 teste.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { lerCondicaoPropria } from '../lib/condicoesProprias'
import { condicaoDaFabrica } from '../lib/condicoes/fabrica'
import { condicoesDe } from '../lib/condicoes/naFicha'
import { novoPersonagem, numeroDaFicha, type Personagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { personagensAtivos, useAdventureStore } from './adventureStore'
import { porCondicaoNasFichas } from './condicoesDoMestre'
import { useCondicoesPropriasStore } from './condicoesPropriasStore'
import { useToastStore } from './toastStore'

const VIDA = 300
const DANO_DA_TOXINA = 30
const ENVENENADO = condicaoDaFabrica('envenenado')
if (ENVENENADO === null) throw new Error('sem o Envenenado de fábrica')
const TOXINA = lerCondicaoPropria({
  id: 'teste_cond_toxina_do_mestre',
  nome: 'Toxina de Teste',
  cor: ENVENENADO.cor,
  simbolo: ENVENENADO.simbolo,
  tipo: ENVENENADO.tipo,
  pecas: [...ENVENENADO.pecas, { tipo: 'gatilho', gatilho: { turnos: 1, vezes: 'uma', aoDisparar: 'some', pilhas: 2, pecas: [{ tipo: 'dano', valor: DANO_DA_TOXINA }, { tipo: 'condicao', nome: 'Paralisado', duracao: 1 }] } }],
  prazo: { ...ENVENENADO.prazo, n: 10 },
  saidas: [],
})

function fichaNaAventura(): Personagem {
  const ficha = personagensAtivos(useAdventureStore.getState()).find((personagem) => personagem.nome === 'Brakka de Teste')
  if (ficha === undefined) throw new Error('a ficha de teste sumiu da aventura')
  return ficha
}

beforeEach(() => {
  const aventura = useAdventureStore.getState()
  aventura.virarAventura(null)
  aventura.setSistemaDeRpg('one-piece')
  const base = novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Brakka de Teste')
  const brakka: Personagem = { ...base, recursos: { ...base.recursos, hp: VIDA, sp: 60, escudo: 0 }, maximos: { hp: VIDA, sp: 60 } }
  if (!useAdventureStore.getState().adicionarPersonagens([brakka])) throw new Error('a aventura de teste não guardou a ficha')
  if (TOXINA === null || !useCondicoesPropriasStore.getState().salvar(TOXINA)) throw new Error('a Toxina de teste não entrou no catálogo')
  useToastStore.setState({ toasts: [] })
})

describe('L5f (e): o Desfazer do "Pôr condição" do mestre com o estouro', () => {
  it('2 pilhas da Toxina estouram na ficha (-30 e Paralisado); o Desfazer do aviso tira o Paralisado e devolve a vida', () => {
    if (TOXINA === null) throw new Error('a Toxina não leu')
    expect(porCondicaoNasFichas([fichaNaAventura().id], { condId: TOXINA.id, duracao: 3, pilhas: 2 })).toBe(true)
    expect(numeroDaFicha(fichaNaAventura().recursos, 'hp')).toBe(VIDA - DANO_DA_TOXINA)
    expect(condicoesDe(fichaNaAventura())).toHaveLength(1)
    const aviso = useToastStore.getState().toasts.find((toast) => toast.text.startsWith('Toxina de Teste em Brakka de Teste.'))
    const desfazer = aviso?.actions?.find((acao) => acao.label === 'Desfazer')
    if (desfazer === undefined) throw new Error('o aviso do Pôr condição saiu sem o Desfazer')
    desfazer.run()
    expect(condicoesDe(fichaNaAventura())).toEqual([])
    expect(numeroDaFicha(fichaNaAventura().recursos, 'hp')).toBe(VIDA)
  })
})
