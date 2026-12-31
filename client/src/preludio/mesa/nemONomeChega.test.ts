/**
 * A VARREDURA DO SEGREDO (24/12/2026): de um verbete oculto, NEM O NOME chega aos jogadores. Um teste só, e os caminhos
 * saem do código, não de uma lista à mão: tudo o que o Prelúdio põe na mesa (os tipos de `janela/protocolo.ts`), tudo o
 * que um jogador pode mandar (os `case` de `leitorDoJogador.ts`) e tudo o que o mestre pode fazer na sala (os métodos de
 * `createHostSession`). A isca está no nome, no resumo e no texto de cada verbete oculto, e é procurada em toda mensagem
 * que sai para um jogador, com conta e sem.
 *
 * Nasceu um caminho novo? O teste cai até alguém ensinar a ele como exercitá-lo (`COMO_POR`, `VALORES`, `CORPO_PROPRIO`),
 * ou escrever por que ele não carrega nada do Prelúdio. Dados inventados (repositório público).
 */
import { beforeAll, expect, it, vi } from 'vitest'
import { itensParaJogador } from '../../lib/batalha/itemNaBatalha'
import { definirMunicoesDasArmas } from '../../lib/batalha/municoesDoAcervo'
import { trocaDeNomes } from '../../lib/batalha/nomesParaOJogador'
import { novoDesafio } from '../../lib/desafios'
import { itemDoAcervoNoMapa, objetoDeItem, pinoDeItem } from '../../lib/itemNoMapa'
import { itemParaDar } from '../../lib/itemParaDar'
import { applyItemChange, darDoAcervoChange, type ItemChange } from '../../lib/items'
import { converterFichas } from '../../lib/itens/conversao/ficha'
import { semAsPecasDoEfeito } from '../../lib/leituraDoItem'
import { createEmptyMap } from '../../lib/mapFactory'
import { mochilaComAVagaEditada } from '../../lib/mochila/editarVaga'
import { comAsCopiasEmDia, fichaComOEfeitoDoItem } from '../../lib/mochila/efeitoNasCopias'
import { sala } from '../../lib/perigoPlanta.fixture'
import { mapForImageExport } from '../../lib/mapImageExport'
import { nomesParaFalar } from '../../lib/nomesParaFalar'
import { TIPOS_DE_CAIXA } from '../../lib/preparo/fluxo'
import { mudancasDeTudo, mudancasDoNomeERetrato, mudancasDoPublico, paraMostrarAParte } from '../../lib/preparo/mostrarOVerbete'
import { podeIrAoJogador } from '../../lib/preparo/pacoteDoJogador'
import type { Personagem } from '../../lib/personagem'
import { mudancasParaRevelar } from '../../lib/preparo/preludioDaMesa'
import { comRetrato as comEsteRetrato } from '../../lib/preparo/retratoDaForma'
import { alvoDaForma, alvoDaSecao, alvoDoVerbete, comRevelacoes, revelacoesPorAlvo, reveladoVazio, type ParaQuem } from '../../lib/preparo/revelado'
import { ARQUIVO_DO_REVELADO, type Fluxo, type Revelado, type TipoDeVerbete, type Verbete } from '../../lib/preparo/tipos'
import { cleanTradeTerms, tradeChange } from '../../lib/troca'
import { cassinoDaPeca } from '../../minigames/cassino/tipos'
import { createHostSession } from '../../net/hostSession'
import { mapaComObjetoAberto, type AppliedObjetoAberto } from '../../net/objetoNoHost'
import { parsePlayerMessage } from '../../net/protocol'
import fonteDoLeitorDoJogador from '../../net/protocolo/leitorDoJogador.ts?raw'
import type { AppliedPassagem } from '../../net/sessao/passagemNaSessao'
import type { FraseQueRoda, PassoDosPinos } from '../../net/sessao/pinosNaSessao'
import { desafioDePuzzleDoMapa, mapaComPuzzle, progressoDoDesafio, type AppliedPuzzle } from '../../net/puzzleNoHost'
import { barcoPadrao } from '../../puzzles/barco/barco'
import { idDaPeca } from '../../puzzles/doMotor/idDaPeca'
import { misturaPadrao } from '../../puzzles/mistura/mistura'
import type { Puzzle } from '../../puzzles/tipos'
import { comPassagemNoMapa } from '../../regras/abreEFecha/trocar'
import { ehEfeitoDoPino, type EfeitoDoPino } from '../../regras/automacao/doPino'
import { pegosPelasBalas } from '../../regras/canhao'
import { girar } from '../../regras/cassino/rolos'
import { ESCOLHAS_PADRAO } from '../../regras/cidade/gestos'
import { N, X, Y } from '../../regras/cidade/modelos'
import { nomeDoLugar } from '../../regras/cidade/paredes'
import { posicionar } from '../../regras/ferrovia/composicao'
import { comAParteAVista, quemEstaEmCima, type TremNaCena } from '../../regras/ferrovia/naCena'
import { percursoDoTrem } from '../../regras/ferrovia/percurso'
import { ESCONDIDO_PELO_MESTRE } from '../../regras/itemEscondido'
import { itemDaOferta } from '../../regras/itemDoAcervoParaElas'
import type { GestoDoMestre } from '../../regras/loja/agir'
import { escondido, itemComNomeDoMestre, itemEmDia } from '../../regras/nomeDoVerbete'
import { FAZERES, listaDaFrase } from '../../regras/pinos/frases'
import { virarNovo } from '../../regras/pinos/molde'
import { LUGAR_INTEIRO, soONome, type LigacaoComVerbete } from '../../regras/reveladoNoPino'
import type { CarriedItem, ColheitaDoObjeto, Desafio, MapData, Pin, PinItem, Prop, Token, Trilho } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import type { Trem } from '../../types/mapa/trens'
import type { ComoVaiAoMapa, TipoParaOMapa } from '../janela/protocolo'
import fonteDoProtocolo from '../janela/protocolo.ts?raw'

// Com o cassino escondido a máquina não abre: a varredura vale para o dia em que a chave ligar.
vi.mock('../../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))
// O mesmo com a grade e a jaula, que ainda são só enfeite.
vi.mock('../../regras/abreEFecha/chave', () => ({ GRADES_QUE_ABREM: true }))
vi.mock('../midia', () => ({ prepararMidia: vi.fn(async () => null), urlDaMidia: () => null }))
const mapasFeitos = vi.hoisted(() => [] as unknown[])
vi.mock('@tauri-apps/api/path', async (original) => ({ ...(await original<typeof import('@tauri-apps/api/path')>()), join: async (...partes: string[]) => partes.join('/') }))
vi.mock('../../lib/fsDaJanela', async (original) => ({ ...(await original<typeof import('../../lib/fsDaJanela')>()), exists: async () => false }))
vi.mock('../../lib/mapFileIO', async (original) => ({
  ...(await original<typeof import('../../lib/mapFileIO')>()),
  mapDirFor: async (id: string) => `maps/${id}`,
  listSavedMaps: async () => [],
  saveMapToAppData: async (mapa: unknown) => void mapasFeitos.push(mapa),
}))

const { usePreludio } = await import('../estado/preludio')
const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
const { useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { useAcervoDeItensStore } = await import('../../stores/acervoDeItensStore')
const { usePreludioNaMesa } = await import('../../stores/preludioNaMesaStore')
const { pinoDaColocacao, terminarColocacao } = await import('../../stores/colocacaoDoPreludio')
const { cravarPinoPeloGesto } = await import('../../stores/pinoPeloGesto')
const { colocarPecaDoAcervo, extrasDoTokenParaOAcervo } = await import('../../stores/criarToken')
const { porSecaoNaMesa, porVerbeteNaMesa } = await import('../janela/porNaMesa')
const { useQuadros } = await import('../quadro/estadoDosQuadros')
const { fazerMapa } = await import('../janela/mapaQueNasce')
const { lerPedidoDeMapa } = await import('../janela/protocolo')
const { contarMapaNaTela } = await import('./mapaNaTela')
const { ligarPinosLigados } = await import('./pinosLigados')

/** Uma sala por caminho, umas 260: folgado para a máquina cheia. */
const PRAZO_MS = 60_000

/** Os textos entre aspas simples de `trecho`. */
const entreAspas = (trecho: string | undefined) => [...(trecho ?? '').matchAll(/'([^']+)'/g)].map((um) => um[1] ?? '')

// ─── Os verbetes ─────────────────────────────────────────────────────────────

const texto = (...content: unknown[]) => ({ type: 'doc', content: [{ type: 'paragraph', content }] }) as const
const palavra = (text: string) => ({ type: 'text', text })
const mencao = (id: string) => ({ type: 'mencao', attrs: { verbeteId: id, rotulo: `ISCA-ROTULO-${id}` } })

function verbete(tipo: TipoDeVerbete, id: string, titulo: string, conteudo: unknown): Verbete {
  const base = verbeteNovo(tipo, id, { campanhas: ['camp'], ordem: 1 })
  return { ...base, id, titulo, formas: [{ id: 'f', nome: `${titulo}-FORMA`, resumo: `${titulo}-RESUMO`, imagens: [], secoes: [{ id: 's', titulo: `${titulo}-SECAO`, segredo: false, texto: conteudo as never }] }], formaAtivaId: 'f' } // o texto é o JSON do editor, inventado aqui
}

/** O fluxo da sessão (25/12/2026): uma caixa de cada tipo, com o que cada uma liga, e o que está escrito nas setas. */
const FLUXO_OCULTO: Fluxo = {
  caixas: TIPOS_DE_CAIXA.map((tipo) => ({ id: `ISCA-CAIXA-${tipo}`, tipo, texto: `ISCA-FLUXO-${tipo}`, x: 0, y: 0, cena: { chave: 'ISCA-CHAVE', sceneId: 's' }, verbetes: ['vb-pessoa'] })),
  setas: TIPOS_DE_CAIXA.slice(1).map((tipo) => ({ id: `ISCA-SETA-${tipo}`, de: 'ISCA-CAIXA-cena', para: `ISCA-CAIXA-${tipo}`, rotulo: `ISCA-ROTULO-DA-SETA-${tipo}` })),
  caminho: ['ISCA-CAIXA-cena', 'ISCA-CAIXA-escolha'],
}

/** Um oculto de cada tipo de verbete. Tipo novo: o TypeScript pede o dele. */
const OCULTOS: Readonly<Record<TipoDeVerbete, Verbete>> = {
  personagem: verbete('personagem', 'vb-pessoa', 'ISCA-PESSOA', texto(palavra('ISCA-TEXTO'))),
  lugar: verbete('lugar', 'vb-lugar', 'ISCA-LUGAR', texto(palavra('ISCA-TEXTO'))),
  item: verbete('item', 'vb-item', 'ISCA-ITEM', texto(palavra('ISCA-TEXTO'))),
  faccao: verbete('faccao', 'vb-grupo', 'ISCA-GRUPO', texto(palavra('ISCA-TEXTO'))),
  pagina: verbete('pagina', 'vb-pagina', 'ISCA-PAGINA', texto(palavra('ISCA-TEXTO'))),
  sessao: { ...verbete('sessao', 'vb-sessao', 'ISCA-SESSAO', texto(palavra('ISCA-TEXTO'))), sessao: { revelarHoje: [], aconteceu: [{ id: 'ev', texto: 'ISCA-ACONTECEU' }], fluxo: FLUXO_OCULTO } },
}
const ocultos = Object.values(OCULTOS)
/** Revelado a todos, e cita todos os ocultos e um apagado: é ele que prova que a varredura enxerga o que chega. */
const REVELADO = verbete('lugar', 'vb-praca', 'Praça', texto(palavra('Na praça mora '), ...[...ocultos.map((um) => um.id), 'vb-apagado'].map(mencao)))

// ─── O que o Prelúdio põe na mesa ────────────────────────────────────────────

/** Cada jeito de pôr, pelo caminho de verdade. Tipo novo no protocolo: o TypeScript e a conferência abaixo pedem o dele. */
const COMO_POR: Readonly<Record<ComoVaiAoMapa | TipoParaOMapa, () => Promise<void>>> = {
  token: () => porUm(() => porVerbeteNaMesa(1, { verbeteId: OCULTOS.personagem.id, formaId: 'f' }, 'token', null)),
  item: () => porUm(() => porVerbeteNaMesa(1, { verbeteId: OCULTOS.item.id, formaId: 'f' }, 'item', null)),
  lugar: () => porUm(() => porVerbeteNaMesa(1, { verbeteId: OCULTOS.lugar.id, formaId: 'f' }, 'lugar', null)),
  exclamacao: () => porSecoes('exclamacao'),
  interrogacao: () => porSecoes('interrogacao'),
}
/** O que o Prelúdio pede à mesa: `põe` está em `COMO_POR`; `mostra` é o "Ler agora" (`showPin`) e a imagem do quadro (`mostrarImagem.test.ts`); `mapa`, o que nasce de uma moldura, tem teste próprio; o resto não leva nada aos jogadores. */
const PEDIDOS_DO_PRELUDIO: Readonly<Record<string, 'põe' | 'mostra' | 'mapa' | 'nada'>> = {
  'por-no-mapa': 'põe', 'por-verbete': 'põe', 'ler-agora': 'mostra', 'mostrar-imagem': 'mostra', 'fazer-mapa': 'mapa',
  ola: 'nada', 'cancelar-por': 'nada', ping: 'nada', 'ir-a-mesa': 'nada', 'ir-a-ficha': 'nada', mudou: 'nada', gravou: 'nada', 'gravar-ficha': 'nada', 'estou-em': 'nada', 'retrato-no-boneco': 'nada',
}

const QUANDO = '2026-12-24T11:00:00.000Z'
let proximo = 0
async function porUm(pedir: () => Promise<string | null>): Promise<void> {
  expect(await pedir()).toBeNull()
  // O clique no mapa, como `pixi/canvas/ponteiro/apertar.ts`: um em cada casa em volta das fichas.
  proximo += 1
  const cru: Pin = { id: `posto-${proximo}`, x: 175 + (proximo % 4) * 50, y: 175 + Math.floor(proximo / 4) * 50, kind: 'exclamacao', description: '', image: null }
  expect(cravarPinoPeloGesto(pinoDaColocacao(cru))).toBe(true)
  terminarColocacao('posto')
}
async function porSecoes(kind: TipoParaOMapa): Promise<void> {
  for (const um of [...ocultos, REVELADO]) {
    const pedir = () => porSecaoNaMesa(1, { verbeteId: um.id, formaId: 'f', secaoId: 's' }, kind)
    // A página de sessão (o roteiro do mestre) não vai ao mapa de jeito nenhum.
    if (podeIrAoJogador(um)) await porUm(pedir)
    else expect(await pedir()).toBe('Seção de segredo não vai ao mapa.')
  }
}

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 225, size: 1, image: null })
let mapaPosto: MapData

beforeAll(async () => {
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  // O mapa feito de uma moldura leva o nome dela, que pode ser o de um oculto: o nome do mapa e o da cena também são isca.
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'ISCA-MAPA', 20, 20, 50), tokens: [ficha('ana', 225), ficha('caio', 275)] })
  contarMapaNaTela(true, 'C:/appdata/maps/m/map.json')
  useAcervoDeItensStore.setState({ podeGravar: true, itens: [], salvarItem: async () => undefined } as never) // só o que `prepararVerbeteNaMesa` usa
  const revelado = comRevelacoes(reveladoVazio(), [alvoDoVerbete('vb-praca'), alvoDaForma('vb-praca', 'f'), alvoDaSecao('vb-praca', 'f', 's')].map((alvo) => ({ alvo, para: 'todos' as const })), '2026-12-24T10:00:00.000Z')
  usePreludio.setState({
    carga: { t: 'pronta' },
    campanhas: [{ id: 'camp', nome: 'Campanha', cor: null }],
    verbetes: new Map([...ocultos, REVELADO].map((um) => [um.id, um])),
    revelados: new Map([['camp', { revelado, soLeitura: null }]]),
    // A linha do tempo é só do mestre: nem o segredo dela, nem o nome de uma era, têm por onde sair.
    tempo: { tempo: { formato: 1, eras: [{ id: 'era-isca', nome: 'ISCA-ERA', campanhaId: 'camp' }], faixas: [], eventos: [{ id: 'ev-isca', titulo: 'ISCA-EVENTO', quando: { era: 'era-isca', ano: 1524 }, verbetes: ['vb-praca'], resumo: 'ISCA-RESUMO', segredo: true, campanhaId: 'camp' }] }, soLeitura: null },
    // O quadro da sessão do mapa aberto também é só do mestre: a moldura em que ele nasceu, e o que está escrito e posto nela.
    mapasDasMolduras: [{ chave: 'm', quadroId: 'q-isca', molduraId: 'shape:m', moldura: 'ISCA-MOLDURA', sceneId: 'ISCA-CENA', itens: ocultos.map((um) => um.id) }],
    sessoesDasCenas: [{ chave: 'm', sceneId: 'ISCA-CENA', sessaoId: 'ISCA-SESSAO' }],
    relerDoDisco: async () => undefined,
  } as never) // idem: o Prelúdio já lido
  const leitura = {
    molduras: [{ formaId: 'shape:m', nome: 'ISCA-MOLDURA', dentroDe: null }],
    cartoes: ocultos.map((um) => ({ formaId: `shape:${um.id}`, verbeteId: um.id, molduraId: 'shape:m' })),
    escritos: (['nota', 'texto', 'seta'] as const).map((tipo) => ({ formaId: `shape:${tipo}`, tipo, texto: `ISCA-QUADRO-${tipo}`, molduraId: tipo === 'seta' ? null : 'shape:m' })),
    imagens: [{ formaId: 'shape:ISCA-IMAGEM', molduraId: 'shape:m', midia: 'midia/ISCA-MIDIA.png', proporcao: 1 }],
  }
  useQuadros.setState({ lista: { t: 'pronta', quadros: [{ id: 'q-isca', nome: 'ISCA-QUADRO', campanhaId: 'camp', sessaoId: null, contagem: null, leitura, planta: false, aviso: null, lixeira: null }] } })
  for (const por of Object.values(COMO_POR)) await por()
  await vi.waitUntil(() => usePreludioNaMesa.getState().mesa !== null)
  mapaPosto = useMapStore.getState().map
})

it('os jeitos de pôr na mesa são os do código', () => {
  const protocolo = fonteDoProtocolo
  const uniao = (nome: string) => entreAspas(new RegExp(`export type ${nome} = ([^\\n]+)`).exec(protocolo)?.[1])
  expect(Object.keys(COMO_POR).sort()).toEqual([...uniao('ComoVaiAoMapa'), ...uniao('TipoParaOMapa')].sort())
  const pedidos = [...protocolo.matchAll(/readonly de: 'preludio';.*?readonly tipo: '([^']+)'/g)].map((um) => um[1])
  expect([...new Set(pedidos)].sort()).toEqual(Object.keys(PEDIDOS_DO_PRELUDIO).sort())
  // Todos foram para o mapa: 3 inteiros (o token, o item e o lugar) e 6 seções de cada tipo.
  expect([mapaPosto.tokens.length - 2, mapaPosto.pins.length + mapaPosto.props.length]).toEqual([1, 14])
})

it('o mapa que nasce de uma moldura não sabe quem falta posicionar', async () => {
  // A lista da moldura fica no Prelúdio: nem quem a mandar no pedido a faz entrar no arquivo do mapa, que vai à exportação e ao recorte do jogador.
  const pedido = lerPedidoDeMapa({ chave: 'map_00000000-0000-4000-8000-000000000009', nome: 'Praia', pasta: null, fundo: null, itens: ocultos.map((um) => um.id), moldura: OCULTOS.lugar.titulo })
  expect(pedido === null ? 'pedido recusado' : await fazerMapa(pedido)).toBeNull()
  expect(mapasFeitos).toHaveLength(1)
  expect(JSON.stringify(mapasFeitos)).not.toMatch(/ISCA|vb-/)
})

// ─── A sala ──────────────────────────────────────────────────────────────────

type Sessao = ReturnType<typeof createHostSession>

/** A outra cena da aventura, para onde o mestre manda gente. Só o "Nome para os jogadores" (`publicName`) sai, e esta não tem. */
const OUTRA_CENA = { sceneId: 's2', name: 'ISCA-FUNDO', map: createEmptyMap('m2', 'ISCA-FUNDO', 20, 20, 50) }

/** O canhão do grupo, com a Ana e o Caio encostados e uma isca no alvo: o tiro dela vai até o fim. Não conta entre as coisas postas. */
const CANHAO: Prop = { id: 'canhao', src: '', x: 250, y: 285, width: 150, height: 75, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'grupo', quem: 'todos', recarga: 4, municao: 'Bala de canhão' } }
/** A Ana e o Caio têm munição: cada tiro mexe na mochila e a conta dela viaja. */
const COM_BALAS: Readonly<Record<string, number>> = { ana: 99, caio: 77 }
const comBalas = (um: Token): Token => {
  const quantidade = COM_BALAS[um.id]
  return quantidade === undefined ? um : { ...um, mochila: [...(um.mochila ?? []), { id: `balas-${um.id}`, nome: 'Bala de canhão', quantidade }] }
}
const ALVO_DO_CANHAO = { x: 650, y: 285 }
/** Quem a Ana vê pelo nome, ao lado da isca: o resultado do tiro chega a ela com este nome só. */
const A_VISTA_NO_ALVO: Token = { id: 'a-vista-no-alvo', characterId: null, name: 'Estivador', ...ALVO_DO_CANHAO, size: 1, image: null }
const comOCanhao = (map: MapData): MapData => ({
  ...map,
  props: [...map.props, CANHAO],
  tokens: [...map.tokens.map(comBalas), ...map.tokens.filter((um) => um.nomeDoVerbete !== undefined).map((um) => ({ ...um, ...ALVO_DO_CANHAO, id: 'isca-no-alvo' })), A_VISTA_NO_ALVO],
})

/** O caça-níqueis encostado na Ana, com o item do verbete oculto junto do prêmio grande, do jeito que ele está no Acervo. Não conta entre as coisas postas. */
const CACA_NIQUEIS: Prop = { id: 'caca-niqueis', src: '', x: 225, y: 175, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'cacaNiquelAntigo' }
const PINO_DO_CASSINO = 'pino-do-cassino'
/** O painel de keno, com o mesmo prêmio: a rodada é da mesa inteira, e a cartela tem mensagens só dela. */
const PAINEL_DE_KENO: Prop = { ...CACA_NIQUEIS, id: 'painel-de-keno', width: 150, mobilia: 'painelDeKeno' }
const PINO_DO_KENO = 'pino-do-keno'
/** O globo de bingo, com o mesmo prêmio: a foto da rodada leva o nome de quem gritou e de quem ganhou. */
const GLOBO: Prop = { ...CACA_NIQUEIS, id: 'globo-de-bingo', mobilia: 'globoDeBingo' }
const PINO_DO_BINGO = 'pino-do-bingo'
/** A máquina de pachinko, com o mesmo prêmio: a foto da mesa e cada bola são só dela. */
const PACHINKO: Prop = { ...CACA_NIQUEIS, id: 'maquina-de-pachinko', mobilia: 'maquinaDePachinko' }
const PINO_DO_PACHINKO = 'pino-do-pachinko'
const PREMIO_DO_ACERVO = { id: 'item_verbete_vb-item', nome: 'ISCA-ITEM', descricao: 'ISCA-TEXTO' }
const APOSTA = { valor: 1, linhas: 1 }
/** Onde cada rolo para, para toda puxada sair com o prêmio grande: procurado nas fitas de verdade. */
const PARADAS = [0, 1, 2].map((rolo) => Array.from({ length: 200 }, (_, i) => i / 200).find((onde) => girar('antigo', 'cassino', APOSTA, 0, () => onde).giro.rodadas[0]?.janela[rolo]?.[1] === 'sete') ?? 0)
const comOCassino = (map: MapData): MapData => ({
  ...map,
  props: [...map.props, CACA_NIQUEIS, PAINEL_DE_KENO, GLOBO, PACHINKO],
  tokens: map.tokens.map((um) => (um.id === 'ana' ? { ...um, moedas: 50 } : um)),
  desafios: [
    { ...novoDesafio(PINO_DO_CASSINO, 'cassino', { tipo: 'objeto', propId: CACA_NIQUEIS.id }), minigame: { ...cassinoDaPeca('antigo'), premioItemId: PREMIO_DO_ACERVO.id } },
    { ...novoDesafio(PINO_DO_KENO, 'cassino', { tipo: 'objeto', propId: PAINEL_DE_KENO.id }), minigame: { ...cassinoDaPeca('keno'), premioItemId: PREMIO_DO_ACERVO.id } },
    { ...novoDesafio(PINO_DO_BINGO, 'cassino', { tipo: 'objeto', propId: GLOBO.id }), minigame: { ...cassinoDaPeca('bingo'), premioItemId: PREMIO_DO_ACERVO.id, bingo: { mostraFaltas: true } } },
    { ...novoDesafio(PINO_DO_PACHINKO, 'cassino', { tipo: 'objeto', propId: PACHINKO.id }), minigame: { ...cassinoDaPeca('pachinko'), premioItemId: PREMIO_DO_ACERVO.id } },
  ],
  cassino: { modo: 'moedas', contas: [{ de: 'ana', nome: 'ana', compradas: 500 }] },
})

/**
 * O ITEM DO ACERVO QUE O MESTRE GUARDOU NA MESA (26/12/2026): a cópia dele tem o nome de verdade e só o id diz de que verbete
 * nasceu. Uma peça para cada lugar de onde ele sai sem o mestre entregar, mais o NPC que o entrega, tudo ao lado da Ana. Não
 * conta entre as coisas postas pelo Prelúdio.
 */
/** O que ele é e faz, além do texto do verbete: a frase do efeito, a nota do mestre e a categoria também são dele. */
const O_QUE_ELE_FAZ = { descricao: PREMIO_DO_ACERVO.descricao, categoria: 'ISCA-TEXTO-CATEGORIA', efeitoResumo: 'ISCA-TEXTO-EFEITO', notaDaVaga: 'ISCA-TEXTO-NOTA' }
/** A primeira foto da galeria: sem retrato, é ela que o item leva para o mapa e para o Acervo. */
const FOTO = 'b'.repeat(64)
const DO_ACERVO: PinItem = { nome: PREMIO_DO_ACERVO.nome, itemId: PREMIO_DO_ACERVO.id, imagem: `midia:${FOTO}.png`, ...O_QUE_ELE_FAZ }
const aoLado = (id: string, resto: Partial<Prop> = {}): Prop => ({ id, src: '', x: 225, y: 185, width: 40, height: 40, rotation: 0, linkedMapPath: null, ...resto })
const seColhe = (sai: ColheitaDoObjeto['sai']): ColheitaDoObjeto => ({ itens: [{ id: 'linha', item: DO_ACERVO, quantidade: 1 }], vezes: 'sempre', para: 'jogador', sai })
function puzzleAoLado(id: string, mudanca: Partial<Puzzle>): Desafio {
  const novo = novoDesafio(id, 'puzzle', { tipo: 'objeto', propId: 'mesa-de-' + id })
  if (novo.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const { puzzle } = novo.minigame
  return { ...novo, minigame: { ...novo.minigame, puzzle: { ...puzzle, encaixes: [], troca: null, ...mudanca, desfecho: { ...puzzle.desfecho, itens: [{ item: DO_ACERVO, quantidade: 1 }] } } } }
}
const PUZZLES = [
  puzzleAoLado('troca', { troca: { guarda: PREMIO_DO_ACERVO.id, peso: 1, pesos: { pedra: 1 }, x: 50, y: 50 } }),
  puzzleAoLado('botoes', { futuro: { tipo: 'combinacao', forma: 'botoes', rotulos: ['I', 'II'], resposta: [0] } }),
  puzzleAoLado('encaixe', { regra: 'lugarCerto', encaixes: [{ id: 'fenda', x: 50, y: 50, t: 12, forma: 'quadrado', jeito: 'peca', itemId: PREMIO_DO_ACERVO.id }] }),
  puzzleAoLado('receita', { futuro: { ...misturaPadrao(), modo: 'receita', ingredientes: [{ itemId: PREMIO_DO_ACERVO.id, nome: PREMIO_DO_ACERVO.nome }] } }),
  puzzleAoLado('estaleiro', { futuro: { ...barcoPadrao(), avarias: [{ id: 'casco', materiais: [{ itemId: PREMIO_DO_ACERVO.id, nome: PREMIO_DO_ACERVO.nome, quantidade: 1 }], escondida: false }] } }),
]
const BANCA: Pin = { id: 'banca', x: 225, y: 225, kind: 'exclamacao', description: '', image: null, loja: [{ id: 'mercadoria', nome: PREMIO_DO_ACERVO.nome, preco: '1', acervo: { itemId: PREMIO_DO_ACERVO.id, imagem: DO_ACERVO.imagem, ...O_QUE_ELE_FAZ } }] }
/** A mesma mercadoria no balcão de uma loja da População: quem atende vende na hora, sem o mestre, e compra da mochila. */
const BANCA_DO_LOJISTA: Pin = { id: 'banca-do-lojista', x: 225, y: 225, kind: 'exclamacao', description: '', image: null, loja: [{ id: 'mercadoria', nome: PREMIO_DO_ACERVO.nome, preco: '10', acervo: { itemId: PREMIO_DO_ACERVO.id, imagem: DO_ACERVO.imagem, ...O_QUE_ELE_FAZ } }] }
const LOJISTA: Token = { id: 'lojista', characterId: null, name: 'Lojista', x: 225, y: 275, size: 1, image: null }
/** O que ela já leva sem saber o que é: a peça do verbete oculto, e a que o mestre escondeu à mão. */
const SEM_SABER: readonly CarriedItem[] = [
  { id: 'do-verbete', ...escondido(DO_ACERVO, 'vb-item') },
  { id: 'do-mestre', ...escondido({ nome: 'ISCA-TABUA', itemId: 'tabua' }, ESCONDIDO_PELO_MESTRE) },
]
/**
 * AS JAULAS que a mão da Ana alcança (26/12/2026): a trancada, que só abre com uma chave de nome secreto, e a destrancada, que
 * abre. Não contam entre as coisas postas pelo Prelúdio.
 */
const JAULAS = [
  aoLado('jaula-trancada', { mobilia: 'jaulaDeChao', mobiliaVersao: 'fechadaVazia', abreEFecha: { trancado: true, chave: 'ISCA-CHAVE', jogador: true } }),
  aoLado('jaula-livre', { mobilia: 'jaulaDeChao', mobiliaVersao: 'fechadaVazia', abreEFecha: { chave: 'ISCA-CHAVE', dano: 7, jogador: true } }),
]
const COM_O_ITEM_DO_ACERVO = ['bau', 'horta', 'sorteio', ...PUZZLES.map((um) => um.id), BANCA.id, BANCA_DO_LOJISTA.id, LOJISTA.id]
const comOItemDoAcervo = (map: MapData): MapData => ({
  ...map,
  props: [
    ...map.props,
    aoLado('bau', { mobilia: 'bau', conteudo: { itens: [{ item: DO_ACERVO, quantidade: 1 }], moedas: 0, armadilha: null } }),
    aoLado('horta', { mobilia: 'horta', colheita: seColhe('tudo') }),
    aoLado('sorteio', { mobilia: 'horta', colheita: seColhe('sorteado') }),
    ...PUZZLES.map((um) => aoLado('mesa-de-' + um.id)),
    ...JAULAS,
    aoLado('balcao', { mobilia: 'balcao', y: 145, width: 80 }),
  ],
  regions: [...map.regions, sala('sala-da-loja', '', 0, 0, 1000, 1000)],
  moradia: { ...map.moradia, lojas: [{ id: 'loja', lugar: { sala: 'sala-da-loja' }, balcao: 'balcao', banca: BANCA_DO_LOJISTA.id, ficha: LOJISTA.id, boato: { texto: 'O moinho acende sozinho.' } }] },
  pins: [...map.pins, BANCA, BANCA_DO_LOJISTA],
  tokens: [...map.tokens.map((um) => (um.id === 'ana' ? { ...um, mochila: [...(um.mochila ?? []), { id: 'pedra', nome: 'Pedra', itemId: 'pedra' }, { id: 'corda', nome: 'Corda', itemId: 'corda', preco: 30 }] } : um)), LOJISTA],
  desafios: [...(map.desafios ?? []), ...PUZZLES],
})

/** O TREM parado ao lado da Ana (28/12/2026), ao alcance do pé dela: o nome dele e o da linha são só do mestre. Não conta entre as coisas postas. */
const LINHA: Trilho = { id: 'ISCA-TRILHO', nome: 'ISCA-LINHA', tipo: 'carga', bitola: 1.4, pontos: [{ x: 0, y: 370 }, { x: 1000, y: 370 }] }
const TREM: Trem = { id: 'ISCA-TREM', nome: 'ISCA-NOME-DO-TREM', trilho: LINHA.id, pos: 0, sentido: 1, velocidade: 6, vagoes: [{ id: 'ISCA-VAGAO', tipo: 'diesel' }] }
const comOTrem = (map: MapData): MapData => ({ ...map, trilhos: [LINHA], trens: [TREM] })
function trensParados(map: MapData): TremNaCena[] {
  const percurso = percursoDoTrem(map.trilhos, LINHA.id, map.grid)
  if (percurso === null) throw new Error('esperava a linha do trem')
  const parado = { trem: TREM, piso: 0, andando: false, quando: 0, carros: comAParteAVista(percurso, posicionar(percurso, TREM.vagoes, 12 * map.grid, 1, map.grid)) }
  return [{ ...parado, bordo: quemEstaEmCima(map.tokens, parado, map.grid), portas: 0 }]
}
/** O número que a Ana recebeu para o vagão; o do Caio é outro. */
const vagaoDaAna = (sala: Sala) => Number(/"clientId":"c-ana","msg":\{"type":"trem\.vista","t":\d+,"v":\[\[(\d+)/.exec(sala.saidas.join())?.[1])

/**
 * A CASA DA CIDADE que o mestre já abriu e que para a Ana é só um telhado (29/12/2026), ao alcance da mão dela: o bairro, a
 * sala e o que há lá dentro são só do mestre. Não conta entre as coisas postas.
 */
const TELHADO: CasaLeve = [1, 6, 11.25, 0, 0, 0, 0, 2, 0]
const comACasaDaCidade = (map: MapData): MapData => ({
  ...map,
  cidade: {
    grade: 20, proximo: 3, casas: [], quintal: [], abertas: [{ c: TELHADO, sala: 'ISCA-CASA' }],
    bairros: [{ id: 2, nome: 'ISCA-BAIRRO', contorno: [[3, 8], [9, 8], [9, 14], [3, 14]], semente: 1, escolhas: ESCOLHAS_PADRAO, paleta: 'barro', vazios: [], ruasDele: [] }],
  },
  regions: [...map.regions, sala('ISCA-CASA', 'ISCA-SALA', 80, 175, 160, 275)],
  pins: [...map.pins, { id: 'no-cofre', x: 120, y: 225, kind: 'exclamacao', description: 'ISCA-COFRE', image: null }],
})
const NA_PORTA = { casa: nomeDoLugar(TELHADO[X], TELHADO[Y]) }

/**
 * OS PINOS NOVOS (31/12/2026): os que o Prelúdio pôs, virados para o jeito novo, com tudo o que uma frase sabe pedir ao pino e com o item do
 * verbete oculto na mão. O lembrete é só do mestre. Não contam entre as coisas postas.
 */
const TUDO_O_QUE_A_FRASE_PEDE = Object.values(FAZERES).map(({ novo }) => novo).filter(ehEfeitoDoPino).map((efeito): EfeitoDoPino => (efeito.tipo === 'darItem' ? { ...efeito, valor: PREMIO_DO_ACERVO.nome, itemId: PREMIO_DO_ACERVO.id } : efeito))
/** Um de cada jeito: o "!", o "?", o do lugar inteiro e o que é um item. */
const jeitoDoPino = (pin: Pin): string => [pin.kind, pin.fonte?.secaoId, pin.item === undefined].join()
const osQueViram = (): Pin[] => mapaPosto.pins.filter((pin, i, todos) => todos.findIndex((um) => jeitoDoPino(um) === jeitoDoPino(pin)) === i)
const idsDosPinosNovos = () => osQueViram().map(({ id }) => `novo-${id}`)
const comOsPinosNovos = (map: MapData): MapData => ({
  ...map,
  pins: [...map.pins, ...osQueViram().map((pin): Pin => {
    const novo = virarNovo({ ...pin, id: `novo-${pin.id}` })
    // Sem o "levar": sem destino escolhido, a frase inteira não valeria.
    const lista = listaDaFrase(TUDO_O_QUE_A_FRASE_PEDE.filter(({ tipo }) => tipo !== 'levar'))
    return { ...novo, regra: { ...novo.regra, lembrete: 'ISCA-LEMBRETE', frases: [{ id: 'toque', ligada: true, quando: { tipo: 'clicar' }, lista }, { id: 'mestre', ligada: true, quando: { tipo: 'mestre' }, paraTodos: true, lista }] } }
  })],
})
const frasePedida = (pinId: string): FraseQueRoda => ({ pinId, frase: 'mestre', gasta: false, paraTodos: true, aMao: true })

function abrirSala(naMao: readonly CarriedItem[] = []) {
  let n = 0
  let paradas = 0
  let agora = 0
  const ids: string[] = []
  const acertou: string[] = []
  let map = comOsPinosNovos(comACasaDaCidade(comOTrem(comOItemDoAcervo(comOCassino(comOCanhao(mapaPosto))))))
  map = { ...map, tokens: map.tokens.map((um) => (um.id === 'ana' ? { ...um, mochila: [...naMao, ...(um.mochila ?? [])] } : um)) }
  const saidas: string[] = []
  const mundo = () => ({ open: { sceneId: 's', name: 'ISCA-CENA', map, trens: trensParados(map) }, background: [OUTRA_CENA] })
  const s = createHostSession({
    code: 'PR12AB',
    visionRadius: 900,
    now: () => agora,
    randomId: () => {
      ids.push(`id-${(n += 1)}`)
      return `id-${n}`
    },
    getPreludio: () => usePreludioNaMesa.getState().mesa,
    pecaDoAcervo: (itemId) => (itemId === PREMIO_DO_ACERVO.id ? { itemId, nome: PREMIO_DO_ACERVO.nome, descricao: PREMIO_DO_ACERVO.descricao } : null),
    sorteioDoCassino: () => PARADAS[paradas++ % PARADAS.length] ?? 0,
    canhao: { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, sorte: () => 0.5, tiroDaJogadora: ({ tiro, canhao, caiu }) => {
      const pegos = pegosPelasBalas(canhao, tiro, map).map((um) => um.id)
      acertou.push(...pegos)
      caiu(pegos)
    } },
  })
  /** O que a ponte faz com cada passo dos pinos: grava, difunde, conta a quem recebe e roda as frases. */
  const andar = (passos: readonly PassoDosPinos[]): void => {
    for (const { mudar, depois, frases, quem, sceneId } of passos) {
      map = mudar?.(map) ?? map
      guardar(s.broadcast(mundo()))
      saidas.push(JSON.stringify(depois))
      for (const frase of frases) guardar(s.pinoFez(frase, quem, sceneId, TUDO_O_QUE_A_FRASE_PEDE, mundo()))
    }
  }
  /** Guarda tudo o que sai para jogador, em qualquer lugar da resposta, e aplica o item que mudou de mão. */
  const guardar = (resposta: unknown): void => {
    if (typeof resposta !== 'object' || resposta === null) return
    if (Array.isArray(resposta)) {
      andar(resposta.filter((um): um is PassoDosPinos => typeof um === 'object' && um !== null && 'frases' in um && 'depois' in um))
      return
    }
    // O que a frase fez (`PinoFez`): a sessão só diz depois de a ponte gravar.
    if ('mudar' in resposta && 'itens' in resposta) {
      const { mudar, itens, depois } = resposta as NonNullable<ReturnType<typeof s.pinoFez>> // é o único retorno com os dois campos
      map = itens.reduce(applyItemChange, mudar(map))
      guardar(s.broadcast(mundo()))
      saidas.push(JSON.stringify(depois(true)))
      return
    }
    for (const [chave, valor] of Object.entries(resposta)) {
      if (['outbound', 'avisosDaEntrega', 'respostaDaTroca'].includes(chave)) saidas.push(JSON.stringify(valor))
      else if (chave === 'applyItems') map = applyItemChange(map, valor as ItemChange) // é o que o campo é, em toda resposta da sessão
      else if (chave === 'applyPuzzle') map = mapaComPuzzle(map, valor as AppliedPuzzle) // idem
      else if (chave === 'applyObjetoAberto') map = mapaComObjetoAberto(map, valor as AppliedObjetoAberto) // idem
      else if (chave === 'applyPassagem') {
        const { propId, abrir, destranca } = valor as AppliedPassagem // idem
        map = comPassagemNoMapa(map, propId, abrir, destranca)
      }
      else if (chave === 'pinos' || chave === 'passos') andar(valor as PassoDosPinos[]) // idem
      else if (chave === 'depoisDeGravar') saidas.push(JSON.stringify((valor as () => unknown)())) // idem, com a ficha já gravada pelo `applyItems` de cima
      else if (chave === 'result') guardar(valor)
    }
  }
  const entrar = () => s.joinWithAccount('c-ana', { code: 'PR12AB', conta: { id: 'conta-ana', nome: 'ana' } }, mundo())
  const daAna = entrar()
  const doCaio = s.handleMessage('c-caio', { type: 'join', code: 'PR12AB', name: 'caio' }, mundo())
  const idDe = (resposta: typeof daAna) => {
    const msg = resposta.outbound[0]?.msg
    if (msg?.type !== 'welcome') throw new Error('esperava welcome')
    return msg.playerId
  }
  const [ana, caio] = [idDe(daAna), idDe(doCaio)]
  s.assignToken(ana, 'ana')
  s.assignToken(caio, 'caio')
  guardar(s.broadcast(mundo()))
  return { s, ana, caio, mundo, guardar, saidas, ids, acertou, passar: () => (agora += 5000), acabar: () => {
    agora += 5000
    guardar(s.broadcast(mundo()))
    // Cai e volta: o caderno, a mochila e os cartões que a entrada devolve.
    guardar(s.disconnect('c-ana'))
    guardar(entrar())
    guardar(s.broadcast(mundo()))
    return saidas.join('\n')
  } }
}
type Sala = ReturnType<typeof abrirSala>

/** As coisas postas, com a entrada do "?" que elas têm. */
const postas = () => [
  ...mapaPosto.pins.map((pin) => ({ id: pin.id, falaId: pin.falas?.[0]?.id ?? 'sem-fala' })),
  ...mapaPosto.props.map((prop) => ({ id: prop.id, falaId: 'sem-fala' })),
  ...mapaPosto.tokens.filter((um) => um.nomeDoVerbete !== undefined).map((um) => ({ id: um.id, falaId: 'sem-fala' })),
  ...[PINO_DO_CASSINO, PINO_DO_KENO, PINO_DO_BINGO, PINO_DO_PACHINKO, ...COM_O_ITEM_DO_ACERVO, ...JAULAS.map((um) => um.id), ...idsDosPinosNovos()].map((id) => ({ id, falaId: 'sem-fala' })),
]

/** O valor de cada parâmetro dos métodos da sessão, pelo NOME dele. Nome que não está aqui derruba o teste. */
const VALORES: Readonly<Record<string, (sala: Sala, coisa: { id: string; falaId: string }) => unknown>> = {
  source: (sala) => sala.mundo(),
  world: (sala) => sala.mundo(),
  // O relógio da mesa de jogo recebe a função, e não o mapa pronto: ele só olha a cena quando há partida com tempo.
  mundo: (sala) => sala.mundo,
  ...Object.fromEntries(['map', 'to'].map((nome) => [nome, () => mapaPosto])),
  clientId: () => 'c-ana',
  peca: () => CANHAO.id,
  tiroId: (sala) => sala.ids.at(-1) ?? '',
  decisao: () => 'valeu',
  tremId: () => TREM.id,
  // O raio que o mestre solta em cima de cada coisa posta (31/12/2026): o mais que ele pode contar é o ponto.
  mapId: () => mapaPosto.id,
  raio: (_, coisa) => ({ ponto: { x: 225, y: 225 }, piso: 0, forca: 1, atraso: 0.3, alvo: coisa.id }),
  entrada: () => ({ code: 'PR12AB', conta: { id: 'conta-ana', nome: 'ana' } }),
  ...Object.fromEntries(['playerId', 'fromPlayerId', 'ownerId'].map((nome) => [nome, (sala: Sala) => sala.ana])),
  ...Object.fromEntries(['toPlayerId', 'heirId', 'borrowerId', 'previousId'].map((nome) => [nome, (sala: Sala) => sala.caio])),
  ...Object.fromEntries(['playerIds', 'recipients', 'escolhidos', 'convidados'].map((nome) => [nome, (sala: Sala) => [sala.ana, sala.caio]])),
  ...Object.fromEntries(['pinId', 'propId', 'itemId', 'tokenId', 'npcTokenId'].map((nome) => [nome, (_: Sala, coisa: { id: string }) => coisa.id])),
  ...Object.fromEntries(['requestId', 'offerId', 'callId', 'letterId', 'checkId', 'partida', 'convite', 'id'].map((nome) => [nome, (sala: Sala) => sala.ids.at(-1) ?? ''])),
  falaId: (_, coisa) => coisa.falaId,
  // Os pinos novos: a frase do mestre, com tudo o que ela sabe pedir, tocada pela Ana.
  pinIds: (_, coisa) => [coisa.id],
  frase: (_, coisa) => frasePedida(coisa.id),
  soEsta: () => undefined,
  efeitos: () => TUDO_O_QUE_A_FRASE_PEDE,
  quem: (sala) => sala.ana,
  // O sussurro do Narrador, com a tela ligada: o caminho mais aberto dele.
  fala: () => ({ narrador: true, naTela: { letra: 100, tempo: 100, som: 50 } }),
  ...Object.fromEntries(['sceneId', 'key'].map((nome) => [nome, () => 's'])),
  chave: () => 'automacao|alavanca',
  toSceneId: () => 's2',
  sceneIds: () => ['s'],
  // O convite de jogo de mesa: quem joga e quem é chamado, pelo número do lugar e pela referência sorteada.
  com: () => [1],
  ref: (sala) => sala.ids.at(-1) ?? '',
  roomIds: () => ['sala'],
  vizinhas: () => [],
  ...Object.fromEntries(['raw', 'text', 'texto', 'motivo', 'label'].map((nome) => [nome, () => 'Recado'])),
  ...Object.fromEntries(['accepted', 'hidden', 'force', 'aceito', 'aceita', 'ligado', 'podem', 'paused', 'doMestre', 'soAsDaTela'].map((nome) => [nome, () => true])),
  ...Object.fromEntries(['x', 'y'].map((nome) => [nome, () => 225])),
  onde: () => ({ x: 225, y: 225 }),
  ...Object.fromEntries(['rangeCells', 'factor', 'versao', 'indice', 'lugar'].map((nome) => [nome, () => 1])),
  radius: () => 900,
  // Ausentes: o caminho mais aberto de cada método (sem hora marcada, sem ponto de encontro, sem opção).
  ...Object.fromEntries(['opcoes', 'gatherAt', 'at', 'held', 'partes', 'cause', 'mira'].map((nome) => [nome, () => (nome === 'mira' ? null : undefined)])),
  answer: () => ({ accepted: true }),
  terms: () => ({ tarefa: 'Guiar', minutos: null, visao: true }),
  back: () => ({ sceneId: 's', x: 225, y: 225 }),
  proposal: (_, coisa) => ({ de: coisa.id, dou: { itens: ['Corda'], moedas: 0 }, peco: { itemIds: [], moedas: 0 } }),
  entrega: (_, coisa) => ({ npcTokenId: coisa.id, paraTokenId: 'ana', origem: coisa.id === LOJISTA.id ? { de: 'acervo', item: DO_ACERVO, quantidade: 1 } : { de: 'mochila', vagaId: coisa.id, quantidade: 1 } }),
  aviso: (_, coisa) => ({ npcTokenId: coisa.id, paraTokenId: 'ana', nome: 'Corda', quantidade: 1 }),
  request: () => ({ count: 1, sides: 6, modifier: 0 }),
  message: () => ({ type: 'laser', points: [{ x: 225, y: 225 }] }),
  destino: () => ({ canal: 'mesa' }),
  corpo: () => ({ destino: { canal: 'mesa' }, sceneKey: 's', legenda: '', imagem: { ref: 'midia:x', largura: 10, altura: 10 } }),
  tiro: () => ({ id: 't', peca: 'canhao', mapId: 'm', modelo: 'canhao', forma: 'bala', voo: 1, area: 1, tremor: 0, origem: { x: 225, y: 225 }, quedas: [{ x: 275, y: 225 }] }),
  ponto: () => ({ x: 225, y: 225, casas: 20 }),
  antes: () => ({ open: { sceneId: 's', name: 'ISCA-CENA', map: { ...mapaPosto, tokens: [], pins: [], props: [] } }, background: [] }),
  depois: (sala) => sala.mundo(),
  // O eco do mecanismo: as jaulas de antes estavam do outro jeito, e o som vai o mais longe que pode.
  mapaDeAntes: () => ({ ...mapaPosto, props: mapaPosto.props.map((prop) => ({ ...prop, mobiliaVersao: prop.mobiliaVersao === 'aberta' ? undefined : 'aberta' })) }),
  eco: () => ({ alcance: 30 }),
  ...Object.fromEntries(['percebem', 'foto', 'videoFalhou', 'comEco'].map((nome) => [nome, () => undefined])),
  pronta: () => () => true,
  origem: () => ({ sceneId: 's', x: 225, y: 225 }),
  textos: () => ({ perto: 'Tremeu', medio: 'Tremeu', longe: 'Tremeu' }),
  robos: () => 0,
  piso: () => 0,
  comando: () => ({ tipo: 'jogar' }),
  // Um gesto do mestre na loja por coisa posta, um depois do outro; e a venda que a Ana fez lá.
  gesto: (_, coisa) => doDaVez(GESTOS_DO_MESTRE_NA_LOJA, coisa),
  vendaId: (sala) => sala.s.lojasAoVivo(sala.mundo()).flatMap((loja) => loja.diario).find((linha) => linha.venda !== undefined)?.venda ?? '',
  ...Object.fromEntries(['como', 'modo', 'dificuldade', 'ferramenta', 'jogo', 'alvo', 'escopo'].map((nome) => [nome, () => ({ como: 'vazia', modo: 'coop', dificuldade: 'normal', ferramenta: 'pederneira', jogo: 'damas', alvo: { tipo: 'todos' }, escopo: { tipo: 'cena', sceneId: 's' } })[nome]])),
}

const metodosDe = (s: Sessao) => Object.entries(s).flatMap(([nome, metodo]) => (typeof metodo === 'function' ? [{ nome, metodo: metodo as (...args: unknown[]) => unknown }] : [])) // chamado com os valores de `VALORES`, um por parâmetro

/** Os nomes dos parâmetros, do próprio código da função. */
function parametrosDe(metodo: { toString(): string }): string[] {
  const fonte = metodo.toString()
  const dentro = /^(?:async\s+)?(?:function\s*)?\w*\s*\(([^]*?)\)\s*(?:=>|\{)/.exec(fonte)?.[1] ?? /^(\w+)\s*=>/.exec(fonte)?.[1] ?? ''
  // O corpo desmontado na assinatura (`{ destino, legenda }`) conta como um parâmetro só, com o nome dele.
  return dentro.replace(/\{[^}]*\}/g, 'corpo').split(',').map((um) => um.split('=')[0]?.trim() ?? '').filter((um) => um !== '')
}

/** Todo método da sessão, sobre cada coisa posta: o que levou a `isca` a algum jogador, e o que não deu para rodar. */
function varrerOMestre(isca: RegExp) {
  const vazou: string[] = []
  const naoRodou: string[] = []
  const semValor = new Set<string>()
  for (const { nome } of metodosDe(abrirSala().s)) {
    if (nome === 'handleMessage') continue
    const sala = abrirSala()
    const metodo = metodosDe(sala.s).find((um) => um.nome === nome)?.metodo
    ANTES_DO_MESTRE[nome]?.(sala)
    for (const coisa of postas()) {
      const args = parametrosDe(metodo ?? (() => undefined)).map((parametro) => {
        const valor = VALORES[parametro]
        if (valor === undefined) semValor.add(`${nome}(${parametro})`)
        return valor?.(sala, coisa)
      })
      sala.passar()
      try {
        sala.guardar(metodo?.(...args))
      } catch (erro) {
        naoRodou.push(`${nome}: ${String(erro).slice(0, 120)}`)
        break
      }
    }
    const achado = onde(isca, sala.acabar())
    if (achado !== null) vazou.push(`${nome}: ${achado}`)
  }
  return { vazou, naoRodou, semValor: [...semValor] }
}

/** O primeiro lugar em que a isca apareceu, com um pouco do que vem antes; `null` = não apareceu. */
function onde(isca: RegExp, tudo: string): string | null {
  const achado = isca.exec(tudo)
  return achado === null ? null : tudo.slice(Math.max(0, achado.index - 80), achado.index + achado[0].length)
}

it('nada do que o mestre faz na sala leva a isca, para quem tem conta e para quem não tem', () => {
  expect(varrerOMestre(/ISCA/)).toEqual({ vazou: [], naoRodou: [], semValor: [] })
}, PRAZO_MS)

/** O corpo de uma mensagem de jogador que aponta para a coisa posta: todos os campos que os leitores conhecem, e cada leitor pega os dele. */
const corpoSobre = (coisa: { id: string }, sala: Sala) => ({
  ...Object.fromEntries(['pinId', 'itemId', 'propId', 'vagaId', 'toTokenId', 'alvoTokenId', 'vehicleId', 'clueId', 'offerId', 'id'].map((campo) => [campo, coisa.id])),
  tokenId: 'ana', wallId: 'porta', stairId: 'escada', reqId: 'r1', x: 225, y: 225, to: sala.caio, text: 'Oi', on: true, moedas: 1, acesa: true, ligada: true,
})
/** Um gesto na máquina que a Ana abriu (`ANTES_DO_PEDIDO`): a sessão que o mestre mandou e um número que só cresce. */
const naMaquina = (_: { id: string }, sala: Sala) => ({ sessao: /"type":"cassino\.maquina","sessao":"([^"]+)"/.exec(sala.saidas.join())?.[1], vez: sala.saidas.length, pinId: PINO_DO_CASSINO, tokenId: 'ana', ...APOSTA })
/** A sessão do baú aberto, no texto que a sala mandou à tela da Ana; a vez do puzzle, no mapa do mestre. */
const NO_BAU = (sala: Sala) => ({ propId: 'bau', sessao: [...sala.saidas.join().matchAll(/"type":"objeto\.jogo","sessao":"([^"]+)"/g)].at(-1)?.[1] })
const NO_PUZZLE = (sala: Sala, desafioId: string, acao: Record<string, unknown>) => {
  const desafio = desafioDePuzzleDoMapa(sala.mundo().open.map, desafioId)
  return { desafioId, rev: desafio === null ? -1 : progressoDoDesafio(desafio).rev, acao }
}
const O_BOTAO_CERTO = { tipo: 'apertar', botao: 0 }
const daAna = (sala: Sala, raw: Record<string, unknown>) => {
  sala.passar()
  const resposta = sala.s.handleMessage('c-ana', raw, sala.mundo())
  sala.guardar(resposta)
  return resposta
}
/** Um da lista por coisa posta, na ordem: a varredura faz todos, um depois do outro. */
const doDaVez = <T>(lista: readonly T[], coisa: { id: string }): T | undefined => lista[Math.max(0, postas().findIndex((um) => um.id === coisa.id)) % lista.length]
/** O que a Ana faz na loja, na ordem de quem compra pechinchando e vende o que leva. `pagar` leva a conta que a tela dela mostra. */
const GESTOS_NA_LOJA: readonly ((sala: Sala) => Record<string, unknown>)[] = [
  () => ({ t: 'olhar', m: 'mercadoria' }),
  () => ({ t: 'olhar', v: 'corda' }),
  () => ({ t: 'por', m: 'mercadoria' }),
  () => ({ t: 'pechinchar' }),
  () => ({ t: 'dizer', fala: 'elogio' }),
  () => ({ t: 'oferecer', valor: 9 }),
  () => ({ t: 'aceitar' }),
  (sala) => ({ t: 'pagar', saldo: contaNaTela(sala) }),
  () => ({ t: 'sineta' }),
  () => ({ t: 'entregar', v: 'corda' }),
  (sala) => ({ t: 'pagar', saldo: contaNaTela(sala) }),
]
const GESTOS_DO_MESTRE_NA_LOJA: readonly GestoDoMestre[] = [{ t: 'aceita' }, { t: 'contra', valor: 9 }, { t: 'escrever', texto: 'Recado' }, { t: 'chamar' }, { t: 'humor', valor: 20 }, { t: 'esquecerABriga' }, { t: 'recusa' }]
const contaNaTela = (sala: Sala) => Number([...sala.saidas.join().matchAll(/"type":"loja\.mesa".*?"conta":\{[^}]*?"saldo":(-?\d+)/g)].at(-1)?.[1] ?? 0)
const naLoja = (sala: Sala, pinId: string, acao: Record<string, unknown>) => daAna(sala, { type: 'loja.fazer', pinId, pedido: `p-${sala.saidas.length}`, acao })
/** Entra, põe a mercadoria na bandeja e paga. No ponto solto a compra espera o mestre; com lojista, fecha na hora. */
const levarDaLoja = (sala: Sala, pinId: string) => {
  daAna(sala, { type: 'loja.entrar', pinId })
  naLoja(sala, pinId, { t: 'por', m: 'mercadoria' })
  return naLoja(sala, pinId, { t: 'pagar', saldo: contaNaTela(sala) })
}
/** O que a Ana fez antes de o mestre mexer: sem ninguém na loja, os gestos dele não chegam a tela nenhuma. */
const ANTES_DO_MESTRE: Readonly<Record<string, (sala: Sala) => void>> = {
  mestreNaLoja: (sala) => void levarDaLoja(sala, BANCA.id),
  bilheteNaLoja: (sala) => void levarDaLoja(sala, BANCA.id),
  desfazerNaLoja: (sala) => void levarDaLoja(sala, BANCA_DO_LOJISTA.id),
}
/** A cartela na rodada que o painel mostrou à Ana. */
const naCartela = (coisa: { id: string }, sala: Sala) => ({ ...naMaquina(coisa, sala), pinId: PINO_DO_KENO, rodada: /"type":"keno\.mesa",[^}]*"rodada":"([^"]+)"/.exec(sala.saidas.join())?.[1], numeros: [1, 2, 3] })
const GESTOS_NO_KENO = ['keno.apostar', 'keno.tirar', 'keno.vi']
/** As cartelas e o grito na rodada que o globo mostrou à Ana. */
const noBingo = (coisa: { id: string }, sala: Sala) => ({ ...naMaquina(coisa, sala), pinId: PINO_DO_BINGO, rodada: /"type":"bingo\.mesa","sessao":"[^"]+","mesa":{"rodada":"([^"]+)"/.exec(sala.saidas.join())?.[1], quantas: 1, sorte: 1, preco: 1, premio: 'linha' })
const GESTOS_NO_BINGO = ['bingo.cartelas', 'bingo.gritar']
/** A próxima bola da máquina que a Ana abriu. */
const noPachinko = (coisa: { id: string }, sala: Sala) => ({ ...naMaquina(coisa, sala), pinId: PINO_DO_PACHINKO, n: sala.saidas.join().split('"type":"pachinko.trecho"').length, forca: 50 })
const GESTOS_NO_PACHINKO = ['pachinko.andar', 'pachinko.ver']
const GESTOS_NA_MAQUINA = ['cassino.girar', 'cassino.comprar', 'cassino.vender', 'cassino.pilha', 'cassino.voltar', 'cassino.sair']
/** O que cada mensagem pede além do corpo de cima. */
const CORPO_PROPRIO: Readonly<Record<string, (coisa: { id: string }, sala: Sala) => Record<string, unknown>>> = {
  'token.edit': () => ({ name: 'Ana Nova' }),
  'token.jeito': () => ({ jeito: 'voar' }),
  'door.request': () => ({ how: 'knock' }),
  'trade.answer': () => ({ answer: 'accept' }),
  'trade.counter': () => ({ itemIds: [], moedas: 1 }),
  'call.raise': () => ({ reason: 'pergunta' }),
  'mynotes.set': () => ({ notes: [] }),
  'point.action': () => ({ action: 'chamar' }),
  'letter.send': () => ({ to: 'caio', via: 'pombo' }),
  'chat.send': () => ({ channel: 'cena', mentions: [] }),
  'dice.roll': () => ({ count: 1, sides: 6, modifier: 0 }),
  'dice.rolar': () => ({ count: 1, sides: 6, modifier: 0 }),
  'sussurro.enviar': () => ({ para: 'caio' }),
  'secret.check.answer': () => ({ result: 12 }),
  'pin.answer': () => ({ tentativa: '1234' }),
  'pino.notar': () => ({ nota: 'Voltar aqui' }),
  'pino.resolver': () => ({ resolvido: true }),
  'mark.place': () => ({ tipo: 'bilhete', texto: 'Aqui' }),
  'token.action': () => ({ action: 'falar' }),
  'wait.set': () => ({ minutes: 5 }),
  away: () => ({ away: true }),
  'route.show': () => ({ to: 'caio', points: [{ x: 225, y: 225 }, { x: 275, y: 225 }] }),
  'documento.ler': (coisa) => ({ noMapaId: coisa.id, tokenId: undefined }),
  'documento.lido': (coisa) => ({ docId: coisa.id }),
  'livro.pedir': () => ({ sistemaId: 'one-piece' }),
  'medida.compartilhar': () => ({ medida: null }),
  laser: () => ({ points: [{ x: 225, y: 225 }] }),
  'view.rejected': () => ({ campo: 'map' }),
  'puzzle.entrar': (coisa) => ({ desafioId: coisa.id }),
  'puzzle.acao': (_, sala) => NO_PUZZLE(sala, 'botoes', O_BOTAO_CERTO),
  'objeto.venceu': (_, sala) => NO_BAU(sala),
  'pin.buy': () => ({ pinId: BANCA.id, itemId: 'mercadoria' }),
  'balcao.falar': () => ({ pinId: BANCA_DO_LOJISTA.id }),
  'balcao.vender': () => ({ pinId: BANCA_DO_LOJISTA.id, vagaId: 'corda', pedido: 'toque' }),
  'loja.fazer': (coisa, sala) => ({ pinId: BANCA_DO_LOJISTA.id, pedido: `p-${sala.saidas.length}`, acao: doDaVez(GESTOS_NA_LOJA, coisa)?.(sala) }),
  'volante.responder': (coisa) => ({ pedidoId: coisa.id, aceita: true }),
  'volante.altura': () => ({ nivel: 'baixo' }),
  'volante.guindaste': () => ({}),
  'passagem.mover': () => ({ abrir: true }),
  'quadro.prender': () => ({ texto: 'Vi isto ontem' }),
  'plataforma.ir': () => ({ piso: 1 }),
  'trem.subir': (_, sala) => ({ n: vagaoDaAna(sala) }),
  'casa.bater': () => NA_PORTA,
  'canhao.pegar': () => ({ propId: CANHAO.id }),
  'canhao.atirar': () => ({ propId: CANHAO.id, ...ALVO_DO_CANHAO, firmeza: 1 }),
  ...Object.fromEntries(GESTOS_NA_MAQUINA.map((type) => [type, naMaquina])),
  ...Object.fromEntries(GESTOS_NO_KENO.map((type) => [type, naCartela])),
  ...Object.fromEntries(GESTOS_NO_BINGO.map((type) => [type, noBingo])),
  ...Object.fromEntries(GESTOS_NO_PACHINKO.map((type) => [type, noPachinko])),
}
/** O que a Ana faz antes, para o pedido não morrer na porta. */
const ANTES_DO_PEDIDO: Readonly<Record<string, (sala: Sala) => void>> = {
  'puzzle.acao': (sala) => void daAna(sala, { type: 'puzzle.entrar', desafioId: 'botoes' }),
  'objeto.venceu': (sala) => void daAna(sala, { type: 'objeto.abrir', propId: 'bau' }),
  ...Object.fromEntries(['pino.notar', 'pino.resolver', 'pino.guardar'].map((type) => [type, (sala: Sala) => idsDosPinosNovos().forEach((pinId) => void daAna(sala, { type: 'pino.tocar', pinId }))])),
  'canhao.atirar': (sala) => sala.guardar(sala.s.handleMessage('c-ana', { type: 'canhao.pegar', propId: CANHAO.id }, sala.mundo())),
  ...Object.fromEntries(['loja.fazer', 'loja.sair'].map((type) => [type, (sala: Sala) => void daAna(sala, { type: 'loja.entrar', pinId: BANCA_DO_LOJISTA.id })])),
  ...Object.fromEntries(GESTOS_NA_MAQUINA.map((type) => [type, (sala: Sala) => sala.guardar(sala.s.handleMessage('c-ana', { type: 'cassino.pedir', pinId: PINO_DO_CASSINO }, sala.mundo()))])),
  ...Object.fromEntries(GESTOS_NO_KENO.map((type) => [type, (sala: Sala) => sala.guardar(sala.s.handleMessage('c-ana', { type: 'cassino.pedir', pinId: PINO_DO_KENO }, sala.mundo()))])),
  ...Object.fromEntries(GESTOS_NO_BINGO.map((type) => [type, (sala: Sala) => sala.guardar(sala.s.handleMessage('c-ana', { type: 'cassino.pedir', pinId: PINO_DO_BINGO }, sala.mundo()))])),
  ...Object.fromEntries(GESTOS_NO_PACHINKO.map((type) => [type, (sala: Sala) => sala.guardar(sala.s.handleMessage('c-ana', { type: 'cassino.pedir', pinId: PINO_DO_PACHINKO }, sala.mundo()))])),
}
/** Mensagens que nada do Prelúdio alcança, uma a uma, com o porquê. Mensagem nova não está aqui nem acima: o teste cai. */
const SEM_PRELUDIO: Readonly<Record<string, readonly string[]>> = {
  'entrada: já feita ao abrir a sala': ['join'],
  'ficha da própria jogadora: não lê o mapa': ['personagem.editar', 'personagem.imagem', 'personagem.ajustar'],
  'partida andando: o nome de quem luta sai do recorte do mapa, conferido aqui, e do registro (batalhaNoHost.semSegredo.test.ts)': ['batalha.passar', 'batalha.recarregar', 'batalha.desfazer', 'batalha.agir', 'batalha.reagir', 'batalha.dano', 'batalha.armas', 'batalha.zerarCarga', 'batalha.passiva', 'batalha.evoluir', 'batalha.invocar', 'batalha.marcar', 'batalha.ajustar', 'batalha.contador', 'batalha.ajuda', 'batalha.queda', 'batalha.companions', 'batalha.mira', 'batalhaDBT.declarar', 'batalhaDBT.agir', 'batalhaDBT.responder', 'batalhaDBT.passar', 'batalhaDBT.desfazer'],
  'partida andando: só o andamento do jogo, sem nome de pino, item nem token': ['danca.pronto', 'danca.toques', 'danca.fim', 'danca.desistir', 'fogo.pronto', 'fogo.entradas', 'fogo.hash', 'fogo.fim', 'fogo.desistir', 'bolha.pronto', 'bolha.fim', 'bolha.desistir', 'alavanca.pronto', 'alavanca.giro', 'alavanca.pausa', 'alavanca.continuar', 'alavanca.desistir', 'alquimia.preparar', 'alquimia.fim', 'alquimia.sair', 'pesca.pronto', 'pesca.vivo', 'pesca.lance', 'pesca.fim', 'puzzle.sair', 'tiro.pronto', 'tiro.vivo', 'tiro.fim', 'tiro.desistir', 'jogoDeMesa.desafiar', 'jogoDeMesa.cancelar', 'jogoDeMesa.responder', 'jogoDeMesa.chamar', 'jogoDeMesa.lance', 'jogoDeMesa.desistir', 'jogoDeMesa.sair'],
}
const semPreludio = new Set(Object.values(SEM_PRELUDIO).flat())

/** Tudo o que um jogador pede, sobre cada coisa posta, com o mestre aprovando o que espera por ele. */
function varrerOsJogadores(isca: RegExp) {
  const tipos = [...new Set([...fonteDoLeitorDoJogador.matchAll(/case '([^']+)'/g)].map((um) => um[1] ?? ''))]
  const vazou: string[] = []
  const semCorpo: string[] = []
  for (const type of tipos) {
    if (semPreludio.has(type)) continue
    const sala = abrirSala()
    ANTES_DO_PEDIDO[type]?.(sala)
    let lidas = 0
    for (const coisa of postas()) {
      const raw = { type, ...corpoSobre(coisa, sala), ...CORPO_PROPRIO[type]?.(coisa, sala) }
      if (parsePlayerMessage(raw) === null) continue
      lidas += 1
      for (const quem of ['c-ana', 'c-caio']) {
        sala.passar()
        sala.guardar(sala.s.handleMessage(quem, raw, sala.mundo()))
      }
    }
    if (lidas === 0) semCorpo.push(type)
    // O pedido que espera o mestre: ele aprova (cada método que responde a um pedido, com cada id que a sala sorteou).
    for (const { nome, metodo } of metodosDe(sala.s)) {
      const parametros = parametrosDe(metodo)
      if (!/^(approve|aprovar|accept|answer|deliver|travel|resultado)/.test(nome) || !/Id$/.test(parametros[0] ?? '')) continue
      for (const id of [...sala.ids]) sala.guardar(metodo(...parametros.map((parametro, indice) => (indice === 0 ? id : VALORES[parametro]?.(sala, postas()[0] ?? { id: '', falaId: '' })))))
    }
    const achado = onde(isca, sala.acabar())
    if (achado !== null) vazou.push(`${type}: ${achado}`)
  }
  return { vazou, semCorpo }
}

it('nada do que um jogador pede leva a isca, nem quando o mestre aprova', () => {
  expect(varrerOsJogadores(/ISCA/)).toEqual({ vazou: [], semCorpo: [] })
}, PRAZO_MS)

it('a varredura enxerga o que chega: o revelado vai, a menção vai sem nome, e o item pego vai como "Item desconhecido"', () => {
  const sala = abrirSala()
  const item = [...mapaPosto.pins, ...mapaPosto.props].find((um) => um.item !== undefined)
  sala.guardar(sala.s.handleMessage('c-ana', { type: 'pin.take', pinId: item?.id }, sala.mundo()))
  for (const pinId of idsDosPinosNovos()) daAna(sala, { type: 'pino.tocar', pinId })
  const tudo = sala.acabar()
  for (const chega of ['Praça', 'alguém', 'um lugar', 'um grupo', 'algo', 'Item desconhecido', 'pin.take.answer', 'trem.vista', '"casasVistas":[', '"ganhou":["Item desconhecido"]']) expect(tudo).toContain(chega)
  // E a batida na casa que ela vê como telhado chega ao mestre: sem isso, a varredura dela não provaria nada.
  expect(sala.s.handleMessage('c-ana', { type: 'casa.bater', ...NA_PORTA }, sala.mundo()).batidaNaCasa?.casa).toBe(TELHADO[N])
})

it('o tiro de canhão da varredura vai até o fim: sai, cai na isca, e a Ana lê o resultado sem o nome do oculto', () => {
  const sala = abrirSala()
  ANTES_DO_PEDIDO['canhao.atirar']?.(sala)
  sala.passar()
  const antes = sala.saidas.length
  sala.guardar(sala.s.handleMessage('c-ana', { type: 'canhao.atirar', propId: CANHAO.id, ...ALVO_DO_CANHAO, firmeza: 1 }, sala.mundo()))
  expect(sala.acertou).toEqual(['isca-no-alvo', A_VISTA_NO_ALVO.id])
  expect(sala.saidas.slice(antes).join()).toContain('canhao.foi')
  sala.guardar(sala.s.resultadoDoCanhao(sala.ids.at(-1) ?? '', 'valeu'))
  expect(sala.saidas.slice(antes).join()).toContain('"pegos":["Estivador"]')
  expect(sala.saidas.slice(antes).join()).not.toMatch(/ISCA|isca-no-alvo/)
  // A conta da munição dela, na difusão seguinte: a peça da isca está no mapa que ela vê, o nome não.
  sala.guardar(sala.s.broadcast(sala.mundo()))
  expect(sala.saidas.slice(antes).join()).toContain('"municao":{"nome":"Bala de canhão","tem":98}')
  expect(sala.saidas.slice(antes).join()).not.toMatch(/ISCA/)
})

it('a jaula da varredura vai até o fim: a trancada só diz que está trancada, a livre abre, e o nome da chave e o dano ficam com o mestre', () => {
  const sala = abrirSala()
  const antes = sala.saidas.length
  for (const { id } of JAULAS) daAna(sala, { type: 'passagem.mover', propId: id, abrir: true })
  expect(sala.saidas.slice(antes).join()).toContain('{"type":"passagem.recusado","propId":"jaula-trancada","motivo":"trancado"}')
  expect(sala.mundo().open.map.props.filter((um) => um.mobilia === 'jaulaDeChao').map((um) => um.mobiliaVersao)).toEqual(['fechadaVazia', 'aberta'])
  const tudo = sala.acabar()
  for (const chega of ['jaula-livre', '"mobiliaVersao":"aberta"', '"passagemNaTela":{"toca":true}']) expect(tudo).toContain(chega)
  expect(tudo).not.toMatch(/ISCA|abreEFecha|"dano":7/)
})

it('o caça-níqueis da varredura paga o prêmio grande, e o item do verbete oculto chega como "Item desconhecido", com o de verdade guardado só no mestre', () => {
  const sala = abrirSala()
  ANTES_DO_PEDIDO['cassino.girar']?.(sala)
  sala.passar()
  sala.guardar(sala.s.handleMessage('c-ana', { type: 'cassino.girar', ...naMaquina({ id: '' }, sala) }, sala.mundo()))
  const tudo = sala.saidas.join()
  for (const chega of ['"premio":{"nome":"Item desconhecido"}', '"grande":{', '"levouOPremio":true']) expect(tudo).toContain(chega)
  expect(sala.mundo().open.map.tokens.find((um) => um.id === 'ana')?.mochila?.at(-1)).toMatchObject({ nome: 'Item desconhecido', doVerbete: { verbeteId: 'vb-item', guardado: { nome: 'ISCA-ITEM' } } })
})

const ultimaVaga = (sala: Sala) => sala.mundo().open.map.tokens.find((um) => um.id === 'ana')?.mochila?.at(-1)
const ESCONDIDO = { nome: 'Item desconhecido', doVerbete: { verbeteId: 'vb-item', guardado: { nome: 'ISCA-ITEM', itemId: PREMIO_DO_ACERVO.id } } }

it('a Troca de peso entrega a peça guardada de um verbete oculto como "Item desconhecido", e o aviso do mestre diz o nome', () => {
  const sala = abrirSala()
  daAna(sala, { type: 'puzzle.entrar', desafioId: 'troca' })
  daAna(sala, { type: 'puzzle.acao', ...NO_PUZZLE(sala, 'troca', { tipo: 'porNaBandeja', vagaId: 'pedra' }) })
  const trocou = daAna(sala, { type: 'puzzle.acao', ...NO_PUZZLE(sala, 'troca', { tipo: 'trocar' }) })
  expect(trocou.applyPuzzle?.aviso?.linhas).toEqual(['Levou ISCA-ITEM.'])
  expect(ultimaVaga(sala)).toMatchObject(ESCONDIDO)
  expect(ultimaVaga(sala)).not.toHaveProperty('itemId')
  expect(onde(/ISCA/, sala.acabar())).toBeNull()
})

/** Cada lugar de onde o item sai sem o mestre entregar, e o NPC que o entrega. Devolve o que o MESTRE lê, que não muda. */
const CAMINHOS_DO_ACERVO: Readonly<Record<string, (sala: Sala) => string | undefined>> = {
  bau: (sala) => {
    daAna(sala, { type: 'objeto.abrir', propId: 'bau' })
    return daAna(sala, { type: 'objeto.venceu', ...NO_BAU(sala) }).applyObjetoAberto?.registro.levou
  },
  'Colher, a lista': (sala) => daAna(sala, { type: 'colheita.colher', propId: 'horta' }).colheitaFeita?.texto,
  'Colher, o sorteio': (sala) => daAna(sala, { type: 'colheita.colher', propId: 'sorteio' }).colheitaFeita?.texto,
  'o prêmio do puzzle': (sala) => {
    daAna(sala, { type: 'puzzle.entrar', desafioId: 'botoes' })
    return daAna(sala, { type: 'puzzle.acao', ...NO_PUZZLE(sala, 'botoes', O_BOTAO_CERTO) }).applyPuzzle?.aviso?.linhas.join()
  },
  'a banca': (sala) => {
    const pedido = daAna(sala, { type: 'pin.buy', pinId: BANCA.id, itemId: 'mercadoria' }).purchaseRequest
    sala.guardar(sala.s.approvePurchase(pedido?.requestId ?? '', sala.mundo()))
    return pedido?.itemName
  },
  'o lojista que vende sozinho': (sala) => daAna(sala, { type: 'pin.buy', pinId: BANCA_DO_LOJISTA.id, itemId: 'mercadoria' }).avisoDaLoja,
  'a vitrine que espera o mestre': (sala) => {
    levarDaLoja(sala, BANCA.id)
    const vendeu = sala.s.mestreNaLoja(sala.ana, { t: 'aceita' }, sala.mundo())
    sala.guardar(vendeu)
    return vendeu.avisoDaLoja
  },
  'a vitrine que vende sozinha': (sala) => levarDaLoja(sala, BANCA_DO_LOJISTA.id).avisoDaLoja,
  'o NPC que entrega': (sala) => {
    const entregou = sala.s.entregarDoNpc({ npcTokenId: LOJISTA.id, paraTokenId: 'ana', origem: { de: 'acervo', item: DO_ACERVO, quantidade: 1 } }, sala.mundo())
    sala.guardar(entregou)
    return entregou.recusa ?? 'ISCA-ITEM, que o mestre escolheu na tela dele'
  },
}

it('o item do Acervo que nasceu de um verbete oculto sai de cada lugar como "Item desconhecido", e o mestre segue lendo o nome', () => {
  const lido = Object.entries(CAMINHOS_DO_ACERVO).map(([caminho, andar]) => {
    const sala = abrirSala()
    const doMestre = andar(sala)
    const vaga = ultimaVaga(sala)
    return { caminho, doMestre: doMestre?.includes('ISCA-ITEM'), naMochila: vaga?.nome, guardado: vaga?.doVerbete?.guardado?.nome, vazou: onde(/ISCA/, sala.acabar()) }
  })
  expect(lido).toEqual(Object.keys(CAMINHOS_DO_ACERVO).map((caminho) => ({ caminho, doMestre: true, naMochila: 'Item desconhecido', guardado: 'ISCA-ITEM', vazou: null })))
})

it('o balcão da varredura vai até o fim: conta o boato, compra a corda, e não dá preço à peça oculta que ele mesmo vende (diria qual é)', () => {
  const sala = abrirSala(SEM_SABER)
  const falou = daAna(sala, { type: 'balcao.falar', pinId: BANCA_DO_LOJISTA.id }).outbound[0]?.msg
  expect(falou).toEqual({ type: 'balcao.conversa', pinId: BANCA_DO_LOJISTA.id, boato: 'O moinho acende sozinho.', ofertas: [{ vagaId: 'corda', paga: 15 }] })
  expect(daAna(sala, { type: 'balcao.vender', pinId: BANCA_DO_LOJISTA.id, vagaId: 'corda', pedido: 'toque' }).outbound[0]?.msg).toMatchObject({ vendeu: { vagaId: 'corda', recebeu: 15 } })
  expect(onde(/ISCA/, sala.acabar())).toBeNull()

  // Na vitrine é a mesma coisa: ela olha a mercadoria oculta de perto e pechincha, a loja paga a corda e cala sobre a oculta da mochila.
  const naVitrine = abrirSala(SEM_SABER)
  const mochila = daAna(naVitrine, { type: 'loja.entrar', pinId: BANCA_DO_LOJISTA.id }).outbound.flatMap(({ msg }) => (msg.type === 'loja.mesa' ? msg.mesa.mochila : []))
  expect(Object.fromEntries(mochila.map((vaga) => [vaga.v, vaga.paga]))).toMatchObject({ corda: 15, 'do-verbete': 0, 'do-mestre': 0 })
  for (const acao of GESTOS_NA_LOJA) naLoja(naVitrine, BANCA_DO_LOJISTA.id, acao(naVitrine))
  for (const v of ['do-verbete', 'do-mestre']) naLoja(naVitrine, BANCA_DO_LOJISTA.id, { t: 'olhar', v })
  const tudo = naVitrine.acabar()
  for (const chega of ['"nome":"Item desconhecido"', '"negocio":{', '"type":"loja.selo"', '"vendeu":1', 'O moinho acende sozinho.']) expect(tudo).toContain(chega)
  expect(onde(/ISCA/, tudo)).toBeNull()
})

it('a peça certa serve mesmo oculta, no encaixe e no barco; a que o mestre escondeu à mão pede para revelar, e não diz se servia', () => {
  const jogadas: readonly { id: string; acao: Record<string, unknown> }[] = [
    { id: 'encaixe', acao: { tipo: 'por', encaixeId: 'fenda' } },
    { id: 'estaleiro', acao: { tipo: 'material', obra: 'casco' } },
  ]
  const lido = jogadas.map(({ id, acao }) => {
    const sala = abrirSala(SEM_SABER)
    daAna(sala, { type: 'puzzle.entrar', desafioId: id })
    const comAPeca = (vagaId: string) => daAna(sala, { type: 'puzzle.acao', ...NO_PUZZLE(sala, id, { ...acao, vagaId }) })
    const recusada = comAPeca('do-mestre').outbound[0]?.msg
    const serviu = comAPeca('do-verbete').applyPuzzle !== undefined
    const sobrou = sala.mundo().open.map.tokens.find((um) => um.id === 'ana')?.mochila?.some((vaga) => vaga.id === 'do-verbete')
    return { id, recusa: recusada?.type === 'puzzle.recusado' ? recusada.motivo : null, serviu, sobrou, vazou: onde(/ISCA/, sala.acabar()) }
  })
  expect(lido).toEqual(jogadas.map(({ id }) => ({ id, recusa: 'desconhecida', serviu: true, sobrou: false, vazou: null })))
})

it('a imagem exportada para os jogadores e os nomes sugeridos para falar também não têm a isca', () => {
  for (const preludio of [undefined, usePreludioNaMesa.getState().mesa?.leitorDe(null)]) {
    // Tudo menos as ligações com o Prelúdio (`doVerbete`, `fonte`, `tituloCopiado`), que não são pintadas em lugar nenhum.
    const imagem = mapForImageExport(mapaPosto, { grid: true, masterOnly: false, preludio })
    expect(JSON.stringify([imagem.pins, imagem.props, imagem.tokens], (chave, valor: unknown) => (['doVerbete', 'fonte', 'tituloCopiado'].includes(chave) ? undefined : valor))).not.toContain('ISCA')
  }
  expect(nomesParaFalar(mapaPosto, new Set(['ana', 'caio'])).join()).not.toContain('ISCA')
})

// ─── Só o nome e o retrato (28/12/2026) ──────────────────────────────────────

/** Tudo o que é do verbete e não é o nome dele: o resumo, o nome da forma, as seções e a descrição do item. */
const TEXTO_DO_VERBETE = /ISCA-\w+-(?:RESUMO|SECAO|FORMA)|ISCA-TEXTO/

it('mostrado só com o nome e o retrato, o resumo e as seções não vão nem no fio; "Revelar o resto" os manda, e a revelação antiga vale igual', async () => {
  const comRetrato = ocultos.map((um) => (um.tipo === 'item' ? { ...um, formas: um.formas.map((forma) => ({ ...forma, retrato: `midia/${'a'.repeat(64)}.png` })) } : um))
  const antes = { verbetes: usePreludio.getState().verbetes, revelado: usePreludio.getState().revelados.get('camp')?.revelado ?? reveladoVazio(), map: useMapStore.getState().map, posto: mapaPosto }
  const soORosto = (para: ParaQuem) => comRevelacoes(antes.revelado, comRetrato.flatMap((um) => mudancasDoNomeERetrato(um, {}, revelacoesPorAlvo(antes.revelado), para)), QUANDO)
  const naMesa = async (revelado: Revelado, verbetes: readonly Verbete[] = comRetrato) => {
    await porNoPreludio(verbetes, revelado)
    mapaPosto = useMapStore.getState().map
  }

  await naMesa(soORosto('todos'))
  const { vazou, naoRodou } = varrerOMestre(TEXTO_DO_VERBETE)
  expect({ vazou, naoRodou, pedidos: varrerOsJogadores(TEXTO_DO_VERBETE).vazou }).toEqual({ vazou: [], naoRodou: [], pedidos: [] })
  const comONome = abrirSala(SEM_SABER).acabar()
  for (const nome of ['ISCA-LUGAR', 'ISCA-PESSOA', 'ISCA-ITEM']) expect(comONome).toContain(`"${nome}"`)

  // Só para a Ana: a mochila, o pino e a banca dela abrem o nome, e o texto continua fora.
  await naMesa(soORosto(['conta-ana']))
  const daAnaSo = abrirSala(SEM_SABER).acabar()
  expect(daAnaSo).toContain('"ISCA-ITEM"')
  expect(onde(TEXTO_DO_VERBETE, daAnaSo)).toBeNull()

  // Ocultar a forma depois não é revelar: o texto do item segue com o mestre, também quando o arquivo volta do disco.
  for (const para of ['todos', ['conta-ana']] as const) {
    const guardado = ARQUIVO_DO_REVELADO.molde.ler(ARQUIVO_DO_REVELADO.molde.gravar(comRevelacoes(soORosto(para), [{ alvo: alvoDaForma('vb-item', 'f'), para: null }], QUANDO)), '')
    if (!guardado.ok) throw new Error('o arquivo com a forma oculta não abriu')
    await naMesa(guardado.valor)
    const semAForma = abrirSala(SEM_SABER).acabar()
    expect(semAForma).toContain('"ISCA-ITEM"')
    expect(onde(TEXTO_DO_VERBETE, semAForma)).toBeNull()
  }

  // Outra forma do mesmo item, revelada inteira: o texto dele é o da primeira, que continua só com o nome e o retrato.
  const comOutraForma = comRetrato.map((um) => (um.tipo === 'item' ? { ...um, formas: [...um.formas, ...um.formas.map((forma) => ({ ...forma, id: 'g', nome: 'Aceso', resumo: 'brilha no escuro', secoes: [] }))] } : um))
  const aOutraInteira = comOutraForma.flatMap((um) => (um.tipo === 'item' ? mudancasDeTudo(um, { formaId: 'g' }, new Map(), 'todos') : []))
  await naMesa(comRevelacoes(soORosto('todos'), aOutraInteira, QUANDO), comOutraForma)
  const comAOutra = abrirSala(SEM_SABER).acabar()
  expect(comAOutra).toContain('brilha no escuro')
  expect(onde(TEXTO_DO_VERBETE, comAOutra)).toBeNull()

  // "Revelar o resto": o resumo chega, e o que o cartão da banca conta do item volta para ele.
  await naMesa(comRevelacoes(soORosto('todos'), comRetrato.flatMap((um) => mudancasDeTudo(um, {}, new Map(), 'todos')), QUANDO))
  const inteiro = abrirSala().acabar()
  for (const chega of ['ISCA-PESSOA-RESUMO', 'ISCA-LUGAR-RESUMO', 'ISCA-ITEM-RESUMO', O_QUE_ELE_FAZ.descricao, O_QUE_ELE_FAZ.efeitoResumo]) expect(inteiro).toContain(chega)

  // O arquivo de antes não tem o campo: a forma dele vai inteira, como sempre foi, e volta ao disco igual.
  const doDisco = { formato: 1, revelacoes: [alvoDoVerbete('vb-pessoa'), alvoDaForma('vb-pessoa', 'f')].map((alvo) => ({ alvo, para: 'todos', quando: QUANDO })) }
  const lido = ARQUIVO_DO_REVELADO.molde.ler(doDisco, '')
  if (!lido.ok) throw new Error('o arquivo de antes não abriu')
  expect(ARQUIVO_DO_REVELADO.molde.gravar(lido.valor)).toEqual(doDisco)
  await naMesa(lido.valor)
  const antigo = abrirSala().acabar()
  expect(antigo).toContain('ISCA-PESSOA-RESUMO')
  expect(antigo).not.toContain('ISCA-LUGAR')

  await porNoPreludio([...antes.verbetes.values()], antes.revelado)
  useMapStore.getState().loadMap(antes.map)
  mapaPosto = antes.posto
}, PRAZO_MS)

it('"Revelar o nome" leva só o nome, sem a foto da galeria no lugar do retrato; revelar uma seção leva a seção, e não o resto da forma', async () => {
  const comFoto = ocultos.map((um) => ({ ...um, formas: um.formas.map((forma) => ({ ...forma, imagens: [{ midia: `midia/${FOTO}.png`, legenda: 'ISCA-TEXTO-LEGENDA' }] })) }))
  const verbetes = new Map(comFoto.map((um) => [um.id, um]))
  const antes = { verbetes: usePreludio.getState().verbetes, revelado: usePreludio.getState().revelados.get('camp')?.revelado ?? reveladoVazio(), map: useMapStore.getState().map, posto: mapaPosto }
  // O item que o mestre pôs no mapa também nasceu com a foto.
  useMapStore.getState().loadMap({
    ...antes.map,
    props: antes.map.props.map((prop) => {
      const ligacao = prop.item?.doVerbete
      return prop.item === undefined || ligacao?.guardado === undefined ? prop : { ...prop, item: { ...prop.item, doVerbete: { ...ligacao, guardado: { ...ligacao.guardado, ...O_QUE_ELE_FAZ, imagem: DO_ACERVO.imagem } } } }
    }),
  })
  const revelar = async (revelado: Revelado, fontes: readonly LigacaoComVerbete[]): Promise<Revelado> => {
    const novo = comRevelacoes(revelado, mudancasParaRevelar(fontes, revelacoesPorAlvo(revelado), verbetes), QUANDO)
    await porNoPreludio(comFoto, novo)
    mapaPosto = useMapStore.getState().map
    return novo
  }
  const varrer = (isca: RegExp) => {
    const { vazou, naoRodou } = varrerOMestre(isca)
    return { vazou, naoRodou, pedidos: varrerOsJogadores(isca).vazou }
  }
  const NADA = { vazou: [], naoRodou: [], pedidos: [] }

  const comONome = await revelar(antes.revelado, comFoto.map((um) => soONome(um.id)))
  expect(varrer(new RegExp(`${TEXTO_DO_VERBETE.source}|${FOTO}`))).toEqual(NADA)
  const oNome = abrirSala(SEM_SABER).acabar()
  for (const nome of ['ISCA-LUGAR', 'ISCA-PESSOA', 'ISCA-ITEM']) expect(oNome).toContain(`"${nome}"`)

  await revelar(comONome, comFoto.map((um) => ({ verbeteId: um.id, formaId: 'f', secaoId: 's' })))
  expect(varrer(new RegExp(`ISCA-\\w+-(?:RESUMO|FORMA)|ISCA-TEXTO-|${FOTO}`))).toEqual(NADA)
  const aSecao = abrirSala(SEM_SABER).acabar()
  for (const chega of ['ISCA-LUGAR-SECAO', 'ISCA-ITEM-SECAO', 'ISCA-TEXTO']) expect(aSecao).toContain(chega)

  await porNoPreludio([...antes.verbetes.values()], antes.revelado)
  useMapStore.getState().loadMap(antes.map)
  mapaPosto = antes.posto
}, PRAZO_MS)

it('"Mostrar esta parte" leva o nome, o retrato e a parte: o resumo, a outra seção e a de segredo não vão nem no fio, e quem está fora do público não lê nada', async () => {
  const comPartes = ocultos.map((um) => ({
    ...um,
    formas: um.formas.map((forma) => ({
      ...forma,
      retrato: `midia/${'a'.repeat(64)}.png`,
      secoes: [
        ...forma.secoes,
        { id: 'eventos', titulo: 'ISCA-EVENTOS', segredo: false, texto: texto(palavra('ISCA-DOS-EVENTOS')) as never }, // o texto é o JSON do editor, inventado aqui
        { id: 'anotacoes', titulo: 'ISCA-ANOTACOES', segredo: true, texto: texto(palavra('ISCA-DAS-ANOTACOES')) as never }, // idem
      ],
    })),
  }))
  const O_RESTO = /ISCA-\w+-(?:RESUMO|FORMA)|ISCA-TEXTO-|ISCA-(?:DOS-)?EVENTOS|ISCA-(?:DAS-)?ANOTACOES/
  const antes = { verbetes: usePreludio.getState().verbetes, revelado: usePreludio.getState().revelados.get('camp')?.revelado ?? reveladoVazio(), map: useMapStore.getState().map, posto: mapaPosto }
  const mostrar = async (secaoId: string, para: ParaQuem, base = antes.revelado): Promise<Revelado> => {
    const mudancas = comPartes.flatMap((um) => paraMostrarAParte(um, { para }, secaoId, revelacoesPorAlvo(base))?.mudancas ?? [])
    const novo = comRevelacoes(base, mudancas, QUANDO)
    await porNoPreludio(comPartes, novo)
    mapaPosto = useMapStore.getState().map
    return novo
  }
  const le = (conta: string | null, secaoId: string) => comPartes.map((um) => usePreludioNaMesa.getState().mesa?.leitorDe(conta)({ verbeteId: um.id, formaId: 'f', secaoId }))

  await mostrar('s', 'todos')
  const { vazou, naoRodou } = varrerOMestre(O_RESTO)
  expect({ vazou, naoRodou, pedidos: varrerOsJogadores(O_RESTO).vazou }).toEqual({ vazou: [], naoRodou: [], pedidos: [] })
  const aParte = abrirSala(SEM_SABER).acabar()
  for (const chega of ['"ISCA-LUGAR"', 'ISCA-LUGAR-SECAO', 'ISCA-ITEM-SECAO', 'ISCA-TEXTO']) expect(aParte).toContain(chega)

  // Só para a Ana: ela lê a parte, e um jogador qualquer não sabe nem o nome. A sessão, que é do mestre, não vai a ninguém.
  const soAAna = await mostrar('s', ['conta-ana'])
  const deAntes = new Set(antes.revelado.revelacoes)
  expect(soAAna.revelacoes.filter((uma) => !deAntes.has(uma)).map((uma) => uma.para)).toEqual(comPartes.flatMap(() => [['conta-ana'], ['conta-ana'], ['conta-ana']]))
  expect(le('conta-ana', 's').map((dela) => dela?.texto)).toEqual(comPartes.map((um) => podeIrAoJogador(um)))
  expect(le(null, 's').map((dele) => dele?.nome)).toEqual(comPartes.map(() => false))
  expect(onde(O_RESTO, abrirSala(SEM_SABER).acabar())).toBeNull()

  // Quem já lia tudo continua lendo tudo, e a parte de Eventos que era só dele não passa à Ana.
  const doCaio = comRevelacoes(antes.revelado, comPartes.flatMap((um) => mudancasDeTudo(um, {}, new Map(), ['conta-caio'])), QUANDO)
  await mostrar('s', ['conta-ana'], doCaio)
  for (const secaoId of ['s', 'eventos']) expect(le('conta-caio', secaoId).map((dele) => dele?.texto)).toEqual(comPartes.map((um) => podeIrAoJogador(um)))
  expect(le('conta-ana', 'eventos').map((dela) => dela?.texto)).toEqual(comPartes.map(() => false))

  // O resumo só para a Ana, com o nome já à vista de outros: a forma guarda uma marca só, e soltá-la mandaria a eles o resumo
  // e o que o item faz, e por isso o clique fica parado. Com a forma oculta depois de mostrada eles já não veem nenhuma: só o
  // item, que iria junto com o nome, ainda segura o dele.
  const comORosto = (para: ParaQuem) => comRevelacoes(antes.revelado, comPartes.flatMap((um) => mudancasDoNomeERetrato(um, {}, revelacoesPorAlvo(antes.revelado), para)), QUANDO)
  const deTodos = comORosto('todos')
  const formaOculta = comRevelacoes(deTodos, comPartes.map((um) => ({ alvo: alvoDaForma(um.id, 'f'), para: null })), QUANDO)
  for (const [base, isca] of [
    [deTodos, TEXTO_DO_VERBETE],
    [comORosto(['conta-caio']), TEXTO_DO_VERBETE],
    [formaOculta, /ISCA-ITEM-(?:RESUMO|SECAO|FORMA)/],
  ] as const) {
    await mostrar(LUGAR_INTEIRO, ['conta-ana'], base)
    for (const conta of [null, 'conta-caio']) expect(le(conta, LUGAR_INTEIRO).map((dele) => dele?.texto)).toEqual(comPartes.map(() => false))
    expect(onde(isca, abrirSala(SEM_SABER).acabar())).toBeNull()
  }
  // Com o cartão só da Ana ("Revelar só a Ana"), o resumo vai, e só a ela.
  const soDaAna = comRevelacoes(deTodos, comPartes.flatMap((um) => mudancasDoPublico(um, {}, revelacoesPorAlvo(deTodos), ['conta-ana'])), QUANDO)
  await mostrar(LUGAR_INTEIRO, ['conta-ana'], soDaAna)
  expect(le('conta-ana', LUGAR_INTEIRO).map((dela) => dela?.texto)).toEqual(comPartes.map((um) => podeIrAoJogador(um)))
  expect(le(null, LUGAR_INTEIRO).map((dele) => dele?.nome)).toEqual(comPartes.map(() => false))

  // A parte de segredo não tem o que clicar, nem por engano.
  expect(comPartes.map((um) => paraMostrarAParte(um, { para: 'todos' }, 'anotacoes', new Map()))).toEqual(comPartes.map(() => null))

  await porNoPreludio([...antes.verbetes.values()], antes.revelado)
  useMapStore.getState().loadMap(antes.map)
  mapaPosto = antes.posto
}, PRAZO_MS)

it('trocado o retrato de quem só mostra o nome e o retrato, a imagem de antes, que está no item e no "!" do mapa, não vai a ninguém', async () => {
  const antes = { verbetes: usePreludio.getState().verbetes, revelado: usePreludio.getState().revelados.get('camp')?.revelado ?? reveladoVazio(), posto: mapaPosto }
  const comImagem = (letra: string, de: readonly Verbete[]) => de.map((um) => ({ ...um, formas: um.formas.map((forma) => comEsteRetrato(forma, `midia/${letra.repeat(64)}.png`)) }))
  const [noItem, noPino] = [`midia:${FOTO}.png`, 'data:image/png;base64,SVNDQURFQU5URVM=']
  const IMAGEM_DE_ANTES = new RegExp(`${noItem}|${noPino}|retratoTrocado|ISCA-(?:PESSOA|LUGAR|ITEM)-RESUMO`)
  const naMesa = async (verbetes: readonly Verbete[], revelado: Revelado) => {
    useMapStore.getState().loadMap({
      ...antes.posto,
      pins: antes.posto.pins.map((pin) => (pin.fonte?.secaoId === LUGAR_INTEIRO ? { ...pin, image: noPino } : pin)),
      props: antes.posto.props.map((prop) => (prop.item?.doVerbete === undefined ? prop : { ...prop, item: { ...prop.item, imagem: noItem } })),
    })
    await porNoPreludio(verbetes, revelado)
    mapaPosto = useMapStore.getState().map
  }
  const [umRosto, outro] = [comImagem('a', ocultos), comImagem('c', comImagem('a', ocultos))]
  // O "!" só leva imagem quando há o que ler nele: uma seção do lugar vai junto.
  const soORosto = comRevelacoes(antes.revelado, [...umRosto.flatMap((um) => mudancasDoNomeERetrato(um, {}, revelacoesPorAlvo(antes.revelado), 'todos')), { alvo: alvoDaSecao('vb-lugar', 'f', 's'), para: 'todos' }], QUANDO)

  // Sem troca, a cópia do mapa é o retrato que elas já veem. No chão o item é só um brilho: quem mostra a imagem é a mochila.
  const naMao: CarriedItem[] = [{ id: 'do-verbete', ...escondido(DO_ACERVO, 'vb-item') }]
  await naMesa(umRosto, soORosto)
  const semTroca = abrirSala(naMao).acabar()
  for (const chega of [noItem, noPino]) expect(semTroca).toContain(chega)

  await naMesa(outro, soORosto)
  expect(onde(IMAGEM_DE_ANTES, abrirSala(naMao).acabar())).toBeNull()
  const { vazou, naoRodou } = varrerOMestre(IMAGEM_DE_ANTES)
  expect({ vazou, naoRodou, pedidos: varrerOsJogadores(IMAGEM_DE_ANTES).vazou }).toEqual({ vazou: [], naoRodou: [], pedidos: [] })

  await porNoPreludio([...antes.verbetes.values()], antes.revelado)
  useMapStore.getState().loadMap(antes.posto)
  mapaPosto = antes.posto
}, PRAZO_MS)

// ─── Renomeado antes de revelar ──────────────────────────────────────────────

/** O título de antes, e o rótulo guardado nas menções. O resumo, a forma e a seção (`ISCA-PESSOA-RESUMO`) são texto, não cópia do título. */
const TITULO_ANTIGO = /ISCA-(?:PESSOA|LUGAR|ITEM|GRUPO|PAGINA|SESSAO)(?![-\w])|ISCA-ROTULO/
const novoTitulo = (titulo: string) => titulo.replace('ISCA', 'NOVO')
const renomeados = ocultos.map((um) => ({ ...um, titulo: novoTitulo(um.titulo) }))

/** A peça da estante, a cena de fundo e o mapa fechado: o que guarda o título de quando cada verbete se chamava ISCA. */
let guardadoComOTituloAntigo: MapData
let pecaDaEstante: Parameters<typeof colocarPecaDoAcervo>[0]

/** O Prelúdio com os títulos novos e, se pedido, tudo revelado a todos. */
async function noPreludio(verbetes: readonly Verbete[], revelar: boolean): Promise<void> {
  const alvos = revelar ? verbetes.flatMap((um) => [alvoDoVerbete(um.id), alvoDaForma(um.id, 'f'), alvoDaSecao(um.id, 'f', 's')]) : []
  await porNoPreludio(verbetes, comRevelacoes(usePreludio.getState().revelados.get('camp')?.revelado ?? reveladoVazio(), alvos.map((alvo) => ({ alvo, para: 'todos' as const })), QUANDO))
}
async function porNoPreludio(verbetes: readonly Verbete[], revelado: Revelado): Promise<void> {
  const antes = usePreludioNaMesa.getState().mesa
  usePreludio.setState({ verbetes: new Map([...verbetes, REVELADO].map((um) => [um.id, um])), revelados: new Map([['camp', { revelado, soLeitura: null }]]) } as never) // idem
  await vi.waitUntil(() => usePreludioNaMesa.getState().mesa !== antes)
  await assentar()
}
/** As trocas de nome saem em microtarefas: uma volta do relógio passa por todas. */
const assentar = () => new Promise((pronto) => setTimeout(pronto, 0))

/** Os nomes que a mesa mostra: o do pino, o do item (também o guardado), o do token e o de quem fala. */
const nomesPostos = (map: MapData) => ({
  pinos: map.pins.flatMap((pin) => [pin.nome, pin.item?.nome, pin.item?.doVerbete?.guardado?.nome, ...(pin.falas ?? []).map((fala) => fala.quem)]).filter((nome) => nome !== undefined),
  objetos: map.props.map((prop) => prop.item?.doVerbete?.guardado?.nome ?? prop.item?.nome),
  tokens: map.tokens.filter((token) => token.id !== 'ana' && token.id !== 'caio').map((token) => token.name),
  mochilas: map.tokens.flatMap((token) => (token.mochila ?? []).map((vaga) => vaga.doVerbete?.guardado?.nome ?? vaga.nome)),
})

it('o título trocado com tudo oculto vale na mesa: revelado, ninguém recebe o antigo', async () => {
  ligarPinosLigados()
  const posto = mapaPosto.tokens.find((um) => um.nomeDoVerbete !== undefined)
  const item = mapaPosto.props.find((um) => um.item !== undefined)?.item
  if (posto === undefined || item === undefined) throw new Error('faltou o token ou o item')
  pecaDaEstante = { nome: posto.name, tamanho: 1, ...extrasDoTokenParaOAcervo(posto) }
  // O segundo boneco do mesmo verbete, o que o mestre chamou de outro jeito, e o item já na mochila de alguém.
  const escritoAMao = { ...mapaPosto.pins.find((pin) => pin.kind === 'exclamacao' && pin.nome === 'ISCA-LUGAR'), id: 'a-mao', nome: 'Porta do cais' }
  guardadoComOTituloAntigo = {
    ...mapaPosto,
    pins: [...mapaPosto.pins, escritoAMao as Pin], // o pino achado acima, com outro nome
    tokens: [...mapaPosto.tokens.map((um) => (um.id === 'ana' ? { ...um, mochila: [{ ...item, id: 'vaga' }] } : um)), { ...posto, id: 'copia', name: 'ISCA-PESSOA 2', x: 475 }, { ...posto, id: 'vigia', name: 'Vigia do portão', x: 525 }],
  }
  useMapStore.getState().loadMap(guardadoComOTituloAntigo)
  await noPreludio(renomeados, false)
  await noPreludio(renomeados, true)
  mapaPosto = useMapStore.getState().map
  const { vazou, naoRodou } = varrerOMestre(TITULO_ANTIGO)
  expect({ vazou, naoRodou, pedidos: varrerOsJogadores(TITULO_ANTIGO).vazou }).toEqual({ vazou: [], naoRodou: [], pedidos: [] })
  // E o de agora chega, em cada coisa posta: o "!" do lugar, a pessoa e o item. O nome que o mestre escreveu fica.
  const tudo = abrirSala().acabar()
  for (const nome of ['NOVO-LUGAR', 'NOVO-PESSOA', 'NOVO-PESSOA 2', 'NOVO-ITEM', 'Porta do cais', 'Vigia do portão']) expect(tudo).toContain(`"${nome}"`)
  // A luta que começou antes da troca guarda o nome de então nas linhas dela: a tela da jogadora o troca pelo do boneco.
  expect(trocaDeNomes([{ tokenId: posto.id, nome: 'ISCA-PESSOA' }], new Map(mapaPosto.tokens.map((um) => [um.id, um.name])))('ISCA-PESSOA caiu', [posto.id])).toBe('NOVO-PESSOA caiu')
}, PRAZO_MS)

it('o que estava guardado com o título antigo entra em dia: o mapa fechado, a cena de fundo e a peça da estante', async () => {
  useAdventureStore.setState({ cache: { fundo: { status: 'ok', map: guardadoComOTituloAntigo, past: [], future: [], camera: null } } })
  useMapStore.getState().loadMap(guardadoComOTituloAntigo)
  expect(colocarPecaDoAcervo(pecaDaEstante, 'da-estante', { image: null, imageData: null }, { x: 575, y: 575 }, null)).not.toBeNull()
  await assentar()
  const fundo = useAdventureStore.getState().cache.fundo
  for (const map of [useMapStore.getState().map, fundo?.status === 'ok' ? fundo.map : guardadoComOTituloAntigo]) {
    const nomes = nomesPostos(map)
    expect(onde(TITULO_ANTIGO, JSON.stringify(nomes))).toBeNull()
    expect(nomes.mochilas).toEqual(['NOVO-ITEM'])
  }
})

it('o que se põe depois da troca nasce com o título de agora, e o texto do item não diz quem está oculto', async () => {
  const oculto = verbete('personagem', 'vb-dono', 'ISCA-DONO', texto())
  const base = verbete('item', 'vb-item', 'NOVO-ITEM', texto(palavra('Pertence a '), mencao(oculto.id)))
  const item = { ...base, formas: base.formas.map((forma) => ({ ...forma, resumo: '' })) }
  await noPreludio([...renomeados.filter((um) => um.id !== item.id), item, oculto], false)
  // A coisa do Acervo que nasceu do verbete ainda tem o nome de então.
  const acervo = useAcervoDeItensStore.getState().itens
  useAcervoDeItensStore.setState({ itens: [{ id: 'item_verbete_vb-item', nome: 'ISCA-ITEM', imagem: null, descricao: '', categoria: '', preco: null, empilhavel: false }] })
  await COMO_POR.item()
  useAcervoDeItensStore.setState({ itens: acervo })
  await COMO_POR.item()
  await assentar()
  const [doAcervo, novo] = useMapStore.getState().map.props.slice(-2)
  expect([doAcervo?.item?.nome, novo?.item?.nome, novo?.item?.descricao]).toEqual(['NOVO-ITEM', 'NOVO-ITEM', 'Pertence a alguém'])
})

/** Como a coisa está no Acervo de agora: a foto, o texto, a regra e o efeito que a cópia na mochila segue. */
const NOVO_NO_ACERVO = {
  id: 'item_verbete_vb-novo',
  nome: 'ISCA-NOVO',
  imagem: `midia:${FOTO}.png`,
  descricao: 'ISCA-TEXTO',
  categoria: 'ISCA-TEXTO-CATEGORIA',
  preco: 40,
  empilhavel: true,
  tipo: 'consumivel' as const,
  etiquetas: ['ISCA-TEXTO-ETIQUETA'],
  efeito: { mecanica: { versao: 1, acao: 'simples', alvo: { quem: 'aliados', forma: { tipo: 'um' } }, efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: 50 }, emQuem: 'alvo' }] }, gasta: 'um' as const, onde: 'sempre' as const },
}

it('o item do Acervo que o mestre põe no chão ou dá na mão também segue o verbete: oculto, ela lê "Item desconhecido"', async () => {
  await noPreludio([...renomeados, verbete('item', 'vb-novo', 'ISCA-NOVO', texto())], false)
  const paraDar = itemParaDar({ id: 'item_verbete_vb-novo', nome: 'ISCA-NOVO', imagem: null, descricao: 'ISCA-TEXTO', categoria: '', preco: null, empilhavel: true }, [])
  const noChao = itemDoAcervoNoMapa(paraDar)
  const dado = darDoAcervoChange(ficha('ana', 225), paraDar, 2, 'vaga-dada')
  if (noChao === null || dado === null) throw new Error('faltou o item')
  const mapa = useMapStore.getState()
  mapa.loadMap({ ...createEmptyMap('m', 'Mapa', 20, 20, 50), tokens: [ficha('ana', 225)] })
  mapa.applyPlayerChange((map) => applyItemChange({ ...map, pins: [pinoDeItem('pino', { x: 75, y: 75 }, noChao)], props: [objetoDeItem('objeto', { x: 125, y: 75 }, 40, noChao)] }, dado))
  await assentar()
  const { pins, props, tokens } = useMapStore.getState().map
  const itens = [pins[0]?.item, props[0]?.item, tokens[0]?.mochila?.[0]]
  expect(itens.map((um) => [um?.nome, um?.doVerbete?.guardado?.nome])).toEqual(itens.map(() => ['Item desconhecido', 'ISCA-NOVO']))

  // Com o nome escrito pelo mestre (na oferta de troca, no "Editar" da mochila, no item do mapa, no item novo) vai ele, e mais nada do verbete.
  const deAgora = itemParaDar(NOVO_NO_ACERVO, [])
  const semSaber = itemEmDia(deAgora, () => 'esconde')
  const soComONome = itemEmDia(deAgora, () => 'soNome')
  const termos = cleanTradeTerms({ de: '', dou: { itens: ['ISCA-NOVO'], moedas: 0, doAcervo: [itemDaOferta(deAgora, 'ISCA-NOVO', usePreludioNaMesa.getState().mesa)] }, peco: { itemIds: [], moedas: 0 } })
  const trocado = termos === null ? null : tradeChange(ficha('ana', 225), termos.dou, termos.peco, () => 'trocada')
  const renomeada = (item: typeof deAgora) => mochilaComAVagaEditada([{ id: 'vaga', ...item }], 'vaga', { nome: 'ISCA-NOVO', descricao: '', categoria: '', preco: null, quantidade: 1 })?.[0]
  const escritaAMao = { id: 'a-mao', nome: 'ISCA-NOVO', empilhavel: true as const }
  const comOutroNome = [escritaAMao, trocado?.mochilas[0]?.mochila[0], ...[semSaber, { ...soComONome, nome: 'Frasco' }].flatMap((item) => [renomeada(item), { id: 'do-mapa', ...itemComNomeDoMestre(item, 'ISCA-NOVO') }])]
  // O que ela recebe depois de o mapa abrir, a batalha começar e a coisa ser salva no Acervo: é ali que a cópia segue o de agora.
  const depoisDeSeguir = (vaga: CarriedItem) => {
    const { personagens } = converterFichas([NOVO_NO_ACERVO], [{ id: 'f', nome: 'Ana', escolhas: {}, abas: {}, mochila: [vaga] } as unknown as Personagem]) // só o que a conversão e as cópias leem
    const [emDia] = comAsCopiasEmDia(personagens, [NOVO_NO_ACERVO])
    return emDia === undefined ? [] : (fichaComOEfeitoDoItem(emDia, NOVO_NO_ACERVO).mochila ?? [])
  }
  for (const vaga of comOutroNome) {
    if (vaga === undefined) throw new Error('faltou o item com outro nome')
    const [levada] = depoisDeSeguir(vaga)
    expect(levada).toEqual({ id: vaga.id, nome: 'ISCA-NOVO', empilhavel: true, doVerbete: { verbeteId: 'vb-novo', solto: { peca: NOVO_NO_ACERVO.id } } })
    // Só o mestre sabe que peça ela é: o puzzle que a pede continua aceitando.
    expect(levada === undefined ? undefined : idDaPeca(levada)).toBe(NOVO_NO_ACERVO.id)
  }
  // Enquanto o que ele é espera o mestre, a lista de itens da batalha não diz nem o tipo dele.
  definirMunicoesDasArmas([NOVO_NO_ACERVO])
  const esperando = [semSaber, soComONome].flatMap((item, i) => depoisDeSeguir({ id: `espera-${i}`, ...item }))
  expect(onde(new RegExp(`${TEXTO_DO_VERBETE.source}|${FOTO}|consumivel`), JSON.stringify(esperando.map(semAsPecasDoEfeito)))).toBeNull()
  expect(itensParaJogador(esperando)).toEqual([])
  definirMunicoesDasArmas([])
})
