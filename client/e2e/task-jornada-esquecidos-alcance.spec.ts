// JORNADA SÓ POR CLIQUES DO JOGADOR (bug do dono depois da sessão ao vivo, 29/11/2026: "a parte azul de alcance só
// funciona na primeira vez usada e depois para de funcionar e a galera é obrigada a colar no inimigo").
//
// O mestre é o app em modo Tauri de mentira (o arnês de task-jornada-bau / tmp/alcance-jogador), a jogadora entra pelo
// player.html com o WebSocket roteado ao mestre. A batalha começa por clique (Livro da mesa › Batalha); nas vezes dos
// NPCs o mestre ataca a Ana pela mesa e ela clica "Não reagir". A Ana, na tela dela, usa o Tiro Distante (alvo até 3)
// no Lobo a 3 casas, não colado, em vezes seguidas; a Rosa Fúnebre (linha reta com "Inclui diagonal") no Corvo na
// diagonal 3 vezes (virada pelo mouse no mapa e pela seta); anda 1 casa arrastando a ficha e atira de novo; usa um
// tiro de Ação livre 2 vezes na mesma vez e o Tiro Distante depois. Em cada uso: as casas azuis acendem no chão da
// jogadora (o `data-alcance-do-golpe` da tela, como o mestre já tem), o golpe sai sem "Fora do alcance" e a vida do
// alvo cai no host. O log diz quantas casas acesas ficam à vista (sem painel por cima; a câmera vem do `data-camera`).
// Nenhum setState nem store na jornada: o disco é de mentira, o resto é clique, arrasto, tecla e texto.
// Em 29/11/2026 a jornada passou inteira no código de então: o "só na 1ª vez" NÃO se reproduziu por estes caminhos.
//
// A CÂMERA DA MIRA (29/11/2026, pixi/cameraDaMira.ts): ao abrir a mira sem a jogadora mexer na câmera, as casas
// acesas ficam TODAS à vista, fora do menu da mira (antes: 17 a 25 das 48); ao fechar, a câmera volta para onde
// estava. E o "Pôr selo" do mestre (seletor com as pastilhas): nada marcado até escolher.
//
// Roda pela config normal do projeto (client/playwright.config.ts), de client/:
//   npx playwright test e2e/task-jornada-esquecidos-alcance.spec.ts
// Com um vite próprio já de pé (porta e navegador da máquina): LAB_PORTA=1682 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge
import { test, expect, type Browser, type BrowserContext, type Locator, type Page, type WebSocketRoute } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token, Wall } from '../src/types/map'
import { mostrarColunaDireita } from './helpers/colunaDireita'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'ESQ002'
const ANA = 'Ana'
const AVENTURA = 'TESTE-CLAUDE Alcance'
const ID_CENA = 'scene_alcance'
const PASTA = 'C:/appdata/maps/map_alcance'
const FOTOS = '../docs/qualidade-de-vida/depois'
const GRADE = 50
const COLUNAS = 16
const LINHAS = 10
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
const ESPERA = 15_000
const JOGADORA = 'cli-ana'
const TIRO = 'Tiro Distante'
const TIRO_LIVRE = 'Tiro Ligeiro'
const ROSA = 'Rosa Fúnebre'

const casa = (coluna: number, linha: number) => ({ x: coluna * GRADE + GRADE / 2, y: linha * GRADE + GRADE / 2 })
// A Ana a 3 casas do Lobo na mesma linha (2 casas vazias entre eles) e a 4 do Corvo na diagonal de cima e à direita (fora do Tiro, dentro da Rosa).
const FICHAS = {
  ana: { id: 'tok-ana', personagem: 'p-ana', nome: ANA, casa: { col: 3, row: 5 }, cor: '#3cff00' },
  lobo: { id: 'tok-lobo', personagem: 'p-lobo', nome: 'Lobo', casa: { col: 6, row: 5 }, cor: '#c0392b' },
  corvo: { id: 'tok-corvo', personagem: 'p-corvo', nome: 'Corvo', casa: { col: 7, row: 1 }, cor: '#555555' },
}

/** Técnica sem teste (acerta sempre: sem reação a esperar), com o alvo escolhido até 3 casas. */
const TECNICA_DO_TIRO = { versao: 6, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'um' }, alcance: 3 }, teste: { tipo: 'naoErra' }, efeitos: [], dano: { base: { fixo: 10 } } }
/** O mesmo tiro em Ação livre: dá para usar duas vezes na mesma vez. */
const TECNICA_DO_TIRO_LIVRE = { ...TECNICA_DO_TIRO, acao: 'livre' }
/** A Rosa Fúnebre: linha reta de 4 casas com "Inclui diagonal". */
const TECNICA_DA_ROSA = { versao: 6, acao: 'simples', custos: [], limite: {}, alvo: { quem: 'inimigos', forma: { tipo: 'linha', casas: 4, diagonal: true } }, teste: { tipo: 'naoErra' }, efeitos: [], dano: { base: { fixo: 10 } } }

function cartao(id: string, nome: string, mecanica: object): Record<string, unknown> {
  return { id, nome, campos: {}, extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mapa(): MapData {
  const base = createEmptyMap('map_alcance', AVENTURA, COLUNAS, LINHAS, GRADE)
  const tokens: Token[] = Object.values(FICHAS).map((f) => ({ id: f.id, characterId: f.personagem, name: f.nome, ...casa(f.casa.col, f.casa.row), size: 1, image: null, color: f.cor }))
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens,
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 40, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const habilidades = [cartao('cart_tiro', TIRO, TECNICA_DO_TIRO), cartao('cart_tiro_livre', TIRO_LIVRE, TECNICA_DO_TIRO_LIVRE), cartao('cart_rosa', ROSA, TECNICA_DA_ROSA)]
  const npc = (id: string, nome: string, abas?: object) => ({ id, tipo: 'npc', nome, atributos: { ...atributos, agilidade: 5 }, recursos: { hp: 2000, sp: 50 }, maximos: { hp: 2000, sp: 50 }, ...(abas === undefined ? {} : { abas }) })
  const aventura = {
    version: 1,
    id: 'adv_alcance',
    name: AVENTURA,
    startSceneId: ID_CENA,
    scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }],
    sistemaDeRpg: 'one-piece',
    personagens: [
      { id: 'p-ana', tipo: 'jogador', nome: ANA, atributos: { ...atributos, agilidade: 60 }, recursos: { hp: 800, sp: 200 }, maximos: { hp: 800, sp: 200 }, abas: { habilidades } },
      npc('p-lobo', 'Lobo'),
      // O Corvo também tem a Rosa: a Mesa da batalha do mestre oferece as 8 setas dela (29/11/2026).
      npc('p-corvo', 'Corvo', { habilidades: [cartao('cart_rosa_corvo', ROSA, TECNICA_DA_ROSA)] }),
    ],
  }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

type HandlerTauri = (evento: { event: string; id: number; payload: unknown }) => void

interface Rede {
  mestre: Page
  sockets: Map<string, WebSocketRoute>
  fila: Promise<void>
}

/** O mestre no modo Tauri de mentira, com o disco dado e a sala aberta (o arnês de tmp/alcance-jogador). */
async function mestreAbreAMesa(mestre: Page): Promise<Rede> {
  const rede: Rede = { mestre, sockets: new Map(), fila: Promise.resolve() }
  await mestre.exposeFunction('__esqParaJogador', (clientId: string, texto: string) => {
    rede.sockets.get(clientId)?.send(texto)
  })
  await mestre.addInitScript(
    ({ arquivos, codigo }: { arquivos: Record<string, string>; codigo: string }) => {
      if (location.pathname.indexOf('visao-jogador') !== -1) return
      const textos: Record<string, string> = { ...arquivos }
      const semBarraFinal = (p: string): string => p.replace(/[/]+$/, '')
      const existe = (caminho: string): boolean => {
        const c = semBarraFinal(caminho)
        return Object.keys(textos).some((p) => p === c || p.indexOf(`${c}/`) === 0)
      }
      const callbacks = new Map<number, HandlerTauri>()
      const ouvintes = new Map<number, { event: string; handler: HandlerTauri }>()
      let proximoId = 1
      Reflect.set(window, '__esqEmitirTauri', (event: string, payload: unknown) => {
        for (const [id, ouvinte] of ouvintes) if (ouvinte.event === event) ouvinte.handler({ event, id, payload })
      })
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
        invoke: async (cmd: string, args?: unknown, options?: { headers?: Record<string, string> }) => {
          const campo = (nome: string): unknown => (typeof args === 'object' && args !== null ? Reflect.get(args, nome) : undefined)
          switch (cmd) {
            case 'net_start_room':
              return { code: codigo, urls: ['http://192.168.0.7:1420/player.html'], qrSvg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
            case 'net_send': {
              const enviar = Reflect.get(window, '__esqParaJogador') as (c: string, t: string) => void // a função exposta pelo Playwright acima
              enviar(String(campo('clientId')), JSON.stringify(campo('msg')))
              return null
            }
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
            case 'plugin:fs|write_text_file':
              if (args instanceof Uint8Array) textos[decodeURIComponent(options?.headers?.path ?? '')] = new TextDecoder().decode(args)
              return null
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
              return null
          }
        },
      })
    },
    { arquivos: disco(), codigo: CODIGO },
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

const contextos: BrowserContext[] = []
test.afterEach(async () => {
  await Promise.all(contextos.splice(0).map((c) => c.close()))
})

/** A jogadora entra pelo player.html: código, nome, Entrar (o WebSocket vai ao mestre de mentira). */
async function jogadoraEntra(browser: Browser, baseURL: string, rede: Rede): Promise<Page> {
  const contexto = await browser.newContext({ baseURL, viewport: TELA })
  contextos.push(contexto)
  const page = await contexto.newPage()
  await page.routeWebSocket(
    (url) => url.pathname === '/ws',
    (ws) => {
      rede.sockets.set(JOGADORA, ws)
      ws.onMessage((bruto) => {
        const texto = typeof bruto === 'string' ? bruto : bruto.toString('utf8')
        rede.fila = rede.fila
          .then(() =>
            rede.mestre.evaluate(({ c, t }) => {
              const emitir = Reflect.get(window, '__esqEmitirTauri') as (e: string, p: unknown) => void // posto pelo addInitScript acima
              emitir('net:message', { clientId: c, msg: JSON.parse(t) })
            }, { c: JOGADORA, t: texto }),
          )
          .catch(() => undefined)
      })
    },
  )
  await page.goto('/player.html')
  const codigo = page.getByLabel('Código da mesa online')
  await codigo.click()
  await codigo.pressSequentially(CODIGO, { delay: 20 })
  const nome = page.getByLabel('Seu nome')
  await nome.click()
  await nome.pressSequentially(ANA, { delay: 20 })
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('status')).toHaveText(/Aguardando o mestre/, { timeout: ESPERA })
  return page
}

/** O que o chão da jogadora mostra agora ("miras:casas:anima"), lido do elemento da tela. */
async function chaoDaJogadora(jogadora: Page): Promise<string> {
  return (await jogadora.locator('[data-alcance-do-golpe]').first().getAttribute('data-alcance-do-golpe')) ?? 'nenhum'
}

/**
 * Quantas destas casas a jogadora VÊ agora: o meio da casa na tela (pela câmera que a tela publica em
 * `data-camera`) tem o próprio mapa por cima, sem painel nenhum (a mesma regra da câmera da batalha, `livreNaTela`).
 */
async function casasAVista(jogadora: Page, casas: readonly { col: number; row: number }[]): Promise<number> {
  return jogadora.evaluate(
    ({ casas, grade }) => {
      const tela = document.querySelector<HTMLCanvasElement>('canvas[data-camera]')
      if (tela === null) return -1
      const [x, y, escala] = (tela.dataset.camera ?? '').split(' ').map(Number)
      const caixa = tela.getBoundingClientRect()
      return casas.filter(({ col, row }) => {
        const px = caixa.left + x + (col + 0.5) * grade * escala
        const py = caixa.top + y + (row + 0.5) * grade * escala
        const topo = document.elementFromPoint(px, py)
        return topo !== null && (topo === tela || topo.contains(tela))
      }).length
    },
    { casas, grade: GRADE },
  )
}

/** A câmera que a tela da jogadora publica (`data-camera`: x, y e o zoom). */
async function cameraDaJogadora(jogadora: Page): Promise<{ x: number; y: number; escala: number }> {
  const texto = (await jogadora.locator('canvas[data-camera]').first().getAttribute('data-camera')) ?? ''
  const [x, y, escala] = texto.split(' ').map(Number)
  return { x, y, escala }
}

/** A câmera voltou para `antes` (meio px, um milésimo de zoom)? */
function mesmaCamera(a: { x: number; y: number; escala: number }, b: { x: number; y: number; escala: number }): boolean {
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.escala - b.escala) < 1e-3
}

/** As casas até `ate` casas (xadrez) em volta de quem está em `centro`, sem a dele. */
function casasEmVolta(centro: { col: number; row: number }, ate: number): { col: number; row: number }[] {
  const casas: { col: number; row: number }[] = []
  for (let dr = -ate; dr <= ate; dr += 1) for (let dc = -ate; dc <= ate; dc += 1) if (dr !== 0 || dc !== 0) casas.push({ col: centro.col + dc, row: centro.row + dr })
  return casas
}

/**
 * Passa as vezes dos NPCs pelo botão do mestre até o menu da Ana aparecer na tela dela. Só passa quando a tela da
 * jogadora diz "Vez de" um NPC (senão o clique podia cair na vez da própria Ana).
 */
async function ateAVezDaAna(mestre: Page, jogadora: Page, menuDaAna: Locator): Promise<void> {
  const passar = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: 'Passar a vez' })
  for (let vezes = 0; vezes < 4; vezes += 1) {
    const vezDoNpc = jogadora.getByText(/^Vez de (Lobo|Corvo)$/)
    await expect(menuDaAna.or(vezDoNpc).first()).toBeVisible({ timeout: ESPERA })
    if (await menuDaAna.isVisible()) return
    const quem = await vezDoNpc.first().textContent()
    // O NPC ataca a Ana pela mesa do mestre (a mira dele vai à tela dela) e ela não reage: a vez segue como numa sessão.
    const lancarNpc = mestre.getByRole('complementary', { name: 'Mesa da batalha' }).getByRole('button', { name: /^Lançar .* em Ana/ })
    if (await lancarNpc.isVisible({ timeout: 3000 }).catch(() => false)) {
      await lancarNpc.click()
      const reacao = jogadora.getByRole('dialog', { name: 'Reação' })
      await expect(reacao).toBeVisible()
      // A caixa entra animando: o clique repete até ela sair (a resposta vai ao mestre).
      await expect(async () => {
        await reacao.getByRole('button', { name: 'Não reagir' }).click({ timeout: 2000 })
        await expect(reacao).toBeHidden({ timeout: 2000 })
      }).toPass({ timeout: ESPERA })
    }
    await passar.click()
    await expect(jogadora.getByText(quem ?? '', { exact: true })).toBeHidden()
  }
  await expect(menuDaAna).toBeVisible({ timeout: ESPERA })
}

test('o alcance azul do jogador acende e vale em todo uso, não só no primeiro, e a Rosa Fúnebre vai na diagonal, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(120_000)
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre)
  const jogadora = await jogadoraEntra(browser, baseURL ?? 'http://localhost:1420', rede)
  jogadora.setDefaultTimeout(ESPERA)
  // Aba Grupo: a ficha da Ana vai à jogadora.
  const card = mestre.locator('#lb-rail-panel-room .lb-field').filter({ hasText: `${ANA} —` })
  await card.getByRole('button', { name: `Atribuir ${ANA}` }).click()
  await expect(card.getByRole('button', { name: `Remover ${ANA}` })).toBeVisible()
  await jogadora.waitForSelector('canvas', { timeout: ESPERA })

  // A batalha começa por clique, no Livro da mesa.
  const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Batalha' }).click()
  await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
  await livro.getByRole('button', { name: /^Iniciar com 3/ }).click()
  await expect(mestre.getByRole('complementary', { name: 'Mesa da batalha' })).toBeVisible()

  const menuDaAna = jogadora.getByRole('list', { name: `Ações de ${ANA}` })
  const mira = jogadora.locator('form.bt-mira')
  const foraDoAlcance = jogadora.getByRole('alertdialog').filter({ hasText: 'Fora do alcance' })
  const usos: string[] = []

  /** Onde a Ana está agora (ela anda no meio da jornada). */
  let anaEm = { ...FICHAS.ana.casa }

  /** A Ana anda arrastando a própria ficha no mapa (o mapa vai para o lado antes, se o menu a cobre). */
  async function andar(dCol: number, dRow: number): Promise<void> {
    await ateAVezDaAna(mestre, jogadora, menuDaAna)
    const pontoDa = (casa: { col: number; row: number }) =>
      jogadora.evaluate(
        ({ casa, grade }) => {
          const tela = document.querySelector<HTMLCanvasElement>('canvas[data-camera]')
          if (tela === null) throw new Error('sem a câmera da tela')
          const [x, y, escala] = (tela.dataset.camera ?? '').split(' ').map(Number)
          const caixa = tela.getBoundingClientRect()
          const px = caixa.left + x + (casa.col + 0.5) * grade * escala
          const py = caixa.top + y + (casa.row + 0.5) * grade * escala
          const topo = document.elementFromPoint(px, py)
          return { x: px, y: py, casa: grade * escala, livre: topo !== null && (topo === tela || topo.contains(tela)) }
        },
        { casa, grade: GRADE },
      )
    let ana = await pontoDa(anaEm)
    if (!ana.livre) {
      // Arrasta o mapa por um ponto livre, levando a Ana para a direita do menu.
      const de = { x: 1150, y: 640 }
      await jogadora.mouse.move(de.x, de.y)
      await jogadora.mouse.down()
      await jogadora.mouse.move(de.x + (1080 - ana.x), de.y + (420 - ana.y), { steps: 12 })
      await jogadora.mouse.up()
      await jogadora.waitForTimeout(400)
      ana = await pontoDa(anaEm)
    }
    expect(ana.livre, 'a ficha da Ana à vista para arrastar').toBe(true)
    await jogadora.mouse.move(ana.x, ana.y)
    await jogadora.mouse.down()
    await jogadora.mouse.move(ana.x + dCol * ana.casa, ana.y + dRow * ana.casa, { steps: 12 })
    await jogadora.mouse.up()
    anaEm = { col: anaEm.col + dCol, row: anaEm.row + dRow }
    await expect(jogadora.getByText(/Mov 1\/3/i).first()).toBeVisible()
    await jogadora.waitForTimeout(600)
  }

  /**
   * Um uso: Habilidades › a técnica › (o lado) › Lançar; o chão acende, o golpe sai sem "Fora do alcance" e a vida do
   * alvo cai no host. `encerrar` falso = a Ana segue na mesma vez (a técnica de Ação livre).
   */
  async function usar(tecnica: string, alvo: string, quando: string, virar?: Virar, foto?: string, encerrar = true): Promise<void> {
    await ateAVezDaAna(mestre, jogadora, menuDaAna)
    // A câmera de antes da mira: ao fechar, ela volta para cá (se a jogadora não mexeu no meio).
    await jogadora.waitForTimeout(500)
    const cameraAntes = await cameraDaJogadora(jogadora)
    await menuDaAna.getByRole('button', { name: /^Habilidades/ }).click()
    await jogadora.getByRole('button', { name: new RegExp(`^${tecnica}`) }).first().click()
    await expect(mira).toBeVisible()
    if (virar !== undefined) {
      if (virar.por === 'seta') {
        // As setas são rótulos com o rádio dentro: o clique é no rótulo, como o mouse faz.
        await mira.getByTitle(virar.lado, { exact: true }).click()
      } else {
        // O mouse no mapa: a câmera centra na Ana e o ponteiro sobe na diagonal (o lado só depende do ângulo).
        await jogadora.getByRole('button', { name: 'Centralizar em mim' }).first().click()
        // A câmera centra a Ana no pedaço do mapa à direita do painel do jogador (ela fica por baixo da mira).
        const tela = await jogadora.locator('canvas').first().boundingBox()
        const painel = await jogadora.getByRole('complementary', { name: 'Painel do jogador' }).boundingBox()
        if (tela === null || painel === null) throw new Error('sem o canvas ou o painel da jogadora')
        const esquerda = painel.x + painel.width
        const meio = { x: (esquerda + tela.x + tela.width) / 2, y: tela.y + tela.height / 2 }
        await jogadora.mouse.move(meio.x + 20, meio.y + 60)
        await jogadora.mouse.move(meio.x + virar.dx, meio.y + virar.dy, { steps: 8 })
      }
      await expect(mira.getByRole('radio', { name: virar.lado, exact: true })).toBeChecked()
    }
    // As casas azuis no chão da jogadora: pelo menos uma mira e uma casa acesa.
    await expect.poll(() => chaoDaJogadora(jogadora), { timeout: ESPERA, message: `${quando}: as casas azuis no chão` }).toMatch(/^[1-9]\d*:[1-9]\d*:/)
    const acesas = tecnica === ROSA ? [1, 2, 3, 4].map((passo) => ({ col: anaEm.col + passo, row: anaEm.row - passo })) : casasEmVolta(anaEm, 3)
    // A câmera da mira: sem a jogadora mexer na câmera, todas as casas acesas ficam à vista, fora do menu da mira.
    const mexeuNaCamera = virar?.por === 'mouse'
    if (!mexeuNaCamera) await expect.poll(() => casasAVista(jogadora, acesas), { timeout: ESPERA, message: `${quando}: as casas acesas à vista` }).toBe(acesas.length)
    usos.push(`${quando}: chão ${await chaoDaJogadora(jogadora)}, à vista ${await casasAVista(jogadora, acesas)} de ${acesas.length} casas, Ana à vista ${await casasAVista(jogadora, [anaEm])}`)
    if (foto !== undefined) {
      await jogadora.waitForTimeout(500)
      await jogadora.screenshot({ path: `${FOTOS}/${foto}` })
    }
    await mira.getByRole('button', { name: /^Lançar/ }).click()
    await expect(foraDoAlcance, `${quando}: o golpe a distância não pede "Fora do alcance"`).toHaveCount(0)
    await expect(mira).toBeHidden()
    // O golpe saiu no host: a vida do alvo cai 10 a cada uso (o registro de antes não conta, a vida sim).
    vida[alvo] -= 10
    const mesa = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
    await expect(mesa).toContainText(new RegExp(`${ANA} usa ${tecnica} em ${alvo}`))
    await expect(mesa).toContainText(`HP ${vida[alvo]} de 2000`)
    // O chão apaga ao fechar a mira.
    await expect.poll(() => chaoDaJogadora(jogadora), { timeout: ESPERA }).toMatch(/^0:0:/)
    // Fechou a mira: a câmera volta para onde estava antes dela.
    if (!mexeuNaCamera) await expect.poll(async () => mesmaCamera(await cameraDaJogadora(jogadora), cameraAntes), { timeout: ESPERA, message: `${quando}: a câmera volta ao fechar` }).toBe(true)
    if (!encerrar) return
    await menuDaAna.getByRole('button', { name: /^Encerrar vez/ }).click()
    await expect(menuDaAna).toBeHidden()
  }
  type Virar = { lado: string; por: 'seta' } | { lado: string; por: 'mouse'; dx: number; dy: number }
  const vida: Record<string, number> = { Lobo: 2000, Corvo: 2000 }

  try {
    await usar(TIRO, 'Lobo', '1º Tiro Distante', undefined, 'mira-camera-01.png')
    await usar(TIRO, 'Lobo', '2º Tiro Distante (vez seguinte)')
    await usar(ROSA, 'Corvo', '1ª Rosa Fúnebre na diagonal (mouse)', { lado: 'Cima e direita', por: 'mouse', dx: 230, dy: -230 })
    await usar(ROSA, 'Corvo', '2ª Rosa Fúnebre na diagonal (mouse, vez seguinte)', { lado: 'Cima e direita', por: 'mouse', dx: 230, dy: -230 })
    await usar(ROSA, 'Corvo', '3ª Rosa Fúnebre na diagonal (seta)', { lado: 'Cima e direita', por: 'seta' }, 'mira-camera-02.png')
    await andar(0, 1)
    await usar(TIRO, 'Lobo', '3º Tiro Distante (depois da Rosa e de andar 1 casa)')
    await usar(TIRO_LIVRE, 'Lobo', '1º Tiro Ligeiro (livre)', undefined, undefined, false)
    await usar(TIRO_LIVRE, 'Lobo', '2º Tiro Ligeiro (livre, mesma vez)', undefined, undefined, false)
    await usar(TIRO, 'Lobo', '4º Tiro Distante (mesma vez, depois do livre)')

    // O "Pôr selo" do mestre, pelo seletor com as pastilhas (5f77f7de): nada marcado até escolher (conserto de 29/11).
    const mesa = mestre.getByRole('complementary', { name: 'Mesa da batalha' })
    const cartaDoLobo = mesa.getByRole('button', { name: /^Lobo .*: menu da carta$/ })
    await cartaDoLobo.click()
    await mestre.getByRole('menuitem', { name: /^Pôr selo/ }).click()
    const selo = mestre.getByRole('dialog', { name: 'Pôr selo em Lobo' })
    const condicao = selo.getByRole('button', { name: /^Condição/ })
    await expect(condicao).toHaveAccessibleName(/Escolha uma condição/)
    await condicao.click()
    const painel = selo.getByRole('dialog', { name: 'Escolher a condição' })
    const envenenado = painel.getByRole('option', { name: /^Envenenado/ })
    await expect(envenenado).toBeVisible()
    await expect(painel.getByRole('option', { name: /^Outro nome/ })).toBeVisible()
    await expect(painel.locator('[data-escolhida]'), 'nada marcado antes de escolher').toHaveCount(0)
    // Cada condição com a pastilha dela (sem pastilha, o lugar fica vazio: `.lb-cs-sel__vaga`).
    await expect(envenenado.locator('.lb-cs-sel__vaga')).toHaveCount(0)
    await envenenado.click()
    await expect(painel).toBeHidden()
    await expect(condicao).toHaveAccessibleName('Condição Envenenado')
    await expect(condicao.locator('.lb-cs-sel__vaga')).toHaveCount(0)
    // Reaberto, só a escolhida fica marcada; escolher a mesma só fecha.
    await condicao.click()
    await expect(painel.locator('[data-escolhida]')).toHaveCount(1)
    await expect(envenenado).toHaveAttribute('data-escolhida', 'true')
    await envenenado.click()
    await expect(painel).toBeHidden()
    await selo.getByRole('button', { name: /^Pôr / }).click()
    await expect(selo).toBeHidden()
    await expect(cartaDoLobo).toHaveAccessibleName(/Envenenado/)

    // A Mesa da batalha com a diagonal (29/11/2026): na vez do Corvo, a Rosa Fúnebre dele oferece as 8 setas, e a
    // diagonal escolhida acende a linha inteira no mapa do mestre (do Corvo em 7,1 até 3,5: 4 casas).
    const rosaNaMesa = mesa.getByRole('radio', { name: new RegExp(`^${ROSA}`) })
    for (let vezes = 0; vezes < 4 && !(await rosaNaMesa.isVisible()); vezes += 1) {
      await mesa.getByRole('button', { name: 'Passar a vez' }).click()
      await mestre.waitForTimeout(1500)
    }
    await rosaNaMesa.click()
    const lados = mesa.getByRole('group', { name: /Para onde a forma aponta/ })
    await expect(lados.getByRole('radio')).toHaveCount(8)
    await lados.getByTitle('Baixo e esquerda', { exact: true }).click()
    await expect(lados.getByRole('radio', { name: 'Baixo e esquerda', exact: true })).toBeChecked()
    const chaoDoMestre = () => mestre.locator('[data-alcance-do-golpe]').first().getAttribute('data-alcance-do-golpe')
    await expect.poll(chaoDoMestre, { timeout: ESPERA, message: 'a linha na diagonal acesa no mapa do mestre' }).toMatch(/^1:4:/)
    await mesa.screenshot({ path: `${FOTOS}/mesa-diagonal-01.png` })
  } finally {
    console.log(usos.join(String.fromCharCode(10)))
    await jogadora.screenshot({ path: test.info().outputPath('jogadora-no-fim.png') })
  }
})
