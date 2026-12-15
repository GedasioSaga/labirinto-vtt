// POÇAS DE LÍQUIDO (PEDIDOS.md, "Mais 3 ideias aceitas", item 7; plano docs/planos/mecanicas-novas/PLANO.md, 6b): só
// com cliques. O mestre pega a ferramenta Poça, escolhe o óleo e clica no chão perto da Lara: a poça aparece no editor
// e na tela da Bia. Depois ele marca "Oculta para jogadores" e a poça some da tela dela; desmarca e ela volta.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store
// direto. A tela de cada um conta as poças que DESENHOU (`data-pocas`, escrito pela camada depois de pintar).
// Vista VERMELHA: sem a camada das poças (antes dela, nem o botão nem o `data-pocas` existem).
//
// COMO RODAR: LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/task-jornada-pocas.spec.ts --workers=1
// Prints de layout: LAB_PRINTS=<pasta> (docs/design/mecanicas/pocas/). Os prints saem com o mapa a 100% (a cor do
// Meio-Termo se julga no zoom 100%), as 6 poças inteiras longe dos painéis e dos botões, sobre o Calçamento.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import type { Poca } from '../src/types/mapa/pocas'
import { RAIO_PADRAO_DA_POCA } from '../src/regras/pocas'
import { naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'POCA01'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Pocas de liquido'
const ID_CENA = 'scene_pocas'
const CHAVE_DO_MAPA = 'map_pocas'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''

const centro = (col: number, row: number) => ({ x: col * GRADE + GRADE / 2, y: row * GRADE + GRADE / 2 })
/** Onde o mestre clica para pôr o óleo: logo à direita da Lara. */
const ALVO_DO_OLEO = centro(6, 4)

interface Ponto {
  x: number
  y: number
}

/** Só para os prints: o meio da área livre de cada tela a 1280x800 (entre os painéis, longe dos botões do canto). */
const LIVRE_NO_MESTRE: Ponto = { x: 640, y: 380 }
const LIVRE_NA_JOGADORA: Ponto = { x: 830, y: 400 }

/**
 * As poças da vitrine dos prints: uma de cada líquido na linha 7, abaixo da Lara e longe do clique do mestre. O meio
 * de cada uma (em casas) deixa a beira molhada de uma longe da outra, e a fileira cabe entre os painéis do mestre a 100%.
 */
const VITRINE: ReadonlyArray<[Poca['liquido'], number]> = [['agua', 1.5], ['sangue', 3.4], ['lama', 5.5], ['acido', 7.8], ['lava', 10.3]]

function vitrine(): Poca[] {
  return VITRINE.map(([liquido, coluna], i) => ({ id: `vitrine-${liquido}`, x: coluna * GRADE, y: 7.5 * GRADE, raio: 0.6 + i * 0.1, liquido }))
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...centro(4, 4), size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    // Chão de verdade do Meio-Termo (o Calçamento da biblioteca), não a cor lisa: a cor da poça se julga sobre ele.
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 7 * GRADE, cy: 5 * GRADE, w: 14 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {}, material: 'calcamento' }],
    tokens: [lara],
    pocas: vitrine(),
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_pocas', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O meio da caixa que cobre as poças da vitrine e o óleo, com a borda torta e a beira molhada (até 1,3 do raio). */
function meioDasPocas(): Ponto {
  const todas = [...vitrine(), { ...ALVO_DO_OLEO, raio: RAIO_PADRAO_DA_POCA }]
  const folga = (p: { raio: number }) => p.raio * GRADE * 1.3
  const x0 = Math.min(...todas.map((p) => p.x - folga(p)))
  const x1 = Math.max(...todas.map((p) => p.x + folga(p)))
  const y0 = Math.min(...todas.map((p) => p.y - folga(p)))
  const y1 = Math.max(...todas.map((p) => p.y + folga(p)))
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
}

async function escalaDaTela(page: Page): Promise<number> {
  const escala = Number(((await page.locator('canvas[data-camera]').first().getAttribute('data-camera')) ?? '').split(' ')[2])
  if (!Number.isFinite(escala) || escala <= 0) throw new Error('sem câmera do mapa na tela')
  return escala
}

/**
 * Só para os prints: o mapa a 100%, com o ponto `mundo` no ponto `tela`. Por gesto de mão: a roda afasta, ancorada
 * no cursor (`zoomAt` multiplica a escala por e^(-dy/1000)), e a roda com um pouco de lado arrasta (`resolveMapWheel`).
 */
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

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Poças: o mestre põe uma poça de óleo por clique, a Bia vê; oculta para jogadores, ela some', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)

  const naBia = jogadora.locator('[data-pocas]')
  const noMestre = mestre.locator('[data-pocas]')
  const quantasDaVitrine = String(vitrine().length)
  await expect(naBia, 'a Bia deveria desenhar as poças da vitrine que ela conhece').toHaveAttribute('data-pocas', quantasDaVitrine, { timeout: ESPERA })

  // 1) O mestre pega a ferramenta Poça, escolhe o óleo e clica no chão logo à direita da Lara.
  await pickTool(mestre, 'Poça')
  await mestre.getByRole('radio', { name: 'Óleo', exact: true }).click()
  const ponto = await naTela(mestre, ALVO_DO_OLEO.x, ALVO_DO_OLEO.y)
  await mestre.mouse.click(ponto.x, ponto.y)
  const comAPoca = String(vitrine().length + 1)
  await expect(noMestre, 'o editor deveria desenhar a poça nova').toHaveAttribute('data-pocas', comAPoca, { timeout: ESPERA })
  await expect(mestre.getByRole('heading', { name: 'Poça escolhida' })).toBeVisible({ timeout: ESPERA })
  await expect(naBia, 'a Bia deveria ver a poça que o mestre pôs').toHaveAttribute('data-pocas', comAPoca, { timeout: ESPERA })
  if (PRINTS !== '') {
    await mapaA100(mestre, meioDasPocas(), LIVRE_NO_MESTRE)
    await mapaA100(jogadora, { x: 7 * GRADE, y: 5 * GRADE }, LIVRE_NA_JOGADORA)
    // O Calçamento da jogadora sai de um worker e pinta depois da última mudança do mapa (`pixi/terrenoDoChao.ts`):
    // o print espera o chão pronto (`chao:pronto`, `pixi/drawTexturas.ts`), senão sai o fundo sem chão.
    await expect.poll(() => jogadora.evaluate(() => performance.getEntriesByName('chao:pronto').length), { timeout: ESPERA }).toBeGreaterThan(0)
    await jogadora.waitForTimeout(500)
    await mestre.screenshot({ path: `${PRINTS}/pocas-01-mestre-poe-o-oleo-1280.png` })
    await jogadora.screenshot({ path: `${PRINTS}/pocas-02-bia-ve-a-poca-1280.png` })
  }

  // 2) Oculta para jogadores: some da tela da Bia, fica (esmaecida) no editor.
  const oculta = mestre.getByRole('checkbox', { name: 'Oculta para jogadores' })
  await oculta.check()
  await expect(naBia, 'a poça oculta não pode chegar à Bia').toHaveAttribute('data-pocas', quantasDaVitrine, { timeout: ESPERA })
  await expect(noMestre).toHaveAttribute('data-pocas', comAPoca)
  if (PRINTS !== '') await jogadora.screenshot({ path: `${PRINTS}/pocas-03-oculta-nao-chega-1280.png` })

  // 3) Desmarcou: volta para ela.
  await oculta.uncheck()
  await expect(naBia, 'desmarcada, a poça volta para a Bia').toHaveAttribute('data-pocas', comAPoca, { timeout: ESPERA })
})
