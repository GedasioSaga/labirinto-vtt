// JORNADA SÓ POR CLIQUES DA E1 (bloco 16, trilha Balanceador; plano do balanceador, "W1c", "Não verificado"; fila do
// laboratório, linha 20d): a vez da Rosa encantada na LUTA V4 do site (a "Luta com vários", `LutaNaArena`), com o Worker
// de verdade. A Ana cria uma luta de todos contra todos com a Yume (que tem o Encantar) e chama a Bia; a Bia aceita com a
// Rosa e a Lia; a Ana começa. A Yume encanta a Rosa e, quando chega a vez da Rosa, quem joga é a Ana (decisão 17 do plano
// do balanceador). A tela da Bia (a dona) diz quem joga por ela nessa vez, sem falar em mestre (no site não há mestre):
// "Rosa está sob encanto: nesta vez quem joga é Ana."; a da Ana não mostra essa frase.
//
// COMO PROVA: o site de verdade (vite do site, `vite.lobby.recreate.config.ts`, sem HMR) e o Worker de verdade
// (`wrangler dev --local`, a porta de dev `src/dev.ts`, que lê a identidade da URL). A rede de cada navegador leva o
// `/api/...` ao Worker com o `?eu=` da conta (o papel do portão do Pages, que aqui não existe): o HTTP por `route.fetch` e
// o WebSocket por um repasse. A campanha é publicada antes pelo "app" (o `publicar` do mestre), com as fichas de
// `lobby/nuvem/fumaca-encanto.json`. Nenhum setState, evaluate de store nem store direto: clique e texto.
//
// COMO RODAR: como qualquer outro e2e (npx playwright test e2e/e1-encantado-na-luta-v4.spec.ts). O teste liga e desliga
// sozinho o vite do site (helpers/siteDoLobby.ts) e o Worker local (a fixture `nuvemLocal`; a 8787 é de outro projeto do
// dono, por isso a 8797).
import { expect, type Browser, type Locator, type Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test as testDoSite } from './helpers/siteDoLobby'

const PORTA_DA_NUVEM = 8797
const NUVEM = `http://127.0.0.1:${PORTA_DA_NUVEM}`
const PASTA_DA_NUVEM = '../lobby/nuvem'
/** O estado do Worker local desta jornada (fora do repo: não mistura com o `.wrangler` de quem desenvolve a nuvem). */
const ESTADO_DA_NUVEM = `${(process.env.TEMP ?? process.env.TMPDIR ?? '/tmp').replace(/[\\/]+$/, '')}/labirinto-e1-nuvem`
const PRAZO_DA_NUVEM_MS = 120_000
const CAMPANHA = `e1-luta-${Date.now().toString(36)}`
const MESTRE = 'mestre@example.com'
const ANA = { contaId: 'conta_ana', email: 'ana@example.com', nome: 'Ana' }
const BIA = { contaId: 'conta_bia', email: 'bia@example.com', nome: 'Bia' }
const PROVAS = '../docs/design/balanceador-completo/provas'

/** O Worker já atende? Qualquer resposta HTTP serve: sem `?eu=` a porta de dev devolve 400. */
async function nuvemAtende(): Promise<boolean> {
  return fetch(NUVEM).then(() => true, () => false)
}

/** O teste com o site e o Worker da nuvem ligados por ele mesmo. */
const test = testDoSite.extend<object, { nuvemLocal: string }>({
  nuvemLocal: [
    async ({}, use) => {
      if (await nuvemAtende()) throw new Error(`a porta ${PORTA_DA_NUVEM} já tem um servidor: desligue o wrangler que sobrou antes de rodar`)
      const worker = spawn('node', ['../../node_modules/wrangler/bin/wrangler.js', 'dev', 'src/dev.ts', '--local', '--port', String(PORTA_DA_NUVEM), '--persist-to', ESTADO_DA_NUVEM], {
        stdio: ['ignore', 'pipe', 'ignore'],
        cwd: PASTA_DA_NUVEM,
      })
      let saida = ''
      worker.stdout.setEncoding('utf8')
      worker.stdout.on('data', (texto) => {
        saida += texto
      })
      try {
        const prazo = Date.now() + PRAZO_DA_NUVEM_MS
        while (!(await nuvemAtende())) {
          if (Date.now() > prazo) throw new Error(`o Worker da nuvem não subiu em ${PRAZO_DA_NUVEM_MS} ms: ${saida}`)
          await new Promise((pronto) => setTimeout(pronto, PAUSA_MS))
        }
        await use(NUVEM)
      } finally {
        // O wrangler abre filhos (o próprio CLI e o workerd): no Windows matar só o pai deixa a porta presa.
        if (worker.pid !== undefined) spawn('taskkill', ['/PID', String(worker.pid), '/T', '/F'], { stdio: ['ignore', 'pipe', 'ignore'] })
      }
    },
    { scope: 'worker', timeout: PRAZO_DA_NUVEM_MS + 10_000 },
  ],
})

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

/** As fichas da `fumaca.mjs encanto` (o Playwright roda de client/). */
const FIXAS_DO_ENCANTO = '../lobby/nuvem/fumaca-encanto.json'
/** Quantas olhadas, no máximo (uma a cada `PAUSA_MS`), até a vez da Rosa encantada: cada uma faz um Passar, o Encantar ou nada. */
const JOGADAS_MAX = 240
const PAUSA_MS = 400
/** O letreiro do golpe ("ENCANTAR") cobre a tela por um instante: os prints esperam por ele. */
const PAUSA_DO_LETREIRO_MS = 3_000

/** O sistema da `fumaca.mjs` (HP e SP, Força e Agilidade). */
const SISTEMA_DA_LUTA = {
  id: 'one-piece',
  nome: 'One Piece',
  recursos: [
    { id: 'hp', nome: 'HP', tom: 'vida', atualEMaximo: true },
    { id: 'sp', nome: 'SP', tom: 'energia', atualEMaximo: true },
  ],
  atributos: [
    { id: 'forca', nome: 'Força', abreviacao: 'FOR' },
    { id: 'agilidade', nome: 'Agilidade', abreviacao: 'AGI' },
  ],
  abas: [{ id: 'armas', nome: 'Armas', campos: [{ id: 'dano', rotulo: 'Dano', forma: 'linha' }] }],
}

/** A Yume (com o Encantar) e a Rosa das personas, as fichas da `fumaca.mjs encanto`. */
function fichasFixas(): { yume: Record<string, unknown>; rosa: Record<string, unknown> } {
  // O `node:fs` do projeto é o mínimo (recreate/node-shim.d.ts): o arquivo sai em base64 e volta a texto UTF-8 aqui.
  const base64 = readFileSync(FIXAS_DO_ENCANTO).toString('base64')
  const lidas: unknown = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64), (letra) => letra.charCodeAt(0))))
  const ficha = (nome: string): Record<string, unknown> => {
    const valor: unknown = typeof lidas === 'object' && lidas !== null ? Reflect.get(lidas, nome) : undefined
    if (typeof valor !== 'object' || valor === null) throw new Error(`fumaca-encanto.json sem a ${nome}`)
    return { ...valor }
  }
  return { yume: ficha('yume'), rosa: ficha('rosa') }
}

function naNuvem(caminho: string, email: string, protocolo: 'http' | 'ws'): string {
  const url = new URL(caminho, NUVEM)
  url.searchParams.set('eu', email)
  url.searchParams.set('origem', protocolo === 'ws' || email !== MESTRE ? 'site' : 'app')
  if (protocolo === 'ws') url.protocol = 'ws:'
  return url.toString()
}

/** O "app" do mestre publica a mesa: a Yume da Ana, a Rosa e a Lia da Bia. */
async function publicarAMesa(): Promise<void> {
  const { yume, rosa } = fichasFixas()
  const fichas = [
    { ...yume, id: 'pers_e1_yume', tipo: 'jogador', dono: ANA.contaId },
    { ...rosa, id: 'pers_e1_rosa', tipo: 'jogador', dono: BIA.contaId },
    { ...rosa, id: 'pers_e1_lia', nome: 'Lia', tipo: 'jogador', dono: BIA.contaId },
  ]
  const corpo = { v: 1, clienteId: 'cli_app', nome: 'Mesa da E1', nomeDoMestre: 'Mestre', sistema: SISTEMA_DA_LUTA, membros: [ANA, BIA], fichas }
  const url = new URL(`/api/c/${CAMPANHA}/publicar`, NUVEM)
  url.searchParams.set('eu', MESTRE)
  url.searchParams.set('origem', 'app')
  const resposta = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
  if (resposta.status !== 200) throw new Error(`publicar falhou (${resposta.status}): ${await resposta.text()}`)
}

/** A rede da página leva o `/api/...` ao Worker local com a identidade da conta (o papel do portão). */
async function ligarAoWorker(page: Page, email: string): Promise<void> {
  await page.route('**/api/**', async (rota) => {
    const pedida = new URL(rota.request().url())
    const resposta = await rota.fetch({ url: naNuvem(pedida.pathname + pedida.search, email, 'http') })
    await rota.fulfill({ response: resposta })
  })
  await page.routeWebSocket(new RegExp(`/api/c/${CAMPANHA}/ws$`), (ws) => {
    const servidor = new WebSocket(naNuvem(`/api/c/${CAMPANHA}/ws`, email, 'ws'))
    const antesDeAbrir: string[] = []
    servidor.addEventListener('open', () => {
      for (const texto of antesDeAbrir.splice(0)) servidor.send(texto)
    })
    servidor.addEventListener('message', (evento) => ws.send(String(evento.data)))
    servidor.addEventListener('close', () => {
      void ws.close()
    })
    ws.onMessage((bruto) => {
      const texto = typeof bruto === 'string' ? bruto : bruto.toString('utf8')
      if (servidor.readyState === WebSocket.OPEN) servidor.send(texto)
      else antesDeAbrir.push(texto)
    })
    ws.onClose(() => servidor.close())
  })
}

/** A página do treino do site, onde fica a "Luta com vários". */
async function abrirOTreino(browser: Browser, site: string, email: string): Promise<Page> {
  const contexto = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await contexto.newPage()
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o site na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await ligarAoWorker(page, email)
  await page.goto(`${site}/c/${CAMPANHA}/treino/duelo`)
  return page
}

async function visivel(locator: Locator): Promise<boolean> {
  return locator.isVisible().catch(() => false)
}

/** O anúncio da vez na faixa da ordem ("Sua vez", "Vez de Yume"...). */
function anuncioDaVez(page: Page): Locator {
  return page.locator('.bt-faixa [aria-live="polite"]').first()
}

test.beforeAll(async ({ nuvemLocal }) => {
  expect(nuvemLocal).toBe(NUVEM)
  await publicarAMesa()
})

test('luta v4 do site: na vez da Rosa encantada, a tela da Bia (a dona) diz que quem joga é a Ana, sem falar em mestre', async ({ browser, siteDoLobby }) => {
  test.setTimeout(300_000)
  const ana = await abrirOTreino(browser, siteDoLobby, ANA.email)
  const bia = await abrirOTreino(browser, siteDoLobby, BIA.email)

  // A Ana cria a luta: todos contra todos, chama a Bia, sem o mestre, com a Yume (a única dela, já escolhida).
  await expect(ana.getByRole('button', { name: 'Criar uma luta' })).toBeEnabled({ timeout: 120_000 })
  await ana.getByRole('button', { name: 'Criar uma luta' }).click()
  await ana.getByRole('radio', { name: /Todos contra todos/ }).check()
  await ana.getByRole('checkbox', { name: 'Bia' }).check()
  await expect(ana.getByRole('button', { name: 'Yume', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await ana.getByRole('button', { name: 'Abrir a sala de espera' }).click()

  // A Bia entra na sala com a Rosa e a Lia e aceita.
  const salaDaBia = bia.locator('.lo-tr-convites')
  await expect(salaDaBia.getByRole('button', { name: 'Aceitar', exact: true })).toBeVisible({ timeout: 60_000 })
  for (const nome of ['Rosa', 'Lia']) {
    const pilula = salaDaBia.getByRole('button', { name: nome, exact: true })
    if ((await pilula.getAttribute('aria-pressed')) !== 'true') await pilula.click()
    await expect(pilula).toHaveAttribute('aria-pressed', 'true')
  }
  await salaDaBia.getByRole('button', { name: 'Aceitar', exact: true }).click()

  // A Ana começa a luta.
  await expect(ana.getByRole('button', { name: 'Começar a luta' })).toBeEnabled({ timeout: 30_000 })
  await ana.getByRole('button', { name: 'Começar a luta' }).click()

  const passarDaAna = ana.getByRole('button', { name: 'Passar a vez' })
  const passarDaBia = bia.getByRole('button', { name: 'Passar a vez' })
  const naoReagirDaBia = bia.getByRole('button', { name: /^Não reagir/ })
  const menuDaYume = ana.getByRole('list', { name: 'Ações de Yume' })
  await expect(anuncioDaVez(ana)).not.toBeEmpty({ timeout: 30_000 })

  // Até a vez da Rosa encantada: quem tem a vez passa; na vez da Yume, se a Rosa não está encantada, ela a encanta (e a
  // Bia não reage). O Encantar pode não pegar (o d20 do Worker): então a Yume tenta de novo na vez seguinte dela.
  const rosaEncantada = ana.getByRole('group', { name: /Rosa.*Encantado/ })
  let tentouNestaVez = false
  let chegou = false
  for (let jogada = 0; jogada < JOGADAS_MAX && !chegou; jogada += 1) {
    const vezNaBia = (await anuncioDaVez(bia).textContent()) ?? ''
    const encantada = await visivel(rosaEncantada)
    if (!vezNaBia.startsWith('Vez de Yume')) tentouNestaVez = false
    if (encantada && vezNaBia.startsWith('Vez de Rosa')) {
      chegou = true
    } else if (await visivel(naoReagirDaBia)) {
      await naoReagirDaBia.click()
    } else if (!encantada && !tentouNestaVez && vezNaBia.startsWith('Vez de Yume')) {
      // O menu da vez entra depois do Passar da faixa: espera por ele, senão a vez da Yume passaria sem o Encantar.
      await menuDaYume.waitFor({ state: 'visible', timeout: 10_000 })
      await menuDaYume.getByRole('button', { name: /^Habilidades/ }).click()
      await ana.getByRole('button', { name: /^Encantar/ }).first().click()
      const alvo = ana.locator('.pp-batalha-menu > .bt-vez').getByRole('checkbox', { name: /Rosa/ })
      if (!(await alvo.isChecked())) await alvo.check()
      await ana.locator('.pp-batalha-menu > .bt-vez').getByRole('button', { name: /^Lançar/ }).click()
      tentouNestaVez = true
    } else if (vezNaBia === 'Sua vez' && (await visivel(passarDaBia))) {
      await passarDaBia.click()
    } else if (vezNaBia.startsWith('Vez de Yume') && (await visivel(passarDaAna))) {
      await passarDaAna.click()
    }
    await ana.waitForTimeout(PAUSA_MS)
  }
  expect(chegou, 'a vez da Rosa encantada não chegou').toBe(true)

  // Na tela da Bia (a dona): a frase diz quem joga por ela nesta vez, sem falar em mestre, e nada de jogar a Rosa.
  await expect.soft(bia.getByRole('status').filter({ hasText: 'Rosa está sob encanto' })).toContainText('quem joga é Ana')
  await expect.soft(bia.locator('.lo-ar-recado--estado')).not.toContainText('mestre')
  // A linha de estado também diz por quem a Rosa luta agora (o lado da Ana), e não "Vez de Rosa (você)".
  await expect.soft(bia.locator('.lo-ar-recado--estado')).toContainText('Vez de Rosa (Ana)')
  await expect.soft(bia.getByRole('list', { name: 'Ações de Rosa' })).toHaveCount(0)
  await expect.soft(passarDaBia).toHaveCount(0)
  // O letreiro do Encantar passa (os prints são só de layout).
  await bia.waitForTimeout(PAUSA_DO_LETREIRO_MS)
  await bia.screenshot({ path: `${PROVAS}/E1-01-vez-da-rosa-encantada-na-luta-v4-tela-da-bia-1280.png` })

  // Na tela da Ana (quem encantou e joga a vez): o menu da Rosa e o Passar, e não a frase da dona.
  await expect.soft(ana.getByRole('list', { name: 'Ações de Rosa' })).toBeVisible()
  await expect.soft(passarDaAna).toBeVisible()
  await expect.soft(ana.getByRole('status').filter({ hasText: 'está sob encanto' })).toHaveCount(0)
  await ana.screenshot({ path: `${PROVAS}/E1-02-vez-da-rosa-encantada-na-luta-v4-tela-da-ana-1280.png` })
})
