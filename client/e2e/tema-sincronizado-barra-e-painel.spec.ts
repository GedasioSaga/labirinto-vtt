// TEMA SINCRONIZADO (pedido do dono de 07/12/2026: "se um muda o outro muda,
// só que em configurações tem mais opções"). A barra dos andares e
// "Configurar > Ambiente" mostram e mudam o MESMO tema: o do andar na tela.
//
// JORNADA SÓ DE CLIQUES: nada de evaluate, store, setState nem dispatchEvent.
// O mapa ganha o 2º andar como o mestre faz: desenha uma Sala e a leva ao 1º
// piso pelo "Mais ações". Depois: Tocha na barra, o painel mostra Tocha; Frio
// no painel, a barra mostra Frio; desce ao térreo, os dois mostram o dele.
//
// Com LAB_PRINTS_TEMA=1 grava 2 prints (o painel e a barra) em
// docs/design/tema-sincronizado/provas/ (fora disso, nada é escrito).
//
// COMO RODAR: o vite numa porta própria, sem HMR, e os testes reaproveitando
// esse servidor, no Edge da máquina (LAB_PORTA, LAB_REUSA_SERVIDOR=1,
// LAB_NAVEGADOR=msedge, --workers=1).
import { test, expect, type Page } from '@playwright/test'
import { abrirPaginaDoLivro } from './helpers/livroDoMestre'
import { pickTool } from './helpers/tools'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1440, height: 900 } })

const PRINTS = process.env.LAB_PRINTS_TEMA === '1'
const PASTA_DOS_PRINTS = '../docs/design/tema-sincronizado/provas'
/** Abrir o editor pelo vite de desenvolvimento compila centenas de módulos: o teto cobre a máquina carregada. */
const TETO_DA_JORNADA_MS = 240_000

/** Do menu inicial ao editor, só por cliques (o `enterEditor` aquece a store com evaluate). */
async function abrirEditor(page: Page): Promise<void> {
  await page.goto('/')
  await page.getByRole('button', { name: 'Criar Mapas' }).click()
  await page.getByRole('button', { name: 'Criar mapa', exact: true }).click()
  await page.waitForSelector('canvas')
}

/** Uma Sala de 4 x 3 casas no meio do mapa, desenhada com o mouse; devolve um ponto dentro dela. */
async function desenharSala(page: Page): Promise<{ x: number; y: number }> {
  const caixa = await page.locator('canvas').first().boundingBox()
  if (caixa === null) throw new Error('canvas sem caixa')
  const de = { x: caixa.x + caixa.width / 2 - 160, y: caixa.y + caixa.height / 2 - 120 }
  const ate = { x: de.x + 256, y: de.y + 192 }
  await pickTool(page, 'Sala')
  await page.mouse.move(de.x, de.y)
  await page.mouse.down()
  await page.mouse.move(ate.x, ate.y, { steps: 8 })
  await page.mouse.up()
  return { x: (de.x + ate.x) / 2, y: (de.y + ate.y) / 2 }
}

/** Abre "Configurar" pela nota do Mapa vivo (página Cena) e vai à seção Ambiente; devolve o diálogo. */
async function abrirAmbiente(page: Page) {
  await abrirPaginaDoLivro(page, 'Cena')
  await page.getByRole('button', { name: 'Configurar', exact: true }).click()
  const dialogo = page.getByRole('dialog').filter({ has: page.getByRole('navigation', { name: 'Seções da configuração da cena' }) })
  await expect(dialogo).toBeVisible()
  await dialogo.getByRole('navigation', { name: 'Seções da configuração da cena' }).getByRole('button', { name: 'Ambiente', exact: true }).click()
  return dialogo
}

test('Tocha na barra aparece no painel; Frio no painel aparece na barra; outro andar, o tema dele nos dois', async ({ page }) => {
  test.setTimeout(TETO_DA_JORNADA_MS)
  await abrirEditor(page)

  // O 2º andar: a Sala vai ao 1º piso pelo "Mais ações" da seleção, e o editor sobe com ela.
  const dentro = await desenharSala(page)
  await pickTool(page, 'Selecionar')
  await page.mouse.click(dentro.x, dentro.y)
  await page.getByRole('button', { name: 'Mais ações', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Levar ao 1º piso' }).click()
  const barra = page.getByRole('group', { name: 'Piso em edição' })
  await expect(barra).toContainText('1º piso')

  // Tocha na barra: o painel mostra Tocha, como tema do 1º piso.
  await barra.getByRole('combobox', { name: 'Tema do 1º piso' }).selectOption({ label: 'Tocha' })
  let dialogo = await abrirAmbiente(page)
  const temaDoPrimeiro = dialogo.getByRole('radiogroup', { name: 'Tema do 1º piso' })
  await expect(temaDoPrimeiro.getByRole('radio', { name: 'Tocha' })).toHaveAttribute('aria-checked', 'true')
  if (PRINTS) await dialogo.screenshot({ path: `${PASTA_DOS_PRINTS}/01-painel-mostra-a-tocha-da-barra.png` })

  // Frio no painel: fechado o diálogo, a barra mostra Frio.
  await temaDoPrimeiro.getByRole('radio', { name: 'Frio' }).click()
  await expect(temaDoPrimeiro.getByRole('radio', { name: 'Frio' })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Escape')
  await expect(dialogo).toBeHidden()
  await expect(barra.getByRole('combobox', { name: 'Tema do 1º piso' })).toHaveValue('frio')
  if (PRINTS) await barra.screenshot({ path: `${PASTA_DOS_PRINTS}/02-barra-mostra-o-frio-do-painel.png` })

  // Desce ao térreo (que não tem tema): a barra e o painel mostram o dele, Normal.
  await barra.getByRole('button', { name: 'Editar o térreo' }).click()
  await expect(barra).toContainText('Térreo')
  await expect(barra.getByRole('combobox', { name: 'Tema do térreo' })).toHaveValue('normal')
  dialogo = await abrirAmbiente(page)
  const temaDoTerreo = dialogo.getByRole('radiogroup', { name: 'Tema do Térreo' })
  await expect(temaDoTerreo.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'true')
  await expect(temaDoTerreo.getByRole('radio', { name: 'Frio' })).toHaveAttribute('aria-checked', 'false')
})
