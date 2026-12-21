// INTERIORES PRONTOS (Cidade viva, parte 4, I3; pedido do dono de 17/12/2026: "interior de casa ter tipo alguns interiores
// pre prontos ... seria legal poder clicar e escolher um modelo e eu ir mudando"). Só com cliques, numa cópia da vila com
// duas casas vazias (salas retangulares, chão de madeira, porta na borda de baixo): o mestre abre a Casa 1, clica em
// Mobiliar e escolhe Quarto; a cama sai encostada na parede e a frente da porta fica livre. "Outra versão" muda o
// arranjo e passa a uma variante do Quarto, cujo nome aparece no status e no cartão; um clique na miniatura de outra
// versão, na grade "Versões", põe aquela, com o nome no status. A estrela "Guardar este arranjo" guarda a receita com o
// nome "Quarto do Jorge" ("Meus arranjos", 18/12/2026); Ctrl+Z deixa a sala vazia. Depois mobilia a Casa 1 com o Quarto
// e a Casa 2 pelo cartão "Quarto do Jorge" de Meus arranjos (a mesma versão, o mesmo arranjo, o cartão marcado) e
// arrasta a cama.
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). Todo gesto é clique, tecla
// ou arrasto na tela; o mapa da store só é LIDO, para medir onde os móveis ficaram (nada é escrito por código).
//
// COMO RODAR (de client/): npx playwright test e2e/interior-jornada.spec.ts
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { modeloDeInterior } from '../src/regras/interior/modelos'
import type { MapData, Region, Wall } from '../src/types/map'
import { naTela } from './helpers/corNaTela'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Vila dos interiores'
const CHAVE_DO_MAPA = 'map_interior'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_interior'
const G = 50
/** Folga de conta, em px, para "encostada na parede". */
const ENCOSTO = 2

interface Casa {
  readonly id: string
  readonly nome: string
  readonly x1: number
  readonly x2: number
  /** O x do começo da porta (1 casa de largura) na parede de baixo. */
  readonly porta: number
}

const CASA_1: Casa = { id: 'r-casa-1', nome: 'Casa 1', x1: 0, x2: 6 * G, porta: 2 * G }
const CASA_2: Casa = { id: 'r-casa-2', nome: 'Casa 2', x1: 8 * G, x2: 14 * G, porta: 10 * G }
const ALTURA = 5 * G

function sala(c: Casa): Region {
  return {
    id: c.id,
    tag: 'sala',
    fillColor: '#8a6a44',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: c.nome },
    points: [{ x: c.x1, y: 0 }, { x: c.x2, y: 0 }, { x: c.x2, y: ALTURA }, { x: c.x1, y: ALTURA }],
  }
}

/** A parede de baixo da casa, com a porta vermelha (fechada) de 1 casa. */
function paredes(c: Casa): Wall[] {
  const parede = (id: string, x1: number, x2: number, door: Wall['door']): Wall => ({ id, x1, y1: ALTURA, x2, y2: ALTURA, blocksLight: true, blocksMove: true, door })
  return [
    parede(`${c.id}-w1`, c.x1, c.porta, null),
    parede(`${c.id}-porta`, c.porta, c.porta + G, { open: false, locked: false, kind: 'normal' }),
    parede(`${c.id}-w2`, c.porta + G, c.x2, null),
  ]
}

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 8, G)
  return { ...base, regions: [sala(CASA_1), sala(CASA_2)], walls: [...paredes(CASA_1), ...paredes(CASA_2)] }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_interior', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

interface Movel {
  id: string
  tipo: string
  x: number
  y: number
  w: number
  h: number
  giro: number
}

/** Os móveis do mapa do mestre, LIDOS da store (nada é escrito). */
async function moveis(page: Page): Promise<Movel[]> {
  return page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).find((nome) => new URL(nome).pathname === '/src/stores/mapStore.ts') ?? '/src/stores/mapStore.ts'
    const mapas: typeof import('/src/stores/mapStore.ts') = await import(/* @vite-ignore */ url)
    return mapas.useMapStore
      .getState()
      .map.props.filter((p) => p.mobilia !== undefined)
      .map((p) => ({ id: p.id, tipo: p.mobilia ?? '', x: p.x, y: p.y, w: p.width, h: p.height, giro: p.rotation ?? 0 }))
  })
}

/** A caixa do móvel no mundo (o giro é reto: 0, 90, 180 ou 270). */
function caixa(m: Movel): { x1: number; y1: number; x2: number; y2: number } {
  const deitado = Math.round(m.giro / 90) % 2 !== 0
  const meiaL = (deitado ? m.h : m.w) / 2
  const meiaA = (deitado ? m.w : m.h) / 2
  return { x1: m.x - meiaL, y1: m.y - meiaA, x2: m.x + meiaL, y2: m.y + meiaA }
}

/** Os nomes das variantes da pesquisa do Quarto (a base não tem nome próprio na tela). */
const NOMES_DAS_VARIANTES_DO_QUARTO: readonly string[] = modeloDeInterior('quarto')?.variantes?.map((v) => v.nome) ?? []
const escapar = (texto: string): string => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const naCasa = (m: Movel, c: Casa): boolean => m.x > c.x1 && m.x < c.x2 && m.y > 0 && m.y < ALTURA
const ehCama = (m: Movel): boolean => m.tipo.startsWith('cama') || m.tipo === 'catre'
const deChao = (m: Movel): boolean => m.tipo === 'tapete'
const assinatura = (lista: readonly Movel[]): string => lista.map((m) => `${m.tipo}@${Math.round(m.x)},${Math.round(m.y)}:${m.giro}`).sort().join('|')
/** A assinatura dos móveis da casa a partir do canto dela: as duas casas são iguais, só mudam de lugar. */
const assinaturaNaCasa = (lista: readonly Movel[], c: Casa): string => assinatura(lista.filter((m) => naCasa(m, c)).map((m) => ({ ...m, x: m.x - c.x1 })))

/** A cama encosta numa parede da casa e nenhum móvel pisa a casa colada na porta. */
function confereQuarto(lista: readonly Movel[], c: Casa): Movel {
  const daCasa = lista.filter((m) => naCasa(m, c))
  const cama = daCasa.find(ehCama)
  expect(cama, `a ${c.nome} não ganhou cama: ${assinatura(daCasa)}`).toBeDefined()
  if (cama === undefined) throw new Error('sem cama')
  const k = caixa(cama)
  const encostada = Math.abs(k.x1 - c.x1) <= ENCOSTO || Math.abs(k.x2 - c.x2) <= ENCOSTO || Math.abs(k.y1) <= ENCOSTO || Math.abs(k.y2 - ALTURA) <= ENCOSTO
  expect(encostada, `a cama da ${c.nome} não encosta na parede: ${JSON.stringify(k)}`).toBe(true)
  const frente = { x1: c.porta, y1: ALTURA - G, x2: c.porta + G, y2: ALTURA }
  const tapada = daCasa.filter((m) => !deChao(m)).filter((m) => {
    const b = caixa(m)
    return b.x1 < frente.x2 - 1 && b.x2 > frente.x1 + 1 && b.y1 < frente.y2 - 1 && b.y2 > frente.y1 + 1
  })
  expect(tapada.map((m) => m.tipo), `a frente da porta da ${c.nome} ficou tapada`).toEqual([])
  return cama
}

/** Escolhe a casa com um clique num canto vazio dela (o Selecionar já na mão). */
async function abrirACasa(page: Page, c: Casa): Promise<void> {
  const p = await naTela(page, c.x1 + G / 2, G / 2)
  await page.mouse.click(p.x, p.y)
  await expect(page.locator('#lb-room-name')).toHaveValue(c.nome)
}

test('Interior pronto: Mobiliar, Quarto, Outra versão, uma versão pela miniatura, guardar em Meus arranjos, Ctrl+Z, as duas casas (a segunda pelo cartão) e arrastar a cama', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT001')
  await pickTool(page, 'Selecionar')

  // A Casa 1: Mobiliar e Quarto.
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radio', { name: 'Quarto', exact: true }).click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const primeiro = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  confereQuarto(primeiro, CASA_1)

  // Outra versão: o arranjo muda, e a cama continua encostada com a porta livre.
  await page.getByRole('button', { name: 'Outra versão', exact: true }).click()
  await expect.poll(async () => assinatura((await moveis(page)).filter((m) => naCasa(m, CASA_1)))).not.toBe(assinatura(primeiro))
  confereQuarto(await moveis(page), CASA_1)
  // A Outra versão passa à variante seguinte do Quarto: o nome dela aparece no status ("Pronto: Quarto · Casal com
  // lareira") e embaixo da miniatura do cartão (a descrição dele).
  const umaVariante = new RegExp(`(${NOMES_DAS_VARIANTES_DO_QUARTO.map(escapar).join('|')})`)
  await expect(page.getByRole('status').filter({ hasText: new RegExp(`Pronto: Quarto · ${umaVariante.source}`) })).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Quarto', exact: true })).toHaveAccessibleDescription(umaVariante)

  // Uma versão pela miniatura: a grade "Versões" mostra as que servem nesta sala, cada uma com o nome. Um clique numa
  // que não está marcada a põe: o nome dela vai ao status, ela fica marcada e os móveis mudam.
  const versoes = page.getByRole('radiogroup', { name: 'Versões', exact: true })
  const nomeDaVersao = (await versoes.getByRole('radio', { checked: false }).last().getAttribute('aria-label')) ?? ''
  expect(NOMES_DAS_VARIANTES_DO_QUARTO, `a versão "${nomeDaVersao}" não é uma variante do Quarto`).toContain(nomeDaVersao)
  const antesDaVersao = assinatura((await moveis(page)).filter((m) => naCasa(m, CASA_1)))
  await versoes.getByRole('radio', { name: nomeDaVersao, exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: `Pronto: Quarto · ${nomeDaVersao}` })).toBeVisible()
  await expect(versoes.getByRole('radio', { name: nomeDaVersao, exact: true })).toBeChecked()
  await expect.poll(async () => assinatura((await moveis(page)).filter((m) => naCasa(m, CASA_1)))).not.toBe(antesDaVersao)

  // A estrela guarda a receita do que está posto, com nome. Depois dela, a estrela fica cheia e o cartão aparece no topo.
  const guardadoNaCasa1 = assinaturaNaCasa(await moveis(page), CASA_1)
  await page.getByRole('button', { name: 'Guardar este arranjo', exact: true }).click()
  const campoDoNome = page.getByRole('textbox', { name: 'Nome do arranjo', exact: true })
  await campoDoNome.fill('Quarto do Jorge')
  await campoDoNome.press('Enter')
  await expect(page.getByText('Guardado em Meus arranjos: Quarto do Jorge', { exact: true })).toBeVisible()
  const meusArranjos = page.getByRole('list', { name: 'Meus arranjos', exact: true })
  await expect(meusArranjos.getByRole('button', { name: 'Quarto do Jorge', exact: true })).toBeVisible()

  // Ctrl+Z: a casa volta vazia num passo só (o Quarto, a Outra versão e a versão da miniatura eram o mesmo passo).
  await page.keyboard.press('Control+z')
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBe(0)

  // As duas casas mobiliadas.
  await page.getByRole('radio', { name: 'Quarto', exact: true }).click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  await abrirACasa(page, CASA_2)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  // Na outra casa, o cartão de Meus arranjos aplica a receita: a mesma versão no status, o cartão marcado e, como as
  // duas casas são iguais, o mesmo arranjo a partir do canto.
  const cartao = page.getByRole('list', { name: 'Meus arranjos', exact: true }).getByRole('button', { name: 'Quarto do Jorge', exact: true })
  await cartao.click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_2)).length).toBeGreaterThan(0)
  await expect(page.getByRole('status').filter({ hasText: `Pronto: Quarto · ${nomeDaVersao}` })).toBeVisible()
  await expect(cartao).toHaveAttribute('aria-current', 'true')
  await expect.poll(async () => assinaturaNaCasa(await moveis(page), CASA_2)).toBe(guardadoNaCasa1)
  const todos = await moveis(page)
  confereQuarto(todos, CASA_1)
  const cama = confereQuarto(todos, CASA_2)

  // Os móveis são objetos normais: a cama se arrasta com o mouse.
  const de = await naTela(page, cama.x, cama.y)
  const para = await naTela(page, cama.x + (cama.x - CASA_2.x1 < 3 * G ? G : -G), cama.y)
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  await page.mouse.move((de.x + para.x) / 2, de.y, { steps: 4 })
  await page.mouse.move(para.x, para.y, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => (await moveis(page)).find((m) => m.id === cama.id)?.x).not.toBe(cama.x)
})

/** Os objetos de imagem do quarto que a arrumação usa (3ª volta, 20/12/2026, `regras/interior/lote2DoQuarto.ts`). */
const DE_IMAGEM_DO_QUARTO: ReadonlySet<string> = new Set(['comoda', 'penteadeiraComBanquinho', 'closetEmbutido', 'criadoMudoModerno', 'criadoMudoModernoEspelhado'])

// O QUARTO COM OS OBJETOS DE IMAGEM (3ª volta, 20/12/2026): na casa de 6x5, Época Moderno e Riqueza Médio, o clique no
// Quarto dá a arrumação D (a de casal com os criados), que usa os criados-mudos modernos no lugar do de sempre (L-5,
// em todo quarto dela no aceite) e, quando cabem, a cômoda, a penteadeira e o closet.
test('Interior pronto: o Quarto Moderno e Médio usa os objetos de imagem do quarto (os criados-mudos modernos)', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT002')
  await pickTool(page, 'Selecionar')
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Época', exact: true }).getByRole('radio', { name: 'Moderno', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Riqueza', exact: true }).getByRole('radio', { name: 'Médio', exact: true }).click()
  await page.getByRole('radio', { name: 'Quarto', exact: true }).click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const postos = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  confereQuarto(postos, CASA_1)
  const tipos = postos.map((m) => m.tipo)
  expect(tipos.filter((t) => t === 'criadoMudo'), `o criado-mudo de sempre ainda sai: ${tipos.join(', ')}`).toEqual([])
  expect(tipos.filter((t) => t === 'criadoMudoModerno' || t === 'criadoMudoModernoEspelhado').length, `sem criado-mudo moderno: ${tipos.join(', ')}`).toBeGreaterThan(0)
  test.info().annotations.push({ type: 'objetos de imagem', description: tipos.filter((t) => DE_IMAGEM_DO_QUARTO.has(t)).join(', ') })
})

/** Os estrados do quarto (polimento B, 21/12/2026, L-17 e L-18 de `quarto.md`, `comEstrados` em `lote2DoQuarto.ts`). */
const ESTRADOS: ReadonlySet<string> = new Set(['estradoDeDossel', 'estradoDeDosselGrande'])

// O ESTRADO SOB A CAMA (polimento B, 21/12/2026): na casa de 6x5, Época Medieval e Riqueza Rico, o clique no Quarto dá a
// arrumação B (o dossel), e a cama de dossel ou de casal sai em cima do estrado dela: o meio da cama dentro da pegada do
// estrado, o mesmo giro.
test('Interior pronto: o Quarto Medieval e Rico põe o estrado sob a cama de dossel', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT009')
  await pickTool(page, 'Selecionar')
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Época', exact: true }).getByRole('radio', { name: 'Medieval', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Riqueza', exact: true }).getByRole('radio', { name: 'Rico', exact: true }).click()
  await page.getByRole('radio', { name: 'Quarto', exact: true }).click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const postos = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  const cama = confereQuarto(postos, CASA_1)
  const tipos = postos.map((m) => m.tipo)
  const estrado = postos.find((m) => ESTRADOS.has(m.tipo))
  expect(estrado, `sem estrado: ${tipos.join(', ')}`).toBeDefined()
  if (estrado === undefined) throw new Error('sem estrado')
  const k = caixa(estrado)
  expect(cama.x > k.x1 && cama.x < k.x2 && cama.y > k.y1 && cama.y < k.y2, `a ${cama.tipo} não está sobre o ${estrado.tipo}: ${JSON.stringify({ cama, estrado })}`).toBe(true)
  expect(estrado.giro, 'o estrado e a cama com giros diferentes').toBe(cama.giro)
  test.info().annotations.push({ type: 'estrado', description: `${estrado.tipo} sob a ${cama.tipo}` })
})

/** Os objetos de imagem da cozinha que a arrumação usa (3ª volta, 20/12/2026, `regras/interior/lote2DaCozinha.ts`). */
const DE_IMAGEM_DA_COZINHA: ReadonlySet<string> = new Set(['fogaoAGas', 'bancadaModular', 'bancadaModularB', 'barraDePanelas', 'cadeiraDeBebe'])

// A COZINHA COM OS OBJETOS DE IMAGEM (3ª volta, 20/12/2026): na casa de 6x5, Época Moderno e Riqueza Médio, o clique na
// Cozinha dá a arrumação D (a fila em linha ou em L), com o fogão a gás no lugar do fogão de sempre (L-6, em 99% ou mais
// das D médias do aceite) e as bancadas modulares no lugar do armário da fila (L-1, L-2).
test('Interior pronto: a Cozinha Moderna e Média usa os objetos de imagem da cozinha (o fogão a gás e as bancadas)', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT003')
  await pickTool(page, 'Selecionar')
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Época', exact: true }).getByRole('radio', { name: 'Moderno', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Riqueza', exact: true }).getByRole('radio', { name: 'Médio', exact: true }).click()
  await page.getByRole('radio', { name: 'Cozinha', exact: true }).click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const postos = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  const tipos = postos.map((m) => m.tipo)
  expect(tipos.filter((t) => t === 'fogao'), `o fogão de sempre ainda sai: ${tipos.join(', ')}`).toEqual([])
  expect(tipos.filter((t) => t === 'fogaoAGas'), `sem o fogão a gás: ${tipos.join(', ')}`).toHaveLength(1)
  expect(tipos.filter((t) => t === 'bancadaModular' || t === 'bancadaModularB').length, `sem bancada modular: ${tipos.join(', ')}`).toBeGreaterThan(0)
  const frente = { x1: CASA_1.porta, y1: ALTURA - G, x2: CASA_1.porta + G, y2: ALTURA }
  const tapada = postos.filter((m) => {
    const b = caixa(m)
    return b.x1 < frente.x2 - 1 && b.x2 > frente.x1 + 1 && b.y1 < frente.y2 - 1 && b.y2 > frente.y1 + 1
  })
  expect(tapada.map((m) => m.tipo), 'a frente da porta da Casa 1 ficou tapada').toEqual([])
  test.info().annotations.push({ type: 'objetos de imagem', description: tipos.filter((t) => DE_IMAGEM_DA_COZINHA.has(t)).join(', ') })
})

/** A peça do meio da D rica (C-9, L-17 de `cozinha.md`): a ilha, o balcão ou a mesa de refeição. */
const MEIO_DA_D_RICA: ReadonlySet<string> = new Set(['ilhaDeCozinha', 'balcao', 'mesa', 'mesaQuadrada'])

// A COZINHA D RICA COM O MEIO (polimento A, 21/12/2026, L-17): na casa de 6x5, Época Moderno e Riqueza Rico, o clique na
// Cozinha dá a arrumação D rica, e o meio tem a peça central (a ilha, o balcão ou a mesa), com o meio dela a 1 casa ou
// mais de toda parede da casa; antes do polimento, 207 de 400 D ricas do aceite saíam com o meio vazio.
test('Interior pronto: a Cozinha Moderna e Rica tem a peça do meio (a ilha, o balcão ou a mesa)', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT003')
  await pickTool(page, 'Selecionar')
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Época', exact: true }).getByRole('radio', { name: 'Moderno', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Riqueza', exact: true }).getByRole('radio', { name: 'Rico', exact: true }).click()
  await page.getByRole('radio', { name: 'Cozinha', exact: true }).click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const postos = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  const tipos = postos.map((m) => m.tipo)
  expect(tipos.filter((t) => t === 'fogao'), `o fogão de sempre ainda sai: ${tipos.join(', ')}`).toEqual([])
  const doMeio = postos.filter((m) => MEIO_DA_D_RICA.has(m.tipo) && m.x - CASA_1.x1 >= G && CASA_1.x2 - m.x >= G && m.y >= G && ALTURA - m.y >= G)
  expect(doMeio.map((m) => m.tipo), `o meio da cozinha rica ficou vazio: ${tipos.join(', ')}`).not.toEqual([])
  const frente = { x1: CASA_1.porta, y1: ALTURA - G, x2: CASA_1.porta + G, y2: ALTURA }
  const tapada = postos.filter((m) => {
    const b = caixa(m)
    return b.x1 < frente.x2 - 1 && b.x2 > frente.x1 + 1 && b.y1 < frente.y2 - 1 && b.y2 > frente.y1 + 1
  })
  expect(tapada.map((m) => m.tipo), 'a frente da porta da Casa 1 ficou tapada').toEqual([])
  test.info().annotations.push({ type: 'peça do meio', description: doMeio.map((m) => m.tipo).join(', ') })
})

/** Os objetos de imagem do banheiro moderno médio (3ª volta, 20/12/2026, `regras/interior/lote2DoBanheiro.ts`). */
const DE_IMAGEM_DO_BANHEIRO: ReadonlySet<string> = new Set(['piaDeColuna', 'banheiraDePes', 'aquecedorDeBanho', 'mesaDeBanhoDoBebe'])

// O BANHEIRO COM OS OBJETOS DE IMAGEM (3ª volta, 20/12/2026): na casa de 6x5, Época Moderno e Riqueza Médio, o clique no
// Banheiro dá a arrumação D (moderno), com a pia de coluna (L-1) e a banheira de pés (L-3) no lugar das de sempre, quando
// cabem; ao menos um objeto de imagem do banheiro sai, e a frente da porta fica livre.
test('Interior pronto: o Banheiro Moderno e Médio usa os objetos de imagem do banheiro (a pia de coluna, a banheira de pés)', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT003')
  await pickTool(page, 'Selecionar')
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Época', exact: true }).getByRole('radio', { name: 'Moderno', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Riqueza', exact: true }).getByRole('radio', { name: 'Médio', exact: true }).click()
  await page.getByRole('radio', { name: 'Banheiro', exact: true }).click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const postos = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  const tipos = postos.map((m) => m.tipo)
  expect(tipos.filter((t) => DE_IMAGEM_DO_BANHEIRO.has(t)).length, `sem objeto de imagem do banheiro: ${tipos.join(', ')}`).toBeGreaterThan(0)
  const frente = { x1: CASA_1.porta, y1: ALTURA - G, x2: CASA_1.porta + G, y2: ALTURA }
  const tapada = postos.filter((m) => {
    const b = caixa(m)
    return b.x1 < frente.x2 - 1 && b.x2 > frente.x1 + 1 && b.y1 < frente.y2 - 1 && b.y2 > frente.y1 + 1
  })
  expect(tapada.map((m) => m.tipo), 'a frente da porta da Casa 1 ficou tapada').toEqual([])
  test.info().annotations.push({ type: 'objetos de imagem', description: tipos.filter((t) => DE_IMAGEM_DO_BANHEIRO.has(t)).join(', ') })
})

/** Os objetos de imagem da loja rica moderna (3ª volta, 21/12/2026, `regras/interior/lote2DaLoja.ts`). */
const DE_IMAGEM_DA_LOJA: ReadonlySet<string> = new Set([
  'balcaoVitrine', 'balcaoVitrineB', 'pontaDeBalcaoVitrineLeste', 'pontaDeBalcaoVitrineOeste', 'armarioVitrine', 'gaveteiroDeBoticario', 'banquetaDeSodaMadeira', 'escrivaninhaAlta',
])

// A LOJA COM OS OBJETOS DE IMAGEM (3ª volta, 21/12/2026): na casa de 6x5, Época Moderno e Riqueza Rico, o clique na Loja
// dá a arrumação C (rica), com o balcão-vitrine no lugar do balcão de madeira em todos os módulos (L-1 do lote, em 891 de
// 891 C modernas do aceite); a frente da porta fica livre.
test('Interior pronto: a Loja Moderna e Rica usa os objetos de imagem da loja (o balcão-vitrine)', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT003')
  await pickTool(page, 'Selecionar')
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Época', exact: true }).getByRole('radio', { name: 'Moderno', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Riqueza', exact: true }).getByRole('radio', { name: 'Rico', exact: true }).click()
  await page.getByRole('radio', { name: 'Loja', exact: true }).click()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const postos = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  const tipos = postos.map((m) => m.tipo)
  expect(tipos.filter((t) => t === 'balcao'), `o balcão de madeira ainda sai: ${tipos.join(', ')}`).toEqual([])
  expect(tipos.filter((t) => t === 'balcaoVitrine' || t === 'balcaoVitrineB').length, `sem o balcão-vitrine: ${tipos.join(', ')}`).toBeGreaterThan(0)
  const frente = { x1: CASA_1.porta, y1: ALTURA - G, x2: CASA_1.porta + G, y2: ALTURA }
  const tapada = postos.filter((m) => {
    const b = caixa(m)
    return b.x1 < frente.x2 - 1 && b.x2 > frente.x1 + 1 && b.y1 < frente.y2 - 1 && b.y2 > frente.y1 + 1
  })
  expect(tapada.map((m) => m.tipo), 'a frente da porta da Casa 1 ficou tapada').toEqual([])
  test.info().annotations.push({ type: 'objetos de imagem', description: tipos.filter((t) => DE_IMAGEM_DA_LOJA.has(t)).join(', ') })
})

/** Os objetos de imagem da adega (3ª volta, 21/12/2026, `regras/interior/lote2DaAdega.ts`). */
const DE_IMAGEM_DA_ADEGA: ReadonlySet<string> = new Set([
  'barrilNoCavaleteNS', 'barrisEmDuasCamadas', 'garrafeira', 'garrafeiraB', 'garrafeiraC', 'barrilMesa', 'cadeiraDeBarril', 'cestoDeGarrafas', 'nichoDeCopos', 'escadaDePedra',
  'moinhoDeMalte',
])

// A ADEGA COM OS OBJETOS DE IMAGEM (3ª volta, 21/12/2026): na casa de 6x5, Época Moderno e Riqueza Rico, o clique no
// Depósito e na versão "Adega de barris" (D1) dá a adega arrumada, com ao menos um objeto de imagem da adega (as
// garrafeiras A-B-C da D, as 2 camadas da fileira, o cesto, o nicho); a frente da porta fica livre.
test('Interior pronto: a Adega Moderna e Rica usa os objetos de imagem da adega', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT003')
  await pickTool(page, 'Selecionar')
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Época', exact: true }).getByRole('radio', { name: 'Moderno', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Riqueza', exact: true }).getByRole('radio', { name: 'Rico', exact: true }).click()
  await page.getByRole('radio', { name: 'Depósito', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Versões', exact: true }).getByRole('radio', { name: 'Adega de barris', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Pronto: Depósito · Adega de barris' })).toBeVisible()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const postos = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  const tipos = postos.map((m) => m.tipo)
  expect(tipos.filter((t) => DE_IMAGEM_DA_ADEGA.has(t)).length, `sem objeto de imagem da adega: ${tipos.join(', ')}`).toBeGreaterThan(0)
  const frente = { x1: CASA_1.porta, y1: ALTURA - G, x2: CASA_1.porta + G, y2: ALTURA }
  const tapada = postos.filter((m) => {
    const b = caixa(m)
    return b.x1 < frente.x2 - 1 && b.x2 > frente.x1 + 1 && b.y1 < frente.y2 - 1 && b.y2 > frente.y1 + 1
  })
  expect(tapada.map((m) => m.tipo), 'a frente da porta da Casa 1 ficou tapada').toEqual([])
  test.info().annotations.push({ type: 'objetos de imagem', description: tipos.filter((t) => DE_IMAGEM_DA_ADEGA.has(t)).join(', ') })
})

/** Os objetos de imagem da oficina (3ª volta, 21/12/2026, `regras/interior/lote2DaOficina.ts`). */
const DE_IMAGEM_DA_OFICINA: ReadonlySet<string> = new Set([
  'bancaDeCarpinteiro', 'bancaDeCarpinteiroB', 'painelDeCarpinteiro', 'painelDeFerreiro', 'suporteDeTenazes', 'morsaDePoste', 'tornoDeVolante', 'furadeiraDeColuna',
  'escaninhoDeBarras', 'tabuasEncostadas', 'estanteDePneus', 'pilhaDePneus', 'carrinhoDeFerramentas', 'guinchoDeMotor',
])

// A OFICINA COM OS OBJETOS DE IMAGEM (3ª volta, 21/12/2026): na casa de 6x5, Época Medieval e Riqueza Médio, o clique na
// Ferraria e na versão "Carpintaria" (F7) dá a arrumação B, com as bancas de carpinteiro no lugar da bancada de
// ferramentas (L-1, em 230 de 230 B do aceite); a frente da porta fica livre.
test('Interior pronto: a Carpintaria Medieval e Média usa os objetos de imagem da oficina (a banca de carpinteiro)', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'INT003')
  await pickTool(page, 'Selecionar')
  await abrirACasa(page, CASA_1)
  await page.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Época', exact: true }).getByRole('radio', { name: 'Medieval', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Riqueza', exact: true }).getByRole('radio', { name: 'Médio', exact: true }).click()
  await page.getByRole('radio', { name: 'Ferraria', exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Versões', exact: true }).getByRole('radio', { name: 'Carpintaria', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Pronto: Ferraria · Carpintaria' })).toBeVisible()
  await expect.poll(async () => (await moveis(page)).filter((m) => naCasa(m, CASA_1)).length).toBeGreaterThan(0)
  const postos = (await moveis(page)).filter((m) => naCasa(m, CASA_1))
  const tipos = postos.map((m) => m.tipo)
  expect(tipos.filter((t) => t === 'bancaDeCarpinteiro' || t === 'bancaDeCarpinteiroB').length, `sem a banca de carpinteiro: ${tipos.join(', ')}`).toBeGreaterThan(0)
  const frente = { x1: CASA_1.porta, y1: ALTURA - G, x2: CASA_1.porta + G, y2: ALTURA }
  const tapada = postos.filter((m) => {
    const b = caixa(m)
    return b.x1 < frente.x2 - 1 && b.x2 > frente.x1 + 1 && b.y1 < frente.y2 - 1 && b.y2 > frente.y1 + 1
  })
  expect(tapada.map((m) => m.tipo), 'a frente da porta da Casa 1 ficou tapada').toEqual([])
  test.info().annotations.push({ type: 'objetos de imagem', description: tipos.filter((t) => DE_IMAGEM_DA_OFICINA.has(t)).join(', ') })
})
