// JORNADA SÓ POR CLIQUES DA W1c (e) (fila do laboratório, linha 20d; plano do balanceador, "Ficou da W1b" (e)): a vez da
// Rosa encantada no DUELO DO SITE, com o Worker de verdade. A Ana desafia a Bia com a Yume (que tem o Encantar); a Bia
// aceita com a Rosa e a Lia. A Yume encanta a Rosa e, quando chega a vez da Rosa, quem joga é a Ana (decisão 17 do plano
// do balanceador: a vez do encantado é de quem o pôs): na tela da Ana aparecem o "Passar a vez", o menu da Rosa com as
// técnicas dela e o "O robô escolhe" (que joga a vez da Rosa por ela); na tela da Bia, nada disso. E a frase que a tela
// da Bia mostra nessa vez não fala em mestre (no site não há mestre): "Rosa está sob encanto: nesta vez quem joga é Ana."
//
// COMO PROVA: o site de verdade (vite do site, `vite.lobby.recreate.config.ts`) e o Worker de verdade (`wrangler dev`
// local, a porta de dev `src/dev.ts`, que lê a identidade da URL). A rede de cada navegador leva o `/api/...` ao Worker
// com o `?eu=` da conta (o papel do portão do Pages, que aqui não existe): o HTTP por `route.fetch` e o WebSocket por
// um repasse. A campanha é publicada antes pelo "app" (o `publicar` do mestre, como a `fumaca.mjs encanto`), com as
// fichas de `lobby/nuvem/fumaca-encanto.json`. Nenhum setState, evaluate de store nem store direto: clique e texto.
//
// COMO RODAR: como qualquer outro e2e (npx playwright test e2e/w1c-encantado-no-site.spec.ts). O teste liga e desliga
// sozinho o vite do site (helpers/siteDoLobby.ts) e o Worker local (a fixture `nuvemLocal`, a mesma de
// e1-encantado-na-luta-v4.spec.ts). A 8787 é de outro projeto do dono e a 8797 é da e1, que pode rodar junto: aqui é a 8798.
import { expect, type Browser, type Locator, type Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test as testDoSite } from './helpers/siteDoLobby'

const PORTA_DA_NUVEM = 8798
const NUVEM = `http://127.0.0.1:${PORTA_DA_NUVEM}`
const PASTA_DA_NUVEM = '../lobby/nuvem'
/** O estado do Worker local desta jornada (fora do repo: não mistura com o `.wrangler` de quem desenvolve a nuvem). */
const ESTADO_DA_NUVEM = `${(process.env.TEMP ?? process.env.TMPDIR ?? '/tmp').replace(/[\\/]+$/, '')}/labirinto-w1c-nuvem`
const PRAZO_DA_NUVEM_MS = 120_000
const CAMPANHA = `w1c-site-${Date.now().toString(36)}`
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

/** O sistema do duelo da `fumaca.mjs` (HP e SP, Força e Agilidade). */
const SISTEMA_DO_DUELO = {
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
    { ...yume, id: 'pers_w1c_yume', tipo: 'jogador', dono: ANA.contaId },
    { ...rosa, id: 'pers_w1c_rosa', tipo: 'jogador', dono: BIA.contaId },
    { ...rosa, id: 'pers_w1c_lia', nome: 'Lia', tipo: 'jogador', dono: BIA.contaId },
  ]
  const corpo = { v: 1, clienteId: 'cli_app', nome: 'Mesa da W1c', nomeDoMestre: 'Mestre', sistema: SISTEMA_DO_DUELO, membros: [ANA, BIA], fichas }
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

async function abrirODuelo(browser: Browser, site: string, email: string): Promise<Page> {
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

test('site: na vez da Rosa encantada, o Passar e as técnicas dela são da Ana (quem encantou), não da Bia; a tela da Bia diz quem joga sem falar em mestre', async ({ browser, siteDoLobby }) => {
  test.setTimeout(300_000)
  const ana = await abrirODuelo(browser, siteDoLobby, ANA.email)
  const bia = await abrirODuelo(browser, siteDoLobby, BIA.email)

  // A Ana desafia a Bia com a Yume (a única dela, já na grade).
  await expect(ana.getByRole('button', { name: 'Desafiar', exact: true })).toBeEnabled({ timeout: 120_000 })
  await ana.getByRole('button', { name: 'Desafiar', exact: true }).click()

  // A Bia põe a Rosa e a Lia na grade e aceita.
  await expect(bia.getByRole('button', { name: 'Aceitar o desafio' })).toBeVisible({ timeout: 60_000 })
  const quemPode = bia.getByLabel('Desafio para você').getByRole('list', { name: 'Quem pode lutar' })
  for (const nome of ['Rosa', 'Lia']) {
    const naGrade = quemPode.getByRole('button', { name: new RegExp(`${nome}.*na grade`) })
    if ((await naGrade.count()) === 0) await quemPode.getByRole('button', { name: new RegExp(nome) }).click()
    await expect(naGrade).toBeVisible()
  }
  await bia.getByRole('button', { name: 'Aceitar o desafio' }).click()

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

  // Na tela da Bia (a dona): nada de jogar a Rosa, e a frase diz quem joga, sem falar em mestre. Soft: a rodada vermelha
  // mostra de uma vez tudo o que falta nas duas telas.
  await expect.soft(bia.getByRole('list', { name: 'Ações de Rosa' })).toHaveCount(0)
  await expect.soft(passarDaBia).toHaveCount(0)
  await expect.soft(bia.getByRole('button', { name: 'O robô escolhe' })).toHaveCount(0)
  await expect.soft(bia.locator('.bt-faixa')).not.toContainText('mestre')
  await expect.soft(bia.getByRole('status').filter({ hasText: 'Rosa está sob encanto' })).toContainText('quem joga é Ana')
  await bia.screenshot({ path: `${PROVAS}/W1c-02-vez-da-rosa-encantada-na-tela-da-bia-1280.png` })

  // Na tela da Ana (quem encantou): o Passar, o menu da Rosa com as técnicas dela e o "O robô escolhe".
  const menuDaRosaNaAna = ana.getByRole('list', { name: 'Ações de Rosa' })
  await expect.soft(menuDaRosaNaAna).toBeVisible()
  await expect.soft(passarDaAna).toBeVisible()
  await expect.soft(ana.getByRole('button', { name: 'O robô escolhe' })).toBeVisible()
  await menuDaRosaNaAna.getByRole('button', { name: /^Habilidades/ }).click()
  await expect.soft(ana.getByRole('button', { name: /^Tiro Certeiro/ }).first()).toBeVisible()
  await ana.screenshot({ path: `${PROVAS}/W1c-01-vez-da-rosa-encantada-na-tela-da-ana-1280.png` })
  await ana.getByRole('button', { name: 'Voltar', exact: true }).click()

  // O "O robô escolhe" da Ana joga a vez da Rosa por ela: a Rosa bate (quem levou espera reagir: a Lia, pela Bia, ou a
  // Yume, pela Ana) ou passa (o menu dela sai da tela da Ana).
  await ana.getByRole('button', { name: 'O robô escolhe' }).click()
  const naoReagirDaAna = ana.getByRole('button', { name: /^Não reagir/ })
  const rosaJogou = async (): Promise<boolean> => (await visivel(naoReagirDaBia)) || (await visivel(naoReagirDaAna)) || !(await visivel(menuDaRosaNaAna))
  await expect.poll(rosaJogou, { message: 'o "O robô escolhe" da Ana não jogou a vez da Rosa', timeout: 20_000 }).toBe(true)
})
