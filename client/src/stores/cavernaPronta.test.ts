import { beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { ESCOLHAS_DE_FABRICA } from '../regras/caverna/pronta/escolhas'
import { cavar } from '../regras/caverna/gestos'
import { ABISMO, ALTO, CELULAS, CHAO, SEM, ehAberta, ehChaoDePe, malhaInteira } from '../regras/caverna/malha'
import { aparenciaNova, cavernaDoPiso, cenaDaCaverna } from '../regras/caverna/noMapa'
import { parteNoPonto } from '../regras/caverna/partes/achar'
import { cadaUma, celulasDe } from '../regras/caverna/partes/celulas'
import type { Ponto } from '../regras/cidade/contas'
import type { MapData } from '../types/map'
import type { CavernaDoMapa, ParteDaCaverna } from '../types/mapa/caverna'
import { fazerACavernaPronta, useCavernaPronta } from './cavernaPronta'
import { useMapStore } from './mapStore'

/** TROCAR A CAVERNA PRONTA pela store, com fichas, objetos e a rocha mexida no meio: é assim que a mesa usa, e é onde refazer a antiga pela semente falhava. */
const [GRADE, LADO, JEITO] = [64, 80, { casca: 3, irregular: 1 }]
const agora = (): MapData => useMapStore.getState().map
function caverna(): CavernaDoMapa {
  const c = cavernaDoPiso(agora(), 0)
  if (c === undefined) throw new Error('não há caverna')
  return c
}
const cena = () => cenaDaCaverna(agora(), 0, JEITO)
const malha = (): Uint8Array => malhaInteira(caverna().blocos, cena())

beforeEach(() => {
  useCavernaPronta.setState({ escolhas: { ...ESCOLHAS_DE_FABRICA, tamanho: LADO }, semente: null, fazendo: null, pergunta: null })
  useMapStore.setState({ map: createEmptyMap('m_troca', 'Toca', LADO, LADO, GRADE), selection: [], past: [], future: [], pisoAtivo: 0, activeTool: 'caverna' })
})

it('guardar o que ele mexeu leva só isso, com fichas perto da parede, um objeto novo e a rocha trocada', async () => {
  await fazerACavernaPronta('toca', { semente: 1 })
  const { L } = cena()
  const nasceu = malha()
  // Fichas na beira da rocha, que é onde a conta da pronta muda, e um objeto.
  const beiras = [...nasceu.keys()].filter((q) => ehChaoDePe(nasceu[q]) && !ehAberta(nasceu[q + 3])).filter((_, k, todas) => k % Math.ceil(todas.length / 8) === 0)
  const lugar = (q: number): Ponto => [((q % L) + 0.5) / CELULAS, (Math.floor(q / L) + 0.5) / CELULAS]
  useMapStore.setState({ map: {
    ...agora(),
    tokens: beiras.map((q, k) => ({ id: `f${k}`, characterId: null, name: 'Ana', x: lugar(q)[0] * GRADE, y: lugar(q)[1] * GRADE, size: 1, image: null })),
    props: [...agora().props, criarMovel('barril', { x: 40 * GRADE, y: 40 * GRADE }, GRADE, 'do-mestre')],
  } })
  // O que ele cava à mão: um corredor na rocha, com um pedaço alto.
  const feito = cavar(cena(), [[3, 3], [3, 30]], 3)
  useMapStore.getState().porNaCaverna(feito, { grao: 1, aparencia: aparenciaNova() })
  const dele = new Set([...malha().keys()].filter((q) => malha()[q] !== nasceu[q]))
  expect(dele.size).toBeGreaterThan(50)
  expect(useMapStore.getState().mudarARochaDaCaverna(3, 1)).toBe(true)

  await fazerACavernaPronta('toca', { semente: 2, trocar: true })
  const limpa = malha()
  useMapStore.getState().undo()
  await fazerACavernaPronta('toca', { semente: 2, trocar: true, guardar: true })
  const guardada = malha()
  const aMais = [...guardada.keys()].filter((q) => ehAberta(guardada[q]) && !ehAberta(limpa[q]))
  expect(aMais.filter((q) => !dele.has(q)).length).toBe(0)
  expect([...dele].filter((q) => !ehAberta(guardada[q])).length).toBe(0)
  expect([...guardada.keys()].filter((q) => ehAberta(limpa[q]) && !ehAberta(guardada[q])).length).toBe(0)
}, 60_000)

it('o salão trancado passa inteiro para a próxima: os níveis, o abismo, a água e as luzes de dentro; destrancado, sai com a água dele', async () => {
  await fazerACavernaPronta('lago', { semente: 3 })
  const pronta = caverna().pronta
  const daAgua = (agora().aguas ?? []).filter((a) => pronta?.aguas.includes(a.id))
  const salao = daAgua.flatMap((a): ParteDaCaverna[] => {
    const [x, y] = [a.pontos.reduce((s, p) => s + p.x, 0) / a.pontos.length / GRADE, a.pontos.reduce((s, p) => s + p.y, 0) / a.pontos.length / GRADE]
    const achada = parteNoPonto(caverna(), [x, y])
    return achada === null || achada === 'grande' || achada.que !== 'salao' ? [] : [achada]
  })[0]
  if (salao === undefined) throw new Error('o lago não tem salão com água')
  // Um abismo e um alto soltos no meio dele, como o pincel deixa.
  const celulas: number[] = []
  cadaUma(celulasDe(salao), (i, j) => celulas.push(j * cena().L + i))
  const com = cena().celulas.slice()
  celulas.filter((q) => com[q] === CHAO).forEach((q, k) => { if (k % 97 < 20) com[q] = k % 2 === 0 ? ABISMO : ALTO })
  useMapStore.getState().porNaCaverna({ cena: { ...cena(), celulas: com }, caixa: [0, 0, LADO, LADO] }, { grao: 1, aparencia: aparenciaNova() })
  expect(useMapStore.getState().naParteDaCaverna(salao, { como: 'trancar', trancada: true }, JEITO)?.parte?.trancada).toBe(true)
  const [antes, aguas, pecas] = [malha(), agora().aguas ?? [], agora().props]
  const dentro = celulas.map((q) => antes[q])
  expect(new Set(dentro)).toEqual(new Set([CHAO, ABISMO, ALTO]))

  for (const guardar of [false, true]) {
    await fazerACavernaPronta('lago', { semente: guardar ? 5 : 4, trocar: true, guardar })
    const depois = malha()
    expect(celulas.filter((q, k) => depois[q] !== dentro[k]).length).toBe(0)
    expect(antes.some((v, q) => ehAberta(v) !== ehAberta(depois[q]))).toBe(true)
    expect((agora().aguas ?? []).filter((a) => aguas.some((b) => b.id === a.id)).length).toBeGreaterThan(0)
    const [levou] = caverna().partes ?? []
    expect([levou.que, levou.trancada, depois.includes(SEM)]).toEqual(['salao', true, false])
  }
  const ficou = (agora().aguas ?? []).filter((a) => aguas.some((b) => b.id === a.id)).map((a) => a.id)
  expect(agora().props.some((p) => pecas.some((o) => o.id === p.id))).toBe(true)
  const [levou] = caverna().partes ?? []
  useMapStore.getState().naParteDaCaverna(levou, { como: 'trancar', trancada: false }, JEITO)
  await fazerACavernaPronta('lago', { semente: 6, trocar: true })
  expect((agora().aguas ?? []).some((a) => ficou.includes(a.id))).toBe(false)
}, 60_000)
