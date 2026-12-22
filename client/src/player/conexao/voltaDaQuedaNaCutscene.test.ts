/**
 * A VOLTA DA QUEDA NO MEIO DA CUTSCENE EM VÍDEO (goal de 22/12, bugs 47 e 30). O vídeo não tem botão de pular: só o
 * mestre para. O "Parar para todos" que saiu com a jogadora fora não a alcançava, e a exibição que ainda valia
 * baixava de novo e recomeçava do zero. Ponte e páginas de verdade; só a baixa do vídeo é de mentira.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { HostWorld } from '../../net/hostSession'
import { redeDaCutscene } from '../../net/redeDaCutscene'
import { useCutscenesStore } from '../../stores/cutscenesStore'
import type { Token } from '../../types/map'
import type { AvisosDaBaixa } from '../baixarVideoDaCutscene'
import { ponteComPaginas } from './ponteComPaginas.fixture'

/** As baixas que as telas abriram, na ordem: cada uma termina quando o teste manda. */
const baixas: AvisosDaBaixa[] = []
vi.mock('../baixarVideoDaCutscene', () => ({
  baixarVideoDaCutscene: (_url: string, _video: string, avisos: AvisosDaBaixa) => {
    baixas.push(avisos)
    return { cancelar: () => undefined }
  },
}))

const FILME = { cutsceneId: 'c1', video: `${'a'.repeat(64)}.mp4`, titulo: 'O navio' }
const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 100, size: 1, image: null })
const VILA: HostWorld = { open: { sceneId: 's-vila', name: 'Vila', map: { ...createEmptyMap('m-vila', 'Vila', 30, 10, 50), tokens: [ficha('t-ana', 100), ficha('t-bruno', 200)] } }, background: [] }

let fechar: (() => Promise<void>) | null = null
beforeEach(() => {
  baixas.length = 0
  vi.stubGlobal('URL', Object.assign(URL, { revokeObjectURL: () => undefined }))
})
afterEach(async () => {
  await fechar?.()
  fechar = null
  vi.unstubAllGlobals()
})

/** A Ana e o Bruno na sala, com o filme pedido para todos e as duas baixas abertas. */
async function mesaComFilme() {
  const m = await ponteComPaginas(() => VILA)
  fechar = () => m.bridge.stop()
  const ana = m.pagina('Ana')
  const bruno = m.pagina('Bruno')
  ana.abre()
  bruno.abre()
  for (const p of m.bridge.players()) m.bridge.assignToken(p.playerId, p.name === 'Ana' ? 't-ana' : 't-bruno')
  expect(redeDaCutscene()?.tocar(FILME)).toBe('ok')
  expect(baixas).toHaveLength(2)
  return { ...m, ana, bruno }
}

describe('a volta da queda no meio da cutscene', () => {
  it('o mestre parou com ela fora: a tela dela solta o vídeo, tocando ou à espera da mesa', async () => {
    const m = await mesaComFilme()
    // À espera: o vídeo dela já chegou, o do Bruno não.
    baixas[0]?.aoTerminar('blob:ana')
    expect(m.ana.estado().cutsceneVideo).toMatchObject({ url: 'blob:ana', jaLargou: false })
    m.ana.cai()
    redeDaCutscene()?.parar()
    m.ana.volta()
    expect(m.ana.estado().reconnecting).toBeUndefined()
    expect(m.ana.estado().cutsceneVideo).toBeUndefined()

    // Tocando.
    expect(redeDaCutscene()?.tocar(FILME)).toBe('ok')
    baixas[2]?.aoTerminar('blob:ana-2')
    baixas[3]?.aoTerminar('blob:bruno-2')
    expect(m.ana.estado().cutsceneVideo?.largouEm).toBeDefined()
    m.ana.cai()
    redeDaCutscene()?.parar()
    m.ana.volta()
    expect(m.ana.estado().cutsceneVideo).toBeUndefined()
  })

  it('o filme ainda passa: ela segue no mesmo vídeo e no mesmo ponto, e o mestre a vê pronta', async () => {
    const m = await mesaComFilme()
    baixas[0]?.aoTerminar('blob:ana')
    baixas[1]?.aoTerminar('blob:bruno')
    const antes = m.ana.estado().cutsceneVideo
    expect(antes?.largouEm).toBeDefined()
    m.ana.cai()
    m.ana.volta()
    expect(m.ana.estado().reconnecting).toBeUndefined()
    expect(m.ana.estado().cutsceneVideo).toEqual(antes)
    expect(baixas).toHaveLength(2)
    expect(useCutscenesStore.getState().exibicao?.telas.find((tela) => tela.nome === 'Ana')).toMatchObject({ pronta: true, pct: 100 })
  })

  it('não sobrou ninguém assistindo na sala: quem volta segue no filme, o mestre o vê no painel e o para', async () => {
    const m = await mesaComFilme()
    baixas[0]?.aoTerminar('blob:ana')
    baixas[1]?.aoTerminar('blob:bruno')
    // O túnel pisca e as duas caem juntas.
    m.ana.cai()
    m.bruno.cai()
    m.ana.volta()
    m.bruno.volta()
    expect([m.ana.estado().cutsceneVideo?.url, m.bruno.estado().cutsceneVideo?.url]).toEqual(['blob:ana', 'blob:bruno'])
    expect(useCutscenesStore.getState().exibicao).toMatchObject({ fase: 'tocando' })

    // O Bruno viu até o fim, e o túnel pisca de novo: ela segue, e ele não assiste tudo outra vez.
    m.bruno.conexao.terminarCutsceneVideo(m.bruno.estado().cutsceneVideo?.exibicao ?? 0)
    m.bruno.cai()
    m.ana.cai()
    m.bruno.volta()
    m.ana.volta()
    expect([m.ana.estado().cutsceneVideo?.url, m.bruno.estado().cutsceneVideo]).toEqual(['blob:ana', undefined])
    expect(baixas).toHaveLength(2)

    redeDaCutscene()?.parar()
    expect(m.ana.estado().cutsceneVideo).toBeUndefined()
    expect(useCutscenesStore.getState().exibicao).toBeNull()
  })
})
