/**
 * "MANTER O QUE JÁ SE LIA" (24/12/2026), do arquivo do mapa ao fio: a jogadora volta a ler o texto que estava no pino, e
 * nunca o que o verbete diz agora, nem o nome de um oculto citado nele. Dados inventados (repositório público).
 */
import { beforeEach, expect, it, vi } from 'vitest'
import { createExploration, encodeExploration, markRings } from '../../lib/exploration'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { createEmptyMap } from '../../lib/mapFactory'
import type { TipoDeVerbete, Verbete } from '../../lib/preparo/tipos'
import { storeSavedExploration } from '../../lib/savedTable'
import { createHostSession } from '../../net/hostSession'
import type { FonteNoPreludio, MapData, Pin } from '../../types/map'

vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => null), urlDaMidia: () => null }))

const { usePreludio } = await import('../estado/preludio')
const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
const { useMapStore } = await import('../../stores/mapStore')
const { useAdventureStore } = await import('../../stores/adventureStore')
const { useToastStore } = await import('../../stores/toastStore')
const { usePreludioNaMesa } = await import('../../stores/preludioNaMesaStore')
const { contarMapaNaTela } = await import('./mapaNaTela')
const { ligarPinosLigados } = await import('./pinosLigados')

const palavra = (text: string) => ({ type: 'text', text })
const mencao = (verbeteId: string, rotulo: string) => ({ type: 'mencao', attrs: { verbeteId, rotulo } })
const secao = (id: string, conteudo: unknown[], segredo = false) => ({ id, titulo: '', segredo, texto: { type: 'doc', content: [{ type: 'paragraph', content: conteudo }] } }) as const

function verbete(tipo: TipoDeVerbete, id: string, titulo: string, secoes: unknown[] = []): Verbete {
  const base = verbeteNovo(tipo, id, { campanhas: ['camp'], ordem: 1 })
  return { ...base, id, titulo, formas: [{ id: 'f', nome: '', resumo: '', imagens: [], secoes: secoes as never }], formaAtivaId: 'f' } // o texto é o JSON do editor, inventado aqui
}

/** O Prelúdio de agora: todos os textos mudaram desde que o mapa foi salvo, e Baltazar já se chamou "Balta"; o Cais Velho, "Ancoradouro". */
const VERBETES = [
  verbete('personagem', 'vb-balta', 'Baltazar'),
  verbete('personagem', 'vb-morgana', 'Morgana'),
  verbete('lugar', 'vb-cais', 'Cais Velho', [
    secao('s1', [palavra('NOVO: o cais foi vendido por '), mencao('vb-balta', 'Balta'), palavra(' a '), mencao('vb-morgana', 'Morgana')]),
    secao('s2', [palavra('NOVO: a pista mudou')]),
    secao('s3', [palavra('NOVO: escrito com o mapa fechado')]),
    secao('s4', [palavra('NOVO: agora é segredo')], true),
  ]),
]
const fonte = (secaoId: string): FonteNoPreludio => ({ verbeteId: 'vb-cais', formaId: 'f', secaoId, verbete: 'Cais Velho', secao: '' })
const pino = (id: string, resto: Partial<Pin>): Pin => ({ id, x: 175, y: 175, kind: 'exclamacao', description: '', image: null, ...resto })
/** O mapa como a versão de antes o salvou. */
const PINOS: Pin[] = [
  pino('cita', { description: 'O dono do Ancoradouro é Baltazar, dito Balta. Baltazarino é outro.', fonte: { ...fonte('s1'), verbete: 'Ancoradouro' } }),
  pino('pergunta', { kind: 'interrogacao', nome: 'Cais Velho', falas: [{ id: 'f1', etiqueta: 'Pista', texto: 'Uma pista de antes', livre: true, fonte: fonte('s2') }] }),
  // Destes não há o que devolver: um nunca mostrou texto, o outro é de uma seção que virou segredo.
  pino('vazio', { fonte: fonte('s3') }),
  pino('segredo', { description: 'ANTES do segredo', fonte: fonte('s4') }),
  // Na névoa: ninguém leu, nem que o mestre o arraste para onde ela já andou.
  pino('nevoa', { x: 900, y: 900, description: 'ANTES da névoa', fonte: fonte('s1') }),
]

const pinos = () => new Map(useMapStore.getState().map.pins.map((um) => [um.id, um]))
const aviso = (trecho: string) => useToastStore.getState().toasts.find((um) => um.text.includes(trecho))
const clicar = (rotulo: string) => {
  const acao = aviso('deste mapa')?.actions?.find((uma) => uma.label === rotulo)
  if (acao === undefined) throw new Error(`sem o botão ${rotulo}`)
  acao.run()
}
const abrir = async (map: MapData) => {
  useToastStore.setState({ toasts: [] })
  await useAdventureStore.getState().open({ path: '', map, adventure: null, adventureDir: null, activeSceneId: null, scenes: [], changedSceneIds: [], adventureChanged: false, legacySources: [] })
}

/** Tudo o que a Ana recebe ao entrar na sala, com o mapa como está agora. */
function fioDaAna(): string {
  let n = 0
  const mundo = { open: { sceneId: 's', name: 'Cena', map: useMapStore.getState().map }, background: [] }
  const s = createHostSession({ code: 'PR12AB', visionRadius: 900, now: () => (n += 5000), randomId: () => `id-${(n += 1)}`, getPreludio: () => usePreludioNaMesa.getState().mesa })
  const entrada = s.joinWithAccount('c-ana', { code: 'PR12AB', conta: { id: 'conta-ana', nome: 'ana' } }, mundo).outbound
  const welcome = entrada[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  return JSON.stringify([...entrada, ...s.broadcast(mundo).outbound].map((um) => um.msg))
}

beforeEach(async () => {
  contarMapaNaTela(true, 'C:/appdata/maps/m/map.json')
  usePreludio.setState({ carga: { t: 'fechada' }, carregar: async () => undefined })
  const explorado = createExploration({ width: 1000, height: 1000, grid: 50 })
  markRings(explorado, [[{ x: -5, y: -5 }, { x: 505, y: -5 }, { x: 505, y: 505 }, { x: -5, y: 505 }]])
  storeSavedExploration(window.localStorage, 'm', { version: 1, seats: [{ name: 'Ana', scenes: [{ mapId: 'm', width: 20, height: 20, grid: 50, explored: encodeExploration(explorado), doors: [] }] }] })
  await abrir({ ...createEmptyMap('m', 'M', 20, 20, 50), tokens: [{ id: 'ana', characterId: null, name: 'ana', x: 225, y: 225, size: 1, image: null }], pins: PINOS })
  usePreludio.setState({
    carga: { t: 'pronta' },
    campanhas: [{ id: 'camp', nome: 'Campanha', cor: null }] as never, // só o id importa aqui
    verbetes: new Map(VERBETES.map((um) => [um.id, um])),
    revelados: new Map([['camp', { revelado: { formato: 1, revelacoes: [] }, soLeitura: null }]]) as never, // idem
  })
  ligarPinosLigados()
  await vi.waitUntil(() => pinos().get('cita')?.description.startsWith('NOVO') === true && aviso('deste mapa') !== undefined)
})

it('a jogadora volta a ler o texto que estava no pino, sem o nome dos ocultos, e nada do que foi escrito depois', async () => {
  expect(fioDaAna()).not.toMatch(/Balta|Cais Velho|Ancoradouro|Morgana|NOVO|ANTES|pista de antes/)
  // O mestre arrasta o pino da névoa para onde ela já andou: continua sem ninguém ter lido.
  useMapStore.getState().applyPlayerChange((map) => ({ ...map, pins: map.pins.map((um) => (um.id === 'nevoa' ? { ...um, x: 275, y: 275 } : um)) }))
  usePreludio.setState({ revelados: new Map(usePreludio.getState().revelados) })
  await vi.waitUntil(() => usePreludioNaMesa.getState().mesa !== null)
  expect(aviso('deste mapa')?.text).toMatch(/^2 pinos deste mapa/)

  // Salvar com a pergunta em aberto e reabrir amanhã: o texto de antes foi junto no arquivo.
  await abrir(deserializeMap(serializeMap(useMapStore.getState().map)))
  await vi.waitUntil(() => aviso('deste mapa') !== undefined)
  clicar('Manter o que já se lia')
  const fio = fioDaAna()
  expect(fio).toContain('O dono do um lugar é alguém, dito alguém. Baltazarino é outro.')
  expect(fio).toContain('Uma pista de antes')
  expect(fio.replaceAll('Baltazarino', '')).not.toMatch(/Balta|Cais Velho|Ancoradouro|Morgana|NOVO|ANTES/)
  expect(pinos().get('cita')?.fonte).toBeUndefined()
})

it('diz quantos ficaram de fora e por quê, e não pergunta deles de novo', () => {
  expect(aviso('deste mapa')?.text).toContain('2 ficam de fora')
  clicar('Manter o que já se lia')
  const resposta = aviso('Mantido')
  expect(resposta?.text).toContain('Mantido em 2 pinos')
  expect(resposta?.text).toContain('1 não guardava texto nenhum que eles tivessem lido')
  expect(resposta?.text).toContain('1 é de uma seção que virou segredo')
  expect([pinos().get('vazio')?.fonte?.soRevelado, pinos().get('segredo')?.fonte?.soRevelado]).toEqual([true, true])
  expect(pinos().get('nevoa')?.fonte?.soRevelado).toBeUndefined()
})
