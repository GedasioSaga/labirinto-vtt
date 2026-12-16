// O MUNDO QUE MUDA (ideia 8, PLANO.md da imersão; protótipo docs/design/imersao/mundo/): só com cliques. O mestre
// escolhe a Chave geral (pino de alavanca) e liga a "Energia → Desligada" na ficha dela; a Bia, com a Lara encostada,
// puxa; o pedido chega em Pedidos, o mestre clica Deixar, e a porta que a Lara vê tranca na tela da Bia.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts): o mestre é o app inteiro em modo Tauri com o disco de mentira,
// a jogadora é o `player.html` inteiro noutro contexto, e só o transporte Rust é falso. Nenhum setState nem store
// direto. A porta na tela da Bia é lida pelo desenho: a cor no meio do vão muda quando a folha fecha.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=<chrome.exe> npx playwright test e2e/mundo-que-muda-jornada.spec.ts --workers=1
// Folhas para o conselho: LAB_PRINTS=<pasta> (docs/design/imersao/mundo-no-programa/).
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Pin, Region, Token, Wall } from '../src/types/map'
import { corNoChao, naTela, type Cor } from './helpers/corNaTela'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

/** O endereço file:// de um caminho do disco. Sem `node:url`: o tipo de mentira do e2e (`recreate/node-shim.d.ts`) não o tem. */
const urlDoArquivo = (caminho: string) => ({ href: encodeURI(`file:///${caminho.split(String.fromCharCode(92)).join('/')}`) })

const CODIGO = 'MUN001'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Mundo que muda'
const ID_CENA = 'scene_mundo'
const CHAVE_DO_MAPA = 'map_mundo'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA = 'Lara'
const ID_PERSONAGEM = 'p-lara'
const ENERGIA = 'estado_energia'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = process.env.LAB_PRINTS ?? ''
/** A folha de contato: quadros da tela da Bia depois do Deixar. */
const QUADROS = 14
const ENTRE_QUADROS_MS = 150

interface Ponto {
  x: number
  y: number
}

const X_DA_PORTA = 6 * GRADE
const MEIO_DO_VAO: Ponto = { x: X_DA_PORTA, y: 4 * GRADE + GRADE / 2 }
const CHAVE: Ponto = { x: 4 * GRADE + GRADE / 2, y: 3 * GRADE + GRADE / 2 }
const LARA: Ponto = { x: 4 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2 }

function sala(id: string, nome: string, x1: number, x2: number): Region {
  return {
    id,
    tag: 'sala',
    fillColor: '#444444',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: nome },
    points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 10 * GRADE }, { x: x1, y: 10 * GRADE }],
  }
}

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return { id, x1: X_DA_PORTA, y1, x2: X_DA_PORTA, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...LARA, size: 1, image: null, color: '#3cff00' }
  const chave: Pin = { id: 'pin-chave', ...CHAVE, kind: 'alavanca', description: 'Chave geral', image: null }
  const porta: Wall['door'] = {
    open: true,
    locked: false,
    kind: 'normal',
    porEstado: { estadoId: ENERGIA, efeitos: [{ valor: 'Ligada', efeito: 'aberta' }, { valor: 'Desligada', efeito: 'trancada' }] },
  }
  return {
    ...base,
    regions: [sala('r-salao', 'Salão', 0, X_DA_PORTA), sala('r-cozinha', 'Cozinha', X_DA_PORTA, 14 * GRADE)],
    walls: [parede('w-cima', 0, 4 * GRADE, null), parede('w-porta', 4 * GRADE, 5 * GRADE, porta), parede('w-baixo', 5 * GRADE, 10 * GRADE, null)],
    pins: [chave],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const personagens = [{ id: ID_PERSONAGEM, tipo: 'jogador', nome: FICHA, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const estados = [{ id: ENERGIA, nome: 'Energia', valores: ['Ligada', 'Desligada'], atual: 'Ligada' }]
  const aventura = { version: 1, id: 'adv_mundo', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, estados }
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

/** A distância entre duas cores (soma das diferenças): o vão aberto mostra o chão, a folha fechada mostra a porta. */
const distancia = (a: Cor, b: Cor) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])
/** Acima disto a porta mudou de verdade; abaixo, é ruído do desenho. */
const MUDOU = 30

/** Uma página só com as imagens lado a lado, fotografada inteira: as folhas do conselho. */
async function folha(page: Page, arquivo: string, titulo: string, figuras: { src: string; legenda: string }[], colunas: number): Promise<void> {
  const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;padding:16px;background:#14110f;color:#e9dcc3;font:14px system-ui">
<h1 style="font-size:18px;margin:0 0 12px">${titulo}</h1>
<div style="display:grid;grid-template-columns:repeat(${colunas},1fr);gap:10px">${figuras
    .map((f) => `<figure style="margin:0"><img src="${urlDoArquivo(resolve(PRINTS, f.src)).href}" style="width:100%;display:block;border:1px solid #4a3f33"><figcaption style="padding:4px 0">${f.legenda}</figcaption></figure>`)
    .join('')}</div></body>`
  const caminho = resolve(PRINTS, `${arquivo}.html`)
  writeFileSync(caminho, html)
  await page.goto(urlDoArquivo(caminho).href)
  await page.waitForLoadState('load')
  await page.screenshot({ path: resolve(PRINTS, `${arquivo}.png`), fullPage: true })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('Mundo que muda: o mestre liga a Chave geral à Energia, a Bia puxa, o mestre deixa e a porta tranca na tela dela', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
  await mestreAtribui(mestre, BIA, FICHA)
  await expect.poll(async () => (await naTela(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y)).x, { timeout: ESPERA }).toBeGreaterThan(0)
  await jogadora.waitForTimeout(800)
  const portaAberta = await corNoChao(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y)

  // 1) O mestre escolhe a Chave geral com Selecionar e liga Energia → Desligada na ficha dela.
  await pickTool(mestre, 'Selecionar')
  const naChave = await noMapaDoMestre(mestre, CHAVE)
  await mestre.mouse.click(naChave.x, naChave.y)
  const estado = mestre.getByLabel('Muda o estado')
  await expect(estado, 'escolher a alavanca deveria mostrar "Muda o estado"').toBeVisible()
  await estado.selectOption({ label: 'Energia' })
  await expect(mestre.getByLabel('Para', { exact: true })).toHaveValue('Desligada')
  await expect(mestre.getByRole('checkbox', { name: 'Perguntar antes' })).toBeChecked()
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'programa-mestre-liga-1280.png') })

  // Vista VERMELHA: nada mudou ainda na tela da Bia.
  expect(distancia(await corNoChao(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y), portaAberta)).toBeLessThan(MUDOU)

  // 2) A Bia toca na Chave geral e puxa: só a mão dela e a frase de sempre.
  const chaveNaBia = await naTela(jogadora, CHAVE.x, CHAVE.y)
  await jogadora.mouse.click(chaveNaBia.x, chaveNaBia.y)
  await jogadora.getByRole('button', { name: 'Puxar a alavanca' }).click()
  await expect(jogadora.getByText('Você puxou a alavanca')).toBeVisible({ timeout: ESPERA })
  await expect(jogadora.getByText('Energia'), 'a Bia nunca lê o nome do estado').toHaveCount(0)

  // 3) O pedido chega em Pedidos; o mestre clica Deixar.
  await expect(mestre.getByText(/Bia puxou Chave geral\. Deixar mudar\? Energia: Ligada → Desligada/)).toBeVisible({ timeout: ESPERA })
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'programa-mestre-pedido-1280.png') })
  await mestre.getByRole('button', { name: 'Deixar', exact: true }).click()
  const inicio = Date.now()
  const quadros: { src: string; legenda: string }[] = []
  if (PRINTS !== '') {
    const centro = await naTela(jogadora, MEIO_DO_VAO.x - GRADE, MEIO_DO_VAO.y)
    const clip = { x: Math.max(0, centro.x - 200), y: Math.max(0, centro.y - 140), width: 400, height: 280 }
    for (let i = 0; i < QUADROS; i++) {
      const src = `quadro-${String(i + 1).padStart(2, '0')}.png`
      const t = Date.now() - inicio
      await jogadora.screenshot({ path: resolve(PRINTS, src), clip })
      quadros.push({ src, legenda: `${(t / 1000).toFixed(2).replace('.', ',')} s` })
      await jogadora.waitForTimeout(ENTRE_QUADROS_MS)
    }
  }

  // 4) A porta que a Lara vê fecha e tranca na tela da Bia.
  await expect.poll(async () => distancia(await corNoChao(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y), portaAberta), { timeout: ESPERA, message: 'a porta da cozinha deveria fechar na tela da Bia' }).toBeGreaterThan(MUDOU)
  expect(Date.now() - inicio, 'a mudança termina em até 5 s (animação de ambiente)').toBeLessThan(5_000)

  if (PRINTS !== '') {
    await mestre.screenshot({ path: resolve(PRINTS, 'programa-mestre-depois-1280.png') })
    await jogadora.screenshot({ path: resolve(PRINTS, 'programa-jogadora-depois-1280.png') })
    const prototipo = await mestre.context().newPage()
    await prototipo.setViewportSize(TELA)
    await prototipo.goto(urlDoArquivo(resolve('..', 'docs/design/imersao/mundo/index.html')).href)
    await prototipo.waitForTimeout(800)
    await prototipo.screenshot({ path: resolve(PRINTS, 'prototipo-1280.png') })
    await folha(prototipo, 'folha-de-contato', 'O mundo que muda no programa: a tela da Bia depois do Deixar do mestre (tempo desde o clique)', quadros, 7)
    await folha(prototipo, 'folha-lado-a-lado', 'Protótipo × programa: o mestre liga, a jogadora puxa, o mestre deixa, a porta tranca', [
      { src: 'prototipo-1280.png', legenda: 'Protótipo aprovado (docs/design/imersao/mundo/)' },
      { src: 'programa-mestre-liga-1280.png', legenda: 'Programa: a ficha Muda o mundo na Chave geral' },
      { src: 'programa-mestre-pedido-1280.png', legenda: 'Programa: o pedido em Pedidos (Deixar ou Recusar)' },
      { src: 'programa-jogadora-depois-1280.png', legenda: 'Programa: a tela da Bia, com a porta trancada' },
    ], 2)
    await prototipo.close()
  }
})
