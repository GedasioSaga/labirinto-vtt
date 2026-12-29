/**
 * EDITAR E EXCLUIR UMA CONDIÇÃO CRIADA VALE PARA TODAS AS CENAS da aventura
 * aberta, e não só para a que está na tela. A cena que não abriu não é
 * alcançada: ela é contada, para o aviso dizer. Dados inventados.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ALVO_DA_REACAO } from '../lib/batalha/combate'
import { ATRIBUTO_DA_CA } from '../lib/condicoes/traducao'
import type { CondicaoPropria, Token } from '../types/map'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => {
    throw new Error('sem disco neste teste')
  }),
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

const { alcanceDaCondicao, atualizarSelosEmCampo, lembrarVersaoDeAntes, selosComARegraDeAntes, tirarCondicaoDeTodasAsCenas, trocarCondicaoEmTodasAsCenas } = await import('./condicoesNasCenas')
const { useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { useSessionStore } = await import('./sessionStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useBatalhaStore } = await import('./batalhaStore')
const { useCondicoesPropriasStore } = await import('./condicoesPropriasStore')
const { registroParaJogador } = await import('../lib/batalha/registro')

const QUEIMANDO: CondicaoPropria = { id: 'cond_queimando', nome: 'Queimando', cor: '#ff8a5c', simbolo: 'chama' }
const EM_BRASA: CondicaoPropria = { id: 'cond_queimando', nome: 'Em brasa', cor: '#7fb8f0', simbolo: 'chama', texto: '🔥' }
const MARCADO: CondicaoPropria = { id: 'cond_marcado', nome: 'Marcado', cor: '#7fb8f0', simbolo: 'alvo', texto: 'M' }

function ficha(id: string, condicoesProprias: CondicaoPropria[]): Token {
  return { id, characterId: null, name: id, x: 64, y: 64, size: 1, image: null, condicoesProprias }
}

/** As condições criadas de cada ficha de uma cena de fundo que abriu. */
function condicoesNoFundo(cenaId: string): Record<string, CondicaoPropria[] | undefined> {
  const slot = useAdventureStore.getState().cache[cenaId]
  if (slot === undefined || slot.status !== 'ok') throw new Error(`a cena ${cenaId} não está aberta no fundo`)
  return Object.fromEntries(slot.map.tokens.map((token) => [token.id, token.condicoesProprias]))
}

function condicoesNaAberta(): Record<string, CondicaoPropria[] | undefined> {
  return Object.fromEntries(useMapStore.getState().map.tokens.map((token) => [token.id, token.condicoesProprias]))
}

/** O Vale (com o Grog queimando) vai para o fundo; a Cripta nasce aberta, com a Lia queimando e marcada. Devolve os ids. */
function valeNoFundoECriptaAberta(): { vale: string; cripta: string } {
  useMapStore.getState().addToken(ficha('grog', [QUEIMANDO]))
  const cripta = useAdventureStore.getState().createScene('Cripta', null)
  const vale = useAdventureStore.getState().adventure?.scenes[0]?.id ?? ''
  useMapStore.getState().addToken(ficha('lia', [QUEIMANDO, MARCADO]))
  return { vale, cripta }
}

beforeEach(() => {
  useBatalhaStore.setState({ cenas: {} })
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('map_raiz', 'Vale', 30, 20, 64))
  useSessionStore.getState().markSaved()
})

describe('condição criada em todas as cenas', () => {
  it('editar troca o nome, a cor e o símbolo nas fichas da cena aberta E da cena de fundo, que fica marcada para o Salvar', () => {
    const { vale } = valeNoFundoECriptaAberta()
    expect(alcanceDaCondicao(QUEIMANDO.id)).toEqual({ fichas: 2, cenas: 2, cenasFechadas: 0 })

    trocarCondicaoEmTodasAsCenas(EM_BRASA)

    expect(condicoesNaAberta()).toEqual({ lia: [EM_BRASA, MARCADO] })
    expect(condicoesNoFundo(vale)).toEqual({ grog: [EM_BRASA] })
    expect(useAdventureStore.getState().dirty[vale]).toBe(true)
    // A condição continua nas mesmas fichas: editar não tira nem põe marca.
    expect(alcanceDaCondicao(QUEIMANDO.id)).toEqual({ fichas: 2, cenas: 2, cenasFechadas: 0 })
  })

  it('excluir tira a marca de todas as cenas que abriram; a cena que não abriu é contada e fica como está', () => {
    const { vale } = valeNoFundoECriptaAberta()
    const porao = useAdventureStore.getState().createScene('Porão', null)
    // O Porão está aberto agora, sem fichas; a Cripta foi para o fundo e o arquivo dela sumiu.
    const cripta = useAdventureStore.getState().adventure?.scenes.find((cena) => cena.name === 'Cripta')?.id ?? ''
    const { cache } = useAdventureStore.getState()
    useAdventureStore.setState({ cache: { ...cache, [cripta]: { status: 'indisponivel', reason: 'arquivo não existe' } } })
    expect(useAdventureStore.getState().activeSceneId).toBe(porao)
    expect(alcanceDaCondicao(QUEIMANDO.id)).toEqual({ fichas: 1, cenas: 1, cenasFechadas: 1 })

    tirarCondicaoDeTodasAsCenas(QUEIMANDO.id)

    expect(condicoesNoFundo(vale).grog ?? []).toEqual([])
    expect(useAdventureStore.getState().dirty[vale]).toBe(true)
    expect(useAdventureStore.getState().cache[cripta]).toEqual({ status: 'indisponivel', reason: 'arquivo não existe' })
    expect(alcanceDaCondicao(QUEIMANDO.id)).toEqual({ fichas: 0, cenas: 0, cenasFechadas: 1 })
  })

  it('B36: a condição editada no meio da luta vale para os próximos selos; "Atualizar" troca a regra dos que já estão em campo, e o Desfazer da linha a devolve', () => {
    const LUTA = 'cena_da_luta'
    const travado = (tira: number, itens: { naoReage?: true; naoTecnica?: true }): CondicaoPropria => ({ id: 'cond_travado', nome: 'Travado', cor: '#7fb8f0', simbolo: 'alvo', tipo: 'negativa', pecas: [{ tipo: 'atributo', atr: ATRIBUTO_DA_CA, faz: 'tira', v: tira, conta: 'fixo', ritmo: 'umaVez' }, { tipo: 'bloqueio', itens }], prazo: { modo: 'turnos', n: 3, teto: 5, deNovo: 'renova' }, saidas: [] })
    const [antes, agora] = [travado(5, { naoReage: true }), travado(10, { naoTecnica: true })]
    const loja = useBatalhaStore.getState
    const emCampo = () => Object.fromEntries((loja().cenas[LUTA]?.turnos.selos ?? []).map(({ tokenId, turnos, mods, regras }) => [tokenId, [turnos, mods?.[0]?.delta, regras?.bloqueios]]))
    const pessoas = ['lia', 'grog', 'caio']
    loja().ligar(LUTA, {}, { combatentes: pessoas.map((quem) => ({ id: `carta_${quem}`, tokenId: quem, personagemId: null, nome: quem })), regras: null, desempate: 'd20' })
    useCondicoesPropriasStore.getState().salvar(antes)
    for (const quem of ['lia', 'grog']) loja().porSelo(LUTA, quem, { nome: 'Travado', turnos: 3 })
    // O Grog: o mestre mudou o número e os turnos à mão.
    loja().editarSelo(LUTA, loja().cenas[LUTA]?.turnos.selos?.find((selo) => selo.tokenId === 'grog')?.id ?? '', { nome: 'Travado', turnos: 5, mods: [{ alvo: ALVO_DA_REACAO, delta: -7 }] })

    useCondicoesPropriasStore.getState().salvar(agora)
    lembrarVersaoDeAntes(antes)
    loja().porSelo(LUTA, 'caio', { nome: 'Travado', turnos: 3 })
    const deAntes = { lia: [3, -5, ['naoReage']], grog: [5, -7, ['naoReage']], caio: [3, -10, ['naoTecnica']] }
    expect([emCampo(), selosComARegraDeAntes(agora)]).toEqual([deAntes, 2])

    expect(atualizarSelosEmCampo(agora)).toBe(2)
    expect([emCampo(), selosComARegraDeAntes(agora)]).toEqual([{ lia: [3, -10, ['naoTecnica']], grog: [5, -7, ['naoTecnica']], caio: deAntes.caio }, 0])
    const registro = loja().cenas[LUTA]?.registro ?? []
    const linha = registro.at(-1)
    expect(linha?.texto).toBe('Mestre atualizou Travado em lia e grog: vale a regra nova')
    const dela = registroParaJogador(registro, { playerId: 'jog_bia', minhaVez: true, tokensNoRecorte: new Set(pessoas), personagensVisiveis: new Set(), npcs: new Set() })
    expect(dela.map(({ id }) => id)).toEqual(registro.slice(0, -1).map(({ id }) => id))

    expect(loja().desfazer(LUTA, linha?.id ?? '', { tipo: 'mestre' })).toBe(true)
    expect([emCampo(), selosComARegraDeAntes(agora)]).toEqual([deAntes, 2])
  })

  it('B36: a condição que pega de novo depois da edição soma a pilha com a regra que o selo já tinha, e só o "Atualizar" leva o selo inteiro à regra nova', () => {
    const LUTA = 'cena_da_pilha'
    const corroido = (tira: number): CondicaoPropria => ({ id: 'cond_corroido', nome: 'Corroído', cor: '#7fb8f0', simbolo: 'alvo', tipo: 'negativa', pecas: [{ tipo: 'atributo', atr: ATRIBUTO_DA_CA, faz: 'tira', v: tira, conta: 'fixo', ritmo: 'umaVez' }, { tipo: 'vez', quando: 'comeco', faz: 'tira', v: tira, conta: 'fixo', recurso: 'vida' }], prazo: { modo: 'turnos', n: 3, teto: 5, deNovo: 'pilha' }, saidas: [] })
    const [antes, agora] = [corroido(5), corroido(10)]
    const loja = useBatalhaStore.getState
    const emCampo = () => (loja().cenas[LUTA]?.turnos.selos ?? []).map(({ pilhas, mods, regras }) => [pilhas ?? 1, mods?.[0]?.delta, regras?.vez?.[0]?.v])
    loja().ligar(LUTA, {}, { combatentes: [{ id: 'carta_goblin', tokenId: 'goblin', personagemId: null, nome: 'goblin' }], regras: null, desempate: 'd20' })
    const pegar = () => loja().porSelo(LUTA, 'goblin', { nome: 'Corroído', turnos: 3 })
    useCondicoesPropriasStore.getState().salvar(antes)
    pegar()
    useCondicoesPropriasStore.getState().salvar(agora)
    lembrarVersaoDeAntes(antes)
    pegar()
    expect([emCampo(), selosComARegraDeAntes(agora)]).toEqual([[[2, -10, 10]], 1])

    atualizarSelosEmCampo(agora)
    expect([emCampo(), selosComARegraDeAntes(agora)]).toEqual([[[2, -20, 20]], 0])
    pegar()
    expect(emCampo()).toEqual([[3, -30, 30]])

    // Na que só recomeça o prazo, o golpe novo traz a vida por vez dele; o resto do selo não fica preso na regra de antes.
    const sangrado = (tira: number): CondicaoPropria => ({ ...corroido(tira), id: 'cond_sangrado', nome: 'Sangrado', pecas: [{ tipo: 'atributo', atr: ATRIBUTO_DA_CA, faz: 'tira', v: tira, conta: 'fixo', ritmo: 'umaVez' }, { tipo: 'vez', quando: 'comeco', faz: 'tira', v: tira, conta: 'fixo', recurso: 'vida', direto: true }], prazo: { modo: 'turnos', n: 3, deNovo: 'renova' } })
    const doSangrado = () => (loja().cenas[LUTA]?.turnos.selos ?? []).flatMap(({ nome, mods, porVez }) => (nome === 'Sangrado' ? [[mods?.[0]?.delta, porVez]] : []))
    const sangrar = () => loja().porSelo(LUTA, 'goblin', { nome: 'Sangrado', turnos: 3 })
    useCondicoesPropriasStore.getState().salvar(sangrado(5))
    sangrar()
    useCondicoesPropriasStore.getState().salvar(sangrado(10))
    lembrarVersaoDeAntes(sangrado(5))
    sangrar()
    expect([doSangrado(), atualizarSelosEmCampo(sangrado(10)), doSangrado()]).toEqual([[[-5, 10]], 1, [[-10, 10]]])
  })
})
