// GÁS PINTADO (PEDIDOS.md, 15/12/2026 21:58: o botão Perigo, com a Poça e o Gás): só com cliques. O mestre escolhe
// Perigo › Gás, põe o pincel em 1 casa e pinta 3 casas à direita da Lara; a Bia vê o gás. A Bia arrasta a Lara para
// dentro do gás, a Caixa do mestre pergunta "Lara entrou no gás.", o mestre clica "Dano 2" e a vida da Lara cai 2.
// Depois ele apaga com a borracha do mesmo pincel, e o gás some das duas telas.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store
// direto. Cada tela conta o gás que DESENHOU: `data-gas` no editor (casas) e `data-gas-pintado` na jogadora (gases).
// Vista VERMELHA: sem o botão Perigo (antes dele, o menu "Opções de Perigo" não existe e o `data-gas` também não).
//
// COMO RODAR: LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/task-jornada-gas.spec.ts --workers=1
// Prints: LAB_PRINTS=<pasta> (docs/design/mecanicas/gas-pintado/). Medida dos quadros com muito gás: LAB_MEDIR=1.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Token } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'GAS001'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Gas pintado'
const ID_CENA = 'scene_gas'
const CHAVE_DO_MAPA = 'map_gas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''
const MEDIR = process.env.LAB_MEDIR === '1'
/** Quanto tempo a medida dos quadros olha cada tela. */
const JANELA_DA_MEDIDA_MS = 3_000

interface Ponto {
  x: number
  y: number
}

const centro = (col: number, row: number): Ponto => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })
const LARA_ANTES = centro(4, 4)
/** As 3 casas que o mestre pinta, numa linha à direita da Lara. */
const GAS_DE = centro(6, 4)
const GAS_ATE = centro(8, 4)
const LARA_NO_GAS = centro(7, 4)

/** O pátio da ROTINA DE NPC (a medida é com a rotina ligada): 24 figurantes e um guarda, abaixo da linha do gás. */
const PATIO: Region = {
  id: 'r-patio',
  tag: 'sala',
  fillColor: '#444444',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Pátio' },
  points: [{ x: 0, y: 300 }, { x: 700, y: 300 }, { x: 700, y: 500 }, { x: 0, y: 500 }],
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...LARA_ANTES, size: 1, image: null, color: '#3cff00' }
  const guarda: Token = { id: 'tok-guarda', characterId: null, name: 'Guarda', ...centro(10, 8), size: 1, image: null, color: '#aa3333', npc: true, vida: { sala: 'r-patio', jeito: 'guarda' } }
  const gente: NonNullable<MapData['gente']> = [{ id: 'gente-r-patio-1', sala: 'r-patio', quantidade: 24, fazer: 'fila', porHora: { ligada: true, dia: 100, tarde: 100, noite: 100 }, susto: { ligado: true, volta: 90 }, roupaDoLugar: { ligada: false, lugar: 'porto' }, balanco: { ligado: false, forca: 1.2 } }]
  return { ...base, regions: [PATIO], tokens: [lara, guarda], gente }
}

/** Só para os prints: a roda que põe o mapa a 100% também rola a página; volta tudo ao topo antes da foto. */
async function semRolagem(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    window.scrollTo(0, 0)
    for (let el = document.querySelector('canvas[data-camera]'); el !== null; el = el.parentElement) if (el.scrollTop !== 0) el.scrollTop = 0
  })
  await pagina.waitForTimeout(300)
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_gas', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O ponto do mapa na tela, conferido: o clique cai no canvas do editor, não num livro por cima dele. */
async function noMapaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  const tela = await naTela(mestre, p.x, p.y)
  const noCanvas = await mestre.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.lb-editor__canvas') !== null, tela)
  expect(noCanvas, `o ponto ${JSON.stringify(p)} cai fora do canvas do editor (${JSON.stringify(tela)})`).toBe(true)
  return tela
}

/** Arrasta de `de` até `para` em passos (o pincel carimba no caminho). */
async function arrastar(pagina: Page, de: Ponto, para: Ponto): Promise<void> {
  await pagina.mouse.move(de.x, de.y)
  await pagina.mouse.down()
  for (let i = 1; i <= 12; i += 1) await pagina.mouse.move(de.x + ((para.x - de.x) * i) / 12, de.y + ((para.y - de.y) * i) / 12)
  await pagina.mouse.up()
}

async function escalaDaTela(page: Page): Promise<number> {
  const escala = Number(((await page.locator('canvas[data-camera]').first().getAttribute('data-camera')) ?? '').split(' ')[2])
  if (!Number.isFinite(escala) || escala <= 0) throw new Error('sem câmera do mapa na tela')
  return escala
}

/** O mapa a 100%, com o ponto `mundo` no ponto `tela`, por gesto de mão (a roda), como na jornada das poças. */
async function mapaA100(page: Page, mundo: Ponto, tela: Ponto): Promise<void> {
  await page.mouse.move(tela.x, tela.y)
  // Até 3 giros: o navegador pode arredondar o delta da roda; cada giro acerta o que faltou.
  for (let giro = 0; giro < 3; giro++) {
    const escala = await escalaDaTela(page)
    if (Math.abs(escala - 1) < 0.004) break
    await page.mouse.wheel(0, Math.log(escala) * 1000)
    await expect.poll(() => escalaDaTela(page), { timeout: ESPERA }).not.toBe(escala)
  }
  await expect.poll(() => escalaDaTela(page), { timeout: ESPERA }).toBeCloseTo(1, 2)
  const agora = await naTela(page, mundo.x, mundo.y)
  const dx = agora.x - tela.x
  // Sem nada de lado a roda daria zoom de novo: meio pixel basta para virar arrasto.
  await page.mouse.wheel(Math.abs(dx) < 0.5 ? 0.5 : dx, agora.y - tela.y)
  await expect.poll(async () => {
    const depois = await naTela(page, mundo.x, mundo.y)
    return Math.hypot(depois.x - tela.x, depois.y - tela.y)
  }, { timeout: ESPERA }).toBeLessThan(2)
  // O cursor sai do mapa: nada de prévia nem realce no print.
  await page.mouse.move(1, 1)
  await page.waitForTimeout(400)
}

async function pincelEm(mestre: Page, tecla: 'Home' | 'End'): Promise<void> {
  const tamanho = mestre.getByRole('slider', { name: /Tamanho do pincel/ })
  await tamanho.click()
  await tamanho.press(tecla)
}

/** O p95 do intervalo entre quadros e a maior tarefa longa da página, numa janela de tempo. */
async function quadros(pagina: Page): Promise<{ p95: number; longaMax: number }> {
  return pagina.evaluate(async (janela) => {
    const longas: number[] = []
    const observador = new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) longas.push(e.duration)
    })
    observador.observe({ type: 'longtask', buffered: false })
    const intervalos: number[] = []
    await new Promise<void>((pronto) => {
      const inicio = performance.now()
      let antes = inicio
      const passo = (agora: number) => {
        intervalos.push(agora - antes)
        antes = agora
        if (agora - inicio < janela) requestAnimationFrame(passo)
        else pronto()
      }
      requestAnimationFrame(passo)
    })
    observador.disconnect()
    intervalos.sort((a, b) => a - b)
    return { p95: Number((intervalos[Math.floor(intervalos.length * 0.95)] ?? 0).toFixed(1)), longaMax: Math.max(0, ...longas) }
  }, JANELA_DA_MEDIDA_MS)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Gás: o mestre pinta 3 casas, a Lara entra, a Caixa pergunta, "Dano 2" tira 2 de vida; a borracha apaga', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  // 1) Perigo › Gás, pincel de 1 casa, e o mestre pinta 3 casas à direita da Lara.
  await pickTool(mestre, 'Gás')
  await expect(mestre.getByTestId('painel-do-gas')).toBeVisible()
  await pincelEm(mestre, 'Home')
  // O mapa a 100% com o gás no meio da área livre: o Livro do mestre tapa a direita da tela.
  await mapaA100(mestre, LARA_NO_GAS, { x: 560, y: 380 })
  await arrastar(mestre, await noMapaDoMestre(mestre, GAS_DE), await noMapaDoMestre(mestre, GAS_ATE))
  const noMestre = mestre.locator('[data-gas]')
  const naBia = jogadora.locator('[data-gas-pintado]')
  await expect(noMestre, 'o editor deveria desenhar as 3 casas de gás').toHaveAttribute('data-gas', '3', { timeout: ESPERA })
  await expect(naBia, 'a Bia deveria ver o gás que o mestre pintou').toHaveAttribute('data-gas-pintado', '1', { timeout: ESPERA })
  if (PRINTS !== '') {
    await mestre.getByRole('button', { name: 'Opções de Perigo', exact: true }).click()
    await semRolagem(mestre)
    await mestre.screenshot({ path: `${PRINTS}/gas-01-mestre-pinta-com-o-perigo-1280.png` })
    await mestre.keyboard.press('Escape')
    // O painel com a resposta pronta ligada e o "Tirar todo o gás da cena"; depois desliga (a pergunta sai sem resposta pronta).
    const pronta = mestre.getByRole('checkbox', { name: /Resposta pronta/ })
    await pronta.check()
    await mestre.getByRole('button', { name: 'Tirar todo o gás da cena' }).scrollIntoViewIfNeeded()
    await semRolagem(mestre)
    await mestre.screenshot({ path: `${PRINTS}/gas-04-painel-com-a-resposta-pronta-1280.png` })
    await pronta.uncheck()
    await jogadora.screenshot({ path: `${PRINTS}/gas-03-bia-ve-o-gas-1280.png` })
  }

  // 2) A Bia arrasta a Lara para dentro do gás: a Caixa do mestre pergunta, uma vez.
  await arrastar(jogadora, await naTela(jogadora, LARA_ANTES.x, LARA_ANTES.y), await naTela(jogadora, LARA_NO_GAS.x, LARA_NO_GAS.y))
  const caixa = mestre.getByRole('region', { name: /^Gás/ })
  await expect(caixa, 'a Caixa do mestre deveria perguntar').toContainText(`${FICHA} entrou no gás.`, { timeout: ESPERA })
  if (PRINTS !== '') {
    await semRolagem(mestre)
    await mestre.screenshot({ path: `${PRINTS}/gas-02-caixa-pergunta-1280.png` })
  }

  // 3) "Dano 2": a vida da Lara cai 2 (o aviso da vida diz de quanto para quanto).
  await caixa.getByRole('button', { name: 'Dano 2', exact: true }).click()
  await expect(mestre.getByText(new RegExp(`${FICHA}: .*100 → 98`)).first(), 'a vida da Lara deveria cair de 100 para 98').toBeVisible({ timeout: ESPERA })
  await expect(caixa, 'respondida, a pergunta sai da Caixa').toHaveCount(0)

  // 4) A borracha do mesmo pincel apaga as 3 casas: some das duas telas.
  await mestre.getByRole('radio', { name: 'Apagar', exact: true }).click()
  await arrastar(mestre, await noMapaDoMestre(mestre, GAS_DE), await noMapaDoMestre(mestre, GAS_ATE))
  await expect(noMestre, 'a borracha deveria tirar o gás do editor').toHaveAttribute('data-gas', '0', { timeout: ESPERA })
  await expect(naBia, 'a borracha deveria tirar o gás da tela da Bia').toHaveAttribute('data-gas-pintado', '0', { timeout: ESPERA })

  if (!MEDIR) return
  // 5a) A medida sem gás, com a rotina ligada (o pátio com 24 figurantes e o guarda): a base para comparar.
  await mestre.mouse.move(1, 1)
  const [semGasMestre, semGasBia] = await Promise.all([quadros(mestre), quadros(jogadora)])
  console.log(`MEDIDA SEM GÁS (rotina ligada): mestre p95 ${semGasMestre.p95} ms (tarefa longa máx ${semGasMestre.longaMax} ms); Bia p95 ${semGasBia.p95} ms (tarefa longa máx ${semGasBia.longaMax} ms)`)
  // 5) A medida: pincel de 8 casas, uma faixa larga de gás por quase todo o mapa, e os quadros das duas telas por 3 s.
  await mestre.getByRole('radio', { name: 'Pintar', exact: true }).click()
  await pincelEm(mestre, 'End')
  await arrastar(mestre, await noMapaDoMestre(mestre, centro(3, 3)), await noMapaDoMestre(mestre, centro(10, 3)))
  const casas = Number(await noMestre.getAttribute('data-gas'))
  await mestre.mouse.move(1, 1)
  const [doMestre, daBia] = await Promise.all([quadros(mestre), quadros(jogadora)])
  console.log(`MEDIDA COM GÁS (rotina ligada): ${casas} casas; mestre p95 ${doMestre.p95} ms (tarefa longa máx ${doMestre.longaMax} ms); Bia p95 ${daBia.p95} ms (tarefa longa máx ${daBia.longaMax} ms)`)
  expect(casas, 'a medida precisa de muito gás').toBeGreaterThan(80)
})
