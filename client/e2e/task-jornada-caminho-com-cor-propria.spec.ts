// JORNADA: "quero um caminho de terra e outro de pedra, cada um com a SUA
// cor, sem repintar o mapa inteiro".
//
// COMO SE FAZ DESDE 12/11/2026 (251ac3d69, decisão do mestre): a ferramenta
// "Caminho" saiu da barra e virou FORMA do Chão. A pessoa pega o Chão, escolhe
// a forma "Caminho" na setinha e, na seção "Terreno" da página Ficha, o
// MATERIAL daquele caminho (Terra batida, Calçamento...) antes de traçar. O
// material é a cor e a textura do caminho; o campo de cor da ferramenta antiga
// não existe mais. Caminhos de blocos com cor livre, por camada, são do teste 4
// de `task-jornada-pincel-balde-caminhos.spec.ts`.
//
// O CONTRATO QUE ESTA JORNADA COBRA:
//   1. existe um "Caminho" que a pessoa escolhe pelo nome na setinha do Chão;
//   2. com ele ativo, o painel oferece o material DAQUELE caminho antes do
//      primeiro ponto;
//   3. traçado ponto a ponto, o caminho aparece na tela na cor do material;
//   4. o segundo caminho, de outro material, aparece ao mesmo tempo, na cor
//      DELE, sem repintar o primeiro nem o fundo do mapa.
//
// COMO ELA PROVA. Régua de pixel na foto da página: o PNG é decodificado pelo
// próprio navegador e a cor lida é a que o olho vê, na MÉDIA de um quadrado
// (o material tem grão: um pixel só cairia numa junta de pedra). A store nunca
// é lida nem escrita — nem para montar o mapa (ele nasce pelo menu, com
// clique), nem para conferir. Todo gesto é ponteiro de verdade, com pausa
// antes de soltar.
//
// CONTROLE POSITIVO (teste 1): o editor abre pelo menu, a barra tem as
// ferramentas de desenho e a régua lê o fundo do mapa novo (#2b2b2b) no ponto
// onde os caminhos vão passar. Sem isso, um vermelho lá embaixo poderia ser
// só régua quebrada ou editor que não abriu.
import { test, expect, type Page } from '@playwright/test'
import { enterEditor } from './helpers/enterEditor'
import { canvasDoMapa } from './helpers/canvasDoMapa'

/** Fundo do mapa novo — `lib/mapFactory.ts` (`background.src`). */
const COR_DO_FUNDO = { r: 0x2b, g: 0x2b, b: 0x2b }
/** O material que a pessoa escolhe para cada caminho, e a cor média dele no mapa (`MATERIAIS_DO_CHAO`, lib/terrenoDoChao.ts). */
const TERRA = { nome: 'Terra batida', cor: { r: 0x97, g: 0x7b, b: 0x55 } }
const AREIA = { nome: 'Areia', cor: { r: 0xcf, g: 0xbb, b: 0x82 } }
// (Areia, e não Calçamento: o calçamento é quase do tom do fundo do mapa, e a régua não separaria um do outro.)
/** Folga por canal entre a cor esperada e a média lida na tela (grão do material, linha da grade). */
const TOLERANCIA = 10
/** Lado do quadrado da régua: cabe folgado na largura do caminho (2 casas de 64). */
const LADO_DA_REGUA = 48

/** O Pixi pinta no rAF seguinte: o redraw é síncrono, a PINTURA não. */
const PINTURA_MS = 300
/** Um humano não solta o botão no mesmo frame em que desceu. */
const PAUSA_ANTES_DE_SOLTAR_MS = 150

/** Pontos do caminho A e do caminho B, em px de tela relativos ao canvas (a 100% de zoom).
 *  À direita do livro do mestre (que cobre até x~330) e acima da dica da ferramenta e da barra. */
const CAMINHO_A = [
  { x: 420, y: 200 },
  { x: 620, y: 200 },
  { x: 820, y: 200 },
]
const CAMINHO_B = [
  { x: 420, y: 500 },
  { x: 620, y: 500 },
  { x: 820, y: 500 },
]
/** Onde a régua mede cada caminho e o fundo entre os dois. */
const MEIO_DO_A = { x: 520, y: 200 }
const FIM_DO_A = { x: 720, y: 200 }
const MEIO_DO_B = { x: 520, y: 500 }
const ENTRE_OS_DOIS = { x: 520, y: 350 }
/** Canto para onde o ponteiro sai antes de fotografar. */
const LONGE = { x: 1180, y: 120 }

interface Rgb {
  r: number
  g: number
  b: number
}

interface Ponto {
  x: number
  y: number
}

/** O que `page.screenshot()` devolve — sem @types/node no tsconfig dos e2e,
 *  o tipo do buffer vem da própria API do Playwright. */
type Foto = Awaited<ReturnType<Page['screenshot']>>

function comoTexto(cor: Rgb): string {
  return `rgb(${cor.r}, ${cor.g}, ${cor.b})`
}

function distancia(a: Rgb, b: Rgb): number {
  return Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b))
}

async function caixaDoCanvas(page: Page): Promise<{ x: number; y: number }> {
  const caixa = await canvasDoMapa(page).boundingBox()
  if (!caixa) throw new Error('canvas sem bounding box')
  return { x: caixa.x, y: caixa.y }
}

/**
 * Cor média do quadrado de `LADO_DA_REGUA` em volta do ponto, como está NA
 * TELA. Fotografa, decodifica o PNG com o decodificador do próprio navegador e
 * devolve o RGB. Só leitura: nenhum estado do app é tocado.
 */
async function corNaTela(page: Page, ponto: Ponto): Promise<Rgb> {
  const canvas = await caixaDoCanvas(page)
  const meio = LADO_DA_REGUA / 2
  const foto: Foto = await page.screenshot({
    clip: { x: Math.round(canvas.x + ponto.x - meio), y: Math.round(canvas.y + ponto.y - meio), width: LADO_DA_REGUA, height: LADO_DA_REGUA },
  })
  return page.evaluate(async (b64) => {
    const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob()
    const bitmap = await createImageBitmap(blob)
    const tela = document.createElement('canvas')
    tela.width = bitmap.width
    tela.height = bitmap.height
    const ctx = tela.getContext('2d')
    if (!ctx) throw new Error('sem contexto 2d para ler a foto')
    ctx.drawImage(bitmap, 0, 0)
    const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
    const soma = [0, 0, 0]
    for (let i = 0; i < data.length; i += 4) for (let canal = 0; canal < 3; canal += 1) soma[canal] += data[i + canal]
    const [r, g, b] = soma.map((s) => Math.round(s / (data.length / 4)))
    return { r, g, b }
  }, foto.toString('base64'))
}

/** Tira o ponteiro e qualquer rascunho da frente antes de medir. */
async function limparAVista(page: Page): Promise<void> {
  const canvas = await caixaDoCanvas(page)
  await page.keyboard.press('Escape')
  await page.mouse.move(canvas.x + LONGE.x, canvas.y + LONGE.y)
  await page.waitForTimeout(PINTURA_MS)
}

/** Clique de pessoa: desce, fica parado um instante, sobe. */
async function clicarComoPessoa(page: Page, ponto: Ponto): Promise<void> {
  const canvas = await caixaDoCanvas(page)
  await page.mouse.move(canvas.x + ponto.x, canvas.y + ponto.y)
  await page.mouse.down()
  await page.waitForTimeout(PAUSA_ANTES_DE_SOLTAR_MS)
  await page.mouse.up()
}

/** O Chão da barra, com a forma "Caminho" escolhida na setinha dele. */
async function pegarOCaminho(page: Page): Promise<void> {
  const barra = page.getByRole('toolbar', { name: 'Ferramentas do mapa' })
  await barra.getByRole('button', { name: 'Chão', exact: true }).click()
  await barra.getByRole('button', { name: 'Opções de Chão', exact: true }).click()
  const opcoes = page.getByRole('group', { name: 'Opções de Chão' })
  await opcoes.getByRole('radio', { name: 'Caminho', exact: true }).click()
  await opcoes.waitFor({ state: 'detached' })
}

/**
 * Traça um caminho ponto a ponto, com o material escolhido ANTES do primeiro
 * ponto, e termina com duplo clique no último — o gesto que a ferramenta
 * descreve ("clique ponto a ponto, duplo clique ou Enter termina").
 */
async function tracarCaminho(page: Page, pontos: readonly Ponto[], material: string): Promise<void> {
  await pegarOCaminho(page)

  const opcao = page.getByRole('radiogroup', { name: 'Material' }).getByRole('radio', { name: material, exact: true })
  await expect(
    opcao,
    `com a forma Caminho ativa, o painel não oferece o material "${material}" DESTE caminho antes de traçar — sem ele os dois caminhos ficam iguais`,
  ).toBeVisible({ timeout: 5_000 })
  await opcao.click()
  await expect(opcao).toHaveAttribute('aria-checked', 'true')

  const canvas = await caixaDoCanvas(page)
  for (const ponto of pontos.slice(0, -1)) await clicarComoPessoa(page, ponto)
  const ultimo = pontos[pontos.length - 1]
  await page.mouse.move(canvas.x + ultimo.x, canvas.y + ultimo.y)
  await page.mouse.dblclick(canvas.x + ultimo.x, canvas.y + ultimo.y)
  await page.waitForTimeout(PINTURA_MS)
}

test.beforeEach(async ({ page }) => {
  await enterEditor(page)
  // O mapa abre encaixado entre os livros (uns 42%). Ctrl+0 volta aos 100%: o ponto do mundo é o offset do canvas.
  await page.keyboard.press('Control+0')
  await expect(page.getByRole('button', { name: 'Zoom: 100%', exact: true })).toBeVisible()
})

test('CONTROLE POSITIVO: o editor abre pelo menu, a barra traz as ferramentas de desenho e a régua de pixel lê o fundo do mapa novo', async ({
  page,
}) => {
  await expect(canvasDoMapa(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Selecionar', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Chão', exact: true })).toBeVisible()

  await limparAVista(page)

  // A régua mede nos três pontos que os caminhos vão ocupar: mapa novo é só
  // fundo, então os três têm de vir iguais ao fundo. Régua que já acendesse
  // aqui não provaria nada lá embaixo.
  for (const ponto of [MEIO_DO_A, MEIO_DO_B, ENTRE_OS_DOIS]) {
    const cor = await corNaTela(page, ponto)
    expect(
      distancia(cor, COR_DO_FUNDO),
      `no mapa recém-criado o ponto (${ponto.x}, ${ponto.y}) devia ser o fundo ${comoTexto(COR_DO_FUNDO)}, e a régua leu ${comoTexto(cor)}`,
    ).toBeLessThanOrEqual(TOLERANCIA)
  }
})

test('dois caminhos, duas cores: cada caminho aparece na cor do material escolhido no painel, os dois ao mesmo tempo, sem repintar o outro nem o fundo', async ({
  page,
}, testInfo) => {
  await tracarCaminho(page, CAMINHO_A, TERRA.nome)
  await limparAVista(page)

  const a = await corNaTela(page, MEIO_DO_A)
  expect(
    distancia(a, TERRA.cor),
    `o primeiro caminho não saiu na cor escolhida: pedi ${comoTexto(TERRA.cor)} e a tela mostra ${comoTexto(a)} no meio do traço`,
  ).toBeLessThanOrEqual(TOLERANCIA)

  await tracarCaminho(page, CAMINHO_B, AREIA.nome)
  await limparAVista(page)
  await page.screenshot({ path: testInfo.outputPath('dois-caminhos.png') })

  const b = await corNaTela(page, MEIO_DO_B)
  expect(
    distancia(b, AREIA.cor),
    `o segundo caminho não saiu na cor escolhida: pedi ${comoTexto(AREIA.cor)} e a tela mostra ${comoTexto(b)}`,
  ).toBeLessThanOrEqual(TOLERANCIA)

  // CONTROLE POSITIVO DA RÉGUA, dentro deste mesmo teste: as medidas acima são
  // todas tetos, e teto aprova app morto (se nada foi desenhado, todo ponto lê
  // o fundo e a distância cai). Estas duas exigem DIFERENÇA: com o mapa vazio
  // os três pontos leriam a mesma cor e estas linhas ficariam vermelhas.
  expect(
    distancia(a, b),
    `os dois caminhos saíram da mesma cor: ${comoTexto(a)} e ${comoTexto(b)} — a régua não está separando um do outro`,
  ).toBeGreaterThan(TOLERANCIA * 3)
  expect(
    distancia(b, COR_DO_FUNDO),
    `o segundo caminho não se distingue do fundo: tela ${comoTexto(b)}, fundo ${comoTexto(COR_DO_FUNDO)} — nada foi desenhado ali`,
  ).toBeGreaterThan(TOLERANCIA * 3)

  // OS DOIS AO MESMO TEMPO: pintar o segundo não pode ter levado o primeiro junto.
  const aDepois = await corNaTela(page, MEIO_DO_A)
  const aNoFim = await corNaTela(page, FIM_DO_A)
  expect(
    distancia(aDepois, TERRA.cor),
    `escolher o material do segundo caminho repintou o primeiro: ele devia continuar ${comoTexto(TERRA.cor)} e a tela mostra ${comoTexto(aDepois)}`,
  ).toBeLessThanOrEqual(TOLERANCIA)
  expect(
    distancia(aNoFim, TERRA.cor),
    `o fim do primeiro caminho perdeu a cor dele: esperava ${comoTexto(TERRA.cor)}, a tela mostra ${comoTexto(aNoFim)}`,
  ).toBeLessThanOrEqual(TOLERANCIA)

  // E nada vazou para fora dos dois traços.
  const meio = await corNaTela(page, ENTRE_OS_DOIS)
  expect(
    distancia(meio, COR_DO_FUNDO),
    `a cor de um caminho vazou para fora dele: entre os dois traços a tela devia ter o fundo ${comoTexto(COR_DO_FUNDO)} e tem ${comoTexto(meio)}`,
  ).toBeLessThanOrEqual(TOLERANCIA)
})
