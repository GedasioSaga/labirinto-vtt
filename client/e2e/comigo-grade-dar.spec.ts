// "COMIGO" EM GRADE DE ÍCONES (pedido do dono, 01/12/2026, com print: "faz um rework disso aqui"; ele escolheu a
// GRADE DE ÍCONES entre 3 direções). Na tela da JOGADORA, pela mesa online: a mochila vira quadradinhos com o
// desenho e a quantidade no canto, as duas Barras de Ouro viram UM quadrado "×2", e o "Dar item" repetido em cada
// linha sai. A jornada: a Bia escolhe a Barra na grade, toca "Dar a…", escolhe o Caio (encostado nela), e UMA barra
// sai da mochila dela e chega à dele; depois dá a Chave, que some da grade dela.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como fechadura-integracao-6-tipos.spec.ts. SÓ cliques: o
// mestre abre a mesa e atribui as fichas por clique, as jogadoras entram por clique, e a Bia dá o item por clique. Sem
// setState, sem evaluate, sem mexer em store. Os 3 prints a 1280x800 vão para docs/qualidade-de-vida/depois/.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1476 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/comigo-grade-dar.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { CarriedItem, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'COMIG1'
const BIA = 'Bia'
const CAIO = 'Caio'
const AVENTURA = 'TESTE-CLAUDE Comigo em grade'
const ID_CENA = 'scene_comigo'
const CHAVE_DO_MAPA = 'map_comigo'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA_DA_BIA = 'Lara'
const FICHA_DO_CAIO = 'Tomás'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio e a tela pintar). */
const ESPERA = 10_000
const PRINTS = '../docs/qualidade-de-vida/depois'
const LUZ = { cor: '#ffb35c', alcanceEmCasas: 3, forca: 0.8, crepita: true as const }
/**
 * A imagem de um item do Acervo: a vaga leva só a referência (`midia:<id>`, lib/midia.ts) e a tela da jogadora a
 * busca na rota de mídia da sala (`/media/<id>`), que aqui a rede de mentira atende com um mapa do tesouro 32x32.
 */
const ID_DO_MAPA = `${'0123456789abcdef'.repeat(4)}.png`
const MAPA_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAbklEQVR42mNgGAWjYDCBihCN//TAeB1wb18DTfGoA0YdMDIccERDAYyx8ekWAjBL0R1DNQckOMhhpfGFxPAIAWw+RZenSRogZDGx6kfLAZIdQGrQE9I/dEKAUp/jConRRDj4HTCgjdJRMAoGAgAADjRkJYP/9G8AAAAASUVORK5CYII='

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  // As duas fichas lado a lado: encostadas, o Caio é a quem a Bia pode dar.
  // A mochila e a bolsa moram na ficha do mapa (o token), que é o que a tela da jogadora lê.
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: FICHA_DA_BIA, x: 7 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#3cff00', mochila: MOCHILA_DA_LARA, moedas: 12 }
  const tomas: Token = { id: 'tok-tomas', characterId: 'p-tomas', name: FICHA_DO_CAIO, x: 8 * GRADE + GRADE / 2, y: 4 * GRADE + GRADE / 2, size: 1, image: null, color: '#4ea1ff' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara, tomas],
  }
}

/** A mochila do print do dono: 8 linhas, duas Barras de Ouro iguais, a tocha acesa e as pilhas de munição. */
const MOCHILA_DA_LARA: CarriedItem[] = [
  { id: 'v-boomerang', itemId: 'item_boomerang', nome: 'Boomerang', tipo: 'arremesso' },
  { id: 'v-tocha', itemId: 'item_tocha', nome: 'Tocha', tipo: 'outros', luz: LUZ, acesa: true },
  { id: 'v-prata', itemId: 'item_bala_prata', nome: 'Bala de Prata', tipo: 'municao', quantidade: 19, empilhavel: true },
  { id: 'v-rosa', itemId: 'item_rosa_funebre', nome: 'Rosa Fúnebre', tipo: 'fogo' },
  { id: 'v-comum', itemId: 'item_municao_comum', nome: 'Munição Comum', tipo: 'municao', quantidade: 6, empilhavel: true },
  { id: 'v-ouro-1', itemId: 'item_barra_ouro', nome: 'Barra de Ouro', tipo: 'outros', descricao: 'Pesada, fria, com o selo do Banco Real.' },
  { id: 'v-ouro-2', itemId: 'item_barra_ouro', nome: 'Barra de Ouro', tipo: 'outros', descricao: 'Pesada, fria, com o selo do Banco Real.' },
  { id: 'v-chave', itemId: 'item_chave_calabouco', nome: 'Chave do Calabouço', tipo: 'outros' },
  // Retoque de 01/12: um de cada desenho novo (luz, valor, escudo) e um item COM imagem do Acervo, que
  // continua mostrando a imagem no lugar do desenho. Com as duas Barras juntas, 13 quadrados.
  { id: 'v-lampiao', itemId: 'item_lampiao', nome: 'Lampião', tipo: 'outros', luz: LUZ },
  { id: 'v-vela', itemId: 'item_vela', nome: 'Vela', tipo: 'outros', luz: LUZ },
  { id: 'v-rubi', itemId: 'item_anel_rubi', nome: 'Anel de Rubi', tipo: 'outros' },
  { id: 'v-moeda', itemId: 'item_moeda_antiga', nome: 'Moeda Antiga', tipo: 'outros', quantidade: 3, empilhavel: true },
  { id: 'v-escudo', itemId: 'item_escudo', nome: 'Escudo de Madeira', tipo: 'equipamento' },
  { id: 'v-mapa', itemId: 'item_mapa_ilha', nome: 'Mapa da Ilha', tipo: 'outros', imagem: `midia:${ID_DO_MAPA}` },
]

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = [
    { id: 'p-lara', tipo: 'jogador', nome: FICHA_DA_BIA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } },
    { id: 'p-tomas', tipo: 'jogador', nome: FICHA_DO_CAIO, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } },
  ]
  const aventura = { version: 1, id: 'adv_comigo', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O quadrado da grade "Itens com você" pelo nome falado (o leitor de tela diz o nome e a quantidade). */
function quadrado(comigo: Locator, nome: string): Locator {
  return comigo.getByRole('grid', { name: 'Itens com você' }).getByRole('button', { name: nome, exact: true })
}

async function print(pagina: Page, nome: string): Promise<void> {
  await pagina.screenshot({ path: `${PRINTS}/${nome}.png` })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a Bia escolhe a Barra de Ouro na grade do Comigo, toca "Dar a…", escolhe o Caio e uma barra passa a ele, só com cliques', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  const caio = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-caio', nome: CAIO, viewport: TELA, espera: ESPERA })
  for (const pagina of [bia, caio]) pagina.setDefaultTimeout(15_000)
  // A rota de mídia da sala (no app real, o servidor da mesa): só a imagem do Mapa da Ilha existe.
  await bia.route(`**/media/${ID_DO_MAPA}`, (rota) => rota.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from(MAPA_PNG_BASE64, 'base64') }))
  await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(CAIO)
  await mestreAtribui(mestre, BIA, FICHA_DA_BIA)
  await mestreAtribui(mestre, CAIO, FICHA_DO_CAIO)

  // A grade da Bia: 13 quadrados para as 14 vagas (as duas Barras viram uma, com o 2 no canto), nenhum "Dar item".
  // 04/12/2026: o "Comigo" do painel virou o "Inventário" (pedido do dono), com as ações da tela grande.
  const comigo = bia.getByRole('region', { name: 'Inventário' })
  await expect(comigo, 'o painel da Bia deveria mostrar o "Inventário"').toBeVisible({ timeout: ESPERA })
  const grade = comigo.getByRole('grid', { name: 'Itens com você' })
  await expect(grade, 'o Comigo deveria ser uma grade de itens').toBeVisible({ timeout: ESPERA })
  await expect(grade.getByRole('gridcell')).toHaveCount(13)
  // O item com imagem do Acervo mostra a imagem, não o desenho; os de luz e de valor têm desenho próprio, não a caixa.
  await expect(quadrado(comigo, 'Mapa da Ilha').locator('img')).toHaveCount(1)
  await expect(quadrado(comigo, 'Mapa da Ilha').locator('svg')).toHaveCount(0)
  await expect(quadrado(comigo, 'Barra de Ouro, 2 unidades')).toBeVisible()
  await expect(quadrado(comigo, 'Bala de Prata, 19 unidades')).toBeVisible()
  await expect(quadrado(comigo, 'Tocha, aceso')).toBeVisible()
  await expect(comigo.getByRole('button', { name: /^Dar item/ }), 'o "Dar item" de cada linha deveria ter saído').toHaveCount(0)
  await expect(comigo).toContainText('Bolsa 12')
  await print(bia, 'comigo-grade-01')

  // Tocar a Barra: o nome, o ×2 e as ações embaixo da grade; "Dar a…" abre o Caio, que está encostado.
  await quadrado(comigo, 'Barra de Ouro, 2 unidades').click()
  const detalhe = comigo.getByRole('group', { name: 'Barra de Ouro' })
  await expect(detalhe).toContainText('×2')
  await detalhe.getByRole('button', { name: 'Dar a…' }).click()
  // 04/12: o passo é o da tela grande ("Dar a quem?"); o quadrado ×2 são duas vagas, e o Dar leva a da primeira.
  const colegas = detalhe.getByRole('list', { name: 'Dar a quem?' })
  await expect(colegas.getByRole('button', { name: FICHA_DO_CAIO })).toBeVisible()
  await print(bia, 'comigo-grade-02')
  await colegas.getByRole('button', { name: FICHA_DO_CAIO }).click()

  // UMA barra saiu: a da Bia fica sem o número no canto, e a do Caio chega.
  await expect(quadrado(comigo, 'Barra de Ouro'), 'depois de dar, a Bia deveria ficar com uma Barra só').toBeVisible({ timeout: ESPERA })
  await expect(quadrado(comigo, 'Barra de Ouro, 2 unidades')).toHaveCount(0)
  const comigoDoCaio = caio.getByRole('region', { name: 'Inventário' })
  await expect(quadrado(comigoDoCaio, 'Barra de Ouro'), 'a Barra deveria chegar à mochila do Caio').toBeVisible({ timeout: ESPERA })

  // A Chave (uma só): dar tira o quadrado da grade dela, e o detalhe fecha junto.
  await quadrado(comigo, 'Chave do Calabouço').click()
  await comigo.getByRole('group', { name: 'Chave do Calabouço' }).getByRole('button', { name: 'Dar a…' }).click()
  await comigo.getByRole('list', { name: 'Dar a quem?' }).getByRole('button', { name: FICHA_DO_CAIO }).click()
  await expect(quadrado(comigo, 'Chave do Calabouço'), 'a Chave deveria sair da grade da Bia').toHaveCount(0, { timeout: ESPERA })
  await expect(comigo.getByRole('group', { name: 'Chave do Calabouço' })).toHaveCount(0)
  await expect(quadrado(comigoDoCaio, 'Chave do Calabouço')).toBeVisible({ timeout: ESPERA })

  // 04/12: o "Ver" saiu da faixa (o expandir do Inventário abre a carta inteira); a faixa da Barra que ficou tem o Largar.
  await quadrado(comigo, 'Barra de Ouro').click()
  await expect(comigo.getByRole('group', { name: 'Barra de Ouro' }).getByRole('button', { name: 'Ver' })).toHaveCount(0)
  await expect(comigo.getByRole('group', { name: 'Barra de Ouro' }).getByRole('button', { name: 'Largar' })).toBeVisible()
  await print(bia, 'comigo-grade-03')

  // A 1920x1080: os 12 quadrados que sobraram cabem na largura do painel, sem estourar.
  await bia.setViewportSize({ width: 1920, height: 1080 })
  await expect(grade.getByRole('gridcell')).toHaveCount(12)
  await grade.scrollIntoViewIfNeeded()
  await print(bia, 'comigo-grade-04-1920')
})
