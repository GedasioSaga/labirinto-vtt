/**
 * ENTRAR COM CONTA E O REMENDO DA VISTA (goal de 22/12, bug 24): o PIN, o aparelho e o bilhete são conferidos fora da
 * sessão, e a página ainda não está na sala quando o `join` sai. O aviso `view.patches` tem de valer mesmo assim: sem
 * ele o mestre manda a tela inteira, com todas as fotos, a cada passo, e a gente de fundo nunca chega.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { guardarPin, type ArquivoDeContas } from '../../lib/contasDosJogadores'
import { createEmptyMap } from '../../lib/mapFactory'
import { novoPersonagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import type { Figurante } from '../../lib/vida/tipos'
import { criarPortaDasContas } from '../../net/entradaComConta'
import type { HostWorld } from '../../net/hostSession'
import type { MapData, Token } from '../../types/map'
import { ponteComPaginas } from './ponteComPaginas.fixture'

const PIN = '8642'
const LIRIO = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Lírio'), id: 'pers_lirio', dono: 'conta_ana' }
/** Uma foto que passa do piso do remendo: abaixo dele o mestre manda a tela inteira a qualquer um. */
const FOTO = `data:image/webp;base64,${'A'.repeat(40_000)}`

const ficha = (id: string, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y: 200, size: 1, image: null, ...extra })
const figurante = (id: number, x: number, y: number): Figurante => ({ id, area: 'g', x, y, ang: 0, angAlvo: null, vel: 1.2, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 })

/** A praça com gente de fundo; a cada `passo` a ficha do mestre anda. */
function praca(passo: number): HostWorld {
  const map: MapData = {
    ...createEmptyMap('mapa-a', 'A', 40, 16, 50),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 1000, cy: 400, w: 2000, h: 800 }, op: 'add', modifiers: {} }],
    regions: [{ id: 'r-praca', points: [{ x: 50, y: 50 }, { x: 1950, y: 50 }, { x: 1950, y: 750 }, { x: 50, y: 750 }], tag: '', fillColor: '#1e8c8c', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Praça' } }],
    tokens: [ficha('ficha-lirio', 200, { characterId: LIRIO.id, image: FOTO }), ficha('npc', 500 + 5 * passo)],
    gente: [{ id: 'g', sala: 'r-praca', quantidade: 2 }],
  }
  return {
    open: { sceneId: 'cena-a', name: 'Salão', map, gente: [figurante(1, 400 + 5 * passo, 300), figurante(2, 450, 350)] },
    background: [],
    rpg: { sistema: SISTEMA_ONE_PIECE, personagens: [LIRIO] },
  }
}

const abertas: { stop(): Promise<void> }[] = []
afterEach(async () => {
  for (const ponte of abertas.splice(0)) await ponte.stop()
})

describe('entrar com conta', () => {
  it('quem entra com o PIN recebe o remendo a cada passo, e não a tela inteira, e vê a gente de fundo', async () => {
    let arquivo: ArquivoDeContas = { soComConta: false, contas: [{ id: 'conta_ana', nome: 'Ana', pin: await guardarPin(PIN), aparelhos: [], criada: 1 }] }
    const contas = criarPortaDasContas({
      prontas: async () => undefined,
      ler: () => arquivo,
      alterar: async (mudar) => {
        arquivo = mudar(arquivo)
      },
    })
    let passo = 0
    const m = await ponteComPaginas(() => praca(passo), { contas })
    abertas.push(m.bridge)
    const ana = m.pagina('Ana', { pin: PIN, rotulo: 'Chrome' })
    ana.abre()
    await vi.waitFor(() => expect(ana.estado().map).toBeDefined(), { timeout: 5_000 })

    m.esquecerEnviadas()
    passo = 1
    m.bridge.notifyMapChanged()
    const telas = (): string[] => m.tiposPara(ana.clientId()).filter((tipo) => tipo === 'snapshot' || tipo === 'patch')
    await vi.waitFor(() => expect(telas()).not.toEqual([]), { timeout: 5_000 })
    expect(telas()).toEqual(['patch'])
    expect(ana.estado().map?.tokens.find((t) => t.id === 'npc')?.x).toBe(505)
    expect(ana.estado().gente?.length).toBe(2)
    ana.conexao.close()
  }, 15_000)
})
