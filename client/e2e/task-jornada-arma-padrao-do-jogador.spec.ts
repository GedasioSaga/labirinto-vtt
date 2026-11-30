// JORNADA SÓ POR CLIQUES DA "ARMA PADRÃO" PELA TELA DO JOGADOR (c1b24782, bug aberto de 28/11/2026): o dono via qual
// arma a técnica com "Dano da Arma" usa, mas não podia escolher (o toque era só do mestre). Agora a jogadora, na ficha
// dela (Mochila e equipamento), toca "Arma padrão" no Machado; o pedido `mochila.padrao` vai à mesa, o host confere que
// a ficha é dela e a arma está equipada, e a marca volta com a mochila.
//
// COMO ESTE ARQUIVO PROVA (preparo herdado de task-jornada-peca-fora): o mestre é o app inteiro em modo Tauri, com
// disco de mentira (a aventura com a ficha One Piece da Ana e as duas armas equipadas na mochila); a jogadora é o
// `player.html` inteiro, noutro contexto. Só o TRANSPORTE Rust é falsificado: o WebSocket da jogadora vira
// `net:message` no mestre e o `net_send` do mestre volta ao socket. Nenhum setState: o mestre abre a mesa e atribui a
// ficha por clique, a jogadora entra e marca por clique. O que o host gravou é só LIDO na store do mestre, pela mesma
// função que a batalha usa para escolher a arma do "Dano da Arma" (`armaPadraoNaBatalha`).
//
// Vista VERMELHA com o `onMarcarArmaPadrao` tirado de client/src/player/main.tsx (o cartão só mostra a padrão, sem o
// toque) e verde com ele.
//
// O SITE (TelaFicha do Lobby) fica de fora: ele lê e grava a ficha pela nuvem (Worker + conta Google), e não há
// jornada do site com nuvem de mentira para montar em poucos passos; o lado do site tem o teste de unidade do commit
// (net/armaPadraoDoJogador.test.ts, o pedido do dono passa na permissão da nuvem).
//
// COMO RODAR: o vite numa porta própria, sem HMR nem watch,
//   LAB_PORTA=1467 npx vite --config vite.recreate.config.ts --port 1467 --strictPort
// e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-arma-padrao-do-jogador.spec.ts --workers=1
import { test, expect, type Browser, type BrowserContext, type Locator, type Page, type WebSocketRoute } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { CarriedItem, MapData, Token, Wall } from '../src/types/map'
import { mostrarColunaDireita } from './helpers/colunaDireita'

// Disco apertado nesta máquina: sem trace, sem vídeo e sem foto de falha.
test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'PADR01'
const ANA = 'Ana'
const AVENTURA = 'Arma Padrão'
const ID_CENA = 'scene_arma_padrao'
const PASTA = 'C:/appdata/maps/map_arma_padrao'
const TOKEN_ANA = 'Lanterna'
const ID_TOKEN = 'tok-lanterna'
const ID_PERSONAGEM = 'p-lanterna'
const VIDA_MAXIMA = 30
const ESPADA: CarriedItem = { id: 'vaga-espada', nome: 'Espada', tipo: 'corpo', equipado: true }
const MACHADO: CarriedItem = { id: 'vaga-machado', nome: 'Machado', tipo: 'corpo', equipado: true }

const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapaDoTeste(): MapData {
  const base = createEmptyMap('map_arma_padrao', AVENTURA, COLUNAS, LINHAS, GRADE)
  const ficha: Token = { id: ID_TOKEN, characterId: ID_PERSONAGEM, name: TOKEN_ANA, x: 10 * GRADE + GRADE / 2, y: 6 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [ficha],
  }
}

function discoDaAventura(mapa: MapData): Record<string, string> {
  const aventura = {
    version: 1,
    id: 'adv_arma_padrao',
    name: AVENTURA,
    startSceneId: ID_CENA,
    scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }],
    sistemaDeRpg: 'one-piece',
    // As duas armas equipadas na mochila DA FICHA, nenhuma marcada: a padrão é a primeira (a Espada).
    personagens: [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: TOKEN_ANA, recursos: { hp: VIDA_MAXIMA }, maximos: { hp: VIDA_MAXIMA }, mochila: [ESPADA, MACHADO] }],
    // A mochila já mora na ficha (sem a marca, a migração do boneco para a ficha roda ao abrir).
    mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA,
  }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
  }
}

// ───────────────────────────────────────────────────────────────────────────
// Os globais de página desta jornada (nomes próprios: o tipo `Window` é um só para todos os specs)
// ───────────────────────────────────────────────────────────────────────────

type HandlerTauri = (evento: { event: string; id: number; payload: unknown }) => void

declare global {
  interface Window {
    /** Mestre: entrega um evento do Tauri de mentira aos ouvintes do app (`net:message`). */
    __apEmitirTauri?: (event: string, payload: unknown) => void
    /** Mestre: o `net_send` do app, exposto pelo spec, leva o texto ao socket da jogadora. */
    __apParaJogador?: (clientId: string, texto: string) => void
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
  /** Os tipos que a jogadora mandou (só para o laudo do vermelho). */
  pedidos: string[]
}

async function mestreAbreAMesa(mestre: Page, mapa: MapData): Promise<Rede> {
  const rede: Rede = { mestre, sockets: new Map(), fila: Promise.resolve(), pedidos: [] }
  await mestre.exposeFunction('__apParaJogador', (clientId: string, texto: string) => {
    rede.sockets.get(clientId)?.send(texto)
  })
  await mestre.addInitScript(
    ({ arquivos, codigo }: { arquivos: Record<string, string>; codigo: string }) => {
      // Só o editor: o popup da Visão de jogador é outra página e não leva o disco.
      if (location.pathname.indexOf('visao-jogador') !== -1) return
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
      window.__apEmitirTauri = (event, payload) => {
        for (const [id, ouvinte] of ouvintes) if (ouvinte.event === event) ouvinte.handler({ event, id, payload })
      }
      Reflect.set(window, '__TAURI_EVENT_PLUGIN_INTERNALS__', { unregisterListener: (_event: string, id: number) => ouvintes.delete(id) })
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
              window.__apParaJogador?.(String(campo('clientId')), JSON.stringify(campo('msg')))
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
 * O nome da arma que a técnica com "Dano da Arma" usa, na ficha como o mestre a tem agora: a MESMA função da batalha
 * (`armaPadraoNaBatalha`, components/batalha/dadosDoMenu.ts). Só lê a store do mestre, nunca escreve.
 */
async function armaDaTecnicaNoMestre(mestre: Page): Promise<string | null> {
  return mestre.evaluate(async (idPersonagem) => {
    const urlDe = (caminho: string): string => performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === caminho) ?? caminho
    const aventuras: typeof import('/src/stores/adventureStore.ts') = await import(/* @vite-ignore */ urlDe('/src/stores/adventureStore.ts'))
    const menu: typeof import('/src/components/batalha/dadosDoMenu.ts') = await import(/* @vite-ignore */ urlDe('/src/components/batalha/dadosDoMenu.ts'))
    const personagem = aventuras.personagensAtivos(aventuras.useAdventureStore.getState()).find((p) => p.id === idPersonagem) ?? null
    return menu.armaPadraoNaBatalha(personagem, undefined)?.nome ?? null
  }, ID_PERSONAGEM)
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
        const lida: unknown = JSON.parse(texto)
        rede.pedidos.push(typeof lida === 'object' && lida !== null ? String(Reflect.get(lida, 'type')) : '?')
        rede.fila = rede.fila
          .then(() =>
            rede.mestre.evaluate(({ c, t }) => {
              const msg: unknown = JSON.parse(t)
              window.__apEmitirTauri?.('net:message', { clientId: c, msg })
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

/** O cartão da arma em uso na aba "Mochila e equipamento" da ficha aberta. */
function cartaoDaArma(jogadora: Page, nome: string): Locator {
  return jogadora.getByRole('list', { name: 'Armas e roupa em uso' }).getByRole('listitem').filter({ hasText: nome })
}

test('a jogadora marca o Machado como Arma padrão pela tela dela: a marca muda na tela e a técnica com Dano da Arma passa a usá-lo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, mapaDoTeste())
  // Antes de tudo, a padrão é a primeira equipada (a Espada).
  await expect.poll(() => armaDaTecnicaNoMestre(mestre), { timeout: ESPERA }).toBe(ESPADA.nome)

  const jogadora = await jogadoraEntra(browser, baseURL, rede, 'c-ana', ANA)
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(ANA)
  await mestreAtribui(mestre, ANA, TOKEN_ANA)

  // A jogadora abre a ficha dela e a aba da mochila.
  await jogadora.getByRole('button', { name: 'Ficha de personagem' }).click()
  await jogadora.getByRole('tab', { name: 'Mochila e equipamento' }).click()
  const daEspada = cartaoDaArma(jogadora, ESPADA.nome).getByRole('button', { name: 'Arma padrão' })
  const doMachado = cartaoDaArma(jogadora, MACHADO.nome).getByRole('button', { name: 'Arma padrão' })
  await expect(daEspada, 'a jogadora deveria ter o toque "Arma padrão" no cartão de cada arma equipada').toHaveAttribute('aria-pressed', 'true')
  await expect(doMachado).toHaveAttribute('aria-pressed', 'false')

  // O toque no Machado: o pedido vai à mesa e a marca volta com a mochila.
  await doMachado.click()
  await expect(doMachado, 'a marca deveria passar para o Machado depois da resposta da mesa').toHaveAttribute('aria-pressed', 'true', { timeout: ESPERA })
  await expect(daEspada).toHaveAttribute('aria-pressed', 'false')
  await expect(cartaoDaArma(jogadora, MACHADO.nome)).toContainText('A técnica com "Dano da Arma" usa esta.')
  expect(rede.pedidos, 'o pedido da jogadora deveria ter saído para a mesa').toContain('mochila.padrao')
  // E na mesa: a técnica com "Dano da Arma" (a regra da batalha) agora usa o Machado.
  await expect.poll(() => armaDaTecnicaNoMestre(mestre), { timeout: ESPERA }).toBe(MACHADO.nome)
})
