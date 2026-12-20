// A VILA DE DEZ (Cidade viva, parte 6, fatia c; plano docs/planos/cidade-viva/PARTE-6-POPULACAO-COMANDA-TUDO.md, seções 2
// e 3; ordem do dono de 17 a 19/12: "tudo que é de população tem que ficar em população", vilas de 10, 20 ou 30, o pincel
// cria gente na sala vazia). Só com cliques, arrasto e teclas:
//   1. A aba População: "Nova cidade", o atalho "Vila pequena: 10", "Criar cidade"; a zona "Centro" (moradia, médio).
//   2. Sala › Zona na barra, a zona no painel, e um arrasto da Praça ao Mercado, as duas SEM gente.
//   3. As duas salas ganham gente, e a cena NUNCA passa de 10 bonecos (os moradores da vila), lida a cada passo da gente.
//   4. A sala diz "Zona: Centro · médio" e não edita a gente; "Abrir na População" abre a aba com a zona aberta.
//   5. O "O que fazem" da zona muda pela aba (Trabalha), e a sala passa a dizer "Trabalha".
//
// COMO PROVA: o app inteiro do mestre em modo Tauri de mentira (helpers/mestreDeMentira.ts). Nada é escrito por código em
// store nenhuma; a gente é LIDA do mestre (só leitura), como na prova da gente de fundo, porque o boneco não tem rótulo.
//
// VERMELHA ANTES (20/12/2026): o pincel recusa a sala sem gente ("Esta sala não tem gente; ponha a gente primeiro."), e a
// linha do painel fica em "Nenhuma sala desta cena segue esta zona ainda." É o "o pincel de zona não funcionou" do dono.
//
// COMO RODAR (de client/): npx playwright test e2e/task-jornada-vila-de-dez.spec.ts
// Com LAB_PRINTS=<pasta>, grava os prints de prova (vila-aba e vila-sala) nessa pasta.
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
const AVENTURA = 'TESTE-CLAUDE Vila de dez'
const CHAVE_DO_MAPA = 'map_vila_de_dez'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_vila_de_dez'
const MORADORES = 10
/** Até 10 s para a gente chegar; depois, 20 leituras, uma a cada passo da gente (400 ms), sem passar de 10. */
const ESPERA_A_GENTE_MS = 10_000
const LEITURAS_DO_TETO = 20
const PASSO_DA_GENTE_MS = 400

/** As duas salas vazias, 5x5 casas, uma casa entre elas. Em px do mapa. */
const SALAS = [
  { id: 'r-praca', nome: 'Praça', x: 50 },
  { id: 'r-mercado', nome: 'Mercado', x: 350 },
] as const
const LADO = 5 * G
const TOPO = G

function sala(id: string, nome: string, x: number): Region {
  return { id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x, y: TOPO }, { x: x + LADO, y: TOPO }, { x: x + LADO, y: TOPO + LADO }, { x, y: TOPO + LADO }] }
}

function mapa(): MapData {
  return { ...createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 14, 7, G), regions: SALAS.map((s) => sala(s.id, s.nome, s.x)) }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_vila_de_dez', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Quantos bonecos a cena aberta do mestre tem agora, no total e por sala (só leitura). */
async function bonecosAgora(page: Page): Promise<{ total: number; porSala: Record<string, number> }> {
  return page.evaluate(async () => {
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    const { useVidaStore, cenaAbertaDaVida } = await import('/src/stores/vidaStore.ts')
    const salaDaArea = new Map((useMapStore.getState().map.gente ?? []).map((a) => [a.id, a.sala]))
    const lista = useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []
    const porSala: Record<string, number> = {}
    for (const f of lista) {
      const s = salaDaArea.get(f.area) ?? '?'
      porSala[s] = (porSala[s] ?? 0) + 1
    }
    return { total: lista.length, porSala }
  })
}

/** Escolhe a sala com um clique no canto de dentro dela (Selecionar) e abre a ficha "Gente de fundo" se estiver fechada. */
async function abrirAGenteDa(page: Page, nome: string): Promise<Locator> {
  const s = SALAS.find((c) => c.nome === nome)
  if (s === undefined) throw new Error(`sala ${nome} fora da cena`)
  const canto = await naTela(page, s.x + G / 2, TOPO + G / 2)
  await page.mouse.click(canto.x, canto.y)
  await expect(page.locator('#lb-room-name')).toHaveValue(nome)
  // O livro fica na página em que estava (a População, depois do passo 5): a ficha da sala mora na página Ficha.
  await abrirPaginaDoLivro(page, 'Ficha')
  const livro = livroDoMestre(page)
  const ficha = livro.getByRole('button', { name: /^Gente de fundo/ })
  if ((await ficha.getAttribute('aria-expanded')) !== 'true') await ficha.click()
  return livro
}

test('Vila de 10: a zona pinta 2 salas vazias, as duas ganham gente, nunca mais de 10 bonecos, e o fazer muda pela aba', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'VILA10')
  const livro = livroDoMestre(page)

  // 1. A vila de 10 e a zona Centro, pela aba População.
  await livro.getByRole('tab', { name: 'População', exact: true }).click()
  await page.getByRole('button', { name: 'Nova cidade', exact: true }).click()
  const cidadeNova = page.getByRole('form', { name: 'Cidade nova', exact: true })
  await cidadeNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Vila do Teste')
  await cidadeNova.getByRole('button', { name: 'Vila pequena: 10 moradores', exact: true }).click()
  await cidadeNova.getByRole('button', { name: 'Criar cidade', exact: true }).click()
  const zonaNova = page.getByRole('form', { name: 'Zona nova', exact: true })
  await zonaNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Centro')
  await zonaNova.getByRole('button', { name: 'Criar zona', exact: true }).click()
  const centro = page.getByRole('listitem').filter({ hasText: 'Centro' })
  await expect(centro).toBeVisible()
  await expect(centro.getByText(`${MORADORES}`, { exact: false }).first()).toBeVisible()

  // 2. O pincel: Sala › Zona, a zona no painel e um arrasto da Praça ao Mercado (as duas sem gente).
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

  // 3. As duas salas com gente, e nunca mais de 10 bonecos na cena.
  await expect
    .poll(async () => {
      const agora = await bonecosAgora(page)
      return (agora.porSala[SALAS[0].id] ?? 0) > 0 && (agora.porSala[SALAS[1].id] ?? 0) > 0
    }, { message: 'a Praça e o Mercado deveriam ganhar gente', timeout: ESPERA_A_GENTE_MS })
    .toBe(true)
  let maior = 0
  for (let i = 0; i < LEITURAS_DO_TETO; i += 1) {
    const agora = await bonecosAgora(page)
    maior = Math.max(maior, agora.total)
    expect(agora.total, `a vila de ${MORADORES} mostrou ${agora.total} bonecos (leitura ${i + 1}: ${JSON.stringify(agora.porSala)})`).toBeLessThanOrEqual(MORADORES)
    await page.waitForTimeout(PASSO_DA_GENTE_MS)
  }
  expect(maior, 'a gente sumiu: "nunca mais de 10" não provaria nada').toBeGreaterThan(0)

  // 4. A sala: "Zona: Centro · médio", sem os controles da gente; "Abrir na População" abre a zona na aba.
  await pickTool(page, 'Selecionar')
  await abrirAGenteDa(page, 'Praça')
  const zonaNaPraca = livro.getByRole('group', { name: 'Zona: Centro · médio', exact: true })
  await expect(zonaNaPraca).toBeVisible()
  await expect(zonaNaPraca.getByText(/· Passeia$/)).toBeVisible()
  await expect(livro.getByRole('radiogroup', { name: 'Quanta gente' }), 'a sala não edita mais a gente').toHaveCount(0)
  await fotoEm(PRINTS, page, 'vila-sala')
  await zonaNaPraca.getByRole('button', { name: 'Abrir na População', exact: true }).click()
  await expect(livro.getByRole('tab', { name: 'População', exact: true })).toHaveAttribute('aria-selected', 'true')
  const cabDoCentro = page.getByRole('listitem').filter({ hasText: 'Centro' }).getByRole('button', { expanded: true }).first()
  await expect(cabDoCentro).toBeVisible()

  // 5. O fazer da zona pela aba, e a sala diz o novo.
  await page.getByRole('combobox', { name: 'O que fazem', exact: true }).selectOption({ label: 'Trabalha' })
  await fotoEm(PRINTS, page, 'vila-aba')
  await abrirAGenteDa(page, 'Mercado')
  await expect(livro.getByRole('group', { name: 'Zona: Centro · médio', exact: true }).getByText(/· Trabalha$/)).toBeVisible()
})
