// A ZONA CABE NO LIVRO (Cidade viva, parte 6, ponta das fatias c e d, 20/12/2026). O print da vila de 10
// (docs/design/populacao/vila-aba.png) mostrou a zona aberta MAIS LARGA que o painel: cortava "moradores", "Pobre",
// "Voltar ao do uso" e as horas. E o da sala (vila-sala.png) saiu no meio da animação de abrir a ficha "Gente de fundo".
//
// O cenário é o da jornada da vila de 10 (que não se edita): a vila, a zona Centro, o pincel nas 2 salas, a sala Praça
// e "Abrir na População" com "Trabalha". Esta prova, só com cliques:
//   1. A ficha "Gente de fundo" FECHADA da Praça resume "N agora · Centro" (a mesma conta da ficha aberta).
//   2. Aberta e parada (sem transição correndo), a ficha mostra "Zona: Centro · médio" com opacidade 1.
//   3. Na aba, a zona aberta não passa da borda do livro, nada dentro dela passa da zona e nenhuma opção de seletor
//      corta o texto com reticência.
//   4. A CAUSA, medida no mesmo instante: com a coluna antiga da lista (`auto`) e o seletor antigo (sem quebra), a zona
//      volta a passar da borda (o filho mais largo é escrito no relatório).
//
// COMO RODAR (de client/): npx playwright test e2e/prova-populacao-largura.spec.ts
// Com LAB_PRINTS=<pasta>, grava vila-sala.png e vila-aba.png nessa pasta.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region } from '../src/types/map'
import { fotoEm, naTela } from './helpers/corNaTela'
import { abrirPaginaDoLivro, livroDoMestre } from './helpers/livroDoMestre'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off' })

const PRINTS = process.env.LAB_PRINTS ?? ''
const G = 50
const AVENTURA = 'TESTE-CLAUDE Vila de dez'
const CHAVE_DO_MAPA = 'map_vila_largura'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_vila_largura'
const ESPERA_A_GENTE_MS = 10_000
/** Folga de arredondamento do layout, em px. */
const FOLGA = 0.5

const SALAS = [
  { id: 'r-praca', nome: 'Praça', x: 50 },
  { id: 'r-mercado', nome: 'Mercado', x: 350 },
] as const
const LADO = 5 * G
const TOPO = G

function sala(id: string, nome: string, x: number): Region {
  return { id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x, y: TOPO }, { x: x + LADO, y: TOPO }, { x: x + LADO, y: TOPO + LADO }, { x, y: TOPO + LADO }] }
}

function disco(): Record<string, string> {
  const mapa: MapData = { ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 7, G), regions: SALAS.map((s) => sala(s.id, s.nome, s.x)) }
  const aventura = { version: 1, id: 'adv_vila_largura', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Bonecos da cena aberta por sala (só leitura). */
async function bonecosPorSala(page: Page): Promise<Record<string, number>> {
  return page.evaluate(async () => {
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    const { useVidaStore, cenaAbertaDaVida } = await import('/src/stores/vidaStore.ts')
    const salaDaArea = new Map((useMapStore.getState().map.gente ?? []).map((a) => [a.id, a.sala]))
    const porSala: Record<string, number> = {}
    for (const f of useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []) {
      const s = salaDaArea.get(f.area) ?? '?'
      porSala[s] = (porSala[s] ?? 0) + 1
    }
    return porSala
  })
}

/** Espera o painel parar: nenhuma transição de CSS correndo (a ficha que abre anima a altura e a opacidade). */
async function esperarOPainelParar(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSTransition).length), { timeout: 3_000 }).toBe(0)
}

interface Medida {
  livro: number
  zona: number
  vazando: string[]
  cortadas: string[]
}

/** A zona aberta contra o livro: as bordas direitas, o que passa da zona e as opções de seletor com reticência. */
async function medirAZona(page: Page): Promise<Medida> {
  return page.evaluate((folga) => {
    const li = document.querySelector('.pop-zona:has(> .pop-zona__cab[aria-expanded="true"])')
    const pagina = li?.closest('.pop')
    if (!(li instanceof HTMLElement) || !(pagina instanceof HTMLElement)) throw new Error('sem zona aberta')
    const direita = li.getBoundingClientRect().right
    const nome = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')} "${(el.textContent ?? '').trim().slice(0, 30)}"`
    const vazando = [...li.querySelectorAll('*')].filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().right > direita + folga).map(nome)
    const cortadas = [...li.querySelectorAll('.gr-seg__op')].filter((el) => el.scrollWidth > el.clientWidth + 1).map(nome)
    return { livro: pagina.getBoundingClientRect().right, zona: direita, vazando, cortadas }
  }, FOLGA)
}

/**
 * A causa, no mesmo instante: a borda direita da zona com a coluna antiga da lista (`auto`) e o seletor antigo (sem
 * quebra), e com a coluna antiga e o seletor NOVO. Se a segunda cabe, o seletor de 4 opções era o único culpado.
 */
async function medirComOCssAntigo(page: Page): Promise<{ livro: number; antigo: number; soOSeletorNovo: number }> {
  return page.evaluate(() => {
    const lista = document.querySelector<HTMLElement>('.pop-zonas')
    const li = document.querySelector<HTMLElement>('.pop-zona:has(> .pop-zona__cab[aria-expanded="true"])')
    const pagina = li?.closest<HTMLElement>('.pop')
    if (lista === null || li === null || pagina === null || pagina === undefined) throw new Error('sem zona aberta')
    const ops = [...li.querySelectorAll<HTMLElement>('.pop-gente .gr-seg__op')]
    lista.style.gridTemplateColumns = 'none'
    for (const op of ops) op.style.whiteSpace = 'nowrap'
    const antigo = li.getBoundingClientRect().right
    for (const op of ops) op.style.whiteSpace = ''
    const soOSeletorNovo = li.getBoundingClientRect().right
    lista.style.gridTemplateColumns = ''
    return { livro: pagina.getBoundingClientRect().right, antigo, soOSeletorNovo }
  })
}

test('A zona aberta cabe no livro, e a ficha da sala resume a gente de agora e fica legível', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'LARG10')
  const livro = livroDoMestre(page)

  // A vila de 10 e a zona Centro, pela aba População; o pincel nas duas salas.
  await livro.getByRole('tab', { name: 'População', exact: true }).click()
  await page.getByRole('button', { name: 'Nova cidade', exact: true }).click()
  const cidadeNova = page.getByRole('form', { name: 'Cidade nova', exact: true })
  await cidadeNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Vila do Teste')
  await cidadeNova.getByRole('button', { name: 'Vila pequena: 10 moradores', exact: true }).click()
  await cidadeNova.getByRole('button', { name: 'Criar cidade', exact: true }).click()
  const zonaNova = page.getByRole('form', { name: 'Zona nova', exact: true })
  await zonaNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Centro')
  await zonaNova.getByRole('button', { name: 'Criar zona', exact: true }).click()
  await pickTool(page, 'Zona')
  await abrirPaginaDoLivro(page, 'Ficha')
  await livro.getByRole('combobox', { name: 'Zona do pincel', exact: true }).selectOption({ label: 'Centro · médio' })
  const de = await naTela(page, SALAS[0].x + LADO / 2, TOPO + LADO / 2)
  const ate = await naTela(page, SALAS[1].x + LADO / 2, TOPO + LADO / 2)
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  await page.mouse.move(ate.x, ate.y, { steps: 12 })
  await page.mouse.up()
  await expect(livro.getByText('2 salas desta cena seguem esta zona.', { exact: true })).toBeVisible()
  await expect.poll(async () => ((await bonecosPorSala(page))[SALAS[0].id] ?? 0) > 0, { timeout: ESPERA_A_GENTE_MS }).toBe(true)

  // 1. A Praça, com a ficha Gente FECHADA: o resumo diz quantos agora e a zona.
  await pickTool(page, 'Selecionar')
  const canto = await naTela(page, SALAS[0].x + G / 2, TOPO + G / 2)
  await page.mouse.click(canto.x, canto.y)
  await expect(page.locator('#lb-room-name')).toHaveValue('Praça')
  await abrirPaginaDoLivro(page, 'Ficha')
  const cabDaGente = livro.getByRole('button', { name: /^Gente de fundo/ })
  await expect(cabDaGente).toHaveAttribute('aria-expanded', 'false')
  const resumo = cabDaGente.locator('.gr-ficha__resumo')
  await expect(resumo).toHaveText(/^\d+ agora · Centro$/)
  console.log(`resumo fechado: "${await resumo.textContent()}"`)

  // 2. Aberta e parada: "Zona: Centro · médio" com opacidade 1 e o mesmo número no resumo de dentro.
  await cabDaGente.click()
  await esperarOPainelParar(page)
  const zonaNaPraca = livro.getByRole('group', { name: 'Zona: Centro · médio', exact: true })
  await expect(zonaNaPraca).toBeVisible()
  const opacidade = await zonaNaPraca.evaluate((el) => getComputedStyle(el.closest('.gr-ficha__miolo') ?? el).opacity)
  expect(opacidade, 'a ficha aberta e parada deveria estar inteira, não apagada').toBe('1')
  await fotoEm(PRINTS, page, 'vila-sala')

  // 3. A zona aberta pela sala, com "Trabalha": cabe no livro, nada vaza, nenhum seletor corta texto.
  await zonaNaPraca.getByRole('button', { name: 'Abrir na População', exact: true }).click()
  await expect(livro.getByRole('tab', { name: 'População', exact: true })).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('combobox', { name: 'O que fazem', exact: true }).selectOption({ label: 'Trabalha' })
  await esperarOPainelParar(page)
  const antiga = await medirComOCssAntigo(page)
  const medida = await medirAZona(page)
  console.log(`livro termina em ${antiga.livro}px; zona: CSS antigo ${antiga.antigo}px, coluna antiga com o seletor novo ${antiga.soOSeletorNovo}px, CSS novo ${medida.zona}px`)
  expect(antiga.antigo, 'a causa: com o CSS antigo a zona passa do livro').toBeGreaterThan(antiga.livro + FOLGA)
  expect(antiga.soOSeletorNovo, 'só o seletor que quebra já basta: era ele o filho largo').toBeLessThanOrEqual(antiga.livro + FOLGA)
  expect(medida.zona, 'a zona aberta passou da borda do livro').toBeLessThanOrEqual(medida.livro + FOLGA)
  expect(medida.vazando, 'nada dentro da zona passa da borda dela').toEqual([])
  expect(medida.cortadas, 'nenhuma opção de seletor corta o texto').toEqual([])
  await fotoEm(PRINTS, page, 'vila-aba')
  // A conferência do seletor que quebra ("Pouca" em cima, "12" embaixo), abaixo da dobra no print de cima.
  await page.getByRole('radiogroup', { name: 'Gente por sala', exact: true }).scrollIntoViewIfNeeded()
  await fotoEm(PRINTS, page, 'vila-aba-gente')
})
