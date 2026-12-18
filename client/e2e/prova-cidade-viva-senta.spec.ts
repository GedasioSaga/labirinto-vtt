// A GENTE SENTA (Cidade viva, V2, C6; pedido do dono: "os npcs interagissem com a cadeira e mesa tipo na loja eles se
// sentam na cadeira"). A jornada do mestre SÓ POR CLIQUES, sem setState, que trava a publicação:
//   1. Abre a cena com a taverna fechada (14 x 10 casas, porta fechada embaixo) e escolhe a sala com um clique.
//   2. Mobiliar e o modelo Taverna: a sala ganha móveis.
//   3. Gente de fundo, "Média" (24) e o liga "Senta nas cadeiras" do cartão da gente.
//   4. Em até 30 s, pelo menos 1 figurante está sentado (`sentadoEm.fase === 'sentado'`).
//   5. Página Cena, Camadas, "Ocultar Objetos": ninguém fica sentado no ar. A regra da C3 (`lib/vida/assentosDaCena.ts`
//      e `lib/vida/gente/senta.ts`): o assento de objeto em camada oculta não conta, e quem estava nele levanta na hora.
// A gente e os móveis são LIDOS do mestre (só leitura, nunca escrita).
//
// COMO RODAR (de client/): npx playwright test e2e/prova-cidade-viva-senta.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Region, Wall } from '../src/types/map'
import { QUANTIDADE_DO_NIVEL } from '../src/types/mapa/genteDeFundo'
import { naTela } from './helpers/corNaTela'
import { abrirPaginaDoLivro, livroDoMestre } from './helpers/livroDoMestre'
import { abrirAventuraDeMentira } from './helpers/mestreDeMentira'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const AVENTURA = 'TESTE-CLAUDE Taverna que senta'
const CHAVE_DO_MAPA = 'map_taverna_senta'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const ID_CENA = 'scene_taverna_senta'
const G = 50
const LARGURA = 14 * G
const ALTURA = 10 * G
/** O passo 4: até 30 s para alguém sentar. */
const ESPERA_SENTAR_MS = 30_000
/** O passo 5: o levantar é no passo seguinte da gente (400 ms); 5 s de folga. */
const ESPERA_LEVANTAR_MS = 5_000
/** Depois de levantar, ninguém senta de novo nas cadeiras ocultas: tantas leituras, uma a cada passo da gente. */
const LEITURAS_SEM_SENTAR = 8
const PASSO_DA_GENTE_MS = 400
/** A gente "Média" de Dia (100%) e o tempo para ela toda chegar. */
const QUANTOS_NA_MEDIA = QUANTIDADE_DO_NIVEL.media
const ESPERA_A_GENTE_MS = 10_000

function parede(id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door }
}

/** A taverna do robô do sentar (`lib/vida/gente/senta.robo.test.ts`): 14 x 10 casas, a porta fechada nas casas 6 a 7 de baixo. */
function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 12, G)
  const taverna: Region = {
    id: 'r-taverna',
    tag: 'sala',
    fillColor: '#8a6a44',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Taverna' },
    points: [{ x: 0, y: 0 }, { x: LARGURA, y: 0 }, { x: LARGURA, y: ALTURA }, { x: 0, y: ALTURA }],
  }
  const walls: Wall[] = [
    parede('cima', 0, 0, LARGURA, 0),
    parede('dir', LARGURA, 0, LARGURA, ALTURA),
    parede('baixo1', LARGURA, ALTURA, 7 * G, ALTURA),
    parede('porta', 7 * G, ALTURA, 6 * G, ALTURA, { open: false, locked: false, kind: 'normal' }),
    parede('baixo2', 6 * G, ALTURA, 0, ALTURA),
    parede('esq', 0, ALTURA, 0, 0),
  ]
  return { ...base, regions: [taverna], walls }
}

function disco(): Record<string, string> {
  const aventura = { version: 1, id: 'adv_taverna_senta', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** Quantos móveis do Mobiliar o mapa do mestre tem (só leitura). */
async function quantosMoveis(page: Page): Promise<number> {
  return page.evaluate(async () => (await import('/src/stores/mapStore.ts')).useMapStore.getState().map.props.filter((p) => p.mobilia !== undefined).length)
}

interface GenteAgora {
  figurantes: number
  /** Na fase `sentado` (o desenho sentado). */
  sentados: number
  /** Com qualquer assento: reservado (`indo`), sentando, sentado ou levantando. */
  comAssento: number
}

/** A gente da cena aberta no mestre agora (só leitura). Cena sem gente = lista vazia; `sentadoEm` ausente = em pé. */
async function lerAGente(page: Page): Promise<GenteAgora> {
  return page.evaluate(async () => {
    const { useVidaStore, cenaAbertaDaVida } = await import('/src/stores/vidaStore.ts')
    const lista = useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []
    return {
      figurantes: lista.length,
      sentados: lista.filter((f) => f.sentadoEm?.fase === 'sentado').length,
      comAssento: lista.filter((f) => f.sentadoEm !== undefined).length,
    }
  })
}

test('a gente senta na taverna mobiliada e levanta quando o mestre oculta os Objetos', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDeMentira(page, disco(), AVENTURA, 'SENTA1')
  await pickTool(page, 'Selecionar')
  const livro = livroDoMestre(page)

  // 1. A taverna: um clique num canto vazio dela.
  const canto = await naTela(page, G / 2, G / 2)
  await page.mouse.click(canto.x, canto.y)
  await expect(page.locator('#lb-room-name')).toHaveValue('Taverna')

  // 2. Mobiliar, o modelo Taverna.
  await livro.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await livro.getByRole('radio', { name: 'Taverna', exact: true }).click()
  await expect.poll(() => quantosMoveis(page), { message: 'o Mobiliar da Taverna não pôs móveis' }).toBeGreaterThan(0)

  // 3. Gente de fundo, Média. O cartão diz quantos lugares a sala tem.
  await livro.getByRole('button', { name: /^Gente de fundo/ }).click()
  await livro.getByRole('button', { name: /^Média/ }).click()
  await expect(livro.getByRole('radiogroup', { name: 'Quanta gente' }).getByRole('radio', { name: /^Média/ })).toHaveAttribute('aria-checked', 'true')
  await expect(livro.getByText(/^[1-9]\d* lugar(es)? para sentar nesta sala/), 'a taverna mobiliada não tem lugar para sentar').toBeVisible()
  await expect.poll(async () => (await lerAGente(page)).figurantes, { message: `Média deveria pôr ${QUANTOS_NA_MEDIA} figurantes na taverna`, timeout: ESPERA_A_GENTE_MS }).toBe(QUANTOS_NA_MEDIA)
  // O Senta liga com a gente já toda na sala: quem senta anda até a cadeira (nenhum nasce sentado).
  const senta = livro.getByRole('checkbox', { name: 'Senta nas cadeiras', exact: true })
  await expect(senta).not.toBeChecked()
  await senta.click()
  await expect(senta).toBeChecked()

  // 4. Em até 30 s, alguém sentado.
  const desde = Date.now()
  await expect.poll(async () => (await lerAGente(page)).sentados, { message: 'ninguém sentou em 30 s', timeout: ESPERA_SENTAR_MS }).toBeGreaterThan(0)
  const sentou = await lerAGente(page)
  console.log(`[senta] ${sentou.sentados} sentados de ${sentou.figurantes} figurantes em ${((Date.now() - desde) / 1000).toFixed(1)} s`)

  // 5. Objetos oculta: quem estava sentado levanta, e ninguém senta de novo nas cadeiras que o mestre não vê.
  await abrirPaginaDoLivro(page, 'Cena')
  const camadas = livro.getByRole('button', { name: 'Camadas', exact: true })
  if ((await camadas.getAttribute('aria-expanded')) !== 'true') await camadas.click()
  await expect(camadas).toHaveAttribute('aria-expanded', 'true')
  // Alguém ainda na cadeira na hora do clique (fica de 20 s para cima): o "todos em pé" de depois é o levantar.
  const antesDeOcultar = await lerAGente(page)
  expect(antesDeOcultar.comAssento, 'ninguém na cadeira antes de ocultar: o passo 5 não provaria nada').toBeGreaterThan(0)
  await livro.getByRole('button', { name: 'Ocultar Objetos', exact: true }).click()
  await expect(livro.getByRole('button', { name: 'Mostrar Objetos', exact: true })).toBeVisible()
  await expect.poll(async () => (await lerAGente(page)).comAssento, { message: 'com Objetos oculta, alguém ficou sentado no ar', timeout: ESPERA_LEVANTAR_MS }).toBe(0)
  for (let i = 0; i < LEITURAS_SEM_SENTAR; i += 1) {
    await page.waitForTimeout(PASSO_DA_GENTE_MS)
    const agora = await lerAGente(page)
    expect(agora.figurantes, 'a gente sumiu: "ninguém sentado" não provaria nada').toBeGreaterThan(0)
    expect(agora.comAssento, `com Objetos oculta, alguém voltou a uma cadeira (leitura ${i + 1})`).toBe(0)
  }
  console.log(`[senta] Objetos oculta: ${antesDeOcultar.comAssento} na cadeira antes; depois ${(await lerAGente(page)).figurantes} figurantes, todos em pé`)
})
