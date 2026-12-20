// OS 6 MÓVEIS DE IMAGEM DO LOTE 1 DA TAVERNA NO APP DE VERDADE (20/12/2026, encaixados no 3c4d48d19): a prateleira de
// garrafas, o banco de encosto alto, o barril no cavalete, a lareira de coifa, a lareira central e a mesa redonda de seis
// são PNG prontos do estúdio (`lib/mobilia/moveisDeImagem.ts`). O encaixe só provou a conta pura; aqui o mestre, só com
// cliques, abre a ferramenta Objetos, PROCURA cada um pelo nome no campo "Procurar objeto", acha, escolhe e põe no mapa
// com um clique. Depois a jornada LÊ o app e prova que os 6 saíram desenhados com a IMAGEM, e não com o glifo de linhas.
//
// COMO PROVA "DESENHADO COM A IMAGEM", sem gancho novo de produção:
//  1. A chave do móvel de imagem (`I|g<grade>|tipo|passos|passos|nivel`, `pixi/moveis/chaveDeImagem.ts`) só existe
//     depois que o PNG foi baixado e DECODIFICADO no navegador (`texturas/moveisDeImagem/carregador.ts`): antes disso a
//     chave é 'esperando' e sai o glifo. A jornada pergunta ao raster dos móveis, que o app já expõe às jornadas
//     (`rasterDosMoveis().guardada`, sem efeito colateral; `naFila` como nas jornadas do Meio-Termo), se a imagem de
//     cada um está guardada, com a fila vazia.
//  2. O print do mapa: dentro da pegada de cada móvel, a variedade de cores (cores distintas em 4 bits por canal). O
//     glifo de linhas é chapado (poucas cores); o PNG pintado tem dezenas. O limiar foi medido nas duas corridas (com e
//     sem o PNG) e está em `VARIEDADE_MINIMA`.
//  E 0 erro no console da página do mestre.
//
// A LAREIRA CENTRAL tem pegada 2 x 2 e imagem 3 x 3 (o anel de lajes): o toque no anel, fora da pegada, não escolhe
// nem arrasta a lareira, o toque no meio escolhe e arrasta, e o anel não prende o clique de pôr outro objeto ali.
//
// Nenhum setState: o mapa do mestre só é LIDO (a câmera, para mirar o clique, os móveis e a seleção).
//
// VERMELHO (a prova de que a jornada enxerga a falta da imagem): `LAB_SEM_PNG=<tipo>[,<tipo>...]` bloqueia o PNG
// desses tipos na rede da página; o móvel fica no glifo e a jornada tem de falhar.
// FOTO: `LAB_FOTO_MOVEIS_DE_IMAGEM=<arquivo.png>` guarda o print do mapa com os 6 postos.
//
// COMO RODAR (porta própria, 1 worker):
//   LAB_PORTA=1477 PW_WORKERS=1 LAB_NAVEGADOR=<headless_shell 1243> npx playwright test e2e/task-jornada-moveis-de-imagem.spec.ts
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off' })

const AVENTURA = 'TESTE-CLAUDE Moveis de imagem'
const ID_CENA = 'scene_moveis_de_imagem'
const CHAVE_DO_MAPA = 'map_moveis_de_imagem'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const COLUNAS = 20
const LINHAS = 12
const LARGURA = COLUNAS * GRADE
const ALTURA = LINHAS * GRADE
const ESPERA = 20_000
/** Os níveis de resolução da chave (`nivelDeResolucao`: de 1 ao máximo); a jornada pergunta por todos. */
const NIVEIS_DA_CHAVE = 16
/** A parte do meio da pegada que o print lê (a beira pega o chão e o contorno). */
const MIOLO_DA_PEGADA = 0.8
/**
 * Cores distintas (4 bits por canal) que o miolo da pegada tem de ter para contar como imagem pintada. Medido em
 * 20/12/2026 com o zoom de chegada (81%): com o PNG, de 21 (o banco, fino) a 107 (a lareira de coifa); no glifo de
 * linhas (PNG bloqueado), 5 no banco e 15 na lareira central (o chão e a grade nos cantos da pegada redonda contam).
 */
const VARIEDADE_MINIMA = 18
/** No anel de lajes da lareira central: 1,25 casa do meio (a pegada vai a 1, a imagem a 1,5). */
const NO_ANEL_EM_CASAS = 1.25
const PAUSA_ANTES_DE_SOLTAR_MS = 150

const SEM_PNG = process.env.LAB_SEM_PNG ?? ''
const FOTO = process.env.LAB_FOTO_MOVEIS_DE_IMAGEM ?? ''

type Ponto = { x: number; y: number }

interface Peca {
  readonly tipo: string
  /** O nome que o mestre vê na lista do Objeto e digita na busca. */
  readonly nome: string
  /** Onde o clique põe (px do mapa), longe dos outros. */
  readonly em: Ponto
}

const PECAS: readonly Peca[] = [
  { tipo: 'prateleiraDeGarrafas', nome: 'Prateleira de garrafas', em: { x: 250, y: 125 } },
  { tipo: 'bancoDeEncosto', nome: 'Banco de encosto alto', em: { x: 550, y: 125 } },
  { tipo: 'barrilNoCavalete', nome: 'Barril no cavalete', em: { x: 825, y: 125 } },
  { tipo: 'lareiraDeCoifa', nome: 'Lareira de coifa', em: { x: 250, y: 400 } },
  { tipo: 'lareiraCentral', nome: 'Lareira central', em: { x: 550, y: 400 } },
  { tipo: 'mesaRedondaDeSeis', nome: 'Mesa redonda de seis', em: { x: 825, y: 400 } },
]

interface MovelLido {
  readonly id: string
  readonly tipo: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly rotation: number
}

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

/** A sala vazia: o chão e as quatro paredes da borda, sem objeto nenhum. */
function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, COLUNAS, LINHAS, GRADE)
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: LARGURA / 2, cy: ALTURA / 2, w: LARGURA - 20, h: ALTURA - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, LARGURA, 0), parede('w-l', LARGURA, 0, LARGURA, ALTURA), parede('w-s', LARGURA, ALTURA, 0, ALTURA), parede('w-o', 0, ALTURA, 0, 0)],
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_moveis_de_imagem', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${PASTA}/map.json`]: serializeMap(mapa()), [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

/** A câmera do editor agora (só lida da store, como as outras jornadas do mestre). */
async function aCamera(mestre: Page): Promise<{ x: number; y: number; scale: number }> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { x, y, scale } = mapas.useMapStore.getState().camera
    return { x, y, scale }
  })
}

/** Mundo → tela do mestre. */
async function naTela(mestre: Page, p: Ponto): Promise<Ponto> {
  const caixa = await mestre.locator('canvas').first().boundingBox()
  if (caixa === null) throw new Error('régua: o canvas do mestre não tem caixa')
  const c = await aCamera(mestre)
  return { x: caixa.x + p.x * c.scale + c.x, y: caixa.y + p.y * c.scale + c.y }
}

/** Os objetos do mapa e a seleção, só leitura. */
async function lerOMapa(mestre: Page): Promise<{ moveis: MovelLido[]; selecao: string[] }> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    const { map, selection } = mapas.useMapStore.getState()
    return {
      moveis: map.props.map((p) => ({ id: p.id, tipo: p.mobilia ?? '', x: p.x, y: p.y, width: p.width, height: p.height, rotation: p.rotation ?? 0 })),
      selecao: selection.map((s) => s.id),
    }
  })
}

/**
 * O raster dos móveis: a fila e, por objeto, se a imagem do PNG dele está guardada (a chave `I|` em algum nível).
 * `guardada` não mexe no cache nem pede nada: a jornada só pergunta o que o app já desenhou.
 */
async function oQueORasterTem(mestre: Page, niveis: number): Promise<{ naFila: number; comImagem: Record<string, boolean> }> {
  return mestre.evaluate(async (quantos) => {
    const achar = (caminho: string): string => performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === caminho) ?? caminho
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ achar('/src/stores/mapStore.ts'))
    const doRaster: typeof import('/src/pixi/rasterDosMoveis.ts') = await import(/* @vite-ignore */ achar('/src/pixi/rasterDosMoveis.ts'))
    const daChave: typeof import('/src/pixi/moveis/chaveDoMovel.ts') = await import(/* @vite-ignore */ achar('/src/pixi/moveis/chaveDoMovel.ts'))
    const { map } = mapas.useMapStore.getState()
    const raster = doRaster.rasterDosMoveis()
    const comImagem: Record<string, boolean> = {}
    for (const p of map.props) {
      if (p.mobilia === undefined) continue
      // O mesmo texto de `chaveDoMovelDeImagem`: a pegada em casas, no passo da chave.
      const casasW = Math.max(daChave.PASSO_DAS_CASAS, p.width / map.grid)
      const casasH = Math.max(daChave.PASSO_DAS_CASAS, p.height / map.grid)
      const base = ['I', `g${map.grid}`, p.mobilia, daChave.passosNaChave(casasW), daChave.passosNaChave(casasH)].join('|')
      comImagem[p.id] = Array.from({ length: quantos }, (_, i) => `${base}|${i + 1}`).some((texto) => raster.guardada(texto))
    }
    return { naFila: raster.naFila, comImagem }
  }, niveis)
}

/** O retângulo da tela de um pedaço do mapa (sem giro: nenhum destes nasce girado na sala sem giro). */
async function retanguloNaTela(mestre: Page, cx: number, cy: number, w: number, h: number): Promise<{ x: number; y: number; width: number; height: number }> {
  const a = await naTela(mestre, { x: cx - w / 2, y: cy - h / 2 })
  const b = await naTela(mestre, { x: cx + w / 2, y: cy + h / 2 })
  return { x: Math.round(a.x), y: Math.round(a.y), width: Math.max(1, Math.round(b.x - a.x)), height: Math.max(1, Math.round(b.y - a.y)) }
}

/** No print do mapa, as cores distintas (4 bits por canal) no miolo da pegada de cada móvel. */
async function variedadeNaPegada(mestre: Page, moveis: readonly MovelLido[]): Promise<Record<string, number>> {
  const mapaNaTela = await retanguloNaTela(mestre, LARGURA / 2, ALTURA / 2, LARGURA, ALTURA)
  const png = await mestre.screenshot({ clip: mapaNaTela })
  const caixas: { id: string; x: number; y: number; w: number; h: number }[] = []
  for (const m of moveis) {
    const r = await retanguloNaTela(mestre, m.x, m.y, m.width * MIOLO_DA_PEGADA, m.height * MIOLO_DA_PEGADA)
    caixas.push({ id: m.id, x: r.x - mapaNaTela.x, y: r.y - mapaNaTela.y, w: r.width, h: r.height })
  }
  return mestre.evaluate(async ({ b64, caixas }) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const tela = document.createElement('canvas')
    tela.width = img.width
    tela.height = img.height
    const g = tela.getContext('2d')
    if (g === null) throw new Error('sem canvas 2d')
    g.drawImage(img, 0, 0)
    const saida: Record<string, number> = {}
    for (const c of caixas) {
      const d = g.getImageData(c.x, c.y, c.w, c.h).data
      const cores = new Set<number>()
      for (let i = 0; i < d.length; i += 4) cores.add((((d[i] ?? 0) >> 4) << 8) | (((d[i + 1] ?? 0) >> 4) << 4) | ((d[i + 2] ?? 0) >> 4))
      saida[c.id] = cores.size
    }
    return saida
  }, { b64: png.toString('base64'), caixas })
}

/** O gesto de verdade: aperta, arrasta em passos e solta. */
async function arrastar(mestre: Page, de: Ponto, para: Ponto): Promise<void> {
  const a = await naTela(mestre, de)
  const b = await naTela(mestre, para)
  await mestre.mouse.move(a.x, a.y)
  await mestre.mouse.down()
  await mestre.mouse.move(b.x, b.y, { steps: 10 })
  await mestre.waitForTimeout(PAUSA_ANTES_DE_SOLTAR_MS)
  await mestre.mouse.up()
}

/** Objetos > procurar pelo nome > o rádio do nome > um clique no mapa. */
async function porPeloNome(mestre: Page, nome: string, em: Ponto): Promise<void> {
  await mestre.getByLabel('Procurar objeto').fill(nome)
  const achado = mestre.getByRole('radio', { name: nome, exact: true })
  await expect(achado, `a busca "${nome}" deveria achar o objeto na lista`).toBeVisible({ timeout: ESPERA })
  await achado.click()
  const p = await naTela(mestre, em)
  await mestre.mouse.click(p.x, p.y)
}

test('os 6 móveis de imagem da taverna: achados pela busca, postos pelo clique e desenhados com o PNG, só com cliques', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  // O vite numa porta própria compila tudo na primeira navegação (cache frio).
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize({ width: 1280, height: 800 })
  const erros: string[] = []
  mestre.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })
  mestre.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`))
  // Só o `fetch` da imagem (sem query): o `?url` do Vite é o módulo que dá o endereço, e bloqueá-lo derruba o raster inteiro.
  for (const tipo of SEM_PNG.split(',').filter((t) => t !== '')) {
    await mestre.route((url) => url.pathname.endsWith(`/moveisDeImagem/imagens/${tipo}.png`) && url.search === '', (rota) => rota.abort())
  }

  await abrirAventuraDeMentira(mestre, disco(), AVENTURA, 'IMAGEM1')
  await esconderColunaDireita(mestre)
  await expect(mestre.locator('canvas').first()).toBeVisible({ timeout: ESPERA })

  // 1) A ferramenta Objetos; cada peça pelo nome na busca, escolhida e posta com um clique.
  await pickTool(mestre, 'Objetos')
  for (const peca of PECAS) {
    await porPeloNome(mestre, peca.nome, peca.em)
    await expect
      .poll(async () => (await lerOMapa(mestre)).moveis.filter((m) => m.tipo === peca.tipo).length, { message: `o clique com "${peca.nome}" deveria pôr um no mapa`, timeout: ESPERA })
      .toBe(1)
  }
  await mestre.keyboard.press('Escape')
  const { moveis } = await lerOMapa(mestre)
  const postos = PECAS.map((peca) => moveis.find((m) => m.tipo === peca.tipo))
  expect(postos.every((m) => m !== undefined), `os 6 deveriam estar no mapa: ${JSON.stringify(moveis)}`).toBe(true)
  const seis = moveis.filter((m) => PECAS.some((p) => p.tipo === m.tipo))

  // 2) Desenhados com a imagem: a chave do PNG guardada no raster para os 6, com a fila vazia. Sem o PNG (o modo
  //    vermelho), espera o mesmo tempo e segue: as duas provas são medidas antes de reprovar.
  const ate = Date.now() + ESPERA
  let desenho = await oQueORasterTem(mestre, NIVEIS_DA_CHAVE)
  while (!(desenho.naFila === 0 && seis.every((m) => desenho.comImagem[m.id] === true)) && Date.now() < ate) {
    await mestre.waitForTimeout(250)
    desenho = await oQueORasterTem(mestre, NIVEIS_DA_CHAVE)
  }
  const semImagem = seis.filter((m) => desenho.comImagem[m.id] !== true).map((m) => m.tipo)

  // 3) O print confirma: o miolo de cada pegada é pintado (muitas cores), não o glifo chapado.
  await mestre.mouse.move(5, 5)
  await mestre.waitForTimeout(500)
  const variedade = await variedadeNaPegada(mestre, seis)
  const pobres = seis.filter((m) => (variedade[m.id] ?? 0) < VARIEDADE_MINIMA).map((m) => `${m.tipo}=${variedade[m.id] ?? 0}`)
  console.log(`fila do raster ${desenho.naFila}; sem a chave da imagem: [${semImagem.join(', ')}]`)
  console.log(`variedade de cores no miolo da pegada: ${seis.map((m) => `${m.tipo}=${variedade[m.id] ?? 0}`).join(', ')}`)
  expect(semImagem, 'os 6 deveriam sair desenhados com o PNG do estúdio (a chave da imagem guardada no raster)').toEqual([])
  expect(desenho.naFila, 'a fila do raster dos móveis deveria esvaziar').toBe(0)
  expect(pobres, `o miolo da pegada deveria ter ao menos ${VARIEDADE_MINIMA} cores (imagem pintada)`).toEqual([])
  if (FOTO !== '') await mestre.screenshot({ path: FOTO, clip: await retanguloNaTela(mestre, LARGURA / 2, ALTURA / 2, LARGURA, ALTURA) })

  // 4) A lareira central: pegada 2 x 2, imagem 3 x 3. O anel (fora da pegada) não escolhe nem arrasta; o meio sim.
  const lareira = seis.find((m) => m.tipo === 'lareiraCentral')
  if (lareira === undefined) throw new Error('sem a lareira central')
  expect({ w: lareira.width, h: lareira.height }, 'a pegada da lareira central é 2 x 2 casas').toEqual({ w: 2 * GRADE, h: 2 * GRADE })
  const noAnel: Ponto = { x: lareira.x + NO_ANEL_EM_CASAS * GRADE, y: lareira.y }
  await pickTool(mestre, 'Selecionar')
  const pAnel = await naTela(mestre, noAnel)
  await mestre.mouse.click(pAnel.x, pAnel.y)
  await mestre.waitForTimeout(300)
  expect((await lerOMapa(mestre)).selecao, 'o clique no anel de lajes (fora da pegada) não escolhe a lareira').not.toContain(lareira.id)
  const pMeio = await naTela(mestre, lareira)
  await mestre.mouse.click(pMeio.x, pMeio.y)
  await expect.poll(async () => (await lerOMapa(mestre)).selecao, { message: 'o clique no meio escolhe a lareira', timeout: ESPERA }).toContain(lareira.id)
  await mestre.keyboard.press('Escape')
  await arrastar(mestre, noAnel, { x: noAnel.x + GRADE, y: noAnel.y + GRADE })
  await mestre.keyboard.press('Escape')
  const depoisDoAnel = (await lerOMapa(mestre)).moveis.find((m) => m.id === lareira.id)
  expect(depoisDoAnel === undefined ? null : { x: depoisDoAnel.x, y: depoisDoAnel.y }, 'arrastar a partir do anel não leva a lareira').toEqual({ x: lareira.x, y: lareira.y })
  await arrastar(mestre, lareira, { x: lareira.x + GRADE, y: lareira.y })
  await expect
    .poll(async () => (await lerOMapa(mestre)).moveis.find((m) => m.id === lareira.id)?.x ?? lareira.x, { message: 'arrastar a partir do meio leva a lareira uma casa', timeout: ESPERA })
    .toBeGreaterThan(lareira.x + GRADE / 2)
  // Volta ao lugar pelo Ctrl+Z: o anel fica de novo em `noAnel`.
  await mestre.keyboard.press('Control+z')
  await expect.poll(async () => (await lerOMapa(mestre)).moveis.find((m) => m.id === lareira.id)?.x, { timeout: ESPERA }).toBe(lareira.x)

  // 5) O anel não prende o clique de pôr: o barril posto no anel nasce (a pegada da lareira é que prende).
  await pickTool(mestre, 'Objetos')
  await porPeloNome(mestre, 'Barril no cavalete', noAnel)
  await expect
    .poll(async () => (await lerOMapa(mestre)).moveis.filter((m) => m.tipo === 'barrilNoCavalete').length, { message: 'o clique no anel com o barril deveria pôr o barril', timeout: ESPERA })
    .toBe(2)

  expect(erros, 'nenhum erro no console da página do mestre').toEqual([])
})
