// INVENTÁRIO NO PAINEL (pedido do dono, 04/12/2026, com 5 prints: "você vai trocar o nome comigo para invetario tirar o
// inventario ali de cima e colocar no comigo a letra i e do lado o botão de expandir [...] coloque as opções do inventario
// aqui [...] coloque a opção de poder jogar o item no chão só puxando ele e colocando no chão"). Na tela da JOGADORA,
// pela mesa online: o "Comigo" virou "Inventário", com a tecla I e o expandir que abre a tela grande; o botão
// "Inventário" saiu da barra de cima; a faixa embaixo da grade tem as ações da tela grande (o Equipar pede à mesa); e
// arrastar o item até uma casa vizinha da ficha larga ele ali, enquanto arrastar longe devolve o item à grade com o aviso.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), como comigo-grade-dar.spec.ts. SÓ cliques, teclas e arrastos
// do mouse: sem setState, sem evaluate, sem mexer em store. As casas do mapa na tela saem da câmera que o canvas publica
// (`data-camera`), como nas jornadas do Laboratório. Os 4 prints a 1280x800 vão para docs/qualidade-de-vida/depois/.
//
// COMO RODAR: o vite numa porta própria, no Edge da máquina:
//   LAB_PORTA=1484 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/inventario-no-painel.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { CarriedItem, MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'INVPN1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Inventario no painel'
const ID_CENA = 'scene_inv_painel'
const CHAVE_DO_MAPA = 'map_inv_painel'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const FICHA_DA_BIA = 'Lara'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
const ESPERA = 10_000
const PRINTS = '../docs/qualidade-de-vida/depois'
/** A ficha da Lara no meio da casa (7, 4). */
const CASA_DA_LARA = { col: 7, row: 4 }

/**
 * As imagens do Acervo como o dono as tem: fundo PRETO pintado na imagem, uma larga (a Barra) e uma alta (a Bala, que
 * no print saía por baixo do quadrado). A rota de mídia da sala as serve; o navegador lê pelo tipo, não pelo nome.
 */
const ID_DA_BARRA = `${'a'.repeat(64)}.png`
const ID_DA_BALA = `${'b'.repeat(64)}.png`
const SVG_DA_BARRA = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="64"><rect width="96" height="64" fill="#000"/><path d="M14 46 L82 46 L70 20 L26 20 Z" fill="#d9b44a"/></svg>'
const SVG_DA_BALA =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="120"><rect width="40" height="120" fill="#000"/><rect x="10" y="34" width="20" height="78" fill="#c8c8d0"/><path d="M10 34 Q20 2 30 34 Z" fill="#eeeef2"/></svg>'

const MOCHILA_DA_LARA: CarriedItem[] = [
  { id: 'v-rosa', itemId: 'item_rosa_funebre', nome: 'Rosa Fúnebre', tipo: 'fogo' },
  { id: 'v-prata', itemId: 'item_bala_prata', nome: 'Bala de Prata', tipo: 'municao', quantidade: 19, empilhavel: true, imagem: `midia:${ID_DA_BALA}` },
  { id: 'v-ouro-1', itemId: 'item_barra_ouro', nome: 'Barra de Ouro', tipo: 'outros', imagem: `midia:${ID_DA_BARRA}` },
  { id: 'v-ouro-2', itemId: 'item_barra_ouro', nome: 'Barra de Ouro', tipo: 'outros', imagem: `midia:${ID_DA_BARRA}` },
  { id: 'v-chave', itemId: 'item_chave_calabouco', nome: 'Chave do Calabouço', tipo: 'outros' },
  { id: 'v-tocha', itemId: 'item_tocha', nome: 'Tocha', tipo: 'outros' },
]

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const lara: Token = {
    id: 'tok-lara',
    characterId: 'p-lara',
    name: FICHA_DA_BIA,
    x: CASA_DA_LARA.col * GRADE + GRADE / 2,
    y: CASA_DA_LARA.row * GRADE + GRADE / 2,
    size: 1,
    image: null,
    color: '#3cff00',
    mochila: MOCHILA_DA_LARA,
  }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = [{ id: 'p-lara', tipo: 'jogador', nome: FICHA_DA_BIA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }]
  const aventura = { version: 1, id: 'adv_inv_painel', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O quadrado da grade "Itens com você" pelo nome falado (o leitor de tela diz o nome, a quantidade e o estado). */
function quadrado(painel: Locator, nome: string): Locator {
  return painel.getByRole('grid', { name: 'Itens com você' }).getByRole('button', { name: nome, exact: true })
}

/** O meio da casa na tela, pela câmera que o canvas publica (`data-camera`: x, y e escala em px de tela). */
async function meioDaCasa(pagina: Page, casa: { col: number; row: number }): Promise<{ x: number; y: number }> {
  const canvas = pagina.locator('canvas[data-camera]').first()
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('o mapa não está na tela')
  return { x: caixa.x + x + (casa.col + 0.5) * GRADE * escala, y: caixa.y + y + (casa.row + 0.5) * GRADE * escala }
}

/** Aperta o mouse no meio do quadrado e leva até o ponto, em passos (o arrasto de verdade, com a pausa antes de soltar). */
async function pegarELevar(pagina: Page, alvo: Locator, ate: { x: number; y: number }): Promise<void> {
  const caixa = await alvo.boundingBox()
  if (caixa === null) throw new Error('o quadrado não está na tela')
  await pagina.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2)
  await pagina.mouse.down()
  await pagina.mouse.move(ate.x, ate.y, { steps: 14 })
}

async function print(pagina: Page, nome: string): Promise<void> {
  await pagina.screenshot({ path: `${PRINTS}/${nome}.png` })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('a Bia usa o Inventário do painel: o expandir e a tecla I abrem a tela grande, o Equipar da faixa vale e arrastar o item larga perto da ficha', async ({
  page: mestre,
  browser,
  baseURL,
}) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await bia.route(`**/media/${ID_DA_BARRA}`, (rota) => rota.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG_DA_BARRA }))
  await bia.route(`**/media/${ID_DA_BALA}`, (rota) => rota.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG_DA_BALA }))
  await mestreAtribui(mestre, BIA, FICHA_DA_BIA)

  // 1. O painel: a seção se chama "Inventário", com a tecla I e o expandir; a barra de cima não tem mais o "Inventário".
  const painel = bia.getByRole('region', { name: 'Inventário' })
  await expect(painel, 'o painel da Bia deveria mostrar o "Inventário"').toBeVisible({ timeout: ESPERA })
  await expect(quadrado(painel, 'Barra de Ouro, 2 unidades')).toBeVisible({ timeout: ESPERA })
  await expect(bia.locator('.pp-bar').getByRole('button', { name: /Inventário/ }), 'o botão "Inventário" deveria ter saído da barra de cima').toHaveCount(0)
  const expandir = painel.getByRole('button', { name: 'Abrir o inventário' })
  await expect(expandir.locator('kbd')).toHaveText('I')
  await print(bia, 'inventario-painel-01-painel-novo')

  // 2. O expandir abre a tela grande (com o desenho dos itens consertado); fechar e a tecla I de novo.
  await expandir.click()
  const telaGrande = bia.getByRole('dialog', { name: 'Inventário' })
  await expect(telaGrande, 'o expandir deveria abrir a tela grande do Inventário').toBeVisible({ timeout: ESPERA })
  await expect(telaGrande.getByRole('grid', { name: `Itens de ${FICHA_DA_BIA}` })).toBeVisible()
  await print(bia, 'inventario-painel-04-tela-grande')
  await telaGrande.getByRole('button', { name: 'Fechar' }).click()
  await expect(telaGrande).toHaveCount(0)
  await bia.keyboard.press('i')
  await expect(telaGrande, 'a tecla I deveria continuar abrindo a tela grande').toBeVisible({ timeout: ESPERA })
  await bia.keyboard.press('Escape')
  await expect(telaGrande).toHaveCount(0)

  // 3. A faixa: tocar a Rosa Fúnebre mostra o nome e as ações da tela grande (sem o "Ver"); o Equipar pede à mesa.
  await quadrado(painel, 'Rosa Fúnebre').click()
  const faixa = painel.getByRole('group', { name: 'Rosa Fúnebre' })
  await expect(faixa.getByRole('button', { name: 'Equipar' })).toBeVisible()
  await expect(faixa.getByRole('button', { name: 'Dar a…' })).toBeVisible()
  await expect(faixa.getByRole('button', { name: 'Largar' })).toBeVisible()
  await expect(faixa.getByRole('button', { name: 'Ver' })).toHaveCount(0)
  await print(bia, 'inventario-painel-02-faixa-com-as-opcoes')
  await faixa.getByRole('button', { name: 'Equipar' }).click()
  await expect(painel.getByRole('status'), 'a mesa deveria equipar a Rosa').toHaveText('Rosa Fúnebre: equipado.', { timeout: ESPERA })
  await expect(quadrado(painel, 'Rosa Fúnebre, equipado'), 'o E de equipado deveria chegar à grade').toBeVisible({ timeout: ESPERA })

  // 4. Arrastar uma Barra de Ouro até a casa na diagonal da ficha: as 9 casas acendem, a do ponteiro destaca, e ao
  //    soltar a barra sai da grade e aparece no chão do mapa (tocar a casa abre o cartão dela).
  const vizinha = await meioDaCasa(bia, { col: CASA_DA_LARA.col + 1, row: CASA_DA_LARA.row + 1 })
  await pegarELevar(bia, quadrado(painel, 'Barra de Ouro, 2 unidades'), vizinha)
  await expect(bia.locator('.pp-soltar__casa'), 'as casas onde dá para soltar deveriam acender').toHaveCount(9)
  await expect(bia.locator('.pp-soltar__casa[data-alvo]'), 'a casa sob o ponteiro deveria destacar').toHaveCount(1)
  await print(bia, 'inventario-painel-03-arrasto-com-as-casas')
  await bia.mouse.up()
  await expect(painel.getByRole('status'), 'a mesa deveria largar a barra na casa').toHaveText('Você largou Barra de Ouro no chão.', { timeout: ESPERA })
  await expect(quadrado(painel, 'Barra de Ouro'), 'uma barra fica na grade').toBeVisible({ timeout: ESPERA })
  await expect(quadrado(painel, 'Barra de Ouro, 2 unidades')).toHaveCount(0)
  await bia.mouse.click(vizinha.x, vizinha.y)
  await expect(bia.getByRole('dialog', { name: 'Barra de Ouro' }), 'a barra deveria estar no chão, na casa onde a Bia soltou').toBeVisible({ timeout: ESPERA })
  await bia.keyboard.press('Escape')

  // 5. Arrastar a Chave para longe (4 casas): ela volta à grade e a linha diz por quê.
  const longe = await meioDaCasa(bia, { col: CASA_DA_LARA.col + 4, row: CASA_DA_LARA.row + 1 })
  await pegarELevar(bia, quadrado(painel, 'Chave do Calabouço'), longe)
  await expect(bia.locator('.pp-soltar__casa[data-alvo]'), 'casa longe não destaca').toHaveCount(0)
  await bia.mouse.up()
  await expect(painel.getByRole('status')).toHaveText('Solte perto da sua ficha.')
  await expect(bia.locator('.pp-arrasto'), 'a cópia volta e some').toHaveCount(0, { timeout: ESPERA })
  await expect(quadrado(painel, 'Chave do Calabouço'), 'a Chave continua na grade').toBeVisible()
})
