/**
 * A CAMPANHA INTEIRA, IDA E VOLTA (docs/planos/arrumacao-2026-12/PLANO.md, Fase 0, item 2).
 *
 * Monta uma campanha completa, joga um pouco, grava pelo caminho do Salvar do
 * app, "fecha" (zera as stores e o estado em memória; o disco falso e o
 * localStorage ficam), "reabre" pelo caminho de abrir do app e compara campo a
 * campo com o que foi gravado. Fica dentro do `scripts/publicar-versao.cjs`
 * como trava: vermelho = não publica.
 *
 * Nada da gravação é refeito aqui: o Salvar é o `flush` da aventura mais o
 * `gravarPastaDoMapa` (o `persistMap` do App.tsx); a abertura é a do
 * `openMapFileWithFolder` (as conversões de abertura, `openMapFileFirst`,
 * `pastaAbertaDoArquivo` e `useAdventureStore.open`); a batalha salva é ligada
 * com as mesmas peças do App; as cutscenes passam pelas funções de gravar e
 * ler delas; a mesa (donos, explorado, notas) pelas que a ponte da sala chama
 * (`stores/mesaDaSalaNoApp.ts`), e volta pelo `adventure.json` (Fase 2, item 3).
 *
 * VOLTAR NO TEMPO (0.6.40): todo arquivo gravado aqui tem de estar classificado
 * no `escopo.json` dos pontos (pasta nova sem classificar reprova), e guardar,
 * estragar, devolver e reabrir dá a mesma campanha. A cópia e a troca dos arquivos
 * são do Rust, com os testes dele; aqui é o dado que se confere.
 *
 * `TRAVA_SIMULAR_FALHA=1` faz o teste falhar de propósito: é como o script de
 * publicação prova que a trava recusa.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { AutomacaoDoAcionavel, CarriedItem, EfeitoDaAutomacao, MapData, Prop, Token } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { novoDesafio } from './desafios'
import { alternarPreparoNestePc, preparoLigado } from './preparo/chave'
import { verbeteNovo } from './preparo/enciclopedia'
import { acontecidosDoFluxo, alternarPasso, comCaixa, comCaixaMudada, comSeta, fluxoDaSessao, noJogo } from './preparo/fluxo'
import { dadosDaSessao } from './preparo/sessoes'
import type { CaixaDoFluxo, Fluxo } from './preparo/tipos'
import { levarAoTempo, tirarDoTempo } from '../preludio/estado/acontecidosDoFluxo'
import { andarNoHistorico, mudarFluxo } from '../preludio/estado/fluxo'
import { usePreludio } from '../preludio/estado/preludio'
import { frascoDoPreparo } from '../regras/alquimia/preparo'
import type { AlquimiaDoGrupo } from '../regras/alquimia/grupo'
import { itemEscondido } from '../regras/itemEscondido'
import { receitaPeloId } from '../regras/alquimia/tabela'
import { ADVENTURE_VERSION, parseAdventure, sceneFileFor, serializeAdventure, type Adventure } from './adventure'
import { AJUSTES_PADRAO, type ArranjoSalvo } from '../regras/interior/meusArranjos'
import { deleteMap, saveAdventureToDisk, openMapFileFirst } from './mapFileIO'
import { createEmptyMap } from './mapFactory'
import { comVisualNovo } from './mapaNovo'
import { deserializeMap, serializeMap } from './mapFile'
import { criarMovel } from './mobilia'
import { novoPersonagem, type Personagem } from './personagem'
import { SISTEMA_ONE_PIECE } from './sistemaOnePiece'
import { criarPasta, gravarRpgDaPasta, lerRpgDaPasta, moverMapa, mudarIndiceDasPastas, pastaAbertaDoArquivo, rpgDe } from './pastasDeMapas'
import { createExploration, decodeExploration, encodeExploration, isPointExplored, markRings } from './exploration'
import {
  SAVED_EXPLORATION_VERSION,
  SAVED_MY_NOTES_VERSION,
  SAVED_TABLE_VERSION,
  savedExplorationKey,
  savedMyNotesKey,
  savedTableKey,
  type SavedExploration,
  type SavedMyNotes,
  type SavedTable,
} from './savedTable'
import { gravarDonosDaMesa, gravarExploradoDaMesa, gravarNotasDaMesa, lerDonosDaMesa, lerExploradoDaMesa, lerNotasDaMesa, portasDaMesaGuardada } from '../stores/mesaDaSalaNoApp'
import { combatentesIniciais } from './batalha/turnos'
import { ARQUIVO_DA_BATALHA_SALVA } from './batalha/batalhaSalva'
import { apagarBatalhaSalva, gravarBatalhaSalva, lerBatalhaSalva } from './batalha/batalhaSalvaNoDisco'
import { hasUnsavedWork, personagensAtivos, applyItemsInScene, useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { useVisualNovoSempre } from '../stores/visualNovoSempreStore'
import { useCronometroStore } from '../stores/cronometroStore'
import { subscribeToDirtyFlag, useSessionStore } from '../stores/sessionStore'
import { gravarPastaDoMapa } from '../stores/rpgDaPasta'
import { useCutscenesStore, type Cutscene } from '../stores/cutscenesStore'
import { useBatalhaStore } from '../stores/batalhaStore'
import { mesaDaAventura } from '../stores/mesaDaAventura'
import {
  assinarLugarDaAventura,
  assinarTudoSalvo,
  iniciarBatalhaSalva,
  lugarDaAventura,
  tudoSalvoNoApp,
  type BatalhaSalvaNaMesa,
  type OfertaDaBatalhaSalva,
} from '../stores/batalhaSalvaNaMesa'
import { migrarMochilaAoAbrir } from '../net/nuvem/migracaoDaMochila'
import { conferirMochilaAoAbrir } from '../net/nuvem/mochilaPendenteNoApp'
import { marcaDaBase } from '../net/nuvem/emissor'
import { iniciarNuvem, pausarLobbyParaVoltar } from '../net/nuvem/nuvemNoApp'
import { comprarFichas, contaDaFicha, COTACAO, venderFichas } from '../regras/cassino/fichas'
import { acharItemNoMapa, pegarItemChange, pinoDeItem } from './itemNoMapa'
import { converterItensAoAbrir } from '../stores/conversaoDosItens'
import { guardarCopiaDasHabilidadesAoAbrir } from '../stores/conversaoDasHabilidades'
import { guardarCopiaDasCondicoesAoAbrir } from '../stores/conversaoDasCondicoes'
import { parseRecoveryCopy, serializeRecoveryCopy } from './recoveryCopy'
import { captureEditorWork, restoreRecoveryCopy } from '../stores/recoveryAutosave'
import { gravarBiblioteca, lerBiblioteca } from '../documentos/biblioteca'
import { gravarConjuntos, lerConjuntos } from '../conjuntos/conjuntosSalvos'
import { gravarModelos, lerModelos } from '../loja/modelos/modelosSalvos'
import { createHostBridge } from '../net/hostBridge'
import { gravarMeusPuzzles } from '../puzzles/meusPuzzles'
import { acervoVazio, gravarAcervoDeItens } from './acervoDeItens'
import { bibliotecaDeRegrasVazia } from './batalha/regrasDoCampo'
import { gravarBibliotecaDeRegras } from './batalha/regrasDoCampoNoDisco'
import { gravarSistema } from './bibliotecaDeSistemas'
import { createTauriChatStore } from './chatStore'
import { lerCondicoesDaPasta, mudarCondicoesDaPasta } from './condicoesNoDisco'
import { mudarEtiquetasDaPasta } from './etiquetasNoDisco'
import { gravarTentativasNoDisco } from './fechaduras/tentativasNoDisco'
import { gravarCatalogo } from './livros/catalogoNoDisco'
import { classificar, quemAbreAPastaDoApp, type Classe } from './pontos/escopo.fixture'
import { bibliotecaDeSonsVazia } from './sons/biblioteca'
import { gravarBibliotecaGlobal } from './sons/bibliotecaNoDisco'
import { anotarAventurasMigradas } from './sons/migracaoDosSons'
import { criarPastaNoAcervo } from './tokenLibrary'
import { gasEm, gravarBits } from '../regras/gas'
import { definirPredioDaSala } from './fabricaDoMapa/predios'
import type { EfeitosDosPredios, PredioDaSala } from '../types/mapa/predios'
import type { EnfeitesDaFesta, PopulacaoDaCampanha } from '../types/populacao'
import { manchaDasCasas } from '../regras/populacao/rua/mancha'
import { lembrancas, pessoaDoCenso } from '../regras/populacao/censo'
import type { HostDiceRoll } from './dice'
import {
  ANTIGA,
  CONDICAO_NA_FICHA,
  CONJUNTO,
  DOCUMENTO_COM_PDF,
  FALA_DO_NARRADOR,
  FALA_DO_NPC,
  FAROL,
  FRASES_DO_ECO,
  NOME_DA_ATMOSFERA_GUARDADA,
  HEROINA,
  MUNDO,
  NOME_DA_LINHA,
  NOME_DA_ESTACAO,
  NOME_DA_ESTACAO_OCULTA,
  NOME_DO_BAIRRO,
  NOME_DO_TREM,
  NOME_DA_NUVEM,
  NOME_DO_OLHO,
  PORTA_SECRETA,
  SEGREDOS_DO_CONSTRUTOR,
  TORRE,
  VASO_DA_ESCONDIDA,
  VILA_NOVA,
  aventuraDoVisualNovo,
  aventuraTorta,
  aventuraTortaAberta,
  cenaDaTorre,
  cenaDaVilaNova,
  cenaDoFarol,
  cenaDoMundo,
  cenaTorta,
  cenaTortaAberta,
  cenasDoVisualNovo,
} from './__fixtures__/campanhaDoVisualNovo'
import { AVENTURA_DO_CASSINO, BALCAO_DO_SALAO, CARRO_NO_SALAO, FICHAS_COM_FESTA, FICHAS_DO_SALAO, KENO_DO_SALAO, PLACA_DA_ESQUINA, salaoComBingo, salaoComKeno, salaoComPachinko, salaoComPartesDaFesta, salaoComTudo, salaoDeAntes, salaoDoCassino } from './__fixtures__/campanhaDoCassino'
import { AVENTURA_DO_NAVIO, CARRO_NO_CAIS, CARROCA, GRUMETE, PILOTO, NAVIO, PASSAGEIRA, PORTO_DO_NAVIO, TABERNA_QUE_JA_EXISTE, portoDoNavio, tabernaSobreRodas, TIMAO } from './__fixtures__/campanhaDoVeiculo'
import { veiculoNoPainel } from '../stores/aventura/fatiaDoMapaDeDentro'

/**
 * O disco em memória no lugar do `@tauri-apps/plugin-fs`: texto, binário e
 * pastas, com o que o app usa de cada operação. "Fechar o app" não o apaga.
 */
const disco = vi.hoisted(() => {
  const textos = new Map<string, string>()
  const binarios = new Map<string, Uint8Array<ArrayBuffer>>()
  const pastas = new Set<string>()
  /** Todo arquivo que o app já gravou, mesmo o que saiu depois: é o que o `escopo.json` dos pontos tem de classificar. */
  const gravados = new Set<string>()
  const chaves = (): string[] => [...textos.keys(), ...binarios.keys(), ...pastas]
  const existe = (caminho: string): boolean => textos.has(caminho) || binarios.has(caminho) || pastas.has(caminho) || chaves().some((chave) => chave.startsWith(`${caminho}/`))
  const naoExiste = (caminho: string): Error => new Error(`arquivo não existe: ${caminho}`)
  /** Os filhos diretos de `caminho`, como o `readDir` do plugin devolve. */
  const filhos = (caminho: string): { name: string; isDirectory: boolean; isFile: boolean; isSymlink: boolean }[] => {
    const prefixo = `${caminho}/`
    const nomes = new Map<string, boolean>()
    for (const chave of chaves()) {
      if (!chave.startsWith(prefixo)) continue
      const resto = chave.slice(prefixo.length)
      const [nome, ...mais] = resto.split('/')
      const pasta = mais.length > 0 || pastas.has(chave)
      nomes.set(nome, (nomes.get(nome) ?? false) || pasta)
    }
    return [...nomes].map(([name, isDirectory]) => ({ name, isDirectory, isFile: !isDirectory, isSymlink: false }))
  }
  const apagar = (caminho: string): void => {
    textos.delete(caminho)
    binarios.delete(caminho)
    pastas.delete(caminho)
    for (const chave of chaves()) {
      if (!chave.startsWith(`${caminho}/`)) continue
      textos.delete(chave)
      binarios.delete(chave)
      pastas.delete(chave)
    }
  }
  /** A lixeira dos pontos: a pasta do mapa apagado, com tudo dentro, até um ponto pedir de volta. */
  const lixeira = { textos: new Map<string, string>(), binarios: new Map<string, Uint8Array<ArrayBuffer>>() }
  const porNaLixeira = (caminho: string): void => {
    for (const [chave, texto] of textos) if (chave.startsWith(`${caminho}/`)) lixeira.textos.set(chave, texto)
    for (const [chave, dados] of binarios) if (chave.startsWith(`${caminho}/`)) lixeira.binarios.set(chave, dados)
    apagar(caminho)
  }
  return { textos, binarios, pastas, gravados, lixeira, existe, naoExiste, filhos, apagar, porNaLixeira }
})

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => 'C:/appdata',
  join: async (...partes: string[]) => partes.join('/'),
  dirname: async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/')),
  sep: () => '/',
}))

// As cutscenes só leem e gravam o disco dentro do app (`isTauri`).
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => true,
  invoke: async (comando: string, args: { caminho: string }) => {
    if (comando === 'pontos_por_na_lixeira') disco.porNaLixeira(`C:/appdata/${args.caminho}`)
  },
}))

vi.mock('@tauri-apps/plugin-dialog', () => ({ save: async () => null, open: async () => null }))

vi.mock('@tauri-apps/plugin-fs', () => ({
  exists: async (caminho: string) => disco.existe(caminho),
  mkdir: async (caminho: string) => {
    disco.pastas.add(caminho)
  },
  readTextFile: async (caminho: string) => {
    const texto = disco.textos.get(caminho)
    if (texto === undefined) throw disco.naoExiste(caminho)
    return texto
  },
  // `append` soma no fim, como o plugin: é o que o chat usa.
  writeTextFile: async (caminho: string, texto: string, opcoes?: { append?: boolean }) => {
    disco.gravados.add(caminho)
    disco.textos.set(caminho, opcoes?.append === true ? (disco.textos.get(caminho) ?? '') + texto : texto)
  },
  readFile: async (caminho: string) => {
    const dados = disco.binarios.get(caminho)
    if (dados !== undefined) return dados
    const texto = disco.textos.get(caminho)
    if (texto === undefined) throw disco.naoExiste(caminho)
    return new TextEncoder().encode(texto)
  },
  writeFile: async (caminho: string, dados: Uint8Array) => {
    disco.gravados.add(caminho)
    disco.binarios.set(caminho, new Uint8Array(dados))
  },
  rename: async (de: string, para: string) => {
    const texto = disco.textos.get(de)
    if (texto === undefined) throw disco.naoExiste(de)
    disco.gravados.add(para)
    disco.textos.set(para, texto)
    disco.textos.delete(de)
  },
  copyFile: async (de: string, para: string) => {
    const texto = disco.textos.get(de)
    const dados = disco.binarios.get(de)
    disco.gravados.add(para)
    if (texto !== undefined) disco.textos.set(para, texto)
    else if (dados !== undefined) disco.binarios.set(para, dados)
    else throw disco.naoExiste(de)
  },
  remove: async (caminho: string) => {
    disco.apagar(caminho)
  },
  readDir: async (caminho: string) => {
    if (!disco.existe(caminho)) throw disco.naoExiste(caminho)
    return disco.filhos(caminho)
  },
  stat: async (caminho: string) => {
    if (!disco.existe(caminho)) throw disco.naoExiste(caminho)
    const texto = disco.textos.get(caminho)
    const dados = disco.binarios.get(caminho)
    const arquivo = texto !== undefined || dados !== undefined
    return { size: texto?.length ?? dados?.length ?? 0, isFile: arquivo, isDirectory: !arquivo, isSymlink: false, mtime: null, atime: null, birthtime: null }
  },
}))

const PASTA_DO_APP = 'C:/appdata/'
const MAPAS = 'C:/appdata/maps'
const PASTA_DA_AVENTURA = `${MAPAS}/adv_reino`
/** O `map.json` da cena inicial: é o que o mestre abre na lista de mapas. */
const CAMINHO_DA_VILA = `${PASTA_DA_AVENTURA}/map.json`
const ARQUIVO_DAS_CUTSCENES = 'C:/appdata/cutscenes.json'
const ARQUIVO_DA_BATALHA = `${PASTA_DA_AVENTURA}/${ARQUIVO_DA_BATALHA_SALVA}`
const VILA = 's_vila'
const MASMORRA = 's_masmorra'
/** O vitest põe o ambiente do processo em `import.meta.env` (como em `carimbos/folhaDeCarimbosNovos.test.ts`). */
const SIMULAR_FALHA: unknown = import.meta.env.TRAVA_SIMULAR_FALHA
/** O tempo que a batalha salva leva para ir ao disco (1 s no app) com folga para máquina ocupada. */
const ESPERA_DO_DISCO = { timeout: 10_000, interval: 50 }

function ficha(id: string, nome: string, hp: number, hpMaximo: number): Personagem {
  const base = novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', nome)
  return {
    ...base,
    id,
    recursos: { ...base.recursos, hp, sp: 40 },
    maximos: { ...base.maximos, hp: hpMaximo, sp: 60 },
    atributos: { ...base.atributos, agilidade: 50 },
  }
}

// Vagas como o app dá hoje (do Acervo: com `itemId` e `tipo`). Vaga só com o nome é a mochila de antes, que a
// conversão da abertura liga ao Acervo (`converterItensAoAbrir`): mudança de formato, não perda.
const CORDA: CarriedItem = { id: 'item_corda', nome: 'Corda', descricao: 'Dez metros de corda de cânhamo', itemId: 'acervo_corda', tipo: 'outros' }
const LANTERNA: CarriedItem = { id: 'item_lanterna', nome: 'Lanterna', categoria: 'Ferramenta', itemId: 'acervo_lanterna', tipo: 'outros' }
const MAPA_DO_TESOURO: CarriedItem = { id: 'item_mapa', nome: 'Mapa do tesouro', itemId: 'acervo_mapa', tipo: 'outros' }

/** O que saiu da mesa de alquimia (23/12/2026): dois Antídotos e uma Fórmula fraca, que é outro item, com o efeito pela metade. */
const DA_ALQUIMIA: CarriedItem[] = (['antidoto', 'formulaDeRecuperacao'] as const).flatMap((id) => {
  const receita = receitaPeloId(id)
  return receita === null ? [] : [{ ...frascoDoPreparo(receita, id === 'antidoto' ? 'boa' : 'fraca', null), id: `item_${id}`, ...(id === 'antidoto' ? { quantidade: 2 } : {}) }]
})

/**
 * O QUE SE COLHE (ideia 5, 26/12/2026): a horta da Vila, com cada regra fora do padrão, um item desconhecido e o que a Nami já
 * levou; e o item desconhecido na mochila dela, com o de verdade guardado dentro.
 */
const ERVA = { nome: 'Erva-cidreira', categoria: 'Planta', descricao: 'Folha verde', itemId: 'acervo_erva', tipo: 'outros' as const, empilhavel: true as const }
const HORTA_DE_COLHER: MapData['props'][number] = {
  id: 'p_horta', src: '', x: 960, y: 320, width: 128, height: 64, linkedMapPath: null, mobilia: 'horta',
  colheita: {
    itens: [{ id: 'colhe_1', item: ERVA, quantidade: 3 }, { id: 'colhe_2', item: { ...ERVA, nome: 'Raiz do Rei Afogado', itemId: 'acervo_raiz' }, quantidade: 1, desconhecido: true }],
    vezes: 'uma', para: 'jogador', sai: 'sorteado',
    feitas: [{ de: 'j:nami', quem: 'Nami', dia: 4, levou: [{ id: 'colhe_1', quantidade: 2 }], sorteado: 'colhe_1' }],
  },
}
/** O poço que o mestre desligou, com a lista guardada. */
const POCO_DESLIGADO: MapData['props'][number] = { id: 'p_poco', src: '', x: 1088, y: 320, width: 64, height: 64, linkedMapPath: null, mobilia: 'poco', colheita: { itens: [{ id: 'colhe_3', item: ERVA, quantidade: 1 }], vezes: 'dia', para: 'grupo', sai: 'tudo', desligada: true } }
const RAIZ_DESCONHECIDA: CarriedItem = { ...itemEscondido({ ...ERVA, nome: 'Raiz do Rei Afogado', itemId: 'acervo_raiz' }), id: 'item_raiz', quantidade: 2 }

/** O CADERNO DE ALQUIMIA (25/12/2026): uma página achada, uma que o mestre mostrou, um número mudado e um efeito desligado. */
const ALQUIMIA_DO_GRUPO: AlquimiaDoGrupo = {
  paginas: [
    { chave: 'c:olho', receita: [{ id: 'olho', gesto: 'extrair' }, { id: 'agua', gesto: null }], quem: 'Nami', forte: true },
    { chave: 'e:liana', receita: [{ id: 'liana', gesto: 'ferver' }, { id: 'agua', gesto: null }], quem: '' },
  ],
  ajustes: { numeros: { 'vitalis.hp': 200 }, desligados: ['rubra.mania'] },
}

/** Das fichas da PASTA (o `rpg.json` que os mapas dela herdam). */
const LUFFY = ficha('p_luffy', 'Luffy', 300, 300)
const NAMI = { ...ficha('p_nami', 'Nami', 220, 240), mochila: [MAPA_DO_TESOURO, ...DA_ALQUIMIA, RAIZ_DESCONHECIDA], moedas: 1200 }
/** Da AVENTURA (o `adventure.json`): fica guardada mesmo com o mapa herdando a pasta. */
const ZORO = { ...ficha('p_zoro', 'Zoro', 410, 500), mochila: [LANTERNA], moedas: 30, dono: 'conta_zoro' }

function boneco(id: string, nome: string, characterId: string | null, x: number, y: number, extra: Partial<Token> = {}): Token {
  return { id, characterId, name: nome, x, y, size: 1, image: null, ...extra }
}

function cenaDaVila(): MapData {
  // Largura e altura em px (20 x 16 casas de 64).
  const mapa = createEmptyMap('map_vila', 'Vila Foosha', 1280, 1024, 64)
  return { ...mapa, regions: [PORAO_QUE_INUNDA, CASA_COM_PLANTA], walls: PAREDES_DA_PLANTA, props: [CAMA_DA_PLANTA, MESA_DE_ALQUIMIA, HORTA_DE_COLHER, POCO_DESLIGADO], texturas: [CHAO_DO_QUINTAL_DA_PLANTA], desafios: [DESAFIO_DA_ALQUIMIA], tokens: [boneco('t_luffy', 'Luffy', 'p_luffy', 96, 96), boneco('t_nami', 'Nami', 'p_nami', 224, 96)] }
}

/**
 * A PLANTA DA CASA (Cidade viva, parte 5, P0): a casa da Vila com a planta (tipo, estratégia, vez e cômodos), a
 * divisória de dentro com a porta (marca e assinatura em cada pedaço) e a cama posta pela planta vão e voltam.
 */
const CASA_COM_PLANTA: MapData['regions'][number] = {
  id: 'r_casa',
  points: [{ x: 64, y: 320 }, { x: 576, y: 320 }, { x: 576, y: 576 }, { x: 64, y: 576 }],
  tag: 'sala',
  fillColor: '#5a4a3a',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Casa do Jorge' },
  planta: { tipo: 'familia', estrategia: 'corredorReto', vez: 2, comodos: [{ ancora: 0, uso: 'salaDeEstar' }, { ancora: 4, uso: 'quarto' }] },
}
const PAREDES_DA_PLANTA: MapData['walls'] = [
  { id: 'w_divisoria', x1: 320, y1: 320, x2: 320, y2: 416, blocksLight: true, blocksMove: true, door: null, wallKind: 'interior', planta: { casa: 'r_casa', assinatura: 'a1b2c3d4' } },
  { id: 'w_porta_do_quarto', x1: 320, y1: 416, x2: 320, y2: 480, blocksLight: true, blocksMove: true, door: { open: false, locked: false, kind: 'normal' }, wallKind: 'interior', planta: { casa: 'r_casa', assinatura: 'e5f6a7b8' } },
]
/** O chão do quintal que a planta pintou, com a marca da casa (`lib/chaoDaPlanta.ts`). */
const CHAO_DO_QUINTAL_DA_PLANTA: NonNullable<MapData['texturas']>[number] = { id: 'tx_quintal', tipo: 'balde', textura: 'grama', forca: 1, alvo: { tipo: 'area', pontos: [{ x: 320, y: 320 }, { x: 448, y: 320 }, { x: 448, y: 416 }] }, planta: { casa: 'r_casa' } }
const CAMA_DA_PLANTA: MapData['props'][number] = { id: 'p_cama_da_planta', src: '', x: 384, y: 448, width: 64, height: 128, linkedMapPath: null, mobilia: 'catre', planta: { casa: 'r_casa' } }

/** A MESA DE ALQUIMIA (23/12/2026): o móvel e o desafio preso a ele, com cada escolha do mestre fora do padrão. */
const MESA_DE_ALQUIMIA: MapData['props'][number] = { id: 'p_mesa_de_alquimia', src: '', x: 832, y: 192, width: 128, height: 64, linkedMapPath: null, mobilia: 'mesaDeAlquimia' }
const DESAFIO_DA_ALQUIMIA: NonNullable<MapData['desafios']>[number] = {
  ...novoDesafio('d_alquimia', 'alquimia', { tipo: 'objeto', propId: MESA_DE_ALQUIMIA.id }),
  nome: 'Bancada da Erva',
  nomeProprio: true,
  minigame: { jogo: 'alquimia', npc: 'Dona Erva', fala: 'Mão leve.', dificuldade: 'dificil', jogarOPreparo: false, receitas: ['antidoto'] },
}

/** A SALA QUE INUNDA (6a): o porão da Vila, onde o mestre põe a água que sobe. */
const PORAO_QUE_INUNDA: MapData['regions'][number] = {
  id: 'r_porao',
  points: [{ x: 640, y: 640 }, { x: 960, y: 640 }, { x: 960, y: 896 }, { x: 640, y: 896 }],
  tag: 'sala',
  fillColor: '#444444',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Porão' },
}

function cenaDaMasmorra(): MapData {
  const mapa = { ...createEmptyMap('map_masmorra', 'Masmorra', 1536, 1152, 64), vidaDaCena: VIDA_DA_MASMORRA }
  return { ...mapa, tokens: [boneco('t_goblin', 'Goblin', null, 160, 160, { health: { current: 10, max: 10, shownToPlayers: false }, vida: VIDA_DO_GOBLIN, semRastro: true }), MOCA_DO_CESTO], gente: [GENTE_DO_PATIO], props: [SINO_DA_MASMORRA, SINO_DESLIGADO, CANHAO_DA_MURALHA, RODA_QUE_MUDA_O_MUNDO], pins: [CHAVE_QUE_MUDA_O_MUNDO], gas: GAS_DA_MASMORRA, regions: [OFICINA_QUE_MARTELA], rastros: RASTROS_DA_MASMORRA }
}

/** SOM PELA PORTA (ideia 7): a oficina da Masmorra, com o som que sai pela porta, o abafa, o texto e o vazamento da secreta. */
const OFICINA_QUE_MARTELA: MapData['regions'][number] = {
  id: 'r_oficina',
  points: [{ x: 0, y: 0 }, { x: 320, y: 0 }, { x: 320, y: 320 }, { x: 0, y: 320 }],
  tag: 'sala',
  fillColor: '#444444',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Oficina' },
  secret: true,
  som: { fonte: 'pronto:maquina', volume: 0.7, alcance: 12, aCada: { min: 8, max: 20 }, abafa: 0.45, texto: 'Marteladas', vaza: { volume: 0.35, texto: 'Algo bate do outro lado' } },
}

/**
 * GÁS PINTADO (Perigo › Gás, 15/12/2026): a grade, a cor, o oculto, a resposta pronta e as casas de dois andares vão
 * e voltam (o mapa grava o formato 4).
 */
// RASTROS (mecânica 1): a configuração da cena vai ao arquivo (as marcas, não: são da sessão).
const RASTROS_DA_MASMORRA: NonNullable<MapData['rastros']> = { ligado: true, duracaoMin: 45, pegadas: true, sangue: { ligado: true, limiarDaVida: 40 }, arrasto: true, molhada: true, casasMolhadas: 9, quem: 'todos' }

const GAS_DA_MASMORRA: NonNullable<MapData['gas']> = {
  casa: 64,
  colunas: 24,
  linhas: 18,
  gases: [
    {
      id: 'gas_do_pantano',
      cor: '#6fa452',
      secret: true,
      resposta: { ligada: true, tipo: 'condicao', dano: 3, condicao: 'envenenado' },
      casas: [{ bits: gravarBits(Uint8Array.from({ length: 54 }, (_, i) => (i === 10 ? 0b111 : 0))) }, { piso: 1, bits: gravarBits(Uint8Array.of(1)) }],
    },
  ],
}

/**
 * ROTINA DE NPC (R4.3): "Este é um alarme" é dado salvo na peça, ligado ou desligado, com o alcance. O nível da cena, o
 * alarme tocando e a corda cortada são da sessão: nunca vão.
 */
const SINO_DA_MASMORRA: MapData['props'][number] = { id: 'p_sino', src: '', x: 480, y: 288, width: 64, height: 64, linkedMapPath: null, alarme: { alcance: 25 } }
const SINO_DESLIGADO: MapData['props'][number] = { id: 'p_sino_velho', src: '', x: 608, y: 288, width: 64, height: 64, linkedMapPath: null, alarme: { alcance: 60, desligado: true } }
/** O MUNDO QUE MUDA (ideia 8, `regras/mundoQueMuda.ts`): a ligação do objeto e do pino de alavanca, com o valor de antes e o gasto, vão e voltam. */
const RODA_QUE_MUDA_O_MUNDO: MapData['props'][number] = { id: 'p_roda', src: '', x: 512, y: 512, width: 64, height: 64, linkedMapPath: null, mobilia: 'manivelaDeValvula', mudaOMundo: { estadoId: 'estado_mare', valor: 'alta', perguntar: false, deNovo: 'volta', antes: 'baixa' } }
const CHAVE_QUE_MUDA_O_MUNDO: MapData['pins'][number] = { id: 'pin_chave', x: 448, y: 512, kind: 'alavanca', description: 'Chave geral', image: null, mudaOMundo: { estadoId: 'estado_mare', valor: 'baixa', perguntar: true, deNovo: 'nada', usado: true } }

/** CANHÃO QUE ATIRA (ideia 18, `regras/canhao.ts`): a especialidade, o lado, quem pega e os números do mestre vão e voltam. */
const CANHAO_DA_MURALHA: MapData['props'][number] = { id: 'p_canhao', src: '', x: 736, y: 288, width: 192, height: 96, rotation: 90, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'gigante', lado: 'inimigo', quem: 'mestre', alcance: 22, dano: 90, tremor: 1, recarga: 12, municao: 'Bala de ferro', paraNaParede: false, arrombaPorta: false, efeitos: { som: 0.4, aviso: 0 } } }

/**
 * ROTINA DE NPC (R1.1 a R1.4): a área de gente vai ao arquivo com o que faz, a hora, o susto, a roupa, o balanço e o Senta; o
 * figurante que virou ficha ("Falo com aquele ali") é uma ficha com vida como as outras. A posição de cada figurante
 * é da sessão e nunca vai.
 */
const GENTE_DO_PATIO: NonNullable<MapData['gente']>[number] = {
  id: 'gente-r_patio-1',
  sala: 'r_patio',
  quantidade: 24,
  fazer: 'fila',
  porHora: { ligada: true, dia: 100, tarde: 40, noite: 0 },
  susto: { ligado: true, volta: 90 },
  roupaDoLugar: { ligada: true, lugar: 'porto' },
  balanco: { ligado: false, forca: 1.2 },
  // Cidade viva, C3: o Senta vai e volta com os 4 valores (os sentados são da sessão e nunca vão).
  senta: { ligado: true, chance: 70, quantos: 50, minS: 15, maxS: 45 },
}
const MOCA_DO_CESTO = boneco('t_moca', 'Moça do cesto', null, 300, 220, {
  color: '#3f5a7a',
  npc: true,
  vida: { sala: 'r_patio', jeito: 'morador', dia: { dia: { faz: 'passeia', onde: { t: 'sala', id: 'r_patio' } }, tarde: { faz: 'passeia', onde: { t: 'sala', id: 'r_patio' } }, noite: { faz: 'dorme', onde: { t: 'ponto', x: 300, y: 220 } } } },
})

/** ROTINA DE NPC (R3): a vida da cena (o Ruído do mestre, a sala secreta, o som, quem o guarda estranha) vai ao arquivo da cena, longe do padrão. */
// R5.1: a Furtividade da cena é dado salvo, ligada e com cada efeito mexido (o "Sempre: 3 casas a cada 2 s", a pedra sem som, a borda de 6 s).
const VIDA_DA_MASMORRA: NonNullable<MapData['vidaDaCena']> = {
  ruido: 'avisa',
  secretaSegura: false,
  som: { porta: 3, parede: 12 },
  estranha: 'proibida',
  proibidas: ['r_cela'],
  furtividade: { ligada: true, folego: { ligado: true, casas: 3, segundos: 2 }, pedra: { ligada: false, alcance: 12, distancia: 5, esperaS: 20 }, lanterna: { ligada: true, raio: 4 }, anel: { ligado: false }, borda: { ligada: true, segundos: 6 }, contarComoFoiVisto: true },
}

/** ROTINA DE NPC (R2.1): o jeito e o dia vão ao arquivo da cena com a ficha; a posição de quem anda, não. R3.2: a atenção do guarda também. R4.1: o "Ao flagrar" também (a fase da caçada e a ficha presa são da sessão). */
const VIDA_DO_GOBLIN: NonNullable<Token['vida']> = {
  jeito: 'guarda',
  atencao: 'esperto',
  aoFlagrar: 'pergunta',
  dia: {
    // A espera e o olhar de cada ponto da ronda (o Bento da travessia: 2 s olhando para o sul, 0 s na volta).
    dia: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x: 160, y: 160, espera: 2, olha: 1.5707963267948966 }, { x: 416, y: 160, espera: 0 }, { x: 416, y: 352 }] } },
    tarde: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x: 160, y: 160 }, { x: 416, y: 160 }] } },
    noite: { faz: 'fica', onde: { t: 'ponto', x: 160, y: 160 } },
  },
}

/** ROTINA DE NPC (R2.4): "Meus jeitos" vão ao `adventure.json`, com a ronda em casas, a atenção e a cor. */
const JEITO_DO_GOBLIN: NonNullable<Adventure['jeitos']>[number] = {
  id: 'jeito_guarda_do_goblin',
  nome: 'Guarda do Goblin',
  base: 'guarda',
  faz: { dia: 'ronda', tarde: 'ronda', noite: 'fica' },
  ronda: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }],
  atencao: 'esperto',
  cor: '#3a7d44',
}

/** INTERIORES PRONTOS, "Meus arranjos": a receita de duas salas guardadas com a estrela vai ao `adventure.json`. */
const ARRANJO_DA_TAVERNA: ArranjoSalvo = { id: 'arranjo_taverna', nome: 'Taverna do Jorge', modeloId: 'taverna', variante: 'base', vez: 4, epoca: 'medieval', padrao: 'pobre', ajustes: { ...AJUSTES_PADRAO, enfeites: false, teto: 16 } }
const ARRANJO_DO_QUARTO: ArranjoSalvo = { id: 'arranjo_quarto', nome: 'Quarto da Nami', modeloId: 'quarto', variante: 'casalModerno', vez: 2, epoca: 'moderno', padrao: 'rico', ajustes: { ...AJUSTES_PADRAO, faixaCasas: 2, salaGrande: false } }

const AVENTURA: Adventure = {
  version: ADVENTURE_VERSION,
  id: 'adv_reino',
  name: 'Reino de Goa',
  startSceneId: VILA,
  scenes: [
    { id: VILA, name: 'Vila Foosha', file: 'map.json' },
    { id: MASMORRA, name: 'Masmorra', file: sceneFileFor(MASMORRA), publicName: 'Subsolo' },
  ],
  sistemaDeRpg: SISTEMA_ONE_PIECE.id,
  personagens: [ZORO],
  mochilaMigrada: 1,
  jeitos: [JEITO_DO_GOBLIN],
  // O MUNDO QUE MUDA: o que os jogadores percebem, fora do padrão (a luz não avisa, ouvem portas até 3 casas).
  percebemDoMundo: { luz: false, ouvirCasas: 3 },
  alquimia: ALQUIMIA_DO_GRUPO,
}

const VIDEO_A = `${'a'.repeat(64)}.mp4`
const VIDEO_B = `${'b'.repeat(64)}.webm`
const CUTSCENES: Cutscene[] = [
  { id: 'cut_abertura', titulo: 'Abertura do Reino', video: VIDEO_A, tamanho: 12_345_678, naGaleria: true, exibida: true, galeria: { estado: 'enviado', campanhaId: 'camp_1' } },
  { id: 'cut_chefe', titulo: 'O chefe da masmorra', video: VIDEO_B, tamanho: 2_000_000, naGaleria: false, exibida: false },
]

/** A campanha como estava antes desta sessão: índice e `rpg.json` da pasta, cenas e `adventure.json`, pelos gravadores do app. */
async function montarACampanhaNoDisco(): Promise<void> {
  const indice = await mudarIndiceDasPastas((atual) => {
    const { indice: comPasta, pasta } = criarPasta(atual, 'Campanha do East Blue')
    return moverMapa(comPasta, 'adv_reino', pasta.id)
  })
  const pastaId = indice.pastas[0]?.id
  if (pastaId === undefined) throw new Error('a pasta da campanha não foi criada')
  await gravarRpgDaPasta(pastaId, { sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens: [LUFFY, NAMI], mochilaMigrada: 1 })
  await saveAdventureToDisk(PASTA_DA_AVENTURA, AVENTURA, [
    { file: 'map.json', map: cenaDaVila() },
    { file: sceneFileFor(MASMORRA), map: cenaDaMasmorra() },
  ])
}

/** O `openMapFileWithFolder` do App.tsx: as conversões de abertura, o arquivo, a pasta dele e o editor. */
async function abrirComoOApp(caminho: string): Promise<void> {
  await guardarCopiaDasHabilidadesAoAbrir(caminho)
  await guardarCopiaDasCondicoesAoAbrir(caminho)
  await migrarMochilaAoAbrir(caminho)
  await converterItensAoAbrir(caminho)
  await conferirMochilaAoAbrir(caminho)
  const aberto = await openMapFileFirst(caminho, true)
  await useAdventureStore.getState().open(aberto, await pastaAbertaDoArquivo(aberto.path))
}

/** O `persistMap` do App.tsx numa aventura: o `flush` (cenas + `adventure.json`) e o `rpg.json` da pasta. */
async function salvarComoOApp(): Promise<void> {
  await useAdventureStore.getState().flush([])
  await gravarPastaDoMapa()
}

interface BatalhaLigada {
  salva: BatalhaSalvaNaMesa
  ofertas: (OfertaDaBatalhaSalva | null)[]
  falhas: string[]
}

/** A batalha salva com as mesmas peças do App.tsx: a store de verdade, a mesa da aventura e o disco da pasta. */
function ligarBatalhaSalva(): BatalhaLigada {
  const ofertas: (OfertaDaBatalhaSalva | null)[] = []
  const falhas: string[] = []
  const salva = iniciarBatalhaSalva({
    loja: useBatalhaStore,
    mesa: mesaDaAventura,
    disco: { ler: lerBatalhaSalva, gravar: gravarBatalhaSalva, apagar: apagarBatalhaSalva },
    lugar: lugarDaAventura,
    assinarLugar: assinarLugarDaAventura,
    tudoSalvo: tudoSalvoNoApp,
    assinarSalvo: assinarTudoSalvo,
    aoOfertar: (oferta) => ofertas.push(oferta),
    aoAvisar: (texto) => falhas.push(`aviso: ${texto}`),
    aoFalhar: (acao, erro) => falhas.push(`${acao}: ${String(erro)}`),
  })
  return { salva, ofertas, falhas }
}

/** O app fecha: some tudo o que mora na memória. O disco falso e o localStorage ficam. */
function fecharOApp(batalha: BatalhaLigada): void {
  batalha.salva.parar()
  esvaziarAMemoria()
}

function esvaziarAMemoria(): void {
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('map_em_branco', 'Em branco', 640, 640, 64))
  useSessionStore.getState().markSaved()
  useBatalhaStore.setState({ cenas: {} })
  useCutscenesStore.setState({ lista: [], carregada: false, podeGravar: false, aviso: null, exibicao: null, exibicaoDoTeste: null })
}

function mapaDaCenaDeFundo(sceneId: string): MapData {
  const slot = useAdventureStore.getState().cache[sceneId]
  if (slot === undefined || slot.status !== 'ok') throw new Error(`a cena ${sceneId} não está aberta (${slot?.status ?? 'ausente'})`)
  return slot.map
}

function pastaAberta(): NonNullable<ReturnType<typeof useAdventureStore.getState>['pasta']> {
  const pasta = useAdventureStore.getState().pasta
  if (pasta === null) throw new Error('o mapa abriu fora da pasta da campanha')
  return pasta
}

/** Cada campo de `reaberto` contra o de `gravado`, um `expect` por campo: a falha diz QUAL campo se perdeu. */
function compararCampoACampo(nome: string, gravado: object, reaberto: object): void {
  const campos = new Set([...Object.keys(gravado), ...Object.keys(reaberto)])
  for (const campo of campos) {
    const volta: unknown = Reflect.get(reaberto, campo)
    const foi: unknown = Reflect.get(gravado, campo)
    expect(volta, `${nome}.${campo}`).toEqual(foi)
  }
}

function porId<T extends { id: string }>(lista: readonly T[]): Map<string, T> {
  return new Map(lista.map((item) => [item.id, item]))
}

function compararListaPorId<T extends { id: string }>(nome: string, gravada: readonly T[], reaberta: readonly T[]): void {
  expect(reaberta.map((item) => item.id), `${nome} (ids e ordem)`).toEqual(gravada.map((item) => item.id))
  const reabertos = porId(reaberta)
  for (const item of gravada) {
    const volta = reabertos.get(item.id)
    expect(volta, `${nome}[${item.id}]`).toBeDefined()
    if (volta !== undefined) compararCampoACampo(`${nome}[${item.id}]`, item, volta)
  }
}

/** O que foi gravado, como estava na memória no fim da sessão. */
function fotoDaMemoria() {
  return {
    personagensDaPasta: personagensAtivos(useAdventureStore.getState()),
    rpgDaPasta: rpgDe(pastaAberta()),
    aventura: useAdventureStore.getState().adventure,
    mapaAberto: useMapStore.getState().map,
    cenaDeFundo: mapaDaCenaDeFundo(MASMORRA),
    cutscenes: useCutscenesStore.getState().lista,
    batalha: useBatalhaStore.getState().cenas[VILA],
  }
}

/** A campanha reaberta na memória contra a foto, campo a campo. */
function compararComAFoto(gravado: ReturnType<typeof fotoDaMemoria>): void {
  const reaberta = useAdventureStore.getState()
  compararListaPorId('fichas da pasta', gravado.personagensDaPasta, personagensAtivos(reaberta))
  compararCampoACampo('rpg.json da pasta', gravado.rpgDaPasta, rpgDe(pastaAberta()))
  const aventuraReaberta = reaberta.adventure
  expect(aventuraReaberta).not.toBeNull()
  if (gravado.aventura !== null && aventuraReaberta !== null) {
    // As fichas e a mesa da sala têm conferência própria (a mesa, pela porta do App: a store guarda a do arquivo na abertura).
    compararCampoACampo('adventure.json', { ...gravado.aventura, personagens: undefined, mesa: undefined }, { ...aventuraReaberta, personagens: undefined, mesa: undefined })
    compararListaPorId('fichas da aventura', gravado.aventura.personagens ?? [], aventuraReaberta.personagens ?? [])
  }
  expect(reaberta.activeSceneId).toBe(VILA)
  compararCampoACampo('mapa aberto (Vila)', gravado.mapaAberto, useMapStore.getState().map)
  compararListaPorId('fichas no mapa da Vila', gravado.mapaAberto.tokens, useMapStore.getState().map.tokens)
  compararCampoACampo('cena de fundo (Masmorra)', gravado.cenaDeFundo, mapaDaCenaDeFundo(MASMORRA))
  compararListaPorId('cutscenes', gravado.cutscenes, useCutscenesStore.getState().lista)
  const batalhaReaberta = useBatalhaStore.getState().cenas[VILA]
  expect(batalhaReaberta?.turnos, 'batalha: turnos').toEqual(gravado.batalha?.turnos)
  expect(batalhaReaberta?.registro, 'batalha: registro').toEqual(gravado.batalha?.registro)
}

/** O app abre a campanha e o mestre retoma a batalha guardada. */
async function abrirERetomar(): Promise<BatalhaLigada> {
  const ligada = ligarBatalhaSalva()
  await useCutscenesStore.getState().carregar()
  await abrirComoOApp(CAMINHO_DA_VILA)
  await vi.waitFor(() => expect(ligada.ofertas.at(-1) ?? null).not.toBeNull(), ESPERA_DO_DISCO)
  await ligada.salva.ocioso()
  ligada.salva.retomar()
  return ligada
}

/** Os textos do disco que entram num ponto: é o que o Rust guarda, e só o que ele troca na volta. */
function textosQueEntram(): Map<string, string> {
  return new Map([...disco.textos].filter(([caminho]) => classificar(caminho.slice(PASTA_DO_APP.length)) === 'entra').sort())
}

/** A volta, como o Rust a faz na abertura: o que nasceu depois do ponto sai, o dele entra, e a lixeira devolve o mapa com as imagens. */
function voltarAoPonto(ponto: ReadonlyMap<string, string>): void {
  for (const caminho of textosQueEntram().keys()) if (!ponto.has(caminho)) disco.textos.delete(caminho)
  for (const [caminho, dados] of disco.lixeira.binarios) disco.binarios.set(caminho, dados)
  for (const [caminho, texto] of ponto) disco.textos.set(caminho, texto)
}

const MIDIA = `${'c'.repeat(64)}.webp`
/**
 * Os módulos que abrem a pasta de dados do app, com um arquivo de cada tipo que
 * gravam e a classe dele. Módulo novo tem de entrar aqui, e o arquivo dele no
 * `desktop/src-tauri/src/pontos/escopo.json`: é onde se decide se volta no tempo.
 */
const QUEM_GRAVA_NA_PASTA_DO_APP: Readonly<Record<string, Readonly<Record<string, Classe>>>> = {
  'conjuntos/conjuntosSalvos.ts': { 'conjuntos/conjuntos.json': 'entra', 'conjuntos/conjuntos.json.anterior': 'fora' },
  'documentos/biblioteca.ts': { 'documentos/documentos.json': 'entra', 'documentos/documentos.json.anterior': 'fora' },
  'lib/acervoDeItens.ts': { 'itens/itens.json': 'entra', 'itens/itens.json.antes-dos-efeitos': 'fora' },
  'lib/batalha/regrasDoCampoNoDisco.ts': { 'batalha/regras-do-campo.json': 'entra' },
  'lib/bibliotecaDeSistemas.ts': { 'sistemas/sistema-da-casa.json': 'entra' },
  'lib/chatStore.ts': { 'chat/adv_reino/global.jsonl': 'fora' },
  'lib/contasNoDisco.ts': { 'contas/contas.json': 'fora' },
  'lib/ia/iaNoDisco.ts': { 'livros/ia.json': 'fora' },
  'lib/imagem/listaDoChatNoDisco.ts': { 'chat/imagens.json': 'fora' },
  'lib/livros/catalogoNoDisco.ts': { 'livros/one-piece/catalogo.json': 'entra', 'livros/one-piece/catalogo.json.antes-das-armas': 'fora' },
  'lib/livros/jogadoresVistos.ts': { 'livros/jogadores-vistos.json': 'fora' },
  'lib/mapFileIO.ts': { 'maps/adv_reino/adventure.json': 'entra', 'maps/adv_reino/scenes/s_masmorra/map.json': 'entra', 'maps/adv_reino/trocas-abertas.json': 'entra', 'maps/adv_reino/fundo.webp': 'fora' },
  'lib/midiaNoDisco.ts': { [`midia/${MIDIA}`]: 'fora' },
  'lib/pastasDeMapas.ts': { 'pastas/indice.json': 'entra', 'pastas/p1/rpg.json': 'entra', 'pastas/p1/rpg.json.anterior': 'fora' },
  'lib/preparo/disco.ts': { 'preparo/indice.json': 'fora' },
  'lib/recoveryCopy.ts': { 'recuperacao/copia-de-recuperacao.json': 'fora' },
  'lib/sons/bibliotecaNoDisco.ts': { 'sons/sons.json': 'entra', 'sons/migracao.json': 'entra', [`sons/midia/${'d'.repeat(64)}.mp3`]: 'fora' },
  // Só lê: a conferência de "Limpar os que não uso", na aba Puzzles.
  'lib/textosDoPrograma.ts': {},
  'lib/tokenLibrary.ts': { 'tokens/acervo.json': 'entra', 'tokens/token_t1.webp': 'fora' },
  'loja/modelos/modelosSalvos.ts': { 'lojas/modelos.json': 'entra', 'lojas/modelos.json.anterior': 'fora' },
  'net/nuvem/discoDaNuvem.ts': { 'nuvem/campanhas.json': 'fora' },
  'net/nuvem/migracaoDaMochila.ts': { 'pastas/p1/migracao-da-mochila.json': 'entra', 'pastas/p1/rpg.json.antes-da-mochila': 'fora' },
  'puzzles/meusPuzzles.ts': { 'puzzles/puzzles.json': 'entra' },
  'stores/alcanceDosAntigos.ts': { 'alcances-propostos.json': 'fora' },
  'stores/cutscenesStore.ts': { 'cutscenes.json': 'entra' },
  'stores/requisitosDosAntigos.ts': { 'requisitos-propostos.json': 'fora' },
}

/** As bibliotecas do mestre, pelos gravadores delas, duas vezes: a segunda deixa as cópias de serviço de cada uma. */
async function gravarAsBibliotecas(pastaId: string): Promise<void> {
  const pasta = `${PASTA_DO_APP}pastas/${pastaId}`
  for (const vez of ['Primeira', 'Segunda']) {
    await gravarBiblioteca([])
    await gravarAcervoDeItens(acervoVazio())
    await gravarBibliotecaDeRegras(bibliotecaDeRegrasVazia())
    await gravarSistema({ ...SISTEMA_ONE_PIECE, id: 'sistema-da-casa', nome: vez })
    await gravarCatalogo(SISTEMA_ONE_PIECE.id, [])
    await gravarMeusPuzzles([])
    await gravarConjuntos([])
    await gravarModelos([])
    await gravarBibliotecaGlobal(bibliotecaDeSonsVazia())
    await anotarAventurasMigradas([vez])
    await criarPastaNoAcervo(vez)
    await mudarCondicoesDaPasta(pasta, (condicoes) => condicoes)
    await mudarEtiquetasDaPasta(pasta, (etiquetas) => [...etiquetas, vez])
    await gravarTentativasNoDisco(PASTA_DA_AVENTURA, [])
  }
}

describe('a campanha inteira sobrevive a gravar, fechar e reabrir', () => {
  beforeAll(() => {
    // O App liga a marca de "por salvar" uma vez, na montagem.
    subscribeToDirtyFlag()
    window.localStorage.clear()
  })

  it('fichas, vida, mochila, donos, névoa explorada, notas, mapas, cenas, cutscenes e a batalha em andamento voltam iguais', async () => {
    await montarACampanhaNoDisco()

    // ── A sessão: o app abre, o mestre joga e salva ──────────────────────────
    const primeira = ligarBatalhaSalva()
    await useCutscenesStore.getState().carregar()
    await abrirComoOApp(CAMINHO_DA_VILA)
    await primeira.salva.ocioso()
    expect(useAdventureStore.getState().adventure?.id).toBe('adv_reino')
    expect(personagensAtivos(useAdventureStore.getState()).map((p) => p.id)).toEqual(['p_luffy', 'p_nami'])

    // Vida, mochila, bolsa e dono da ficha da pasta.
    const aventura = useAdventureStore.getState()
    expect(aventura.ajustarPersonagem('p_luffy', (atual) => ({ ...atual, recursos: { ...atual.recursos, hp: 180 }, mochila: [CORDA, LANTERNA], moedas: 75, dono: 'conta_luffy' }))).toBe(true)
    // O mapa aberto: a Nami anda.
    useMapStore.getState().applyPlayerChange((mapa) => ({ ...mapa, tokens: mapa.tokens.map((t) => (t.id === 't_nami' ? { ...t, x: 352, y: 160 } : t)) }))
    // A cena de fundo: o goblin apanhou.
    useAdventureStore.getState().updateBackgroundScene(MASMORRA, (mapa) => ({ ...mapa, tokens: mapa.tokens.map((t) => (t.id === 't_goblin' ? { ...t, health: { current: 3, max: 10, shownToPlayers: false } } : t)) }))
    // MEUS ARRANJOS: a aventura de antes, sem o campo, abriu igual (e grava o mesmo texto); o mestre guarda 2 arranjos, e
    // a mesma receita com outro nome não ganha segunda estrela.
    const aventuraAntiga = disco.textos.get(`${PASTA_DA_AVENTURA}/adventure.json`) ?? ''
    expect(useAdventureStore.getState().adventure?.arranjos, 'a aventura antiga abre sem Meus arranjos').toBeUndefined()
    expect(JSON.parse(serializeAdventure(parseAdventure(aventuraAntiga))), 'a aventura antiga regrava o mesmo dado, sem a chave').toEqual(JSON.parse(aventuraAntiga))
    expect([ARRANJO_DA_TAVERNA, ARRANJO_DO_QUARTO, { ...ARRANJO_DO_QUARTO, id: 'arranjo_repetido', nome: 'Outro nome' }].map((a) => useAdventureStore.getState().guardarMeuArranjo(a))).toEqual([true, true, false])

    // Cutscenes da mesa.
    for (const cutscene of CUTSCENES) useCutscenesStore.getState().adicionar(cutscene)
    await vi.waitFor(() => expect(disco.textos.get(ARQUIVO_DAS_CUTSCENES)).toContain('cut_chefe'), ESPERA_DO_DISCO)

    // A batalha começa na vila e anda uma vez.
    const tokens = useMapStore.getState().map.tokens
    const combatentes = combatentesIniciais(tokens, mesaDaAventura.personagens(), mesaDaAventura.sistema(), new Set(tokens.map((token) => token.id)))
    expect(combatentes.map((carta) => carta.personagemId).sort()).toEqual(['p_luffy', 'p_nami'])
    useBatalhaStore.getState().ligar(VILA, {}, { combatentes, regras: null, desempate: 'd20' })
    expect(useBatalhaStore.getState().passarVez(VILA)).toBe(true)

    // A mesa da sala (dado do mestre, gravado com a aventura): donos das fichas, explorado e notas.
    const tableId = 'adv_reino'
    const mesa: SavedTable = {
      version: SAVED_TABLE_VERSION,
      code: 'SALA42',
      seats: [
        { name: 'Ana', tokenIds: ['t_luffy'], visionRadius: 6, sceneKey: 'map_vila', premioDaDanca: { npc: 'Dona Ziza', texto: 'Chave de latão', itemId: 'item_premio' } },
        { name: 'Bia', tokenIds: ['t_nami'], visionRadius: null, sceneKey: null },
      ],
    }
    const vila = useMapStore.getState().map
    const exploracao = createExploration(vila)
    markRings(exploracao, [[{ x: 0, y: 0 }, { x: 320, y: 0 }, { x: 320, y: 320 }, { x: 0, y: 320 }]])
    const explorado: SavedExploration = {
      version: SAVED_EXPLORATION_VERSION,
      seats: [
        {
          name: 'Ana',
          scenes: [{ mapId: vila.id, width: vila.width, height: vila.height, grid: vila.grid, explored: encodeExploration(exploracao), doors: [{ wallId: 'w_porta', open: true, locked: false, kind: 'normal' }], moveis: [['p_bau', '0123456789abcdef']] }],
          pisosDeCima: [{
            piso: 1, mapId: vila.id, width: vila.width, height: vila.height, grid: vila.grid, explored: encodeExploration(exploracao), doors: [],
            deCima: { moveis: [['p_mesa_de_baixo', 'mesa']], explored: encodeExploration(exploracao), telhados: encodeExploration(createExploration(vila)), doors: [{ wallId: 'w_porta', open: false, locked: true, kind: 'gate' }], secretasFechadas: [{ id: 'r_porao', points: [{ x: 0, y: 0 }, { x: 64, y: 0 }, { x: 64, y: 64 }] }], comodos: ['r_quarto'], paredes: [{ id: 'w_porta', x1: 0, y1: 64, x2: 64, y2: 64 }] },
            aberturas: [{
              abertura: { id: 'a_sacada', tipo: 'sacada', pontos: [{ x: 0, y: 0 }, { x: 64, y: 0 }, { x: 64, y: 64 }], fundo: 'andar', mostrar: 'parada', deOnde: 'beira', altura: 'media', cenaDeBaixo: 'cena_porao' },
              olho: { x: 32, y: 96 }, salas: [{ id: 'r_porao', points: [{ x: 0, y: 0 }, { x: 64, y: 0 }, { x: 64, y: 64 }], fillColor: '#553322' }], paredes: [{ id: 'w_porao', x1: 0, y1: 0, x2: 64, y2: 0, regionId: 'r_porao' }],
            }],
          }],
        },
      ],
    }
    const notas: SavedMyNotes = { version: SAVED_MY_NOTES_VERSION, seats: [{ name: 'Ana', notes: [{ id: 'nota_1', mapId: vila.id, x: 128, y: 64, text: 'O baú tem fundo falso' }] }] }
    // Pelo mesmo caminho da ponte da sala (`loadTable`/`saveTable`... do App).
    gravarDonosDaMesa(tableId, mesa)
    gravarExploradoDaMesa(tableId, explorado)
    gravarNotasDaMesa(tableId, notas)
    // O CRONÔMETRO da sessão (mecânicas novas, seção 5): contando 30 s de 90, vai à mesa pausado com 60.
    const cronometros = useCronometroStore.getState()
    const idDoCronometro = cronometros.criar({ rotulo: 'Bomba', totalMs: 90_000, cena: 'map_vila', aoZerar: [{ tipo: 'frase', ligada: true, texto: 'Bum!' }] }, 1_000) ?? ''
    cronometros.comecar(idDoCronometro, 1_000)
    cronometros.guardarNaMesa(31_000)
    // A SALA QUE INUNDA (6a): a água sobe no porão e o mestre pausa; vai ao map.json parada no nível guardado (formato 3).
    const idDaEnchente = useMapStore.getState().porEnchenteNaSala('r_porao') ?? ''
    useMapStore.getState().mudarEnchente(idDaEnchente, { segundos: 30, ate: 90, limiarBarra: 70 })
    useMapStore.getState().comecarEnchente(idDaEnchente)
    useMapStore.getState().pausarEnchente(idDaEnchente)
    const enchenteGravada = useMapStore.getState().map.aguas?.find((a) => a.id === idDaEnchente)?.enchente
    expect(enchenteGravada).toMatchObject({ sala: 'r_porao', de: 0, ate: 90, segundos: 30, limiarBarra: 70 })
    expect(enchenteGravada?.desde).toBeUndefined()
    expect(enchenteGravada?.nivelGuardado).toBeGreaterThanOrEqual(0)
    // PLATAFORMAS (mecânica 3b): o elevador do porão, de gaiola, com 3 paradas; vai ao map.json e volta igual (a viagem é da sessão e não entra: a foto da memória não a teria).
    const idDaPlataforma = useMapStore.getState().porPlataformaNaSala('r_porao') ?? ''
    useMapStore.getState().mudarPlataforma(idDaPlataforma, { aparencia: 'gaiola', segundos: 2, paradas: [-1, 0, 1] })
    const plataformaGravada = useMapStore.getState().map.plataformas?.find((p) => p.id === idDaPlataforma)
    expect(plataformaGravada).toMatchObject({ sala: 'r_porao', aparencia: 'gaiola', segundos: 2, paradas: [-1, 0, 1], atual: 0 })
    // A VISTA DO JOGADOR: o andar secreto, o retrato do prédio (nomes sem número, divisas), o lado de fora e a sacada do porão.
    useMapStore.getState().setSceneFloor({ predio: 'Torre', rotulo: 'N07', secreto: true })
    useMapStore.getState().setRetratoDoPredio({ imagem: 'farol', ajuste: { cx: 0.5, cy: 0.4, k: 1.2 }, divisas: [{ rotulo: 'N07', fim: 0.6 }, { rotulo: 'N08', fim: 1 }], nomes: 'semNumero' })
    useMapStore.getState().setLadoDeFora({ paisagem: 'mar', altura: 'alta', fino: { desfoque: 3 } })
    const idDaAbertura = useMapStore.getState().porAberturaEm('r_porao') ?? ''
    useMapStore.getState().mudarAbertura(idDaAbertura, { mostrar: 'aoVivo', cenaDeBaixo: 'cena-de-baixo' })
    const vistaGravada = { andar: useMapStore.getState().map.andar, retrato: useMapStore.getState().map.retrato, ladoDeFora: useMapStore.getState().map.ladoDeFora, aberturas: useMapStore.getState().map.aberturas }
    expect(vistaGravada.aberturas?.[0]).toMatchObject({ id: 'r_porao', tipo: 'sacada', mostrar: 'aoVivo' })

    expect(hasUnsavedWork()).toBe(true)
    await salvarComoOApp()
    expect(hasUnsavedWork()).toBe(false)
    // Com as fichas salvas, a batalha vai ao arquivo da pasta da aventura.
    await vi.waitFor(() => expect(disco.textos.has(ARQUIVO_DA_BATALHA)).toBe(true), ESPERA_DO_DISCO)
    await primeira.salva.ocioso()
    expect(primeira.falhas).toEqual([])

    const gravado = fotoDaMemoria()
    expect(gravado.batalha).toBeDefined()

    // A mesa foi ao `adventure.json` pelo Salvar, e não ao localStorage.
    const aventuraNoDisco: unknown = JSON.parse(disco.textos.get(`${PASTA_DA_AVENTURA}/adventure.json`) ?? 'null')
    expect(aventuraNoDisco, 'adventure.json: a mesa da sala').toMatchObject({ mesa: { donos: mesa, explorado, notas, cronometros: [{ id: idDoCronometro, restanteMs: 60_000, rodandoDesde: null }] } })
    expect([savedTableKey(tableId), savedExplorationKey(tableId), savedMyNotesKey(tableId)].map((chave) => window.localStorage.getItem(chave)), 'localStorage').toEqual([null, null, null])

    // ── Fecha e reabre ──────────────────────────────────────────────────────
    fecharOApp(primeira)
    // Sem nada no localStorage: o que voltar da mesa veio do arquivo.
    window.localStorage.clear()
    expect(useAdventureStore.getState().adventure).toBeNull()
    expect(useCutscenesStore.getState().lista).toEqual([])
    expect(useBatalhaStore.getState().cenas).toEqual({})

    const segunda = ligarBatalhaSalva()
    await useCutscenesStore.getState().carregar()
    await abrirComoOApp(CAMINHO_DA_VILA)
    await vi.waitFor(() => expect(segunda.ofertas.at(-1)).not.toBeNull(), ESPERA_DO_DISCO)
    await segunda.salva.ocioso()
    expect(segunda.ofertas.at(-1)?.cenas).toEqual([{ nome: 'Vila Foosha', rodada: gravado.batalha?.turnos.rodada }])
    segunda.salva.retomar()

    // ── Campo a campo ───────────────────────────────────────────────────────
    compararComAFoto(gravado)
    const reaberta = useAdventureStore.getState()

    // O que o mestre mexeu está no que voltou (não só "igual ao gravado").
    const luffy = personagensAtivos(reaberta).find((p) => p.id === 'p_luffy')
    expect([luffy?.recursos.hp, luffy?.maximos.hp, luffy?.mochila?.map((item) => item.nome), luffy?.moedas, luffy?.dono]).toEqual([180, 300, ['Corda', 'Lanterna'], 75, 'conta_luffy'])
    expect(useMapStore.getState().map.tokens.find((t) => t.id === 't_nami')).toMatchObject({ x: 352, y: 160 })
    expect(mapaDaCenaDeFundo(MASMORRA).tokens.find((t) => t.id === 't_goblin')?.health).toEqual({ current: 3, max: 10, shownToPlayers: false })
    expect(reaberta.adventure?.jeitos, 'Meus jeitos (R2.4)').toEqual([JEITO_DO_GOBLIN])
    // Contra o que foi escrito, não contra a foto (que já passou pelo leitor): a área de gente com o Senta (Cidade viva, C3).
    expect(mapaDaCenaDeFundo(MASMORRA).gente, 'a área de gente com o Senta').toEqual([GENTE_DO_PATIO])
    expect(reaberta.adventure?.arranjos, 'Meus arranjos (interiores prontos)').toEqual([ARRANJO_DA_TAVERNA, ARRANJO_DO_QUARTO])
    expect(reaberta.adventure?.alquimia, 'o caderno de alquimia do grupo e os números que o mestre mudou').toEqual(ALQUIMIA_DO_GRUPO)
    expect(reaberta.adventure?.percebemDoMundo, 'o que os jogadores percebem (mundo que muda)').toEqual({ luz: false, ouvirCasas: 3 })
    expect(mapaDaCenaDeFundo(MASMORRA).gas, 'o gás pintado (Perigo › Gás) volta com a grade, o oculto e a resposta pronta').toEqual(GAS_DA_MASMORRA)
    expect(mapaDaCenaDeFundo(MASMORRA).rastros, 'os rastros da cena voltam com cada tipo, a duração, o limiar e as casas da pegada molhada').toEqual(RASTROS_DA_MASMORRA)
    expect(mapaDaCenaDeFundo(MASMORRA).tokens.find((t) => t.id === 't_goblin')?.semRastro, 'a ficha que não deixa rastro').toBe(true)
    expect(mapaDaCenaDeFundo(MASMORRA).regions, 'o som da sala (som pela porta) volta com o abafa, o texto e o vazamento').toEqual([OFICINA_QUE_MARTELA])
    const vilaReaberta = useMapStore.getState().map
    expect([HORTA_DE_COLHER, POCO_DESLIGADO].map(({ id }) => vilaReaberta.props.find((p) => p.id === id)?.colheita), 'o que se colhe volta com a lista, as regras e o que já foi colhido').toEqual([HORTA_DE_COLHER.colheita, POCO_DESLIGADO.colheita])
    expect(vilaReaberta.desafios, 'a mesa de alquimia volta com a dificuldade, o preparo e as receitas do mestre').toEqual([DESAFIO_DA_ALQUIMIA])
    expect(
      [vilaReaberta.regions.find((r) => r.id === CASA_COM_PLANTA.id)?.planta, ...PAREDES_DA_PLANTA.map((p) => vilaReaberta.walls.find((w) => w.id === p.id)?.planta), vilaReaberta.props.find((p) => p.id === CAMA_DA_PLANTA.id)?.planta],
      'a planta da casa (a sala, a divisória com a porta e a cama) volta igual',
    ).toEqual([CASA_COM_PLANTA.planta, ...PAREDES_DA_PLANTA.map((p) => p.planta), CAMA_DA_PLANTA.planta])
    expect(vilaReaberta.texturas, 'o chão do quintal da planta volta com a área e a marca da casa').toEqual([CHAO_DO_QUINTAL_DA_PLANTA])
    expect(useMapStore.getState().map.aguas?.find((a) => a.id === idDaEnchente)?.enchente, 'a sala que inunda volta parada no nível guardado').toEqual(enchenteGravada)
    expect(useMapStore.getState().map.plataformas?.find((p) => p.id === idDaPlataforma), 'a plataforma volta igual').toEqual(plataformaGravada)
    const vistaReaberta = { andar: useMapStore.getState().map.andar, retrato: useMapStore.getState().map.retrato, ladoDeFora: useMapStore.getState().map.ladoDeFora, aberturas: useMapStore.getState().map.aberturas }
    expect(vistaReaberta, 'a vista do jogador (andar secreto, retrato, lado de fora, abertura) volta igual').toEqual(vistaGravada)
    expect(JSON.parse(disco.textos.get(CAMINHO_DA_VILA) ?? 'null'), 'map.json no formato 10 (a horta em que se colhe)').toMatchObject({ versaoDoFormato: 10 })

    // A mesa da sala volta PELO ARQUIVO, pela chave da aventura reaberta (`currentTableId` do App).
    const idDaMesa = reaberta.adventure?.id ?? ''
    expect(lerDonosDaMesa(idDaMesa), 'mesa: donos').toEqual(mesa)
    expect(useCronometroStore.getState().lista, 'mesa: o cronômetro volta pausado, com o que faltava').toEqual([
      expect.objectContaining({ id: idDoCronometro, rotulo: 'Bomba', totalMs: 90_000, restanteMs: 60_000, rodandoDesde: null, zerado: false }),
    ])
    const exploradoLido = lerExploradoDaMesa(idDaMesa)
    expect(exploradoLido, 'mesa: explorado').toEqual(explorado)
    const memoria = decodeExploration(exploradoLido?.seats[0]?.scenes[0]?.explored)
    expect(memoria).not.toBeNull()
    if (memoria !== null) {
      expect(isPointExplored(memoria, { x: 160, y: 160 }), 'névoa: dentro do explorado').toBe(true)
      expect(isPointExplored(memoria, { x: 1200, y: 960 }), 'névoa: fora do explorado').toBe(false)
    }
    expect(lerNotasDaMesa(idDaMesa), 'mesa: notas').toEqual(notas)
    // Ler não escreve de volta no localStorage antigo.
    expect([savedTableKey(idDaMesa), savedExplorationKey(idDaMesa), savedMyNotesKey(idDaMesa)].map((chave) => window.localStorage.getItem(chave)), 'localStorage depois de reabrir').toEqual([null, null, null])

    // Reabrir não deixa nada "por salvar", e a batalha retomada não reclamou de nada.
    expect(hasUnsavedWork()).toBe(false)
    expect(segunda.falhas).toEqual([])
    segunda.salva.parar()

    // A prova de que a trava do publicar-versao.cjs recusa: falha de propósito.
    expect(SIMULAR_FALHA, 'TRAVA_SIMULAR_FALHA=1: falha simulada pela trava da publicação').not.toBe('1')
  })

  it('o Recuperar devolve a batalha em andamento, no mesmo ponto das fichas recuperadas (Fase 2, item 3)', async () => {
    // A campanha que o teste de cima deixou no disco, sem a batalha guardada e sem nada na memória.
    useAdventureStore.getState().reset()
    useBatalhaStore.setState({ cenas: {} })
    disco.apagar(ARQUIVO_DA_BATALHA)
    const antes = ligarBatalhaSalva()
    await abrirComoOApp(CAMINHO_DA_VILA)
    await antes.salva.ocioso()
    const tokens = useMapStore.getState().map.tokens
    const combatentes = combatentesIniciais(tokens, mesaDaAventura.personagens(), mesaDaAventura.sistema(), new Set(tokens.map((token) => token.id)))
    expect(combatentes.map((carta) => carta.personagemId).sort()).toEqual(['p_luffy', 'p_nami'])
    useBatalhaStore.getState().ligar(VILA, {}, { combatentes, regras: null, desempate: 'd20' })
    // Nada por salvar: a batalha vai ao arquivo da pasta (o último ponto salvo).
    await vi.waitFor(() => expect(disco.textos.has(ARQUIVO_DA_BATALHA)).toBe(true), ESPERA_DO_DISCO)
    await antes.salva.ocioso()

    // Depois do último Salvar: a vez passa e o Luffy apanha. O app cai antes do Salvar.
    expect(useBatalhaStore.getState().passarVez(VILA)).toBe(true)
    expect(useAdventureStore.getState().ajustarPersonagem('p_luffy', (atual) => ({ ...atual, recursos: { ...atual.recursos, hp: 120 } }))).toBe(true)
    expect(hasUnsavedWork()).toBe(true)
    const naQueda = useBatalhaStore.getState().cenas[VILA]
    const textoDaCopia = serializeRecoveryCopy(await captureEditorWork(() => null, Date.now()))
    fecharOApp(antes)

    // Reabre e o mestre clica "Recuperar".
    const depois = ligarBatalhaSalva()
    const copia = parseRecoveryCopy(textoDaCopia)
    if (copia === null) throw new Error('a cópia de recuperação não voltou')
    await restoreRecoveryCopy(copia, (caminho) => openMapFileFirst(caminho, true), pastaAbertaDoArquivo)
    await vi.waitFor(() => expect(useAdventureStore.getState().adventure?.id).toBe('adv_reino'), ESPERA_DO_DISCO)
    await depois.salva.ocioso()

    const voltou = useBatalhaStore.getState().cenas[VILA]
    expect(voltou?.turnos, 'batalha recuperada: turnos').toEqual(naQueda?.turnos)
    expect(voltou?.registro, 'batalha recuperada: registro').toEqual(naQueda?.registro)
    expect(personagensAtivos(useAdventureStore.getState()).find((p) => p.id === 'p_luffy')?.recursos.hp, 'ficha recuperada').toBe(120)
    // A batalha recuperada vale: o "Retomar" da batalha velha do disco não aparece.
    expect(depois.ofertas.filter((oferta) => oferta !== null)).toEqual([])
    expect(depois.falhas).toEqual([])
    depois.salva.parar()
  })

  it('todo arquivo que a campanha grava está classificado no escopo dos pontos: entra ou fica de fora (0.6.40)', async () => {
    await gravarAsBibliotecas(pastaAberta().pastaId)
    const semRegra = [...disco.gravados].map((caminho) => caminho.slice(PASTA_DO_APP.length)).filter((caminho) => classificar(caminho) === null)
    expect(semRegra, 'gravado no disco e sem regra em desktop/src-tauri/src/pontos/escopo.json').toEqual([])

    // O módulo que esta campanha não usou também conta: pasta nova na pasta do app não passa sem decisão.
    expect(await quemAbreAPastaDoApp(), 'módulos que abrem a pasta do app').toEqual(Object.keys(QUEM_GRAVA_NA_PASTA_DO_APP).sort())
    for (const arquivos of Object.values(QUEM_GRAVA_NA_PASTA_DO_APP)) {
      for (const [caminho, classe] of Object.entries(arquivos)) expect(classificar(caminho), caminho).toBe(classe)
    }
    // Lê o código inteiro atrás de quem abre a pasta do app: com a máquina cheia passa dos 5 s de fábrica.
  }, 60_000)

  it('guardar, estragar, devolver e reabrir dá a mesma campanha (0.6.40)', async () => {
    esvaziarAMemoria()
    const antes = await abrirERetomar()
    expect(useAdventureStore.getState().ajustarPersonagem('p_luffy', (atual) => ({ ...atual, recursos: { ...atual.recursos, hp: 151 } }))).toBe(true)
    await salvarComoOApp()
    await antes.salva.ocioso()
    const gravado = fotoDaMemoria()
    const daMesa = () => ({ donos: lerDonosDaMesa('adv_reino'), explorado: lerExploradoDaMesa('adv_reino'), notas: lerNotasDaMesa('adv_reino') })
    const mesa = daMesa()
    expect([gravado.batalha, mesa.donos, mesa.explorado, mesa.notas].every(Boolean)).toBe(true)
    const imagem = `${PASTA_DA_AVENTURA}/fundo.webp`
    disco.binarios.set(imagem, new Uint8Array([7]))

    // Guardar: só o que entra. As fichas, a batalha, a mesa e as cenas têm de estar lá.
    const ponto = textosQueEntram()
    expect([...ponto.keys()]).toEqual(expect.arrayContaining([CAMINHO_DA_VILA, ARQUIVO_DA_BATALHA, ARQUIVO_DAS_CUTSCENES, `${PASTA_DO_APP}pastas/${pastaAberta().pastaId}/rpg.json`]))

    // Estragar, sempre por um caminho do app: a ficha, a cutscene, uma pasta nova e o mapa apagado.
    expect(useAdventureStore.getState().ajustarPersonagem('p_luffy', (atual) => ({ ...atual, recursos: { ...atual.recursos, hp: 1 }, mochila: [] }))).toBe(true)
    await salvarComoOApp()
    useCutscenesStore.getState().mudar('cut_chefe', { titulo: 'Estragada' })
    await vi.waitFor(() => expect(disco.textos.get(ARQUIVO_DAS_CUTSCENES)).toContain('Estragada'), ESPERA_DO_DISCO)
    const { pastas } = await mudarIndiceDasPastas((atual) => criarPasta(atual, 'Depois do ponto').indice)
    const nova = pastas.find((pasta) => pasta.nome === 'Depois do ponto')?.id ?? ''
    await gravarRpgDaPasta(nova, { sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens: [ZORO] })
    await antes.salva.ocioso()
    fecharOApp(antes)
    await deleteMap('adv_reino')
    expect([disco.existe(PASTA_DA_AVENTURA), disco.lixeira.binarios.has(imagem)], 'o mapa apagado foi para a lixeira, com a imagem').toEqual([false, true])

    voltarAoPonto(ponto)
    window.localStorage.clear()
    expect(textosQueEntram()).toEqual(ponto)

    const depois = await abrirERetomar()
    compararComAFoto(gravado)
    expect(personagensAtivos(useAdventureStore.getState()).find((p) => p.id === 'p_luffy')?.recursos.hp).toBe(151)
    expect(daMesa()).toEqual(mesa)
    expect(disco.existe(imagem)).toBe(true)
    expect(hasUnsavedWork()).toBe(false)
    expect([...antes.falhas, ...depois.falhas]).toEqual([])
    depois.salva.parar()
  })

  it('a cidade viva (população, prédio e zona da área) grava, fecha, reabre e volta igual (contrato da V4)', async () => {
    esvaziarAMemoria()
    await saveAdventureToDisk(PASTA_DA_CIDADE, AVENTURA_DA_CIDADE, [{ file: 'map.json', map: cenaDoCais() }])
    await abrirComoOApp(`${PASTA_DA_CIDADE}/map.json`)
    expect(useAdventureStore.getState().adventure?.populacao, 'a população abre igual').toEqual(POPULACAO_DA_CIDADE)
    // O mestre troca a torre por um sobrado pelo setter e salva pelo caminho do app.
    useMapStore.getState().applyPlayerChange((mapa) => definirPredioDaSala(mapa, TORRE_DO_CAIS.id, SOBRADO))
    await salvarComoOApp()
    esvaziarAMemoria()
    await abrirComoOApp(`${PASTA_DA_CIDADE}/map.json`)
    expect(useAdventureStore.getState().adventure?.populacao, 'a população: cidade, 2 zonas, 3 consultados, eventos e sessão').toEqual(POPULACAO_DA_CIDADE)
    const cais = useMapStore.getState().map
    expect(cais.regions, 'a sala com o prédio que o mestre mudou').toEqual([{ ...TORRE_DO_CAIS, room: { ...TORRE_DO_CAIS.room, predio: SOBRADO } }])
    expect(cais.predios, 'os efeitos dos prédios da cena').toEqual(EFEITOS_DO_CAIS)
    expect(cais.epoca, 'a época da cena').toBe('moderno')
    expect(cais.props, 'o pórtico, o quadro com o que está preso, o extintor e o gaveteiro com chave').toEqual(PECAS_DO_CAIS)
    expect(cais.gente, 'a área de gente com a zona, a rua pintada e o pedaço da sala').toEqual([GENTE_DO_CAIS, RUA_DO_CAIS, PEDACO_DA_TORRE])
    expect(cais.festaNoMapa, 'o que a festa pôs na rua').toEqual(FESTA_DO_CAIS)
    expect(cais.arrumacoesGuardadas, 'a feira que saiu, com a banca girada e a que o mestre apagou').toEqual(guardadasDoCais())
    expect(cais.moradia, 'as casas com moradores e a loja').toEqual(MORADIA_DO_CAIS)
    expect(cais.bancasDaFeira, 'de quais objetos a feira é dona').toEqual(BANCAS_DO_CAIS)
    expect(JSON.parse(disco.textos.get(`${PASTA_DA_CIDADE}/map.json`) ?? 'null'), 'o app de antes apagaria a festa, a arrumação guardada e o pedaço: ele abre só para leitura').toMatchObject({ versaoDoFormato: 53 })
    expect(cais.tokens, 'o lojista que virou ficha, com quem ele é no censo e o dia dele').toEqual([LOJISTA_DO_CAIS])
    expect(hasUnsavedWork()).toBe(false)

    // A LOJA NA VITRINE (30/12/2026): o mestre a arruma, guarda como modelo e salva; as duas voltam inteiras.
    // O livro (caixa, contas e encomendas) é desta loja: o modelo leva só as regras.
    const { renovouNoDia: _dia, livro: _livro, ...vitrine } = LOJA_DO_CAIS.vitrine
    const modelo = { id: 'modelo-1', nome: 'A do cais', loja: { nome: LOJA_DO_CAIS.nome, itens: LOJA_DO_CAIS.loja, vitrine } }
    useMapStore.getState().applyPlayerChange((mapa) => ({ ...mapa, pins: [LOJA_DO_CAIS] }))
    await gravarModelos([modelo])
    await salvarComoOApp()
    esvaziarAMemoria()
    await abrirComoOApp(`${PASTA_DA_CIDADE}/map.json`)
    expect(useMapStore.getState().map.pins, 'o lugar, as prateleiras, as regras e o que cada mercadoria tem').toEqual([LOJA_DO_CAIS])
    expect(JSON.parse(disco.textos.get(`${PASTA_DA_CIDADE}/map.json`) ?? 'null'), 'o app de antes apagaria as contas da loja: ele abre só para leitura').toMatchObject({ versaoDoFormato: 74 })
    expect((await lerModelos()).modelos, 'a loja guardada').toEqual([modelo])
  })

  it('o torto da cidade viva (andares 99, jeito inventado, zona de tipo errado) sai com aviso e o resto vale (contrato da V4)', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_torta`
    const sala = (id: string, predio: unknown) => ({ ...TORRE_DO_CAIS, id, room: { ...TORRE_DO_CAIS.room, predio } })
    const cidade = POPULACAO_DA_CIDADE.cidades[0]
    const mapa = { ...cenaDoCais(), regions: [sala('r_alta', { andares: 99, jeito: 'torre' }), sala('r_inventada', { andares: 2, jeito: 'castelo' })], gente: [{ ...GENTE_DO_CAIS, zona: 42, nome: 7, pedaco: 7 }], bancasDaFeira: [...BANCAS_DO_CAIS, { sala: 'r_alta', pedidas: 99, ids: ['x'] }, 7], moradia: { casas: [...(MORADIA_DO_CAIS.casas ?? []), { id: 'casa-3', lugar: { sala: 7 }, moradores: 1 }], lojas: [{ id: 'loja-1', lugar: { sala: 'r_torre' }, dono: { casa: 'casa-1', n: -1 }, banca: 7, fila: 99, equipe: { ajudantes: 0 }, boato: { texto: '  ' }, paga: 101, pergunta: 'sim', ficha: 7 }] } }
    const aventura = { ...AVENTURA_DA_CIDADE, id: 'adv_torta', populacao: { ...POPULACAO_DA_CIDADE, cidades: [{ ...cidade, zonas: [...cidade.zonas, { ...cidade.zonas[0], id: 7 }] }] } }
    // Os arquivos como alguém os editou à mão: direto no disco, sem passar pelo gravador do app.
    disco.textos.set(`${pasta}/map.json`, JSON.stringify(mapa))
    disco.textos.set(`${pasta}/adventure.json`, JSON.stringify(aventura))
    await abrirComoOApp(`${pasta}/map.json`)
    const aberto = useMapStore.getState().map
    expect(aberto.regions.map((r) => [r.id, r.room?.roof, r.room?.predio]), 'as salas ficam, com o teto e sem o prédio torto').toEqual([['r_alta', true, undefined], ['r_inventada', true, undefined]])
    expect(aberto.moradia, 'a casa torta sai sozinha e a loja volta a escolher o dono').toEqual({ casas: MORADIA_DO_CAIS.casas, lojas: [{ id: 'loja-1', lugar: { sala: 'r_torre' } }] })
    expect(aberto.bancasDaFeira, 'as bancas tortas saem sozinhas').toEqual(BANCAS_DO_CAIS)
    expect(aberto.gente, 'a área fica na sala toda, sem a zona, o nome e o pedaço tortos').toEqual([{ id: GENTE_DO_CAIS.id, sala: GENTE_DO_CAIS.sala, quantidade: GENTE_DO_CAIS.quantidade }])
    expect(aberto.predios, 'o resto do mapa vale').toEqual(EFEITOS_DO_CAIS)
    expect(useAdventureStore.getState().adventure?.populacao, 'a zona de id torto sai, e o resto da cidade vale').toEqual(POPULACAO_DA_CIDADE)
    for (const campo of ['"predio"', '"gente.zona"', '"populacao.cidades[0].zonas"']) expect(aviso).toHaveBeenCalledWith(expect.stringContaining(campo))
    aviso.mockRestore()
  })

  it('a população feita pela store (cidade, Porto pobre, Templo médio, 3 consultados e a lembrança da sessão 1) grava pelo app, reabre igual e o arquivo não tem nome de ninguém (B2)', async () => {
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_cidade_b2`
    const { populacao: _semPopulacao, ...semPopulacao } = AVENTURA_DA_CIDADE
    await saveAdventureToDisk(pasta, { ...semPopulacao, id: 'adv_cidade_b2' }, [{ file: 'map.json', map: cenaDoCais() }])
    await abrirComoOApp(`${pasta}/map.json`)
    const loja = () => useAdventureStore.getState()
    const cidadeId = loja().criarCidade({ nome: 'Vila Tasmaturi', semente: 'tasmaturi', epoca: 'medieval', moradores: 5000 })
    if (cidadeId === null) throw new Error('a cidade não nasceu')
    const porto = loja().criarZona(cidadeId, { nome: 'Porto', uso: 'porto', padrao: 'pobre' })
    const templo = loja().criarZona(cidadeId, { nome: 'Templo', uso: 'templo', padrao: 'medio' })
    if (porto === null || templo === null) throw new Error('as zonas não nasceram')
    const enderecos = [{ zona: porto, n: 12 }, { zona: porto, n: 731 }, { zona: templo, n: 44 }]
    for (const endereco of enderecos) expect(loja().consultarPessoa(cidadeId, endereco), `consulta ${endereco.zona}:${endereco.n}`).toMatchObject({ ok: true, nova: true })
    expect(loja().lembrarPessoa(cidadeId, enderecos[0], 'Viu o navio negro.')).toBe(true)
    const antes = loja().adventure?.populacao
    await salvarComoOApp()
    const gravado = disco.textos.get(`${pasta}/adventure.json`) ?? ''
    esvaziarAMemoria()
    await abrirComoOApp(`${pasta}/map.json`)
    const depois = loja().adventure?.populacao
    expect(depois, 'a população volta igual').toEqual(antes)
    expect(hasUnsavedWork()).toBe(false)
    const cidade = depois?.cidades[0]
    if (cidade === undefined) throw new Error('a cidade não voltou')
    expect(cidade.zonas.map((z) => [z.nome, z.uso, z.padrao])).toEqual([['Porto', 'porto', 'pobre'], ['Templo', 'templo', 'medio']])
    expect(cidade.consultados.map((c) => [c.zona, c.n, c.desde, c.memorias])).toEqual([
      [porto, 12, 1, [{ sessao: 1, texto: 'Viu o navio negro.' }]],
      [porto, 731, 1, []],
      [templo, 44, 1, []],
    ])
    // A lembrança da sessão 1 aparece como "Lembra:" na sessão seguinte (a sala nova sobe a sessão).
    expect(loja().subirSessao()).toBe(true)
    expect(loja().adventure?.populacao?.sessao).toBe(2)
    expect(lembrancas(cidade, enderecos[0], 2)).toEqual([{ sessao: 1, texto: 'Viu o navio negro.' }])
    // O disco guarda o endereço, o ofício e a memória, nunca o nome (que sai da semente).
    for (const endereco of enderecos) {
      const zona = cidade.zonas.find((z) => z.id === endereco.zona)
      if (zona === undefined) throw new Error(`sem a zona ${endereco.zona}`)
      const { nome } = pessoaDoCenso(cidade, zona, endereco.n)
      expect(gravado, `o nome de ${endereco.zona}:${endereco.n}`).not.toContain(nome)
    }
    expect(gravado).toContain('Viu o navio negro.')
  })

  it('a vila pequena de 10 feita pela store grava pelo app e reabre com 10, não 5.000, com a gente da zona igual (Cidade viva, parte 6, fatias a e b)', async () => {
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_vila_pequena`
    const { populacao: _semPopulacao, ...semPopulacao } = AVENTURA_DA_CIDADE
    await saveAdventureToDisk(pasta, { ...semPopulacao, id: 'adv_vila_pequena' }, [{ file: 'map.json', map: { ...cenaDoCais(), epoca: undefined, props: [], gente: [GENTE_DO_CAIS], bancasDaFeira: [], festaNoMapa: undefined, arrumacoesGuardadas: undefined, tokens: [LOJISTA_DO_CAIS, { ...GUARDA_DO_CAIS, fala: 'Parado aí!', falaPor: { tipo: 'ficha', tokenId: 't_heroi' } }] } }])
    // AS FALAS DO GUARDA (28/12/2026): as frases do mestre vão ao arquivo; o balão que ele dizia ao salvar, não volta.
    // Esta cena vai sem época, que gravaria o 26, e sem o pórtico, que gravaria o 28: aqui a prova é só das falas.
    expect(JSON.parse(disco.textos.get(`${pasta}/map.json`) ?? 'null'), 'o app de antes apagaria as falas: ele abre só para leitura').toMatchObject({ versaoDoFormato: 25 })
    await abrirComoOApp(`${pasta}/map.json`)
    const loja = () => useAdventureStore.getState()
    const cidadeId = loja().criarCidade({ nome: 'Vila do Vau', semente: 'vau', epoca: 'medieval', moradores: 10 })
    if (cidadeId === null) throw new Error('a vila não nasceu')
    const porto = loja().criarZona(cidadeId, { nome: 'Porto', uso: 'porto', padrao: 'pobre' })
    if (porto === null) throw new Error('a zona não nasceu')
    expect(loja().consultarPessoa(cidadeId, { zona: porto, n: 9 })).toMatchObject({ ok: true, nova: true })
    // Parte 6, fatia b: a gente da zona (fazer, lotação, liga, senta, susto, balanço) grava e volta igual.
    const genteDaZona = { fazer: 'trabalha', lotacao: 3, ligada: false, senta: { ligado: true, chance: 30, quantos: 50, minS: 10, maxS: 40 }, susto: { ligado: false, volta: 120 }, balanco: { ligado: true, forca: 1.4 }, passagem: { ligada: true, chance: 60 } } as const
    expect(loja().editarZona(cidadeId, porto, { ...genteDaZona, senta: { ...genteDaZona.senta }, susto: { ...genteDaZona.susto }, balanco: { ...genteDaZona.balanco }, passagem: { ...genteDaZona.passagem } })).toBe(true)
    expect(loja().adventure?.populacao?.cidades[0]?.zonas[0]).toMatchObject(genteDaZona)
    const antes = loja().adventure?.populacao
    expect(antes?.cidades[0]?.moradores).toBe(10)
    expect(antes?.cidades[0]?.zonas[0]?.moradores, 'a 1ª zona leva a vila inteira').toBe(10)
    await salvarComoOApp()
    esvaziarAMemoria()
    await abrirComoOApp(`${pasta}/map.json`)
    const depois = loja().adventure?.populacao
    expect(depois?.cidades[0]?.moradores, 'a vila volta com 10').toBe(10)
    expect(depois, 'a vila inteira volta igual').toEqual(antes)
    expect(useMapStore.getState().map.tokens, 'o guarda volta com as frases e calado').toEqual([LOJISTA_DO_CAIS, GUARDA_DO_CAIS])
    expect(hasUnsavedWork()).toBe(false)
  })

  it('a automação dos acionáveis (válvula com 3 efeitos de tipos diferentes, relógio pelo nome, gás desligado) grava pelo app, reabre igual e nunca vai ao jogador (fatia f)', async () => {
    esvaziarAMemoria()
    const caminho = `${PASTA_DO_ESGOTO}/map.json`
    await saveAdventureToDisk(PASTA_DO_ESGOTO, AVENTURA_DO_ESGOTO, [{ file: 'map.json', map: cenaDoEsgoto() }])
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'map.json no formato 6 (a lista e o gás desligado)').toMatchObject({ versaoDoFormato: 6 })
    await abrirComoOApp(caminho)
    // O mestre cria o relógio pelo nome e o põe no fim da lista da válvula, pela ação da ficha (o efeito 10 aponta o id).
    const idDoRelogio = useCronometroStore.getState().criar({ rotulo: 'Relógio do esgoto', totalMs: 600_000, cena: 'map_esgoto', aoZerar: [] }, 1_000) ?? ''
    useCronometroStore.getState().guardarNaMesa(1_000)
    const relogio: EfeitoDaAutomacao = { tipo: 'relogio', ligado: true, alvo: idDoRelogio, valor: 'somar', segundos: -60, umaVezSo: true }
    expect(useMapStore.getState().adicionarEfeito({ tipo: 'objeto', id: VALVULA_DO_ESGOTO.id }, relogio)).toBe(true)
    const lista: AutomacaoDoAcionavel = { ...LISTA_DA_VALVULA, efeitos: [...LISTA_DA_VALVULA.efeitos, relogio] }
    await salvarComoOApp()
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    const esgoto = useMapStore.getState().map
    expect(esgoto.props.find((p) => p.id === VALVULA_DO_ESGOTO.id)?.automacao, 'a lista volta com os 3 efeitos, na ordem, com as marcas').toEqual(lista)
    expect(esgoto.gas, 'o gás desligado volta desligado, ao lado do ligado').toEqual(GAS_DO_ESGOTO)
    expect(useCronometroStore.getState().lista.find((c) => c.id === idDoRelogio)?.rotulo, 'o relógio da lista volta pelo nome').toBe('Relógio do esgoto')
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'regravado no formato 8: ao abrir, o mapa ganha o visual novo (pedido de 23/12/2026); o 6, só da lista e do gás, está na 1ª gravação').toMatchObject({ versaoDoFormato: 8 })
    // O recorte do jogador: a válvula vai (ele pode tocá-la), a lista e o gás desligado nunca.
    const recorte = filterMapForPlayer(esgoto, 'p1', { p1: [HEROI_DO_ESGOTO.id] }, 700)
    expect(recorte.map.props.map((p) => p.id), 'a válvula chega à jogadora').toContain(VALVULA_DO_ESGOTO.id)
    const pacote = JSON.stringify(recorte)
    for (const segredo of ['automacao', idDoRelogio, 'agua_coletor', 'gas_vapor', 'desligado', 'puxada']) expect(pacote, `o recorte não leva ${segredo}`).not.toContain(segredo)
    expect(hasUnsavedWork()).toBe(false)
  })

  it('o fluxo da sessão (caixas ligadas a mapa e a verbete, setas escritas, o caminho do grupo) grava pelo Prelúdio, fecha, reabre igual e desfaz passo a passo (25/12/2026)', async () => {
    esvaziarAMemoria()
    // O Prelúdio nasce desligado no computador: aqui o mestre já o ligou.
    if (!preparoLigado()) alternarPreparoNestePc()
    const loja = usePreludio.getState
    await loja().carregar()
    const sessao = verbeteNovo('sessao', 'Sessão do cais', { campanhas: [] })
    await loja().criarVerbete(sessao)
    const fluxo = (): Fluxo => fluxoDaSessao(loja().verbetes.get(sessao.id) ?? sessao)
    const caixas: CaixaDoFluxo[] = [
      { id: 'cx_cais', tipo: 'cena', texto: 'O cais', x: 0, y: 0, cena: { chave: 'map_cais', sceneId: 's_cais', pinoId: 'pino_1' } },
      { id: 'cx_confiam', tipo: 'escolha', texto: 'Confiam?', x: 0, y: 180 },
      { id: 'cx_carta', tipo: 'pista', texto: '', x: 130, y: 360, verbetes: ['vb_carta'] },
    ]
    for (const caixa of caixas) mudarFluxo(sessao.id, (atual) => comCaixa(atual, caixa))
    mudarFluxo(sessao.id, (atual) => comSeta(comSeta(atual, 'cx_cais', 'cx_confiam'), 'cx_confiam', 'cx_carta', 'se fugirem'))
    for (const letra of ['O', 'O p', 'O porto']) mudarFluxo(sessao.id, (atual) => comCaixaMudada(atual, 'cx_cais', { texto: letra }), 'nome:cx_cais')
    for (const id of ['cx_cais', 'cx_confiam']) mudarFluxo(sessao.id, (atual) => alternarPasso(atual, id))
    const pronto = fluxo()
    expect(await loja().salvarPendentes()).toBe(true)
    await loja().fechar()
    await loja().carregar()
    expect(fluxo(), 'o fluxo volta do disco igual').toEqual(pronto)
    expect(noJogo(fluxo()).seguintes.map(({ caixa, seta }) => [caixa.id, seta?.rotulo]), 'reaberto, ele ainda sabe o que vem agora').toEqual([['cx_carta', 'se fugirem']])
    expect(andarNoHistorico(sessao.id, 'antes'), 'o que veio do disco não tem o que desfazer').toBe(false)
    // As letras do nome voltam de uma vez; o refazer as traz de novo.
    mudarFluxo(sessao.id, (atual) => comCaixaMudada(atual, 'cx_confiam', { texto: 'C' }), 'nome:cx_confiam')
    mudarFluxo(sessao.id, (atual) => comCaixaMudada(atual, 'cx_confiam', { texto: 'Confiam nele?' }), 'nome:cx_confiam')
    const mudado = fluxo()
    expect(andarNoHistorico(sessao.id, 'antes')).toBe(true)
    expect(fluxo()).toEqual(pronto)
    expect(andarNoHistorico(sessao.id, 'depois')).toBe(true)
    expect(fluxo()).toEqual(mudado)
    // O que foi jogado vai à linha do tempo com um clique; levar de novo não repete, e a volta do disco guarda os dois lados.
    const aSessao = () => loja().verbetes.get(sessao.id) ?? sessao
    const jogado = acontecidosDoFluxo(fluxo(), ({ texto }) => texto)
    expect(await levarAoTempo(aSessao(), jogado)).toEqual(['ev-cx_cais', 'ev-cx_confiam'])
    expect(await levarAoTempo(aSessao(), jogado)).toEqual([])
    expect(await loja().salvarPendentes()).toBe(true)
    await loja().fechar()
    await loja().carregar()
    const daNoite = () => [(loja().tempo.tempo?.eventos ?? []).filter(({ id }) => id.startsWith('ev-cx_')).map(({ titulo }) => titulo), dadosDaSessao(aSessao()).aconteceu.map(({ texto }) => texto)]
    expect(daNoite()).toEqual([['O porto', 'Confiam nele?'], ['O porto', 'Confiam nele?']])
    await tirarDoTempo(sessao.id, ['ev-cx_cais', 'ev-cx_confiam'])
    expect(daNoite()).toEqual([[], []])
    await loja().fechar()
    if (preparoLigado()) alternarPreparoNestePc()
  })

  it('o ralo que suga o gás (alcance, gás escolhido, ligado pela ficha, o evento na válvula) grava no formato 7, reabre igual e a jogadora não recebe o gás sugado (ralo, R6)', async () => {
    esvaziarAMemoria()
    const caminho = `${PASTA_DO_RALO}/map.json`
    await saveAdventureToDisk(PASTA_DO_RALO, AVENTURA_DO_RALO, [{ file: 'map.json', map: cenaDoRalo() }])
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'map.json no formato 7 (o ralo)').toMatchObject({ versaoDoFormato: 7 })
    await abrirComoOApp(caminho)
    // O mestre liga o ralo pela ficha ("Sugar agora"), um passo do Ctrl+Z, e salva.
    useMapStore.getState().ligarRalo(RALO_DO_ESGOTO.id, true)
    await salvarComoOApp()
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    const cena = useMapStore.getState().map
    expect(cena.props.find((p) => p.id === RALO_DO_ESGOTO.id)?.ralo, 'o ralo volta sugando, com o alcance e o gás escolhido').toEqual({ ...RALO_DO_ESGOTO.ralo, sugando: true })
    expect(cena.props.find((p) => p.id === VALVULA_DO_RALO.id)?.automacao, 'o evento do ralo na válvula volta igual').toEqual(LISTA_DA_VALVULA_DO_RALO)
    expect(cena.gas, 'o gás pintado fica guardado inteiro: o ralo só esconde').toEqual(GAS_DO_ESGOTO)
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'regravado no formato 8: ao abrir, o mapa ganha o visual novo (pedido de 23/12/2026); o 7, só do ralo, está na 1ª gravação').toMatchObject({ versaoDoFormato: 8 })
    // A jogadora: com o ralo parado ela vê o gás na casa dele (a prova de que enxerga ali); sugando, não.
    const donos = { p1: [HEROI_DO_ESGOTO.id] }
    const parado = filterMapForPlayer({ ...cena, props: [RALO_DO_ESGOTO, VALVULA_DO_RALO] }, 'p1', donos, 700)
    expect(gasEm(parado.map.gas, CASA_DO_RALO, 0)?.cor, 'com o ralo parado o gás chega').toBe('#6fa452')
    const recorte = filterMapForPlayer(cena, 'p1', donos, 700)
    expect(gasEm(recorte.map.gas, CASA_DO_RALO, 0), 'sugando, a casa do ralo vai sem gás').toBeNull()
    const pacote = JSON.stringify(recorte)
    for (const segredo of ['automacao', 'sugando', 'paraNaParede', 'gas_metano']) expect(pacote, `o recorte não leva ${segredo}`).not.toContain(segredo)
    // A PLACA DE PRESSÃO, A CANCELA E A PONTE (29/12/2026), na mesma cena: voltam iguais, no formato 37, e a placa escondida não sai no recorte.
    const pecas: Prop[] = [
      { ...criarMovel('placaDePressao', HEROI_DO_ESGOTO, cena.grid, 'placa-do-esgoto'), secret: true, mobiliaVersao: 'metalAfundada', placa: { porPisada: true, semNpcs: true, naoAparece: true, som: 0.4 }, automacao: LISTA_DA_VALVULA_DO_RALO },
      { ...criarMovel('cancelaListrada', HEROI_DO_ESGOTO, cena.grid, 'cancela-do-esgoto'), mobiliaVersao: 'deTremErguida' },
      { ...criarMovel('ponteLevadica', HEROI_DO_ESGOTO, cena.grid, 'ponte-do-esgoto'), mobiliaVersao: 'erguida', abreEFecha: { sobeComGente: true, segundos: 3 } },
    ]
    useMapStore.getState().applyPlayerChange((m) => ({ ...m, props: [...m.props, ...pecas] }))
    await salvarComoOApp()
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'o app de antes apagaria as três: ele abre só para leitura').toMatchObject({ versaoDoFormato: 37 })
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    const reaberta = useMapStore.getState().map
    expect(reaberta.props.filter(({ id }) => pecas.some((p) => p.id === id))).toEqual(pecas)
    expect(JSON.stringify(filterMapForPlayer(reaberta, 'p1', donos, 700))).not.toContain('placa-do-esgoto')
    expect(hasUnsavedWork()).toBe(false)
  })

  it('o veículo com gente a bordo, o mapa de dentro com gente e a porta presa grava no formato 11 (14 com o carro que virou veículo), reabre igual, e o porto de antes grava como antes (veículos, V1 e V3)', async () => {
    esvaziarAMemoria()
    const caminho = `${PASTA_DO_NAVIO}/map.json`
    const deDozeLugares: MapData = { ...portoDoNavio(), tokens: portoDoNavio().tokens.map((t) => (t.id === NAVIO.id ? { ...t, veiculo: { lugares: 12, passageiros: [PILOTO.id, GRUMETE.id] } } : t)) }
    await saveAdventureToDisk(PASTA_DO_NAVIO, AVENTURA_DO_NAVIO, [{ file: 'map.json', map: deDozeLugares }, { file: 'taberna.json', map: tabernaSobreRodas() }])
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'veículo de até 12 lugares, sem mapa de dentro: o formato de sempre').not.toHaveProperty('versaoDoFormato')
    await saveAdventureToDisk(PASTA_DO_NAVIO, AVENTURA_DO_NAVIO, [{ file: 'map.json', map: portoDoNavio() }, { file: 'taberna.json', map: tabernaSobreRodas() }])
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'o navio de 20 lugares, sem objeto que virou veículo').toMatchObject({ versaoDoFormato: 11 })
    await abrirComoOApp(caminho)
    // Os botões: "Criar mapa de dentro" no navio, "Usar uma cena que já existe" na carroça, "Contar a tripulação".
    const conves = useAdventureStore.getState().criarMapaDeDentro(NAVIO.id, 'Convés da Andorinha', caminho)
    if (conves === null) throw new Error('o mapa de dentro não nasceu')
    expect(useAdventureStore.getState().usarCenaDeDentro(CARROCA.id, TABERNA_QUE_JA_EXISTE)).toBe(true)
    useMapStore.getState().contarTripulacao(NAVIO.id, true)
    expect(useMapStore.getState().virarVeiculo(CARRO_NO_CAIS.id), 'o carro do cais vira veículo (V3)').toBeNull()
    // Duas entram: a passageira, que estava no cais, e o grumete, que ia por fora (e conta, com a tripulação).
    expect(useAdventureStore.getState().transferToken(PASSAGEIRA.id, PORTO_DO_NAVIO, conves, 224, 224)).toBe(true)
    expect(useAdventureStore.getState().transferToken(GRUMETE.id, PORTO_DO_NAVIO, conves, 288, 224)).toBe(true)
    const noPainel = () => {
      const { map } = useMapStore.getState()
      const painel = veiculoNoPainel(useAdventureStore.getState(), map, NAVIO.id)
      return {
        ocupados: painel?.lotacao.ocupados,
        lugares: painel?.lotacao.lugares,
        porFora: painel?.lotacao.porFora.map((t) => t.id),
        dentro: painel?.lotacao.dentro.map((quem) => [quem.token.id, quem.cena.sceneId, quem.conta]),
        mapaDeDentro: painel?.dentro,
        daCarroca: veiculoNoPainel(useAdventureStore.getState(), map, CARROCA.id)?.dentro,
        pinosPresos: map.pins.filter((p) => p.presoA !== undefined).map((p) => [p.description, p.presoA, p.x, p.y, p.destino]),
        doObjeto: map.tokens.filter((t) => t.corpo !== undefined),
      }
    }
    const antes = noPainel()
    expect(antes).toMatchObject({ ocupados: 3, lugares: 20, porFora: [PILOTO.id], dentro: [[PASSAGEIRA.id, conves, true], [GRUMETE.id, conves, true]], mapaDeDentro: { nome: 'Convés da Andorinha' }, daCarroca: { sceneId: TABERNA_QUE_JA_EXISTE }, doObjeto: [{ name: 'Calhambeque', veiculo: { lugares: 4 }, corpo: { objeto: CARRO_NO_CAIS } }] })
    await salvarComoOApp()
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'o porto com o carro que virou veículo, no formato 14: o app de antes abre só para leitura e avisa').toMatchObject({ versaoDoFormato: 14 })
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    expect(noPainel(), 'quem vai por fora, quem está dentro, as portas e o sino voltam iguais').toEqual(antes)
    expect(useMapStore.getState().map.tokens.find((t) => t.id === NAVIO.id)?.veiculo, 'o veículo volta com os lugares, quem dirige e a tripulação que conta').toMatchObject({ lugares: 20, passageiros: [PILOTO.id], contaTripulacao: true })
    // O FUNDO QUE CORRE (formato 19): o mar do convés se mexe, e o mestre escolheu o que se sente lá dentro.
    useAdventureStore.getState().switchScene(conves)
    useMapStore.getState().setLadoDeFora({ paisagem: 'marAberto', altura: 'rente', vida: 70 })
    useAdventureStore.getState().switchScene(PORTO_DO_NAVIO)
    useMapStore.getState().mudarViagem(NAVIO.id, { modo: 'devagar', frente: 'cima', som: 0 })
    await salvarComoOApp()
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'o app de antes apagaria a viagem ao salvar: ele abre só para leitura').toMatchObject({ versaoDoFormato: 19 })
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    expect(noPainel().mapaDeDentro?.fundo, 'o mar do convés volta se mexendo').toEqual({ paisagem: 'marAberto', altura: 'rente', vida: 70 })
    expect(useMapStore.getState().map.tokens.find((t) => t.id === NAVIO.id)?.veiculo?.viagem).toEqual({ modo: 'devagar', frente: 'cima', som: 0 })
    expect(hasUnsavedWork()).toBe(false)
  })

  it('o cassino da cena, com as fichas de cada um, o prêmio que cresce e as máquinas ligadas, grava no formato 12 e volta igual; sem ele, o arquivo é o de antes (cassino, K1)', async () => {
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_cassino`
    const caminho = `${pasta}/map.json`
    await saveAdventureToDisk(pasta, AVENTURA_DO_CASSINO, [{ file: 'map.json', map: salaoDeAntes() }])
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'as máquinas paradas são só móveis').not.toHaveProperty('versaoDoFormato')
    await saveAdventureToDisk(pasta, AVENTURA_DO_CASSINO, [{ file: 'map.json', map: salaoDoCassino() }])
    await abrirComoOApp(caminho)
    // Uma jogada no meio da sessão: a conta, a bolsa e o prêmio mudam juntos, fora do desfazer.
    const conta = { de: 'p_kai', nome: 'Kai', mentira: 31, compradas: 655, pilhas: 2 }
    expect(applyItemsInScene({ mochilas: [], cassino: { contas: [conta], pote: 12_355 } })).toBe(true)
    await salvarComoOApp()
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'o app de antes abre só para leitura e avisa').toMatchObject({ versaoDoFormato: 12 })
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    const { cassino, desafios } = useMapStore.getState().map
    expect(cassino).toEqual({ ...FICHAS_DO_SALAO, pote: 12_355, contas: [conta, FICHAS_DO_SALAO.contas?.[1]] })
    expect(desafios).toEqual(salaoDoCassino().desafios)
    expect(hasUnsavedWork()).toBe(false)
  })

  it('o salão com as partes da festa dosadas grava no formato 13, e com o fundo da cena e a viatura que virou veículo, com o giroflex apagado, e a placa com o nome da rua, no mesmo mapa, no 14; tudo volta igual (0.6.64)', async () => {
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_salao_cheio`
    const caminho = `${pasta}/map.json`
    await saveAdventureToDisk(pasta, AVENTURA_DO_CASSINO, [{ file: 'map.json', map: salaoComPartesDaFesta() }])
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'a 0.6.63 apagaria as partes ao salvar: ela abre só para leitura').toMatchObject({ versaoDoFormato: 13 })
    await saveAdventureToDisk(pasta, AVENTURA_DO_CASSINO, [{ file: 'map.json', map: salaoComTudo() }])
    await abrirComoOApp(caminho)
    expect(useMapStore.getState().virarVeiculo(CARRO_NO_SALAO.id)).toBeNull()
    const guardado = () => {
      const { cassino, desafios, ladoDeFora, props, tokens } = useMapStore.getState().map
      return { cassino, desafios, ladoDeFora, props, tokens }
    }
    const antes = guardado()
    expect(antes).toMatchObject({ cassino: FICHAS_DO_SALAO, desafios: salaoComTudo().desafios, ladoDeFora: salaoComTudo().ladoDeFora, tokens: [{ corpo: { objeto: CARRO_NO_SALAO } }] })
    expect(antes.props, 'o nome da rua').toContainEqual(PLACA_DA_ESQUINA)
    await salvarComoOApp()
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null')).toMatchObject({ versaoDoFormato: 14 })
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    expect(guardado()).toEqual(antes)
    expect(hasUnsavedWork()).toBe(false)
  })

  it('o painel de keno ligado grava no formato 16 e volta igual, com o nível, a aposta, o prêmio e o som; desligado, é só um móvel e o mapa fica no formato de antes (keno, J01)', async () => {
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_keno`
    const caminho = `${pasta}/map.json`
    const comKeno = salaoComKeno()
    await saveAdventureToDisk(pasta, AVENTURA_DO_CASSINO, [{ file: 'map.json', map: { ...comKeno, desafios: comKeno.desafios?.filter(({ id }) => id !== KENO_DO_SALAO.id) } }])
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'o painel parado é só um móvel').toMatchObject({ versaoDoFormato: 13 })
    await saveAdventureToDisk(pasta, AVENTURA_DO_CASSINO, [{ file: 'map.json', map: comKeno }])
    await abrirComoOApp(caminho)
    // Uma rodada com duas pessoas: as duas contas mudam na mesma jogada.
    const contas = [{ de: 'p_kai', nome: 'Kai', mentira: 31, compradas: 700, pilhas: 2 }, { de: 't_npc', nome: 'Rosa', compradas: 35 }]
    expect(applyItemsInScene({ mochilas: [], cassino: { contas } })).toBe(true)
    await salvarComoOApp()
    expect(JSON.parse(disco.textos.get(caminho) ?? 'null'), 'o app de antes leria o painel como um caça-níquel: ele abre só para leitura').toMatchObject({ versaoDoFormato: 16 })
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    const { cassino, desafios, props } = useMapStore.getState().map
    expect({ cassino, desafios, props }).toEqual({ cassino: { ...FICHAS_DO_SALAO, contas }, desafios: comKeno.desafios, props: comKeno.props })
    expect(hasUnsavedWork()).toBe(false)
  })

  it('o globo de bingo ligado grava no formato 21 e volta igual, com todas as opções; a opção torta volta à de fábrica, e a do outro jogo some (bingo, J02)', async () => {
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_bingo`
    const caminho = `${pasta}/map.json`
    const comBingo = salaoComBingo()
    await saveAdventureToDisk(pasta, AVENTURA_DO_CASSINO, [{ file: 'map.json', map: comBingo }])
    const gravado = () => JSON.parse(disco.textos.get(caminho) ?? 'null')
    expect(gravado(), 'o app de antes leria o globo como um caça-níquel: ele abre só para leitura').toMatchObject({ versaoDoFormato: 21 })
    await abrirComoOApp(caminho)
    expect(useMapStore.getState().map.desafios).toEqual(comBingo.desafios)
    const torto = { deGraca: 'sim', sala: 7, cantador: 'robô', ritmo: 'normal', mostraFaltas: 1, castigo: 99 }
    const desafios = comBingo.desafios?.map((um) => ({ ...um, minigame: { ...um.minigame, bingo: torto } }))
    disco.textos.set(caminho, JSON.stringify({ ...gravado(), desafios }))
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    const lidos = (useMapStore.getState().map.desafios ?? []).map(({ minigame }) => minigame)
    expect(lidos).toHaveLength(4)
    for (const minigame of lidos) expect(minigame).not.toHaveProperty('bingo')
    expect(hasUnsavedWork()).toBe(false)
  })

  it('a máquina de pachinko ligada grava no formato 27 e volta igual, com todos os números, a festa pela metade e a sobra de uma ficha; o que vier torto volta ao de fábrica (pachinko, J03)', async () => {
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_pachinko`
    const caminho = `${pasta}/map.json`
    const comPachinko = salaoComPachinko()
    await saveAdventureToDisk(pasta, AVENTURA_DO_CASSINO, [{ file: 'map.json', map: comPachinko }])
    const gravado = () => JSON.parse(disco.textos.get(caminho) ?? 'null')
    expect(gravado(), 'o app de antes leria a máquina como um caça-níquel: ele abre só para leitura').toMatchObject({ versaoDoFormato: 27 })
    await abrirComoOApp(caminho)
    const { cassino, desafios } = useMapStore.getState().map
    expect({ cassino, desafios }).toEqual({ cassino: FICHAS_COM_FESTA, desafios: comPachinko.desafios })
    const tortos = comPachinko.desafios?.map((um) => ({ ...um, minigame: { ...um.minigame, pachinko: { ritmo: 'depressa', peso: 1e9, quique: null, aberturas: 6, chuva: 40 } } }))
    const contas = [{ ...FICHAS_COM_FESTA.contas?.[0], pachinko: { moedas: { quintos: 5, festa: { tipo: 'enorme', aberturas: 4, entraram: 2, valor: 5 } }, mentira: { festa: { tipo: 'curta', aberturas: 4, entraram: 2, valor: 5, de: 2, ganhou: -3, trinca: 44 } } } }]
    disco.textos.set(caminho, JSON.stringify({ ...gravado(), desafios: tortos, cassino: { ...FICHAS_COM_FESTA, contas } }))
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    const { cassino: fichas, desafios: lidos = [] } = useMapStore.getState().map
    expect(lidos.map(({ minigame }) => ('pachinko' in minigame ? minigame.pachinko : undefined)), 'só a máquina de pachinko guarda números, e o fora da faixa para na ponta').toEqual([undefined, undefined, undefined, undefined, { peso: 140 }])
    expect(fichas?.contas, 'a festa vale mesmo sem a história dela').toEqual([{ de: 'p_kai', nome: 'Kai', mentira: 31, compradas: 640, pilhas: 2, pachinko: { mentira: { festa: { tipo: 'curta', aberturas: 4, entraram: 2, valor: 5 } } } }])
    expect(hasUnsavedWork()).toBe(false)
  })

  /**
   * DINHEIRO DO JOGO, os três exemplos (27/12/2026): a ficha vai ao disco sozinha em 1 s e a cena só no Salvar. Cotação de 10:
   * 1. 1.200 moedas e 0 fichas, compra 5 moedas em fichas e fecha: volta com 1.195 e 50 (vale 1.200).
   * 2. salvo com 1.195 e 50, troca as 50 de volta e fecha: volta com 1.200 e 0 (vale 1.200).
   * 3. a Poção no chão, pega e fecha: volta com 1 na mochila e nenhuma no chão.
   */
  it('com o Lobby ligado, comprar fichas, trocar de volta ou pegar um item e fechar sem salvar não perde nem cria nada: a cena volta junto com a ficha (moeda ao fechar)', async () => {
    esvaziarAMemoria()
    const caminho = `${PASTA_DO_BALCAO}/map.json`
    const pastaId = await montarOBalcaoNoDisco()
    await abrirComoOApp(caminho)
    await ligarOLobbySemRede(pastaId)
    const quem = () => ({ id: 't_kai', characterId: 'p_kai', name: 'Kai' })
    const naMesa = () => {
      const { cassino, pins, props } = useMapStore.getState().map
      const kai = personagensAtivos(useAdventureStore.getState()).find(({ id }) => id === 'p_kai')
      const [moedas, fichas] = [kai?.moedas ?? 0, contaDaFicha(cassino, quem()).compradas ?? 0]
      return { moedas, fichas, vale: moedas + fichas / COTACAO.padrao, naMochila: (kai?.mochila ?? []).map(({ nome }) => nome), noChao: pins.map(({ id }) => id), movel: props.find(({ id }) => id === 'o_antigo')?.x }
    }
    const moedasNoDisco = async () => {
      const lido = await lerRpgDaPasta(pastaId)
      return lido.ok ? lido.rpg.personagens.map(({ moedas, mochila }) => [moedas, mochila?.length ?? 0]) : lido.motivo
    }
    /** O balcão, como a sessão o grava: a conta e a bolsa numa mudança só. O mestre mexeu num móvel antes, sem salvar. */
    const noBalcao = (trocar: typeof comprarFichas, moedas: number) => {
      useMapStore.getState().moveProp('o_antigo', 900, 700)
      const { cassino } = useMapStore.getState().map
      const feita = trocar(cassino, contaDaFicha(cassino, quem()), naMesa().moedas, moedas)
      if (feita === null) throw new Error('o balcão não trocou')
      return applyItemsInScene({ mochilas: [], bolsas: [{ tokenId: 't_kai', moedas: feita.moedas }], cassino: { contas: [feita.conta] } })
    }
    /** Fecha sem salvar, depois de a ficha chegar ao `rpg.json`, e abre de novo. */
    const fecharEAbrir = async (fichaNoDisco: [moedas: number, itens: number]) => {
      await vi.waitFor(async () => expect(await moedasNoDisco()).toEqual([fichaNoDisco]), ESPERA_DO_DISCO)
      esvaziarAMemoria()
      await abrirComoOApp(caminho)
    }
    const NO_LUGAR = { movel: 512, noChao: ['pin_pocao'], naMochila: [] }
    try {
      expect(naMesa()).toEqual({ ...NO_LUGAR, moedas: 1200, fichas: 0, vale: 1200 })

      expect(noBalcao(comprarFichas, 5)).toBe(true)
      await fecharEAbrir([1195, 0])
      expect(naMesa(), 'exemplo 1: comprou 5 moedas em fichas e fechou').toEqual({ ...NO_LUGAR, moedas: 1195, fichas: 50, vale: 1200 })
      await salvarComoOApp()

      expect(noBalcao(venderFichas, 5)).toBe(true)
      await fecharEAbrir([1200, 0])
      expect(naMesa(), 'exemplo 2: trocou de volta e fechou').toEqual({ ...NO_LUGAR, moedas: 1200, fichas: 0, vale: 1200 })

      useMapStore.getState().moveProp('o_antigo', 900, 700)
      const { map } = useMapStore.getState()
      const [kai, pocao] = [map.tokens.find(({ id }) => id === 't_kai'), acharItemNoMapa(map, 'pin_pocao')]
      const pegar = kai === undefined || pocao === null ? null : pegarItemChange(kai, pocao, 'pin_pocao')
      if (pegar === null) throw new Error('a Poção não estava no chão')
      expect(applyItemsInScene(pegar)).toBe(true)
      await fecharEAbrir([1200, 1])
      expect(naMesa(), 'exemplo 3: pegou a Poção e fechou').toEqual({ movel: 512, noChao: [], naMochila: ['Poção'], moedas: 1200, fichas: 0, vale: 1200 })

      await salvarComoOApp()
      expect([...disco.textos.keys()].filter((arquivo) => arquivo.startsWith(PASTA_DO_BALCAO) && arquivo.includes('trocas')), 'salvo, não sobra nada por guardar').toEqual([])
    } finally {
      await desligarOLobby()
    }
  })

  it('quem o mestre tira da direção volta para onde estava: lá dentro quem veio de dentro, também com a campanha salva e reaberta no meio, e a bordo quem ia por fora (veículos, V2)', async () => {
    esvaziarAMemoria()
    const caminho = `${PASTA_DO_NAVIO}/map.json`
    await saveAdventureToDisk(PASTA_DO_NAVIO, AVENTURA_DO_NAVIO, [{ file: 'map.json', map: portoDoNavio() }, { file: 'taberna.json', map: tabernaSobreRodas() }])
    await abrirComoOApp(caminho)
    const aventura = () => useAdventureStore.getState()
    const conves = aventura().criarMapaDeDentro(NAVIO.id, 'Convés da Andorinha', caminho)
    if (conves === null) throw new Error('o mapa de dentro não nasceu')
    expect(aventura().transferToken(GRUMETE.id, PORTO_DO_NAVIO, conves, 224, 224)).toBe(true)
    const noNavio = () => {
      const painel = veiculoNoPainel(aventura(), useMapStore.getState().map, NAVIO.id)
      return { dirige: painel?.dirige, porFora: painel?.lotacao.porFora.map((t) => t.id), dentro: painel?.lotacao.dentro.map((quem) => quem.token.id) }
    }
    expect(aventura().porNoVolante(NAVIO.id, GRUMETE.id)).toBe(true)
    expect(noNavio()).toEqual({ dirige: GRUMETE.id, porFora: [PILOTO.id, GRUMETE.id], dentro: [] })
    await salvarComoOApp()
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    // Passa ao piloto, que já ia por fora: o grumete volta para o convés. Tirado, o piloto segue a bordo.
    expect(aventura().porNoVolante(NAVIO.id, PILOTO.id)).toBe(true)
    expect(noNavio()).toEqual({ dirige: PILOTO.id, porFora: [PILOTO.id], dentro: [GRUMETE.id] })
    expect(aventura().porNoVolante(NAVIO.id, null)).toBe(true)
    expect(noNavio()).toEqual({ dirige: null, porFora: [PILOTO.id], dentro: [GRUMETE.id] })
  })

  it('quem dirige, o volante vago e "Daqui se pilota" gravam no formato 11 e voltam iguais; sem mexer em nada disso, o arquivo é o de antes (veículos, V2)', async () => {
    esvaziarAMemoria()
    const caminho = `${PASTA_DO_NAVIO}/map.json`
    const daTaberna = `${PASTA_DO_NAVIO}/taberna.json`
    const comum: MapData = { ...portoDoNavio(), tokens: portoDoNavio().tokens.map((t) => (t.id === NAVIO.id ? { ...t, veiculo: { lugares: 12, passageiros: [PILOTO.id, GRUMETE.id] } } : t)) }
    await saveAdventureToDisk(PASTA_DO_NAVIO, AVENTURA_DO_NAVIO, [{ file: 'map.json', map: comum }, { file: 'taberna.json', map: tabernaSobreRodas() }])
    const deAntes = [disco.textos.get(caminho)]
    await abrirComoOApp(caminho)
    const doNavio = () => useMapStore.getState().map.tokens.find((t) => t.id === NAVIO.id)?.veiculo
    const abrir = (sceneId: string) => useAdventureStore.getState().switchScene(sceneId)
    const versoes = () => [caminho, daTaberna].map((arquivo) => (JSON.parse(disco.textos.get(arquivo) ?? 'null') as { versaoDoFormato?: number }).versaoDoFormato) // o texto é o que o app acabou de gravar
    // O mestre põe o grumete e volta atrás: o primeiro a bordo dirige, e nada fica marcado no arquivo.
    expect(useAdventureStore.getState().porNoVolante(NAVIO.id, GRUMETE.id)).toBe(true)
    expect(useAdventureStore.getState().porNoVolante(NAVIO.id, PASSAGEIRA.id), 'quem não está no veículo não dirige').toBe(false)
    useMapStore.getState().undo()
    abrir(TABERNA_QUE_JA_EXISTE)
    // Como o app grava esta cena sem ninguém ligar nada.
    deAntes.push(serializeMap(useMapStore.getState().map))
    useMapStore.getState().darComando(TIMAO.id, true)
    useMapStore.getState().darComando(TIMAO.id, false)
    await salvarComoOApp()
    expect([disco.textos.get(caminho), disco.textos.get(daTaberna)], 'os mesmos bytes').toEqual(deAntes)

    useMapStore.getState().darComando(TIMAO.id, true)
    abrir(PORTO_DO_NAVIO)
    expect(useAdventureStore.getState().porNoVolante(NAVIO.id, GRUMETE.id)).toBe(true)
    await salvarComoOApp()
    expect(versoes(), 'o app de antes abre só para leitura, em vez de apagar as marcas').toEqual([11, 11])
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    expect(doNavio()).toEqual({ lugares: 12, passageiros: [PILOTO.id, GRUMETE.id], motorista: GRUMETE.id })
    expect(useAdventureStore.getState().porNoVolante(NAVIO.id, null)).toBe(true)
    await salvarComoOApp()
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    expect(doNavio(), 'o volante vago não volta sozinho ao primeiro a bordo').toEqual({ lugares: 12, passageiros: [PILOTO.id, GRUMETE.id], motorista: null })
    abrir(TABERNA_QUE_JA_EXISTE)
    expect(useMapStore.getState().map.props).toEqual([{ ...TIMAO, comando: true }])
    expect(hasUnsavedWork()).toBe(false)
  })

  it('o mapa que usa tudo do visual novo (uma cena no formato 8, no 77 a que tem os pinos por intenção com a animação do lugar, a cidade com mar, as luzes e a ilha com cartão, o aviso de uso, o cofre com senha e o eco, no 81 a que tem o vulcão em erupção, a lava que fere, o rio que cai, o relevo sem árvores e a montanha mexida à mão, trilhos, trens, estações, um bairro com casa aberta, praça, muralha e moradores e a caverna com água, luz, níveis, abismo, ponte e um salão trancado, a cena antiga como era, a aventura, a condição, o conjunto, o PDF e a fala do NPC, no 85 a que tem uma cena pronta na lista dos lugares) grava, reabre, muda, grava e volta igual (goal de 22/12)', async () => {
    esvaziarAMemoria()
    const caminho = `${PASTA_DO_VISUAL}/map.json`
    await gravarOVisualNovo()
    const antigaNoDisco = disco.textos.get(arquivoDoVisual(ANTIGA)) ?? ''
    await abrirComoOApp(caminho)
    // O mestre mexe numa coisa por cena: a aberta pela store, as de fundo pelo cache. A Antiga é regravada sem mudar nada.
    const loja = useAdventureStore.getState()
    useMapStore.getState().mudarSombras({ sol: { direcao: 45 } })
    loja.updateBackgroundScene(VILA_NOVA, (mapa) => ({ ...mapa, bordas: { ...mapa.bordas, semente: 77 } }))
    loja.updateBackgroundScene(FAROL, (mapa) => ({ ...mapa, luzViva: { ...mapa.luzViva, brilho: { ligado: false, valor: 20 } } }))
    loja.updateBackgroundScene(ANTIGA, (mapa) => ({ ...mapa }))
    disco.textos.delete(arquivoDoVisual(ANTIGA))
    await salvarComoOApp()
    esvaziarAMemoria()
    await abrirComoOApp(caminho)

    const torre = cenaDaTorre()
    const vila = cenaDaVilaNova()
    const farol = cenaDoFarol()
    const sombras = torre.sombras
    if (sombras === undefined) throw new Error('a Torre perdeu as sombras')
    // Desde 23/12/2026 todo mapa ganha, ao abrir, o que lhe falta do visual novo: o que estava no arquivo volta igual, e só o que faltava entra.
    compararCampoACampo('Torre', comVisualNovo({ ...torre, sombras: { ...sombras, sol: { ...sombras.sol, direcao: 45 } } }), useMapStore.getState().map)
    compararCampoACampo('Vila nova', comVisualNovo({ ...vila, bordas: { ...vila.bordas, semente: 77 } }), mapaDaCenaDeFundo(VILA_NOVA))
    compararCampoACampo('Farol', comVisualNovo({ ...farol, luzViva: { ...farol.luzViva, brilho: { ligado: false, valor: 20 } } }), mapaDaCenaDeFundo(FAROL))
    compararCampoACampo('Mapa do mundo', comVisualNovo(cenaDoMundo()), mapaDaCenaDeFundo(MUNDO))
    for (const [cena, formato] of [[TORRE, 8], [VILA_NOVA, 81], [FAROL, 86], [MUNDO, 92]] as const) expect(JSON.parse(disco.textos.get(arquivoDoVisual(cena)) ?? 'null'), `${cena} no formato ${formato}`).toMatchObject({ versaoDoFormato: formato })
    expect(antigaNoDisco, 'a cena antiga sem a versão do formato').not.toContain('versaoDoFormato')
    expect(disco.textos.get(arquivoDoVisual(ANTIGA)), 'a cena antiga, salva, é ela mesma mais o visual novo, e nada além').toBe(serializeMap(comVisualNovo(deserializeMap(antigaNoDisco))))

    compararCampoACampo('adventure.json', aventuraDoVisualNovo(), useAdventureStore.getState().adventure ?? {})
    expect((await lerCondicoesDaPasta(PASTA_DO_VISUAL)).condicoes, 'a condição que mexe na ficha').toEqual([CONDICAO_NA_FICHA])
    expect((await lerConjuntos()).conjuntos, 'o conjunto de 3 peças').toEqual([CONJUNTO])
    expect((await lerBiblioteca()).documentos, 'o documento com o PDF').toEqual([DOCUMENTO_COM_PDF])
    expect((await createTauriChatStore('adv_visual').load()).global, 'a fala com o nome do NPC e a imagem, e a do Narrador').toEqual([FALA_DO_NPC, FALA_DO_NARRADOR])
    const semClasse = [...disco.gravados].filter((gravado) => classificar(gravado.slice(PASTA_DO_APP.length)) === null)
    expect(semClasse, 'todo arquivo gravado aqui está no escopo.json dos pontos').toEqual([])
    expect(hasUnsavedWork()).toBe(false)

    // Com "Visual novo em todos os mapas" desligado, a promessa de antes: a cena antiga abre e regrava o mesmo texto, byte a byte.
    disco.textos.set(arquivoDoVisual(ANTIGA), antigaNoDisco)
    useVisualNovoSempre.setState({ ligado: false })
    esvaziarAMemoria()
    await abrirComoOApp(caminho)
    useAdventureStore.getState().updateBackgroundScene(ANTIGA, (mapa) => ({ ...mapa }))
    disco.textos.delete(arquivoDoVisual(ANTIGA))
    await salvarComoOApp()
    useVisualNovoSempre.setState({ ligado: true })
    expect(disco.textos.get(arquivoDoVisual(ANTIGA)), 'a cena antiga regrava o mesmo texto, byte a byte').toBe(antigaNoDisco)
  })

  it('o torto do visual novo (um valor por campo, no mapa, na aventura e nas bibliotecas) some ou vai ao limite, os campos de fio são jogados fora e o resto abre (goal de 22/12)', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    esvaziarAMemoria()
    const pasta = `${MAPAS}/adv_visual_torta`
    await gravarOVisualNovo()
    // Os arquivos como alguém os editou à mão: direto no disco, sem passar pelo gravador do app.
    disco.textos.set(`${pasta}/map.json`, JSON.stringify(cenaTorta()))
    disco.textos.set(`${pasta}/adventure.json`, JSON.stringify(aventuraTorta()))
    const mexer = (arquivo: string, de: string, para: string): void => {
      const texto = disco.textos.get(arquivo) ?? ''
      expect(texto, `${arquivo} tem ${de}`).toContain(de)
      disco.textos.set(arquivo, texto.replace(de, para))
    }
    const compacto = (arquivo: string): void => void disco.textos.set(arquivo, JSON.stringify(JSON.parse(disco.textos.get(arquivo) ?? 'null')))
    const [condicoes, conjuntos, documentos] = [`${PASTA_DO_VISUAL}/condicoes.json`, `${PASTA_DO_APP}conjuntos/conjuntos.json`, `${PASTA_DO_APP}documentos/documentos.json`]
    for (const arquivo of [condicoes, conjuntos, documentos]) compacto(arquivo)
    mexer(condicoes, '"tamanho":0.5', '"tamanho":"grande"')
    mexer(conjuntos, '"desgaste":"velho"', '"desgaste":"mofado"')
    mexer(conjuntos, '"tamanho":1,', '"tamanho":"grande",')
    mexer(documentos, '"paginas":12', '"paginas":-1')
    mexer(CHAT_DO_VISUAL, '"fromMaster":true,', '')

    await abrirComoOApp(`${pasta}/map.json`)
    const { sombras: _s, visualDasFichas: _v, golpes: _g, efeitosNasFichas: _e, ...inteira } = cenaDaTorre()
    compararCampoACampo('cena torta', comVisualNovo({ ...inteira, ...cenaTortaAberta() }), useMapStore.getState().map)
    compararCampoACampo('aventura torta', { ...aventuraDoVisualNovo(), id: 'adv_visual_torta', scenes: aventuraDoVisualNovo().scenes.slice(0, 1), ...aventuraTortaAberta() }, useAdventureStore.getState().adventure ?? {})
    const { naFicha, ...condicao } = CONDICAO_NA_FICHA
    expect((await lerCondicoesDaPasta(PASTA_DO_VISUAL)).condicoes, 'o tamanho torto sai, a visão e a luz ficam').toEqual([{ ...condicao, naFicha: { visao: naFicha?.visao, luz: naFicha?.luz } }])
    const [mesa, vaso] = CONJUNTO.pecas
    expect((await lerConjuntos()).conjuntos[0]?.pecas, 'o carimbo sem tamanho sai, o vaso perde só o desgaste').toEqual([mesa, { ...vaso, visual: { mobilia: 'vaso', emCima: true } }])
    const { pdf: _pdf, ...semPdf } = DOCUMENTO_COM_PDF
    expect((await lerBiblioteca()).documentos, 'o PDF torto sai e o documento fica').toEqual([semPdf])
    const { npc: _npc, fromMaster: _fromMaster, ...fala } = FALA_DO_NPC
    expect((await createTauriChatStore('adv_visual').load()).global, 'sem a marca do mestre não há nome de NPC').toEqual([fala, FALA_DO_NARRADOR])
    aviso.mockRestore()
  })

  it('a jogadora recebe do visual novo só o que é dela, e a rolagem reservada e o sussurro não vão a arquivo nenhum (goal de 22/12)', async () => {
    esvaziarAMemoria()
    await gravarOVisualNovo()
    await abrirComoOApp(`${PASTA_DO_VISUAL}/map.json`)
    const donos = { p1: [HEROINA.id] }
    const recorte = (mapa: MapData): string => JSON.stringify(filterMapForPlayer(mapa, 'p1', donos, 700))
    const pacotes = { torre: recorte(useMapStore.getState().map), vila: recorte(mapaDaCenaDeFundo(VILA_NOVA)), farol: recorte(mapaDaCenaDeFundo(FAROL)), mundo: recorte(mapaDaCenaDeFundo(MUNDO)) }
    const daJogadora = { torre: ['"sombras"', '"coberturas"', '"altura":3', '"terreno"', '"molduraNaTela":{"id":"osso","grossura":130,"sai":0}'], vila: ['"bordasVistas"', '"trilhosVistos"', '"estacoesVistas"', NOME_DA_ESTACAO, '"casasVistas"', '"quintalVisto"', '"cavernaVista"', '"caraDaCaverna"', '"alturasVistas"', '"caraDasAlturas"', '"emCima"', '"desgaste"', '"custoDeAndar"', '"encontro"', '"video"'], farol: ['"luzViva"', '"forma"', '"janelaDePerto":3', '"abrivel":"fechado"'] }
    const doMestre = [
      'estadoDoInterior', '"semente"', '"beira"', '"parede"', 'efeitosNasFichas', 'naFicha', 'doDono', 'visualDasFichas', '"moldura"', '"golpes"', '"areas"', 'aoEntrar',
      NOME_DA_NUVEM, NOME_DO_OLHO, 'fundoDoJogador', 'agua_rio_secreto', 'p_mesa_escondida', 'p_banco', '"segundaBarra"', '"minuto"', '"calendario"', 'versaoDoFormato', '"tetoAberto"',
      '"avisosDeUso"', '"avisoDeUso"', '"avisoUsado"', '"someDepois"',
      '"trilhos"', NOME_DA_LINHA, 'Linha do porto', 'trilho_da_vila', 'trilho_secreto',
      '"trens"', NOME_DO_TREM, 'trem_do_porto', 'vagao_do_ferro', '"noTunel"',
      '"estacoes"', NOME_DA_ESTACAO_OCULTA, 'estacao_da_vila', 'estacao_oculta', '"esperaS"', '"passaDireto"', 'metro_da_vila', 'carro_da_ponta',
      '"cidade"', '"terras"', '"tem"', '"bairros"', NOME_DO_BAIRRO, 'rua_do_bairro', '"vazios"', '"proximo"', '"paleta"', '"marcas"',
      '"monumentos"', '"aquedutos"', '"obras"', '"classe"', '"muralhas"', 'Templo do Farol',
      '"cavernas"', '"ligacoes"', '"pronta"', '"marca"', '"corda"', '"casca"', '"partes"', '"embaixo"',
      '"alturas"', '"formas"', '"patamares"', '"neveAcimaDe"', '"veLonge"', 't_guarda_da_ponte', '"vulcao"', '"quantoDano"', '"erupcaoNaTela"', 'agua_do_vulcao',
      '"andaresDaMao"', '"daMao"', '"plantasDaMao"', '"partesDaMao"', '"bocaDaMao"', '"trancada"', '"area"',
      '"atmosfera"', '"raioFere"', NOME_DA_ATMOSFERA_GUARDADA,
      '"construtor"', '"elo"', '"tabelas"', '"zonas"', '"npcs"', ...Object.values(SEGREDOS_DO_CONSTRUTOR),
      '"eco"', FRASES_DO_ECO.manivela.frase, FRASES_DO_ECO.manivela.oQue, FRASES_DO_ECO.alavanca.frase,
      '"conteudo"', '"fechadura"', 'farol1887', 'O ano da lâmpada', 'Mapa do tesouro', 'doc_do_cofre', '"combinacao"',
      '"mundo"', 'O mundo do farol', 'Forte da Maré', 'O mapa verdadeiro está aqui.', '"transporte"', 'UklGRk5BVklP', '"ritmoDosVeiculos"',
      '"pinosDoMapa"', '"trilhasDePinos"', '"soPara"', 'O mapa está no fundo falso', 'Chave de latão',
    ]
    // Peças calculadas de funções ainda NEUTRAS: a frente dona (entre parênteses) troca a linha dela quando as encher.
    const aindaNeutro = ['"areasVistas"' /* G */]
    // tetoAberto: a Nara está fora da Sala do trono, e quem está fora não recebe a marca (item 20). Dentro: fogFilter.tetoAberto.test.ts.
    for (const [nome, pacote] of Object.entries(pacotes)) for (const segredo of [...doMestre, ...aindaNeutro]) expect(pacote, `${nome}: o recorte não leva ${segredo}`).not.toContain(segredo)
    for (const cena of ['torre', 'vila', 'farol'] as const) for (const campo of daJogadora[cena]) expect(pacotes[cena], `${cena}: a jogadora recebe ${campo}`).toContain(campo) // as const: só fixa os três nomes, que são as chaves dos dois objetos
    // O que está em cima do móvel escondido some com ele (`emCimaDeEscondido`, frente D): o vaso sozinho denunciaria a mesa.
    expect(pacotes.vila, 'o vaso em cima da mesa escondida').not.toContain(`"${VASO_DA_ESCONDIDA.id}"`)
    // A porta secreta com a marca da janela de perto (só na memória: o arquivo a tira) sai como parede lisa.
    const farol = mapaDaCenaDeFundo(FAROL)
    const comMarca = { ...farol, walls: farol.walls.map((w) => (w.id === PORTA_SECRETA.id ? { ...w, janela: true, janelaDePerto: 7 } : w)) }
    expect(recorte(comMarca), 'a janela de perto não denuncia a porta secreta').not.toContain('"janelaDePerto":7')
    // FALTA A FRENTE A2 (item 24): a janela só deixa ver a 2 casas, a Nara está a 3,5 e mesmo assim enxerga o orc do outro lado. Ela troca por `not.toContain`.
    const muro = (id: string, x1: number, x2: number): MapData['walls'][number] => ({ id, x1: x1 * farol.grid, y1: 5 * farol.grid, x2: x2 * farol.grid, y2: 5 * farol.grid, blocksLight: true, blocksMove: true, door: null })
    const comOrc = { ...farol, tokens: [...farol.tokens, boneco('t_orc', 'Orc', null, 4.5 * farol.grid, 2.5 * farol.grid)], walls: [...farol.walls.map((w) => (w.janela === true ? { ...w, janelaDePerto: 2 } : w)), muro('w_oeste', 0, 3), muro('w_leste', 6, 40)] }
    expect(recorte(comOrc), 'o orc do outro lado da janela de perto').toContain('"t_orc"')
    expect(recorte({ ...comOrc, walls: comOrc.walls.map((w) => ({ ...w, janela: undefined, blocksLight: true })) }), 'com a janela tapada ele some: é por ela que a Nara o vê').not.toContain('"t_orc"')

    // A sala de verdade, com as portas da mesa e o chat do app: o que é reservado passa por ela e não vai ao disco.
    const mesa = await abrirASalaDoVisual()
    mesa.receber({ type: 'dice.rolar', count: 3, sides: 6, modifier: 97, soMestre: true })
    const [reservada] = mesa.rolagens
    expect(reservada, 'a rolagem reservada chegou ao mestre').toMatchObject({ from: 'Nara', modifier: 97, soMestre: true })
    mesa.ponte.masterSussurro(mesa.nara, SUSSURRO)
    mesa.receber({ type: 'sussurro.enviar', reqId: 'r_sussurro', para: null, text: SUSSURRO })
    expect(mesa.ponte.masterChatSend('Boa noite a todos')).toBe(true)
    await vi.waitFor(() => expect(disco.textos.get(CHAT_DO_VISUAL), 'a fala aberta vai ao disco: o caminho do chat está ligado').toContain('Boa noite a todos'), ESPERA_DO_DISCO)
    gravarDonosDaMesa('adv_visual', { version: SAVED_TABLE_VERSION, code: 'SALA42', seats: [{ name: 'Nara', tokenIds: [HEROINA.id], visionRadius: 6, sceneKey: 'map_torre' }] })
    await salvarComoOApp()
    const guardado = [...disco.textos.values(), JSON.stringify({ ...window.localStorage })].join('\n')
    for (const reservado of [SUSSURRO, reservada?.id ?? 'sem id', '"results"']) expect(guardado, `nenhum arquivo leva ${reservado}`).not.toContain(reservado)
  })
})

/**
 * O VISUAL NOVO (goal de 22/12/2026, `docs/planos/goal-2026-12-22/CONTRATO.md` §9): os dados moram em
 * `lib/__fixtures__/campanhaDoVisualNovo.ts`. Aventura própria, numa pasta fora da campanha de cima.
 */
const PASTA_DO_VISUAL = `${MAPAS}/adv_visual`
const CHAT_DO_VISUAL = `${PASTA_DO_APP}chat/adv_visual/global.jsonl`
const SUSSURRO = 'A chave está no fundo do poço'

function arquivoDoVisual(cena: string): string {
  return `${PASTA_DO_VISUAL}/${cena === TORRE ? 'map.json' : sceneFileFor(cena)}`
}

/** A aventura, a condição dela e as bibliotecas do app, pelos gravadores de cada uma. O chat recomeça do zero. */
async function gravarOVisualNovo(): Promise<void> {
  disco.apagar(PASTA_DO_VISUAL)
  disco.apagar(CHAT_DO_VISUAL)
  await saveAdventureToDisk(PASTA_DO_VISUAL, aventuraDoVisualNovo(), cenasDoVisualNovo())
  await mudarCondicoesDaPasta(PASTA_DO_VISUAL, () => [CONDICAO_NA_FICHA])
  await gravarConjuntos([CONJUNTO])
  await gravarBiblioteca([DOCUMENTO_COM_PDF])
  await createTauriChatStore('adv_visual').append(null, FALA_DO_NPC)
  await createTauriChatStore('adv_visual').append(null, FALA_DO_NARRADOR)
}

/** A sala do mestre com a Nara dentro, dona da ficha dela, sem Tauri: as portas da mesa e do chat são as do app. */
async function abrirASalaDoVisual() {
  const ouvintes = new Map<string, (evento: { payload: unknown }) => void>()
  const enviadas: unknown[] = []
  const rolagens: HostDiceRoll[] = []
  const chat = createTauriChatStore('adv_visual')
  const SALA = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
  const ponte = createHostBridge({
    invoke: async (comando, args) => {
      if (comando === 'net_send') enviadas.push(args)
      return comando === 'net_start_room' ? SALA : undefined
    },
    listen: async (nome, tratar) => {
      ouvintes.set(nome, tratar)
      return () => undefined
    },
    getMap: () => useMapStore.getState().map,
    applyMove: () => undefined,
    applyDoor: () => undefined,
    onDiceRoll: (rolagem) => void rolagens.push(rolagem),
    loadChat: () => chat.load(),
    appendChat: (cena, entrada) => chat.append(cena, entrada),
    now: () => 1_000,
    ...portasDaMesaGuardada(() => 'adv_visual'),
  })
  await ponte.start()
  const receber = (msg: object): void => ouvintes.get('net:message')?.({ payload: { clientId: 'c_nara', msg } })
  receber({ type: 'join', code: SALA.code, name: 'Nara' })
  await vi.waitFor(() => expect(JSON.stringify(enviadas)).toContain('"welcome"'), ESPERA_DO_DISCO)
  const nara = /"playerId":"([^"]+)"/.exec(JSON.stringify(enviadas))?.[1]
  if (nara === undefined) throw new Error('a Nara não entrou na sala')
  ponte.assignToken(nara, HEROINA.id)
  return { ponte, receber, rolagens, nara }
}

/**
 * A MOEDA AO FECHAR (27/12/2026): o salão de um balcão só, com a cotação do padrão (10 fichas por moeda), a Poção no chão e o
 * Kai com 1.200 moedas na ficha da PASTA, que é a que o Lobby publica. Aventura e pasta próprias.
 */
const PASTA_DO_BALCAO = `${MAPAS}/adv_balcao`
const CAMPANHA_DO_BALCAO = 'camp_balcao'
const POCAO_NO_CHAO: MapData['pins'][number] = pinoDeItem('pin_pocao', { x: 352, y: 352 }, { nome: 'Poção', itemId: 'acervo_pocao', tipo: 'outros' })

/** Grava a pasta e a cena, e devolve o id da pasta. */
async function montarOBalcaoNoDisco(): Promise<string> {
  let pastaId = ''
  await mudarIndiceDasPastas((atual) => {
    const { indice, pasta } = criarPasta(atual, 'Noite de sorte')
    pastaId = pasta.id
    return moverMapa(indice, 'adv_balcao', pasta.id)
  })
  await gravarRpgDaPasta(pastaId, { sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens: [{ ...ficha('p_kai', 'Kai', 200, 200), moedas: 1200 }], mochilaMigrada: 2 })
  const salao = { ...salaoDeAntes(), id: 'map_balcao', desafios: [BALCAO_DO_SALAO], cassino: { modo: 'moedas' as const }, pins: [POCAO_NO_CHAO], tokens: [boneco('t_kai', 'Kai', 'p_kai', 320, 320, { moedas: 1200 })] } // as const: o literal do modo, que solto viraria string
  await saveAdventureToDisk(PASTA_DO_BALCAO, { ...AVENTURA_DO_CASSINO, id: 'adv_balcao' }, [{ file: 'map.json', map: salao }])
  return pastaId
}

/** O Lobby da pasta ligado, sem rede: a campanha na lista e a base confirmada com as fichas de agora. A ponte do app só existe com o Tauri. */
async function ligarOLobbySemRede(pastaId: string): Promise<void> {
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  const lido = await lerRpgDaPasta(pastaId)
  if (!lido.ok) throw new Error(lido.motivo)
  disco.textos.set(`${PASTA_DO_APP}nuvem/campanhas.json`, JSON.stringify({ versao: 1, campanhas: [{ campanhaId: CAMPANHA_DO_BALCAO, pastaId, nome: 'Noite de sorte' }] }))
  disco.textos.set(`${PASTA_DO_APP}nuvem/${CAMPANHA_DO_BALCAO}/base.json`, JSON.stringify({ rev: 1, fichas: lido.rpg.personagens, apagadas: [] }))
  await iniciarNuvem()
  expect(marcaDaBase().has(pastaId), 'o Lobby ligou').toBe(true)
}

/** Para o Lobby e o deixa como estava antes deste teste: nenhuma campanha publicada. */
async function desligarOLobby(): Promise<void> {
  const pausa = await pausarLobbyParaVoltar()
  disco.apagar(`${PASTA_DO_APP}nuvem`)
  await pausa.religar()
  Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
}

/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia f (`docs/design/mecanicas/automacao-dos-acionaveis/PLANO.md` §5): a válvula de B
 * com a lista (o nível do Coletor, o gás com atraso e, pelo mestre, o relógio nomeado), o gás desligado ao lado do
 * ligado e as marcas da regra (`antes`, `puxada`). Aventura própria, numa pasta fora da campanha de cima.
 */
const PASTA_DO_ESGOTO = `${MAPAS}/adv_esgoto`
const LISTA_DA_VALVULA: AutomacaoDoAcionavel = {
  quem: 'sozinho',
  soDePerto: true,
  deNovo: 'volta',
  travaS: 2,
  efeitos: [
    { tipo: 'nivel', ligado: true, alvo: 'agua_coletor', valor: 'baixa', antes: 'alta' },
    { tipo: 'gas', ligado: true, alvo: 'gas_vapor', valor: 'desligar', atrasoS: 5 },
  ],
  puxada: true,
}
const VALVULA_DO_ESGOTO: MapData['props'][number] = { id: 'p_valvula_b', src: '', x: 256, y: 256, width: 64, height: 64, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: LISTA_DA_VALVULA }
const HEROI_DO_ESGOTO = boneco('t_heroi', 'Herói', null, 224, 224)
const GAS_DO_ESGOTO: NonNullable<MapData['gas']> = {
  casa: 64,
  colunas: 10,
  linhas: 10,
  gases: [
    { id: 'gas_metano', cor: '#6fa452', casas: [{ bits: gravarBits(Uint8Array.from({ length: 13 }, (_, i) => (i === 2 ? 0b11 : 0))) }] },
    { id: 'gas_vapor', cor: '#c9c9c9', desligado: true, casas: [{ bits: gravarBits(Uint8Array.from({ length: 13 }, (_, i) => (i === 5 ? 0b1 : 0))) }] },
  ],
}
const AVENTURA_DO_ESGOTO: Adventure = {
  version: ADVENTURE_VERSION,
  id: 'adv_esgoto',
  name: 'Esgoto de Tasmaturi',
  startSceneId: 's_esgoto',
  scenes: [{ id: 's_esgoto', name: 'Esgoto', file: 'map.json' }],
}

function cenaDoEsgoto(): MapData {
  return { ...createEmptyMap('map_esgoto', 'Esgoto', 640, 640, 64), tokens: [HEROI_DO_ESGOTO], props: [VALVULA_DO_ESGOTO], gas: GAS_DO_ESGOTO }
}

/**
 * O RALO QUE SUGA O GÁS (21/12/2026, `docs/planos/ralo-que-suga/PLANO.md` R6): o ralo de masmorra na casa do metano
 * do esgoto (alcance 1, só o metano), parado no arquivo, e a válvula com o evento 'ralo'. Pasta própria. Depois do
 * esgoto: as constantes dele já existem quando estas nascem.
 */
const PASTA_DO_NAVIO = `${MAPAS}/adv_navio`
const PASTA_DO_RALO = `${MAPAS}/adv_ralo`
const CASA_DO_RALO = { x: 6 * 64 + 32, y: 1 * 64 + 32 }
const RALO_DO_ESGOTO: MapData['props'][number] = { id: 'p_ralo', src: '', ...CASA_DO_RALO, width: 64, height: 64, linkedMapPath: null, mobilia: 'raloDeMasmorra', ralo: { ligado: true, alcance: 1, gas: 'gas_metano', paraNaParede: true } }
const LISTA_DA_VALVULA_DO_RALO: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ tipo: 'ralo', ligado: true, alvo: 'p_ralo', valor: 'sugar' }] }
const VALVULA_DO_RALO: MapData['props'][number] = { ...VALVULA_DO_ESGOTO, automacao: LISTA_DA_VALVULA_DO_RALO }
const AVENTURA_DO_RALO: Adventure = { ...AVENTURA_DO_ESGOTO, id: 'adv_ralo', name: 'Ralo do esgoto' }

function cenaDoRalo(): MapData {
  return { ...cenaDoEsgoto(), id: 'map_ralo', props: [RALO_DO_ESGOTO, VALVULA_DO_RALO] }
}

/**
 * CIDADE VIVA, contrato da V4 (`docs/planos/cidade-viva/PLANO.md`, Onda 4): a população da campanha (1 cidade, 2 zonas,
 * 3 consultados), a sala com prédio, os efeitos dos prédios e a área de gente com zona. Aventura própria, numa pasta
 * fora da campanha de cima.
 */
const PASTA_DA_CIDADE = `${MAPAS}/adv_cidade`
/** OS ENFEITES DA FESTA (30/12/2026): todos fora do padrão, com a música da biblioteca. */
const ENFEITES_DO_CAIS: EnfeitesDaFesta = { ligado: true, horas: ['tarde', 'noite'], palco: true, musicos: 2, roda: 'mastro', bandeirinhas: 3, lanternas: 2, cor: '#7fb8ff', musica: { fonte: 'pronto:radio', volume: 0.8, alcance: 9, desligado: true } }
const POPULACAO_DA_CIDADE: PopulacaoDaCampanha = {
  sessao: 2,
  cidades: [
    {
      id: 'cid_tasmaturi',
      nome: 'Vila Tasmaturi',
      semente: 'tasmaturi',
      epoca: 'medieval',
      moradores: 5000,
      zonas: [
        { id: 'z_cais', nome: 'Cais', uso: 'porto', padrao: 'pobre', moradores: 1500 },
        { id: 'z_mercado', nome: 'Mercado', uso: 'comercio', padrao: 'medio', moradores: 1200, porHora: { ligada: true, dia: 100, tarde: 70, noite: 5 } },
      ],
      consultados: [
        { zona: 'z_cais', n: 12, oficio: 'Pescador', desde: 1, vista: 2, memorias: [{ sessao: 1, texto: 'Viu o navio negro.' }] },
        { zona: 'z_cais', n: 731, oficio: 'Estivadora', desde: 2, vista: 2, memorias: [] },
        { zona: 'z_mercado', n: 44, oficio: 'Peixeira', desde: 1, vista: 1, memorias: [{ sessao: 1, texto: 'Vende fiado ao grupo.' }] },
      ],
      // O Construtor de cidade: o nome, a idade e a anotação que o mestre pôs numa pessoa do censo.
      mudados: [{ zona: 'z_cais', n: 12, nome: 'Rosa do Farol', dela: true, idade: 41, sai: 5, nota: 'Deve dinheiro ao mestre do cais.' }],
      // B8: a feira com outro número de bancas, a festa com o lugar escolhido e o toque de recolher.
      eventos: { feira: { ligado: true, valor: 60, bancas: 1 }, recolher: { ligado: true, valor: 5 }, festa: { ligado: false, valor: 70, onde: 'z_cais', enfeites: ENFEITES_DO_CAIS } },
      cenas: ['s_cais'],
    },
  ],
}
const TORRE_DO_CAIS: MapData['regions'][number] = {
  id: 'r_torre',
  points: [{ x: 64, y: 64 }, { x: 320, y: 64 }, { x: 320, y: 320 }, { x: 64, y: 320 }],
  tag: 'sala',
  fillColor: '#5a4a3a',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Torre do cais', roof: true, predio: { andares: 6, jeito: 'torre', material: 'pedra', corDaParede: '#9d968a', placa: true } },
}
const SOBRADO: PredioDaSala = { andares: 3, jeito: 'sobrado', material: 'enxaimel', placa: true }
const EFEITOS_DO_CAIS: EfeitosDosPredios = { veu: { ligado: true, valor: 50 }, janelas: { ligado: false, valor: 60 } }
const GENTE_DO_CAIS: NonNullable<MapData['gente']>[number] = { id: 'g_cais', sala: 'r_torre', quantidade: 12, zona: 'z_cais' }
/** SÓ ONDE O MESTRE PINTOU (30/12/2026, formato 53): outra zona num pedaço da mesma torre. */
const PEDACO_DA_TORRE: NonNullable<MapData['gente']>[number] = {
  id: 'g_mirante', sala: 'r_torre', quantidade: 4, zona: 'z_mirante', pedaco: manchaDasCasas([[1, 1], [2, 1], [1, 2]], { casa: 64, piso: 0 }) ?? undefined,
}
/** A RUA PINTADA (28/12/2026, formato 23): as casas dentro da área, no 1º piso e com um buraco no meio; o nome que o mestre deu a ela é do 30. */
const RUA_DO_CAIS: NonNullable<MapData['gente']>[number] = {
  id: 'rua-1', sala: 'rua-1', quantidade: 30, zona: 'z_cais',
  mancha: manchaDasCasas([[300, 40], [301, 40], [302, 40], [300, 41], [302, 41], [300, 42], [301, 42], [302, 42], [311, 42]], { casa: 64, piso: 1 }) ?? undefined,
  nome: 'Rua do Cais Velho',
}
/** QUEM MORA ONDE (26/12/2026): a casa numa Sala, outra num espaço só de paredes no 1º piso, e a loja com hora e dono fora do padrão, com tudo da LOJA COMPLETA (27/12). */
const MORADIA_DO_CAIS: NonNullable<MapData['moradia']> = {
  casas: [{ id: 'casa-1', lugar: { sala: 'r_torre' }, moradores: 5 }, { id: 'casa-2', lugar: { x: 320, y: 96, piso: 1 }, moradores: 2 }],
  lojas: [{ id: 'loja-1', lugar: { sala: 'r_torre' }, abre: ['tarde', 'noite'], dono: { casa: 'casa-2', n: 1 }, banca: 'pino-banca', fila: 3, equipe: { ajudantes: 2, vigia: true }, boato: { texto: 'O moinho acende sozinho.', ouviram: ['Ana'] }, paga: 0, pergunta: true, ficha: 't_lojista' }],
}
/** B8: a banca que a feira pôs na sala, para sair com ela, e as da rua pintada, em mais de uma fileira e com o tamanho que ela tinha (formato 30). */
const BANCAS_DO_CAIS: NonNullable<MapData['bancasDaFeira']> = [
  { sala: 'r_torre', pedidas: 1, ids: ['banca-1'] },
  { sala: 'rua-1', pedidas: 3, ids: ['banca-2', 'banca-3', 'banca-4', 'banca-5', 'banca-6', 'banca-7'], casas: 9 },
]
/** A FESTA NA RUA e a feira de outro lugar, que saiu e guarda a arrumação do mestre (30/12/2026, formato 53). */
const FESTA_DO_CAIS: NonNullable<MapData['festaNoMapa']> = [
  { sala: 'rua-1', pecas: [{ papel: 'palco', id: 'palco-1' }, { papel: 'lanternas', id: 'luz-1' }], pedidas: { palco: true, roda: 'mastro', bandeirinhas: 3, lanternas: 2, musicos: 2 }, cor: '#7fb8ff', musica: { fonte: 'pronto:radio', volume: 0.8, alcance: 9, desligado: true }, vez: 1, sairam: [{ papel: 'bandeirinhas', x: 320.5, y: 210, giro: 33.4, largura: 256 }] },
]
const guardadasDoCais = (): NonNullable<MapData['arrumacoesGuardadas']> => [
  { evento: 'feira', sala: 'r_antiga', props: [{ ...criarMovel('barraca', { x: 320, y: 200 }, 64, 'banca-guardada'), rotation: 90 }], feira: { sala: 'r_antiga', pedidas: 2, ids: ['banca-guardada', 'banca-apagada'] } },
]
/** A ficha que nasceu do lojista (População, fatia 3): o endereço dela no censo é o que liga a ficha ao que ela lembra. */
const LOJISTA_DO_CAIS: MapData['tokens'][number] = {
  id: 't_lojista',
  characterId: null,
  name: 'Lojista do cais',
  publicName: null,
  x: 200,
  y: 200,
  size: 1,
  image: null,
  color: '#8a5a3a',
  npc: true,
  censo: { semente: 'tasmaturi', zona: 'z_cais', n: 12 },
  vida: {
    jeito: 'vendedor',
    sala: 'r_torre',
    dia: { dia: { faz: 'dorme', onde: { t: 'movel', id: 'cama', x: 100, y: 100 } }, tarde: { faz: 'atende', onde: { t: 'movel', id: 'balcao', x: 200, y: 200 } }, noite: { faz: 'atende', onde: { t: 'movel', id: 'balcao', x: 200, y: 200 } } },
  },
}
const GUARDA_DO_CAIS: MapData['tokens'][number] = {
  id: 't_guarda_do_cais',
  characterId: null,
  name: 'Guarda do cais',
  publicName: null,
  x: 300,
  y: 200,
  size: 1,
  image: null,
  npc: true,
  vida: { jeito: 'guarda', falas: { ligada: true, estranha: 'Quem anda no cais?', alcanca: '' } },
}
const AVENTURA_DA_CIDADE: Adventure = {
  version: ADVENTURE_VERSION,
  id: 'adv_cidade',
  name: 'Vila Tasmaturi',
  startSceneId: 's_cais',
  scenes: [{ id: 's_cais', name: 'Cais', file: 'map.json' }],
  populacao: POPULACAO_DA_CIDADE,
}

/** As peças da torre: o pórtico (28/12/2026) que só apita com metal, o quadro de investigação, o extintor e o gaveteiro com chave (29/12/2026). */
const PORTICO_DO_CAIS: Prop = { ...criarMovel('porticoDetector', { x: 320, y: 480 }, 64, 'portico_do_cais'), mobiliaVersao: 'ligado', detector: { segundos: 4, som: 0.5, soMetal: true } }
const QUADRO_DO_CAIS: Prop = {
  ...criarMovel('quadroDeInvestigacao', { x: 200, y: 100 }, 64, 'quadro_do_cais'),
  quadro: {
    itens: [
      { id: 'q_foto', tipo: 'foto', imagem: `midia:${'a'.repeat(64)}.jpg`, legenda: 'O barco', x: 200, y: 100, vistoPor: ['Ana'] },
      { id: 'q_bilhete', tipo: 'bilhete', texto: 'Quem pagou o barqueiro?', de: 'Ana', x: 500, y: 100, vistoPor: 'todos' },
      { id: 'q_cartao', tipo: 'cartao', verbeteId: 'vb_barqueiro', copia: 'Barqueiro', x: 800, y: 400 },
    ],
    fios: [{ id: 'q_fio', de: 'q_foto', para: 'q_cartao', palavra: 'viu' }],
    bilhetesDelas: true,
  },
}
const EXTINTOR_DO_CAIS: Prop = { ...criarMovel('extintor', { x: 100, y: 100 }, 64, 'extintor_do_cais'), extintor: { cargas: 5, usadas: 2, alcance: 6 } }
const GAVETEIRO_DO_CAIS: Prop = { ...criarMovel('gaveteiroDeArquivo', { x: 400, y: 100 }, 64, 'gaveteiro_do_cais'), conteudo: { itens: [], moedas: 7, armadilha: null, abreCom: 'Chave do cais' } }
const PECAS_DO_CAIS: Prop[] = [PORTICO_DO_CAIS, QUADRO_DO_CAIS, EXTINTOR_DO_CAIS, GAVETEIRO_DO_CAIS]
/** A LOJA NA VITRINE (30/12/2026, formato 62) com as regras da casa e o livro (31/12/2026, formato 74): o que o mestre muda nela, fora do padrão. */
const LOJA_DO_CAIS = {
  id: 'pin_loja', x: 320, y: 320, kind: 'exclamacao', nome: 'Boticário do Cais', description: 'Sinos na porta.', image: null,
  loja: [
    { id: 'm_corda', nome: 'Corda', preco: '40', estoque: 3, prateleira: 'pr_2', destaque: true, expor: 'pe', novidade: true, defeito: 'Uma ponta desfiada.', comum: 5 },
    { id: 'm_frasco', nome: 'Frasco azul', preco: '1200', escondida: true, faixa: 'f_cais' },
  ],
  vitrine: {
    cenario: 'boticario', fundo: `midia:${MIDIA}`, quem: { nome: 'A dona do cais', imagem: `midia:${MIDIA}` }, jeito: 'orgulhoso', humor: 40, porPagina: 12,
    prateleiras: [{ id: 'pr_1', nome: 'Ervas' }, { id: 'pr_2', nome: 'Viagem' }],
    regras: { pechincha: { liga: true, valor: 25 }, troca: { liga: true }, caixa: { liga: true, valor: 650 }, fiado: { liga: true, valor: 90 }, leilao: { liga: true, valor: 45 } },
    casa: {
      caixa: { volta: 30, quandoAcaba: 'troca' },
      amizade: { faixas: [{ id: 'f_fora', nome: 'De fora', de: 0, desconto: 0, folga: 0 }, { id: 'f_cais', nome: 'Gente do cais', de: 30, desconto: 12, folga: 8 }] },
      fiado: { prazo: 10, quemNaoPaga: 'sobe' },
      leilao: { passo: 5 },
    },
    livro: {
      caixa: { tem: 240, dia: 12 },
      contas: [{ de: 'ficha_do_cais', nome: 'Aluna', amizade: 35, subiuEm: { compra: 12 }, limite: 80, fiados: [{ id: 'fi_1', valor: 45, dia: 12, vence: 22 }] }],
      encomendas: [{ id: 'en_1', de: 'ficha_do_cais', nome: 'Aluna', texto: 'Um sino', estado: 'proposta', item: { id: 'en_1', nome: 'Sino rachado', preco: '' }, preco: 120, sinal: 60, dias: 3 }],
    },
    noticias: [{ id: 'n_1', nome: 'Tempestade no mar', categoria: 'Viagem', pct: 30, ligada: true }],
    renovouNoDia: 12,
  },
} satisfies MapData['pins'][number]

function cenaDoCais(): MapData {
  return { ...createEmptyMap('map_cais', 'Cais', 640, 640, 64), regions: [TORRE_DO_CAIS], gente: [GENTE_DO_CAIS, RUA_DO_CAIS, PEDACO_DA_TORRE], festaNoMapa: FESTA_DO_CAIS, arrumacoesGuardadas: guardadasDoCais(), predios: EFEITOS_DO_CAIS, epoca: 'moderno', moradia: MORADIA_DO_CAIS, bancasDaFeira: BANCAS_DO_CAIS, tokens: [LOJISTA_DO_CAIS], props: PECAS_DO_CAIS }
}
