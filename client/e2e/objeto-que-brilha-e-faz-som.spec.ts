// O OBJETO QUE BRILHA E FAZ SOM (0.6.41, docs/planos/imersao/C1-ATMOSFERA.md): o mestre vira um baú em alarme num clique, e
// a jogadora vê o vermelho pulsar e ouve o alarme perto da ficha dela. SÓ cliques, teclas e arrasto (a LAN de mentira).
//
// O QUE PROVA, pela cor do chão e pelo volume que sai das duas páginas (helpers/volumeDaPagina.ts):
//   1. "Virar alarme": o chão ao lado pulsa em vermelho nas duas telas, e as duas ouvem.
//   2. A ficha dela longe ouve bem mais baixo do que perto; longe demais, nada.
//   3. "Faz som" desligado cala as duas e o brilho segue; o desfazer devolve o som.
//   4. Trocar o som, "Ouvir", "De vez em quando" e o volume: o arrasto é UM passo do desfazer.
//   5. Vinte objetos brilhando e tocando num mapa grande, à noite, com a roda mexendo no zoom: 95% dos quadros em até
//      20 ms e nenhuma tarefa de 200 ms, nas duas telas.
//   De dia, o próprio baú fica vermelho no pico ("Tinge o objeto") e volta à cor dele no vale.
//
// COMO RODAR: npx playwright test e2e/objeto-que-brilha-e-faz-som.spec.ts --workers=1 --trace=off --reporter=line
// Fotos (só layout, dados inventados): OBJETO_PROVAS=<pasta fora do repositório>
import { expect, test, type Page } from '@playwright/test'
import { sala } from '../src/lib/__fixtures__/hazardTower'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop, Token } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { corNoChao, fotoEm, naTela } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'
import { medirOVolume, volumeDaPagina } from './helpers/volumeDaPagina'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const LARA = 'Lara'
const TELA = { width: 1366, height: 768 }
const PROVAS = process.env.OBJETO_PROVAS ?? ''
const ASSENTAR_MS = 1500
const OUVIR_MS = 2500
const BAU = { x: 525, y: 175 }
/** O chão ao lado do baú, fora do desenho dele. */
const CHAO = { x: 575, y: 225 }
const PERTO = { x: 425, y: 175 }
/** Sete casas do baú, e depois dezesseis (o alarme alcança dez). */
const LONGE = { x: 875, y: 175 }
const LONGE_DEMAIS = { x: 1325, y: 175 }
/** Abaixo disto a página está calada. */
const SILENCIO = 0.0005
const QUADRO_P95_MAX_MS = 20

const lara: Token = { id: 'lara', characterId: null, name: LARA, ...PERTO, size: 1, image: null, color: '#e0c060' }
const bau = (id: string, x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, src: '', x, y, width: 50, height: 50, linkedMapPath: null, mobilia: 'bau', ...extra })

function disco(chave: string, props: Prop[], casas = { largura: 30, altura: 8 }, ficha: Token = lara): Record<string, string> {
  const pasta = `C:/appdata/maps/${chave}`
  const largura = casas.largura * 50
  const altura = casas.altura * 50
  const mapa: MapData = {
    ...createEmptyMap(chave, chave, casas.largura, casas.altura, 50),
    externa: true,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura, h: altura }, op: 'add', modifiers: {} }],
    regions: casas.altura === 8 ? [sala('galeria', 0, largura, { fillColor: '#8b8782' })] : [],
    tokens: [ficha],
    props,
  }
  const aventura = { version: 1, id: `adv_${chave}`, name: chave, startSceneId: 'cena', scenes: [{ id: 'cena', name: chave, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

const foto = (page: Page, nome: string): Promise<void> => fotoEm(PROVAS, page, nome)

/** Quanto o vermelho passa do verde no chão ao lado do baú, do instante mais apagado ao mais aceso. */
async function vermelhoAoLado(page: Page, ms: number): Promise<{ min: number; max: number }> {
  const lidos: number[] = []
  const inicio = Date.now()
  while (Date.now() - inicio < ms) {
    const [vermelho, verde] = await corNoChao(page, CHAO.x, CHAO.y)
    lidos.push(vermelho - verde)
  }
  return { min: Math.min(...lidos), max: Math.max(...lidos) }
}

/** Quanto o vermelho passa do verde no meio do próprio baú, do instante mais apagado ao mais aceso. */
async function vermelhoNoBau(page: Page, ms: number): Promise<{ min: number; max: number }> {
  const lidos: number[] = []
  const inicio = Date.now()
  while (Date.now() - inicio < ms) {
    const [vermelho, verde] = await corNoChao(page, BAU.x, BAU.y)
    lidos.push(vermelho - verde)
  }
  return { min: Math.min(...lidos), max: Math.max(...lidos) }
}

async function periodo(mestre: Page, nome: 'Dia' | 'Noite'): Promise<void> {
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.locator('#lb-rail-panel-room').getByRole('radiogroup', { name: 'Período' }).getByRole('radio', { name: nome }).click()
  await esconderColunaDireita(mestre)
  await mestre.waitForTimeout(ASSENTAR_MS)
}

/** O painel dela tapa o lado esquerdo do mapa: com ele aberto, a conta de cor lia o painel. */
async function fecharOPainel(tela: Page): Promise<void> {
  await tela.getByRole('button', { name: 'Fechar painel' }).click()
  await expect(tela.getByRole('button', { name: 'Painel', exact: true })).toHaveAttribute('aria-expanded', 'false')
}

/** O mestre arrasta a ficha dela de um ponto ao outro do mapa. */
async function levarALara(mestre: Page, de: { x: number; y: number }, ate: { x: number; y: number }): Promise<void> {
  const a = await naTela(mestre, de.x, de.y)
  const b = await naTela(mestre, ate.x, ate.y)
  await mestre.mouse.move(a.x, a.y)
  await mestre.mouse.down()
  await mestre.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 8 })
  await mestre.mouse.move(b.x, b.y, { steps: 8 })
  await mestre.mouse.up()
  await mestre.waitForTimeout(ASSENTAR_MS)
}

async function clicarNoMapa(mestre: Page, ponto: { x: number; y: number }): Promise<void> {
  const onde = await naTela(mestre, ponto.x, ponto.y)
  await mestre.mouse.click(onde.x, onde.y)
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre vira um baú em alarme, e a jogadora vê pulsar e ouve perto da ficha dela', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  await medirOVolume(mestre)
  const CHAVE = 'TESTE-CLAUDE Objeto com som'
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(CHAVE, [bau('bau', BAU.x, BAU.y)]), aventura: CHAVE, codigo: 'ALARM1', guardaAsGravacoes: false })
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 10_000, antesDeAbrir: medirOVolume })
  await mestreAtribui(mestre, LARA, LARA)
  await fecharOPainel(tela)
  await periodo(mestre, 'Dia')

  // 1. Um clique: pulsa em vermelho e toca, nas duas telas.
  expect(await volumeDaPagina(tela, 1000), 'antes, silêncio').toBeLessThan(SILENCIO)
  await clicarNoMapa(mestre, BAU)
  await mestre.getByRole('button', { name: /^Brilho e som/ }).click()
  const virar = mestre.getByRole('button', { name: 'Virar alarme' })
  await virar.scrollIntoViewIfNeeded()
  // A cor do próprio baú antes: a régua do "ficou vermelho".
  const bauAntes = { mestre: await vermelhoNoBau(mestre, 600), jogadora: await vermelhoNoBau(tela, 600) }
  await foto(mestre, '1-mestre-antes-com-o-botao')
  await foto(tela, '1-jogadora-antes')
  await virar.click()
  await mestre.getByText('Tinge o objeto', { exact: true }).scrollIntoViewIfNeeded()
  await mestre.waitForTimeout(ASSENTAR_MS)
  await foto(mestre, '2-mestre-depois-do-botao')
  for (let n = 1; n <= 8; n += 1) {
    await Promise.all([foto(mestre, `2-mestre-alarme-de-dia-${n}`), foto(tela, `2-jogadora-alarme-de-dia-${n}`)])
    await mestre.waitForTimeout(220)
  }
  for (const [quem, page] of [['mestre', mestre], ['jogadora', tela]] as const) {
    const { min, max } = await vermelhoAoLado(page, 3000)
    expect(max, `${quem}: o chão fica vermelho`).toBeGreaterThan(40)
    expect(max - min, `${quem}: e pulsa`).toBeGreaterThan(30)
    // De dia, o próprio baú fica vermelho no pico e volta à cor dele no vale.
    const bau = await vermelhoNoBau(page, 3000)
    expect(bau.max, `${quem}: o baú fica vermelho no pico (antes ${JSON.stringify(bauAntes[quem])}, agora ${JSON.stringify(bau)})`).toBeGreaterThan(bauAntes[quem].max + 60)
    expect(bau.min, `${quem}: e volta à cor dele no vale`).toBeLessThan(bauAntes[quem].max + 15)
  }
  const perto = await volumeDaPagina(tela, OUVIR_MS)
  expect(perto, 'a jogadora ouve o alarme').toBeGreaterThan(SILENCIO * 4)
  expect(await volumeDaPagina(mestre, OUVIR_MS), 'o mestre também').toBeGreaterThan(SILENCIO * 4)

  // 2. Perto e longe, pela ficha dela.
  await levarALara(mestre, PERTO, LONGE)
  const longe = await volumeDaPagina(tela, OUVIR_MS)
  expect(longe, 'a sete casas ainda ouve').toBeGreaterThan(SILENCIO)
  expect(longe, 'bem mais baixo do que perto').toBeLessThan(perto * 0.6)
  await levarALara(mestre, LONGE, LONGE_DEMAIS)
  expect(await volumeDaPagina(tela, 1500), 'fora do alcance, nada').toBeLessThan(SILENCIO)
  await levarALara(mestre, LONGE_DEMAIS, PERTO)

  // 3. Só o som desliga; o desfazer devolve.
  await clicarNoMapa(mestre, BAU)
  const fazSom = mestre.getByLabel('Faz som')
  await mestre.getByText('Faz som', { exact: true }).click()
  await expect(fazSom).not.toBeChecked()
  await mestre.waitForTimeout(ASSENTAR_MS)
  expect(await volumeDaPagina(tela, 1500), 'calada na jogadora').toBeLessThan(SILENCIO)
  expect(await volumeDaPagina(mestre, 1500), 'calada no mestre').toBeLessThan(SILENCIO)
  expect((await vermelhoAoLado(tela, 2500)).max, 'o brilho segue').toBeGreaterThan(12)
  await mestre.getByRole('button', { name: /^Desfazer/ }).click()
  await expect(fazSom).toBeChecked()

  // 4. Outro som, a amostra, o intervalo e o volume por teclado num passo só do desfazer.
  await mestre.getByLabel('Qual som').selectOption({ label: 'Goteira' })
  await mestre.getByRole('button', { name: 'Ouvir', exact: true }).click()
  await expect(mestre.getByRole('button', { name: 'Parar', exact: true })).toBeVisible()
  await expect(mestre.getByRole('button', { name: 'Ouvir', exact: true }), 'a amostra acaba sozinha').toBeVisible({ timeout: 8000 })
  await mestre.getByRole('radio', { name: 'De vez em quando' }).click()
  await expect(mestre.getByLabel('De (segundos)')).toBeVisible()
  await foto(mestre, '3-mestre-goteira-de-vez-em-quando')
  await mestre.getByRole('radio', { name: 'Sem parar' }).click()
  // A coluna da direita tem outros dois "Volume" (sons da mesa): o deste objeto mora na seção dele.
  const volume = mestre.locator('.lb-brilho-e-som').getByLabel('Volume', { exact: true })
  const deAntes = await volume.inputValue()
  await volume.focus()
  for (let i = 0; i < 5; i += 1) await mestre.keyboard.press('ArrowLeft')
  await expect(volume).not.toHaveValue(deAntes)
  await mestre.getByRole('button', { name: /^Desfazer/ }).click()
  await expect(volume, 'um desfazer volta o arrasto inteiro').toHaveValue(deAntes)
  await mestre.waitForTimeout(ASSENTAR_MS)
  expect(await volumeDaPagina(tela, OUVIR_MS), 'a jogadora ouve a goteira').toBeGreaterThan(SILENCIO)

  // À noite, o brilho é luz de verdade.
  await periodo(mestre, 'Noite')
  for (let i = 1; i <= 4; i += 1) {
    await Promise.all([foto(mestre, `4-mestre-noite-${i}`), foto(tela, `4-jogadora-noite-${i}`)])
    await mestre.waitForTimeout(350)
  }
  expect((await vermelhoAoLado(tela, 3000)).max, 'à noite o vermelho ilumina').toBeGreaterThan(20)
})

test('vinte objetos brilhando e tocando num mapa grande, à noite, não pesam no mestre nem na jogadora', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  await mestre.setViewportSize(TELA)
  const sons = ['alarme', 'sirene', 'maquina', 'goteira', 'fogo', 'relogio'] as const
  // Um mapa de 80 por 50 casas, com 20 objetos espalhados (5 por 4) e a Lara no meio deles.
  const vinte = Array.from({ length: 20 }, (_, i) =>
    bau(`b${i}`, 1300 + (i % 5) * 350, 800 + Math.floor(i / 5) * 300, {
      brilho: { cor: '#ff3b30', alcance: 4, forca: 1, ritmo: { tipo: 'pulsa', velocidade: 'rapida', minimo: 0 }, tinge: 0.8 },
      som: { fonte: `pronto:${sons[i % sons.length] ?? 'alarme'}`, volume: 0.7, alcance: 20 },
    }),
  )
  const CHAVE = 'TESTE-CLAUDE Vinte objetos'
  const noMeio: Token = { ...lara, x: 2000, y: 1250 }
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(CHAVE, vinte, { largura: 80, altura: 50 }, noMeio), aventura: CHAVE, codigo: 'ALARM2', guardaAsGravacoes: false })
  const tela = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-lara', nome: LARA, viewport: TELA, espera: 10_000 })
  await mestreAtribui(mestre, LARA, LARA)
  await fecharOPainel(tela)
  await periodo(mestre, 'Noite')
  await foto(mestre, '5-mestre-vinte')
  await foto(tela, '5-jogadora-vinte')
  for (const [quem, page] of [['mestre', mestre], ['jogadora', tela]] as const) {
    await page.bringToFront()
    await page.waitForTimeout(ASSENTAR_MS)
    // O passeio: a roda aproxima e afasta o mapa enquanto tudo pulsa e toca.
    const box = await page.locator('canvas').first().boundingBox()
    if (box !== null) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const medida = await medir(page, `vinte objetos, ${quem}`, async () => {
      for (let i = 0; i < 8; i += 1) {
        await page.mouse.wheel(0, i % 2 === 0 ? 240 : -240)
        await page.waitForTimeout(1000)
      }
    })
    expect(medida.frameP95Ms, `${quem}: 95% dos quadros`).toBeLessThanOrEqual(QUADRO_P95_MAX_MS)
    expect(medida.longtaskMaxMs, `${quem}: nenhuma travada`).toBeLessThan(TAREFA_LONGA_MS)
  }
})
