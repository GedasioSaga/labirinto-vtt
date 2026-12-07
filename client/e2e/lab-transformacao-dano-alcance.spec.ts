// JORNADA SÓ POR CLIQUES DO ITEM 35 DAS TRANSFORMAÇÕES (docs/design/transformacoes/PLANO.md): a forma muda o Dano e o
// Alcance do golpe. A CA ficou fora por ordem do dono (07/12).
//
// No livro, o mestre abre a ficha do Kael Dragão, cria a Transformação "Fúria Rubra" e troca a linha "Muda" de partida
// (Agilidade) por "Dano +20"; põe outra linha, "Alcance +2". A frase do topo diz onde valem. Salva. Na Arena de testes,
// contra a Rosa, o Kael liga a Fúria Rubra pelo menu Transformação e abre a Patada (20 de dano): a prévia diz que
// chegam 40 na Rosa e a mira avisa o Alcance maior pela forma, com as casas acesas.
//
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// COMO RODAR: LAB_PORTA=1735 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacao-dano-alcance.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'
const KAEL = 'Kael Dragão'
const FORMA = 'Fúria Rubra'

test('o mestre cria a forma com Dano +20 e Alcance +2 e, na Arena, a prévia da Patada chega a 40 e a mira acende mais longe', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LAB35')

  // O livro: Jogadores › Kael Dragão › Abrir ficha › Editar › Transformações › + Transformação.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  await ficha.getByRole('button', { name: '+ Transformação' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Nome', { exact: true }).fill(FORMA)

  // A linha de partida (Agilidade) vira Dano +20; a segunda linha, Alcance +2.
  await editor.getByRole('listitem').filter({ has: page.getByRole('button', { name: 'Tirar Agilidade' }) }).getByRole('combobox', { name: 'Muda: atributo' }).selectOption({ label: 'Dano' })
  await quanto(page, 'Dano', '20')
  await editor.getByRole('button', { name: /Atributo$/ }).first().click()
  await editor.getByRole('combobox', { name: 'Muda: atributo' }).last().selectOption({ label: 'Alcance' })
  await quanto(page, 'Alcance', '2')
  const frase = editor.getByRole('region', { name: 'O que o app vai fazer' })
  await expect(frase).toContainText('+20 de Dano nos golpes')
  await expect(frase).toContainText('+2 de Alcance nas armas e técnicas')
  await page.screenshot({ path: `${PROVAS}/item35-01-editor-dano-e-alcance-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: o Kael Dragão contra a Rosa; na vez dele, liga a Fúria Rubra.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${KAEL} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await vezDe(page, KAEL)
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${FORMA}`) }).click()
  const painel = page.getByRole('form', { name: FORMA })
  const livre = painel.getByRole('group', { name: 'Que ação você gastou?' }).locator('label').filter({ hasText: /^Livre/ })
  if ((await livre.count()) > 0) await livre.click()
  await painel.getByRole('button', { name: /^Ativar/ }).click()
  await expect(painel).toBeHidden()

  // A Patada com a forma ligada: a prévia com o +20 da forma e a mira avisa o Alcance maior, com casas acesas.
  await page.getByRole('list', { name: `Ações de ${KAEL}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: /^Patada/ }).first().click()
  const mira = page.locator('form').filter({ has: page.getByRole('checkbox') }).first()
  const rosa = mira.getByRole('checkbox', { name: /Rosa/ })
  if (!(await rosa.isChecked())) await rosa.check()
  // A Patada dá 20; com a forma, a prévia diz o que chega na Rosa: 40.
  await expect(mira.getByText(/chega 40$/)).toBeVisible()
  await expect(page.locator('.bt-mira__alcance-aviso')).toHaveText(new RegExp(`^Alcance \\d+ → \\d+ \\(${FORMA}\\)$`))
  await expect(palcoDaArena(page)).toHaveAttribute('data-alcance-do-golpe', /^1:[1-9]\d*:/)
  await page.screenshot({ path: `${PROVAS}/item35-02-arena-previa-e-alcance-1280.png` })
})

/** O número da linha "Muda" de `nome`, digitado e confirmado com Tab. */
async function quanto(page: Page, nome: string, valor: string): Promise<void> {
  const campo = page.getByRole('dialog', { name: 'Editor da habilidade' }).getByRole('listitem').filter({ has: page.getByRole('button', { name: `Tirar ${nome}` }) }).getByRole('spinbutton', { name: 'Muda: quanto' })
  await campo.fill(valor)
  await campo.press('Tab')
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
