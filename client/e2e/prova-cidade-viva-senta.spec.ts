// A GENTE SENTA (Cidade viva, V2, C6; pedido do dono: "os npcs interagissem com a cadeira e mesa tipo na loja eles se
// sentam na cadeira"). A jornada do mestre SÓ POR CLIQUES, sem setState, que trava a publicação. A gente e os móveis são
// LIDOS do mestre (só leitura, nunca escrita).
// Caso 1, a taverna:
//   1. Abre a cena com a taverna fechada (14 x 10 casas, porta fechada embaixo) e escolhe a sala com um clique.
//   2. Mobiliar e o modelo Taverna: a sala ganha móveis.
//   3. A gente pela aba População (Cidade viva, parte 6, fatia c, 20/12/2026: a sala não edita mais a gente): a cidade, a
//      zona Taverna com "Gente por sala" Média (24) e o dia todo igual, e o pincel Zona num clique na sala. A área nova
//      nasce com "Senta nas cadeiras" ligado (volta 1 do conselho da V2), e a zona, aberta na aba, diz isso.
//   4. Em até 30 s, 30% dos lugares da sala ocupados ou 6 sentados, o que vier primeiro (`sentadoEm.fase === 'sentado'`).
//   5. Página Cena, Camadas, "Ocultar Objetos": ninguém fica sentado no ar. A regra da C3 (`lib/vida/assentosDaCena.ts`
//      e `lib/vida/gente/senta.ts`): o assento de objeto em camada oculta não conta, e quem estava nele levanta na hora.
// Caso 2, a loja (volta 1 do conselho da V2, 18/12/2026: a Loja pronta não tinha assento e o Senta dizia "0 lugares"):
//   1. A loja fechada (8 x 6 casas), Mobiliar e o modelo Loja.
//   2. A zona Loja pela aba População, Média, o pincel na sala; o Senta ligado de nascença.
//   3. Em até 30 s, pelo menos 1 sentado, e o sentado olha para o balcão (o olhar lido do estado: `sentadoEm.olha`
//      contra o rumo do ponto dele ao ponto do balcão mais perto).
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

const G = 50
/** Até 30 s para sentarem. */
const ESPERA_SENTAR_MS = 30_000
/** O caso 1 espera 30% dos lugares ocupados, ou 6 sentados, o que vier primeiro. */
const PARTE_DOS_LUGARES = 0.3
const SENTADOS_QUE_BASTAM = 6
/** O passo 5: o levantar é no passo seguinte da gente (400 ms); 5 s de folga. */
const ESPERA_LEVANTAR_MS = 5_000
/** Depois de levantar, ninguém senta de novo nas cadeiras ocultas: tantas leituras, uma a cada passo da gente. */
const LEITURAS_SEM_SENTAR = 8
const PASSO_DA_GENTE_MS = 400
/** A gente "Média" de Dia (100%) e o tempo para ela toda chegar. */
const QUANTOS_NA_MEDIA = QUANTIDADE_DO_NIVEL.media
const ESPERA_A_GENTE_MS = 10_000
/** O sentado da loja olha para o balcão: o olhar e o rumo ao ponto do balcão mais perto diferem até isto (graus). */
const OLHAR_NO_BALCAO_GRAUS = 15

interface Sala {
  aventura: string
  chave: string
  idCena: string
  regiao: string
  nome: string
  /** Em casas: a sala e a porta embaixo (da casa `porta` à `porta + 1`). */
  largura: number
  altura: number
  porta: number
}

const TAVERNA: Sala = { aventura: 'TESTE-CLAUDE Taverna que senta', chave: 'map_taverna_senta', idCena: 'scene_taverna_senta', regiao: 'r-taverna', nome: 'Taverna', largura: 14, altura: 10, porta: 6 }
const LOJA: Sala = { aventura: 'TESTE-CLAUDE Loja que senta', chave: 'map_loja_senta', idCena: 'scene_loja_senta', regiao: 'r-loja', nome: 'Loja', largura: 8, altura: 6, porta: 3 }

function parede(id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door }
}

/** A sala fechada no canto do mapa, com a porta fechada embaixo (a taverna é a do robô, `lib/vida/gente/senta.robo.test.ts`). */
function mapa(s: Sala): MapData {
  const base = createEmptyMap(s.chave, s.aventura, s.largura + 2, s.altura + 2, G)
  const L = s.largura * G
  const A = s.altura * G
  const regiao: Region = {
    id: s.regiao,
    tag: 'sala',
    fillColor: '#8a6a44',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: s.nome },
    points: [{ x: 0, y: 0 }, { x: L, y: 0 }, { x: L, y: A }, { x: 0, y: A }],
  }
  const walls: Wall[] = [
    parede('cima', 0, 0, L, 0),
    parede('dir', L, 0, L, A),
    parede('baixo1', L, A, (s.porta + 1) * G, A),
    parede('porta', (s.porta + 1) * G, A, s.porta * G, A, { open: false, locked: false, kind: 'normal' }),
    parede('baixo2', s.porta * G, A, 0, A),
    parede('esq', 0, A, 0, 0),
  ]
  return { ...base, regions: [regiao], walls }
}

function disco(s: Sala): Record<string, string> {
  const pasta = `C:/appdata/maps/${s.chave}`
  const aventura = { version: 1, id: `adv_${s.chave}`, name: s.aventura, startSceneId: s.idCena, scenes: [{ id: s.idCena, name: s.aventura, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [] }
  return {
    [`${pasta}/map.json`]: serializeMap(mapa(s)),
    [`${pasta}/adventure.json`]: JSON.stringify(aventura, null, 2),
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

interface SentadoNaLoja {
  /** O tipo do móvel em que senta (o objeto da chave do lugar). */
  movel: string | null
  /** Quanto o olhar (`sentadoEm.olha`) difere do rumo ao ponto do balcão mais perto, em graus; `null` = sem balcão. */
  desvioDoBalcao: number | null
}

/** Os sentados da loja: em que móvel e quanto o olhar deles difere do rumo ao balcão (só leitura). */
async function lerOsSentadosDaLoja(page: Page): Promise<SentadoNaLoja[]> {
  return page.evaluate(async () => {
    const { useVidaStore, cenaAbertaDaVida } = await import('/src/stores/vidaStore.ts')
    const { useMapStore } = await import('/src/stores/mapStore.ts')
    const props = useMapStore.getState().map.props
    const balcoes = props.filter((p) => p.mobilia === 'balcao')
    const sentados = (useVidaStore.getState().gente.get(cenaAbertaDaVida()) ?? []).filter((f) => f.sentadoEm?.fase === 'sentado')
    return sentados.map((f) => {
      const lugar = f.sentadoEm
      if (lugar === undefined) return { movel: null, desvioDoBalcao: null }
      const movel = props.find((p) => p.id === lugar.chave.split('#')[0])?.mobilia ?? null
      // O ponto do balcão mais perto (o retângulo girado), como `pertoNaMesa` de `regras/vida/assentos.ts`.
      let desvio: number | null = null
      let perto = Number.POSITIVE_INFINITY
      for (const b of balcoes) {
        const r = ((b.rotation ?? 0) * Math.PI) / 180
        const [cos, sin] = [Math.cos(r), Math.sin(r)]
        const [dx, dy] = [lugar.ponto.x - b.x, lugar.ponto.y - b.y]
        const u = Math.max(-b.width / 2, Math.min(b.width / 2, dx * cos + dy * sin))
        const v = Math.max(-b.height / 2, Math.min(b.height / 2, -dx * sin + dy * cos))
        const alvo = { x: b.x + u * cos - v * sin, y: b.y + u * sin + v * cos }
        const longe = Math.hypot(alvo.x - lugar.ponto.x, alvo.y - lugar.ponto.y)
        if (longe >= perto) continue
        perto = longe
        const rumo = Math.atan2(alvo.y - lugar.ponto.y, alvo.x - lugar.ponto.x)
        const d = Math.abs(((rumo - lugar.olha + 3 * Math.PI) % (2 * Math.PI)) - Math.PI)
        desvio = (d * 180) / Math.PI
      }
      return { movel, desvioDoBalcao: desvio }
    })
  })
}

/**
 * Abre a sala com um clique num canto vazio, mobilia pelo modelo e põe a gente Média pela aba População (a zona com o
 * nome da sala e o pincel Zona). Devolve quantos lugares a sala tem.
 */
async function mobiliarEPorGente(page: Page, s: Sala): Promise<number> {
  await abrirAventuraDeMentira(page, disco(s), s.aventura, s.regiao.toUpperCase())
  await pickTool(page, 'Selecionar')
  const livro = livroDoMestre(page)
  const canto = await naTela(page, G / 2, G / 2)
  await page.mouse.click(canto.x, canto.y)
  await expect(page.locator('#lb-room-name')).toHaveValue(s.nome)

  await livro.getByRole('button', { name: 'Mobiliar', exact: true }).click()
  await livro.getByRole('radio', { name: s.nome, exact: true }).click()
  await expect.poll(() => quantosMoveis(page), { message: `o Mobiliar da ${s.nome} não pôs móveis` }).toBeGreaterThan(0)

  // A cidade e a zona pela aba População: Média por sala, o dia todo igual.
  await livro.getByRole('tab', { name: 'População', exact: true }).click()
  await page.getByRole('button', { name: 'Nova cidade', exact: true }).click()
  const cidadeNova = page.getByRole('form', { name: 'Cidade nova', exact: true })
  await cidadeNova.getByRole('textbox', { name: 'Nome', exact: true }).fill('Vila da Senta')
  await cidadeNova.getByRole('button', { name: 'Criar cidade', exact: true }).click()
  const zonaNova = page.getByRole('form', { name: 'Zona nova', exact: true })
  await zonaNova.getByRole('textbox', { name: 'Nome', exact: true }).fill(s.nome)
  await zonaNova.getByRole('button', { name: 'Criar zona', exact: true }).click()
  await livro.getByRole('listitem').filter({ hasText: s.nome }).getByRole('button', { expanded: false }).first().click()
  await livro.getByRole('radiogroup', { name: 'Gente por sala', exact: true }).getByRole('radio', { name: /^Média/ }).click()
  await livro.getByRole('switch', { name: 'Muda com a hora', exact: true }).click()
  await expect(livro.getByRole('switch', { name: 'Muda com a hora', exact: true })).toHaveAttribute('aria-checked', 'false')

  // O pincel Zona num clique no canto da sala mobiliada: a sala sem gente ganha a gente da zona.
  await pickTool(page, 'Zona')
  await abrirPaginaDoLivro(page, 'Ficha')
  await livro.getByRole('combobox', { name: 'Zona do pincel', exact: true }).selectOption({ label: `${s.nome} · médio` })
  await page.mouse.click(canto.x, canto.y)
  await expect(livro.getByText('1 sala desta cena segue esta zona.', { exact: true })).toBeVisible()

  // Na aba, a zona aberta: o Senta ligado (a área nova nasce sentando) e quantos lugares a sala tem. (O canto da sala
  // mobiliada pode ter um móvel: um clique ali escolheria o móvel, então a zona se abre pela aba.)
  await pickTool(page, 'Selecionar')
  await livro.getByRole('tab', { name: 'População', exact: true }).click()
  const zonaDaSala = livro.getByRole('listitem').filter({ hasText: s.nome })
  await expect(zonaDaSala.first()).toBeVisible()
  const sentaDaZona = livro.getByRole('switch', { name: 'Senta nas cadeiras', exact: true })
  if (!(await sentaDaZona.isVisible())) await zonaDaSala.getByRole('button', { expanded: false }).first().click()
  await expect(livro.getByRole('switch', { name: 'Senta nas cadeiras', exact: true }), 'a área nova nasce com o Senta ligado').toHaveAttribute('aria-checked', 'true')
  const lugares = livro.getByText(/^[1-9]\d* lugar(es)? para sentar nesta sala/)
  await expect(lugares, `a ${s.nome} mobiliada não tem lugar para sentar`).toBeVisible()
  const quantos = Number(/^(\d+)/.exec((await lugares.textContent()) ?? '')?.[1] ?? '0')
  await expect.poll(async () => (await lerAGente(page)).figurantes, { message: `Média deveria pôr ${QUANTOS_NA_MEDIA} figurantes na ${s.nome}`, timeout: ESPERA_A_GENTE_MS }).toBe(QUANTOS_NA_MEDIA)
  return quantos
}

test('a gente senta na taverna mobiliada e levanta quando o mestre oculta os Objetos', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  const lugares = await mobiliarEPorGente(page, TAVERNA)
  const livro = livroDoMestre(page)

  // 4. Em até 30 s, 30% dos lugares ocupados ou 6 sentados, o que vier primeiro.
  const meta = Math.min(SENTADOS_QUE_BASTAM, Math.ceil(PARTE_DOS_LUGARES * lugares))
  const desde = Date.now()
  await expect.poll(async () => (await lerAGente(page)).sentados, { message: `menos de ${meta} sentados (de ${lugares} lugares) em 30 s`, timeout: ESPERA_SENTAR_MS }).toBeGreaterThanOrEqual(meta)
  const sentou = await lerAGente(page)
  console.log(`[senta] taverna: ${sentou.sentados} sentados de ${sentou.figurantes} figurantes, ${lugares} lugares (meta ${meta}), em ${((Date.now() - desde) / 1000).toFixed(1)} s`)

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

test('a gente senta na loja mobiliada pelo modelo Loja, olhando para o balcão', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  const lugares = await mobiliarEPorGente(page, LOJA)

  // 3. Em até 30 s, alguém sentado; o sentado olha para o balcão (do estado, no fim).
  const desde = Date.now()
  await expect.poll(async () => (await lerAGente(page)).sentados, { message: 'ninguém sentou na loja em 30 s', timeout: ESPERA_SENTAR_MS }).toBeGreaterThan(0)
  const sentados = await lerOsSentadosDaLoja(page)
  console.log(`[senta] loja: ${sentados.length} sentados, ${lugares} lugares, em ${((Date.now() - desde) / 1000).toFixed(1)} s: ${JSON.stringify(sentados)}`)
  expect(sentados.length).toBeGreaterThan(0)
  const noBalcao = sentados.filter((x) => x.desvioDoBalcao !== null && x.desvioDoBalcao <= OLHAR_NO_BALCAO_GRAUS)
  expect(noBalcao.length, `nenhum sentado olha para o balcão: ${JSON.stringify(sentados)}`).toBeGreaterThan(0)
})
