import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Prop, Token, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { medir, TAREFA_LONGA_MS } from './helpers/medirNaJornada'
import { pickTool } from './helpers/tools'

/**
 * JORNADA F9 DOS JOGOS DE MESA (docs/design/jogos-de-mesa/PLANO.md, "Jornada F9"). SÓ CLIQUES depois da montagem:
 * a montagem é a de `prova-agua-jogador.spec.ts` (o mapa por `createEmptyMap` + `serializeMap`, o mestre abre a mesa
 * online, a Bia entra pela LAN de mentira e o mestre atribui a ficha por clique). Daí em diante, nenhum setState,
 * nenhuma mensagem injetada, nenhuma store: só o ponteiro e o que aparece na tela das duas pessoas.
 *
 * Jornada 1 (Damas, a Bia desafia): a ficha dela longe de uma mesa ganha o aviso quieto "Chegue mais perto da mesa
 * para jogar.", de novo no segundo toque; perto da outra mesa, Damas → Mestre → Desafiar; o mestre Aceita; as duas
 * janelas abrem; a Bia joga c3-d4 por dois toques; o tabuleiro do mestre mostra o lance; o mestre Desiste e confirma;
 * a Bia lê "Você venceu".
 * Jornada 2 (Xadrez, o mestre desafia pela ficha da mesa): Selecionar → a mesa → Jogos de mesa → Jogar nesta mesa →
 * Xadrez → Bia → Desafiar; a Bia Aceita; o mestre joga e2-e4; a Bia vê o peão em e4; a Bia Desiste; o mestre vence.
 *
 * O VERMELHO: `PROVA_JOGO_DE_MESA_VERMELHO=1` pula o "Aceitar" (Damas) e o "Aceitar" da Bia (Xadrez); as janelas
 * não abrem e a jornada tem de cair na espera da janela. É o que se vê quando a partida não nasce do convite.
 *
 * COMO RODAR (só com PROVA_JOGO_DE_MESA=1). Com outras filas editando a árvore, o vite de dev recarrega o mestre no
 * meio da jornada (visto em 09/12: o mestre voltou ao menu e a Bia leu "O mestre encerrou a mesa online"); use o vite
 * sem HMR nem watch (de client/):
 *   LAB_PORTA=1687 npx vite --config ../tmp/rel-sobras/vite-sem-hmr.config.ts --port 1687 --strictPort
 *   PROVA_JOGO_DE_MESA=1 LAB_PORTA=1687 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<...>/ms-playwright/chromium-1243/chrome-win64/chrome.exe npx playwright test e2e/jornada-jogo-de-mesa.spec.ts --workers=1
 * Saída: `docs/design/jogos-de-mesa/jornada/*.png`.
 */
test.use({ trace: 'off', video: 'off' })

const PASTA_DA_PROVA = '../docs/design/jogos-de-mesa/jornada'
const BIA = 'Bia'
const FICHA = 'Lara'
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const MAX_AFASTAR = 6
const PAUSA_DO_ZOOM_MS = 300
/** O painel da jogadora, aberto, vai até x = 440 na tela de 1280 (a régua das outras provas da LAN). */
const FIM_DO_PAINEL_DO_JOGADOR = 460
/** O aviso da recusa some sozinho em 4 s (`PESCA_RECUSA_AVISO_MS`); a espera cobre e sobra. */
const AVISO_SOME_MS = 8_000
const AVISO_LONGE = 'Chegue mais perto da mesa para jogar.'
/** Abaixo disto o tabuleiro 8x8 não cabe para tocar casa por casa. */
const LARGURA_MINIMA_DO_TABULEIRO = 280
/** A roda do mouse no corpo da janela: passos e pausa entre eles, até o bloco da vez aparecer. */
const MAX_ROLAGENS = 10
const PASSO_DA_RODA_PX = 200
const PAUSA_DA_RODA_MS = 150
const VERMELHO = process.env.PROVA_JOGO_DE_MESA_VERMELHO === '1'

type Ponto = { x: number; y: number }

/** A ficha da Bia; a mesa de perto encosta nela (borda a 1 casa do centro), a de longe fica do outro lado da sala. */
const FICHA_EM: Ponto = { x: 575, y: 325 }
const MESA_PERTO: Ponto = { x: 675, y: 325 }
const MESA_LONGE: Ponto = { x: 875, y: 125 }

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

function mesa(id: string, p: Ponto): Prop {
  return { id, src: '', x: p.x, y: p.y, width: 2 * GRADE, height: GRADE, rotation: 0, linkedMapPath: null, mobilia: 'mesaDeJogo' }
}

function mapa(chave: string, aventura: string): MapData {
  const base = createEmptyMap(chave, aventura, COLUNAS, LINHAS, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: null, name: FICHA, x: FICHA_EM.x, y: FICHA_EM.y, size: 1, image: null, color: '#3cff00' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
    tokens: [lara],
    props: [mesa('mesa-perto', MESA_PERTO), mesa('mesa-longe', MESA_LONGE)],
  }
}

interface Cena {
  codigo: string
  aventura: string
  chave: string
  mapa: MapData
}

function cena(sufixo: string): Cena {
  const chave = `map_jogo_de_mesa_${sufixo}`
  const aventura = `TESTE-CLAUDE Jogo de mesa ${sufixo}`
  return { codigo: `MESA${sufixo.toUpperCase()}`.slice(0, 6), aventura, chave, mapa: mapa(chave, aventura) }
}

function disco(c: Cena): Record<string, string> {
  const pasta = `C:/appdata/maps/${c.chave}`
  const idCena = `scene_${c.chave}`
  const aventura = { version: 1, id: `adv_${c.chave}`, name: c.aventura, startSceneId: idCena, scenes: [{ id: idCena, name: c.aventura, file: 'map.json' }] }
  return { [`${pasta}/map.json`]: serializeMap(c.mapa), [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** Mundo → tela do jogador, pela câmera que a tela dele publica no canvas (`data-camera`, `player/PlayerView.tsx`). */
async function naTelaDoJogador(jogadora: Page, p: Ponto): Promise<Ponto> {
  const canvas = jogadora.locator('canvas[data-camera]').first()
  const caixa = await canvas.boundingBox()
  const camera = (await canvas.getAttribute('data-camera'))?.split(' ').map(Number) ?? []
  const [x, y, escala] = camera
  if (caixa === null || x === undefined || y === undefined || escala === undefined || !camera.every(Number.isFinite)) throw new Error(`régua: o canvas do jogador não publica a câmera (${camera.join(' ')})`)
  return { x: Math.round(caixa.x + p.x * escala + x), y: Math.round(caixa.y + p.y * escala + y) }
}

async function noMapaLivre(jogadora: Page, p: Ponto): Promise<boolean> {
  const naTela = await naTelaDoJogador(jogadora, p)
  return naTela.x > FIM_DO_PAINEL_DO_JOGADOR && naTela.x < TELA.width - 90 && naTela.y > 30 && naTela.y < TELA.height - 30
}

/** Afasta pelo botão "Afastar" até as duas mesas caberem no mapa livre da tela dela. */
async function afastarAteCaber(jogadora: Page, pontos: readonly Ponto[]): Promise<void> {
  for (let vez = 0; vez < MAX_AFASTAR; vez += 1) {
    const cabem = await Promise.all(pontos.map((p) => noMapaLivre(jogadora, p)))
    if (cabem.every(Boolean)) return
    await jogadora.getByRole('button', { name: 'Afastar' }).click()
    await jogadora.waitForTimeout(PAUSA_DO_ZOOM_MS)
  }
  throw new Error(`a tela da jogadora não mostra ${JSON.stringify(pontos)} nem afastando ${MAX_AFASTAR} vezes`)
}

/** A Bia toca a mesa com o dedo do mouse, como no celular: um clique no mapa. */
async function biaTocaMesa(bia: Page, p: Ponto): Promise<void> {
  const ponto = await naTelaDoJogador(bia, p)
  await bia.mouse.click(ponto.x, ponto.y)
}

/**
 * Mundo → tela do mestre pela FOTO (o editor não publica a câmera): o verde da ficha da Bia dá o centro e o
 * diâmetro dela (1 casa), e daí sai o resto. A foto é decodificada pelo próprio navegador, só leitura.
 */
async function naTelaDoMestre(mestre: Page, p: Ponto): Promise<Ponto> {
  const png = await mestre.screenshot()
  const verde = await mestre.evaluate(
    async ({ b64 }) => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
      const c = document.createElement('canvas')
      c.width = bmp.width
      c.height = bmp.height
      const ctx = c.getContext('2d')
      if (ctx === null) throw new Error('sem 2d')
      ctx.drawImage(bmp, 0, 0)
      const d = ctx.getImageData(0, 0, c.width, c.height).data
      const ehVerde = (x: number, y: number): boolean => {
        const i = (y * c.width + x) * 4
        return d[i] < 110 && d[i + 1] > 200 && d[i + 2] < 80
      }
      // A mediana dos verdes cai no disco da ficha (as linhas tracejadas verdes da borda do editor são finas).
      const xs: number[] = []
      const ys: number[] = []
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (ehVerde(x, y)) (xs.push(x), ys.push(y))
      if (xs.length === 0) return null
      xs.sort((a, b) => a - b)
      ys.sort((a, b) => a - b)
      const mx = xs[xs.length >> 1]
      const my = ys[ys.length >> 1]
      let esq = mx
      let dir = mx
      let cima = my
      let baixo = my
      while (esq > 0 && ehVerde(esq - 1, my)) esq--
      while (dir < c.width - 1 && ehVerde(dir + 1, my)) dir++
      while (cima > 0 && ehVerde(mx, cima - 1)) cima--
      while (baixo < c.height - 1 && ehVerde(mx, baixo + 1)) baixo++
      return { minX: esq, maxX: dir, minY: cima, maxY: baixo }
    },
    { b64: png.toString('base64') },
  )
  if (verde === null) throw new Error('régua: o verde da ficha não aparece na tela do mestre')
  // O verde da ficha tem 1 casa menos o anel branco (~5%): a conta pela casa inteira erra poucos px, bem dentro do tampo.
  const escala = (verde.maxX - verde.minX + 1) / GRADE
  const centro = { x: (verde.minX + verde.maxX) / 2, y: (verde.minY + verde.maxY) / 2 }
  return { x: Math.round(centro.x + (p.x - FICHA_EM.x) * escala), y: Math.round(centro.y + (p.y - FICHA_EM.y) * escala) }
}

/** Erros do console e da página, desde antes de a página abrir. */
function vigiarConsole(page: Page, quem: string, erros: string[]): void {
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(`${quem} console: ${m.text()}`)
  })
  page.on('pageerror', (e) => erros.push(`${quem} pageerror: ${e.message}`))
}

const janela = (page: Page, jogo: 'Damas' | 'Xadrez'): Locator => page.locator('section.jm-janela').filter({ has: page.getByRole('heading', { name: jogo, exact: true }) })
const casa = (j: Locator, rotulo: RegExp): Locator => j.getByRole('button', { name: rotulo })

async function foto(page: Page, nome: string): Promise<void> {
  await page.screenshot({ path: `${PASTA_DA_PROVA}/${nome}` })
}

/** Abre a mesa, põe a Bia na sala com a ficha dela e as duas mesas à vista. */
async function montar(mestre: Page, browser: import('@playwright/test').Browser, baseURL: string, c: Cena, erros: string[]): Promise<Page> {
  vigiarConsole(mestre, 'mestre', erros)
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(c), aventura: c.aventura, codigo: c.codigo, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, {
    clientId: 'c-bia',
    nome: BIA,
    viewport: TELA,
    espera: ESPERA,
    antesDeAbrir: async (page) => vigiarConsole(page, 'bia', erros),
  })
  bia.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await esconderColunaDireita(mestre)
  await expect(bia.locator('canvas[data-camera]').first(), 'a Bia: o mapa não apareceu').toBeVisible({ timeout: ESPERA })
  await afastarAteCaber(bia, [MESA_PERTO, MESA_LONGE, FICHA_EM])
  return bia
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('jornada 1: a Bia longe ouve "chegue mais perto" duas vezes; perto desafia o mestre para Damas, joga c3-d4 e vence quando ele desiste', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_JOGO_DE_MESA !== '1', 'só a jornada dos jogos de mesa (PROVA_JOGO_DE_MESA=1)')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const erros: string[] = []
  const bia = await montar(mestre, browser, baseURL, cena('j1'), erros)

  // 1. Longe: a mesa de lá recusa com o aviso quieto. O aviso some sozinho; o segundo toque tem de trazê-lo de novo.
  const aviso = bia.getByText(AVISO_LONGE)
  await biaTocaMesa(bia, MESA_LONGE)
  await expect(aviso, 'tocar a mesa longe da ficha deveria mostrar o aviso quieto').toBeVisible({ timeout: ESPERA })
  await expect(bia.getByRole('dialog', { name: 'Jogar nesta mesa' }), 'longe, a escolha do jogo não pode abrir').toHaveCount(0)
  await foto(bia, '01-bia-longe-aviso.png')
  await expect(aviso, 'o aviso quieto deveria sumir sozinho').toBeHidden({ timeout: AVISO_SOME_MS })
  await biaTocaMesa(bia, MESA_LONGE)
  await expect.soft(aviso, 'o SEGUNDO toque longe deveria mostrar o aviso de novo (mesmo texto do anterior)').toBeVisible({ timeout: ESPERA })
  await expect(aviso).toBeHidden({ timeout: AVISO_SOME_MS })

  // 2. Perto: a escolha do jogo, Damas, o Mestre como adversário, Desafiar.
  await biaTocaMesa(bia, MESA_PERTO)
  const escolha = bia.getByRole('dialog', { name: 'Jogar nesta mesa' })
  await expect(escolha, 'tocar a mesa encostada deveria abrir "Jogar nesta mesa"').toBeVisible({ timeout: ESPERA })
  await escolha.getByRole('radio', { name: 'Damas' }).click()
  await escolha.getByRole('checkbox', { name: 'Mestre' }).click()
  await expect(escolha.getByText('Bia de claras contra Mestre de escuras')).toBeVisible()
  await escolha.getByRole('button', { name: 'Desafiar' }).click()
  await expect(bia.getByRole('dialog', { name: 'Desafio para Damas' }), 'depois de Desafiar a Bia espera o mestre').toContainText('Esperando Mestre responder.', { timeout: ESPERA })

  // 3. O mestre vê o convite e aceita.
  const convite = mestre.getByRole('dialog', { name: 'Bia te desafia para Damas' })
  await expect(convite, 'o mestre deveria ver o cartão do convite').toBeVisible({ timeout: ESPERA })
  await foto(mestre, '02-mestre-ve-o-convite.png')
  if (!VERMELHO) await convite.getByRole('button', { name: 'Aceitar' }).click()

  // 4. As duas janelas abrem com o tabuleiro inicial.
  const daBia = janela(bia, 'Damas')
  const doMestre = janela(mestre, 'Damas')
  await expect(daBia, 'a janela da partida deveria abrir na tela da Bia').toBeVisible({ timeout: ESPERA })
  await expect(doMestre, 'a janela da partida deveria abrir na tela do mestre').toBeVisible({ timeout: ESPERA })
  await expect(daBia.getByText('Sua vez')).toBeVisible()
  await expect(doMestre.getByText('Vez de Bia')).toBeVisible()
  await expect(casa(doMestre, /^c3, peça clara$/)).toHaveCount(1)
  // A Bia precisa VER e TOCAR o tabuleiro: com tamanho de gente (o conserto de 3a43b3477, a janela tinha 2 px).
  const tabuleiroDaBia = daBia.getByRole('group', { name: 'Tabuleiro de damas' })
  await expect.poll(async () => (await tabuleiroDaBia.boundingBox())?.width ?? 0, { message: 'o tabuleiro de Damas na tela da Bia deveria ter largura de gente', timeout: ESPERA }).toBeGreaterThanOrEqual(LARGURA_MINIMA_DO_TABULEIRO)
  console.log(`LARGURA tabuleiro de damas na Bia: ${(await tabuleiroDaBia.boundingBox())?.width} px`)
  await bia.waitForTimeout(600)
  await foto(bia, '03-bia-janela-de-damas.png')

  // 5. A Bia toca a peça de c3 e o destino destacado d4 (medindo o toque).
  await casa(daBia, /^c3, peça clara$/).click()
  const destino = casa(daBia, /^d4, vazia, lance possível$/)
  await expect(destino, 'tocar a peça de c3 deveria destacar d4').toBeVisible()
  const medida = await medir(bia, 'bia-joga-c3-d4', async () => {
    await destino.click()
  })
  expect(medida.longtaskMaxMs, 'tarefa longa no lance da Bia').toBeLessThan(TAREFA_LONGA_MS)
  await expect(casa(daBia, /^d4, peça clara$/), 'na tela da Bia a peça deveria estar em d4').toHaveCount(1, { timeout: ESPERA })
  await bia.waitForTimeout(600)
  await foto(bia, '04-bia-joga-c3-d4.png')

  // A janela cabe na tela dela (o conserto de 3578d9f2c: passava da borda de baixo) e o bloco "Vez de" se alcança
  // rolando o corpo da janela com a roda do mouse, como a pessoa faria.
  const caixaDaJanela = await daBia.boundingBox()
  if (caixaDaJanela === null) throw new Error('a janela de Damas da Bia não tem caixa')
  const fimDaJanela = caixaDaJanela.y + caixaDaJanela.height
  expect(fimDaJanela, `a janela de Damas da Bia deveria caber nos ${TELA.height} px da tela (termina em ${fimDaJanela})`).toBeLessThanOrEqual(TELA.height)
  const corpo = daBia.locator('.jm-janela-corpo')
  const blocoDaVez = daBia.locator('.jm-vez')
  await expect(blocoDaVez).toContainText('Vez de Mestre')
  const caixaDoCorpo = await corpo.boundingBox()
  if (caixaDoCorpo === null) throw new Error('o corpo da janela da Bia não tem caixa')
  const fimDoCorpo = caixaDoCorpo.y + caixaDoCorpo.height
  const blocoInteiro = async (): Promise<boolean> => {
    const b = await blocoDaVez.boundingBox()
    return b !== null && b.y >= caixaDoCorpo.y && b.y + b.height <= fimDoCorpo + 1
  }
  await bia.mouse.move(caixaDoCorpo.x + caixaDoCorpo.width / 2, caixaDoCorpo.y + caixaDoCorpo.height / 2)
  for (let vez = 0; vez < MAX_ROLAGENS && !(await blocoInteiro()); vez += 1) {
    await bia.mouse.wheel(0, PASSO_DA_RODA_PX)
    await bia.waitForTimeout(PAUSA_DA_RODA_MS)
  }
  expect(await blocoInteiro(), 'o bloco "Vez de Mestre" deveria aparecer inteiro rolando o corpo da janela').toBe(true)

  // 6. O mestre vê o lance e a vez dele.
  await expect(casa(doMestre, /^d4, peça clara$/), 'o tabuleiro do mestre deveria mostrar a peça em d4').toHaveCount(1, { timeout: ESPERA })
  await expect(casa(doMestre, /^c3, vazia$/)).toHaveCount(1)
  await expect(doMestre.getByText('Sua vez')).toBeVisible()

  // 7. O mestre desiste e confirma; a Bia vence.
  await doMestre.getByRole('button', { name: 'Desistir' }).click()
  await doMestre.getByRole('alertdialog', { name: 'Desistir da partida' }).getByRole('button', { name: 'Sim, desistir' }).click()
  await expect(daBia.getByRole('heading', { name: 'Você venceu' }), 'a Bia deveria ler "Você venceu"').toBeVisible({ timeout: ESPERA })
  await expect(doMestre.getByRole('heading', { name: 'Bia venceu' }), 'o mestre deveria ler "Bia venceu"').toBeVisible({ timeout: ESPERA })
  await bia.waitForTimeout(600)
  await foto(bia, '05-bia-venceu.png')

  expect(erros, 'erros no console das duas telas').toEqual([])
})

test('jornada 2: o mestre desafia a Bia para Xadrez pela ficha da mesa, joga e2-e4, ela vê e desiste', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.PROVA_JOGO_DE_MESA !== '1', 'só a jornada dos jogos de mesa (PROVA_JOGO_DE_MESA=1)')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const erros: string[] = []
  const c = cena('j2')
  const bia = await montar(mestre, browser, baseURL, c, erros)

  // 1. O mestre seleciona a mesa no mapa e, na ficha dela, Jogos de mesa > Jogar nesta mesa.
  await pickTool(mestre, 'Selecionar')
  const naMesa = await naTelaDoMestre(mestre, MESA_PERTO)
  await mestre.mouse.click(naMesa.x, naMesa.y)
  const jogar = mestre.getByRole('button', { name: 'Jogar nesta mesa' })
  await expect(jogar, 'a ficha da mesa deveria mostrar "Jogar nesta mesa" em Jogos de mesa').toBeVisible({ timeout: ESPERA })
  await jogar.click()
  const escolha = mestre.getByRole('dialog', { name: 'Jogar nesta mesa' })
  await expect(escolha).toBeVisible({ timeout: ESPERA })
  await escolha.getByRole('radio', { name: 'Xadrez' }).click()
  await escolha.getByRole('checkbox', { name: 'Bia' }).click()
  await expect(escolha.getByText('Mestre de brancas contra Bia de pretas')).toBeVisible()
  await escolha.getByRole('button', { name: 'Desafiar' }).click()

  // 2. A Bia recebe o convite e aceita, de onde estiver.
  const convite = bia.getByRole('dialog', { name: 'Mestre te desafia para Xadrez' })
  await expect(convite, 'a Bia deveria ver o convite do mestre').toBeVisible({ timeout: ESPERA })
  if (!VERMELHO) await convite.getByRole('button', { name: 'Aceitar' }).click()

  const daBia = janela(bia, 'Xadrez')
  const doMestre = janela(mestre, 'Xadrez')
  await expect(doMestre, 'a janela do xadrez deveria abrir no mestre').toBeVisible({ timeout: ESPERA })
  await expect(daBia, 'a janela do xadrez deveria abrir na Bia').toBeVisible({ timeout: ESPERA })

  // 3. O mestre (brancas) joga e2-e4; a Bia vê o peão em e4.
  await casa(doMestre, /^e2, peão/).click()
  await casa(doMestre, /^e4, vazia, lance possível$/).click()
  await expect(casa(daBia, /^e4, peão/), 'a Bia deveria ver o peão do mestre em e4').toHaveCount(1, { timeout: ESPERA })
  await expect(casa(daBia, /^e2, vazia$/)).toHaveCount(1)
  const tabuleiroDaBia = daBia.getByRole('group', { name: 'Tabuleiro de xadrez' })
  await expect.poll(async () => (await tabuleiroDaBia.boundingBox())?.width ?? 0, { message: 'o tabuleiro de Xadrez na tela da Bia deveria ter largura de gente', timeout: ESPERA }).toBeGreaterThanOrEqual(LARGURA_MINIMA_DO_TABULEIRO)
  console.log(`LARGURA tabuleiro de xadrez na Bia: ${(await tabuleiroDaBia.boundingBox())?.width} px`)
  await expect(casa(daBia, /^e4, peão/)).toBeVisible()
  await expect(daBia.getByText('Sua vez')).toBeVisible()

  // 4. A Bia desiste; o mestre vence.
  await daBia.getByRole('button', { name: 'Desistir' }).click()
  await daBia.getByRole('alertdialog', { name: 'Desistir da partida' }).getByRole('button', { name: 'Sim, desistir' }).click()
  await expect(doMestre.getByRole('heading', { name: 'Você venceu' }), 'o mestre deveria ler "Você venceu"').toBeVisible({ timeout: ESPERA })
  await expect(daBia.getByRole('heading', { name: 'Mestre venceu' })).toBeVisible({ timeout: ESPERA })

  expect(erros, 'erros no console das duas telas').toEqual([])
})
