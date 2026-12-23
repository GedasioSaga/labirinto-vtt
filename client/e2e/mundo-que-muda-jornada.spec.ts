// O MUNDO QUE MUDA (ideia 8, PLANO.md da imersão; protótipo docs/design/imersao/mundo/): só com cliques. O mestre
// escolhe a Chave geral (pino de alavanca) e liga a "Energia → Desligada" na ficha dela; a Bia, com a Lara encostada,
// puxa; o pedido chega em Pedidos, o mestre clica Deixar, e a porta que a Lara vê tranca na tela da Bia.
// Volta 2 do conselho: o Caio, com o Téo na Cozinha atrás de um biombo, só ouve. O pedido conta o que muda, abre a
// lista e avisa que o Téo fica preso; cada jogadora lê o próprio recado, e o Desfazer do mestre o recolhe das duas.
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
const CAIO = 'Caio'
const TEO = 'Téo'
const ID_TEO = 'p-teo'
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
const QUADROS = 9
const ENTRE_QUADROS_MS = 200

interface Ponto {
  x: number
  y: number
}

const X_DA_PORTA = 6 * GRADE
const MEIO_DO_VAO: Ponto = { x: X_DA_PORTA, y: 4 * GRADE + GRADE / 2 }
const CHAVE: Ponto = { x: 4 * GRADE + GRADE / 2, y: 3 * GRADE + GRADE / 2 }
const LARA: Ponto = { x: 4 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2 }
/** O Téo, na Cozinha, atrás do biombo (x = 9 casas): ouve a porta a 4,5 casas e não a vê. */
const TEO_NA_COZINHA: Ponto = { x: 10 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2 }

function sala(id: string, nome: string, x1: number, x2: number, y1 = 0, y2 = 10 * GRADE): Region {
  return {
    id,
    tag: 'sala',
    fillColor: '#444444',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: nome },
    points: [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }],
  }
}

function parede(id: string, y1: number, y2: number, door: Wall['door']): Wall {
  return muro(id, X_DA_PORTA, y1, X_DA_PORTA, y2, door)
}

function muro(id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door }
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 10, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: ID_PERSONAGEM, name: FICHA, ...LARA, size: 1, image: null, color: '#3cff00' }
  const teo: Token = { id: 'tok-teo', characterId: ID_TEO, name: TEO, ...TEO_NA_COZINHA, size: 1, image: null, color: '#ff8a00' }
  const chave: Pin = { id: 'pin-chave', ...CHAVE, kind: 'alavanca', description: 'Chave geral', image: null }
  const porta: Wall['door'] = {
    open: true,
    locked: false,
    kind: 'normal',
    porEstado: { estadoId: ENERGIA, efeitos: [{ valor: 'Ligada', efeito: 'aberta' }, { valor: 'Desligada', efeito: 'trancada' }] },
  }
  // A porta da Entrada também obedece: Desligada só fecha (a Lara ainda sai por ela, então não fica presa).
  const portaDaEntrada: Wall['door'] = { open: true, locked: false, kind: 'normal', porEstado: { estadoId: ENERGIA, efeitos: [{ valor: 'Ligada', efeito: 'aberta' }, { valor: 'Desligada', efeito: 'fechada' }] } }
  return {
    ...base,
    regions: [sala('r-salao', 'Salão', 0, X_DA_PORTA, 0, 7 * GRADE), sala('r-entrada', 'Entrada', 0, X_DA_PORTA, 7 * GRADE, 10 * GRADE), sala('r-cozinha', 'Cozinha', X_DA_PORTA, 14 * GRADE)],
    walls: [
      parede('w-cima', 0, 4 * GRADE, null),
      parede('w-porta', 4 * GRADE, 5 * GRADE, porta),
      parede('w-baixo', 5 * GRADE, 10 * GRADE, null),
      muro('w-biombo', 9 * GRADE, 0, 9 * GRADE, 8 * GRADE),
      muro('w-entrada-esq', 0, 7 * GRADE, 2 * GRADE, 7 * GRADE),
      muro('w-entrada-porta', 2 * GRADE, 7 * GRADE, 3 * GRADE, 7 * GRADE, portaDaEntrada),
      muro('w-entrada-dir', 3 * GRADE, 7 * GRADE, X_DA_PORTA, 7 * GRADE),
    ],
    pins: [chave],
    tokens: [lara, teo],
  }
}

function disco(): Record<string, string> {
  const ficha = (id: string, nome: string) => ({ id, tipo: 'jogador', nome, atributos: { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } })
  const personagens = [ficha(ID_PERSONAGEM, FICHA), ficha(ID_TEO, TEO)]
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

test('Mundo que muda: o mestre liga a Chave geral à Energia, a Bia puxa, o mestre deixa, cada uma lê o seu recado e o Desfazer o recolhe', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  const caio = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-caio', nome: CAIO, viewport: TELA, espera: ESPERA })
  jogadora.setDefaultTimeout(15_000)
  caio.setDefaultTimeout(15_000)
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(CAIO)
  await mestreAtribui(mestre, BIA, FICHA)
  await mestreAtribui(mestre, CAIO, TEO)
  await expect.poll(async () => (await naTela(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y)).x, { timeout: ESPERA }).toBeGreaterThan(0)
  await expect.poll(async () => (await naTela(caio, TEO_NA_COZINHA.x, TEO_NA_COZINHA.y)).x, { timeout: ESPERA }).toBeGreaterThan(0)
  await jogadora.waitForTimeout(800)
  const portaAberta = await corNoChao(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y)

  // 1) O mestre escolhe a Chave geral com Selecionar e liga Energia → Desligada na ficha dela.
  await pickTool(mestre, 'Selecionar')
  const naChave = await noMapaDoMestre(mestre, CHAVE)
  await mestre.mouse.click(naChave.x, naChave.y)
  const estado = mestre.getByLabel('Muda o estado')
  await expect(estado, 'escolher a alavanca deveria mostrar "Muda o estado"').toBeVisible()
  await estado.selectOption({ label: 'Energia' })
  // O chat do mestre também tem um "Para" (sussurro, item 41, 22/12/2026): o da alavanca é o da seção Muda o mundo, a
  // <section> mais perto do "Muda o estado".
  const mudaOMundo = estado.locator('xpath=ancestor::section[1]')
  const para = mudaOMundo.getByLabel('Para', { exact: true })
  await expect(para).toHaveValue('Desligada')
  await expect(mestre.getByRole('checkbox', { name: 'Perguntar antes' })).toBeChecked()
  // Com "Liga a: Nenhuma", a ajuda fala do estado, não de uma porta; a frase de onde vem a lista fica à vista.
  await expect(mestre.getByText('Puxar a alavanca abre ou fecha esta porta')).toHaveCount(0)
  await expect(mestre.getByText(/Sem porta nem água/)).toBeVisible()
  // A frase de onde vem a lista é o balão do "?" da linha "Para": abre quando o mestre para o ponteiro em cima.
  await para.hover()
  await expect(mestre.getByText(/O que muda vem de Energia Desligada/)).toBeVisible()
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'programa-mestre-liga-1280.png') })
  // "Ao acionar" (19/12/2026) tem o próprio "Puxar de novo" (o radiogroup de "Mais opções"): a busca fica dentro da
  // seção Muda o mundo, e o campo dela é o select "Volta ao que era".
  const deNovo = mudaOMundo.getByRole('combobox', { name: 'Puxar de novo', exact: true })
  await expect(deNovo, 'o "Puxar de novo" da seção Muda o mundo começa em "Volta ao que era"').toHaveValue('volta')
  await deNovo.scrollIntoViewIfNeeded()
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'programa-mestre-ficha-rolada-1280.png') })

  // Vista VERMELHA: nada mudou ainda na tela da Bia.
  expect(distancia(await corNoChao(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y), portaAberta)).toBeLessThan(MUDOU)

  // 2) A Bia toca na Chave geral e puxa: só a mão dela e a frase de sempre.
  const chaveNaBia = await naTela(jogadora, CHAVE.x, CHAVE.y)
  await jogadora.mouse.click(chaveNaBia.x, chaveNaBia.y)
  await jogadora.getByRole('button', { name: 'Puxar a alavanca' }).click()
  await expect(jogadora.getByText('Você puxou a alavanca')).toBeVisible({ timeout: ESPERA })
  await expect(jogadora.getByText('Energia'), 'a Bia nunca lê o nome do estado').toHaveCount(0)
  if (PRINTS !== '') await jogadora.screenshot({ path: resolve(PRINTS, 'programa-jogadora-puxou-1280.png') })

  // 3) O pedido chega em Pedidos: quantas coisas mudam e quem fica preso; "Ver a lista" abre a lista no lugar.
  const pedido = mestre.getByText(/Bia puxou Chave geral\. Deixar mudar\? Energia: Ligada → Desligada · 2 coisas mudam\. Téo fica presa na Cozinha\./)
  await expect(pedido).toBeVisible({ timeout: ESPERA })
  await mestre.getByRole('button', { name: 'Ver a lista (2)' }).click()
  await expect(mestre.getByText(/A lista: Porta entre Salão e Cozinha tranca · Porta entre Entrada e Salão fecha\./)).toBeVisible()
  if (PRINTS !== '') await mestre.screenshot({ path: resolve(PRINTS, 'programa-mestre-pedido-1280.png') })

  // A folha de contato começa ANTES do Deixar: o quadro 0 é a porta aberta.
  const quadros: { src: string; legenda: string }[] = []
  const clip = async () => {
    const centro = await naTela(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y)
    return { x: Math.max(0, centro.x - 120), y: Math.max(0, centro.y - 90), width: 240, height: 180 }
  }
  const recorte = PRINTS === '' ? null : await clip()
  if (recorte !== null) {
    await jogadora.screenshot({ path: resolve(PRINTS, 'quadro-00.png'), clip: recorte })
    quadros.push({ src: 'quadro-00.png', legenda: 'ANTES do Deixar: a porta aberta' })
  }
  await mestre.getByRole('button', { name: 'Deixar', exact: true }).click()
  const inicio = Date.now()
  if (recorte !== null) {
    for (let i = 0; i < QUADROS; i++) {
      const src = `quadro-${String(i + 1).padStart(2, '0')}.png`
      const t = Date.now() - inicio
      await jogadora.screenshot({ path: resolve(PRINTS, src), clip: recorte })
      quadros.push({ src, legenda: `depois: ${(t / 1000).toFixed(2).replace('.', ',')} s` })
      await jogadora.waitForTimeout(ENTRE_QUADROS_MS)
    }
  }

  // 4) A porta que a Lara vê fecha e tranca na tela da Bia.
  await expect.poll(async () => distancia(await corNoChao(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y), portaAberta), { timeout: ESPERA, message: 'a porta da cozinha deveria fechar na tela da Bia' }).toBeGreaterThan(MUDOU)
  expect(Date.now() - inicio, 'a mudança termina em até 5 s (animação de ambiente)').toBeLessThan(5_000)

  // 5) Cada uma lê só o que a ficha dela percebeu: a Bia viu, o Caio ouviu. Nenhuma lê o estado nem o valor.
  await expect(jogadora.getByText('Uma porta trancou.')).toBeVisible({ timeout: ESPERA })
  await expect(caio.getByText('Você ouve uma tranca.')).toBeVisible({ timeout: ESPERA })
  await expect(caio.getByText('Uma porta trancou.')).toHaveCount(0)
  for (const tela of [jogadora, caio]) {
    for (const segredo of ['Energia', 'Desligada']) await expect(tela.getByText(segredo), segredo).toHaveCount(0)
  }
  const aviso = mestre.locator('.lb-toast').filter({ hasText: 'Energia: Ligada → Desligada, da Bia.' })
  await expect(aviso).toBeVisible()
  if (PRINTS !== '') {
    await jogadora.screenshot({ path: resolve(PRINTS, 'programa-jogadora-depois-1280.png') })
    await caio.screenshot({ path: resolve(PRINTS, 'programa-caio-depois-1280.png') })
    await mestre.screenshot({ path: resolve(PRINTS, 'programa-mestre-depois-1280.png') })
  }

  // 6) O Desfazer do mestre: o mundo volta e os recados saem da tela das duas.
  await aviso.getByRole('button', { name: 'Desfazer' }).click()
  await expect(jogadora.getByText('Uma porta trancou.')).toHaveCount(0, { timeout: ESPERA })
  await expect(caio.getByText('Você ouve uma tranca.')).toHaveCount(0, { timeout: ESPERA })
  await expect(mestre.getByText(/Desfeito: Energia: Ligada ← Desligada, da Bia\. Os recados dessa mudança saíram da tela deles\./)).toBeVisible()
  await expect.poll(async () => distancia(await corNoChao(jogadora, MEIO_DO_VAO.x, MEIO_DO_VAO.y), portaAberta), { timeout: ESPERA, message: 'a porta deveria abrir de novo' }).toBeLessThan(MUDOU)

  if (PRINTS !== '') {
    await mestre.screenshot({ path: resolve(PRINTS, 'programa-mestre-desfeito-1280.png') })
    await jogadora.screenshot({ path: resolve(PRINTS, 'programa-jogadora-desfeito-1280.png') })
    await caio.screenshot({ path: resolve(PRINTS, 'programa-caio-desfeito-1280.png') })
    const prototipo = await mestre.context().newPage()
    await prototipo.setViewportSize(TELA)
    await prototipo.goto(urlDoArquivo(resolve('..', 'docs/design/imersao/mundo/index.html')).href)
    await prototipo.waitForTimeout(800)
    await prototipo.screenshot({ path: resolve(PRINTS, 'prototipo-1280.png') })
    await folha(prototipo, 'folha-de-contato', 'A tela da Bia: o quadro de ANTES (porta aberta) e os de depois do Deixar (tempo desde o clique)', quadros, 5)
    await folha(prototipo, 'folha-recados', 'Os recados: foto 8 do protótipo × as duas jogadoras do programa, cada uma com o seu, e o Desfazer que os recolhe', [
      { src: '../mundo/fotos/8-o-predio-respondeu.png', legenda: 'Protótipo, foto 8: cada tela recebe só o que a ficha percebe' },
      { src: 'programa-jogadora-puxou-1280.png', legenda: 'Programa, Bia toca a Chave geral: "Você puxou a alavanca"' },
      { src: 'programa-jogadora-depois-1280.png', legenda: 'Programa, Bia (Lara no Salão, vê a porta): "Uma porta trancou."' },
      { src: 'programa-caio-depois-1280.png', legenda: 'Programa, Caio (Téo na Cozinha, atrás do biombo): "Você ouve uma tranca."' },
      { src: 'programa-jogadora-desfeito-1280.png', legenda: 'Programa, Bia depois do Desfazer: o recado saiu e a porta abriu de novo' },
      { src: 'programa-caio-desfeito-1280.png', legenda: 'Programa, Caio depois do Desfazer: o recado saiu' },
    ], 2)
    await folha(prototipo, 'folha-lado-a-lado', 'Protótipo × programa: o pedido conta o que muda e avisa quem fica preso; a ficha da alavanca; o aviso da Bia e o Desfazer', [
      { src: '../mundo/fotos/4-avisa-antes-de-prender-alguem.png', legenda: 'Protótipo, foto 4: o pedido avisa quem fica preso' },
      { src: 'programa-mestre-pedido-1280.png', legenda: 'Programa: "2 coisas mudam", "Téo fica presa na Cozinha" e a lista aberta' },
      { src: 'programa-mestre-liga-1280.png', legenda: 'Programa: o "?" de "Para" abre "O que muda vem de Energia Desligada…"' },
      { src: 'programa-mestre-ficha-rolada-1280.png', legenda: 'Programa: a ficha rolada até "Puxar de novo"; com "Liga a: Nenhuma" a ajuda diz "Sem porta nem água"' },
      { src: 'programa-mestre-depois-1280.png', legenda: 'Programa: o aviso "Energia: Ligada → Desligada, da Bia." com Desfazer' },
      { src: 'programa-mestre-desfeito-1280.png', legenda: 'Programa: Desfeito, da Bia; os recados saíram da tela delas' },
    ], 2)
    await prototipo.close()
  }
})
