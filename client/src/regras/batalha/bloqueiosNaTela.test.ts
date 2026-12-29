// @vitest-environment node
/**
 * B36 (29/12/2026): a tela da jogadora apaga o que o host recusaria, e só isso. O selo vai pelo caminho de verdade: nasce como a
 * store o põe (`pedidoComACondicao`), passa pelo recorte e pelo fio, e quem lê são as funções da caixa e da mira dela.
 */
import { describe, expect, it } from 'vitest'
import type { SeloDaBatalha, SeloDoGolpe } from '../../lib/batalha/combate'
import { saidasTiradas, seloComBloqueio, type SeloComARegra } from '../../lib/batalha/condicoes'
import { ficha } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { criarSelo } from '../../lib/batalha/selos'
import { turnosVazios } from '../../lib/batalha/turnos'
import { vistaParaJogador } from '../../lib/batalha/vistaDoJogador'
import type { BloqueioDaCondicao, CondicaoNaHabilidade, PecaDaCondicao } from '../../lib/condicoes/modelo'
import { pedidoComACondicao } from '../../lib/condicoes/seloResultante'
import type { Personagem } from '../../lib/personagem'
import { SISTEMA_DO_TESTE } from '../../lib/treino/fichasDeTreino.testkit'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'
import type { CondicaoPropria } from '../../types/map'
import { motivoDeQuemReage } from './reacao'

const ATRIBUTOS = { forca: 10, agilidade: 10, percepcao: 10, resistencia: 10, intuicao: 10, espirito: 10, carisma: 10, determinacao: 10 }
const pessoa = (nome: string, tipo: Personagem['tipo']): Personagem => ({ ...ficha(nome, ATRIBUTOS, { hp: 100, sp: 50, escudo: 0 }, {}), id: `p_${nome.toLowerCase()}`, tipo })
const PERSONAGENS = [pessoa('Agata', 'jogador'), pessoa('Bento', 'npc')]
const QUE_A_TELA_USA = ['perdeVez', 'naoReage', 'naoDesvia', 'naoTecnica', 'soSimples', 'naoAlvo'] satisfies BloqueioDaCondicao[]

type Bloqueio = Omit<Extract<PecaDaCondicao, { tipo: 'bloqueio' }>, 'tipo'>
const propria = (nome: string, bloqueio: Bloqueio): CondicaoNaHabilidade => ({ nome, cor: '#3355aa', simbolo: 'olho', tipo: 'negativa', pecas: [{ tipo: 'bloqueio', ...bloqueio }], prazo: { modo: 'turnos', n: 3, teto: 5, deNovo: 'renova' }, saidas: [] })
const criada = (bloqueio: Bloqueio): CondicaoPropria => ({ id: 'cond_travado', ...propria('Travado', bloqueio) })

interface Selado {
  /** O que o host tem e o que ela leu, na ficha `em`. */
  host: SeloDaBatalha
  lido: readonly SeloComARegra[]
  fio: string
}

/** `antes` = o catálogo de quando o selo nasceu; `agora` = o de quando ela olha. */
function selar(em: 'agata' | 'bento', pedido: SeloDoGolpe, quemPos: string, { antes = [], agora = antes }: { antes?: CondicaoPropria[]; agora?: CondicaoPropria[] } = {}): Selado {
  const host = criarSelo(`tok_${em}`, pedidoComACondicao(pedido, antes, quemPos), { id: 'selo_1', rodada: 1, tokenDaVez: null })
  const cartas = ['agata', 'bento'].map((quem) => ({ id: `carta_${quem}`, tokenId: `tok_${quem}`, personagemId: `p_${quem}` }))
  const vista = vistaParaJogador(
    { turnos: { ...turnosVazios(), cartas, vez: 'carta_agata', selos: [host] }, registro: [], regras: null },
    {
      playerId: 'jog_bia',
      meusTokens: new Set(['tok_agata']),
      tokensNoRecorte: new Map([['tok_agata', 'Agata'], ['tok_bento', 'Bento']]),
      meusPersonagens: new Set(['p_agata']),
      aliados: new Set(),
      equipes: undefined,
      personagens: PERSONAGENS,
      sistema: SISTEMA_DO_TESTE,
      condicoesCriadas: agora,
    },
  )
  const fio = JSON.stringify(vista)
  return { host, lido: lerEstadoParaJogador(JSON.parse(fio))?.cartas.find((carta) => carta.tokenId === `tok_${em}`)?.selos ?? [], fio }
}

const oQueProibe = (selos: readonly SeloComARegra[]) => ({ bloqueios: QUE_A_TELA_USA.filter((bloqueio) => selos.some((selo) => seloComBloqueio(selo, bloqueio))), saidas: saidasTiradas(selos), motivo: motivoDeQuemReage(selos) })

describe('B36: o que a condição proíbe, na tela da jogadora', () => {
  it('na ficha dela, a tela proíbe o mesmo que o host: só o nome, a da técnica, a criada mudada no meio da luta', () => {
    const casos: Record<string, [Selado, string[], string[]]> = {
      deFabrica: [selar('agata', { nome: 'Silenciado', turnos: 2 }, 'p_bento'), ['naoTecnica'], []],
      soONome: [selar('agata', { nome: 'Silenciado', turnos: 2, semRegra: true }, 'p_bento'), [], []],
      daTecnica: [selar('agata', { nome: 'Preso', turnos: 2, propria: propria('Preso', { itens: { naoDesvia: true }, desviaTira: ['esquiva'] }) }, 'p_bento'), ['naoDesvia'], ['esquiva']],
      mudada: [selar('agata', { nome: 'Travado', turnos: 2 }, 'p_bento', { antes: [criada({ itens: { naoReage: true } })], agora: [criada({ itens: { naoTecnica: true } })] }), ['naoReage'], []],
    }
    for (const [nome, [{ host, lido }, bloqueios, saidas]] of Object.entries(casos)) {
      expect({ nome, ...oQueProibe(lido) }).toEqual({ nome, ...oQueProibe([host]) })
      expect({ nome, ...oQueProibe(lido) }).toMatchObject({ nome, bloqueios, saidas })
    }
  })

  it('na ficha do NPC, a regra que ela não lê chega sempre igual e não apaga botão; a da técnica dela, ela lê', () => {
    const DUAS: Bloqueio[] = [{ itens: { naoAlvo: true } }, { itens: { naoReage: true, naoDesvia: true } }]
    const daTecnica = (quemPos: string) => DUAS.map((bloqueio) => selar('bento', { nome: 'Preso', turnos: 2, propria: propria('Preso', bloqueio) }, quemPos))
    const mudadas = DUAS.map((bloqueio) => selar('bento', { nome: 'Travado', turnos: 2 }, 'p_bento', { antes: [criada(bloqueio)], agora: [criada({ itens: { naoTecnica: true } })] }))
    for (const [uma, outra] of [daTecnica('p_bento'), mudadas]) {
      expect(uma.fio).toBe(outra.fio)
      expect(oQueProibe(uma.lido).bloqueios).toEqual([])
    }
    expect(daTecnica('p_agata').map(({ lido }) => oQueProibe(lido).bloqueios)).toEqual([['naoAlvo'], ['naoReage', 'naoDesvia']])
  })
})
