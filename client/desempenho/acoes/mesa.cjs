'use strict'
/**
 * A MESA dos roteiros por ação: o servidor dos dois builds, o navegador, o mestre com o mapa aberto, a mesa online e os
 * jogadores. O mestre é o app inteiro (Tauri de mentira, disco em memória) e o `hostBridge` de verdade calcula o recorte;
 * o jogador com tela é o `player.html` num navegador à parte, e os sem tela são conexões que só mandam mensagem.
 *
 * Os textos dos botões são os de hoje (os mesmos nos dois builds: `client/e2e/helpers/lanDeMentira.ts`).
 */
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { pastaDoMapa, RAIZ } = require('./comum.cjs')
const { coletor, tauriDeMentira, agora } = require('./pagina.cjs')

/** Fora da faixa das árvores do repositório (`client/porta.js`: 1420 e 1500 a 1578). */
const PORTAS = { antes: 1460, depois: 1462 }
const CODIGO = 'MEDE01'
const AVENTURA = 'Mesa de medida'
const PASTA = 'C:/appdata/maps/map_medida'
const NOMES = ['Ana', 'Bia', 'Caio', 'Davi']
const nomeDaFicha = (i) => `Medida ${i + 1}`
const idDaFicha = (i) => `medida-ficha-${i + 1}`
/** O mestre solta quem fica 6 s mudo (`HOST_STALE_AFTER_MS`). */
const BATIDA_MS = 2000

// ---------------------------------------------------------------- servidor

const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.map': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
}

/** O arquivo pedido, só dentro de `pasta`. `null` se não existe ou se o caminho sai dela. */
function arquivoEm(pasta, relativo) {
  const base = path.resolve(pasta)
  const alvo = path.resolve(base, `.${path.posix.normalize(`/${relativo}`)}`)
  if (!alvo.startsWith(base + path.sep)) return null
  return fs.statSync(alvo, { throwIfNoEntry: false })?.isFile() === true ? alvo : null
}

/** A imagem do mapa copiado: solta na pasta dele ou em `midia/`. O Tauri de mentira só manda o nome do arquivo. */
const imagemDoMapa = (paredes, nome) => arquivoEm(pastaDoMapa(paredes), nome) ?? arquivoEm(path.join(pastaDoMapa(paredes), 'midia'), nome)

/** Serve um build, só para esta máquina. `/__mapa/<paredes>/<arquivo>`: a imagem da pasta copiada do mapa. */
function servir(dist, porta) {
  const servidor = http.createServer((pedido, resposta) => {
    let caminho
    try {
      caminho = decodeURIComponent(new URL(pedido.url, 'http://localhost').pathname)
    } catch {
      resposta.writeHead(400).end()
      return
    }
    const doMapa = /^\/__mapa\/(\d+)\/(.+)$/.exec(caminho)
    const arquivo = doMapa ? imagemDoMapa(doMapa[1], doMapa[2]) : arquivoEm(dist, caminho === '/' ? 'index.html' : caminho)
    if (arquivo === null) {
      resposta.writeHead(404).end()
      return
    }
    resposta.writeHead(200, { 'content-type': TIPOS[path.extname(arquivo).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
    fs.createReadStream(arquivo).pipe(resposta)
  })
  return new Promise((resolver, rejeitar) => {
    servidor.once('error', rejeitar)
    servidor.listen(porta, 'localhost', () => resolver(servidor))
  })
}

// ---------------------------------------------------------------- navegador

/** O Chromium que a máquina já tem (a mesma escolha do scripts/medir-desempenho.cjs: baixar outro pede autorização). */
function navegadorDaMaquina() {
  if (process.env.LAB_NAVEGADOR) return process.env.LAB_NAVEGADOR
  const base = path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
  if (!fs.existsSync(base)) return undefined
  const revisoes = fs.readdirSync(base).filter((n) => /^chromium-\d+$/.test(n)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  return revisoes.map((r) => path.join(base, r, 'chrome-win64', 'chrome.exe')).find((exe) => fs.existsSync(exe))
}

function abrirNavegador(comJanela) {
  const { chromium } = require(path.join(RAIZ, 'node_modules', '@playwright', 'test'))
  return chromium.launch({
    executablePath: navegadorDaMaquina(),
    headless: !comJanela,
    // A placa de alto desempenho pelo D3D11, como no playwright.desempenho.config.ts.
    args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--force-high-performance-gpu'],
  })
}

async function novaPagina(navegador, lado, erros, papel) {
  const contexto = await navegador.newContext({ baseURL: `http://localhost:${PORTAS[lado]}`, viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  await contexto.addInitScript(coletor)
  const page = await contexto.newPage()
  page.setDefaultTimeout(60_000)
  // O texto do erro vai só para o terminal: ele pode citar nome do mapa, e o JSON é público.
  page.on('pageerror', (e) => {
    erros.push(papel)
    console.error(`[medir] erro na página do ${papel}: ${e.message}`)
  })
  return { contexto, page }
}

async function ligarCdp(contexto, page) {
  const cdp = await contexto.newCDPSession(page)
  await cdp.send('Performance.enable', { timeDomain: 'threadTicks' })
  return cdp
}

// ---------------------------------------------------------------- mapa

/** Põe as fichas dos jogadores em `postos`. Na frente da lista: o cartão do jogador só mostra 6 botões "Atribuir" (`QUICK_ASSIGN_MAX`). */
function comFichas(map, postos) {
  const fichas = postos.map((p, i) => ({ id: idDaFicha(i), characterId: null, name: nomeDaFicha(i), x: p.x, y: p.y, size: 1, image: null }))
  return { ...map, tokens: [...fichas, ...map.tokens] }
}

const distanciaAteParede = (p, w) => {
  const dx = w.x2 - w.x1
  const dy = w.y2 - w.y1
  const t = Math.max(0, Math.min(1, ((p.x - w.x1) * dx + (p.y - w.y1) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(p.x - (w.x1 + t * dx), p.y - (w.y1 + t * dy))
}

const noTerreo = (item) => (item.piso ?? 0) === 0
const raioDaVisao = (map) => (map.visionCells ? map.visionCells * map.grid : 700)

/**
 * Onde pôr o grupo: entre as `ancoras` (as fichas do dono, se nada for dito), a que tem mais paredes ao alcance da visão,
 * porque é onde o recorte custa mais; e cada um numa casa livre em volta dela (sem parede a menos de 0,4 casa e sem outra
 * ficha em cima).
 */
function postosDoGrupo(map, quantos, ancoras = map.tokens) {
  const raio = raioDaVisao(map)
  // Só o térreo: é onde as fichas da medida entram, e parede de outro piso não entra na visão delas.
  const paredes = map.walls.filter(noTerreo)
  const paredesPerto = (p) => paredes.filter((w) => distanciaAteParede(p, w) <= raio).length
  const [ancora] = ancoras.filter(noTerreo).map((t) => ({ t, n: paredesPerto(t) })).sort((a, b) => b.n - a.n || (a.t.id < b.t.id ? -1 : 1))
  if (ancora === undefined) throw new Error('o mapa não tem ficha para servir de âncora')
  const livre = (p) =>
    p.x > 0 && p.y > 0 && p.x < map.width * map.grid && p.y < map.height * map.grid &&
    paredes.every((w) => distanciaAteParede(p, w) > 0.4 * map.grid) && map.tokens.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > 0.9 * map.grid)
  const postos = []
  for (let anel = 1; anel <= 12 && postos.length < quantos; anel++) {
    for (let i = -anel; i <= anel && postos.length < quantos; i++) {
      for (let j = -anel; j <= anel && postos.length < quantos; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== anel) continue
        const p = { x: ancora.t.x + i * map.grid, y: ancora.t.y + j * map.grid }
        if (livre(p) && postos.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 0.9 * map.grid)) postos.push(p)
      }
    }
  }
  if (postos.length < quantos) throw new Error(`só achei ${postos.length} casas livres para ${quantos} fichas`)
  return { postos, ancora: { x: ancora.t.x, y: ancora.t.y }, paredes_ao_alcance: ancora.n }
}

/** O disco do Tauri de mentira: uma aventura com as cenas dadas, a primeira aberta, e nomes neutros. */
function disco(mapas) {
  const cenas = mapas.map((map, i) => ({ id: `cena_medida_${i + 1}`, name: `Cena ${i + 1}`, file: i === 0 ? 'map.json' : `scenes/cena_medida_${i + 1}/map.json` }))
  const aventura = { version: 1, id: 'adv_medida', name: AVENTURA, startSceneId: cenas[0].id, scenes: cenas }
  const arquivos = { [`${PASTA}/adventure.json`]: JSON.stringify(aventura) }
  // A lista do "Carregar Mapa existente" mostra o nome da aventura; o do mapa vai igual para o clique achar sempre.
  mapas.forEach((map, i) => {
    arquivos[`${PASTA}/${cenas[i].file}`] = JSON.stringify({ ...map, name: i === 0 ? AVENTURA : `Cena ${i + 1}` })
  })
  return { arquivos, cenas: cenas.map((c) => c.id) }
}

// ---------------------------------------------------------------- mestre

/**
 * O mestre até a lista dos mapas, pronto para o clique que abre. `clicarNoMapa()` abre e devolve o instante do clique
 * (relógio da página). `fechar()` encerra o navegador dele e o de cada jogador.
 */
async function mestreNaLista(pedido) {
  const navegador = await abrirNavegador(pedido.comJanela)
  try {
    return await irAteALista(navegador, pedido)
  } catch (erro) {
    // Navegador aberto segura o processo do roteiro para sempre.
    await navegador.close()
    throw erro
  }
}

async function irAteALista(navegador, { lado, mapas, paredes, comJanela }) {
  const erros = []
  const { contexto, page } = await novaPagina(navegador, lado, erros, 'mestre')
  const mesa = { lado, comJanela, page, navegadores: [navegador], sockets: new Map(), erros, fechar: () => Promise.all(mesa.navegadores.map((n) => n.close())) }
  const { arquivos, cenas } = disco(mapas)
  mesa.cenas = cenas
  await contexto.exposeFunction('__labParaJogador', (clientId, texto) => mesa.sockets.get(clientId)?.send(texto))
  await contexto.addInitScript(tauriDeMentira, { arquivos, codigo: CODIGO, midia: `/__mapa/${paredes}` })
  await page.goto('/')
  mesa.cdp = await ligarCdp(contexto, page)
  await page.getByRole('button', { name: /Carregar Mapa existente/ }).click()
  const item = page.getByRole('button', { name: new RegExp(AVENTURA) })
  await item.waitFor()
  mesa.clicarNoMapa = async () => {
    const antes = await agora(page)
    await item.click()
    await page.waitForSelector('canvas', { timeout: 120_000 })
    return (await page.evaluate((d) => window.__des.cliques.find((t) => t >= d), antes)) ?? antes
  }
  return mesa
}

/** A ferramenta Selecionar (que também limpa a seleção). */
const ferramentaSelecionar = (page) => page.evaluate(() => window.__labSonda.mapStore.getState().setActiveTool('select'))

/** O mestre abre a mesa online pelo livro da mesa, na página Grupo. */
async function abrirMesaOnline(mesa) {
  const livro = mesa.page.getByRole('complementary', { name: 'Livro da mesa' })
  await livro.getByRole('tab', { name: 'Cenas' }).click()
  await livro.getByRole('tab', { name: 'Grupo' }).click()
  await mesa.page.getByRole('button', { name: 'Abrir mesa online' }).click()
  await mesa.page.getByText(CODIGO).first().waitFor()
}

const entregarAoMestre = (mesa, clientId, msg) => mesa.page.evaluate(({ c, m }) => window.__emitTauri('net:message', { clientId: c, msg: m }), { c: clientId, m: msg })

/** Jogador sem tela: entra e bate o ponto, e o que o mestre manda a ele não vai a lugar nenhum. O custo do recorte é o mesmo. */
async function jogadorSemTela(mesa, i) {
  const clientId = `c${i + 1}`
  await entregarAoMestre(mesa, clientId, { type: 'join', code: CODIGO, name: NOMES[i] })
  // Como a página de verdade: sem este aviso o mestre mandaria a tela inteira a cada passo, e não o remendo.
  await entregarAoMestre(mesa, clientId, { type: 'view.patches', grupo: true })
  await mesa.page.evaluate(
    ({ c, ms }) => {
      setInterval(() => window.__emitTauri('net:message', { clientId: c, msg: { type: 'ping' } }), ms)
    },
    { c: clientId, ms: BATIDA_MS },
  )
  return { clientId }
}

/** Jogador com tela, num navegador à parte (outro processo de GPU, como em outra máquina). Para na espera do mestre. */
async function jogadorComTela(mesa, i) {
  const clientId = `c${i + 1}`
  const navegador = await abrirNavegador(mesa.comJanela)
  mesa.navegadores.push(navegador)
  const { contexto, page } = await novaPagina(navegador, mesa.lado, mesa.erros, 'jogador')
  let fila = Promise.resolve()
  await page.routeWebSocket(
    (url) => url.pathname === '/ws',
    (ws) => {
      mesa.sockets.set(clientId, ws)
      ws.onMessage((bruto) => {
        const msg = JSON.parse(typeof bruto === 'string' ? bruto : bruto.toString('utf8'))
        fila = fila.then(() => entregarAoMestre(mesa, clientId, msg)).catch(() => undefined)
      })
    },
  )
  await page.goto('/player.html')
  await page.getByLabel('Código da mesa online').fill(CODIGO)
  await page.getByLabel('Seu nome').fill(NOMES[i])
  await page.getByRole('button', { name: 'Entrar' }).click()
  await page.getByRole('status').filter({ hasText: /Aguardando o mestre/ }).waitFor()
  return { clientId, page, cdp: await ligarCdp(contexto, page) }
}

/** O mestre dá a ficha `i` ao jogador `i`, pelo botão do cartão dele. Devolve o instante do clique (relógio do mestre). */
async function atribuir(mesa, i) {
  const cartao = mesa.page.locator('#lb-rail-panel-room .lb-field').filter({ hasText: `${NOMES[i]} —` })
  const botao = cartao.getByRole('button', { name: `Atribuir ${nomeDaFicha(i)}`, exact: true })
  await botao.waitFor()
  const antes = await agora(mesa.page)
  await botao.click()
  await cartao.getByRole('button', { name: `Remover ${nomeDaFicha(i)}`, exact: true }).waitFor()
  return (await mesa.page.evaluate((d) => window.__des.cliques.find((t) => t >= d), antes)) ?? antes
}

module.exports = {
  PORTAS, servir, mestreNaLista, ferramentaSelecionar, abrirMesaOnline, entregarAoMestre, jogadorSemTela, jogadorComTela, atribuir,
  comFichas, postosDoGrupo, raioDaVisao, distanciaAteParede, noTerreo, idDaFicha,
}
