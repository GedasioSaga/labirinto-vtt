import { AlphaFilter, Graphics, Texture, type Container } from 'pixi.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { createEmptyMap } from '../lib/mapFactory'
import { useFerramentaDosTrilhos } from '../stores/ferramentaDosTrilhos'
import { useMapStore } from '../stores/mapStore'
import { mudarTipoEBitola } from '../stores/mudarOsTrilhos'
import { useToastStore } from '../stores/toastStore'
import type { RegionPoint, Trilho } from '../types/map'
import { linhaDoTrilho, lugarNaLinha, sDaPos } from '../regras/ferrovia/linha'
import { malhaDosTrilhos } from '../regras/ferrovia/malha'
import { criarTrilhosNoMapa } from './ferrovia/trilhosNoMapa'
import { criarGestoDosTrilhos, type GestoDosTrilhos } from './trilhosNoEditor'

// Sem tela de pintar no jsdom: as peças ficam brancas, e o lugar delas é o que se confere.
vi.mock('./ferrovia/atlasDosTrilhos', async (doArquivo) => ({
  ...(await doArquivo<typeof import('./ferrovia/atlasDosTrilhos')>()),
  pegarPinturas: () => ({ pinturas: { pecas: Texture.WHITE, brita: () => Texture.WHITE, laje: () => Texture.WHITE }, largar: () => undefined }),
}))

const G = 40
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const quadro = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [casa(x0, y0), casa(x1, y0), casa(x1, y1), casa(x0, y1)]
let gesto: GestoDosTrilhos
/** O mesmo `Graphics` onde a Água e as outras ferramentas desenham o rascunho delas. */
let rascunho: Graphics
let avisos: string[]
/** O que o gesto pediu para mostrar no lugar do mapa; `null` = o mapa. */
let previas: (readonly Trilho[] | null)[]

const trilhos = (): readonly Trilho[] => useMapStore.getState().map.trilhos ?? []
const unico = (): Trilho => {
  expect(trilhos()).toHaveLength(1)
  return trilhos()[0]
}
/** Um arrasto de verdade: muitos pontos, como o mouse manda, por vários quadros da tela. */
async function arrastar(de: RegionPoint, ate: RegionPoint, desvio: (t: number) => RegionPoint = () => ({ x: 0, y: 0 })): Promise<void> {
  const em = (t: number): RegionPoint => ({ x: de.x + (ate.x - de.x) * t + desvio(t).x, y: de.y + (ate.y - de.y) * t + desvio(t).y })
  gesto.comecar(em(0), false)
  for (let i = 1; i <= 60; i += 1) {
    gesto.mover(em(i / 60), false)
    if (i % 20 === 0) await new Promise((pronto) => requestAnimationFrame(pronto))
  }
  gesto.soltar(em(1), false)
}
/** De onde a onde, em casas ao longo da linha, vai cada trecho com o jeito pedido. */
const trechosEmCasas = (t: Trilho, jeito: 'ponte' | 'tunel'): number[][] =>
  (t.trechos ?? []).filter((x) => x.jeito === jeito).map((x) => [x.de, x.ate].map((pos) => sDaPos(linhaDoTrilho(t, G), pos) / G))

beforeEach(() => {
  useMapStore.getState().loadMap({
    ...createEmptyMap('m', 'M', 40, 20, G),
    // O rio que todos veem, e o abismo que mora na zona oculta.
    aguas: [{ id: 'rio', tipo: 'rio', pontos: [casa(10, 0), casa(10, 20)], cor: '#3f7fa6', largura: 2 }],
    abismos: [{ id: 'poco', pontos: quadro(24, 7, 28, 13) }],
    concealZones: [{ id: 'z', name: 'Z', points: quadro(23, 6, 29, 14), revealed: false }],
  })
  useMapStore.setState({ activeTool: 'trilhos', camera: { x: 0, y: 0, scale: 1 } })
  useFerramentaDosTrilhos.setState({ modo: 'desenhar', traco: 'mao', tipo: 'carga', bitola: 1.4, suavidade: 50, ponteSozinha: true, mudarAsLigadas: true, escolhido: null })
  avisos = []
  previas = []
  rascunho = new Graphics()
  gesto = criarGestoDosTrilhos({ rascunho, avisar: (t) => avisos.push(t), prever: (t) => previas.push(t) })
})

afterEach(() => gesto.destruir())

describe('a ferramenta Trilhos', () => {
  it('cada gesto é um passo do desfazer, a ponte nasce sozinha só no rio à vista, e a linha volta igual do arquivo', async () => {
    const { undo, redo } = useMapStore.getState()
    const ferramenta = useFerramentaDosTrilhos.getState()

    await arrastar(casa(2, 10), casa(36, 10), (t) => ({ x: 0, y: Math.sin(t * 9) * 6 }))
    const nova = unico()
    expect(useFerramentaDosTrilhos.getState().escolhido).toBe(nova.id)
    // A ponte vai de margem a margem, com chão firme dos dois lados; o abismo da zona oculta não ganha nenhuma, e o mestre põe se quiser.
    const pontes = trechosEmCasas(nova, 'ponte')
    expect(pontes).toHaveLength(1)
    expect(pontes[0][0]).toBeGreaterThan(5.5)
    expect(pontes[0][0]).toBeLessThan(7.1)
    expect(pontes[0][1]).toBeGreaterThan(8.9)
    expect(pontes[0][1]).toBeLessThan(10.5)
    undo()
    expect(trilhos()).toHaveLength(0)
    redo()

    // Ajustar: a bolinha arrastada por muitos quadros. O mapa só muda no soltar; antes disso a linha é prévia, e o Esc a larga.
    ferramenta.setModo('ajustar')
    let mudancas = 0
    const parar = useMapStore.subscribe((s, antes) => (mudancas += s.map === antes.map ? 0 : 1))
    gesto.comecar(nova.pontos[0], false)
    gesto.mover(casa(3, 3), false)
    await new Promise((pronto) => requestAnimationFrame(pronto))
    expect(previas.at(-1)?.[0].pontos[0]).toEqual(casa(3, 3))
    gesto.cancelar()
    expect(previas.at(-1)).toBeNull()
    expect(mudancas).toBe(0)
    await arrastar(nova.pontos[0], casa(2, 4))
    parar()
    expect(mudancas).toBe(1)
    expect(previas.at(-1)).toBeNull()
    expect(unico().pontos[0]).toEqual(casa(2, 4))
    expect(trechosEmCasas(unico(), 'ponte')).toHaveLength(1)
    undo()
    expect(unico().pontos).toEqual(nova.pontos)

    // Marcar um pedaço: do meio para trás também vale.
    const linha = linhaDoTrilho(nova, G)
    ferramenta.setModo('ponte')
    await arrastar(lugarNaLinha(linha, 27 * G), lugarNaLinha(linha, 22 * G))
    const [, segunda] = trechosEmCasas(unico(), 'ponte')
    expect(segunda[0]).toBeCloseTo(22, 0)
    expect(segunda[1]).toBeCloseTo(27, 0)
    undo()
    expect(unico().trechos).toEqual(nova.trechos)
    // Clicar sem arrastar só escolhe, e diz o que fazer.
    gesto.comecar(casa(18, 10), false)
    gesto.soltar(casa(18, 10), false)
    expect(unico()).toEqual(nova)
    expect(avisos).toHaveLength(1)

    // Apagar um trecho no meio parte a linha em duas, num passo só.
    ferramenta.setModo('apagar')
    await arrastar(lugarNaLinha(linha, 15 * G), lugarNaLinha(linha, 19 * G))
    expect(trilhos()).toHaveLength(2)
    expect(new Set(trilhos().map((t) => t.id)).size).toBe(2)
    const casas = trilhos().map((t) => linhaDoTrilho(t, G).total / G)
    expect(casas[0]).toBeCloseTo(15, 0)
    expect(casas[1]).toBeCloseTo(linha.total / G - 19, 0)
    undo()
    expect(unico()).toEqual(nova)

    const { map } = useMapStore.getState()
    expect(JSON.parse(serializeMap(map)).versaoDoFormato).toBe(24)
    expect(deserializeMap(serializeMap(map)).trilhos).toEqual(map.trilhos)
    // Sem trilho, o arquivo é o de antes: a versão antiga continua abrindo.
    undo()
    expect(JSON.parse(serializeMap(useMapStore.getState().map)).versaoDoFormato ?? 0).toBeLessThan(24)

    // Escolher uma linha de Mina com Trem de carga na mão: o ramal puxado dela nasce Mina, na bitola dela, e se liga em desvio.
    ferramenta.setModo('desenhar')
    ferramenta.setTipo('carga')
    const mina: Trilho = { id: 'mina', pontos: [2, 6, 10, 14, 18].map((x) => casa(x, 4)), tipo: 'mina', bitola: 0.8 }
    useMapStore.getState().trocarTrilhos(() => [mina])
    gesto.comecar(casa(4, 4), false)
    gesto.soltar(casa(4, 4), false)
    expect(useFerramentaDosTrilhos.getState()).toMatchObject({ escolhido: 'mina', tipo: 'mina', bitola: 0.8 })
    await arrastar(casa(8, 4), casa(18, 12))
    const ramal = trilhos().find((t) => t.id !== 'mina')
    expect(ramal).toMatchObject({ tipo: 'mina', bitola: 0.8 })
    expect(malhaDosTrilhos(trilhos(), G).desvios).toMatchObject([{ ramo: ramal?.id, ponta: 'comeco', principal: 'mina' }])

    // Com a Água na mão, o contorno que ela pôs no rascunho dos dois fica: quem redesenha é só a ferramenta que está na mão.
    expect(rascunho.context.instructions.length).toBeGreaterThan(0)
    useMapStore.setState({ activeTool: 'agua' })
    rascunho.clear().circle(0, 0, 5).fill({ color: 0 })
    gesto.redesenhar()
    expect(rascunho.context.instructions).toHaveLength(1)
  })

  it('ponto a ponto o clique escolhe e o seguinte puxa o ramal, a bitola muda as ligadas ou avisa, e a oculta aparece a 50%', () => {
    const reta = (id: string, y: number): Trilho => ({ id, pontos: Array.from({ length: 29 }, (_, i) => casa(2 + i, y)), tipo: 'carga', bitola: 1.4 })
    useMapStore.getState().trocarTrilhos(() => [reta('baixo', 16), reta('cima', 4)])
    useFerramentaDosTrilhos.setState({ traco: 'pontos', escolhido: 'baixo' })
    const clicar = (p: RegionPoint): void => {
      gesto.comecar(p, false)
      gesto.soltar(p, false)
    }

    // O duplo clique na linha só a escolhe: o segundo toque não vira um ponto solto.
    clicar(casa(10, 4))
    clicar(casa(10, 4))
    expect.soft(useFerramentaDosTrilhos.getState().escolhido).toBe('cima')
    expect.soft(gesto.pontosDoTracado()).toBe(0)
    expect.soft(avisos).toEqual([])
    gesto.cancelar()
    for (const p of [casa(10, 4), casa(14, 5), casa(18, 8), casa(22, 12)]) clicar(p)
    gesto.terminar()
    const ramal = trilhos().find((t) => t.id !== 'cima' && t.id !== 'baixo')
    const ligacoes = (): string[][] => malhaDosTrilhos(trilhos(), G).desvios.map((d) => [d.ramo, d.principal])
    expect.soft(ligacoes()).toEqual([[ramal?.id, 'cima']])

    // Um passo só do desfazer muda as duas; com a chave desligada, a ligação se perde com aviso.
    const cima = trilhos().find((t) => t.id === 'cima')
    if (cima === undefined || ramal === undefined) throw new Error('sem ramal')
    const bitolas = (): number[] => trilhos().map((t) => t.bitola)
    mudarTipoEBitola(cima, { bitola: 1.2 })
    expect.soft(bitolas()).toEqual([1.4, 1.2, 1.2])
    expect.soft(ligacoes()).toHaveLength(1)
    useMapStore.getState().undo()
    expect.soft(bitolas()).toEqual([1.4, 1.4, 1.4])
    useFerramentaDosTrilhos.setState({ mudarAsLigadas: false })
    mudarTipoEBitola(cima, { bitola: 1.2 })
    expect.soft(ligacoes()).toHaveLength(0)
    expect.soft(useToastStore.getState().toasts.filter((t) => t.text.includes('se soltou'))).toHaveLength(1)
    useMapStore.getState().undo()

    // A oculta mora à parte, com um filtro só: a opacidade em cada camada somaria, e ela quase não clarearia. A visível não muda.
    const { camada, ajustarAVista } = criarTrilhosNoMapa({ el: document.createElement('div') })
    ajustarAVista(null)
    const ocultas = (): Container | null => camada.getChildByLabel('trilhos-ocultos', true)
    expect.soft(ocultas()).toBeNull()
    useMapStore.getState().mudarTrilho(ramal.id, { secret: true })
    const [filtro] = [ocultas()?.filters ?? []].flat()
    expect.soft(filtro instanceof AlphaFilter ? filtro.alpha : null).toBe(0.5)
    const caixa = ocultas()?.getLocalBounds()
    expect.soft(caixa?.minX).toBeGreaterThan(8 * G)
    expect.soft(caixa?.maxX).toBeLessThan(26 * G)
    const pecas = camada.getChildrenByLabel('trilhos-pecas', true)
    expect.soft(pecas.map((p) => p.filters ?? [])).toEqual([[], []])
    useMapStore.getState().undo()
    expect.soft(ocultas()).toBeNull()
    camada.destroy({ children: true })
  })
})
