// JORNADA SÓ POR CLIQUES (L5c do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, "Arena
// (jornada)"): na Arena de testes, o Kael de Pedra (Pele de Pedra: ao ser atingido, antes do dano, liga a forma Pedra, que
// leva 50% menos de dano; 500 de vida) apanha do Golpe Sangrento do Ragnar (70). A forma liga, e o registro mostra o dano
// já cortado: a carta do Kael de Pedra desce para 465, não para 430. Nenhum setState: o disco é de mentira
// (helpers/laboratorio.ts, as personas do laboratório), o resto é clique.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Kael de Pedra apanha: a Pele de Pedra liga a Pedra e o mesmo golpe já sai com -50%', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB5C')
  await page.getByRole('button', { name: 'Pôr Ragnar no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Kael de Pedra no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  const cartaDe = (nome: string, vida: string) => page.getByRole('button', { name: new RegExp(`º ${nome}, .*HP ${vida}`) })
  await expect(cartaDe('Kael de Pedra', '500 de 500')).toBeVisible()

  await vezDe(page, 'Ragnar')
  await page.getByRole('list', { name: 'Ações de Ragnar' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Golpe Sangrento/ }).first().click()
  const noKael = page.getByRole('checkbox', { name: /Kael de Pedra/ })
  if (!(await noKael.isChecked())) await noKael.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await page.getByRole('button', { name: 'Não reagir' }).click()

  // A linha do golpe diz que a Pele de Pedra ligou a Pedra e que o dano veio cortado pela forma.
  const linha = registro.getByRole('listitem').filter({ hasText: /Pele de Pedra: Pedra ligou/ }).filter({ hasNotText: /desfeito/ })
  await expect(linha).toBeVisible()
  await expect(linha).toContainText('−50%')
  await expect(cartaDe('Kael de Pedra', '465 de 500')).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L5-GAT-02-pele-de-pedra-corta-o-mesmo-golpe-1280.png` })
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
