// JORNADA SÓ POR CLIQUES (L5 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, GAT): na
// Arena de testes, o Ragnar (Sede de Sangue: ao derrubar, cura 30 e age fora da vez; começa com 500 de 600) contra o Recruta
// (40 de vida) e o Bastião. O Golpe Sangrento (70) derruba o Recruta: o registro diz que a Sede de Sangue disparou sozinha,
// a carta do Ragnar sobe para 530, e o Desfazer da linha da passiva volta a vida e tira a ação. Nenhum setState: o disco é
// de mentira (helpers/laboratorio.ts, as personas do laboratório), o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Ragnar derruba o Recruta: a Sede de Sangue cura 30 e dá a ação fora da vez, e o Desfazer volta', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB05')
  await page.getByRole('button', { name: 'Pôr Ragnar no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Recruta no Lado B' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  const cartaDe = (nome: string, vida: string) => page.getByRole('button', { name: new RegExp(`º ${nome}, .*HP ${vida}`) })
  await expect(cartaDe('Ragnar', '500 de 600')).toBeVisible()

  await vezDe(page, 'Ragnar')
  await page.getByRole('list', { name: 'Ações de Ragnar' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Golpe Sangrento/ }).first().click()
  const noRecruta = page.getByRole('checkbox', { name: /Recruta/ })
  if (!(await noRecruta.isChecked())) await noRecruta.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await page.getByRole('button', { name: 'Não reagir' }).click()

  // A passiva dispara sozinha, numa linha própria: a cura e a ação fora da vez.
  const linha = registro.getByRole('listitem').filter({ hasText: /Sede de Sangue \(Ao derrubar\) · \+30 HP · age fora da vez/ }).filter({ hasNotText: /desfeito/ })
  await expect(linha).toBeVisible()
  await expect(cartaDe('Ragnar', '530 de 600')).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L5-GAT-01-sede-de-sangue-ao-derrubar-1280.png` })

  // O Desfazer da linha da passiva volta a vida do Ragnar.
  // R0 (auditor do bloco 6, achado 6): o Desfazer tira também a ação fora da vez que a passiva deu, não só a cura.
  const guardada = page.getByText(/Guardado \(Sede de Sangue de Ragnar\)/)
  await expect(guardada.first()).toBeVisible()
  await linha.getByRole('button', { name: /^Desfazer: / }).click()
  await expect(cartaDe('Ragnar', '500 de 600')).toBeVisible()
  await expect(guardada).toHaveCount(0)
})

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
