// OS MÓVEIS DE IMAGEM DAS 8 SALAS NO APP DE VERDADE (20/12/2026): os 133 objetos do estúdio dos lotes 1 e 2 da taverna,
// sala de estar, quarto, cozinha, banheiro, loja, adega e oficina (`lib/mobilia/doMovelDeImagem/`, gerados por
// `scripts/importar-moveis-de-imagem.cjs`). O encaixe provou a conta pura (`moveisDeImagem.test.ts`); aqui o mestre, só
// com cliques, abre a ferramenta Objetos, PROCURA um de cada sala pelo nome no campo "Procurar objeto", escolhe e põe no
// mapa com um clique. Depois a jornada LÊ o app e prova que os 8 saíram desenhados com a IMAGEM, e não com o glifo.
//
// A prova é a da jornada do lote 1 da taverna (`task-jornada-moveis-de-imagem.spec.ts`): a chave do PNG guardada no
// raster dos móveis (`I|g<grade>|tipo|passos|passos|nivel`, só existe depois que o PNG foi decodificado), com a fila
// vazia, e a variedade de cores no miolo de cada pegada (o glifo de linhas é chapado). E 0 erro no console.
// Nenhum setState: o mapa do mestre só é LIDO (a câmera, para mirar o clique, e os móveis).
//
// VERMELHO: `LAB_SEM_PNG=<tipo>[,<tipo>...]` bloqueia o PNG desses tipos na rede; o móvel fica no glifo e a jornada falha.
// FOLHA: `LAB_FOLHA_MOVEIS_DAS_SALAS=<arquivo.png>` liga o 2º teste: um mapa com os 133 já postos (pelo arquivo do
// mapa, uma fileira por sala), cada um com o nome por cima, e o print do mapa inteiro nesse arquivo.
//
// COMO RODAR (porta própria, 1 worker):
//   LAB_PORTA=1496 PW_WORKERS=1 LAB_NAVEGADOR=<chrome 1243> npx playwright test e2e/task-jornada-moveis-das-salas.spec.ts
import { test, expect, type Page } from '@playwright/test'
import { IDS_DOS_MOVEIS_DAS_SALAS } from '../src/lib/mobilia/doMovelDeImagem/ids'
import { MOVEIS_DAS_SALAS, SALAS_DOS_MOVEIS } from '../src/lib/mobilia/doMovelDeImagem/todos'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { criarMovel } from '../src/lib/mobilia'
import type { MapData, Prop, Wall } from '../src/types/map'
import { esconderColunaDireita } from './helpers/colunaDireita'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off' })

const AVENTURA = 'TESTE-CLAUDE Moveis das salas'
const ID_CENA = 'scene_moveis_das_salas'
const GRADE = 50
const ESPERA = 20_000
/** Os 133 PNG decodificam devagar na primeira vez (cache frio do vite). */
const ESPERA_DA_FOLHA = 90_000
/** Os níveis de resolução da chave (`nivelDeResolucao`: de 1 ao máximo); a jornada pergunta por todos. */
const NIVEIS_DA_CHAVE = 16
/** A parte do meio da pegada que o print lê (a beira pega o chão e o contorno). */
const MIOLO_DA_PEGADA = 0.8
/** O limiar da jornada do lote 1 (medido em 20/12/2026: PNG de 21 a 107 cores, glifo de 5 a 15). */
const VARIEDADE_MINIMA = 18

/** A sala da jornada: 20 x 12 casas. */
const COLUNAS = 20
const LINHAS = 12

/** A folha: 40 casas de largura, a fileira de cada sala embaixo da outra, 1 casa de vão e 1 de faixa para o nome. */
const COLUNAS_DA_FOLHA = 40
const VAO_EM_CASAS = 1
const FAIXA_DO_NOME_EM_CASAS = 0.6
const VIEWPORT_DA_FOLHA = { width: 2400, height: 1900 }

const SEM_PNG = process.env.LAB_SEM_PNG ?? ''
const FOLHA = process.env.LAB_FOLHA_MOVEIS_DAS_SALAS ?? ''

type Ponto = { x: number; y: number }

interface Peca {
  readonly tipo: string
  /** O nome que o mestre vê na lista do Objeto e digita na busca. */
  readonly nome: string
  readonly em: Ponto
}

/** Um de cada sala, 5 do lote 2 e 3 do lote 1, os de pegada de 1 a 2 casas (o miolo dá para medir). */
const PECAS: readonly Peca[] = [
  { tipo: 'reservadoMedieval', nome: 'Reservado de taverna', em: { x: 150, y: 150 } },
  { tipo: 'pianoDeCauda', nome: 'Piano de cauda', em: { x: 400, y: 150 } },
  { tipo: 'camaArmario', nome: 'Cama-armário', em: { x: 650, y: 150 } },
  { tipo: 'ilhaDeCozinha', nome: 'Ilha de cozinha', em: { x: 875, y: 150 } },
  { tipo: 'tinaComDossel', nome: 'Tina com dossel', em: { x: 150, y: 425 } },
  { tipo: 'gondola', nome: 'Gôndola de mercado', em: { x: 400, y: 425 } },
  { tipo: 'barrisEmDuasCamadas', nome: 'Barris em duas camadas', em: { x: 650, y: 425 } },
  { tipo: 'fornalhaDeAlquimista', nome: 'Fornalha de alquimista', em: { x: 875, y: 425 } },
]

interface MovelLido {
  readonly id: string
  readonly tipo: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

/** O chão e as quatro paredes da borda, com os objetos dados. */
function mapa(chave: string, colunas: number, linhas: number, props: readonly Prop[]): MapData {
  const largura = colunas * GRADE
  const altura = linhas * GRADE
  const base = createEmptyMap(chave, AVENTURA, colunas, linhas, GRADE)
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: largura / 2, cy: altura / 2, w: largura - 20, h: altura - 20 }, op: 'add', modifiers: {} }],
    walls: [parede('w-n', 0, 0, largura, 0), parede('w-l', largura, 0, largura, altura), parede('w-s', largura, altura, 0, altura), parede('w-o', 0, altura, 0, 0)],
    props: [...props],
  }
}

function disco(chave: string, dados: MapData): Record<string, string> {
  const pasta = `C:/appdata/maps/${chave}`
  const aventura = { version: 1, id: `adv_${chave}`, name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }] }
  return { [`${pasta}/map.json`]: serializeMap(dados), [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2) }
}

interface NaFolha {
  readonly props: Prop[]
  readonly nomes: { readonly texto: string; readonly x: number; readonly y: number }[]
  readonly linhas: number
}

/** Os 133 em fileiras, uma sala depois da outra; o nome de cada um fica na faixa embaixo dele. */
function montarFolha(): NaFolha {
  const props: Prop[] = []
  const nomes: { texto: string; x: number; y: number }[] = []
  let y = VAO_EM_CASAS
  for (const { sala, ids } of SALAS_DOS_MOVEIS) {
    nomes.push({ texto: sala.toUpperCase(), x: VAO_EM_CASAS, y })
    y += FAIXA_DO_NOME_EM_CASAS
    let x = VAO_EM_CASAS
    let alturaDaFileira = 0
    for (const id of ids) {
      const { largura, altura } = MOVEIS_DAS_SALAS[id].tamanho
      if (x + largura > COLUNAS_DA_FOLHA - VAO_EM_CASAS) {
        y += alturaDaFileira + FAIXA_DO_NOME_EM_CASAS + VAO_EM_CASAS
        x = VAO_EM_CASAS
        alturaDaFileira = 0
      }
      props.push(criarMovel(id, { x: (x + largura / 2) * GRADE, y: (y + altura / 2) * GRADE }, GRADE, `f-${id}`))
      nomes.push({ texto: MOVEIS_DAS_SALAS[id].rotulo, x, y: y + altura })
      x += largura + VAO_EM_CASAS
      alturaDaFileira = Math.max(alturaDaFileira, altura)
    }
    y += alturaDaFileira + FAIXA_DO_NOME_EM_CASAS + VAO_EM_CASAS
  }
  return { props, nomes, linhas: Math.ceil(y) }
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

async function lerOsMoveis(mestre: Page): Promise<MovelLido[]> {
  return mestre.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    return mapas.useMapStore.getState().map.props.map((p) => ({ id: p.id, tipo: p.mobilia ?? '', x: p.x, y: p.y, width: p.width, height: p.height }))
  })
}

/** O raster dos móveis: a fila e, por objeto, se a imagem do PNG dele está guardada (a chave `I|` em algum nível). */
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
      const casasW = Math.max(daChave.PASSO_DAS_CASAS, p.width / map.grid)
      const casasH = Math.max(daChave.PASSO_DAS_CASAS, p.height / map.grid)
      const base = ['I', `g${map.grid}`, p.mobilia, daChave.passosNaChave(casasW), daChave.passosNaChave(casasH)].join('|')
      comImagem[p.id] = Array.from({ length: quantos }, (_, i) => `${base}|${i + 1}`).some((texto) => raster.guardada(texto))
    }
    return { naFila: raster.naFila, comImagem }
  }, niveis)
}

/** Espera o raster desenhar a imagem de todos os `ids` com a fila vazia (ou o tempo acabar) e diz quem ficou sem. */
async function esperarAsImagens(mestre: Page, ids: readonly string[], ate: number): Promise<{ naFila: number; semImagem: string[] }> {
  let desenho = await oQueORasterTem(mestre, NIVEIS_DA_CHAVE)
  while (!(desenho.naFila === 0 && ids.every((id) => desenho.comImagem[id] === true)) && Date.now() < ate) {
    await mestre.waitForTimeout(250)
    desenho = await oQueORasterTem(mestre, NIVEIS_DA_CHAVE)
  }
  return { naFila: desenho.naFila, semImagem: ids.filter((id) => desenho.comImagem[id] !== true) }
}

async function retanguloNaTela(mestre: Page, cx: number, cy: number, w: number, h: number): Promise<{ x: number; y: number; width: number; height: number }> {
  const a = await naTela(mestre, { x: cx - w / 2, y: cy - h / 2 })
  const b = await naTela(mestre, { x: cx + w / 2, y: cy + h / 2 })
  return { x: Math.round(a.x), y: Math.round(a.y), width: Math.max(1, Math.round(b.x - a.x)), height: Math.max(1, Math.round(b.y - a.y)) }
}

/** No print da sala, as cores distintas (4 bits por canal) no miolo da pegada de cada móvel. */
async function variedadeNaPegada(mestre: Page, moveis: readonly MovelLido[]): Promise<Record<string, number>> {
  const sala = await retanguloNaTela(mestre, (COLUNAS * GRADE) / 2, (LINHAS * GRADE) / 2, COLUNAS * GRADE, LINHAS * GRADE)
  const png = await mestre.screenshot({ clip: sala })
  const caixas: { id: string; x: number; y: number; w: number; h: number }[] = []
  for (const m of moveis) {
    const r = await retanguloNaTela(mestre, m.x, m.y, m.width * MIOLO_DA_PEGADA, m.height * MIOLO_DA_PEGADA)
    caixas.push({ id: m.id, x: r.x - sala.x, y: r.y - sala.y, w: r.width, h: r.height })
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

function ouvirErros(mestre: Page): string[] {
  const erros: string[] = []
  mestre.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })
  mestre.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`))
  return erros
}

test('um móvel de cada uma das 8 salas: achado pela busca, posto pelo clique e desenhado com o PNG, só com cliques', async ({ page: mestre }) => {
  test.setTimeout(240_000)
  mestre.setDefaultTimeout(15_000)
  // O vite numa porta própria compila tudo na primeira navegação (cache frio).
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize({ width: 1280, height: 800 })
  const erros = ouvirErros(mestre)
  // Só o `fetch` da imagem (sem query): o `?url` do Vite é o módulo que dá o endereço.
  for (const tipo of SEM_PNG.split(',').filter((t) => t !== '')) {
    await mestre.route((url) => url.pathname.endsWith(`/moveisDeImagem/imagens/${tipo}.png`) && url.search === '', (rota) => rota.abort())
  }

  await abrirAventuraDeMentira(mestre, disco('map_moveis_das_salas', mapa('map_moveis_das_salas', COLUNAS, LINHAS, [])), AVENTURA, 'SALAS1')
  await esconderColunaDireita(mestre)
  await expect(mestre.locator('canvas').first()).toBeVisible({ timeout: ESPERA })

  // 1) A ferramenta Objetos; cada peça pelo nome na busca, escolhida e posta com um clique.
  await pickTool(mestre, 'Objetos')
  for (const peca of PECAS) {
    await mestre.getByLabel('Procurar objeto').fill(peca.nome)
    const achado = mestre.getByRole('radio', { name: peca.nome, exact: true })
    await expect(achado, `a busca "${peca.nome}" deveria achar o objeto na lista`).toBeVisible({ timeout: ESPERA })
    await achado.click()
    const p = await naTela(mestre, peca.em)
    await mestre.mouse.click(p.x, p.y)
    await expect
      .poll(async () => (await lerOsMoveis(mestre)).filter((m) => m.tipo === peca.tipo).length, { message: `o clique com "${peca.nome}" deveria pôr um no mapa`, timeout: ESPERA })
      .toBe(1)
  }
  await mestre.keyboard.press('Escape')
  const oito = (await lerOsMoveis(mestre)).filter((m) => PECAS.some((p) => p.tipo === m.tipo))
  expect(oito.map((m) => m.tipo).sort(), 'os 8 deveriam estar no mapa').toEqual(PECAS.map((p) => p.tipo).sort())
  // A pegada posta é a da ficha (a do `.json` do estúdio).
  for (const m of oito) {
    const tipo = IDS_DOS_MOVEIS_DAS_SALAS.find((id) => id === m.tipo)
    if (tipo === undefined) throw new Error(`${m.tipo} não é das 8 salas`)
    const { largura, altura } = MOVEIS_DAS_SALAS[tipo].tamanho
    expect({ w: m.width, h: m.height }, m.tipo).toEqual({ w: largura * GRADE, h: altura * GRADE })
  }

  // 2) Desenhados com a imagem; 3) o print confirma (o miolo pintado, não o glifo chapado).
  const { naFila, semImagem } = await esperarAsImagens(mestre, oito.map((m) => m.id), Date.now() + ESPERA)
  await mestre.mouse.move(5, 5)
  await mestre.waitForTimeout(500)
  const variedade = await variedadeNaPegada(mestre, oito)
  const pobres = oito.filter((m) => (variedade[m.id] ?? 0) < VARIEDADE_MINIMA).map((m) => `${m.tipo}=${variedade[m.id] ?? 0}`)
  console.log(`fila do raster ${naFila}; sem a chave da imagem: [${oito.filter((m) => semImagem.includes(m.id)).map((m) => m.tipo).join(', ')}]`)
  console.log(`variedade de cores no miolo da pegada: ${oito.map((m) => `${m.tipo}=${variedade[m.id] ?? 0}`).join(', ')}`)
  expect(semImagem, 'os 8 deveriam sair desenhados com o PNG do estúdio (a chave da imagem guardada no raster)').toEqual([])
  expect(naFila, 'a fila do raster dos móveis deveria esvaziar').toBe(0)
  expect(pobres, `o miolo da pegada deveria ter ao menos ${VARIEDADE_MINIMA} cores (imagem pintada)`).toEqual([])
  expect(erros, 'nenhum erro no console da página do mestre').toEqual([])
})

test('a folha: os 133 móveis das 8 salas desenhados pelo programa, com o nome de cada um', async ({ page: mestre }) => {
  test.skip(FOLHA === '', 'só com LAB_FOLHA_MOVEIS_DAS_SALAS=<arquivo.png>')
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  await mestre.setViewportSize(VIEWPORT_DA_FOLHA)
  const erros = ouvirErros(mestre)
  const folha = montarFolha()
  await abrirAventuraDeMentira(mestre, disco('map_folha_das_salas', mapa('map_folha_das_salas', COLUNAS_DA_FOLHA, folha.linhas, folha.props)), AVENTURA, 'SALAS2')
  await esconderColunaDireita(mestre)
  await expect(mestre.locator('canvas').first()).toBeVisible({ timeout: ESPERA })
  expect(await lerOsMoveis(mestre), 'os 133 no mapa').toHaveLength(IDS_DOS_MOVEIS_DAS_SALAS.length)

  const { naFila, semImagem } = await esperarAsImagens(mestre, folha.props.map((p) => p.id), Date.now() + ESPERA_DA_FOLHA)
  console.log(`folha: fila do raster ${naFila}; sem a imagem: [${semImagem.join(', ')}]`)

  // Os nomes por cima do canvas, só na página do teste (DOM, nenhum estado do app).
  const posicoes: { texto: string; x: number; y: number }[] = []
  for (const n of folha.nomes) {
    const p = await naTela(mestre, { x: n.x * GRADE, y: n.y * GRADE })
    posicoes.push({ texto: n.texto, x: p.x, y: p.y })
  }
  await mestre.evaluate((nomes) => {
    for (const n of nomes) {
      const rotulo = document.createElement('div')
      rotulo.textContent = n.texto
      rotulo.style.cssText = `position:fixed;left:${n.x}px;top:${n.y}px;font:11px sans-serif;color:#fff;background:rgba(0,0,0,.6);padding:0 2px;pointer-events:none;z-index:99999;white-space:nowrap`
      document.body.appendChild(rotulo)
    }
  }, posicoes)
  await mestre.mouse.move(2, 2)
  await mestre.waitForTimeout(500)
  const mapaInteiro = await retanguloNaTela(mestre, (COLUNAS_DA_FOLHA * GRADE) / 2, (folha.linhas * GRADE) / 2, COLUNAS_DA_FOLHA * GRADE, folha.linhas * GRADE)
  await mestre.screenshot({ path: FOLHA, clip: mapaInteiro })
  expect(semImagem, 'os 133 deveriam sair com o PNG').toEqual([])
  expect(erros, 'nenhum erro no console da página do mestre').toEqual([])
})
