/**
 * OS PINOS DE ANTES (24/12/2026): o texto de um pino ligado chegava aos jogadores mesmo com o verbete oculto. Ao abrir
 * o mapa nada muda no arquivo; o mestre vê quantos são e escolhe. Dados inventados (repositório público).
 */
import { beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { Forma, Verbete } from '../../lib/preparo/tipos'
import type { FonteNoPreludio, Pin } from '../../types/map'

vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => null), urlDaMidia: () => null }))

const { usePreludio } = await import('../estado/preludio')
const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
const { useMapStore } = await import('../../stores/mapStore')
const { useToastStore } = await import('../../stores/toastStore')
const { usePreludioNaMesa } = await import('../../stores/preludioNaMesaStore')
const { contarMapaNaTela } = await import('./mapaNaTela')
const { ligarReveladoNaMesa } = await import('./reveladoNaMesa')

const FORMA: Forma = { id: 'f', nome: '', resumo: '', imagens: [], secoes: [{ id: 's', titulo: '', segredo: false, texto: { type: 'doc' } }] }
const lugar = (id: string, campanhas: string[]): Verbete => ({ ...verbeteNovo('lugar', id, { campanhas, ordem: 1 }), id, formas: [FORMA], formaAtivaId: 'f' })
const fonte = (verbeteId: string, resto: Partial<FonteNoPreludio> = {}): FonteNoPreludio => ({ verbeteId, formaId: 'f', secaoId: 's', verbete: verbeteId, secao: '', ...resto })
const pino = (id: string, resto: Partial<Pin>): Pin => ({ id, x: 0, y: 0, kind: 'exclamacao', description: 'Texto que já se lia', image: null, ...resto })
const PINOS: Pin[] = [
  pino('antigo', { fonte: fonte('vb-cais') }),
  pino('apagado', { fonte: fonte('vb-sumiu') }),
  // Estes não contam: posto depois da regra, escondido do jogador, sem ligação.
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
  const map = { ...createEmptyMap('m', 'M', 10, 10, 50), pins: PINOS }
  await useAdventureStore.getState().open({ path: '', map, adventure: null, adventureDir: null, activeSceneId: null, scenes: [], changedSceneIds: [], adventureChanged: false, legacySources: [] })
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

it('ao abrir, conta e pergunta sem tocar no mapa; "Revelar" revela o verbete, a forma e a seção, e o apagado vira texto do pino', async () => {
  expect(useMapStore.getState().map.pins).toBe(PINOS)
  expect(aviso()?.text).toContain('2 pinos deste mapa')
  clicar('Revelar os que já estavam à vista')
  expect(revelar).toHaveBeenCalledWith('camp', [{ tipo: 'verbete', id: 'vb-cais' }, { tipo: 'forma', id: 'f', verbeteId: 'vb-cais' }, { tipo: 'secao', id: 's', verbeteId: 'vb-cais', formaId: 'f' }].map((alvo) => ({ alvo, para: 'todos' })))
  expect(pinos().get('apagado')).toMatchObject({ description: 'Texto que já se lia' })
  expect(pinos().get('apagado')?.fonte).toBeUndefined()
  expect(pinos().get('antigo')).toBe(PINOS[0])
})

it('"Deixar ocultos" só marca os pinos, e a pergunta não volta', async () => {
  clicar('Deixar ocultos')
  expect(revelar).not.toHaveBeenCalled()
  expect(pinos().get('antigo')?.fonte?.soRevelado).toBe(true)
  expect(pinos().get('comum')).toBe(PINOS[4])
  useToastStore.setState({ toasts: [] })
  usePreludio.setState({ revelados: new Map(usePreludio.getState().revelados) })
  await vi.waitUntil(() => usePreludioNaMesa.getState().mesa !== null)
  expect(aviso()).toBeUndefined()
})
