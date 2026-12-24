/**
 * OS PINOS DE ANTES (24/12/2026): o texto de um pino ligado chegava aos jogadores mesmo com o verbete oculto. Ao abrir
 * o mapa nada muda no arquivo; o mestre vê quantos são e escolhe. Dados inventados (repositório público).
 */
import { beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { Forma, Verbete } from '../../lib/preparo/tipos'
import { createExploration, encodeExploration, markRings } from '../../lib/exploration'
import type { FonteNoPreludio, MapData, Pin } from '../../types/map'

vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => null), urlDaMidia: () => null }))

const { usePreludio } = await import('../estado/preludio')
const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
const { useMapStore } = await import('../../stores/mapStore')
const { useToastStore } = await import('../../stores/toastStore')
const { usePreludioNaMesa } = await import('../../stores/preludioNaMesaStore')
const { contarMapaNaTela } = await import('./mapaNaTela')
const { gravarExploradoDaMesa } = await import('../../stores/mesaDaSalaNoApp')
const { ligarReveladoNaMesa } = await import('./reveladoNaMesa')

const FORMA: Forma = { id: 'f', nome: '', resumo: '', imagens: [], secoes: [{ id: 's', titulo: '', segredo: false, texto: { type: 'doc' } }] }
const lugar = (id: string, campanhas: string[]): Verbete => ({ ...verbeteNovo('lugar', id, { campanhas, ordem: 1 }), id, formas: [FORMA], formaAtivaId: 'f' })
const fonte = (verbeteId: string, resto: Partial<FonteNoPreludio> = {}): FonteNoPreludio => ({ verbeteId, formaId: 'f', secaoId: 's', verbete: verbeteId, secao: '', ...resto })
const pino = (id: string, resto: Partial<Pin>): Pin => ({ id, x: 0, y: 0, kind: 'exclamacao', description: 'Texto que já se lia', image: null, ...resto })
const PINOS: Pin[] = [
  pino('antigo', { fonte: fonte('vb-cais') }),
  pino('livre', { kind: 'interrogacao', description: '', falas: [{ id: 'f1', etiqueta: 'Pista', texto: 'Uma pista livre', livre: true, fonte: fonte('vb-cais') }] }),
  // Estes não contam: o verbete foi apagado, na névoa, na sala secreta, posto depois da regra, escondido do jogador, sem ligação.
  pino('apagado', { fonte: fonte('vb-sumiu') }),
  pino('nevoa', { x: 450, y: 450, fonte: fonte('vb-cais') }),
  pino('cofre', { x: 225, y: 25, fonte: fonte('vb-cais') }),
  pino('novo', { fonte: fonte('vb-cais', { soRevelado: true }) }),
  pino('oculto', { fonte: fonte('vb-cais'), hidden: true }),
  pino('comum', {}),
]
const pinos = () => new Map(useMapStore.getState().map.pins.map((um) => [um.id, um]))
const aviso = () => useToastStore.getState().toasts.find((um) => um.text.includes('oculto'))
const clicar = (rotulo: string) => {
  const acao = aviso()?.actions?.find((uma) => uma.label === rotulo)
  if (acao === undefined) throw new Error(`sem o botão ${rotulo}`)
  acao.run()
}
const revelar = vi.fn(async () => undefined)

beforeEach(async () => {
  revelar.mockClear()
  useToastStore.setState({ toasts: [] })
  contarMapaNaTela(true, 'C:/appdata/maps/m/map.json')
  usePreludio.setState({ carga: { t: 'fechada' } })
  const { useAdventureStore } = await import('../../stores/adventureStore')
  const cofre = { id: 'r', name: 'Cofre', secret: true, points: [{ x: 200, y: 0 }, { x: 250, y: 0 }, { x: 250, y: 50 }, { x: 200, y: 50 }] }
  const map: MapData = { ...createEmptyMap('m', 'M', 10, 10, 50), pins: PINOS, regions: [cofre] }
  // A Ana já andou na metade de cima do mapa.
  const explorado = createExploration({ width: 500, height: 500, grid: 50 })
  markRings(explorado, [[{ x: -5, y: -5 }, { x: 500, y: -5 }, { x: 500, y: 200 }, { x: -5, y: 200 }]])
  await useAdventureStore.getState().open({ path: '', map, adventure: null, adventureDir: null, activeSceneId: null, scenes: [], changedSceneIds: [], adventureChanged: false, legacySources: [] })
  gravarExploradoDaMesa(useAdventureStore.getState().adventure?.id ?? 'm', { version: 1, seats: [{ name: 'Ana', scenes: [{ mapId: 'm', width: 10, height: 10, grid: 50, explored: encodeExploration(explorado), doors: [] }] }] })
  usePreludio.setState({
    carga: { t: 'pronta' },
    campanhas: [{ id: 'camp', nome: 'Campanha', cor: null }] as never, // só o id importa aqui
    verbetes: new Map([lugar('vb-cais', ['camp'])].map((um) => [um.id, um])),
    revelados: new Map([['camp', { revelado: { formato: 1, revelacoes: [] }, soLeitura: null }]]) as never, // idem
    revelar,
  })
  ligarReveladoNaMesa()
  await vi.waitUntil(() => aviso() !== undefined)
})

it('ao abrir, conta só o que já se lia e pergunta sem tocar no mapa; "Manter" deixa nesses pinos o texto deles e não revela nada do Prelúdio', async () => {
  expect(useMapStore.getState().map.pins).toBe(PINOS)
  expect(aviso()?.text).toContain('2 pinos deste mapa')
  clicar('Manter o que já se lia')
  expect(revelar).not.toHaveBeenCalled()
  expect(pinos().get('antigo')).toMatchObject({ description: 'Texto que já se lia' })
  expect(pinos().get('antigo')?.fonte).toBeUndefined()
  expect(pinos().get('livre')?.falas?.[0]).toEqual({ id: 'f1', etiqueta: 'Pista', texto: 'Uma pista livre', livre: true })
  for (const id of ['apagado', 'nevoa', 'cofre', 'novo', 'oculto']) expect(pinos().get(id)).toBe(PINOS.find((um) => um.id === id))
})

it('"Deixar ocultos" só marca os pinos, e a pergunta não volta', async () => {
  clicar('Deixar ocultos')
  expect(revelar).not.toHaveBeenCalled()
  expect(pinos().get('antigo')?.fonte?.soRevelado).toBe(true)
  expect(pinos().get('comum')).toBe(PINOS.find((um) => um.id === 'comum'))
  useToastStore.setState({ toasts: [] })
  usePreludio.setState({ revelados: new Map(usePreludio.getState().revelados) })
  await vi.waitUntil(() => usePreludioNaMesa.getState().mesa !== null)
  expect(aviso()).toBeUndefined()
})
