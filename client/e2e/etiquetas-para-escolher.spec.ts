// JORNADA SÓ POR CLIQUES das etiquetas para escolher (pedido de 04/12/2026, docs/design/kit-magnetico/PLANO.md "Etiquetas
// para escolher"): o campo Etiquetas da ficha deixa de ser só de escrever. O mestre abre a ficha da Yume no livro e vê o
// conjunto com a Metálico (com quem a lê); marca a Metálico; cria a "Voador" pelo "+ Nova etiqueta"; abre a ficha da
// Sombra e vê a Voador no conjunto dela; abre a Toxina Cumulativa da Sombra no editor e vê a Voador no "ou a etiqueta" do
// alvo; marca a Voador ali e salva, e a ficha da Yume passa a dizer "lida por: Toxina Cumulativa". Nenhum setState,
// evaluate nem store direto: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO (a linha está no PLANO): com o SugestoesDeEtiqueta.tsx de antes (o campo de escrever com o datalist), a ficha
// não tem a lista "Etiquetas" para escolher.
//
// COMO RODAR (de client/): o vite sem HMR numa porta e o teste reaproveitando esse servidor, no Edge:
//   LAB_PORTA=1488 npx vite --config ../tmp/rel-sobras/vite-sem-hmr.config.ts
//   LAB_PORTA=1488 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/etiquetas-para-escolher.spec.ts --workers=1 --trace=off
// Os prints (1280 px) só com LAB_PRINTS=1.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/qualidade-de-vida/depois'
const PRINTS = process.env.LAB_PRINTS === '1'
const YUME = 'Yume'
const SOMBRA = 'Sombra'
const TECNICA_DA_SOMBRA = 'Toxina Cumulativa'

async function abrirAFicha(page: Page, nome: string): Promise<Locator> {
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ has: page.getByText(nome, { exact: true }) }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: nome })
  await ficha.getByRole('button', { name: 'Editar', exact: true }).click()
  return ficha
}

async function print(page: Page, nome: string): Promise<void> {
  if (PRINTS) await page.screenshot({ path: `${PROVAS}/${nome}` })
}

test('a ficha mostra o conjunto de etiquetas; a Voador criada numa ficha aparece na outra e no alvo da técnica', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await abrirArenaDoLaboratorio(page, 'ETQ412')
  await page.getByRole('tab', { name: 'Jogadores' }).click()

  // 1) A ficha da Yume: o conjunto para escolher, com a Metálico e quem a lê.
  const yume = await abrirAFicha(page, YUME)
  const conjunto = yume.getByRole('list', { name: 'Etiquetas', exact: true })
  await conjunto.scrollIntoViewIfNeeded()
  const metalico = conjunto.getByRole('button', { name: /^Metálico/ })
  await expect(metalico).toBeVisible()
  await expect(metalico).toContainText('lida por:')
  await expect(metalico).toHaveAttribute('aria-pressed', 'false')

  // 2) Marca a Metálico: fica marcada no conjunto e vira chip das postas.
  await metalico.click()
  await expect(metalico).toHaveAttribute('aria-pressed', 'true')
  await expect(yume.getByRole('list', { name: 'Etiquetas postas' })).toContainText('Metálico')

  // 3) Cria a Voador pelo "+ Nova etiqueta": entra no conjunto, marcada nesta ficha.
  await yume.getByRole('button', { name: '+ Nova etiqueta' }).click()
  const nome = yume.getByRole('textbox', { name: 'Nome da etiqueta nova' })
  await nome.pressSequentially('Voador', { delay: 60 })
  await yume.getByRole('button', { name: '+ Criar etiqueta «Voador»' }).click()
  const voador = conjunto.getByRole('button', { name: /^Voador/ })
  await expect(voador).toHaveAttribute('aria-pressed', 'true')
  await expect(voador).toContainText('nenhuma regra lê ainda')
  await print(page, 'etiquetas-01-ficha-com-o-conjunto-1280.png')
  await yume.getByRole('button', { name: 'Salvar', exact: true }).click()
  await yume.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(yume).toBeHidden()

  // 4) Outra ficha: a Sombra vê a Voador no conjunto, sem marcar.
  const sombra = await abrirAFicha(page, SOMBRA)
  const daSombra = sombra.getByRole('list', { name: 'Etiquetas', exact: true })
  await daSombra.scrollIntoViewIfNeeded()
  const voadorNaSombra = daSombra.getByRole('button', { name: /^Voador/ })
  await expect(voadorNaSombra).toBeVisible()
  await expect(voadorNaSombra).toHaveAttribute('aria-pressed', 'false')
  await print(page, 'etiquetas-02-outra-ficha-ve-a-criada-1280.png')

  // 5) O editor da técnica: o "ou a etiqueta" do alvo é o mesmo seletor, com a Voador.
  await sombra.getByRole('button', { name: `Abrir ${TECNICA_DA_SOMBRA} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  const soContra = editor.getByRole('checkbox', { name: /^Só (contra|em) quem já tem um selo ou uma etiqueta/ })
  await soContra.scrollIntoViewIfNeeded()
  await soContra.check()
  const ouAEtiqueta = editor.getByRole('list', { name: 'ou a etiqueta', exact: true })
  await ouAEtiqueta.scrollIntoViewIfNeeded()
  await expect(ouAEtiqueta.getByRole('button', { name: /^Voador/ })).toBeVisible()
  await expect(ouAEtiqueta.getByRole('button', { name: /^Metálico/ })).toBeVisible()
  await print(page, 'etiquetas-03-alvo-da-tecnica-1280.png')

  // 6) A técnica passa a ler a Voador: a ficha da Yume mostra quem a lê.
  await ouAEtiqueta.getByRole('button', { name: /^Voador/ }).click()
  await expect(ouAEtiqueta.getByRole('button', { name: /^Voador/ })).toHaveAttribute('aria-pressed', 'true')
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await sombra.getByRole('button', { name: 'Salvar', exact: true }).click()
  await sombra.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(sombra).toBeHidden()
  const deNovo = await abrirAFicha(page, YUME)
  await expect(deNovo.getByRole('list', { name: 'Etiquetas', exact: true }).getByRole('button', { name: /^Voador/ })).toContainText(`lida por: ${TECNICA_DA_SOMBRA}`)
})
