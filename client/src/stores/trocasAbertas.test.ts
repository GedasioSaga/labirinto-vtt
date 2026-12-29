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
import { pinoDeItem } from '../lib/itemNoMapa'
import { exportAdventureFolder, importMapFolder } from '../lib/mapExport'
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
import { comprarFichas, contaDaFicha, venderFichas, type TrocaNoBalcao } from '../regras/cassino/fichas'
import type { CarriedItem, MapData, Pin, Prop, Token } from '../types/map'
import { applyItemsInScene, personagensAtivos, useAdventureStore } from './adventureStore'
import { useMapStore } from './mapStore'
import { captureEditorWork, restoreRecoveryCopy } from './recoveryAutosave'
import { gravarPastaDoMapa } from './rpgDaPasta'
import { useSessionStore } from './sessionStore'
import { useToastStore } from './toastStore'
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

const MAPAS = 'C:/appdata/maps'
/** A pasta tem o nome do mapa da raiz, como o app a cria: é o lugar em que o "Trocar o daqui" do Importar entra. */
const PASTA_DA_FEIRA = `${MAPAS}/map_feira`
const CAMINHO = `${PASTA_DA_FEIRA}/map.json`
const DIARIO = `${PASTA_DA_FEIRA}/${ARQUIVO_DAS_TROCAS}`
const PASTA_EXPORTADA = 'D:/copia-da-feira'
/** O tempo do gravador leve (1 s no app), com folga para máquina ocupada. */
const ESPERA_DO_DISCO = { timeout: 10_000, interval: 50 }

const TOCHA: CarriedItem = { id: 'item_tocha', nome: 'Tocha', itemId: 'acervo_tocha', tipo: 'outros' }
const OUTRA_TOCHA: CarriedItem = { ...TOCHA, id: 'item_tocha2' }
const ERVA: CarriedItem = { id: 'item_erva', nome: 'Erva', itemId: 'acervo_erva', tipo: 'outros' }
const ESPADA: CarriedItem = { id: 'item_espada', nome: 'Espada', itemId: 'acervo_espada', tipo: 'outros' }
const ESCUDO: CarriedItem = { id: 'item_escudo', nome: 'Escudo', itemId: 'acervo_escudo', tipo: 'outros' }
const POCAO: CarriedItem = { id: 'item_pocao', nome: 'Poção', itemId: 'acervo_pocao', tipo: 'outros' }

/** O item da mochila no chão, com o id da vaga, como o "Largar no chão" o põe. */
const noChao = ({ id, ...item }: CarriedItem): Pin => pinoDeItem(id, { x: 384, y: 384 }, item)

const boneco = (id: string, name: string, characterId: string | null, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId, name, x, y: 320, size: 1, image: null, ...extra })
const movel = (id: string, x: number, extra: Partial<Prop>): Prop => ({ id, src: '', x, y: 128, width: 64, height: 64, linkedMapPath: null, ...extra })

/** A feira: a loja com 3 tochas, a horta com 2 ervas, o baú de 20 moedas, a Poção no chão, a Rosa (NPC com ficha), a Dara (NPC sem) e a Bia, com 100 moedas e ainda sem ficha. */
function feira(): MapData {
  return {
    ...createEmptyMap('map_feira', 'Feira', 1280, 960, 64),
    cassino: { modo: 'moedas' },
    pins: [{ ...buildPin('pin_loja', { x: 640, y: 320 }, 'exclamacao'), loja: [{ id: 'm_tocha', nome: 'Tocha', preco: '10', estoque: 3 }] }, noChao(POCAO)],
    props: [
      movel('o_bau', 128, { mobilia: 'bau', conteudo: { itens: [], moedas: 20, armadilha: null } }),
      movel('o_horta', 512, { mobilia: 'horta', colheita: { itens: [{ id: 'l_erva', item: { nome: 'Erva', itemId: 'acervo_erva', tipo: 'outros' }, quantidade: 2 }], vezes: 'uma', para: 'grupo', sai: 'tudo' } }),
    ],
    tokens: [
      boneco('t_kai', 'Kai', 'p_kai', 320, { moedas: 1200 }),
      boneco('t_rosa', 'Rosa', 'p_rosa', 384, { moedas: 10, mochila: [ESPADA, ESCUDO] }),
      boneco('t_dara', 'Dara', null, 448),
      boneco('t_bia', 'Bia', null, 576, { moedas: 100 }),
    ],
  }
}

/** O beco ao lado, onde o Kai tem outro boneco. */
const beco = (): MapData => ({ ...createEmptyMap('map_beco', 'Beco', 1280, 960, 64), tokens: [boneco('t_kai_beco', 'Kai', 'p_kai', 320, { moedas: 1200 })] })

/** Grava a pasta, as fichas (Kai com 1.200 moedas; Rosa com 10, a Espada e o Escudo) e as duas cenas; devolve o id da pasta. */
async function montarAFeira(): Promise<string> {
  let pastaId = ''
  await mudarIndiceDasPastas((atual) => {
    const { indice, pasta } = criarPasta(atual, 'Feira')
    pastaId = pasta.id
    return moverMapa(indice, 'map_feira', pasta.id)
  })
  const kai: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Kai'), id: 'p_kai', moedas: 1200 }
  const rosa: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Rosa'), id: 'p_rosa', moedas: 10, mochila: [ESPADA, ESCUDO] }
  await gravarRpgDaPasta(pastaId, { sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens: [kai, rosa], mochilaMigrada: 2 })
  const scenes = [{ id: 's_feira', name: 'Feira', file: 'map.json' }, { id: 's_beco', name: 'Beco', file: 'scenes/s_beco/map.json' }]
  const aventura = { version: ADVENTURE_VERSION, id: 'adv_feira', name: 'Feira', startSceneId: 's_feira', scenes }
  await saveAdventureToDisk(PASTA_DA_FEIRA, aventura, [{ file: 'map.json', map: feira() }, { file: 'scenes/s_beco/map.json', map: beco() }])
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
const naLista = (id: string): Personagem | undefined => personagensAtivos(useAdventureStore.getState()).find((personagem) => personagem.id === id)
const fichaNaMesa = (id: string): Personagem => {
  const ficha = naLista(id)
  if (ficha === undefined) throw new Error(`a ficha ${id} não está na mesa`)
  return ficha
}
const bonecosDoBeco = (): Token[] => {
  const slot = useAdventureStore.getState().cache['s_beco']
  if (slot?.status !== 'ok') throw new Error('o beco não abriu')
  return slot.map.tokens
}

/** Tudo o que troca de mão: as moedas e os itens de cada um (a ficha e o boneco sem ficha, nas duas cenas), o chão, o estoque, a horta e o baú. */
function naMesa() {
  const { pins, props, tokens } = mapa()
  const guardam: Record<string, Pick<Token, 'mochila' | 'moedas'>[]> = { kai: [fichaNaMesa('p_kai')], rosa: [fichaNaMesa('p_rosa')], bia: [naLista('p_bia') ?? {}], teo: [naLista('p_teo') ?? {}], dara: [], nilo: [] }
  for (const [nome, lista] of Object.entries(guardam)) lista.push(...[...tokens, ...bonecosDoBeco()].filter(({ id, characterId }) => id === `t_${nome}` && characterId === null))
  const moedas = Object.fromEntries(Object.entries(guardam).map(([nome, lista]) => [nome, lista.reduce((soma, um) => soma + (um.moedas ?? 0), 0)]))
  const itens = Object.fromEntries(Object.entries(guardam).map(([nome, lista]) => [nome, lista.flatMap((um) => (um.mochila ?? []).map(({ id }) => id)).join(' ')]))
  return {
    moedas: { ...moedas, soma: Object.values(moedas).reduce((soma, umas) => soma + umas, 0) },
    itens,
    noChao: pins.filter(({ item }) => item !== undefined).map(({ id }) => id),
    daBia: tokens.find(({ id }) => id === 't_bia')?.characterId ?? null,
    noBeco: bonecosDoBeco().map(({ id }) => id),
    estoque: pins[0]?.loja?.[0]?.estoque,
    colhidas: props.find(({ id }) => id === 'o_horta')?.colheita?.feitas?.[0]?.levou[0]?.quantidade ?? 0,
    bau: props.find(({ id }) => id === 'o_bau')?.conteudo?.aberto === undefined ? 'fechado' : 'aberto',
  }
}

/** Uma sessão de compras, como a sala a grava: gestos entre o Kai, os NPCs e a cena, também os que não mexem em ficha de jogador nenhuma. */
function irAsCompras(): void {
  const kai = (mochila: CarriedItem[], moedas: number) => ({ mochilas: [{ tokenId: 't_kai', mochila }], bolsas: [{ tokenId: 't_kai', moedas }] })
  const pagar = (moedas: number, paraQuem: string, comQuanto: number) => applyItemsInScene({ mochilas: [], bolsas: [{ tokenId: 't_kai', moedas }, { tokenId: paraQuem, moedas: comQuanto }] })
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
  pagar(1200, 't_dara', 5)
  // A Rosa larga o Escudo, que fica no chão, e o Kai paga 5 a ela; depois ela larga a Espada, e o Kai a pega.
  applyItemsInScene({ addPin: noChao(ESCUDO), mochilas: [{ tokenId: 't_rosa', mochila: [ESPADA] }] })
  pagar(1195, 't_rosa', 15)
  applyItemsInScene({ addPin: noChao(ESPADA), mochilas: [{ tokenId: 't_rosa', mochila: [] }] })
  applyItemsInScene({ removePinId: ESPADA.id, mochilas: [{ tokenId: 't_kai', mochila: [TOCHA, ERVA, ESPADA] }] })
  // A Dara, sem ficha, pega a Poção do chão e a dá ao Kai.
  applyItemsInScene({ removePinId: POCAO.id, mochilas: [{ tokenId: 't_dara', mochila: [POCAO] }] })
  applyItemsInScene({ mochilas: [{ tokenId: 't_dara', mochila: [] }, { tokenId: 't_kai', mochila: [TOCHA, ERVA, ESPADA, POCAO] }] })
  // "Criar minha ficha": as 100 moedas do boneco da Bia entram na ficha nova.
  hostPlayerChanges.applyPersonagem({ personagem: { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Bia'), id: 'p_bia' }, ligarTokenId: 't_bia' })
  // O Nilo (sem ficha) e o Teo (NPC com ficha) nasceram depois do último Salvar; a Dara foi com as 5 moedas dela para o beco. O Kai paga 5 a cada um.
  hostPlayerChanges.applyPersonagem({ personagem: { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Teo'), id: 'p_teo' } })
  useMapStore.getState().addToken(boneco('t_nilo', 'Nilo', null, 640))
  useMapStore.getState().addToken(boneco('t_teo', 'Teo', 'p_teo', 704))
  pagar(1190, 't_nilo', 5)
  pagar(1185, 't_teo', 5)
  useAdventureStore.getState().transferToken('t_dara', 's_feira', 's_beco', 448, 320)
  applyItemsInScene({ sceneId: 's_beco', mochilas: [], bolsas: [{ tokenId: 't_kai_beco', moedas: 1180 }, { tokenId: 't_dara', moedas: 10 }] })
}

const NA_ABERTURA = {
  moedas: { kai: 1200, rosa: 10, bia: 100, dara: 0, nilo: 0, teo: 0, soma: 1310 },
  itens: { kai: '', rosa: 'item_espada item_escudo', bia: '', dara: '', nilo: '', teo: '' },
  noChao: ['item_pocao'],
  daBia: null,
  noBeco: ['t_kai_beco'],
  estoque: 3,
  colhidas: 0,
  bau: 'fechado',
}
/** 1.310 menos 20 das tochas, mais 5 da vendida de volta, mais 20 do baú: 1.315, na mão de alguém. Cada item num lugar só. */
const DEPOIS_DAS_COMPRAS = {
  moedas: { kai: 1180, rosa: 15, bia: 100, dara: 10, nilo: 5, teo: 5, soma: 1315 },
  itens: { kai: 'item_tocha item_erva item_espada item_pocao', rosa: '', bia: '', dara: '', nilo: '', teo: '' },
  noChao: ['item_escudo'],
  daBia: 'p_bia',
  noBeco: ['t_kai_beco', 't_dara'],
  estoque: 2,
  colhidas: 1,
  bau: 'aberto',
}

/** As moedas e quantos itens cada ficha de jogador tem no `rpg.json`. */
async function jogadoresNoDisco(pastaId: string): Promise<unknown> {
  const lido = await lerRpgDaPasta(pastaId)
  return lido.ok ? lido.rpg.personagens.filter(({ tipo }) => tipo === 'jogador').map(({ nome, moedas, mochila }) => [nome, moedas ?? 0, mochila?.length ?? 0]) : lido.motivo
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

  it('loja, horta, baú, o que o NPC larga e a jogadora pega, a ficha que nasce de um boneco com moedas e os NPCs que chegaram agora: fechar sem salvar guarda os dois lados; a mesma sessão sem o Lobby não grava nada', async () => {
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
    await vi.waitFor(async () => expect(await jogadoresNoDisco(pastaId)).toEqual([['Kai', 1180, 4], ['Bia', 100, 0]]), ESPERA_DO_DISCO)
    fechar()
    await abrir()
    expect(naMesa()).toEqual(DEPOIS_DAS_COMPRAS)
  })

  it('a cópia de recuperação feita antes da compra: Recuperar traz a compra e o trabalho dela; a aposta não volta atrás; o que se salva, se exporta ou se importa por cima vence o diário', async () => {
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
    await vi.waitFor(async () => expect(await jogadoresNoDisco(pastaId)).toEqual([['Kai', 1195, 0]]), ESPERA_DO_DISCO)
    fechar()

    const lida = parseRecoveryCopy(copia)
    if (lida === null) throw new Error('a cópia não abriu')
    await restoreRecoveryCopy(lida, openMapFile, pastaAbertaDoArquivo, trocasDepoisDaCopia)
    expect(noBalcao(), '1.195 moedas e 50 fichas, que valem as 1.200').toEqual([1195, 50])
    expect(mapa().props.find(({ id }) => id === 'o_bau')?.x, 'o trabalho da cópia volta').toBe(900)

    // Apostou e ficou com 10: só a cena mudou, e as 40 perdidas não voltam ao fechar.
    applyItemsInScene({ mochilas: [], cassino: { contas: [{ ...compra.conta, compradas: 10 }] } })
    await trocasGuardadas()
    fechar()
    await abrir()
    expect(noBalcao(), 'fechou sem salvar depois da aposta').toEqual([1195, 10])

    // O ajuste do mestre não é troca: o diário ainda tem a cotação da compra.
    useMapStore.getState().ajustarCassino({ cotacao: 20 })
    expect(disco.textos.has(DIARIO)).toBe(true)
    const { adventure } = useAdventureStore.getState()
    if (adventure === null) throw new Error('a feira não está aberta')
    await exportAdventureFolder({ adventure, dir: PASTA_DA_FEIRA, mapas: new Map([['s_feira', mapa()]]), tokens: [] }, PASTA_EXPORTADA)
    const exportada = await openMapFile(`${PASTA_EXPORTADA}/map.json`)
    expect(exportada.map.cassino?.cotacao, 'a cópia exportada é a mesa de agora, sem o diário por cima').toBe(20)
    await salvar()
    expect(disco.textos.has(DIARIO), 'salvo, o diário some').toBe(false)
    fechar()
    await abrir()
    expect([...noBalcao(), mapa().cassino?.cotacao], 'o que se salvou vence a compra de antes').toEqual([1195, 10, 20])

    // Mais uma compra sem salvar, e o mestre importa a pasta exportada por cima desta: o diário daqui não é dela.
    const outra = comprarFichas(mapa().cassino, contaDaFicha(mapa().cassino, quem), 1195, 1)
    if (outra === null) throw new Error('o balcão não trocou')
    applyItemsInScene({ mochilas: [], bolsas: [{ tokenId: 't_kai', moedas: outra.moedas }], cassino: { contas: [outra.conta] } })
    await trocasGuardadas()
    expect(disco.textos.has(DIARIO)).toBe(true)
    fechar()
    expect((await importMapFolder(PASTA_EXPORTADA, MAPAS)).path).toBe(CAMINHO)
    const importada = await openMapFile(CAMINHO)
    expect([contaDaFicha(importada.map.cassino, quem).compradas, importada.trocasPorSalvar], 'o mapa importado abre como veio').toEqual([10, undefined])
  })

  it('a cena nova, nunca salva: a primeira compra a leva ao disco, com quem veio de outra cena; descartar não perde moeda, não dobra item, e o resto do mapa espera o Salvar', async () => {
    const pastaId = await montarAFeira()
    await abrir()
    await ligarOLobby(pastaId)
    useToastStore.setState({ toasts: [] })
    const bonecoDe = (id: string) => ({ id, characterId: 'p_kai', name: 'Kai' })
    /** Uma cena nova, aberta, com um cassino e um boneco do Kai. */
    const cenaNova = (nome: string, kai: string): string => {
      const id = useAdventureStore.getState().createScene(nome, null)
      useMapStore.getState().ajustarCassino({ modo: 'moedas', cotacao: 10 })
      useMapStore.getState().addToken(boneco(kai, 'Kai', 'p_kai', 320))
      return id
    }
    const noBalcao = (kai: string, troca: TrocaNoBalcao | null) => {
      if (troca === null) throw new Error('o balcão não trocou')
      applyItemsInScene({ mochilas: [], bolsas: [{ tokenId: kai, moedas: troca.moedas }], cassino: { contas: [troca.conta] } })
    }
    const moedasDoKai = () => fichaNaMesa('p_kai').moedas ?? 0
    const fichasDoKai = (kai: string) => contaDaFicha(mapa().cassino, bonecoDe(kai)).compradas ?? 0
    const bonecosDa = (sceneId: string): string[] => {
      const { activeSceneId, cache } = useAdventureStore.getState()
      const slot = cache[sceneId]
      const tokens = sceneId === activeSceneId ? mapa().tokens : slot?.status === 'ok' ? slot.map.tokens : []
      return tokens.map(({ id }) => id)
    }

    // O baú muda de lugar na feira, a Dara vai para o porão novo, e lá o Kai compra 5 moedas de fichas.
    useMapStore.getState().moveProp('o_bau', 900, 700)
    const porao = cenaNova('Porão', 't_kai_porao')
    useAdventureStore.getState().transferToken('t_dara', 's_feira', porao, 448, 320)
    noBalcao('t_kai_porao', comprarFichas(mapa().cassino, contaDaFicha(mapa().cassino, bonecoDe('t_kai_porao')), 1200, 5))
    await trocasGuardadas()
    await vi.waitFor(async () => expect(await jogadoresNoDisco(pastaId)).toEqual([['Kai', 1195, 0]]), ESPERA_DO_DISCO)
    expect(useToastStore.getState().toasts.map(({ text }) => text)).toEqual(['A cena "Porão" foi guardada, porque a mesa já comprou ou pegou algo nela. O resto do mapa ainda espera o Salvar.'])
    fechar()

    await abrir()
    expect(mapa().props.find(({ id }) => id === 'o_bau')?.x, 'o resto do mapa volta ao último Salvar').toBe(128)
    useAdventureStore.getState().switchScene(porao)
    expect([moedasDoKai(), fichasDoKai('t_kai_porao')], 'comprou 5 e descartou').toEqual([1195, 50])
    expect([bonecosDa(porao), bonecosDa('s_feira').includes('t_dara')], 'a Dara está numa cena só').toEqual([['t_kai_porao', 't_dara'], false])

    // Vende as 50 de volta; noutra cena nova compra 5, vende tudo e larga a Poção que pegou na feira.
    noBalcao('t_kai_porao', venderFichas(mapa().cassino, contaDaFicha(mapa().cassino, bonecoDe('t_kai_porao')), 1195, 5))
    applyItemsInScene({ sceneId: 's_feira', removePinId: POCAO.id, mochilas: [{ tokenId: 't_kai', mochila: [POCAO] }] })
    const sotao = cenaNova('Sótão', 't_kai_sotao')
    noBalcao('t_kai_sotao', comprarFichas(mapa().cassino, contaDaFicha(mapa().cassino, bonecoDe('t_kai_sotao')), 1200, 5))
    noBalcao('t_kai_sotao', venderFichas(mapa().cassino, contaDaFicha(mapa().cassino, bonecoDe('t_kai_sotao')), 1195, 5))
    applyItemsInScene({ addPin: noChao(POCAO), mochilas: [{ tokenId: 't_kai_sotao', mochila: [] }] })
    await trocasGuardadas()
    await vi.waitFor(async () => expect(await jogadoresNoDisco(pastaId)).toEqual([['Kai', 1200, 0]]), ESPERA_DO_DISCO)
    fechar()

    await abrir()
    const pocoesNaFeira = mapa().pins.filter(({ id }) => id === POCAO.id).length
    useAdventureStore.getState().switchScene(sotao)
    expect([moedasDoKai(), fichasDoKai('t_kai_sotao')], 'comprou, vendeu tudo e descartou').toEqual([1200, 0])
    expect([pocoesNaFeira, mapa().pins.filter(({ id }) => id === POCAO.id).length, fichaNaMesa('p_kai').mochila?.length ?? 0], 'uma Poção só, no chão do sótão').toEqual([0, 1, 0])
  })
})
