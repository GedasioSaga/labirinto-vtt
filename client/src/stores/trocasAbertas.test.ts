/**
 * A MOEDA AO FECHAR (27/12/2026): na campanha do Lobby a ficha vai ao disco
 * sozinha, em 1 s, e a cena só no Salvar. Aqui a mesa troca de tudo com a cena,
 * fecha sem salvar (ou cai) e volta: nenhuma moeda e nenhum item somem ou
 * nascem. O caminho é o do app: a store, o Lobby ligado (`iniciarNuvem`), a
 * abertura (`openMapFileFirst`) e o Salvar (`flush`), com o disco de mentira.
 *
 * Os três exemplos do cassino e do item no chão moram em
 * `lib/campanhaInteira.idaEVolta.test.ts`, que trava a publicação.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADVENTURE_VERSION } from '../lib/adventure'
import { disco } from '../lib/discoDeMentira.testkit'
import { exportAdventureFolder } from '../lib/mapExport'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { openMapFile, openMapFileFirst, saveAdventureToDisk } from '../lib/mapFileIO'
import { fichaComMochila } from '../lib/mochila/juncao'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { criarPasta, gravarRpgDaPasta, lerRpgDaPasta, moverMapa, mudarIndiceDasPastas, pastaAbertaDoArquivo } from '../lib/pastasDeMapas'
import { parseRecoveryCopy, serializeRecoveryCopy } from '../lib/recoveryCopy'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { ARQUIVO_DAS_TROCAS, trocasGuardadas } from '../lib/trocas/trocasNoDisco'
import { iniciarNuvem, pausarLobbyParaVoltar } from '../net/nuvem/nuvemNoApp'
import { hostPlayerChanges } from '../net/playerChanges'
import { comprarFichas, contaDaFicha } from '../regras/cassino/fichas'
import type { CarriedItem, MapData, Prop, Token } from '../types/map'
import { applyItemsInScene, personagensAtivos, useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { captureEditorWork, restoreRecoveryCopy } from './recoveryAutosave'
import { gravarPastaDoMapa } from './rpgDaPasta'
import { useSessionStore } from './sessionStore'
import { trocasDepoisDaCopia } from './trocasAbertas'

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => 'C:/appdata',
  join: async (...partes: string[]) => partes.join('/'),
  dirname: async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/')),
  sep: () => '/',
}))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({ ...(await importOriginal<typeof import('@tauri-apps/api/core')>()), invoke: async () => undefined }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: async () => null, open: async () => null }))
vi.mock('@tauri-apps/plugin-fs', async () => {
  const { disco: arquivos, pluginFsDeMentira } = await import('../lib/discoDeMentira.testkit')
  return {
    ...pluginFsDeMentira,
    // O disco de mentira só troca; a fila do Lobby acrescenta.
    writeTextFile: async (caminho: string, texto: string, opcoes?: { append?: boolean }) => {
      await pluginFsDeMentira.writeTextFile(caminho, opcoes?.append === true ? `${arquivos.textos.get(caminho) ?? ''}${texto}` : texto)
    },
  }
})

const PASTA_DA_FEIRA = 'C:/appdata/maps/adv_feira'
const CAMINHO = `${PASTA_DA_FEIRA}/map.json`
const DIARIO = `${PASTA_DA_FEIRA}/${ARQUIVO_DAS_TROCAS}`
const PASTA_EXPORTADA = 'D:/copia-da-feira'
/** O tempo do gravador leve (1 s no app), com folga para máquina ocupada. */
const ESPERA_DO_DISCO = { timeout: 10_000, interval: 50 }

const TOCHA: CarriedItem = { id: 'item_tocha', nome: 'Tocha', itemId: 'acervo_tocha', tipo: 'outros' }
const OUTRA_TOCHA: CarriedItem = { ...TOCHA, id: 'item_tocha2' }
const ERVA: CarriedItem = { id: 'item_erva', nome: 'Erva', itemId: 'acervo_erva', tipo: 'outros' }

const boneco = (id: string, name: string, characterId: string | null, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId, name, x, y: 320, size: 1, image: null, ...extra })
const movel = (id: string, x: number, extra: Partial<Prop>): Prop => ({ id, src: '', x, y: 128, width: 64, height: 64, linkedMapPath: null, ...extra })

/** A feira: a loja com 3 tochas, a horta com 2 ervas, o baú de 20 moedas, a Rosa (NPC com ficha) e a Dara (NPC sem). */
function feira(): MapData {
  return {
    ...createEmptyMap('map_feira', 'Feira', 1280, 960, 64),
    cassino: { modo: 'moedas' },
    pins: [{ ...buildPin('pin_loja', { x: 640, y: 320 }, 'exclamacao'), loja: [{ id: 'm_tocha', nome: 'Tocha', preco: '10', estoque: 3 }] }],
    props: [
      movel('o_bau', 128, { mobilia: 'bau', conteudo: { itens: [], moedas: 20, armadilha: null } }),
      movel('o_horta', 512, { mobilia: 'horta', colheita: { itens: [{ id: 'l_erva', item: { nome: 'Erva', itemId: 'acervo_erva', tipo: 'outros' }, quantidade: 2 }], vezes: 'uma', para: 'grupo', sai: 'tudo' } }),
    ],
    tokens: [boneco('t_kai', 'Kai', 'p_kai', 320, { moedas: 1200 }), boneco('t_rosa', 'Rosa', 'p_rosa', 384, { moedas: 10 }), boneco('t_dara', 'Dara', null, 448)],
  }
}

/** Grava a pasta, as fichas (Kai com 1.200 moedas, Rosa com 10) e a feira; devolve o id da pasta. */
async function montarAFeira(): Promise<string> {
  let pastaId = ''
  await mudarIndiceDasPastas((atual) => {
    const { indice, pasta } = criarPasta(atual, 'Feira')
    pastaId = pasta.id
    return moverMapa(indice, 'adv_feira', pasta.id)
  })
  const kai: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Kai'), id: 'p_kai', moedas: 1200 }
  const rosa: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Rosa'), id: 'p_rosa', moedas: 10 }
  await gravarRpgDaPasta(pastaId, { sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens: [kai, rosa], mochilaMigrada: 2 })
  const aventura = { version: ADVENTURE_VERSION, id: 'adv_feira', name: 'Feira', startSceneId: 's_feira', scenes: [{ id: 's_feira', name: 'Feira', file: 'map.json' }] }
  await saveAdventureToDisk(PASTA_DA_FEIRA, aventura, [{ file: 'map.json', map: feira() }])
  return pastaId
}

/** O Lobby da pasta ligado, sem rede: a campanha na lista e a base confirmada com as fichas de agora. */
async function ligarOLobby(pastaId: string): Promise<void> {
  const lido = await lerRpgDaPasta(pastaId)
  if (!lido.ok) throw new Error(lido.motivo)
  disco.textos.set('C:/appdata/nuvem/campanhas.json', JSON.stringify({ versao: 1, campanhas: [{ campanhaId: 'camp_feira', pastaId, nome: 'Feira' }] }))
  disco.textos.set('C:/appdata/nuvem/camp_feira/base.json', JSON.stringify({ rev: 1, fichas: lido.rpg.personagens.filter(({ tipo }) => tipo === 'jogador'), apagadas: [] }))
  await iniciarNuvem()
}

async function abrir(): Promise<void> {
  const aberto = await openMapFileFirst(CAMINHO, true)
  await useAdventureStore.getState().open(aberto, await pastaAbertaDoArquivo(aberto.path))
}

/** O app fecha (ou cai) sem salvar: some o que mora na memória, e o disco fica. */
function fechar(): void {
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('map_vazio', 'Vazio', 640, 640, 64))
  useSessionStore.getState().markSaved()
}

async function salvar(): Promise<void> {
  await useAdventureStore.getState().flush([])
  await gravarPastaDoMapa()
}

const mapa = (): MapData => useMapStore.getState().map
const fichaNaMesa = (id: string): Personagem => {
  const ficha = personagensAtivos(useAdventureStore.getState()).find((personagem) => personagem.id === id)
  if (ficha === undefined) throw new Error(`a ficha ${id} não está na mesa`)
  return ficha
}

/** Tudo o que troca de mão: as moedas de cada um, a mochila do Kai, o estoque, a horta e o baú. */
function naMesa() {
  const { pins, props, tokens } = mapa()
  const [kai, rosa] = [fichaNaMesa('p_kai').moedas ?? 0, fichaNaMesa('p_rosa').moedas ?? 0]
  const dara = tokens.find(({ id }) => id === 't_dara')?.moedas ?? 0
  return {
    moedas: { kai, rosa, dara, soma: kai + rosa + dara },
    mochila: (fichaNaMesa('p_kai').mochila ?? []).map(({ id }) => id),
    estoque: pins[0]?.loja?.[0]?.estoque,
    colhidas: props.find(({ id }) => id === 'o_horta')?.colheita?.feitas?.[0]?.levou[0]?.quantidade ?? 0,
    bau: props.find(({ id }) => id === 'o_bau')?.conteudo?.aberto === undefined ? 'fechado' : 'aberto',
  }
}

/** Uma sessão de compras, como a sala a grava: cada gesto muda a ficha e a cena juntas. */
function irAsCompras(): void {
  const kai = (mochila: CarriedItem[], moedas: number) => ({ mochilas: [{ tokenId: 't_kai', mochila }], bolsas: [{ tokenId: 't_kai', moedas }] })
  const daTocha = { pinId: 'pin_loja', itemId: 'm_tocha' }
  // Duas tochas a 10 e uma vendida de volta por 5: o estoque vai de 3 a 1 e volta a 2.
  applyItemsInScene({ ...kai([TOCHA], 1190), venda: daTocha })
  applyItemsInScene({ ...kai([TOCHA, OUTRA_TOCHA], 1180), venda: daTocha })
  applyItemsInScene({ ...kai([TOCHA], 1185), reposta: daTocha })
  applyItemsInScene({ mochilas: [{ tokenId: 't_kai', mochila: [TOCHA, ERVA] }], colhido: { propId: 'o_horta', de: 'grupo', quem: 'Kai', dia: 1, levou: [{ id: 'l_erva', quantidade: 1 }] } })
  const comOBau = fichaNaMesa('p_kai')
  hostPlayerChanges.applyObjetoAberto({
    propId: 'o_bau',
    por: 'Kai',
    em: 1,
    tokenId: 't_kai',
    efeito: null,
    personagem: fichaComMochila(comOBau, comOBau.mochila ?? [], (comOBau.moedas ?? 0) + 20),
    registro: { propId: 'o_bau', jogo: 'bau', titulo: 'Kai abriu o Baú', levou: 'Levou 20 moedas.', armadilha: 'Sem armadilha.', avisos: [], em: 1 },
  })
  applyItemsInScene({ mochilas: [], bolsas: [{ tokenId: 't_kai', moedas: 1200 }, { tokenId: 't_dara', moedas: 5 }] })
  applyItemsInScene({ mochilas: [], bolsas: [{ tokenId: 't_kai', moedas: 1195 }, { tokenId: 't_rosa', moedas: 15 }] })
}

const NA_ABERTURA = { moedas: { kai: 1200, rosa: 10, dara: 0, soma: 1210 }, mochila: [], estoque: 3, colhidas: 0, bau: 'fechado' }
/** 1.210 menos 20 das tochas, mais 5 da vendida de volta, mais 20 do baú: 1.215, na mão de alguém. */
const DEPOIS_DAS_COMPRAS = { moedas: { kai: 1195, rosa: 15, dara: 5, soma: 1215 }, mochila: ['item_tocha', 'item_erva'], estoque: 2, colhidas: 1, bau: 'aberto' }

/** A bolsa e a mochila do Kai como estão no `rpg.json`. */
async function kaiNoDisco(pastaId: string): Promise<unknown> {
  const lido = await lerRpgDaPasta(pastaId)
  const kai = lido.ok ? lido.rpg.personagens.find(({ id }) => id === 'p_kai') : undefined
  return [kai?.moedas ?? 0, kai?.mochila?.length ?? 0]
}

describe('a moeda ao fechar: a troca entre a ficha e a cena', () => {
  beforeEach(() => {
    disco.limpar()
    // A ponte do Lobby só existe com o Tauri.
    Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
    fechar()
  })
  afterEach(async () => {
    const pausa = await pausarLobbyParaVoltar()
    disco.limpar()
    await pausa.religar()
    Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
  })

  it('loja, lojista, horta, baú e pagamento a NPC com e sem ficha: fechar sem salvar guarda os dois lados; a mesma sessão sem o Lobby não grava nada', async () => {
    const pastaId = await montarAFeira()
    await abrir()
    expect(naMesa()).toEqual(NA_ABERTURA)
    const antes = new Map(disco.textos)
    irAsCompras()
    expect(naMesa()).toEqual(DEPOIS_DAS_COMPRAS)
    await trocasGuardadas()
    await new Promise((resolver) => setTimeout(resolver, 50))
    expect(new Map(disco.textos), 'sem o Lobby, nenhum arquivo nasce nem muda').toEqual(antes)
    fechar()

    await ligarOLobby(pastaId)
    await abrir()
    expect(naMesa(), 'sem o Lobby, a sessão que fecha sem salvar volta inteira ao último Salvar').toEqual(NA_ABERTURA)
    irAsCompras()
    await vi.waitFor(async () => expect(await kaiNoDisco(pastaId)).toEqual([1195, 2]), ESPERA_DO_DISCO)
    fechar()
    await abrir()
    expect(naMesa()).toEqual(DEPOIS_DAS_COMPRAS)
  })

  it('a cópia de recuperação feita antes da compra: Recuperar traz a compra e o trabalho dela; a aposta salva depois vence o diário', async () => {
    const pastaId = await montarAFeira()
    await abrir()
    await ligarOLobby(pastaId)
    const quem = { id: 't_kai', characterId: 'p_kai', name: 'Kai' }
    const noBalcao = () => [fichaNaMesa('p_kai').moedas ?? 0, contaDaFicha(mapa().cassino, quem).compradas ?? 0]
    useMapStore.getState().moveProp('o_bau', 900, 700)
    const copia = serializeRecoveryCopy(await captureEditorWork(() => CAMINHO, Date.now()))

    const compra = comprarFichas(mapa().cassino, contaDaFicha(mapa().cassino, quem), 1200, 5)
    if (compra === null) throw new Error('o balcão não trocou')
    applyItemsInScene({ mochilas: [], bolsas: [{ tokenId: 't_kai', moedas: compra.moedas }], cassino: { contas: [compra.conta] } })
    await vi.waitFor(async () => expect(await kaiNoDisco(pastaId)).toEqual([1195, 0]), ESPERA_DO_DISCO)
    fechar()

    const lida = parseRecoveryCopy(copia)
    if (lida === null) throw new Error('a cópia não abriu')
    await restoreRecoveryCopy(lida, openMapFile, pastaAbertaDoArquivo, trocasDepoisDaCopia)
    expect(noBalcao(), '1.195 moedas e 50 fichas, que valem as 1.200').toEqual([1195, 50])
    expect(mapa().props.find(({ id }) => id === 'o_bau')?.x, 'o trabalho da cópia volta').toBe(900)

    // Apostou e ficou com 10: só a cena mudou, e quem a guarda é o Salvar.
    applyItemsInScene({ mochilas: [], cassino: { contas: [{ ...compra.conta, compradas: 10 }] } })
    expect(disco.textos.has(DIARIO)).toBe(true)
    const { adventure } = useAdventureStore.getState()
    if (adventure === null) throw new Error('a feira não está aberta')
    await exportAdventureFolder({ adventure, dir: PASTA_DA_FEIRA, mapas: new Map([['s_feira', mapa()]]), tokens: [] }, PASTA_EXPORTADA)
    const exportada = await openMapFile(`${PASTA_EXPORTADA}/map.json`)
    expect(contaDaFicha(exportada.map.cassino, quem).compradas, 'a cópia exportada é a mesa de agora, sem o diário por cima').toBe(10)
    await salvar()
    expect(disco.textos.has(DIARIO), 'salvo, o diário some').toBe(false)
    fechar()
    await abrir()
    expect(noBalcao(), 'a compra de antes não volta por cima da aposta').toEqual([1195, 10])
  })
})
