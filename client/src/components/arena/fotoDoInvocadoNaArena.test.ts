/**
 * L2 parte 2 (laboratório de mecânicas §3.3, Arena: "nascem coladas no dono, sem clique, com imagem e tamanho"): a
 * colocação automática da Arena (`colocarPendentesNaArena`) não lia a imagem `midia:` do cartão, e a criatura nascia
 * com o disco de iniciais. Agora ela passa pela mesma `fotoDoCartao` do "Colocar" do mapa. A ponte de arquivos do
 * mestre, o fetch e a redução da foto são de mentira (o jsdom não tem Tauri nem canvas); o resto é o caminho real.
 * Dados inventados; 1 teste.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AUTOR_DA_ARENA } from '../../lib/arena/estadoDaArena'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import { ficha } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { OPCAO_PRINCIPAL } from '../../lib/batalha/invocacao'
import { camposComTextoGerado } from '../../lib/batalha/mecanica/textoGerado'
import type { CartaoDaFicha, MecanicaGuardada, Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { batalhaDaArena, colocarPendentesNaArena, useArenaStore } from '../../stores/arenaStore'
import { entradaDaArena } from '../batalha/contratoDoCombate.testkit'
import { pedidoDeInvocacao } from '../batalha/dadosDaInvocacao'
import { pedidosDaVez } from '../batalha/pedidosDaVez'

const { FOTO, MIDIA, URL_DA_MIDIA } = vi.hoisted(() => ({ FOTO: 'data:image/png;base64,Rm90b0RvR3VhcmRpYW8=', MIDIA: `midia:${'a'.repeat(64)}.png`, URL_DA_MIDIA: 'blob:foto-do-guardiao' }))

vi.mock('../../lib/midiaNoDisco', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/midiaNoDisco')>()),
  urlDaMidiaNoMestre: async (ref: unknown) => (ref === MIDIA ? URL_DA_MIDIA : null),
}))
vi.mock('../../lib/tokenPhoto', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/tokenPhoto')>()),
  buildTokenPhotoData: async () => FOTO,
}))

/** A peça v7 de sempre (sem imagem própria): a do token é a do cartão. */
const MECANICA_DO_GUARDIAO: MecanicaGuardada = {
  versao: 7,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'escolha', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  pecas: [{ tipo: 'invocacao', nome: 'Guardião', vida: 100, dano: 20, casas: 2, max: 1, concentracao: 0, ultra: false, carga: 3 }],
}

const CHAMAR_GUARDIAO: CartaoDaFicha = {
  id: 'cart_chamar_guardiao_de_teste',
  nome: 'Chamar Guardião',
  campos: camposComTextoGerado({}, MECANICA_DO_GUARDIAO, SISTEMA_ONE_PIECE, 'tecnica'),
  extras: [],
  atributos: [],
  imagem: MIDIA,
  modificadores: [],
  subcartoes: [],
  mecanica: MECANICA_DO_GUARDIAO,
}

const DONO: Personagem = ficha('Dono da Foto', { agilidade: 80, espirito: 30 }, { hp: 500, sp: 100, escudo: 0 }, { habilidades: [CHAMAR_GUARDIAO] })
const ALVO: Personagem = { ...ficha('Alvo da Foto', { agilidade: 10 }, { hp: 600, sp: 60, escudo: 0 }, {}), tipo: 'npc' }

afterEach(() => {
  useArenaStore.getState().sair()
  vi.unstubAllGlobals()
})

describe('a foto do invocado na colocação automática da Arena', () => {
  it('a imagem midia: do cartão vira a foto do token (token.imageData), como no Colocar do mapa', async () => {
    const pedidas: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      pedidas.push(url)
      return new Response('png de mentira')
    })
    const arena = entradaDaArena({ a: [{ ficha: DONO, casa: { col: 3, row: 2 } }], b: [{ ficha: ALVO, casa: { col: 8, row: 2 } }] })
    arena.vezDe(DONO.nome)
    const pedidos = pedidosDaVez(batalhaDaArena, CENA_DA_ARENA, AUTOR_DA_ARENA)
    expect(pedidos.invocar?.(pedidoDeInvocacao(arena.token(DONO.nome), CHAMAR_GUARDIAO.id, OPCAO_PRINCIPAL, null, null))).toBe(true)

    const [tokenId] = await colocarPendentesNaArena()
    const token = useArenaStore.getState().sessao?.tokens.find((candidato) => candidato.id === tokenId)
    expect(pedidas).toEqual([URL_DA_MIDIA])
    expect(token?.name).toMatch(/^Guardião/)
    expect(token?.imageData).toBe(FOTO)
  })
})
