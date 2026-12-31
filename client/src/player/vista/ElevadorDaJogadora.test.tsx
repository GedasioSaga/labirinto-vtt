// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PlataformaDaSalaControls } from '../../components/PlataformaDaSalaControls'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData, Region } from '../../types/map'
import type { Plataforma, PlataformaVista } from '../../types/mapa/plataformas'
import { ELEVADOR_PENDENTE_MAX_MS, ElevadorDaJogadora } from './ElevadorDaJogadora'

/** O ELEVADOR NAS DUAS TELAS: o painel da Sala do mestre, no lugar pronto, e os botões da jogadora encostada nele. */

const G = 50
const GAIOLA: PlataformaVista = { id: 'plataforma-1', x: 200, y: 200, largura: 100, altura: 100, aparencia: 'gaiola', estado: 'aqui', chama: [0, 1, 2] }

describe('o elevador na tela', () => {
  let caixa: HTMLElement
  let root: Root
  beforeEach(() => {
    vi.useFakeTimers()
    caixa = document.createElement('div')
    document.body.append(caixa)
    root = createRoot(caixa)
  })
  afterEach(() => {
    act(() => root.unmount())
    caixa.remove()
    vi.useRealTimers()
  })
  const botoes = (): string[] => [...caixa.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent ?? '')
  const clica = (nome: string): void => {
    const botao = [...caixa.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === nome)
    if (botao === undefined) throw new Error(`sem o botão "${nome}": ${botoes().join(', ')}`)
    act(() => botao.click())
  }

  it('o mestre sobe e desce pela Sala do lugar pronto; a jogadora escolhe o andar, chama, e lê quando ele não vem', () => {
    const sala: Region = { id: 'saguao', tag: 'region', fillColor: '#444444', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Saguão' }, points: [{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 500 }, { x: 0, y: 500 }] }
    // Como o lugar pronto a grava: sem a sala.
    const doLugar: Plataforma = { id: 'p', x: 200, y: 200, largura: 100, altura: 100, paradas: [0, 1, 2], atual: 1, segundos: 3, aparencia: 'gaiola', jogadorChama: true }
    const acionar = vi.fn()
    const mudar = vi.fn()
    const nada = (): void => undefined
    act(() => root.render(<PlataformaDaSalaControls plataformas={[doLugar]} sala={{ ...sala, piso: 1 }} grid={G} onPor={nada} onMudar={mudar} onAcionar={acionar} onTirar={nada} />))
    clica('Subir')
    clica('Descer')
    expect(acionar.mock.calls).toEqual([['p', 'sobe'], ['p', 'desce']])
    act(() => [...caixa.querySelectorAll('label')].find((l) => l.textContent?.startsWith('Jogadores usam') === true)?.click())
    expect(mudar).toHaveBeenCalledWith('p', { jogadorChama: false })

    const mandarPlataforma = vi.fn(() => true)
    const mostra = (gaiola: PlataformaVista, y: number, piso = 1): void => {
      const map: MapData = { ...createEmptyMap('m', '', 20, 20, G), tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: 250, y, size: 1, image: null, piso }], plataformasVistas: [gaiola] }
      act(() => root.render(<ElevadorDaJogadora map={map} minhasFichas={['ana']} paused={false} connection={{ mandarPlataforma }} />))
    }
    mostra(GAIOLA, 250)
    expect(botoes()).toEqual(['Subir ao 2º piso', 'Descer ao térreo'])
    clica('Subir ao 2º piso')
    expect(mandarPlataforma).toHaveBeenLastCalledWith(200, 200, 2)
    // Chegou: anda na tela dela, e os botões esperam a viagem.
    mostra({ ...GAIOLA, viagem: { fase: 'chega', sentido: 'sobe', inicio: 1, ms: 3000 } }, 250, 2)
    expect(caixa.textContent).toContain('O elevador está subindo.')
    clica('Descer ao térreo')
    expect(mandarPlataforma).toHaveBeenCalledTimes(1)
    act(() => void vi.advanceTimersByTime(3000))
    clica('Descer ao térreo')
    expect(mandarPlataforma).toHaveBeenLastCalledWith(200, 200, 0)

    // Ao lado do poço: só chamar, e a frase quando ele não vem.
    mostra({ ...GAIOLA, estado: 'vao' }, 340)
    expect(botoes()).toEqual(['Chamar o elevador'])
    clica('Chamar o elevador')
    expect(mandarPlataforma).toHaveBeenLastCalledWith(200, 200, 1)
    act(() => void vi.advanceTimersByTime(ELEVADOR_PENDENTE_MAX_MS))
    expect(caixa.textContent).toContain('O elevador não atendeu. Tente de novo.')
    // Ao lado dele parado: manda sem ir. Sem poder usar, nada.
    mostra(GAIOLA, 340)
    expect(botoes()).toEqual(['Mandar ao 2º piso', 'Mandar ao térreo'])
    mostra({ ...GAIOLA, chama: undefined }, 250)
    expect(caixa.textContent).toBe('')
  })
})
