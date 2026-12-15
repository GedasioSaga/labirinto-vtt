// O CRONÔMETRO, jornada por cliques (docs/planos/mecanicas-novas/PLANO.md, seção 5; pedido do dono em PEDIDOS.md,
// "Mais 3 ideias aceitas": "pode colocar um contagem regressiva de uma cronometro"). Pela mesa online:
//  1. a Bia joga com a Lara na cena do mestre;
//  2. o mestre abre "Cronômetro" no topo da sala, escreve 00:10, "Bomba", liga "Mostrar uma frase" (A ponte desaba!),
//     "Tremer a tela", "Pausar a cena" e "Trocar o estado do mundo" (Maré vira baixa), "Criar" e "Começar";
//  3. o mestre vê o relógio contar no cartão; a Bia vê "Bomba" contando no alto da tela;
//  4. no zero a Bia lê "A ponte desaba!", sente o abalo ("Tudo treme!") e a pílula diz "Cena parada" (nunca "o outro
//     grupo"); no mestre a cena fica pausada (Grupo) e a Maré está baixa (Aventura);
//  5. um 2º cronômetro, "Gás", com frase e tremor mas SEGURADO: zera sem frase e sem abalo.
//
// PROVAS (regra de teste de jogos), em docs/design/mecanicas/cronometro/: prints de layout a 1280x800 (mestre criando,
// mestre vendo contar, jogadora vendo contar, o zero), a folha de contato de 12 quadros do número com o tempo embaixo,
// o desempenho na tela da Bia durante a contagem (p95 do quadro e a maior tarefa longa) e o som do tique: 10 tiques
// renderizados offline com o mesmo `montarTique` da página (tique.wav + medidas). Só cliques e digitação: sem setState.
//
// COMO RODAR (de client/, porta própria para não brigar com outra árvore):
//   LAB_PORTA=1487 LAB_NAVEGADOR=<chrome.exe do chromium-1243> npx playwright test e2e/cronometro-jornada.spec.ts --workers=1
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect, type Locator, type Page } from '@playwright/test'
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
const FRASE_SEGURADA = 'Gás!'
const TREMOR = 'Tudo treme!'
const PROVAS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'design', 'mecanicas', 'cronometro')
const TAXA_DO_SOM = 48_000

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, x: 7 * GRADE + 25, y: 4 * GRADE + 25, size: 1, image: null, color: '#3cff00' }
  return { ...base, floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }], tokens: [lara] }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const lara = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [] }
  const estados = [{ id: 'est_mare', nome: 'Maré', valores: ['alta', 'baixa'], atual: 'alta' }]
  const aventura = { version: 1, id: 'adv_cronometro', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [lara], mochilaMigrada: 2, estados }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

interface Medida {
  quadros: number[]
  longas: number[]
  ligada: boolean
}

/** Liga, na página da Bia, o registro dos quadros (rAF) e das tarefas longas. */
async function ligarMedida(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    const medida: Medida = { quadros: [], longas: [], ligada: true }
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
    const medida = Reflect.get(window, '__medidaDoCronometro') as Medida // as: é o objeto que ligarMedida pôs na mesma página logo antes; a página não tem tipo para ele
    medida.ligada = false
    const quadros = medida.quadros.slice(1).sort((a, b) => a - b)
    const p95 = quadros[Math.min(quadros.length - 1, Math.floor(quadros.length * 0.95))] ?? 0
    return { p95, quadros: quadros.length, maiorLonga: Math.max(0, ...medida.longas), longas: medida.longas.length }
  })
}

/** Preenche o "Novo cronômetro" do pop até a frase (o que o print 01 mostra). */
async function escreverCronometro(painel: Locator, tempo: string, rotulo: string, frase: string): Promise<void> {
  const campoDoTempo = painel.getByLabel('Tempo (mm:ss)')
  await campoDoTempo.click()
  await campoDoTempo.press('Control+a')
  await campoDoTempo.pressSequentially(tempo, { delay: 20 })
  await painel.getByLabel('Rótulo').pressSequentially(rotulo, { delay: 20 })
  await painel.getByRole('switch', { name: 'Mostrar uma frase' }).click()
  await painel.getByRole('textbox', { name: 'Frase', exact: true }).pressSequentially(frase, { delay: 10 })
}

/** O som do tique: 10 tiques (os últimos 10 s), renderizados offline pelo mesmo `montarTique` da página. */
async function renderizarTiques(pagina: Page): Promise<number[]> {
  return pagina.evaluate(async (taxa) => {
    const { montarTique } = await import('/src/player/pagina/somDoTique.ts')
    const contexto = new OfflineAudioContext(1, taxa * 10, taxa)
    for (let i = 0; i < 10; i += 1) montarTique(contexto, 0.05 + i, 0.5)
    const buffer = await contexto.startRendering()
    return Array.from(buffer.getChannelData(0))
  }, TAXA_DO_SOM)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre cria 10 s com frase, tremor, pausa e estado; a Bia vê contar e o zero; o 2º, segurado, zera calado', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(360_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  mkdirSync(PROVAS, { recursive: true })
  await mestre.setViewportSize(TELA)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, BIA, LARA)

  // 2. O mestre cria a Bomba pelo topo da sala. O print 01 é o pop inteiro, sem rolar: tempo, rótulo, frase e Criar.
  await mestre.getByRole('button', { name: 'Cronômetro', exact: true }).click()
  const painel = mestre.getByRole('dialog', { name: 'Cronômetro' })
  await escreverCronometro(painel, '00:10', 'Bomba', FRASE)
  const criar = painel.getByRole('button', { name: 'Criar', exact: true })
  await expect(criar, 'Criar à vista sem rolar').toBeInViewport({ ratio: 1 })
  await mestre.screenshot({ path: join(PROVAS, '01-mestre-criando.png') })
  await painel.getByRole('switch', { name: 'Tremer a tela' }).click()
  await painel.getByRole('switch', { name: 'Pausar a cena' }).click()
  await painel.getByRole('switch', { name: 'Trocar o estado do mundo' }).click()
  await painel.getByLabel('Estado', { exact: true }).selectOption({ label: 'Maré' })
  await painel.getByLabel('Vira', { exact: true }).selectOption({ label: 'baixa' })
  await criar.click()
  const cartao = painel.getByRole('region', { name: 'Cronômetro Bomba' })
  await cartao.getByRole('button', { name: 'Começar', exact: true }).click()
  const comecou = Date.now()

  // 3a. O mestre vê o relógio do cartão andar.
  const relogioDoMestre = cartao.getByRole('timer')
  const antes = await relogioDoMestre.textContent()
  await mestre.waitForTimeout(1_300)
  await expect(relogioDoMestre, 'o relógio do mestre anda').not.toHaveText(antes ?? '')
  await mestre.screenshot({ path: join(PROVAS, '04-mestre-vendo-contar.png') })

  // 3b. A Bia vê "Bomba" contando, e a tela dela é medida durante a contagem.
  await expect(bia.getByRole('timer', { name: /^Bomba: 00:0\d/ }), 'a Bia deveria ver a Bomba contando').toBeVisible({ timeout: ESPERA })
  await ligarMedida(bia)
  await bia.waitForTimeout(2_500)
  const medida = await lerMedida(bia)
  await bia.screenshot({ path: join(PROVAS, '02-jogadora-vendo-contar.png') })

  // A folha de contato: 12 quadros do número até depois do zero, com o tempo desde o "Começar".
  const caixa = await bia.locator('.crono-pilha').boundingBox()
  if (caixa === null) throw new Error('o cronômetro da Bia sumiu antes da folha de contato')
  const recorte = { x: caixa.x - 40, y: 0, width: caixa.width + 80, height: 160 }
  const quadros: { imagem: string; ms: number }[] = []
  for (const momento of [5_100, 5_600, 6_100, 6_600, 7_100, 7_600, 8_400, 9_200, 9_800, 10_150, 10_500, 11_200]) {
    const espera = comecou + momento - Date.now()
    if (espera > 0) await bia.waitForTimeout(espera)
    quadros.push({ imagem: (await bia.screenshot({ clip: recorte, animations: 'allow' })).toString('base64'), ms: Date.now() - comecou })
  }

  // 4. No zero: frase, abalo e "Cena parada" na Bia.
  await expect(bia.getByRole('alert').filter({ hasText: FRASE }), 'a Bia deveria ler a frase do zero').toBeVisible({ timeout: ESPERA })
  await expect(bia.getByRole('timer', { name: 'Bomba: acabou o tempo' })).toBeVisible()
  await expect(bia.getByText(TREMOR).first(), 'o abalo do zero chega à Bia').toBeVisible({ timeout: ESPERA })
  const pilula = bia.locator('.pp-notice--pause')
  await expect(pilula, 'a pausa do cronômetro diz "Cena parada"').toHaveText('Cena parada', { timeout: ESPERA })
  await expect(pilula).not.toContainText('grupo')
  await bia.screenshot({ path: join(PROVAS, '03-o-zero.png') })

  // 4b. No mestre: zerou, a cena pausada (Grupo) e a Maré baixa (Aventura).
  await expect(cartao.getByText('Zerou', { exact: true }), 'o cartão do mestre deveria dizer que zerou').toBeVisible({ timeout: ESPERA })
  await mestre.keyboard.press('Escape')
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await expect(mestre.getByRole('button', { name: `Pausar a cena ${AVENTURA}` }), 'a ação do zero: a cena pausada no mestre').toHaveAttribute('aria-pressed', 'true', { timeout: ESPERA })
  await mestre.getByRole('tab', { name: 'Aventura' }).click()
  const secaoDoEstado = mestre.getByRole('button', { name: 'Estado do mundo', exact: true })
  if ((await secaoDoEstado.getAttribute('aria-expanded')) !== 'true') await secaoDoEstado.click()
  await expect(mestre.getByRole('group', { name: 'Maré' }).getByRole('radio', { name: 'baixa' }), 'a ação do zero: a Maré virou baixa').toBeChecked({ timeout: ESPERA })

  // 5. O 2º, "Gás", com frase e tremor, mas segurado: zera sem frase e sem abalo novo.
  const tremoresAntes = await bia.getByText(TREMOR).count()
  await mestre.getByRole('button', { name: 'Cronômetro', exact: true }).click()
  await escreverCronometro(painel, '00:03', 'Gás', FRASE_SEGURADA)
  await painel.getByRole('switch', { name: 'Tremer a tela' }).click()
  await criar.click()
  const cartaoDoGas = painel.getByRole('region', { name: 'Cronômetro Gás' })
  await cartaoDoGas.getByRole('button', { name: 'Segurar', exact: true }).click()
  await expect(cartaoDoGas.getByRole('button', { name: 'Segurar', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await cartaoDoGas.getByRole('button', { name: 'Começar', exact: true }).click()
  await expect(bia.getByRole('timer', { name: 'Gás: acabou o tempo' }), 'o Gás zera na Bia').toBeVisible({ timeout: ESPERA })
  await expect(cartaoDoGas.getByText('Zerou: ações seguradas', { exact: true }), 'o mestre vê que segurou').toBeVisible({ timeout: ESPERA })
  await bia.waitForTimeout(1_500)
  await expect(bia.getByRole('alert').filter({ hasText: FRASE_SEGURADA }), 'segurado: nenhuma frase').toHaveCount(0)
  expect(await bia.getByText(TREMOR).count(), 'segurado: nenhum abalo novo').toBe(tremoresAntes)

  // A folha de contato numa imagem só, montada numa página à parte.
  const folha = await bia.context().newPage()
  await folha.setViewportSize({ width: 1240, height: 520 })
  const celulas = quadros
    .map((quadro, i) => `<figure><img src="data:image/png;base64,${quadro.imagem}"><figcaption>${i + 1} · ${(quadro.ms / 1000).toFixed(2)} s</figcaption></figure>`)
    .join('')
  await folha.setContent(
    `<style>body{margin:0;background:#3a3f37;font:13px system-ui;color:#eee}main{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;padding:12px}figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:4px;background:#2a2d28;padding:8px;border-radius:6px}img{max-width:100%}</style><main>${celulas}</main>`,
  )
  await folha.screenshot({ path: join(PROVAS, 'folha-de-contato.png'), fullPage: true })

  // O som do tique, medido (medir não é ouvir: o .wav vai junto para ouvir).
  const exigir = createRequire(import.meta.url)
  const medidas = exigir('../../scripts/som/medidas.cjs') as {
    medirTudo: (canais: Float32Array[], taxa: number) => { picoDbfs: number; picoVerdadeiroDbtp: number; lufsIntegrado: number; cortes: number; cliques: unknown[] }
    wav16: (canais: Float32Array[], taxa: number) => Uint8Array
  } // as: o require de um .cjs volta sem tipo; é o mesmo formato que estatuas-no-mapa-deslize.spec.ts usa
  const canais = [Float32Array.from(await renderizarTiques(bia))]
  const som = medidas.medirTudo(canais, TAXA_DO_SOM)
  writeFileSync(join(PROVAS, 'tique.wav'), medidas.wav16(canais, TAXA_DO_SOM))
  writeFileSync(join(PROVAS, 'tique-medidas.json'), `${JSON.stringify({ ...som, volume: 0.5, tiques: 10 }, null, 2)}\n`)
  writeFileSync(join(PROVAS, 'desempenho.json'), `${JSON.stringify({ ...medida, quando: new Date().toISOString(), tela: '1280x800, jogadora' }, null, 2)}\n`)
  console.log(`[cronometro] p95 ${medida.p95.toFixed(1)} ms em ${medida.quadros} quadros; maior tarefa longa ${medida.maiorLonga.toFixed(0)} ms; tique ${som.lufsIntegrado} LUFS, pico ${som.picoVerdadeiroDbtp} dBTP, ${som.cliques.length} clique(s)`)
  expect(medida.p95, 'p95 do quadro na tela da Bia durante a contagem').toBeLessThanOrEqual(17)
  expect(medida.maiorLonga, 'nenhuma tarefa longa de 200 ms ou mais').toBeLessThan(200)
  expect(som.picoVerdadeiroDbtp, 'tique: pico verdadeiro').toBeLessThanOrEqual(-1)
  expect(som.cortes, 'tique: amostras cortadas').toBe(0)
  expect(som.cliques, 'tique: cliques').toEqual([])
})
