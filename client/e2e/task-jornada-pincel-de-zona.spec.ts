// O PINCEL DE ZONA (Cidade viva, parte 2, B4; plano docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md).
// Refeita na parte 6, fatia c (20/12/2026): a sala não edita mais a gente; a zona manda, pela aba População.
// Só com cliques, arrasto e teclas: o mestre abre a cena com três salas que já têm gente (Cais, Armazém e Beco), cria pela
// aba População a cidade "Vila do Vau" e a zona "Porto" de uso Porto e padrão Pobre, escolhe Sala › Zona na barra, escolhe a
// zona no painel e arrasta do Cais ao Armazém. O cartão da gente do Cais diz "Zona: Porto · pobre" e leva à aba com
// "Abrir na População"; lá, "Nesta cena" lista as 2 salas da zona (o "muda 2 áreas" de antes); baixar o Dia da zona na aba
// (seta para a esquerda) muda o número das DUAS salas, na aba e no cartão do Armazém; o Beco, que o pincel não tocou,
// continua "Gente sem zona", só dele.
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). Nada é escrito por código em
// store nenhuma e nada é lido de store: tudo o que a jornada confere está na tela.
//
// VERMELHA ANTES (19/12/2026): o botão Sala não tem a Zona (o `pickTool` não acha o rádio), nem há cartão de zona.
// VERMELHA ANTES da fatia c (20/12/2026): o cartão da sala não tem "Abrir na População" e a aba não tem "Nesta cena".
//
// COMO RODAR (de client/): npx playwright test e2e/task-jornada-pincel-de-zona.spec.ts
// Com LAB_PRINTS=<pasta>, grava os 2 prints de prova (b4-pincel e b4-cartao) nessa pasta.
import { test, expect, type Locator, type Page } from '@playwright/test'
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
const AVENTURA = 'TESTE-CLAUDE Pincel de zona'
const CHAVE_DO_MAPA = 'map_pincel_zona'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_pincel_zona'

/** As três salas em fila (4x4 casas): o Cais e o Armazém colados, o Beco uma casa adiante. Em px do mapa. */
const SALAS = [
  { id: 'r-cais', nome: 'Cais', x: 50 },
  { id: 'r-armazem', nome: 'Armazém', x: 250 },
  { id: 'r-beco', nome: 'Beco', x: 500 },
] as const
const LADO = 4 * G
const TOPO = G

function sala(id: string, nome: string, x: number): Region {
  return { id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x, y: TOPO }, { x: x + LADO, y: TOPO }, { x: x + LADO, y: TOPO + LADO }, { x, y: TOPO + LADO }] }
}

function mapa(): MapData {
  return {
    ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 15, 6, G),
    regions: SALAS.map((s) => sala(s.id, s.nome, s.x)),
    gente: SALAS.map((s) => ({ id: `gente-${s.id}`, sala: s.id, quantidade: 6 })),
  }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_pincel_zona', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Escolhe a sala com um clique no canto de dentro dela (Selecionar) e abre a ficha "Gente de fundo" se estiver fechada. */
async function abrirAGenteDa(page: Page, nome: string): Promise<Locator> {
  const s = SALAS.find((c) => c.nome === nome)
  if (s === undefined) throw new Error(`sala ${nome} fora da cena`)
  const canto = await naTela(page, s.x + G / 2, TOPO + G / 2)
  await page.mouse.click(canto.x, canto.y)
  await abrirPaginaDoLivro(page, 'Ficha')
  await expect(page.locator('#lb-room-name')).toHaveValue(nome)
  const livro = livroDoMestre(page)
  const ficha = livro.getByRole('button', { name: /^Gente de fundo/ })
  if ((await ficha.getAttribute('aria-expanded')) !== 'true') await ficha.click()
  return livro
}

test('Pincel de zona: duas salas na zona Porto pobre, a % da zona mudada na aba chega às duas, a terceira fica só dela', async ({ page }) => {
  test.setTimeout(180_000)
  page.setDefaultTimeout(15_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'ZONA01')
  const livro = livroDoMestre(page)

  // A cidade e a zona pela aba População.
  await livro.getByRole('tab', { name: 'População', exact: true }).click()
  await page.getByRole('button', { name: 'Nova cidade', exact: true }).click()
  const cidadeNova = page.getByRole('form', { name: 'Cidade nova', exact: true })
  await cidadeNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Vila do Vau')
  await cidadeNova.getByRole('button', { name: 'Criar cidade', exact: true }).click()
  const zonaNova = page.getByRole('form', { name: 'Zona nova', exact: true })
  await zonaNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Porto')
  await zonaNova.getByRole('combobox', { name: 'Uso', exact: true }).selectOption({ label: 'Porto' })
  await zonaNova.getByRole('radiogroup', { name: 'Padrão', exact: true }).getByRole('radio', { name: 'Pobre', exact: true }).click()
  await zonaNova.getByRole('button', { name: 'Criar zona', exact: true }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Porto · pobre' })).toBeVisible()

  // O pincel: Sala › Zona, a zona no painel, e um arrasto do meio do Cais ao meio do Armazém.
  await pickTool(page, 'Zona')
  await abrirPaginaDoLivro(page, 'Ficha')
  await livro.getByRole('combobox', { name: 'Zona do pincel', exact: true }).selectOption({ label: 'Porto · pobre' })
  const de = await naTela(page, SALAS[0].x + LADO / 2, TOPO + LADO / 2)
  const ate = await naTela(page, SALAS[1].x + LADO / 2, TOPO + LADO / 2)
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  await page.mouse.move(ate.x, ate.y, { steps: 12 })
  await page.mouse.up()
  await expect(livro.getByText('2 salas desta cena seguem esta zona.', { exact: true })).toBeVisible()
  await fotoEm(PRINTS, page, 'b4-pincel')

  // O cartão do Cais: a zona e o caminho para a aba, onde a zona mostra as 2 salas desta cena.
  await pickTool(page, 'Selecionar')
  await abrirAGenteDa(page, 'Cais')
  const zonaNoCais = livro.getByRole('group', { name: 'Zona: Porto · pobre', exact: true })
  await expect(zonaNoCais).toBeVisible()
  await expect(zonaNoCais.getByText(/^6 pessoas agora · /)).toBeVisible()
  await expect(livro.getByRole('slider', { name: 'Dia', exact: true }), 'a sala não edita mais a hora').toHaveCount(0)
  await zonaNoCais.getByRole('button', { name: 'Abrir na População', exact: true }).click()
  await expect(livro.getByRole('tab', { name: 'População', exact: true })).toHaveAttribute('aria-selected', 'true')
  const salasDoPorto = livro.getByRole('list', { name: 'Salas de Porto nesta cena', exact: true })
  await expect(salasDoPorto.getByRole('listitem')).toHaveCount(2)
  await expect(salasDoPorto.getByRole('listitem').filter({ hasText: 'Cais' })).toContainText('6 na tela agora')
  await expect(salasDoPorto.getByRole('listitem').filter({ hasText: 'Armazém' })).toContainText('6 na tela agora')

  // O Dia da zona baixado de 100% para 90% pela seta, na aba: as duas salas mudam juntas (6 x 90% = 5).
  const diaDaZona = livro.getByRole('slider', { name: 'Dia', exact: true })
  await expect(diaDaZona).toHaveAttribute('aria-valuetext', '100 %')
  await diaDaZona.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(diaDaZona).toHaveAttribute('aria-valuetext', '90 %')
  await expect(salasDoPorto.getByRole('listitem').filter({ hasText: 'Cais' })).toContainText('5 na tela agora')
  await expect(salasDoPorto.getByRole('listitem').filter({ hasText: 'Armazém' })).toContainText('5 na tela agora')

  // O Armazém segue a mesma zona: o cartão dele diz o número novo.
  await abrirAGenteDa(page, 'Armazém')
  const zonaNoArmazem = livro.getByRole('group', { name: 'Zona: Porto · pobre', exact: true })
  await expect(zonaNoArmazem.getByText(/^5 pessoas agora · /)).toBeVisible()
  await fotoEm(PRINTS, page, 'b4-cartao')

  // O Beco, fora da pincelada, continua só dele: gente sem zona, com os 6 de sempre.
  await abrirAGenteDa(page, 'Beco')
  const becoSemZona = livro.getByRole('group', { name: 'Gente sem zona', exact: true })
  await expect(becoSemZona.getByText(/^6 pessoas agora · /)).toBeVisible()
  await expect(livro.getByRole('group', { name: 'Zona: Porto · pobre', exact: true })).toHaveCount(0)
})
