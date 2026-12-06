// JORNADA SÓ POR CLIQUES DO FECHAMENTO DA RODADA 2 DAS TRANSFORMAÇÕES (docs/design/transformacoes/PLANO.md, pendências 26 e
// as duas 24). No livro, o mestre cria a "Modo Sábio" pelo tipo Carregada: a frase do topo do editor diz o "Para ligar" (26).
// Depois liga a forma pelo botão "Ativar" da ficha, fora da batalha. Na Arena de testes, contra a Rosa, a carta do Kael na
// ordem mostra a etiqueta da forma (24, a etiqueta); ele desfaz a forma pelo menu e o letreiro sobre a ficha diz "Modo Sábio
// acabou" (24, o letreiro: "desfeito" saía no masculino para forma de nome feminino).
//
// As conferências das três pendências são suaves: a rodada vermelha mostra as três de uma vez.
//
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// COMO RODAR: LAB_PORTA=1467 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-transformacao-fechamento2.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect } from '@playwright/test'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/transformacoes/provas'
const KAEL = 'Kael Dragão'
const FORMA = 'Modo Sábio'

test('a frase diz o "Para ligar"; ligada pela ficha, a carta da ordem mostra a forma; desfeita, o letreiro diz "acabou"', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABF3E')

  // O livro: a Modo Sábio pelo tipo Carregada; a frase do topo diz o "Para ligar".
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: KAEL }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: KAEL })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('tab', { name: /^Transformações/ }).click()
  await ficha.getByRole('button', { name: '+ Transformação' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })
  await editor.getByLabel('Nome', { exact: true }).fill(FORMA)
  await editor.getByRole('group', { name: 'Começar de um tipo' }).getByRole('button', { name: 'Carregada', exact: true }).click()
  const frase = editor.getByRole('region', { name: 'O que o app vai fazer' })
  await expect.soft(frase).toContainText('Para ligar: concentração 2 ou mais, gasta 2.')
  await frase.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/F3-03-editor-frase-com-o-para-ligar-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Fora da batalha, a forma liga pelo botão da ficha.
  await ficha.getByRole('button', { name: `Ativar ${FORMA}` }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // A Arena: a carta do Kael mostra a forma que veio ligada da ficha.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${KAEL} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Rosa no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  await expect.soft(page.locator('.bt-carta__forma').filter({ hasText: FORMA })).toBeVisible()
  await page.screenshot({ path: `${PROVAS}/F3-04-arena-etiqueta-da-forma-ligada-pela-ficha-1280.png` })

  // Na vez do Kael, ele desfaz a forma pelo menu: o letreiro sobre a ficha diz "acabou".
  const quem = page.locator('.bt-turno__quem')
  for (let passe = 0; passe < 4; passe += 1) {
    await expect(quem).toHaveText(/▸ \S/)
    const agora = (await quem.textContent()) ?? ''
    if (agora.includes(KAEL)) break
    await page.getByRole('button', { name: 'Passar a vez' }).click()
    await expect(quem).not.toHaveText(agora)
  }
  await page.getByRole('button', { name: /^Transformação/ }).first().click()
  await page.getByRole('list', { name: 'Transformações' }).getByRole('button', { name: new RegExp(`^${FORMA}`) }).click()
  await page.getByRole('form', { name: FORMA }).getByRole('button', { name: /^Desfazer a forma/ }).click()
  await expect(page.locator('.bt-ef-aviso[data-tipo="forma"]')).toHaveText(`${FORMA} acabou`)
})
