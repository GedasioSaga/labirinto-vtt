// JORNADA SÓ POR CLIQUES (L6c do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L6, "Ficou"
// (c) e (d)): na Arena de testes, o Morvath Erguedor contra a Rosa e o Brakka. O mestre derruba o Brakka pelo "Dar dano…"
// da carta; na vez do Morvath, a mira do Erguer acende o Brakka caído e não diz "Ninguém do seu lado caiu" (o Erguer mira
// o INIMIGO caído). Erguido, o Brakka passa a mostrar o Lado A na carta da ordem. L6d (h): o caído não reage ao reviver
// (a nota da mira diz, e não aparece o "Não reagir"). L6f: erguido, o Brakka sai da ordem e age na carta do bando do
// Morvath; o Desfazer devolve a carta dele. L6g (achado 6 do auditor do bloco 11): na vez do bando ele bate com o Golpe
// Sangrento na Rosa e o dano sai; o painel diz "1 erguido". Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'

test('na Arena, o Morvath ergue o Brakka caído: a mira acende o caído e ele entra no bando do Morvath', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB6C')
  await page.getByRole('button', { name: 'Pôr Morvath Erguedor no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Pôr Brakka no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  // O mestre derruba o Brakka: "Dar dano…" no menu da carta dele.
  await cartaDe(page, 'Brakka').click()
  await page.getByRole('menu').getByRole('menuitem', { name: /^Dar dano/ }).click()
  const janela = page.getByRole('dialog', { name: 'Dar dano' })
  await expect(janela.getByRole('combobox', { name: 'Em quem' })).toHaveValue(/./)
  await expect(janela.getByRole('combobox', { name: 'Em quem' }).locator('option:checked')).toHaveText('Brakka')
  await janela.getByRole('textbox', { name: 'Dano' }).fill('9999')
  await janela.getByRole('button', { name: /^Dar 9999 de dano/ }).click()
  await expect(cartaDe(page, 'Brakka')).toHaveAccessibleName(/HP 0 de/)
  await expect(cartaDe(page, 'Brakka')).toHaveAccessibleName(/equipe Lado B/)

  await vezDe(page, 'Morvath Erguedor')
  await abrirOErguer(page)
  // A mira do Erguer: o Brakka caído acende e a nota do reviver de aliado não aparece.
  const noBrakka = page.getByRole('checkbox', { name: /Brakka/ })
  await expect(noBrakka).toHaveCount(1)
  await expect(page.getByText('Ninguém do seu lado caiu', { exact: false })).toHaveCount(0)
  // L6d (h): o caído não reage ao reviver; a nota da mira diz isso, e o golpe sai sem a caixa da reação.
  await expect(page.getByText('Reviver: o caído não reage.', { exact: false })).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L6-04-erguer-mira-o-brakka-caido-1280.png` })
  if (!(await noBrakka.isChecked())) await noBrakka.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Erguer/ }).filter({ hasText: /Brakka/ }).filter({ hasText: /sem reação/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /^Não reagir/ })).toHaveCount(0)
  // L6f: erguido, o Brakka sai da ordem e entra na carta do bando do Morvath, "Brakka de Morvath Erguedor", no Lado A (antes, a carta própria dele ia ao Lado A).
  const ordem = page.getByRole('list', { name: 'Ordem dos turnos' })
  await expect(ordem.getByRole('button', { name: /º Brakka,/ })).toHaveCount(0)
  await expect(ordem.getByRole('button', { name: /º Brakka de Morvath Erguedor,/ })).toHaveCount(1)
  // O Desfazer da linha do Erguer devolve a carta dele ao lugar, caído e no Lado B, e o bando some.
  await registro.getByRole('listitem').filter({ hasText: /Erguer/ }).first().getByRole('button', { name: /^Desfazer: / }).click()
  await expect(cartaDe(page, 'Brakka')).toHaveAccessibleName(/HP 0 de/)
  await expect(cartaDe(page, 'Brakka')).toHaveAccessibleName(/equipe Lado B/)
  await expect(ordem.getByRole('button', { name: /º Brakka de Morvath Erguedor,/ })).toHaveCount(0)
  // Erguido de novo, na vez do bando o Brakka é quem age, com as técnicas da própria ficha.
  await abrirOErguer(page)
  if (!(await noBrakka.isChecked())) await noBrakka.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(ordem.getByRole('button', { name: /º Brakka de Morvath Erguedor,/ })).toHaveCount(1)
  await vezDe(page, 'Brakka de Morvath Erguedor')
  const quemAge = page.getByRole('group', { name: 'Quem age' })
  await quemAge.getByRole('radio', { name: /Brakka/ }).check()
  await expect(page.getByRole('group', { name: 'Golpe de Brakka' }).getByRole('radio', { name: /Golpe Sangrento/ })).toHaveCount(1)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L6-06-brakka-erguido-age-no-bando-do-morvath-1280.png` })
  // Achado 6 do auditor do bloco 11 (L6g): ter o Golpe Sangrento na lista não basta; o Brakka bate com ele na Rosa, na vez
  // do bando, e o dano sai: os 70 da técnica da ficha dele (o invocado bateria com o dano 0 da ficha temporária).
  await page.getByRole('group', { name: 'Golpe de Brakka' }).getByRole('radio', { name: /Golpe Sangrento/ }).check()
  const naRosa = page.getByRole('checkbox', { name: /Rosa/ })
  if (!(await naRosa.isChecked())) await naRosa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await page.getByRole('button', { name: /^Não reagir/ }).first().click()
  await expect(registro.getByRole('listitem').filter({ hasText: /Brakka usa Golpe Sangrento em Rosa/ }).first()).toBeVisible()
  await expect(cartaDe(page, 'Rosa')).toHaveAccessibleName(/HP 380 de 450/)
  // L6g ("Ficou da L6f" (c)): o painel do bando conta o Brakka como erguido, não como "1 invocado".
  await expect(page.getByText('1 erguido · cada um ataca uma vez e anda o dele', { exact: true })).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/L6-09-brakka-erguido-bate-com-o-golpe-sangrento-1280.png` })
})

/** Abre a técnica Erguer nas Habilidades da vez do Morvath. */
async function abrirOErguer(page: Page): Promise<void> {
  await page.getByRole('list', { name: 'Ações de Morvath Erguedor' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Erguer/ }).first().click()
}

/** A carta de `nome` na ordem dos turnos ("1º Brakka, equipe Lado B, …. Abre o menu da carta"). */
function cartaDe(page: Page, nome: string) {
  return page.getByRole('list', { name: 'Ordem dos turnos' }).getByRole('button', { name: new RegExp(`º ${nome},`) }).first()
}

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
