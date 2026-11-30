// JORNADA SÓ POR CLIQUES (L3 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L3): na Arena
// de testes, o Bastião ataca o Brakka e o Brakka reage com o Revide (o Devolve o golpe combinável: rola o d20 e, se
// desviar, devolve o golpe inteiro). A caixa da reação diz "rola o d20 e devolve o golpe"; desviou, a linha do registro da
// reação com técnica diz quanto voltou e em quem (a sobra do kit magnético: o registro da reação com técnica). O d20 é do
// app: não desviou, o Desfazer da linha volta o golpe para a reação e o mestre usa o Revide de novo. Nenhum setState: o
// disco é de mentira (helpers/laboratorio.ts, as personas do laboratório), o resto é clique e arrasto.
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
/** O d20 é sorteado: tentativas até o Revide desviar (cada uma desfaz a reação que não desviou). */
const TENTATIVAS = 8

test('na Arena, o Brakka reage ao Bastião com o Revide: a caixa diz "rola o d20 e devolve o golpe" e, desviando, o golpe volta inteiro', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB03')
  await page.getByRole('button', { name: 'Pôr Brakka no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // O Bastião nasce na borda da direita (casa 10,3): o mestre o arrasta para colar no Brakka (1,3).
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  await vezDe(page, 'Bastião')
  await page.getByRole('list', { name: 'Ações de Bastião' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Golpe de Escudo/ }).first().click()
  const caixa = page.getByRole('checkbox', { name: /Brakka/ })
  if (!(await caixa.isChecked())) await caixa.check()
  await page.getByRole('button', { name: /Enter/ }).click()

  // A caixa da reação do Brakka: o Revide diz o que faz com o golpe.
  const saidaDoRevide = page.getByText(/Rolar 1d20 [+-]\d+ \(12\+ anula\) e devolve o golpe inteiro \(só se desviar\)/)
  await expect(saidaDoRevide).toBeVisible()
  // A faixa do golpe passa antes do print (só layout).
  await page.waitForTimeout(2500)
  await saidaDoRevide.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L3-01-caixa-do-revide-1280.png` })

  let devolveu = false
  for (let tentativa = 0; tentativa < TENTATIVAS && !devolveu; tentativa += 1) {
    await page.getByRole('button', { name: 'Usar Revide' }).click()
    // A linha da reação com técnica que vale (a desfeita fica riscada, com "desfeito por").
    const linha = registro.getByRole('listitem').filter({ hasText: /Brakka reage com Revide/ }).filter({ hasNotText: /desfeito/ })
    await expect(linha).toBeVisible()
    if ((await linha.textContent())?.includes('devolveu 40 em Bastião') === true) {
      devolveu = true
      break
    }
    // Não desviou: o Brakka tomou o golpe e nada voltou. O Desfazer da linha volta o golpe para a reação.
    // A caixa fecha: o mestre a abre de novo pelo "Reagir: 1 golpe esperando".
    await linha.getByRole('button', { name: /^Desfazer: / }).click()
    await page.getByRole('button', { name: /^Reagir: 1 golpe esperando/ }).click()
    await expect(page.getByRole('button', { name: 'Usar Revide' })).toBeVisible()
  }
  expect(devolveu, `o Revide não desviou em ${TENTATIVAS} tentativas`).toBe(true)
  // O registro da reação com técnica (a sobra do kit magnético): quem reagiu, com qual técnica, o d20 e o que voltou em quem.
  await expect(registro.getByRole('listitem').filter({ hasText: /Brakka reage com Revide: d20 \d+[+-]\d+ = \d+ · devolveu 40 em Bastião \(40\)/ }).filter({ hasNotText: /desfeito/ })).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L3-02-revide-devolveu-1280.png` })
})

/** Passa a vez (o botão do mestre) até chegar a de `nome`: a ordem da Arena sai do sorteio. */
async function vezDe(page: Page, nome: string): Promise<void> {
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 3; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(nome)) return
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  throw new Error(`a vez de ${nome} não chegou`)
}
