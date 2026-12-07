// JORNADA SÓ POR CLIQUES DA E4 DOS DADOS 3D (docs/design/dados-3d/PLANO.md; plano de encaixe tmp/dado-de-teste/plano.md,
// passo (1) da jornada da E10). Na Arena de testes, o Vincent G. (a passiva Olhar artístico: "Teste de Percepção Cd 15")
// atira com a Rosa Fúnebre no Marinheiro, que não reage. O lembrete "Marcar Marinheiro?" aparece; o mestre zera o
// modificador e clica "Teste de Percepção". O d20 sai 15: a caixa do teste sobe junto do Vincent com a mesa 3D (o d20
// parado no 15, lido dos sólidos), a conta "15 · CD 15" e o carimbo "Marcado". "Esquivou" (a palavra da reação, o bug
// de 07/12) não aparece em lugar nenhum.
//
// COMO PROVA: clique, digitação e o que a tela escreve (`data-leitura` é o número que os sólidos 3D mostram parados).
// Nenhum setState, evaluate de store, dispatchEvent nem store direto. O d20 é fixado antes de o app carregar, como na
// lab-l3-devolve (o `crypto` de `secureRollDie`). A medida (tarefa longa, p95 do quadro) é de helpers/medirNaJornada.ts.
// VERMELHO: com o EfeitosDaBatalha.tsx e o dadosDoMenu.ts de antes da E4 (o 'teste' fora da fila: a tela não mostra
// nada); a saída está em tmp/dados-3d/vermelhos/E4-jornada.log.
// A E10 junta este passo ao dados-3d-jornada.spec.ts (a casa da jornada inteira), que a E6 escrevia ao mesmo tempo.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/dados-3d-teste-na-arena.spec.ts --workers=1
// (LAB_PRINTS=<pasta> grava o print de layout).
import { test, expect, type Page } from '@playwright/test'
import { MARINHEIRO, VINCENT } from '../src/lib/treino/fichasDeTreino.testkit'
import { abrirArenaDoLaboratorio, arrastarFicha, palcoDaArena } from './helpers/laboratorio'
import { TAREFA_LONGA_MS, medir } from './helpers/medirNaJornada'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = process.env.LAB_PRINTS ?? ''
const VINCENT_G = 'Vincent G.'
/** O d20 da jornada: 15 + 0 contra a CD 15 da passiva = Marcado. */
const D20 = 15

/** O d20 de mentira (como a lab-l3-devolve): `secureRollDie` lê um `Uint32Array(1)` do `crypto` (`(valor % 20) + 1`). */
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

test('na Arena, o teste da Marca rola na mesa 3D e diz "Marcado", nunca "Esquivou"', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await fixarOD20(page, D20)
  await abrirArenaDoLaboratorio(page, 'DADO3D', [VINCENT, MARINHEIRO])
  await page.getByRole('button', { name: `Pôr ${VINCENT_G} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Marinheiro no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  // O Marinheiro nasce na borda da direita (casa 10,3): o mestre o arrasta para perto do Vincent (1,3).
  await arrastarFicha(page, { col: 10, row: 3 }, { col: 3, row: 3 })

  await vezDe(page, VINCENT_G)
  await page.getByRole('list', { name: `Ações de ${VINCENT_G}` }).getByRole('button', { name: /^Atacar/ }).click()
  const arma = page.getByRole('button', { name: /^Rosa Fúnebre/ }).first()
  if (await arma.isVisible()) await arma.click()
  const alvo = page.getByRole('checkbox', { name: /Marinheiro/ })
  if (!(await alvo.isChecked())) await alvo.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await page.getByRole('button', { name: /^Não reagir/ }).first().click()

  // O lembrete da passiva: o mestre zera o modificador e manda o app rolar o teste.
  const lembrete = page.locator('.bt-lembrete--marca').filter({ hasText: 'Marcar Marinheiro?' })
  await expect(lembrete).toBeVisible()
  await lembrete.getByRole('textbox').fill('0')
  const caixa = page.locator('.dados3d-teste')
  const medida = await medir(page, 'E4 teste da Marca', async () => {
    await lembrete.getByRole('button', { name: /^Teste de Percepção/ }).click()
    await expect(caixa.locator('.dados3d-mesa')).toHaveAttribute('data-assentado', '1', { timeout: 5_000 })
    // O print logo que o d20 assenta, ainda no gesto: o `medir` espera 500 ms no fim, e a caixa sai a partir de ~1,8 s.
    if (PROVAS !== '') await page.screenshot({ path: `${PROVAS}/E4-arena-marca-marcado.png` })
  })
  await expect(caixa.locator('.dados3d-mesa')).toHaveAttribute('data-leitura', String(D20))
  await expect(caixa.locator('.dados3d-teste__titulo')).toHaveText(`${VINCENT_G}, Percepção`)
  await expect(caixa.locator('.dados3d-teste__conta')).toHaveText('15 · CD 15')
  await expect(caixa.locator('.dados3d-teste__palavra')).toHaveText('Marcado')
  await expect(page.getByText('Esquivou')).toHaveCount(0)
  // A caixa sai sozinha (a fila anda em até 1,5 s, mais 0,3 s e a saída de 0,16 s).
  await expect(caixa).toHaveCount(0, { timeout: 5_000 })
  expect(medida.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
})
