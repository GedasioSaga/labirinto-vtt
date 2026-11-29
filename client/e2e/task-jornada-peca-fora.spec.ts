// JORNADA DA PEÇA QUE FALTA FORA DO QUADRO, de ponta a ponta (peças deslizantes, pedido de 29/11/2026).
//
// A FEATURE: no tabuleiro de peças deslizantes em modo figura, com `pecaFora`,
// a peça da casa vazia não vem no quadro: vira um item do Acervo (o encaixe
// `peca-que-falta`) que o mestre esconde no mapa. A jogadora desliza as outras;
// a figura certa NÃO fecha o tabuleiro sozinha. Só fecha quando alguém com o
// item o encaixa na casa vazia com a figura certa. Posta com a figura errada, a
// peça fica solta, tapa a casa (nada desliza) e tocar nela a devolve.
//
// O CAMINHO INTEIRO, só por gestos:
//   1. o MESTRE clica o baú do mapa TESTE-CLAUDE com Selecionar e, na ficha do
//      objeto (seção Conteúdo), põe a "Peça do Farol (madeira)" do Acervo
//      (busca pelo teclado + Enter);
//   2. a JOGADORA toca o baú, joga o minigame "Abrir o baú" pelo teclado e a
//      peça vai para a mochila da ficha de personagem;
//   3. a jogadora toca o selo do puzzle, "Examinar"; põe a peça com a figura
//      errada (fica solta, deslizar é recusado), tira; desliza as peças até a
//      figura ficar certa, confere que NÃO resolveu, e encaixa a peça: resolve.
//
// COMO ESTE ARQUIVO PROVA (preparo herdado de task-jornada-bau):
//   TELAS DE VERDADE. O mestre é o app inteiro em modo Tauri, com disco de
//   mentira (a aventura TESTE-CLAUDE, a ficha One Piece e o Acervo em
//   appData/itens); a jogadora é o `player.html` inteiro, noutro contexto. Só o
//   TRANSPORTE Rust é falsificado: o WebSocket da jogadora vira `net:message`
//   no mestre, e o `net_send` do mestre volta ao socket.
//   O PUZZLE nasce no disco do jeito que o editor o grava: o desafio no ponto,
//   o tabuleiro no `futuro` e o encaixe da peça montado por `comPecaQueFalta`.
//   Sem progresso salvo: o tabuleiro começa no embaralho de verdade da semente.
//   OS ROBÔS só LEEM. O do baú embrulha `JOGO_BAU.criar` para guardar o estado
//   que o jogo cria (nada da regra muda) e toca os fechos pelo teclado. O do
//   tabuleiro lê no DOM onde cada peça está (o `translate` de cada botão
//   `.qpz-dz__peca`), acha o caminho mais curto por busca em largura própria
//   (sem usar a regra do app) e TOCA a peça com um clique de verdade; espera o
//   contador de lances do host subir antes do próximo toque.
//   O EDITOR do mestre é só lido (as stores que o app usa), nunca escrito.
import { test, expect, type Browser, type BrowserContext, type Page, type WebSocketRoute } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Estado as EstadoDoBau } from '../src/minigames/bau/sim'
import { comPecaQueFalta, deslizantesPadrao, ENCAIXE_DA_PECA_QUE_FALTA, idDoItemDaPecaQueFalta, nomeDaPecaQueFalta } from '../src/puzzles/deslizantes/deslizantes'
import { puzzleDoModelo } from '../src/puzzles/padroes'
import { CATEGORIA_DA_PECA_DE_PUZZLE, TEXTO_DA_RECUSA, VERSAO_DO_PUZZLE, type DeslizantesDoPuzzle, type MinigamePuzzle } from '../src/puzzles/tipos'
import { fitCamera } from '../src/pixi/world'
import type { Desafio, MapData, Prop, Token, Wall } from '../src/types/map'
import { mostrarColunaDireita } from './helpers/colunaDireita'
import { pickTool } from './helpers/tools'

// Disco apertado nesta máquina: sem trace, sem vídeo e sem foto de falha.
test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'PECA01'
const ANA = 'Ana'
const AVENTURA = 'TESTE-CLAUDE'
const ID_CENA = 'scene_teste_claude'
const PASTA = 'C:/appdata/maps/map_teste_claude'
const TOKEN_ANA = 'Lanterna'
const ID_TOKEN = 'tok-lanterna'
const ID_PERSONAGEM = 'p-lanterna'
const VIDA_MAXIMA = 30

const ID_BAU = 'bau-do-farol'
const ID_DO_DESAFIO = 'puzzle-do-farol'
/** O nome do mestre (o aviso dele) e o título que a jogadora lê. */
const NOME_DO_DESAFIO = 'Painel do Farol'
const TITULO_DO_PUZZLE = 'Painel do Farol'
const TEXTO_DO_DESFECHO = 'A peça que faltava assenta. Algo estala atrás do painel.'
/** O item da peça que falta, como o contrato da feature o nomeia (conferido contra ela no começo do teste). */
const PECA = { id: 'item_deslizante_farol_madeira_3', nome: 'Peça do Farol (madeira)' }

/** A semente do embaralho: a mesma partida a cada rodada. */
const SEMENTE = 1847
const TABULEIRO: DeslizantesDoPuzzle = { ...deslizantesPadrao(SEMENTE), pecaFora: true }
const LADO = TABULEIRO.lado
/** O 3 x 3 mais longe da figura está a 31 lances; passar disso é robô perdido. */
const LANCES_MAX = 40

const GRADE = 50
const COLUNAS = 40
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
/** Igual a `FIT_MARGIN` de player/PlayerView.tsx. */
const FIT_MARGIN_JOGADOR = 24
/** O selo do desafio fica na altura da cabeça do pino: 31 px de mundo acima do ponto (como em task-jornada-pesca). */
const CABECA_DO_SELO_JOGADOR = 31
/** Botão parado antes de soltar: toque de dedo, abaixo dos 500 ms que viram sinal de mapa. */
const TOQUE_MS = 120

/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
/** A vela do baú tem 20 s; três tentativas e folga. */
const PARTIDA_MS = 75_000
/** Depois da figura certa: tempo de sobra para um "resolveu" sozinho aparecer, se houvesse. */
const SEM_RESOLVER_SOZINHO_MS = 1500

type Ponto = { x: number; y: number }
const casa = (coluna: number, linha: number): Ponto => ({ x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 })
/** A ficha começa encostada no baú (à esquerda dela) e no selo do puzzle (à direita). */
const POS_BAU = casa(20, 6)
const POS_ANA = casa(21, 6)
const POS_SELO = casa(22, 6)

// ───────────────────────────────────────────────────────────────────────────
// O disco: a aventura TESTE-CLAUDE (baú vazio + puzzle), a ficha One Piece e o Acervo
// ───────────────────────────────────────────────────────────────────────────

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

/** O baú como o editor o grava antes de o mestre pôr qualquer coisa: só o tipo do móvel. */
function bauVazio(): Prop {
  return { id: ID_BAU, src: '', x: POS_BAU.x, y: POS_BAU.y, width: 40, height: 40, linkedMapPath: null, mobilia: 'bau' }
}

/** O puzzle como o editor o grava: o tabuleiro no `futuro` e o encaixe da peça que falta em `encaixes`. */
function minigameDoPainel(): MinigamePuzzle {
  const base = puzzleDoModelo('fonte')
  const puzzle = comPecaQueFalta({
    ...base,
    nome: NOME_DO_DESAFIO,
    nomePublico: TITULO_DO_PUZZLE,
    encaixes: [],
    futuro: TABULEIRO,
    dica: { tipo: 'texto', texto: 'Falta uma peça no tabuleiro. Alguém a guardou longe daqui.' },
    desfecho: { modo: 'cena', texto: TEXTO_DO_DESFECHO, itens: [], moedas: 0, documentos: [], abrePorta: false },
  })
  return { jogo: 'puzzle', versao: VERSAO_DO_PUZZLE, npc: '', modeloId: null, puzzle }
}

function mapaDoTeste(): MapData {
  const base = createEmptyMap('map_teste_claude', AVENTURA, COLUNAS, LINHAS, GRADE)
  const ficha: Token = { id: ID_TOKEN, characterId: ID_PERSONAGEM, name: TOKEN_ANA, x: POS_ANA.x, y: POS_ANA.y, size: 1, image: null, color: '#3cff00' }
  const desafio: Desafio = { id: ID_DO_DESAFIO, nome: NOME_DO_DESAFIO, nomeProprio: true, lugar: { tipo: 'ponto', x: POS_SELO.x, y: POS_SELO.y }, minigame: minigameDoPainel() }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    // O contorno faz o enquadramento do editor e o da chegada do jogador serem o mundo inteiro.
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [ficha],
    props: [bauVazio()],
    desafios: [desafio],
  }
}

function discoDaAventura(mapa: MapData): Record<string, string> {
  const aventura = {
    version: 1,
    id: 'adv_teste_claude',
    name: AVENTURA,
    startSceneId: ID_CENA,
    scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }],
    // A ficha do sistema: One Piece (embutido no app); a mochila que conta é a DESTA ficha, não a do boneco.
    sistemaDeRpg: 'one-piece',
    personagens: [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: TOKEN_ANA, recursos: { hp: VIDA_MAXIMA }, maximos: { hp: VIDA_MAXIMA } }],
  }
  // O Acervo de itens: appData/itens/itens.json (lib/acervoDeItens.ts), com o item da peça que falta.
  const itemDaPeca = { id: PECA.id, nome: PECA.nome, imagem: null, descricao: '', categoria: CATEGORIA_DA_PECA_DE_PUZZLE, preco: null, empilhavel: false }
  const acervo = { version: 1, categorias: [CATEGORIA_DA_PECA_DE_PUZZLE], itens: [itemDaPeca] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify(acervo, null, 2),
  }
}

// ───────────────────────────────────────────────────────────────────────────
// Os globais de página desta jornada (nomes próprios: o tipo `Window` é um só para todos os specs)
// ───────────────────────────────────────────────────────────────────────────

type HandlerTauri = (evento: { event: string; id: number; payload: unknown }) => void

declare global {
  interface Window {
    /** Mestre: entrega um evento do Tauri de mentira aos ouvintes do app (`net:message`). */
    __pfEmitirTauri?: (event: string, payload: unknown) => void
    /** Mestre: o `net_send` do app, exposto pelo spec, leva o texto ao socket da jogadora. */
    __pfParaJogador?: (clientId: string, texto: string) => void
    /** Jogadora: os estados de tentativa do baú que o jogo criou, na ordem (só leitura). */
    __pfEstadosDoBau?: EstadoDoBau[]
  }
}

// ───────────────────────────────────────────────────────────────────────────
// O mestre: app em modo Tauri, disco de mentira e transporte de mentira
// ───────────────────────────────────────────────────────────────────────────

interface Rede {
  mestre: Page
  sockets: Map<string, WebSocketRoute>
  /** Mensagens da jogadora entregues ao mestre uma de cada vez, na ordem em que chegaram. */
  fila: Promise<void>
}

async function mestreAbreAMesa(mestre: Page, mapa: MapData): Promise<Rede> {
  const rede: Rede = { mestre, sockets: new Map(), fila: Promise.resolve() }
  await mestre.exposeFunction('__pfParaJogador', (clientId: string, texto: string) => {
    rede.sockets.get(clientId)?.send(texto)
  })
  await mestre.addInitScript(
    ({ arquivos, codigo }: { arquivos: Record<string, string>; codigo: string }) => {
      // Só o editor: o popup da Visão de jogador é outra página e não leva o disco.
      if (location.pathname.indexOf('visao-jogador') !== -1) return
      // A lista de recursos guarda a URL de cada módulo que o app carregou (ver `urlDoModulo`); o padrão de 250 não cabe o app em dev.
      performance.setResourceTimingBufferSize(10_000)
      const textos: Record<string, string> = { ...arquivos }
      const semBarraFinal = (p: string): string => p.replace(/[/]+$/, '')
      const existe = (caminho: string): boolean => {
        const c = semBarraFinal(caminho)
        return Object.keys(textos).some((p) => p === c || p.indexOf(`${c}/`) === 0)
      }
      const callbacks = new Map<number, HandlerTauri>()
      const ouvintes = new Map<number, { event: string; handler: HandlerTauri }>()
      let proximoId = 1
      window.__pfEmitirTauri = (event, payload) => {
        for (const [id, ouvinte] of ouvintes) if (ouvinte.event === event) ouvinte.handler({ event, id, payload })
      }
      // O `unlisten` do Tauri passa por aqui antes do invoke (como em task-jornada-chat-salvo): o Tauri de verdade o
      // tem, e sem ele o ouvinte que o app solta no meio da jornada vira erro de página no mestre.
      Reflect.set(window, '__TAURI_EVENT_PLUGIN_INTERNALS__', { unregisterListener: (_event: string, id: number) => ouvintes.delete(id) })
      // O app em modo Tauri: só nele há livro da mesa, sala e aventura do disco.
      Reflect.set(window, 'isTauri', true)
      Reflect.set(window, '__TAURI_INTERNALS__', {
        metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
        convertFileSrc: (caminho: string) => String(caminho),
        transformCallback: (cb: HandlerTauri) => {
          const id = proximoId
          proximoId += 1
          callbacks.set(id, cb)
          return id
        },
        invoke: async (cmd: string, args?: unknown) => {
          const campo = (nome: string): unknown => (typeof args === 'object' && args !== null ? Reflect.get(args, nome) : undefined)
          switch (cmd) {
            case 'net_start_room':
              return { code: codigo, urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
            case 'net_send':
              window.__pfParaJogador?.(String(campo('clientId')), JSON.stringify(campo('msg')))
              return null
            case 'plugin:event|listen': {
              const id = Number(campo('handler'))
              const cb = callbacks.get(id)
              if (cb) ouvintes.set(id, { event: String(campo('event')), handler: cb })
              return id
            }
            case 'plugin:event|unlisten':
              ouvintes.delete(Number(campo('eventId')))
              return null
            case 'plugin:path|resolve_directory':
              return 'C:/appdata'
            case 'plugin:path|join': {
              const partes = campo('paths')
              return Array.isArray(partes) ? partes.map(String).join('/') : ''
            }
            case 'plugin:path|dirname': {
              const p = String(campo('path'))
              return p.slice(0, Math.max(0, p.lastIndexOf('/')))
            }
            case 'plugin:fs|exists':
              return existe(String(campo('path')))
            case 'plugin:fs|read_text_file': {
              const caminho = String(campo('path'))
              if (!(caminho in textos)) throw new Error(`arquivo não existe: ${caminho}`)
              return Array.from(new TextEncoder().encode(textos[caminho]))
            }
            case 'plugin:fs|read_dir': {
              const prefixo = `${semBarraFinal(String(campo('path')))}/`
              const filhos = new Map<string, boolean>()
              for (const p of Object.keys(textos)) {
                if (p.indexOf(prefixo) !== 0) continue
                const resto = p.slice(prefixo.length)
                const corte = resto.indexOf('/')
                const nome = corte === -1 ? resto : resto.slice(0, corte)
                filhos.set(nome, (filhos.get(nome) ?? false) || corte !== -1)
              }
              return Array.from(filhos.entries()).map(([name, isDirectory]) => ({ name, isDirectory, isFile: !isDirectory, isSymlink: false }))
            }
            default:
              // Gravar no disco, parar a sala, expulsar: nada disso muda o que esta jornada lê.
              return null
          }
        },
      })
    },
    { arquivos: discoDaAventura(mapa), codigo: CODIGO },
  )

  await mestre.goto('/')
  await mestre.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  await mestre.getByRole('button', { name: new RegExp(AVENTURA) }).click()
  await mestre.waitForSelector('canvas')
  await mostrarColunaDireita(mestre)
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.getByRole('button', { name: 'Abrir mesa online' }).click()
  await expect(mestre.getByText(CODIGO).first()).toBeVisible()
  return rede
}

/** Aba Grupo, card do jogador, "Atribuir <ficha>". */
async function mestreAtribui(mestre: Page, jogador: string, nomeDoToken: string): Promise<void> {
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  const card = mestre.locator('#lb-rail-panel-room .lb-field').filter({ hasText: `${jogador} —` })
  await card.getByRole('button', { name: `Atribuir ${nomeDoToken}` }).click()
  await expect(card.getByRole('button', { name: `Remover ${nomeDoToken}` }), `${jogador} deveria ficar com ${nomeDoToken}`).toBeVisible()
}

/**
 * Mundo → tela do mestre, pela câmera que o editor usa agora (só lida da store,
 * como task-door-app-1440): o livro do mestre abre e fecha ao lado do canvas e
 * muda o tamanho dele depois do enquadramento de abertura.
 */
async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  const caixa = await mestre.locator('canvas').first().boundingBox()
  if (!caixa) throw new Error('régua: o canvas do mestre não tem caixa')
  const c = await mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x, y, scale }
  })
  return { x: caixa.x + p.x * c.scale + c.x, y: caixa.y + p.y * c.scale + c.y }
}

/** O que o editor do mestre tem agora: o baú, a mochila da ficha de personagem e o progresso do puzzle (só leitura). */
interface LidoDoEditor {
  bau: { itens: { nome: string; quantidade: number; itemId: string | null }[]; armadilha: string | null; aberto: string | null } | null
  mochila: { nome: string; quantidade: number; itemId: string | null }[]
  puzzle: { resolvidoPor: string | null; postaItemId: string | null; lances: number }
}

async function lerEditor(mestre: Page): Promise<LidoDoEditor> {
  return mestre.evaluate(
    async ({ idBau, idPersonagem, idDesafio, idEncaixe }) => {
      // Num vite reaproveitado o módulo pode vir carimbado (`?t=<ms>`): importar a URL sem carimbo daria outra store.
      const urlDe = (caminho: string): string => performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === caminho) ?? caminho
      const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ urlDe('/src/stores/mapStore.ts'))
      const aventuras: typeof import('/src/stores/adventureStore.ts') = await import(/* @vite-ignore */ urlDe('/src/stores/adventureStore.ts'))
      const { props, desafios } = mapas.useMapStore.getState().map
      const conteudo = props.find((p) => p.id === idBau)?.conteudo
      const personagem = aventuras.personagensAtivos(aventuras.useAdventureStore.getState()).find((p) => p.id === idPersonagem)
      const progresso = (desafios ?? []).find((d) => d.id === idDesafio)?.progressoDoPuzzle
      const posta = progresso?.encaixes[idEncaixe] ?? null
      return {
        bau:
          conteudo === undefined
            ? null
            : {
                itens: conteudo.itens.map(({ item, quantidade }) => ({ nome: item.nome, quantidade, itemId: item.itemId ?? null })),
                armadilha: conteudo.armadilha?.tipo ?? null,
                aberto: conteudo.aberto?.por ?? null,
              },
        mochila: (personagem?.mochila ?? []).map((item) => ({ nome: item.nome, quantidade: item.quantidade ?? 1, itemId: item.itemId ?? null })),
        puzzle: {
          resolvidoPor: progresso?.resolvido?.por ?? null,
          postaItemId: posta !== null && 'vaga' in posta ? (posta.vaga.itemId ?? null) : null,
          lances: progresso?.deslizantes?.lances ?? 0,
        },
      }
    },
    { idBau: ID_BAU, idPersonagem: ID_PERSONAGEM, idDesafio: ID_DO_DESAFIO, idEncaixe: ENCAIXE_DA_PECA_QUE_FALTA },
  )
}

// ───────────────────────────────────────────────────────────────────────────
// A jogadora: player.html inteiro
// ───────────────────────────────────────────────────────────────────────────

const contextosDeJogador: BrowserContext[] = []

test.afterEach(async () => {
  await Promise.all(contextosDeJogador.splice(0).map((contexto) => contexto.close()))
})

async function jogadoraEntra(browser: Browser, baseURL: string, rede: Rede, clientId: string, nome: string): Promise<Page> {
  const contexto = await browser.newContext({ baseURL, viewport: TELA })
  contextosDeJogador.push(contexto)
  const page = await contexto.newPage()
  await page.routeWebSocket(
    (url) => url.pathname === '/ws',
    (ws) => {
      rede.sockets.set(clientId, ws)
      ws.onMessage((bruto) => {
        const texto = typeof bruto === 'string' ? bruto : bruto.toString('utf8')
        rede.fila = rede.fila
          .then(() =>
            rede.mestre.evaluate(({ c, t }) => {
              const msg: unknown = JSON.parse(t)
              window.__pfEmitirTauri?.('net:message', { clientId: c, msg })
            }, { c: clientId, t: texto }),
          )
          .catch(() => undefined)
      })
    },
  )
  await page.goto('/player.html')
  const codigo = page.getByLabel('Código da mesa online')
  await codigo.click()
  await codigo.pressSequentially(CODIGO, { delay: 20 })
  const campoNome = page.getByLabel('Seu nome')
  await campoNome.click()
  await campoNome.pressSequentially(nome, { delay: 20 })
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('status')).toHaveText(/Aguardando o mestre/, { timeout: ESPERA })
  return page
}

/** Com a ficha à vista e fora dos painéis, a câmera de chegada do jogador é a do mapa inteiro (player/arrivalCamera.ts). */
const CAMERA_JOGADOR = fitCamera({ minX: 0, minY: 0, maxX: LARGURA, maxY: ALTURA }, TELA, FIT_MARGIN_JOGADOR)

function naTelaDoJogador(p: Ponto): Ponto {
  return { x: Math.round(p.x * CAMERA_JOGADOR.scale + CAMERA_JOGADOR.x), y: Math.round(p.y * CAMERA_JOGADOR.scale + CAMERA_JOGADOR.y) }
}

async function tocar(page: Page, p: Ponto): Promise<void> {
  await page.mouse.move(p.x, p.y)
  await page.mouse.down()
  await page.waitForTimeout(TOQUE_MS)
  await page.mouse.up()
}

// ───────────────────────────────────────────────────────────────────────────
// O robô do baú (de task-jornada-bau): lê o estado da tentativa e toca os fechos pelo teclado
// ───────────────────────────────────────────────────────────────────────────

/**
 * Roda NA PÁGINA da jogadora, antes do toque no baú: embrulha `JOGO_BAU.criar`
 * para guardar cada estado que o jogo cria. O invólucro devolve o mesmo estado
 * e não mexe em regra nenhuma; o motor continua sendo o único que dá passo.
 * Guarda TODOS: no dev o React (StrictMode) chama duas vezes o inicializador e
 * descarta o segundo; quem anda é lido pelo tempo (`t > 0`).
 */
async function instalarOlhoNoBau(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/minigames/bau/jogo.ts') ?? '/src/minigames/bau/jogo.ts'
    const modulo: typeof import('/src/minigames/bau/jogo.ts') = await import(/* @vite-ignore */ url)
    const jogo = modulo.JOGO_BAU
    const criarDoJogo = jogo.criar
    // `Reflect.set`: a propriedade é do contrato `JogoDeAbrir`; o objeto exportado é literal e aceita a troca.
    Reflect.set(jogo, 'criar', (semente: string, dif: EstadoDoBau['dif']): EstadoDoBau => {
      const estado = criarDoJogo(semente, dif)
      window.__pfEstadosDoBau = [...(window.__pfEstadosDoBau ?? []), estado]
      return estado
    })
  })
}

interface LeituraDoBau {
  fim: string | null
  /** Fecho em aviso (o solavanco vem aí); -1 = nenhum. */
  alvo: number
  a: number[]
  preso: boolean[]
}

/** A tentativa que anda, criada a partir do índice `desde` (a mais nova com tempo corrido); `null` = nenhuma andou ainda. */
async function lerBau(page: Page, desde: number): Promise<LeituraDoBau | null> {
  return page.evaluate((inicio) => {
    const andando = (window.__pfEstadosDoBau ?? []).slice(inicio).filter((e) => e.t > 0)
    const e = andando[andando.length - 1]
    if (e === undefined) return null
    return { fim: e.fim, alvo: e.avisoEm, a: e.fechos.map((f) => f.a), preso: e.fechos.map((f) => f.preso > 0) }
  }, desde)
}

async function quantosEstados(page: Page): Promise<number> {
  return page.evaluate(() => (window.__pfEstadosDoBau ?? []).length)
}

/** O robô toca um fecho quando o vê abaixo disto (o "cedo demais" do Normal é 0,85: folga para o atraso do fio). */
const TOCA_ABAIXO = 0.6
/** O dedo de gente não bate mais rápido que isso. */
const INTERVALO_MIN_MS = 160
/** Não toca de novo um fecho que tocou há menos que isto (a leitura seguinte ainda pode ser de antes do toque). */
const MEMORIA_MS = 300
/** Entre duas leituras do robô. */
const OLHADA_MS = 40

function escolherFecho(l: LeituraDoBau, agora: number, tocouEm: readonly number[]): number {
  const livre = (i: number, memoria: number): boolean => l.preso[i] === false && agora - (tocouEm[i] ?? -Infinity) >= memoria
  // O fecho que acendeu: tocar já (segurar o que acendeu nunca emperra).
  if (l.alvo >= 0 && livre(l.alvo, OLHADA_MS * 3)) return l.alvo
  let melhor = -1
  l.a.forEach((a, i) => {
    if (!livre(i, MEMORIA_MS) || a > TOCA_ABAIXO) return
    if (melhor < 0 || a < (l.a[melhor] ?? 1)) melhor = i
  })
  return melhor
}

/** Joga até a tampa subir; se a vela apagar, "Tentar de novo" (sem consequência). Devolve quantas tentativas levou. */
async function jogarOBau(page: Page): Promise<number> {
  const fim = Date.now() + PARTIDA_MS
  let tentativas = 1
  let desde = 0
  let ultimoToque = -Infinity
  const tocouEm: number[] = []
  if ((await quantosEstados(page)) === 0) throw new Error('o olho no baú não viu tentativa nenhuma: o invólucro de JOGO_BAU.criar não pegou')
  while (Date.now() < fim) {
    const l = await lerBau(page, desde)
    if (l === null) {
      await page.waitForTimeout(OLHADA_MS)
      continue
    }
    if (l.fim === 'abriu') return tentativas
    if (l.fim === 'tempo') {
      const deNovo = page.locator('.lb-abrir').getByRole('button', { name: 'Tentar de novo' })
      await expect(deNovo, 'a vela apagou: o cartão "Não abriu" deveria oferecer "Tentar de novo"').toBeVisible({ timeout: ESPERA })
      desde = await quantosEstados(page)
      await deNovo.click()
      tentativas += 1
      tocouEm.length = 0
      continue
    }
    const agora = Date.now()
    const fecho = agora - ultimoToque < INTERVALO_MIN_MS ? -1 : escolherFecho(l, agora, tocouEm)
    if (fecho >= 0) {
      await page.keyboard.press(`Digit${fecho + 1}`)
      ultimoToque = Date.now()
      tocouEm[fecho] = ultimoToque
    }
    await page.waitForTimeout(OLHADA_MS)
  }
  throw new Error(`o baú não abriu em ${PARTIDA_MS / 1000} s (${tentativas} tentativas)`)
}

// ───────────────────────────────────────────────────────────────────────────
// O robô do tabuleiro: lê onde cada peça está, busca o caminho e TOCA a peça
// ───────────────────────────────────────────────────────────────────────────

/**
 * Onde cada peça está agora, na tela da jogadora: a peça de cada casa (na ordem
 * de leitura), e a vazia (`lado² - 1`) na casa que sobra. A casa sai do
 * `translate(col%, lin%)` que o tabuleiro põe em cada botão `.qpz-dz__peca`.
 */
async function lerTabuleiro(page: Page): Promise<number[]> {
  return page.evaluate((lado) => {
    const total = lado * lado
    const pecas = Array.from(document.querySelectorAll<HTMLElement>('.tpz .qpz-dz__peca'))
    if (pecas.length !== total - 1) throw new Error(`o tabuleiro tem ${pecas.length} peças, e não ${total - 1}`)
    const casas = Array.from({ length: total }, () => total - 1)
    const ocupadas = new Set<number>()
    for (const el of pecas) {
      const achou = /translate\((-?[\d.]+)%,\s*(-?[\d.]+)%\)/.exec(el.style.transform)
      if (achou === null) throw new Error(`a peça ${el.dataset.peca ?? '?'} sem posição legível: "${el.style.transform}"`)
      const coluna = Math.round(Number(achou[1]) / 100)
      const linha = Math.round(Number(achou[2]) / 100)
      const onde = linha * lado + coluna
      if (ocupadas.has(onde)) throw new Error(`duas peças na casa ${onde}`)
      ocupadas.add(onde)
      casas[onde] = Number(el.dataset.peca)
    }
    return casas
  }, LADO)
}

/** As casas vizinhas (sem diagonal): escrito aqui, de propósito sem a regra do app. */
function vizinhasDaCasa(onde: number, lado: number): number[] {
  const linha = Math.floor(onde / lado)
  const coluna = onde % lado
  const vizinhas: number[] = []
  if (linha > 0) vizinhas.push(onde - lado)
  if (linha < lado - 1) vizinhas.push(onde + lado)
  if (coluna > 0) vizinhas.push(onde - 1)
  if (coluna < lado - 1) vizinhas.push(onde + 1)
  return vizinhas
}

/** As peças a tocar, na ordem, de `casas` até a figura pronta (busca em largura; o 3 x 3 tem 181.440 arrumações). */
function caminhoAteAFigura(casas: readonly number[], lado: number): number[] {
  const total = lado * lado
  const vazia = total - 1
  const pronta = Array.from({ length: total }, (_, i) => i).join(',')
  const inicio = casas.join(',')
  if (inicio === pronta) return []
  const veioDe = new Map<string, { antes: string; peca: number }>([[inicio, { antes: '', peca: -1 }]])
  let fronteira: number[][] = [[...casas]]
  while (fronteira.length > 0) {
    const proxima: number[][] = []
    for (const estado of fronteira) {
      const chave = estado.join(',')
      const ondeVazia = estado.indexOf(vazia)
      for (const onde of vizinhasDaCasa(ondeVazia, lado)) {
        const peca = estado[onde]
        if (peca === undefined) continue
        const novo = [...estado]
        novo[ondeVazia] = peca
        novo[onde] = vazia
        const k = novo.join(',')
        if (veioDe.has(k)) continue
        veioDe.set(k, { antes: chave, peca })
        if (k === pronta) {
          const caminho: number[] = []
          for (let passo = veioDe.get(k); passo !== undefined && passo.peca >= 0; passo = veioDe.get(passo.antes)) caminho.unshift(passo.peca)
          return caminho
        }
        proxima.push(novo)
      }
    }
    fronteira = proxima
  }
  throw new Error(`o tabuleiro ${inicio} não tem volta para a figura`)
}

/** Os lances que o host contou, pelo pé da tela ("12 lances.", ou "Resolvido. Em 12 lances."); 0 antes do primeiro. */
async function lancesNaTela(page: Page): Promise<number> {
  const texto = (await page.locator('.tpz .tpz__estado').innerText()).trim()
  const achou = /(\d+) lances?\./.exec(texto)
  return achou === null ? 0 : Number(achou[1])
}

/** A peça vizinha da vazia (a que deslizaria agora). */
function umaPecaQueDesliza(casas: readonly number[], lado: number): number {
  const peca = casas[vizinhasDaCasa(casas.indexOf(lado * lado - 1), lado)[0] ?? -1]
  if (peca === undefined) throw new Error(`nenhuma peça vizinha da vazia em ${casas.join(',')}`)
  return peca
}

/**
 * Toca as peças, uma por vez, até a figura ficar certa. Cada toque é um clique
 * de verdade no botão da peça; o próximo só vem quando o host contou o lance e
 * a tela mostra o tabuleiro que o toque pedia. Devolve quantos toques deu.
 */
async function deslizarAteAFigura(page: Page): Promise<number> {
  const tela = page.locator('.tpz')
  let toques = 0
  for (;;) {
    const casas = await lerTabuleiro(page)
    const caminho = caminhoAteAFigura(casas, LADO)
    const peca = caminho[0]
    if (peca === undefined) return toques
    if (toques >= LANCES_MAX) throw new Error(`o robô passou de ${LANCES_MAX} lances sem fechar a figura (agora: ${casas.join(',')})`)
    const antes = await lancesNaTela(page)
    const esperado = [...casas]
    const de = esperado.indexOf(peca)
    const para = esperado.indexOf(LADO * LADO - 1)
    esperado[para] = peca
    esperado[de] = LADO * LADO - 1
    await tela.locator(`.qpz-dz__peca[data-peca="${peca}"]`).click()
    toques += 1
    await expect.poll(() => lancesNaTela(page), { message: `o host deveria contar o lance da peça ${peca + 1} (toque ${toques})`, timeout: ESPERA }).toBe(antes + 1)
    await expect.poll(() => lerTabuleiro(page), { message: `a peça ${peca + 1} deveria ter ido para a casa vazia`, timeout: ESPERA }).toEqual(esperado)
  }
}

// ───────────────────────────────────────────────────────────────────────────
// A jornada
// ───────────────────────────────────────────────────────────────────────────

test('peça que falta fora do quadro: o mestre põe a peça no baú, a jogadora a pega, desliza a figura (que não fecha sozinha) e encaixa a peça na casa vazia', async ({ browser, page: mestre, baseURL }) => {
  test.setTimeout(300_000)
  const erros: string[] = []
  mestre.on('pageerror', (erro) => erros.push(`mestre: ${erro.message}`))

  // Controles: o item que a jornada usa é o que a feature diz, e o puzzle do disco leva o encaixe da peça.
  expect(idDoItemDaPecaQueFalta(TABULEIRO), 'o id do item da peça que falta').toBe(PECA.id)
  expect(nomeDaPecaQueFalta(TABULEIRO), 'o nome do item da peça que falta').toBe(PECA.nome)
  const mapa = mapaDoTeste()
  const doDisco = mapa.desafios?.[0]?.minigame
  expect(doDisco?.jogo === 'puzzle' ? doDisco.puzzle.encaixes.map((e) => ({ id: e.id, jeito: e.jeito, itemId: e.jeito === 'peca' ? e.itemId : null })) : null, 'controle: o puzzle do disco tem o encaixe da peça que falta').toEqual([
    { id: ENCAIXE_DA_PECA_QUE_FALTA, jeito: 'peca', itemId: PECA.id },
  ])

  const rede = await mestreAbreAMesa(mestre, mapa)
  const ana = await jogadoraEntra(browser, baseURL ?? '', rede, 'c1', ANA)
  ana.on('pageerror', (erro) => erros.push(`jogadora: ${erro.message}`))
  await mestreAtribui(mestre, ANA, TOKEN_ANA)
  await expect(ana.locator('canvas').first(), 'a jogadora: o mapa não apareceu').toBeVisible({ timeout: ESPERA })

  // 1. O mestre clica o baú com Selecionar e, na ficha, seção Conteúdo, põe a peça do Acervo (busca + Enter).
  await pickTool(mestre, 'Selecionar')
  const noBau = await naTelaDoMestre(mestre, POS_BAU)
  await mestre.mouse.click(noBau.x, noBau.y)
  const maisItem = mestre.getByRole('button', { name: '+ Item do acervo' })
  await expect(maisItem, 'clicar o baú com Selecionar deveria abrir a ficha do objeto com a seção Conteúdo').toBeVisible({ timeout: ESPERA })
  await maisItem.click()
  const procurar = mestre.getByRole('dialog', { name: 'Itens do acervo' }).getByRole('searchbox', { name: 'Procurar no acervo' })
  await expect(procurar, '"+ Item do acervo" deveria abrir a busca no Acervo').toBeFocused({ timeout: ESPERA })
  await mestre.keyboard.type('Farol', { delay: 25 })
  await expect(mestre.locator('.lb-conteudo__achado').first(), 'a busca "Farol" deveria achar a peça').toContainText(PECA.nome)
  await mestre.keyboard.press('Enter')
  await expect(mestre.locator('.lb-conteudo__item').filter({ hasText: PECA.nome }), 'Enter deveria pôr a peça no baú').toHaveCount(1, { timeout: ESPERA })
  expect((await lerEditor(mestre)).bau, 'controle: o baú do EDITOR tem a peça, sem armadilha').toEqual({ itens: [{ nome: PECA.nome, quantidade: 1, itemId: PECA.id }], armadilha: null, aberto: null })
  await mestre.keyboard.press('Escape')

  // 2. A jogadora toca o baú, joga pelo teclado e leva a peça para a mochila da ficha.
  await ana.waitForTimeout(1000)
  await instalarOlhoNoBau(ana)
  await tocar(ana, naTelaDoJogador(POS_BAU))
  const jogoDoBau = ana.locator('.lb-abrir')
  await expect(jogoDoBau, 'encostada, tocar o baú deveria abrir o minigame').toBeVisible({ timeout: ESPERA })
  await jogoDoBau.getByRole('button', { name: 'Começar' }).click()
  const tentativas = await jogarOBau(ana)
  const cartaoDoBau = jogoDoBau.locator('.ab-cartao')
  await expect(cartaoDoBau.getByRole('heading', { name: 'Abriu!' }), 'vencido, o baú deveria mostrar "Abriu!"').toBeVisible({ timeout: ESPERA })
  await expect(cartaoDoBau.getByRole('list', { name: 'Itens' }).getByRole('listitem')).toHaveText([`${PECA.nome}×1`])
  await cartaoDoBau.getByRole('button', { name: 'Fechar' }).click()
  await expect(jogoDoBau, '"Fechar" deveria tirar o minigame da tela').toHaveCount(0, { timeout: ESPERA })
  await expect.poll(async () => (await lerEditor(mestre)).mochila, { message: 'a peça deveria ir para a mochila da ficha de personagem', timeout: ESPERA }).toEqual([{ nome: PECA.nome, quantidade: 1, itemId: PECA.id }])
  console.log(`[peca-fora] baú aberto em ${tentativas} tentativa(s)`)

  // 3. Toca o selo do puzzle e "Examinar": a tela do puzzle abre com a casa vazia como encaixe e a peça na mochila.
  await tocar(ana, naTelaDoJogador({ x: POS_SELO.x, y: POS_SELO.y - CABECA_DO_SELO_JOGADOR }))
  const examinar = ana.getByRole('dialog').getByRole('button', { name: 'Examinar', exact: true })
  await expect(examinar, 'tocar o selo do puzzle deveria abrir o cartão com "Examinar"').toBeVisible({ timeout: ESPERA })
  await expect(examinar, 'encostada, "Examinar" deveria estar aceso').toBeEnabled()
  await examinar.click()
  const tela = ana.locator('.tpz')
  const tabuleiro = tela.locator('.qpz-dz')
  await expect(tabuleiro, '"Examinar" deveria abrir a tela do puzzle com o tabuleiro').toBeVisible({ timeout: ESPERA })
  await expect(tela.locator('.tpz__titulo')).toHaveText(TITULO_DO_PUZZLE)
  const casaVazia = tela.locator(`[data-alvo="encaixe"][data-enc="${ENCAIXE_DA_PECA_QUE_FALTA}"]`)
  await expect(casaVazia, 'a casa vazia deveria ser um encaixe (botão) no tabuleiro').toBeVisible()
  await expect(casaVazia).toHaveAttribute('aria-label', /^A casa vazia: falta uma peça aqui/)
  const pecaNaMochila = tela.locator('.tpz-mochila').getByRole('button', { name: PECA.nome, exact: true })
  await expect(pecaNaMochila, 'a peça do baú deveria estar na mochila do puzzle').toBeVisible()
  const comeco = await lerTabuleiro(ana)
  expect(caminhoAteAFigura(comeco, LADO).length, 'o embaralho não deveria começar na figura pronta').toBeGreaterThan(0)

  // 3a. A peça a qualquer hora: posta com a figura errada, fica solta, tapa a casa (deslizar é recusado), e tocar nela a devolve.
  await pecaNaMochila.click()
  await expect(pecaNaMochila, 'tocar a peça da mochila deveria pô-la na mão').toHaveAttribute('aria-pressed', 'true')
  await casaVazia.click()
  await expect(casaVazia, 'com a figura errada a peça fica solta na casa vazia').toHaveAttribute('aria-label', /posta por você, ainda solta/, { timeout: ESPERA })
  await expect(pecaNaMochila, 'posta, a peça sai da mochila').toHaveCount(0)
  await expect(tabuleiro, 'com a figura errada, pôr a peça não resolve').not.toHaveClass(/is-resolvido/)
  const lancesAntes = await lancesNaTela(ana)
  const tapada = umaPecaQueDesliza(comeco, LADO)
  // Tapada, a peça leva `aria-disabled` (o Playwright a dá por "não habilitada" e não clicaria); o botão
  // continua de verdade na tela e o dedo toca nele igual: o clique vai no mesmo lugar, sem a espera.
  await tela.locator(`.qpz-dz__peca[data-peca="${tapada}"]`).click({ force: true })
  await expect(tela.locator('.qpz-dz__leitor'), 'com a peça solta na casa vazia, deslizar deveria ser recusado').toHaveText(TEXTO_DA_RECUSA.casa_tapada)
  await ana.waitForTimeout(600)
  expect(await lerTabuleiro(ana), 'recusado, o tabuleiro não muda').toEqual(comeco)
  expect(await lancesNaTela(ana), 'recusado, o lance não conta').toBe(lancesAntes)
  await casaVazia.click()
  await expect(pecaNaMochila, 'tocar na peça solta deveria devolvê-la à mochila').toBeVisible({ timeout: ESPERA })
  await expect(casaVazia).toHaveAttribute('aria-label', /^A casa vazia: falta uma peça aqui/)

  // 3b. Desliza até a figura ficar certa: toque a toque, com a casa vazia livre.
  const toques = await deslizarAteAFigura(ana)
  console.log(`[peca-fora] figura certa em ${toques} toques (começo ${comeco.join(',')})`)
  await expect(tela.locator('.qpz-dz__peca'), 'toda peça deveria estar no lugar').toHaveCount(LADO * LADO - 1)
  for (const rotulo of await tela.locator('.qpz-dz__peca').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''))) expect(rotulo, 'toda peça deveria dizer "no lugar"').toContain(', no lugar')

  // A figura certa NÃO fecha sozinha: falta a peça.
  await ana.waitForTimeout(SEM_RESOLVER_SOZINHO_MS)
  await expect(tabuleiro, 'sem a peça, a figura certa não deveria resolver').not.toHaveClass(/is-resolvido/)
  await expect(tela.locator('.tpz__estado'), 'sem a peça, o pé não deveria dizer "Resolvido"').not.toContainText('Resolvido')
  await expect(casaVazia, 'a casa vazia deveria continuar esperando a peça').toHaveAttribute('aria-label', /^A casa vazia: falta uma peça aqui/)
  expect((await lerEditor(mestre)).puzzle, 'no mestre: a figura certa sem a peça não resolve').toEqual({ resolvidoPor: null, postaItemId: null, lances: toques })

  // 3c. Encaixa a peça da mochila na casa vazia: aí resolve.
  await pecaNaMochila.click()
  await expect(pecaNaMochila).toHaveAttribute('aria-pressed', 'true')
  await casaVazia.click()
  await expect(tela.locator('.tpz__estado'), 'com a peça e a figura certa, deveria resolver').toContainText('Resolvido.', { timeout: ESPERA })
  await expect(tabuleiro).toHaveClass(/is-resolvido/)
  await expect(casaVazia).toHaveAttribute('aria-label', 'A peça que faltava, assentada')
  await expect(pecaNaMochila, 'encaixada, a peça sai da mochila').toHaveCount(0)
  await expect(tela.locator('.tpz-cartao'), 'o cartão do desfecho deveria aparecer').toContainText(TEXTO_DO_DESFECHO, { timeout: ESPERA })
  await expect(mestre.locator('.lb-toast').filter({ hasText: `${ANA} resolveu ${NOME_DO_DESAFIO}` }), 'o mestre deveria ver o aviso de resolvido').toBeVisible({ timeout: ESPERA })
  await expect.poll(async () => (await lerEditor(mestre)).puzzle, { message: 'no mestre: resolvido pela Lanterna com a peça posta', timeout: ESPERA }).toEqual({ resolvidoPor: TOKEN_ANA, postaItemId: PECA.id, lances: toques })
  expect((await lerEditor(mestre)).mochila, 'a peça encaixada sai da mochila da ficha').toEqual([])

  expect(erros, `nenhum erro de página no mestre nem na jogadora (${erros.join(' | ')})`).toEqual([])
})
