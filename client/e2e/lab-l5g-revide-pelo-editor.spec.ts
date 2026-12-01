// JORNADA SÓ POR CLIQUES (L5g do laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md §6, L5, "Ficou
// da L5f"): (1) DEV (b): no livro, o mestre abre a ficha do Brakka, muda o Revide no editor (volta só 50% do golpe e
// liga a caixa nova "Quem bateu reage") e salva. Na Arena, o Bastião bate no Brakka: a caixa da reação diz "(quem atacou
// reage)", o Brakka desvia com o Revide e os 20 voltam como um golpe fora da vez, que o Bastião recebe sem reagir (a
// linha do golpe da volta no registro). (2) O "Liga uma forma" da Pele de Pedra no editor (Dispara sozinha, "Ao ser
// atingido"), visto a 1280 x 800. Nenhum setState nem evaluate: o disco é de mentira (helpers/laboratorio.ts, as personas
// do laboratório) e o d20 também (o sorteio do `crypto`, como na lab-l3-devolve); o resto é clique, arrasto e tecla.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
/** O d20 que desvia: 20 + o modificador do Brakka passa dos 12 do Revide. */
const D20_QUE_DESVIA = 20
/** Quanto do golpe volta, posto no editor (o Golpe de Escudo do Bastião tira 40: voltam 20). */
const PORCENTO_QUE_VOLTA = 50

test('o mestre liga o "Quem bateu reage" do Revide no editor e, na Arena, a parte volta como um golpe que o Bastião recebe', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await fixarOD20(page, D20_QUE_DESVIA)
  await abrirArenaDoLaboratorio(page, 'LAB5G')

  // O livro: Jogadores › Brakka › Abrir ficha › Editar › Revide no editor.
  const editor = await abrirNoEditor(page, 'Brakka', 'Revide')
  await expect(editor.getByRole('combobox', { name: 'O que volta' })).toHaveValue('porcento')
  await editor.getByRole('spinbutton', { name: 'Quanto volta (%)' }).fill(String(PORCENTO_QUE_VOLTA))
  await editor.getByRole('checkbox', { name: 'Quem bateu reage: a parte volta como um golpe fora da vez' }).check()
  await page.screenshot({ path: `${PROVAS}/L5G-01-editor-do-revide-quem-bateu-reage-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  const ficha = page.getByRole('dialog', { name: 'Brakka' })
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(ficha).toBeHidden()

  // A Arena: o Brakka contra o Bastião, colados.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: 'Pôr Brakka no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 2, row: 3 })
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })

  await vezDe(page, 'Bastião')
  await page.getByRole('list', { name: 'Ações de Bastião' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Golpe de Escudo/ }).first().click()
  const noBrakka = page.getByRole('checkbox', { name: /Brakka/ })
  if (!(await noBrakka.isChecked())) await noBrakka.check()
  await page.getByRole('button', { name: /Enter/ }).click()

  // A caixa da reação do Brakka diz o que o editor gravou: 50% do golpe, e quem atacou reage (achado 4 da L5f).
  const saidaDoRevide = page.getByText(new RegExp(`e devolve ${PORCENTO_QUE_VOLTA}% do golpe \\(quem atacou reage\\) \\(só se desviar\\)`))
  await expect(saidaDoRevide).toBeVisible()
  await page.waitForTimeout(2500)
  await saidaDoRevide.scrollIntoViewIfNeeded()
  // L5g: a saída comprida quebra dentro da caixa "Usar técnica", sem passar da borda (a 1ª rodada passava ~30 px).
  await expect(dentroDe(page.locator('label.bt-tec__saida').filter({ hasText: 'quem atacou reage' }), page.getByRole('region', { name: 'Usar técnica' }))).resolves.toBe(true)
  await page.screenshot({ path: `${PROVAS}/L5G-02-caixa-do-revide-quem-atacou-reage-1280.png` })
  await page.getByRole('button', { name: 'Usar Revide' }).click()

  // O registro (achado 3 da L5f, o texto visto): a reação do Brakka diz quanto volta e que o Bastião reage, e a volta sai
  // como um golpe fora da vez dele (o Atacar, "contra-ataque"), esperando a reação do Bastião.
  await expect(registro.getByRole('listitem').filter({ hasText: /Brakka reage com Revide: d20 20[+-]\d+ = \d+ · devolve 20 em Bastião \(50% de 40\), e ele reage/ })).toBeVisible()
  const linhaDaVolta = registro.getByRole('listitem').filter({ hasText: /Brakka usa .+ em Bastião \(contra-ataque\): 20/ })
  await expect(linhaDaVolta).toContainText('esperando reação')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L5G-03-volta-espera-a-reacao-do-bastiao-1280.png` })
  // O mestre não reage pelo Bastião: ele toma os 20 da volta.
  await page.getByRole('button', { name: 'Não reagir' }).click()
  await expect(linhaDaVolta).not.toContainText('esperando reação')
  // Na tela: o Brakka não tomou nada (desviou) e o Bastião tomou os 20 da volta.
  await expect(cartaDe(page, 'Brakka', '600 de 600')).toBeVisible()
  await expect(cartaDe(page, 'Bastião', '680 de 700')).toBeVisible()
})

test('o "Liga uma forma" da Pele de Pedra no editor, a 1280 x 800', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB5G2')
  const editor = await abrirNoEditor(page, 'Kael de Pedra', 'Pele de Pedra')
  const oQueFaz = editor.getByRole('group', { name: 'O que faz antes do dano' })
  await expect(oQueFaz.getByRole('radio', { name: 'Liga uma forma' })).toBeChecked()
  await expect(editor.getByRole('textbox', { name: 'Nome da forma (na ficha do dono)' })).toHaveValue('Pedra')
  await oQueFaz.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L5G-04-liga-uma-forma-no-editor-1280.png` })
})

test('na Arena, a Guarda do Bastião põe na Clériga a pílula "Guardado" de buff (não de debuff)', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB5G3')
  await page.getByRole('button', { name: 'Pôr Bastião no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Clériga no Lado A' }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await vezDe(page, 'Bastião')
  await page.getByRole('list', { name: 'Ações de Bastião' }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Guarda/ }).first().click()
  const naCleriga = page.getByRole('checkbox', { name: /Clériga/ })
  if (!(await naCleriga.isChecked())) await naCleriga.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  // A pílula na carta da Clériga, na faixa da ordem: a natureza dela pinta a cor (GUA (g), `891c6b133`).
  const pilula = page.locator('.bt-carta').filter({ hasText: 'Clériga' }).locator('.bt-selo').filter({ hasText: /Guardado/i })
  await expect(pilula).toHaveAttribute('data-natureza', 'buff')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/L5G-05-pilula-do-guardado-na-arena-1280.png` })
})

/** No livro: Jogadores › a ficha › Abrir ficha › Editar › a técnica no editor. Devolve o editor aberto. */
async function abrirNoEditor(page: Page, quem: string, tecnica: string): Promise<Locator> {
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: quem }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: quem })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: `Abrir ${tecnica} no editor` }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await expect(editor).toBeVisible()
  return editor
}

/**
 * O d20 de mentira (o mesmo da lab-l3-devolve): o app rola com `secureRollDie` (`src/lib/dice.ts`), um `Uint32Array(1)`
 * do `crypto` do navegador; a jornada troca esse sorteio antes de o app carregar, e o resto do `crypto` segue o de verdade.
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

/** A caixa de `de` cabe na largura da caixa de `em` (com 1 px de folga do arredondamento). */
async function dentroDe(de: Locator, em: Locator): Promise<boolean> {
  const [a, b] = await Promise.all([de.boundingBox(), em.boundingBox()])
  if (a === null || b === null) return false
  return a.x >= b.x - 1 && a.x + a.width <= b.x + b.width + 1
}

/** A carta da ficha na faixa da ordem, pelo HP que ela mostra ("HP 680 de 700"). */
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
