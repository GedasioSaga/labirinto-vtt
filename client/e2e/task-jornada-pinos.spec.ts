// OS PINOS POR INTENÇÃO (M80), só com cliques, arrastos e teclas, pela mesa online:
//  1. o mestre pega a ferramenta Pino, crava cinco (o cursor já cai no nome), esconde um e liga três num caminho;
//  2. a Bia recebe os quatro à vista; o escondido só aparece quando a Lara chega perto dele;
//  3. ela abre um pino, lê o texto, anota, marca como resolvido, guarda no diário e chama o grupo;
//  4. no cartão do mestre aparece quem abriu e que o grupo resolveu.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts). O mapa vem do arquivo; o resto é gesto, sem mexer em store.
// O que NÃO vai no fio dela está em `src/net/hostBridge.pinosSecretos.test.ts`.
//
// COMO RODAR: LAB_NAVEGADOR=msedge npx playwright test e2e/task-jornada-pinos.spec.ts --workers=1
// Com PINOS_FOTOS=<pasta>, guarda uma foto JPG de cada momento.
import { test, expect, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import type { MapData, Token } from '../src/types/map'
import { canvasDoMapa } from './helpers/canvasDoMapa'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

const TELA = { width: 1600, height: 900 }
test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: TELA })

const FOTOS = process.env.PINOS_FOTOS ?? ''
const BIA = 'Bia'
const LARA = 'Lara'
const AVENTURA = 'TESTE-CLAUDE Pinos por intenção'
const ID_CENA = 'scene_pinos_por_intencao'
const CHAVE_DO_MAPA = 'map_pinos_por_intencao'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const GRADE = 50
const ESPERA = 12_000

interface Casa {
  col: number
  row: number
}
/** Onde a Lara começa e onde ela para, a uma casa do pino escondido. */
const LARGADA: Casa = { col: 11, row: 6 }
const PERTO_DO_ESCONDIDO: Casa = { col: 16, row: 3 }

interface PinoDaJornada extends Casa {
  tecla: string
  nome: string
  texto: string
  escondido?: true
}
const ESTATUA: PinoDaJornada = { col: 5, row: 3, tecla: '1', nome: 'A estátua sem rosto', texto: 'O rosto foi raspado há pouco tempo.' }
const PINOS: readonly PinoDaJornada[] = [
  ESTATUA,
  { col: 8, row: 2, tecla: '2', nome: 'Pegadas fundas', texto: 'Quem passou levava peso.' },
  { col: 11, row: 3, tecla: '8', nome: 'Quadro de avisos', texto: 'Procura-se quem ouça o sino.' },
  { col: 14, row: 5, tecla: '6', nome: 'A dona da carroça', texto: 'Se vai para a caverna, leve luz.' },
  { col: 17, row: 3, tecla: '3', nome: 'Baú atrás da lenha', texto: 'Tem um fundo falso.', escondido: true },
]
const NOTA = 'Voltar aqui de noite'

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 22, 12, GRADE)
  const lara: Token = { id: 'tok-lara', characterId: 'p-lara', name: LARA, x: (LARGADA.col + 0.5) * GRADE, y: (LARGADA.row + 0.5) * GRADE, size: 1, image: null, color: '#4e7fae' }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 11 * GRADE, cy: 6 * GRADE, w: 22 * GRADE - 20, h: 12 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [lara],
  }
}

function disco(): Record<string, string> {
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const lara = { id: 'p-lara', tipo: 'jogador', nome: LARA, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 }, mochila: [] }
  const aventura = { version: 1, id: 'adv_pinos_por_intencao', name: AVENTURA, startSceneId: ID_CENA, scenes: [{ id: ID_CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens: [lara], mochilaMigrada: 2 }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

/** O meio da casa na tela, pela câmera que o mapa publica ("x y escala"). `sobe` = pixels acima do chão, onde fica a cabeça do pino. */
async function naTela(page: Page, { col, row }: Casa, sobe = 0): Promise<{ x: number; y: number }> {
  const canvas = canvasDoMapa(page)
  await expect(canvas).toHaveAttribute('data-camera', /\d/)
  const [x, y, escala] = ((await canvas.getAttribute('data-camera')) ?? '').split(' ').map(Number)
  const caixa = await canvas.boundingBox()
  if (caixa === null || x === undefined || y === undefined || escala === undefined) throw new Error('sem mapa na tela')
  return { x: caixa.x + x + (col + 0.5) * GRADE * escala, y: caixa.y + y + (row + 0.5) * GRADE * escala - sobe }
}

/** A câmera desliza ao centralizar e ao abrir um cartão: o gesto só vale com ela parada. */
async function cameraParada(page: Page): Promise<void> {
  let antes = ''
  await expect
    .poll(async () => {
      const agora = (await canvasDoMapa(page).getAttribute('data-camera')) ?? ''
      const parada = agora === antes
      antes = agora
      return parada
    }, { intervals: [300], timeout: ESPERA })
    .toBe(true)
}

/** Clica no desenho do pino, um pouco acima do lugar dele: quem está em pé cresce para cima, e o deitado também cobre esse ponto. */
async function clicarNoPino(page: Page, casa: Casa): Promise<void> {
  await cameraParada(page)
  const { x, y } = await naTela(page, casa, 12)
  await page.mouse.click(x, y)
}

/** Quantos pinos novos a tela desenha agora (`data-pinos-novos` = "pinos montes leque pintando"). */
const quantosPinos = (page: Page) => expect.poll(async () => Number(((await page.locator('[data-pinos-novos]').first().getAttribute('data-pinos-novos')) ?? '0').split(' ')[0]), { timeout: ESPERA })

async function foto(page: Page, nome: string): Promise<void> {
  if (FOTOS === '') return
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${FOTOS}/${nome}.jpg`, type: 'jpeg', quality: 82 })
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

test('o mestre crava cinco pinos, esconde um e liga três; a Bia acha, abre, anota e resolve, e o mestre fica sabendo', async ({ page: mestre, browser, baseURL }) => {
  test.setTimeout(300_000)
  mestre.setDefaultTimeout(15_000)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: 'PINOS1', guardaAsGravacoes: false })
  const bia = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
  bia.setDefaultTimeout(15_000)
  await mestreAtribui(mestre, BIA, LARA)

  // 1. Cinco pinos: a ferramenta já entra com o primeiro na mão, e a tecla troca de pino.
  await mestre.getByRole('button', { name: 'Pino', exact: true }).click()
  await expect(mestre.getByRole('toolbar', { name: 'Pinos' })).toBeVisible()
  const cartao = mestre.getByRole('dialog', { name: 'O pino' })
  const nome = cartao.getByRole('textbox', { name: 'Nome do pino' })
  for (const [i, pino] of PINOS.entries()) {
    if (i > 0) await mestre.keyboard.press(pino.tecla)
    const { x, y } = await naTela(mestre, pino)
    await mestre.mouse.move(x - 40, y - 30)
    if (i === 0) await foto(mestre, '1-mestre-bandeja')
    await mestre.mouse.click(x, y)
    await expect(nome, `cravou ${pino.nome}: o cursor cai no nome`).toBeFocused()
    await mestre.keyboard.type(pino.nome, { delay: 15 })
    await expect(nome).toHaveValue(pino.nome)
    await cartao.getByRole('textbox', { name: 'Texto do pino' }).fill(pino.texto)
    if (pino.escondido) await cartao.getByRole('button', { name: 'Esconder até acharem' }).click()
    if (i === 0) await foto(mestre, '2-mestre-cartao')
    await nome.press('Enter')
    await expect(cartao).toBeHidden()
  }
  await quantosPinos(mestre).toBe(PINOS.length)

  // O caminho: abre o primeiro, liga os outros dois clicando no mapa, na ordem.
  const [primeiro, segundo, terceiro] = PINOS
  if (primeiro === undefined || segundo === undefined || terceiro === undefined) throw new Error('faltou pino na lista da jornada')
  await clicarNoPino(mestre, primeiro)
  await expect(cartao).toBeVisible()
  // Com o Livro já na página Ficha, as abas estão à vista e o botão diz "Menos escolhas".
  const mais = cartao.getByRole('button', { name: 'Mais escolhas' })
  if (await mais.isVisible()) await mais.click()
  await mestre.getByRole('tab', { name: 'Aparência', exact: true }).click()
  await foto(mestre, '3-mestre-aparencia')
  await mestre.getByRole('tab', { name: 'O que acontece', exact: true }).click()
  await foto(mestre, '4-mestre-o-que-acontece')
  await mestre.getByRole('tab', { name: 'Quem vê', exact: true }).click()
  await foto(mestre, '5-mestre-quem-ve')
  await mestre.getByRole('tab', { name: 'Caminho', exact: true }).click()
  await mestre.getByRole('button', { name: 'Novo caminho' }).click()
  // O caminho novo já nasce com este pino e esperando os próximos.
  await expect(mestre.getByRole('button', { name: 'Pronto', exact: true })).toBeVisible()
  await clicarNoPino(mestre, segundo)
  await clicarNoPino(mestre, terceiro)
  await mestre.getByRole('button', { name: 'Pronto', exact: true }).click()
  await expect(mestre.getByText('O grupo passou por 0 de 3.', { exact: false })).toBeVisible()
  await foto(mestre, '6-mestre-caminho')

  // 2. A Bia tem os quatro à vista; o escondido só depois de a Lara chegar perto.
  const painel = bia.locator('.pp-bar > .pp-toggle')
  if ((await painel.getAttribute('aria-expanded')) === 'true') await painel.click()
  await quantosPinos(bia).toBe(PINOS.length - 1)
  await foto(bia, '7-jogadora-mapa')
  await cameraParada(bia)
  const de = await naTela(bia, LARGADA)
  const ate = await naTela(bia, PERTO_DO_ESCONDIDO)
  await bia.mouse.move(de.x, de.y)
  await bia.mouse.down()
  await bia.waitForTimeout(250)
  await bia.mouse.move(ate.x, ate.y, { steps: 14 })
  await bia.waitForTimeout(250)
  await bia.mouse.up()
  await quantosPinos(bia).toBe(PINOS.length)
  await foto(bia, '8-jogadora-achou')

  // 3. Ela abre a estátua: lê, anota, resolve, guarda e chama o grupo.
  await clicarNoPino(bia, ESTATUA)
  await expect.poll(() => rede.pedidos.includes('pino.tocar'), { message: 'o toque dela sai para o mestre', timeout: ESPERA }).toBe(true)
  await expect(bia.getByText(ESTATUA.texto)).toBeVisible()
  await foto(bia, '9-jogadora-cartao')
  const nota = bia.getByRole('textbox', { name: 'Sua nota, só você lê' })
  await nota.click()
  await bia.keyboard.type(NOTA, { delay: 15 })
  await bia.getByRole('button', { name: 'Marcar como resolvido' }).click()
  await expect(bia.getByRole('button', { name: 'Resolvido', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(nota, 'a nota continua lá depois da volta do mestre').toHaveValue(NOTA)
  await bia.getByRole('button', { name: 'Guardar no diário' }).click()
  await foto(bia, '10-jogadora-resolvido')
  await bia.getByRole('button', { name: 'Chamar o grupo' }).click()
  await expect(nota, 'chamar o grupo tira o cartão da frente').toBeHidden()

  // 4. O mestre: quem abriu e que o grupo resolveu, no cartão do pino.
  await mestre.keyboard.press('Escape')
  await clicarNoPino(mestre, ESTATUA)
  await expect(cartao).toContainText(`${LARA} já abriu.`)
  await expect(cartao).toContainText('O grupo marcou como resolvido.')
  await foto(mestre, '11-mestre-sabe')
})
