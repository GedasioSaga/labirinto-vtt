// JORNADA SÓ POR CLIQUES DA L8d, o editor da armadilha (laboratório de mecânicas, docs/design/laboratorio-de-mecanicas/PLANO.md
// §6, L8, "Ficou da L8b" (c)): no livro, o mestre abre a Runa Explosiva da Lyra no editor da técnica e, nas peças da
// armadilha (`PecasDaArmadilha` em components/batalha/blocos/PecasDaZona.tsx), marca "Escondida" e põe "Some depois de 2
// disparos". Na Arena de testes, a Lyra põe a Runa e o mestre arrasta o Bastião para dentro: ela explode e FICA (a linha sem
// "a armadilha some"), porque agora tem 2 disparos. Nenhum setState: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com o "Some depois de" do editor desligado à mão (o `onChange` dele devolvendo a armadilha sem mudar), a Runa
// segue com 1 disparo e some no Bastião.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-l8d-editor-da-armadilha.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
const LYRA = 'Lyra da Runa'
/** A grade "Onde cai" da mira vai `alcance + 1` casas para cada lado de quem usa (`EscolhaDoPonto.tsx`): a Runa tem alcance 6. */
const LADO_DA_GRADE = 7

test('o mestre esconde a Runa Explosiva e dá 2 disparos no editor; na Arena ela explode no Bastião e fica', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB8D')

  // O livro: Jogadores › Lyra da Runa › Abrir ficha › Editar › Runa Explosiva no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: LYRA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: LYRA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: 'Abrir Runa Explosiva no editor' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  const escondida = editor.getByRole('checkbox', { name: 'Escondida: só quem pôs (e o mestre) vê' })
  await expect(escondida).not.toBeChecked()
  await escondida.check()
  const disparos = editor.getByLabel('Some depois de', { exact: true })
  await expect(disparos).toHaveValue('1')
  await disparos.click()
  await disparos.press('Control+A')
  await disparos.pressSequentially('2', { delay: 60 })
  await expect(disparos).toHaveValue('2')
  await escondida.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/L8-09-editor-da-armadilha-escondida-2-disparos-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: a Lyra (1,3) põe a Runa 3 casas à direita (4,3); o mestre leva o Bastião (10,3) para dentro (5,3).
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${LYRA} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  await vezDe(page, LYRA)
  await page.getByRole('list', { name: `Ações de ${LYRA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Runa Explosiva/ }).first().click()
  const grade = page.getByRole('grid', { name: 'Casas em volta de quem usa' })
  await grade.getByRole('row').nth(LADO_DA_GRADE).getByRole('gridcell').nth(LADO_DA_GRADE + 3).click()
  await page.getByRole('button', { name: /Enter/ }).click()
  // A escolha do editor chegou à luta: o registro do mestre diz "armadilha escondida".
  await expect(registro.getByRole('listitem').filter({ hasText: /Runa Explosiva: armadilha escondida \(50 de dano\) por 3 rodadas/ }).first()).toBeVisible()
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 5, row: 3 })
  const disparo = registro.getByRole('listitem').filter({ hasText: /Bastião pisa na armadilha \(Runa Explosiva\)/ }).first()
  await expect(disparo).toContainText(/(25|50) de dano/)
  await expect(disparo, 'com 2 disparos a Runa fica depois do 1º').not.toContainText('a armadilha some')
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
