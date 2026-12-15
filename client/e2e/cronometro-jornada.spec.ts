// O CRONÔMETRO, jornada por cliques (docs/planos/mecanicas-novas/PLANO.md, seção 5; pedido do dono em PEDIDOS.md,
// "Mais 3 ideias aceitas": "pode colocar um contagem regressiva de uma cronometro"). Pela mesa online:
//  1. a Bia joga com a Lara na cena do mestre;
//  2. o mestre abre "Cronômetro" no topo da sala, escreve 00:10, "Bomba", liga "Mostrar uma frase" (A ponte desaba!)
//     e "Pausar a cena", "Criar" e "Começar";
//  3. a Bia vê "Bomba" contando no alto da tela;
//  4. no zero a Bia lê "A ponte desaba!", e a ação acontece no mestre: a cena fica pausada (Grupo, "Pausar a cena").
//
// PROVAS (regra de teste de jogos): 3 prints de layout a 1280 px (mestre criando, jogadora vendo contar, o zero), a folha
// de contato de 12 quadros do número com o tempo embaixo, e o desempenho na tela da Bia durante a contagem: p95 do
// quadro (rAF) e a maior tarefa longa. Tudo em docs/design/mecanicas/cronometro/. Só cliques e digitação: sem setState.
//
// COMO RODAR (de client/, porta própria para não brigar com outra árvore):
//   LAB_PORTA=1487 LAB_NAVEGADOR=<chrome.exe do chromium-1243> npx playwright test e2e/cronometro-jornada.spec.ts --workers=1
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'CRONO1'
const BIA = 'Bia'
const LARA = 'Lara'
const AVENTURA = 'TESTE-CLAUDE Cronometro'
const ID_CENA = 'scene_cronometro'
const CHAVE_DO_MAPA = 'map_cronometro'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const FRASE = 'A ponte desaba!'
const PROVAS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'mecanicas', 'cronometro')

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, x: 7 * GRADE + 25, y: 4 * GRADE + 25, size: 1, image: null, color: '#3cff00' }
  return { ...base, floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }], tokens: [lara] }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const lara = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [] }
  const aventura = { version: 1, id: 'adv_cronometro', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [lara], mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Liga, na página da Bia, o registro dos quadros (rAF) e das tarefas longas. */
async function ligarMedida(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    const medida = { quadros: [] as number[], longas: [] as number[], ligada: true }
    Reflect.set(window, '__medidaDoCronometro', medida)
    new PerformanceObserver((lista) => {
      for (const entrada of lista.getEntries()) medida.longas.push(entrada.duration)
    }).observe({ type: 'longtask', buffered: false })
    let antes = performance.now()
    const passo = (agora: number) => {
      medida.quadros.push(agora - antes)
      antes = agora
      if (medida.ligada) requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
  })
}

async function lerMedida(pagina: Page): Promise<{ p95: number; quadros: number; maiorLonga: number; longas: number }> {
  return pagina.evaluate(() => {
    const medida = Reflect.get(window, '__medidaDoCronometro') as { quadros: number[]; longas: number[]; ligada: boolean } // as: o objeto é o que ligarMedida pôs na mesma página logo antes; a página não tem tipo para ele
    medida.ligada = false
    const quadros = medida.quadros.slice(1).sort((a, b) => a - b)
    const p95 = quadros[Math.min(quadros.length - 1, Math.floor(quadros.length * 0.95))] ?? 0
    return { p95, quadros: quadros.length, maiorLonga: Math.max(0, ...medida.longas), longas: medida.longas.length }
  })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre cria 10 s, começa, a Bia vê contar e, no zero, lê a frase e a cena pausa no mestre, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PROVAS, { recursive: true })
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, BIA, LARA)

  // 2. O mestre cria o cronômetro pelo topo da sala.
  await mestre.getByRole('button', { name: 'Cronômetro', exact: true }).click()
  const painel = mestre.getByRole('dialog', { name: 'Cronômetro' })
  const tempo = painel.getByLabel('Tempo (mm:ss)')
  await tempo.click()
  await tempo.press('Control+a')
  await tempo.pressSequentially('00:10', { delay: 20 })
  await painel.getByLabel('Rótulo').pressSequentially('Bomba', { delay: 20 })
  await painel.getByRole('switch', { name: 'Mostrar uma frase' }).click()
  await painel.getByRole('textbox', { name: 'Frase', exact: true }).pressSequentially(FRASE, { delay: 10 })
  await painel.getByRole('switch', { name: 'Pausar a cena' }).click()
  await mestre.screenshot({ path: join(PROVAS, '01-mestre-criando.png') })
  await painel.getByRole('button', { name: 'Criar', exact: true }).click()
  const cartao = painel.getByRole('region', { name: 'Cronômetro Bomba' })
  await cartao.getByRole('button', { name: 'Começar', exact: true }).click()
  const comecou = Date.now()

  // 3. A Bia vê "Bomba" contando, e a tela dela é medida durante a contagem.
  const relogio = bia.getByRole('timer', { name: /^Bomba: 00:0\d/ })
  await expect(relogio, 'a Bia deveria ver a Bomba contando').toBeVisible({ timeout: ESPERA })
  await ligarMedida(bia)
  await bia.waitForTimeout(3_000)
  const medida = await lerMedida(bia)
  await bia.screenshot({ path: join(PROVAS, '02-jogadora-vendo-contar.png') })

  // A folha de contato: 12 quadros do número, do meio da contagem até depois do zero, com o tempo desde o "Começar".
  const pilha = bia.locator('.crono-pilha')
  const quadros: { imagem: string; ms: number }[] = []
  // Mais denso no zero, para o pulso vermelho (o anel cresce para fora da caixa: o recorte tem folga).
  const momentos = [3_600, 4_500, 5_400, 6_300, 7_200, 8_100, 9_000, 9_700, 10_050, 10_300, 10_600, 11_000]
  const caixa = await pilha.boundingBox()
  if (caixa === null) throw new Error('o cronômetro da Bia sumiu antes da folha de contato')
  const recorte = { x: caixa.x - 40, y: 0, width: caixa.width + 80, height: 150 }
  for (const momento of momentos) {
    const espera = comecou + momento - Date.now()
    if (espera > 0) await bia.waitForTimeout(espera)
    const ms = Date.now() - comecou
    quadros.push({ imagem: (await bia.screenshot({ clip: recorte, animations: 'allow' })).toString('base64'), ms })
  }

  // 4. No zero: a Bia lê a frase, e a cena da Lara está pausada no mestre.
  await expect(bia.getByRole('alert').filter({ hasText: FRASE }), 'a Bia deveria ler a frase do zero').toBeVisible({ timeout: ESPERA })
  await expect(bia.getByRole('timer', { name: 'Bomba: acabou o tempo' })).toBeVisible()
  await bia.screenshot({ path: join(PROVAS, '03-o-zero.png') })
  await expect(cartao.getByText('Zerou', { exact: true }), 'o cartão do mestre deveria dizer que zerou').toBeVisible({ timeout: ESPERA })
  await mestre.keyboard.press('Escape')
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await expect(mestre.getByRole('button', { name: `Pausar a cena ${AVENTURA}` }), 'a ação do zero: a cena pausada no mestre').toHaveAttribute('aria-pressed', 'true', { timeout: ESPERA })

  // A folha de contato numa imagem só, montada pela própria página da Bia.
  const folha = await bia.context().newPage()
  await folha.setViewportSize({ width: 1240, height: 520 })
  const celulas = quadros
    .map((quadro, i) => `<figure><img src="data:image/png;base64,${quadro.imagem}"><figcaption>${i + 1} · ${(quadro.ms / 1000).toFixed(2)} s</figcaption></figure>`)
    .join('')
  await folha.setContent(
    `<style>body{margin:0;background:#3a3f37;font:13px system-ui;color:#eee}main{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;padding:12px}figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:4px;background:#2a2d28;padding:8px;border-radius:6px}img{max-width:100%}</style><main>${celulas}</main>`,
  )
  await folha.screenshot({ path: join(PROVAS, 'folha-de-contato.png'), fullPage: true })
  writeFileSync(join(PROVAS, 'desempenho.json'), `${JSON.stringify({ ...medida, quando: new Date().toISOString(), tela: '1280x800, jogadora' }, null, 2)}\n`)
  console.log(`[cronometro] p95 do quadro ${medida.p95.toFixed(1)} ms em ${medida.quadros} quadros; maior tarefa longa ${medida.maiorLonga.toFixed(0)} ms (${medida.longas})`)
  expect(medida.p95, 'p95 do quadro na tela da Bia durante a contagem').toBeLessThanOrEqual(17)
  expect(medida.maiorLonga, 'nenhuma tarefa longa de 200 ms ou mais').toBeLessThan(200)
})
