// JORNADA SÓ POR CLIQUES DA ETAPA M3b DAS TRANSFORMAÇÕES (docs/design/transformacoes/PLANO.md, pendências 8 e 20): a forma
// Carregada no editor. No livro, o mestre abre a ficha do Kael Dragão, cria uma Transformação nova (Modo Sábio) e clica no
// tipo "Carregada": o botão acende e a linha "Para ligar, precisa" marca "Concentração" com 2 cargas (gasta ao ligar). Ele
// sobe para 3 cargas, salva e reabre: o Carregada continua aceso e as 3 cargas ficaram (o mesmo campo da linha Requisitos).
// Depois troca a linha para "Vida abaixo de" (30%), e o Carregada apaga. Nenhum setState: o disco é de mentira.
//
// VERMELHO (visto em 06/12, com o editor de antes da M3b posto de volta só para a corrida): o botão "Carregada" apagado
// (`locator.click: Timeout 15000ms exceeded` ... `element is not enabled`).
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacoes-m3b-carregada.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'
const KAEL = 'Kael Dragão'
const FORMA = 'Modo Sábio'

test('o mestre cria a Modo Sábio pelo tipo Carregada: "Para ligar: Concentração 2", sobe para 3, salva, reabre e troca para a vida', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABM3B')

  const ficha = await abrirAFichaEmEdicao(page)
  await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  await ficha.getByRole('button', { name: '+ Transformação' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Nome', { exact: true }).fill(FORMA)

  // O tipo Carregada acende e põe a Concentração no "Para ligar" (2 cargas, gasta ao ligar).
  const tipos = editor.getByRole('group', { name: 'Começar de um tipo' })
  const carregada = tipos.getByRole('button', { name: 'Carregada', exact: true })
  await carregada.click()
  await expect(carregada).toHaveAttribute('aria-pressed', 'true')
  const paraLigar = editor.getByRole('group', { name: 'Para ligar, precisa' })
  await expect(paraLigar.getByRole('radio', { name: 'Concentração' })).toBeChecked()
  const cargas = editor.getByRole('spinbutton', { name: 'Cargas de Concentração' })
  await expect(cargas).toHaveValue('2')
  await expect(editor.getByText('cargas (gasta ao ligar)')).toBeVisible()
  await cargas.fill('3')
  await expect(cargas).toHaveValue('3')
  await paraLigar.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/M3b-01-editor-carregada-para-ligar-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()

  // Reaberta: o que a linha gravou ficou no cartão (os requisitos), e o Carregada segue aceso.
  await ficha.getByRole('button', { name: `Abrir ${FORMA} no editor` }).click()
  await expect(tipos.getByRole('button', { name: 'Carregada', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(editor.getByRole('spinbutton', { name: 'Cargas de Concentração' })).toHaveValue('3')

  // "Vida abaixo de": 30% de partida; a Concentração sai e o Carregada apaga.
  await paraLigar.locator('label').filter({ hasText: 'Vida abaixo de' }).click()
  await expect(paraLigar.getByRole('radio', { name: 'Vida abaixo de' })).toBeChecked()
  await expect(editor.getByRole('spinbutton', { name: 'Vida abaixo de (%)' })).toHaveValue('30')
  await expect(tipos.getByRole('button', { name: 'Carregada', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await paraLigar.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/M3b-02-editor-para-ligar-vida-abaixo-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
})

/** Jogadores › Kael Dragão › Abrir ficha › Editar: a ficha em edição. */
async function abrirAFichaEmEdicao(page: Page) {
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  return ficha
}
