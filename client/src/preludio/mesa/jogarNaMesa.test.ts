/**
 * "JOGAR ESTA SESSÃO" ABRE O MAPA. O disco é de mentira e os dados, inventados
 * (repositório público).
 */
import { beforeEach, expect, it, vi } from 'vitest'
import type { IndiceDoPreparo, Verbete } from '../../lib/preparo/tipos'

let noDisco: IndiceDoPreparo = { formato: 1, campanhas: [], extras: {} }

vi.mock('../../lib/preparo/disco', () => ({
  lerIndiceDoPreparo: vi.fn(async () => ({ estado: 'ok', valor: structuredClone(noDisco), aviso: null })),
  gravarIndiceDoPreparo: vi.fn(async (indice: IndiceDoPreparo) => {
    noDisco = structuredClone(indice)
  }),
  gravarVerbete: vi.fn(async () => undefined),
  listarNoPreparo: vi.fn(async () => []),
  lerTempo: vi.fn(async () => ({ estado: 'novo' })),
}))
vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => null) }))
vi.mock('../../lib/mapFileIO', () => ({
  defaultMapsDir: async () => 'C:/appdata/maps',
  listSavedMaps: vi.fn(async () => ['map_cais', 'map_torre'].map((id) => ({ id, name: id, path: `C:/appdata/maps/${id}/map.json` }))),
}))

const { usePreludio } = await import('../estado/preludio')
const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
const { usePerguntaDaMesa } = await import('./perguntas')
const { definirAberturaNaMesa } = await import('./ponte')
const { jogarNaMesa } = await import('./jogarNaMesa')
const { abrirNaMesa } = await import('./irParaAMesa')
const loja = () => usePreludio.getState()
const CENA = { chave: 'map_cais', sceneId: '' }

const sessaoCom = (cenas: { chave: string; sceneId: string }[]): Verbete => {
  const sessao: Verbete = { ...verbeteNovo('sessao', 'Sessão inventada', { campanhas: [], ordem: 1 }), id: 's1', liga: { fichas: [], cenas } }
  usePreludio.setState({ verbetes: new Map([[sessao.id, sessao]]) })
  return sessao
}
const pergunta = () => vi.waitUntil(() => usePerguntaDaMesa.getState().pergunta)

beforeEach(async () => {
  noDisco = { formato: 1, campanhas: [], extras: {} }
  await loja().carregar()
})

it('com cena ligada abre a primeira que existe; sem, pergunta qual, liga e abre; desistir deixa tudo como estava', async () => {
  const abertas: string[] = []
  definirAberturaNaMesa(async (alvo, naoSalvo) => {
    abertas.push(`${alvo.chave}:${naoSalvo}:${loja().emJogo}`)
    return naoSalvo === 'devolver' && alvo.chave === 'map_torre' ? { t: 'decidir', mapa: 'Cais' } : { t: 'abriu' }
  })
  // A cena apagada não segura a sessão: vale a próxima. A sessão já está em jogo quando o mapa abre.
  expect(await jogarNaMesa(sessaoCom([{ chave: 'map_sumiu', sceneId: '' }, CENA]), { t: 'sem-mapa' })).toBeNull()
  expect(abertas).toEqual(['map_cais:devolver:s1'])
  expect(loja().sessoesDosMapas.get('map_cais')).toBe('s1')
  await loja().jogarSessao(null)

  // Sem cena: pergunta. Desistir não liga nem joga nada.
  const vazia = sessaoCom([])
  let jogando = jogarNaMesa(vazia, { t: 'sem-mapa' })
  ;(await pergunta())?.responder(null)
  expect(await jogando).toBeNull()
  expect([loja().emJogo, loja().verbetes.get('s1')?.liga?.cenas, abertas.length]).toEqual([null, [], 1])

  // Escolheu a Torre, mas outro mapa tem trabalho não salvo e o mestre prefere não abrir: a sessão não fica em jogo.
  jogando = jogarNaMesa(vazia, { t: 'sem-mapa' })
  const qual = await pergunta()
  if (qual?.t === 'qual-mapa') qual.responder({ chave: 'map_torre', sceneId: 'cn-1' })
  const naoSalvo = await vi.waitUntil(() => (usePerguntaDaMesa.getState().pergunta?.t === 'nao-salvo' ? usePerguntaDaMesa.getState().pergunta : null))
  naoSalvo?.responder(null)
  expect(await jogando).toBeNull()
  expect(loja().emJogo).toBeNull()
  expect(loja().verbetes.get('s1')?.liga?.cenas).toEqual([{ chave: 'map_torre', sceneId: 'cn-1' }])
  definirAberturaNaMesa(null)
})

it('outro mapa com trabalho não salvo: nada muda sem a resposta, "salvar" grava antes de trocar, e se não gravou não troca', async () => {
  const passos: string[] = []
  let grava = true
  const ponte = {
    caminhoAberto: () => 'C:/appdata/maps/map_torre/map.json',
    comTrabalhoNaoSalvo: () => 'Torre',
    salvar: async () => {
      if (!grava) throw new Error('disco cheio')
      passos.push('salvou')
    },
    abrirArquivo: async (caminho: string) => void passos.push(caminho),
    irAoEditor: async () => undefined,
    antesDeTrocar: () => void passos.push('perguntou aqui'),
    avisar: () => undefined,
  }
  expect(await abrirNaMesa(CENA, ponte, 'devolver')).toEqual({ t: 'decidir', mapa: 'Torre' })
  expect(passos).toEqual([])
  expect(await abrirNaMesa(CENA, ponte, 'salvar')).toEqual({ t: 'abriu' })
  expect(passos).toEqual(['salvou', 'C:/appdata/maps/map_cais/map.json'])
  grava = false
  expect(await abrirNaMesa(CENA, ponte, 'salvar')).toMatchObject({ t: 'falhou', motivo: expect.stringContaining('disco cheio') })
  expect(passos).toHaveLength(2)
  // O link do Livro, na janela do mapa: quem pergunta é ela.
  await abrirNaMesa(CENA, ponte)
  expect(passos.at(-1)).toBe('perguntou aqui')
})
