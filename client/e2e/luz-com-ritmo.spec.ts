// A LUZ COM RITMO (0.6.41, docs/planos/imersao/C1-ATMOSFERA.md): o mestre escolhe no painel da luz como ela bate, e a
// jogadora vê a mesma luz bater. SÓ cliques e teclas (a LAN de mentira, helpers/lanDeMentira.ts).
//
// O QUE PROVA, pela claridade do chão ao lado da luz, lida várias vezes nas duas telas:
//   1. De dia, "Sirene": o claro sobe e desce nas duas; "Parada" para; o desfazer devolve a sirene.
//   2. Os ajustes (velocidade, brilho mínimo, "Bate junto") entram pelo teclado e pelo mouse, e o arrasto do mínimo é UM passo do desfazer.
//   3. À noite, "Pulsa": o mapa de luz sobe e desce nas duas telas.
//   4. Três sirenes rápidas, só escolhidas no painel: acendem no mesmo instante, com no máximo 2 claros por segundo na jogadora.
//   5. Vinte luzes batendo à noite: 95% dos quadros em até 20 ms no mestre e na jogadora, e nenhuma tarefa de 200 ms.
//
// COMO RODAR: npx playwright test e2e/luz-com-ritmo.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): RITMO_PROVAS=<pasta fora do repositório>
// Sem `node:path` (o e2e não tem @types/node): o caminho das provas vai montado à mão, `pasta/nome.json`.
import { writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { sala } from '../src/lib/__fixtures__/hazardTower'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { Light, MapData, Token } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { coresNoChao, corNoChao, fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const LARA = 'Lara'
const TELA = { width: 1366, height: 768 }
const PROVAS = process.env.RITMO_PROVAS ?? ''
const ASSENTAR_MS = 1500
const ALARME = { x: 650, y: 200 }
/** O chão ao lado da luz, fora do marcador dela. */
const CHAO = { x: 700, y: 260 }
const QUADRO_P95_MAX_MS = 20
/** As duas sirenes a mais da parte 4, longe do chão que as outras partes leem e dentro das 7 casas que a Lara enxerga à noite, e o chão ao lado de cada uma das três. */
const OUTRAS = [{ x: 250, y: 80 }, { x: 350, y: 340 }]
const CHAO_DAS_TRES = [CHAO, { x: 300, y: 110 }, { x: 400, y: 300 }]
const CLAROS_POR_SEGUNDO_MAX = 2

const lara: Token = { id: 'lara', characterId: null, name: LARA, x: 500, y: 200, size: 1, image: null, color: '#e0c060' }

function luz(id: string, x: number, y: number, extra: Partial<Light> = {}): Light {
  return { id, x, y, radius: 225, color: '#ff4030', intensity: 1, ...extra }
}

function mapa(chave: string, lights: Light[]): MapData {
  return {
    ...createEmptyMap(chave, chave, 20, 8, 50),
    externa: true,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 500, cy: 200, w: 1000, h: 400 }, op: 'add', modifiers: {} }],
    // Chão de pedra: nem o creme do dia, que engole o vermelho, nem um chão quase preto, que não devolve luz nenhuma.
    regions: [sala('galeria', 0, 1000, { fillColor: '#8b8782' })],
    tokens: [lara],
    lights,
  }
}

function disco(chave: string, lights: Light[]): Record<string, string> {
  const pasta = `C:/appdata/maps/${chave}`
  const aventura = { version: 1, id: `adv_${chave}`, name: chave, startSceneId: 'cena', scenes: [{ id: 'cena', name: chave, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa(chave, lights)),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

const foto = (page: Page, nome: string): Promise<void> => fotoEm(PROVAS, page, nome)

/** O vermelho do chão ao lado da luz, lido por `ms`: `[tempo, vermelho]`. */
async function vermelhoNoTempo(page: Page, ms: number): Promise<[number, number][]> {
  const lidos: [number, number][] = []
  const inicio = Date.now()
  while (Date.now() - inicio < ms) {
    const [vermelho] = await corNoChao(page, CHAO.x, CHAO.y)
    lidos.push([Date.now() - inicio, vermelho])
  }
  return lidos
}

/** Cada leitura: o instante e a claridade de cada chão, de 0 (o mais escuro que ele ficou) a 1 (o mais claro). */
async function trioNoTempo(page: Page, ms: number): Promise<{ t: number; claros: number[] }[]> {
  const lidos: { t: number; claros: number[] }[] = []
  const inicio = Date.now()
  while (Date.now() - inicio < ms) lidos.push({ t: Date.now() - inicio, claros: (await coresNoChao(page, CHAO_DAS_TRES)).map(([vermelho]) => vermelho) })
  const faixa = CHAO_DAS_TRES.map((_, i) => {
    const deste = lidos.map(({ claros }) => claros[i] ?? 0)
    return { min: Math.min(...deste), max: Math.max(...deste) }
  })
  expect(faixa.map(({ min, max }) => Math.round(max - min)).filter((quanto) => quanto > 5), `cada uma das três bate: ${JSON.stringify(faixa)}`).toHaveLength(CHAO_DAS_TRES.length)
  return lidos.map(({ t, claros }) => ({ t, claros: claros.map((claro, i) => (claro - (faixa[i]?.min ?? 0)) / ((faixa[i]?.max ?? 1) - (faixa[i]?.min ?? 0))) }))
}

type Lidos = { t: number; claros: number[] }[]

/**
 * Quanto a tela separa: uma leitura (o print dos três chãos) leva de 75 a 160 ms, conforme a máquina. Uma rampa de
 * sirene pega no meio (0,57) cai na leitura seguinte à da falha que escureceu no mesmo instante. Esta é a única folga
 * da conta; a prova fina, de 4 em 4 ms, é o teste de regra (`lib/ritmoDaLuz.test.ts`).
 */
function umaLeitura(lidos: Lidos): number {
  const passos = lidos.slice(1).map(({ t }, i) => t - (lidos[i]?.t ?? 0)).sort((a, b) => a - b)
  return passos[Math.floor(passos.length / 2)] ?? 100
}

/** Os clarões que a jogadora viu: um dos chãos passa do meio da descida dele. Quedas em leituras vizinhas são um clarão só. */
function clarosVistos(lidos: Lidos): { quedas: number[]; folga: number } {
  const folga = Math.round(umaLeitura(lidos) * 1.5)
  const quedas: number[] = []
  lidos.forEach(({ t, claros }, i) => {
    const antes = lidos[i - 1]
    if (antes === undefined) return
    const caiu = claros.some((claro, k) => (antes.claros[k] ?? 0) >= 0.5 && claro < 0.5)
    const ultima = quedas.at(-1)
    if (caiu && (ultima === undefined || t - ultima > folga)) quedas.push(t)
  })
  return { quedas, folga }
}

/** Em qualquer segundo, no máximo `CLAROS_POR_SEGUNDO_MAX`: entre um clarão e o segundo depois dele passa 1 s, sem folga de meia volta. */
function ateDoisPorSegundo({ quedas, folga }: { quedas: number[]; folga: number }, oQue: string): void {
  expect(quedas.length, `${oQue}: a jogadora viu os clarões`).toBeGreaterThan(2)
  for (let q = CLAROS_POR_SEGUNDO_MAX; q < quedas.length; q += 1) {
    expect((quedas[q] ?? 0) - (quedas[q - CLAROS_POR_SEGUNDO_MAX] ?? 0), `${oQue} (folga de uma leitura e meia, ${folga} ms): ${JSON.stringify(quedas)}`).toBeGreaterThanOrEqual(1000 - folga)
  }
}

/** Quanto ele sobe e desce. */
async function oscilacao(page: Page, ms: number): Promise<number> {
  const claros = (await vermelhoNoTempo(page, ms)).map(([, vermelho]) => vermelho)
  return Math.max(...claros) - Math.min(...claros)
}

async function periodo(mestre: Page, nome: 'Dia' | 'Noite'): Promise<void> {
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.locator('#lb-rail-panel-room').getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: nome }).click()
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(ASSENTAR_MS)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o ritmo escolhido no painel da luz bate igual no mestre e na jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const CHAVE = 'TESTE-CLAUDE Luz com ritmo'
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(CHAVE, [luz('alarme', ALARME.x, ALARME.y), ...OUTRAS.map(({ x, y }, i) => luz(`outra-${i}`, x, y, { radius: 100 }))]), aventura: CHAVE, codigo: 'RITMO1', guardaAsGravacoes: false })
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 10_000 })
  await mestreAtribui(mestre, LARA, LARA)
  await periodo(mestre, 'Dia')

  const noMapa = await naTela(mestre, ALARME.x, ALARME.y)
  await mestre.mouse.click(noMapa.x, noMapa.y)
  const ritmo = mestre.getByRole('radiogroup', { name: 'Ritmo', exact: true })
  const escolher = (nome: string): Promise<void> => ritmo.getByRole('radio', { name: nome }).click()
  const marcado = (nome: string): Promise<void> => expect(ritmo.getByRole('radio', { name: nome })).toHaveAttribute('aria-checked', 'true')

  // 1. De dia: a sirene bate nas duas telas, "Parada" para, e o desfazer devolve a sirene.
  await marcado('Parada')
  expect(await oscilacao(mestre, 1500), 'sem ritmo a luz fica parada').toBeLessThan(3)
  await escolher('Sirene')
  await mestre.waitForTimeout(ASSENTAR_MS)
  // Quatro fotos em pouco mais de uma volta: um instante só podia cair com ela apagada.
  for (const n of [1, 2, 3, 4]) {
    await foto(mestre, `1-mestre-sirene-de-dia-${n}`)
    await foto(tela, `1-jogadora-sirene-de-dia-${n}`)
  }
  expect(await oscilacao(mestre, 2500), 'a sirene bate no mestre, de dia').toBeGreaterThan(8)
  expect(await oscilacao(tela, 2500), 'a sirene bate na jogadora, de dia').toBeGreaterThan(8)
  await escolher('Parada')
  await mestre.waitForTimeout(ASSENTAR_MS)
  expect(await oscilacao(tela, 1500), 'parada outra vez na jogadora').toBeLessThan(3)
  await mestre.getByRole('button', { name: /^Desfazer/ }).click()
  await marcado('Sirene')

  // 2. Os ajustes, e o arrasto do brilho mínimo como um passo só do desfazer.
  await mestre.getByRole('radiogroup', { name: 'Velocidade' }).getByRole('radio', { name: 'Lenta' }).click()
  const junto = mestre.getByLabel('Bate junto com as outras')
  await expect(junto, 'a sirene nasce batendo junto').toBeChecked()
  await mestre.getByText('Bate junto com as outras').click()
  await expect(junto, 'e o mestre pode soltar').not.toBeChecked()
  const minimo = mestre.getByLabel('Brilho mínimo', { exact: true })
  const deAntes = await minimo.inputValue()
  await minimo.focus()
  for (let i = 0; i < 6; i += 1) await mestre.keyboard.press('ArrowRight')
  await expect(minimo).not.toHaveValue(deAntes)
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '2-mestre-ajustes')
  await mestre.getByRole('button', { name: /^Desfazer/ }).click()
  await expect(minimo, 'um desfazer volta o arrasto inteiro').toHaveValue(deAntes)
  await expect(junto).not.toBeChecked()

  // O "?" do Ritmo aparece em todos, e cada um conta o que faz.
  for (const [nome, frase] of [['Crepita', 'como fogo'], ['Pulsa', 'Sobe e desce'], ['Falha', 'lâmpada velha'], ['Sirene', 'como alarme']] as const) {
    await escolher(nome)
    await expect(ritmo).toHaveAccessibleDescription(new RegExp(frase))
    await expect(minimo, `${nome} tem brilho mínimo`).toBeVisible()
    await foto(mestre, `6-mestre-painel-${nome.toLowerCase()}`)
  }

  // 3. À noite, o pulso: oito quadros de uma volta inteira, nas duas telas.
  await escolher('Pulsa')
  await periodo(mestre, 'Noite')
  expect(await oscilacao(mestre, 4500), 'o pulso bate no mestre, à noite').toBeGreaterThan(10)
  expect(await oscilacao(tela, 4500), 'o pulso bate na jogadora, à noite').toBeGreaterThan(10)
  if (PROVAS !== '') {
    for (let i = 1; i <= 8; i += 1) {
      await Promise.all([foto(mestre, `3-mestre-pulso-${i}`), foto(tela, `3-jogadora-pulso-${i}`)])
      await mestre.waitForTimeout(350)
    }
    // O gráfico de cada ritmo na tela da jogadora, com os ajustes de fábrica dele.
    const curvas: Record<string, [number, number][]> = {}
    for (const nome of ['Crepita', 'Pulsa', 'Sirene', 'Falha']) {
      await escolher('Parada')
      await escolher(nome)
      await mestre.waitForTimeout(ASSENTAR_MS)
      curvas[nome] = await vermelhoNoTempo(tela, 6000)
      await foto(mestre, `5-mestre-${nome.toLowerCase()}`)
    }
    writeFileSync(`${PROVAS}/curvas.json`, JSON.stringify(curvas))
  }

  // 4. Três sirenes rápidas, sem mexer em mais nada: o mesmo instante, e a soma delas não passa de 2 claros por segundo.
  for (const { x, y } of [ALARME, ...OUTRAS]) {
    const onde = await naTela(mestre, x, y)
    await mestre.mouse.click(onde.x, onde.y)
    await escolher('Parada')
    await escolher('Sirene')
    await mestre.getByRole('radiogroup', { name: 'Velocidade' }).getByRole('radio', { name: 'Rápida' }).click()
  }
  // O painel da jogadora tapa o lado esquerdo do mapa: com ele aberto, a conta lia o painel.
  await tela.getByRole('button', { name: 'Fechar painel' }).click()
  await expect(tela.getByRole('button', { name: 'Painel', exact: true })).toHaveAttribute('aria-expanded', 'false')
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '7-mestre-tres-sirenes')
  await foto(tela, '7-jogadora-tres-sirenes')
  const trio = await trioNoTempo(tela, 6000)
  if (PROVAS !== '') writeFileSync(`${PROVAS}/trio.json`, JSON.stringify(trio))
  const juntas = trio.filter(({ claros }) => Math.max(...claros) - Math.min(...claros) < 0.35).length
  expect(juntas / trio.length, 'as três acendem e apagam no mesmo instante').toBeGreaterThan(0.95)
  ateDoisPorSegundo(clarosVistos(trio), 'três sirenes rápidas')

  // 5. Três lâmpadas que falham, rápidas, sem mexer em mais nada: a falha nasce batendo junto.
  for (const { x, y } of [ALARME, ...OUTRAS]) {
    const onde = await naTela(mestre, x, y)
    await mestre.mouse.click(onde.x, onde.y)
    await escolher('Parada')
    await escolher('Falha')
    await mestre.getByRole('radiogroup', { name: 'Velocidade' }).getByRole('radio', { name: 'Rápida' }).click()
  }
  await expect(mestre.getByLabel('Bate junto com as outras'), 'a falha nasce batendo junto').toBeChecked()
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '8-mestre-tres-falhas')
  const falhas = await trioNoTempo(tela, 8000)
  if (PROVAS !== '') writeFileSync(`${PROVAS}/falhas.json`, JSON.stringify(falhas))
  ateDoisPorSegundo(clarosVistos(falhas), 'três falhas rápidas')

  // 6. A primeira vira sirene rápida; as duas falhas ficam. Ritmos diferentes que batem junto escurecem nas mesmas batidas.
  const primeira = await naTela(mestre, ALARME.x, ALARME.y)
  await mestre.mouse.click(primeira.x, primeira.y)
  await escolher('Parada')
  await escolher('Sirene')
  const rapida = mestre.getByRole('radiogroup', { name: 'Velocidade' }).getByRole('radio', { name: 'Rápida' })
  await rapida.click()
  // O escolhido segue dourado com o mouse em cima, e a dica do "Bate junto" abre ao parar nela.
  const fundo = () => rapida.evaluate((botao) => getComputedStyle(botao).backgroundColor)
  await mestre.mouse.move(5, 5)
  await mestre.waitForTimeout(400)
  const semMouse = await fundo()
  await rapida.hover()
  await mestre.waitForTimeout(400)
  expect(await fundo(), 'o escolhido não muda de cor com o mouse em cima').toBe(semMouse)
  await foto(mestre, '9-mestre-escolhido-com-o-mouse-em-cima')
  await mestre.getByText('Bate junto com as outras', { exact: true }).hover()
  await expect(mestre.getByText(/^Escurece nos mesmos instantes/), 'a dica do "Bate junto" avisa').toBeVisible()
  await mestre.waitForTimeout(400)
  await foto(mestre, '9-mestre-dica-do-bate-junto')
  await mestre.mouse.move(5, 5)
  await mestre.waitForTimeout(ASSENTAR_MS)
  const mistura = await trioNoTempo(tela, 8000)
  if (PROVAS !== '') writeFileSync(`${PROVAS}/mistura.json`, JSON.stringify(mistura))
  ateDoisPorSegundo(clarosVistos(mistura), 'uma sirene e duas falhas, rápidas')
})

test('vinte luzes batendo à noite não pesam no mestre nem na jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const CHAVE = 'TESTE-CLAUDE Vinte luzes'
  const tipos = ['pulsa', 'sirene', 'falha', 'crepita'] as const
  const vinte = Array.from({ length: 20 }, (_, i) => luz(`l${i}`, 100 + (i % 5) * 200, 50 + Math.floor(i / 5) * 100, { radius: 150, ritmo: { tipo: tipos[i % 4] ?? 'pulsa', velocidade: 'rapida' } }))
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(CHAVE, vinte), aventura: CHAVE, codigo: 'RITMO2', guardaAsGravacoes: false })
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 10_000 })
  await mestreAtribui(mestre, LARA, LARA)
  await periodo(mestre, 'Noite')
  await foto(mestre, '4-mestre-vinte-luzes')
  await foto(tela, '4-jogadora-vinte-luzes')
  for (const [quem, page] of [['mestre', mestre], ['jogadora', tela]] as const) {
    await page.bringToFront()
    await page.waitForTimeout(ASSENTAR_MS)
    const medida = await medir(page, `vinte luzes, ${quem}`, () => page.waitForTimeout(8000))
    expect(medida.frameP95Ms, `${quem}: 95% dos quadros`).toBeLessThanOrEqual(QUADRO_P95_MAX_MS)
    expect(medida.longtaskMaxMs, `${quem}: nenhuma travada`).toBeLessThan(TAREFA_LONGA_MS)
  }
})
