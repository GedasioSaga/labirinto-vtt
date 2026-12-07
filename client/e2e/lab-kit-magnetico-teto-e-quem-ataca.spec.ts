// JORNADA SÓ POR CLIQUES DE G1 E G2 DO KIT MAGNÉTICO (docs/design/kit-magnetico/PLANO.md §10): o teto da rodada somando
// todas as regras de subir e a etiqueta na ficha de quem ataca, no editor da peça Acumulador.
//
// No livro, o mestre abre a ficha do Vagn do laboratório (ficha inventada), abre o Soco Magnético no editor e, na Carga
// Magnética, marca "no máximo por rodada, somando todas as regras", põe o jeito "Receber dano" e escolhe "com a etiqueta em
// quem ataca". O "Em palavras" diz as duas coisas. Salva, fecha, abre de novo: as duas voltaram do disco.
//
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// COMO RODAR: LAB_PORTA=1736 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-kit-magnetico-teto-e-quem-ataca.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/kit-magnetico/provas'
const VAGN = 'Vagn'
const TECNICA = 'Soco Magnético'
const TETO = 'Sobe no máximo 1 por rodada, somando todas as regras.'
/** A regra nova vem no fim da linha "Sobe: ..." (as regras de subir numa linha só, separadas por ponto e vírgula). */
const DE_QUEM_ATACA = /; \+1 ao receber dano \(só nos golpes de quem é Metálico\)\.$/

test('o mestre põe o teto da rodada somando tudo e o "ao receber dano de quem é Metálico" na Carga, e os dois voltam do disco', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABG12')

  // O livro: Jogadores › Vagn › Abrir ficha › Editar › Soco Magnético no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  let { ficha, editor } = await abrirOSoco(page)
  const teto = editor.getByRole('checkbox', { name: 'no máximo por rodada, somando todas as regras' })
  await teto.scrollIntoViewIfNeeded()
  await teto.check()
  await editor.getByRole('combobox', { name: 'Outro jeito de subir' }).selectOption({ label: 'Receber dano' })
  const etiquetaDaNova = editor.getByRole('group', { name: 'Só em: etiqueta' }).last()
  await etiquetaDaNova.scrollIntoViewIfNeeded()
  await etiquetaDaNova.getByText('com a etiqueta em quem ataca', { exact: true }).click()
  const palavras = emPalavras(editor)
  await expect(palavras.getByText(TETO, { exact: true })).toBeVisible()
  await expect(palavras.getByText(DE_QUEM_ATACA)).toBeVisible()
  // O print mostra os dois controles novos: a etiqueta em quem ataca da regra nova e o teto somando tudo logo abaixo.
  await etiquetaDaNova.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/G12-01-editor-teto-e-quem-ataca-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(ficha).toBeHidden()

  // De novo: a ficha relida do disco traz o teto marcado e a regra com a etiqueta em quem ataca.
  ;({ ficha, editor } = await abrirOSoco(page))
  await expect(editor.getByRole('checkbox', { name: 'no máximo por rodada, somando todas as regras' })).toBeChecked()
  await expect(editor.getByRole('group', { name: 'Só em: etiqueta' }).last().getByRole('radio', { name: 'com a etiqueta em quem ataca' })).toBeChecked()
  const relidas = emPalavras(editor)
  await expect(relidas.getByText(TETO, { exact: true })).toBeVisible()
  await expect(relidas.getByText(DE_QUEM_ATACA)).toBeVisible()
  await relidas.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/G12-02-relido-do-disco-1280.png` })
})

/** Jogadores › Vagn › Abrir ficha › Editar › o Soco Magnético no editor. */
async function abrirOSoco(page: Page): Promise<{ ficha: Locator; editor: Locator }> {
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: VAGN }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: VAGN })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  // Dois botões com o mesmo nome (o cartão e o nome dele na lista); os dois abrem o mesmo editor.
  await ficha.getByRole('button', { name: `Abrir ${TECNICA} no editor` }).first().click()
  return { ficha, editor: page.getByRole('dialog', { name: 'Editor da habilidade' }) }
}

/** O "Em palavras" da peça Acumulador. */
function emPalavras(editor: Locator): Locator {
  return editor.locator('.lb-pc__palavras')
}
