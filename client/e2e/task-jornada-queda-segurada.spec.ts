// JORNADA SÓ POR CLIQUES DO OVERLOAD QUE SÓ ABRE NA QUEDA (a peça "De pé", 28/12/2026): o mestre monta no editor, a partir do
// modelo "Overload na queda", uma técnica com a peça De pé e uma Transformação junto, e salva na ficha; na luta, a jogadora
// com vida a vê fechada, cinza. A hora da queda (o golpe, a pergunta e a resposta pela sala) é provada em
// src/net/batalhaNoHost.queda.test.ts.
//
// COMO PROVA: a LAN de mentira (helpers/lanDeMentira.ts), com o app do mestre e o `player.html` inteiros. Uma folha só, com
// os quadros na ordem, vai para `FOLHA_DA_JORNADA` (ou para a pasta de artefatos do Playwright).
import { test, expect as expectDoPlaywright, type Page } from '@playwright/test'
import { createEmptyMap } from '../src/lib/mapFactory'
import { serializeMap } from '../src/lib/mapFile'
import { VERSAO_DA_MIGRACAO_DA_MOCHILA } from '../src/lib/mochila/marcador'
import type { MapData, Token } from '../src/types/map'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui } from './helpers/lanDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CODIGO = 'QUEDA1'
const BIA = 'Bia'
const AVENTURA = 'TESTE-CLAUDE Queda'
const CENA = 'scene_queda'
const CHAVE_DO_MAPA = 'map_queda'
const PASTA = `C:/appdata/maps/${CHAVE_DO_MAPA}`
const HEROINA = 'Heroína'
const PIRATA = 'Pirata'
const TECNICA = 'Última Força'
const GRADE = 50
const TELA = { width: 1280, height: 800 }
/** Espera de tela comum (mensagem cruzar o fio, o dado rolar e a tela pintar). */
const ESPERA = 15_000
const LARGURA_DO_QUADRO = 640
const expect = expectDoPlaywright.configure({ timeout: ESPERA })

function mapa(): MapData {
  const base = createEmptyMap(CHAVE_DO_MAPA, AVENTURA, 16, 10, GRADE)
  const token = (id: string, characterId: string, name: string, coluna: number, color: string): Token => ({ id, characterId, name, x: coluna * GRADE + GRADE / 2, y: 5 * GRADE + GRADE / 2, size: 1, image: null, color })
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 8 * GRADE, cy: 5 * GRADE, w: 16 * GRADE - 20, h: 10 * GRADE - 20 }, op: 'add', modifiers: {} }],
    tokens: [token('tok-heroina', 'p-heroina', HEROINA, 6, '#3cff00'), token('tok-pirata', 'p-pirata', PIRATA, 7, '#ff5533')],
  }
}

/** A Heroína tem 30 de vida e nenhum desvio: o primeiro golpe do Pirata (Força 40) a leva a 0. */
function disco(): Record<string, string> {
  const atributos = { forca: 40, agilidade: 10, percepcao: 20, resistencia: 0, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = [
    { id: 'p-heroina', tipo: 'jogador', nome: HEROINA, atributos, recursos: { hp: 30, sp: 200 }, maximos: { hp: 300, sp: 200 } },
    { id: 'p-pirata', tipo: 'npc', nome: PIRATA, atributos: { ...atributos, agilidade: 40 }, recursos: { hp: 2000, sp: 50 }, maximos: { hp: 2000, sp: 50 } },
  ]
  const aventura = { version: 1, id: 'adv_queda', name: AVENTURA, startSceneId: CENA, scenes: [{ id: CENA, name: AVENTURA, file: 'map.json' }], sistemaDeRpg: 'one-piece', personagens, mochilaMigrada: VERSAO_DA_MIGRACAO_DA_MOCHILA }
  return {
    [`${PASTA}/map.json`]: serializeMap(mapa()),
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
}

test.afterEach(async () => {
  await fecharAsJogadoras()
})

const mesaDo = (mestre: Page) => mestre.getByRole('complementary', { name: 'Mesa da batalha' })

/** O mestre passa a vez (Mesa da batalha) até a de `nome`. */
async function vezDe(mestre: Page, nome: string): Promise<void> {
  const quem = mestre.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await mesaDo(mestre).getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}

/** Monta a técnica no editor: o modelo, a Transformação junto e o dado da jornada. */
async function montarATecnica(mestre: Page, foto: (page: Page, legenda: string) => Promise<void>): Promise<void> {
  await mesaDo(mestre).getByRole('button', { name: new RegExp(`^${HEROINA} .*: menu da carta$`) }).click()
  await mestre.getByRole('menuitem', { name: /^Abrir a ficha/ }).click()
  const ficha = mestre.getByRole('dialog', { name: HEROINA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('tab', { name: /^Habilidades/ }).click()
  await ficha.getByRole('button', { name: /^\+ Habilidade/ }).click()
  const editor = mestre.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByRole('textbox', { name: 'Nome', exact: true }).fill(TECNICA)
  await editor.getByRole('button', { name: 'Começar de um modelo' }).first().click()
  const modelos = mestre.getByRole('dialog', { name: 'Começar de um modelo' })
  await modelos.getByRole('group', { name: 'Overload que só abre numa hora' }).scrollIntoViewIfNeeded()
  await foto(mestre, 'Os dois modelos prontos')
  await modelos.getByRole('button', { name: /^Overload na queda/ }).click()
  await editor.getByRole('group', { name: 'Pôr peça' }).getByRole('button', { name: /^Transformação/ }).click()
  const dePe = editor.getByRole('region', { name: 'De pé' })
  await dePe.getByRole('combobox', { name: 'Qual dado a cada turno' }).selectOption({ label: 'd4' })
  await dePe.getByRole('spinbutton', { name: 'A partir de quanto o dado passa a cada turno' }).fill('1')
  await dePe.getByRole('spinbutton', { name: 'Quanto a dificuldade sobe a cada turno' }).fill('4')
  await expect(dePe.getByText('A Transformação desta habilidade liga junto')).toBeVisible()
  await expect(editor.getByText('A duração é a da peça De pé desta habilidade: 3 turnos.')).toHaveCount(1)
  await dePe.scrollIntoViewIfNeeded()
  await foto(mestre, 'A peça De pé, com a Transformação junto')
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(ficha).toBeHidden()
}

test('o mestre monta o Overload da queda pelo modelo, com uma Transformação junto, e a jogadora o vê fechado', async ({ page: mestre, browser, baseURL }, info) => {
  test.setTimeout(420_000)
  mestre.setDefaultTimeout(ESPERA)
  mestre.setDefaultNavigationTimeout(180_000)
  if (baseURL === undefined) throw new Error('sem baseURL no playwright.config')
  const quadros: { legenda: string; png: string }[] = []
  const foto = async (page: Page, legenda: string): Promise<void> => {
    quadros.push({ legenda: `${quadros.length + 1}. ${legenda}`, png: (await page.screenshot()).toString('base64') })
  }
  const folha = async (): Promise<void> => {
    const pagina = await mestre.context().newPage()
    await pagina.setViewportSize({ width: 3 * (LARGURA_DO_QUADRO + 8) + 16, height: 600 })
    const celulas = quadros.map(({ legenda, png }) => `<figure><img src="data:image/png;base64,${png}"><figcaption>${legenda}</figcaption></figure>`).join('')
    await pagina.setContent(`<style>body{margin:8px;background:#111;color:#eee;font:18px sans-serif;display:grid;grid-template-columns:repeat(3,${LARGURA_DO_QUADRO}px);gap:8px}figure{margin:0}img{width:100%;display:block}figcaption{padding:4px}</style>${celulas}`)
    await pagina.screenshot({ path: process.env.FOLHA_DA_JORNADA ?? info.outputPath('queda-segurada.png'), fullPage: true })
    await pagina.close()
  }

  try {
    const rede = await mestreAbreAMesa(mestre, { arquivos: disco(), aventura: AVENTURA, codigo: CODIGO, guardaAsGravacoes: false })
    const jogadora = await jogadoraEntra(browser, baseURL, rede, { clientId: 'c-bia', nome: BIA, viewport: TELA, espera: ESPERA })
    jogadora.setDefaultTimeout(ESPERA)
    await expect.poll(() => mestre.locator('#lb-rail-panel-room').innerText(), { timeout: ESPERA }).toContain(BIA)
    await mestreAtribui(mestre, BIA, HEROINA)
    const livro = mestre.getByRole('complementary', { name: 'Livro da mesa' })
    await livro.getByRole('tab', { name: 'Batalha' }).click()
    await livro.getByRole('button', { name: 'Iniciar batalha' }).click()
    await livro.getByRole('button', { name: /^Iniciar com 2/ }).click()
    await expect(mesaDo(mestre)).toBeVisible()
    await montarATecnica(mestre, foto)

    // De pé e com vida, a técnica está fechada: cinza, com o motivo.
    await vezDe(mestre, HEROINA)
    await jogadora.getByRole('list', { name: `Ações de ${HEROINA}` }).getByRole('button', { name: /^Transformação/ }).click()
    // Com a Transformação junto, ela mora na lista das formas.
    const fechada = jogadora.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${TECNICA}`) })
    await expect(fechada).toBeDisabled()
    await foto(jogadora, 'Fechada enquanto ela tem vida')
  } finally {
    if (quadros.length > 0) await folha()
  }
})
