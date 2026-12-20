/**
 * A POPULAÇÃO NA STORE (Cidade viva, parte 2, B2): criar a cidade e a zona com o desfazer passo a passo, a consulta
 * repetida que não gasta passo e o total da cidade preso entre 10 e 50.000.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CidadeNova, MudancaDaZona } from './estadoDaPopulacao'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => ''),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))

const { useAdventureStore } = await import('../adventureStore')
const { parseAdventure } = await import('../../lib/adventure')

function aventura() {
  return parseAdventure(JSON.stringify({ version: 1, id: 'adv_vila', name: 'Vila', startSceneId: 'vila', scenes: [{ id: 'vila', name: 'Vila', file: 'scenes/vila/map.json' }] }))
}

const loja = () => useAdventureStore.getState()
const passos = () => loja().historicoDaPopulacao?.passado.length ?? 0
const TASMATURI: CidadeNova = { nome: 'Vila Tasmaturi', semente: 'tasmaturi', epoca: 'medieval', moradores: 5000 }

function criarCidade(moradores: number = TASMATURI.moradores): string {
  const id = loja().criarCidade({ ...TASMATURI, moradores })
  if (id === null) throw new Error('a cidade não nasceu')
  return id
}

function cidade(id: string) {
  const achada = loja().adventure?.populacao?.cidades.find((c) => c.id === id)
  if (achada === undefined) throw new Error(`sem a cidade ${id}`)
  return achada
}

describe('fatiaDaPopulacao (store da aventura)', () => {
  beforeEach(() => {
    useAdventureStore.setState({ adventure: aventura(), structureDirty: false, historicoDaPopulacao: null })
  })

  it('criar a cidade e a zona são dois passos; o desfazer volta um de cada vez e o refazer devolve', () => {
    const semCidade = loja().adventure
    const cidadeId = criarCidade()
    const soACidade = loja().adventure?.populacao
    expect(soACidade).toEqual({ sessao: 1, cidades: [{ id: cidadeId, ...TASMATURI, zonas: [], consultados: [], cenas: [] }] })
    const zonaId = loja().criarZona(cidadeId, { nome: 'Porto', uso: 'porto', padrao: 'pobre' })
    // A primeira zona de uma cidade sem zona leva os moradores inteiros (moradoresDasZonasNovas).
    expect(cidade(cidadeId).zonas).toEqual([{ id: zonaId, nome: 'Porto', uso: 'porto', padrao: 'pobre', moradores: 5000 }])
    expect(loja().structureDirty, 'pede Salvar').toBe(true)
    expect(passos()).toBe(2)

    expect(loja().desfazerPopulacao()).toBe(true)
    expect(loja().adventure?.populacao, 'volta à cidade sem a zona').toBe(soACidade)
    expect(loja().desfazerPopulacao()).toBe(true)
    expect(loja().adventure, 'volta à aventura sem a chave populacao').toEqual(semCidade)
    expect(loja().desfazerPopulacao(), 'nada mais a desfazer').toBe(false)
    expect(loja().refazerPopulacao()).toBe(true)
    expect(loja().adventure?.populacao).toBe(soACidade)
  })

  it('a mesma consulta duas vezes na mesma sessão não gasta passo do desfazer; esquecer quem não foi consultado também não', () => {
    const cidadeId = criarCidade()
    const zonaId = loja().criarZona(cidadeId, { nome: 'Porto', uso: 'porto', padrao: 'pobre' })
    if (zonaId === null) throw new Error('a zona não nasceu')
    const antes = passos()
    expect(loja().consultarPessoa(cidadeId, { zona: zonaId, n: 12 })).toMatchObject({ ok: true, nova: true })
    expect(passos()).toBe(antes + 1)
    const comOConsultado = loja().adventure?.populacao
    expect(loja().consultarPessoa(cidadeId, { zona: zonaId, n: 12 })).toMatchObject({ ok: true, nova: false })
    expect(loja().adventure?.populacao, 'a mesma população, sem cópia').toBe(comOConsultado)
    expect(passos()).toBe(antes + 1)
    expect(loja().esquecerPessoa(cidadeId, { zona: zonaId, n: 13 })).toBe(false)
    expect(passos()).toBe(antes + 1)
  })

  it('cada mudança da gente da zona (fazer, lotação, liga, senta, susto, balanço) é um passo do desfazer; null volta ao de cada sala (parte 6, fatia b)', () => {
    const cidadeId = criarCidade()
    const zonaId = loja().criarZona(cidadeId, { nome: 'Porto', uso: 'porto', padrao: 'pobre' })
    if (zonaId === null) throw new Error('a zona não nasceu')
    const nasceu = cidade(cidadeId).zonas[0]
    const zona = () => cidade(cidadeId).zonas[0]
    const senta = { ligado: true, chance: 30, quantos: 50, minS: 10, maxS: 40 }
    const mudancas: MudancaDaZona[] = [{ fazer: 'trabalha' }, { lotacao: 3 }, { ligada: false }, { senta }, { susto: { ligado: false, volta: 120 } }, { balanco: { ligado: true, forca: 1.4 } }]
    for (const mudanca of mudancas) {
      const antes = passos()
      expect(loja().editarZona(cidadeId, zonaId, mudanca), JSON.stringify(mudanca)).toBe(true)
      expect(passos(), `um passo: ${JSON.stringify(mudanca)}`).toBe(antes + 1)
      expect(loja().editarZona(cidadeId, zonaId, mudanca), 'a mesma mudança de novo não gasta passo').toBe(false)
      expect(passos()).toBe(antes + 1)
    }
    expect(zona()).toMatchObject({ fazer: 'trabalha', lotacao: 3, ligada: false, senta, susto: { ligado: false, volta: 120 }, balanco: { ligado: true, forca: 1.4 } })

    // O arrasto do deslizante (a mesma chave) junta num passo só; o valor fora da faixa fica no limite.
    const antesDoArrasto = passos()
    loja().editarZona(cidadeId, zonaId, { balanco: { ligado: true, forca: 1.2 } }, `zona:${zonaId}:balanco`)
    loja().editarZona(cidadeId, zonaId, { balanco: { ligado: true, forca: 9 } }, `zona:${zonaId}:balanco`)
    expect(passos()).toBe(antesDoArrasto + 1)
    expect(zona().balanco).toEqual({ ligado: true, forca: 1.5 })
    expect(loja().editarZona(cidadeId, zonaId, { lotacao: 999.4 })).toBe(true)
    expect(zona().lotacao, 'a lotação inteira, no teto da área').toBe(200)

    // null tira o campo: volta ao de cada sala (e ao do uso, no fazer); o desfazer devolve a zona de antes.
    const cheia = zona()
    expect(loja().editarZona(cidadeId, zonaId, { fazer: null, lotacao: null, ligada: null, senta: null, susto: null, balanco: null })).toBe(true)
    expect(zona()).toEqual(nasceu)
    expect(loja().desfazerPopulacao()).toBe(true)
    expect(zona()).toBe(cheia)
  })

  it('o total da cidade fora da faixa fica em 10 ou 50.000, ao criar e ao mudar (a vila de 10 fica com 10)', () => {
    expect(cidade(criarCidade(10)).moradores, 'a vila pequena').toBe(10)
    const cidadeId = criarCidade(3)
    expect(cidade(cidadeId).moradores).toBe(10)
    expect(loja().mudarCidade(cidadeId, { moradores: 999_999 })).toBe(true)
    expect(cidade(cidadeId).moradores).toBe(50_000)
  })
})
