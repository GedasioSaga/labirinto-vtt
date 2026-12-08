// JORNADA SÓ POR CLIQUES DA C2 DOS DADOS 3D NO SITE (docs/design/dados-3d/PLANO.md, seção C2; lacuna (3) do auditor da
// fila wf_ef301e68-d09: o efeito 'teste' só tinha rodado no navegador na Arena do app). No treino do site do Lobby
// (`/c/:id/treino`, a ArenaDaLuta, que monta a BatalhaDoJogador), a Bia joga a Carcereira contra o Judge do robô:
//   1) o Grilhão no Judge: ele rola Resistência contra o Impacto com teste (origem 'selo'): "Resistiu" ou "Não resistiu";
//   2) a Bia passa a vez; o robô joga a do Judge e, no fim dela, o Preso testa (Força CD 30): "Não saiu".
// Em cada um: a caixa assenta na mesa 3D com a face de cima igual ao d20 da conta, a palavra certa, o anúncio do leitor de tela (a região
// viva) com a palavra, e nenhum hexágono da reação nem "Esquivou" na página.
//
// COMO PROVA: o site de verdade com a nuvem de mentira na rede do navegador (helpers/nuvemDeMentira.ts), como a jornada
// lc3c-arena-do-treino-do-site; a luta do treino roda no navegador e o robô joga o Judge. O d20 NÃO é fixo: o `fixarOD20`
// da página não alcança o sorteio do treino (medido: saiu 17 com ele ligado). Por isso a palavra do selo é uma das duas, e
// a do fim da vez é certa (CD 30 é mais que 20 + o modificador).
// Nenhum setState, evaluate nem store: clique e o que a tela mostra. A ficha é inventada (helpers/testesNaMesa.ts).
//
// COMO RODAR (client/): o vite do SITE numa porta própria, sem HMR nem watch, e o teste reaproveitando o servidor, no Edge:
//   LAB_PORTA=1731 npx vite --config vite.lobby.recreate.config.ts
//   LAB_PORTA=1731 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/dados-3d-teste-no-site.spec.ts --workers=1 --trace=off --reporter=line
// Apague `node_modules/.vite-lobby-<porta>` no fim. Prints (só layout) com LAB_PRINTS=../docs/design/dados-3d/provas.
import { test, expect, type Locator, type Page } from '@playwright/test'
import { montarNuvemDeMentira } from './helpers/nuvemDeMentira'
import { CARCEREIRA, carcereira, ESPERA_DA_CAIXA, GRILHAO, verOTeste } from './helpers/testesNaMesa'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const PROVAS = process.env.LAB_PRINTS ?? ''
const CAMPANHA = 'camp_c2'
const BIA = { contaId: 'conta_bia', nome: 'Bia', papel: 'jogador' as const }
const MESTRE = { contaId: 'conta_mestre', nome: 'Mestre', papel: 'mestre' as const }
const JUDGE = 'Judge'
/** Quantas vezes esperar (o robô joga a vez do Judge sozinho, depois de uma pausa para ler). */
const ESPERAS = 6

/** Espera `alvo` aparecer; se o robô atacar a Bia no meio, ela não reage (a reação é o hexágono de hoje, fora daqui). */
async function esperarSemReagir(page: Page, alvo: Locator): Promise<void> {
  const naoReagir = page.getByRole('button', { name: /^Não reagir/ }).first()
  for (let vezes = 0; vezes < ESPERAS; vezes += 1) {
    await alvo.or(naoReagir).first().waitFor({ state: 'attached', timeout: ESPERA_DA_CAIXA }).catch(() => undefined)
    if ((await alvo.count()) > 0) return
    if (await naoReagir.isVisible()) await naoReagir.click()
  }
  await expect(alvo).toBeAttached()
}

test('C2 site: no treino, o selo do Grilhão e o fim da vez do Judge rolam na mesa 3D com a palavra do teste, nunca "Esquivou"', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o site na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  const ficha = { ...carcereira({ tipo: 'jogador', amarrado: false, alcance: 10 }), dono: BIA.contaId }
  await montarNuvemDeMentira(page, { campanhaId: CAMPANHA, nomeDaCampanha: 'Mesa da C2', email: 'bia@example.com', eu: BIA, membros: [MESTRE, BIA], fichas: [{ doc: { ...ficha }, ehMinha: true, nomeDoDono: BIA.nome }] })
  await page.goto(`/c/${CAMPANHA}/treino`)
  await page.getByRole('tab', { name: 'Luta turno a turno' }).click()
  await expect(page.getByRole('list', { name: 'Quem pode lutar' }).getByRole('button', { name: new RegExp(`${CARCEREIRA} .*na grade`) })).toBeVisible()
  await page.getByRole('button', { name: 'Começar a luta' }).click()

  // 1) O Grilhão no Judge: o Impacto com teste (Resistência CD 5); com o d20 livre, ele resiste ou não.
  const menuDela = page.getByRole('list', { name: `Ações de ${CARCEREIRA}` })
  await esperarSemReagir(page, menuDela)
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${GRILHAO}`) }).first().click()
  const menuDaVez = page.locator('.pp-batalha-menu > .bt-vez')
  const alvo = menuDaVez.getByRole('checkbox', { name: new RegExp(JUDGE) })
  if (!(await alvo.isChecked())) await alvo.check()
  await menuDaVez.getByRole('button', { name: /^Lançar/ }).click()
  await verOTeste(page, 'a Bia no site', 'selo', [/Resistiu|Não resistiu/])

  // 2) A Bia passa a vez; o robô joga a do Judge e, no fim dela, o Preso testa a Força (CD 30): ele não sai.
  await page.getByRole('button', { name: 'Passar a vez' }).click()
  // O que chegar primeiro: a caixa do teste ou o hexágono da reação (o bug de 07/12); o verOTeste diz qual foi.
  await esperarSemReagir(page, page.locator('.dados3d-teste[data-origem="fimDaVez"], .bt-ef-selo .bt-dado'))
  await verOTeste(page, 'a Bia no site', 'fimDaVez', ['Não saiu'], PROVAS === '' ? '' : `${PROVAS}/C2-03-site-fim-da-vez-nao-saiu-1280.png`)
})
