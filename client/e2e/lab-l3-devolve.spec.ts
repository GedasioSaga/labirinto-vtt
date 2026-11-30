// JORNADA SÓ POR CLIQUES (L3 do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L3): na Arena
// de testes, o Bastião ataca o Brakka e o Brakka reage com o Revide (o Devolve o golpe combinável: rola o d20 e, se
// desviar, devolve o golpe inteiro). A caixa da reação diz "rola o d20 e devolve o golpe"; desviou, a linha do registro da
// reação com técnica diz quanto voltou e em quem (a sobra do kit magnético: o registro da reação com técnica) e o Bastião
// toma os 40; não desviou, o Brakka toma os 40 e nada volta. Nenhum setState nem evaluate: o disco é de mentira
// (helpers/laboratorio.ts, as personas do laboratório) e o d20 também (N0 do auditor do bloco 3: antes a jornada tentava
// até 8 vezes e falhava à toa em ~0,4%); o resto é clique e arrasto.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
/** O d20 que desvia: 20 + o modificador do Brakka passa dos 12 do Revide. */
const D20_QUE_DESVIA = 20
/** O d20 que não desvia: 5 + o modificador fica abaixo dos 12 (e não é o 1 natural, o crítico). */
const D20_QUE_NAO_DESVIA = 5

test('na Arena, o Brakka reage ao Bastião com o Revide: a caixa diz "rola o d20 e devolve o golpe" e, desviando, o golpe volta inteiro', async ({ page }) => {
  const registro = await bastiaoAtacaOBrakka(page, D20_QUE_DESVIA)
  // A caixa da reação do Brakka: o Revide diz o que faz com o golpe.
  const saidaDoRevide = page.getByText(/Rolar 1d20 [+-]\d+ \(12\+ anula\) e devolve o golpe inteiro \(só se desviar\)/)
  await expect(saidaDoRevide).toBeVisible()
  // A faixa do golpe passa antes do print (só layout).
  await page.waitForTimeout(2500)
  await saidaDoRevide.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L3-01-caixa-do-revide-1280.png` })

  await page.getByRole('button', { name: 'Usar Revide' }).click()
  // O registro da reação com técnica (a sobra do kit magnético): quem reagiu, com qual técnica, o d20 e o que voltou em quem.
  await expect(registro.getByRole('listitem').filter({ hasText: /Brakka reage com Revide: d20 20[+-]\d+ = \d+ · devolveu 40 em Bastião \(40\)/ })).toBeVisible()
  // Na tela: o golpe voltou inteiro no Bastião, e o Brakka não tomou nada.
  await expect(cartaDe(page, 'Bastião', '660 de 700')).toBeVisible()
  await expect(cartaDe(page, 'Brakka', '600 de 600')).toBeVisible()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L3-02-revide-devolveu-1280.png` })
})

test('na Arena, o Revide que não desvia: o Brakka toma o golpe e nada volta no Bastião', async ({ page }) => {
  const registro = await bastiaoAtacaOBrakka(page, D20_QUE_NAO_DESVIA)
  await page.getByRole('button', { name: 'Usar Revide' }).click()
  const linha = registro.getByRole('listitem').filter({ hasText: /Brakka reage com Revide: d20 5[+-]\d+ = \d+/ })
  await expect(linha).toBeVisible()
  await expect(linha).not.toContainText('devolveu')
  // Na tela: o Brakka tomou os 40 e o Bastião segue inteiro.
  await expect(cartaDe(page, 'Brakka', '560 de 600')).toBeVisible()
  await expect(cartaDe(page, 'Bastião', '700 de 700')).toBeVisible()
})

/**
 * Abre a Arena com o d20 fixo em `d20`, põe o Brakka contra o Bastião colados e faz o Bastião usar o Golpe de Escudo no
 * Brakka, até a caixa da reação dele abrir. Devolve o registro da batalha (aberto).
 */
async function bastiaoAtacaOBrakka(page: Page, d20: number): Promise<Locator> {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await fixarOD20(page, d20)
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

  await vezDe(page, 'Bastião')
  await page.getByRole('list', { name: 'Ações de Bastião' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Golpe de Escudo/ }).first().click()
  const caixa = page.getByRole('checkbox', { name: /Brakka/ })
  if (!(await caixa.isChecked())) await caixa.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(page.getByRole('button', { name: 'Usar Revide' })).toBeVisible()
  return page.getByRole('list', { name: 'Registro da batalha' })
}

/**
 * O d20 de mentira: o app rola com `secureRollDie` (`src/lib/dice.ts`), um `Uint32Array(1)` do `crypto` do navegador
 * (`(valor % 20) + 1`). O app não tem caminho de dado fixo para a batalha da Arena (o `dado` do `contratoDaSessao` é só o
 * do host da LAN), então a jornada troca esse sorteio antes de o app carregar, como o disco de mentira; os outros pedidos
 * ao `crypto` (ids, códigos) seguem com o de verdade.
 */
async function fixarOD20(page: Page, d20: number): Promise<void> {
  await page.addInitScript((valor: number) => {
    const original = crypto.getRandomValues.bind(crypto)
    function sorteioFixo<T extends ArrayBufferView | null>(matriz: T): T {
      if (matriz instanceof Uint32Array && matriz.length === 1) {
        matriz[0] = valor
        return matriz
      }
      return original(matriz)
    }
    crypto.getRandomValues = sorteioFixo
  }, d20 - 1)
}

/** A carta da ficha na faixa da ordem, pelo HP que ela mostra ("HP 660 de 700"). */
function cartaDe(page: Page, nome: string, vida: string): Locator {
  return page.getByRole('button', { name: new RegExp(`º ${nome}, .*HP ${vida}`) })
}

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
