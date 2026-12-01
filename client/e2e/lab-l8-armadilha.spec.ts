// JORNADA SÓ POR CLIQUES (L8 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8, ARM): na
// Arena de testes, a Lyra da Runa contra o Bastião. Na vez da Lyra, a Runa Explosiva (a armadilha de 50 num raio 1, que
// some no 1º disparo) cai na casa 4,3, escolhida na grade da mira: fica no chão sem tirar dano. O mestre arrasta o Bastião
// para dentro dela (5,3): a Runa explode nele (50, ou 25 se ele passar no teste de Agilidade) e some, e o Registro diz
// isso. Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
/** A grade "Onde cai" da mira vai `alcance + 1` casas para cada lado de quem usa (`EscolhaDoPonto.tsx`): a Runa tem alcance 6. */
const LADO_DA_GRADE = 7

test('na Arena, a Runa Explosiva da Lyra fica no chão e explode no Bastião que entra nela', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB8A')
  await page.getByRole('button', { name: 'Pôr Lyra da Runa no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // A Lyra nasce na casa 1,3 e o Bastião na 10,3. A Runa cai 3 casas à direita dela (4,3): linha 7 e coluna 10 da grade.
  await vezDe(page, 'Lyra da Runa')
  await page.getByRole('list', { name: 'Ações de Lyra da Runa' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Runa Explosiva/ }).first().click()
  const grade = page.getByRole('grid', { name: 'Casas em volta de quem usa' })
  await grade.getByRole('row').nth(LADO_DA_GRADE).getByRole('gridcell').nth(LADO_DA_GRADE + 3).click()
  await expect(page.getByText('Centro a 3 casas de quem usa.')).toBeVisible()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Runa Explosiva: armadilha raio 1 \(50 de dano\) por 3 rodadas/ }).first()).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L8-02-lyra-poe-a-runa-explosiva-no-chao-1280.png` })

  // O mestre leva o Bastião (10,3) para dentro da Runa (5,3): ela explode nele e some.
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 5, row: 3 })
  await expect(registro.getByRole('listitem').filter({ hasText: /Bastião pisa na armadilha \(Runa Explosiva\).*(25|50) de dano; a armadilha some/ }).first()).toBeVisible()
  await page.waitForTimeout(1000)
  await page.screenshot({ path: `${PROVAS}/L8-03-a-runa-explode-no-bastiao-e-some-1280.png` })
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
