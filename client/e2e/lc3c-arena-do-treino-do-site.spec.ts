// JORNADA SÓ POR CLIQUES DA (a) DO "FICOU DA LC-3c" (laboratório de mecânicas, fila nº 7c; a (a) da LC-3b): a medida da
// ArenaDaLuta no treino do site. A jogadora abre Treino no site do Lobby (`/c/:id/treino`), com o Kael do laboratório e
// o Judge na grade, e começa a luta turno a turno. Em 1280 x 800, com o Registro aberto: o menu da vez e a mira do
// Atacar não passam por baixo do Registro (`longeDoRegistro`), o cartaz do alvo fica acima do pé preso da mira
// (`alvoAcimaDoPe`) e o Lançar fica à vista sem rolar; o Lançar é medido.
//
// O PAINEL DO BANDO NÃO ENTRA AQUI: o site não invoca (D7 do PLANO, "No duelo do site a invocação ainda não entra"; a
// ArenaDaLuta é a mesma do duelo e do treino). A jornada prova o motivo na Armadura Viva da ficha, apagada: quando o
// site passar a invocar, esta conferência fica vermelha e a jornada ganha a vez do bando (mesmos ajudantes).
//
// COMO PROVA: o site de verdade com a nuvem de mentira NA REDE do navegador (helpers/nuvemDeMentira.ts), como a jornada
// da Arma padrão pelo site; a luta do treino roda no navegador (`LutaTurnoATurno`) e o robô joga o Judge. Nenhum
// setState, evaluate de store nem store direto: clique e texto.
//
// COMO RODAR: o vite do SITE numa porta própria, sem HMR nem watch, e o teste reaproveitando esse servidor, no Edge:
//   LAB_PORTA=1467 npx vite --config vite.lobby.recreate.config.ts
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lc3c-arena-do-treino-do-site.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { kael } from '../src/lib/laboratorio/personas.testkit'
import { medir, servidorDeDev, TAREFA_LONGA_MS } from './helpers/medirNaJornada'
import { montarNuvemDeMentira } from './helpers/nuvemDeMentira'
import { alvoAcimaDoPe, longeDoRegistro } from './helpers/painelDoBando'

test.use({ trace: 'off', video: 'off', screenshot: 'off', viewport: { width: 1280, height: 800 } })

const CAMPANHA = 'camp_7c'
const BIA = { contaId: 'conta_bia', nome: 'Bia', papel: 'jogador' as const }
const MESTRE = { contaId: 'conta_mestre', nome: 'Mestre', papel: 'mestre' as const }
const KAEL = 'Kael'
const JUDGE = 'Judge'
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
/** O motivo que a técnica de invocação mostra no site (lib/batalha/acoes.ts, `MOTIVO_SEM_INVOCAR_NO_SITE`). */
const SEM_INVOCAR = 'No duelo do site a invocação ainda não entra'
/** Quantas vezes esperar a vez dela (o robô joga a do Judge sozinho, depois de uma pausa para ler). */
const ESPERAS_DA_VEZ = 4

/** A Armadura Viva do laboratório (a mesma de lc3c-bando-pela-lan.spec.ts): "quem comanda: o dono", nasce colada. */
const ARMADURA_VIVA = {
  id: 'lab_tec_armadura_viva',
  nome: 'Armadura Viva',
  campos: {},
  extras: [],
  atributos: [],
  imagem: null,
  modificadores: [],
  subcartoes: [],
  mecanica: {
    versao: 10,
    acao: 'simples',
    custos: [],
    alvo: { quem: 'escolha', forma: { tipo: 'um' } },
    teste: { tipo: 'reacao' },
    pecas: [{ tipo: 'invocacao', nome: 'Armadura', vida: 150, dano: 40, casas: 2, max: 2, concentracao: 0, ultra: false, carga: 3, comanda: 'dono', nasce: 'colado' }],
  },
}

function fichaDaBia(): Record<string, unknown> {
  return { ...kael.ficha, tipo: 'jogador', dono: BIA.contaId, abas: { ...kael.ficha.abas, habilidades: [ARMADURA_VIVA] } }
}

/** Espera o menu da vez dela; a vez do Judge o robô joga sozinho. */
async function esperarAVezDela(menu: Locator): Promise<void> {
  for (let vezes = 0; vezes < ESPERAS_DA_VEZ; vezes += 1) {
    // `waitFor` e não `isVisible`: o menu entra depois da faixa "Vez de" (o `isVisible` não espera).
    if (await menu.waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) return
  }
  await expect(menu).toBeVisible()
}

/** O Registro aberto pela faixa da ordem. */
async function abrirORegistro(page: Page): Promise<void> {
  const botao = page.getByRole('button', { name: 'Registro', exact: true })
  await botao.click()
  await expect(botao).toHaveAttribute('aria-expanded', 'true')
}

test('site: no treino, com o Registro aberto, o menu da vez e a mira ficam longe dele e o alvo acima do pé, em 1280 x 800', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o site na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await montarNuvemDeMentira(page, {
    campanhaId: CAMPANHA,
    nomeDaCampanha: 'Mesa da 7c',
    email: 'bia@example.com',
    eu: BIA,
    membros: [MESTRE, BIA],
    fichas: [{ doc: fichaDaBia(), ehMinha: true, nomeDoDono: BIA.nome }],
  })
  await page.goto(`/c/${CAMPANHA}/treino`)
  await page.getByRole('tab', { name: 'Luta turno a turno' }).click()
  // A grade já abre com a ficha dela no Lado A e o Judge no B.
  const quemPode = page.getByRole('list', { name: 'Quem pode lutar' })
  await expect(quemPode.getByRole('button', { name: new RegExp(`${KAEL} .*na grade`) })).toBeVisible()
  await expect(quemPode.getByRole('button', { name: new RegExp(`${JUDGE} .*na grade`) })).toBeVisible()
  await page.getByRole('button', { name: 'Começar a luta' }).click()

  const menuDela = page.getByRole('list', { name: `Ações de ${KAEL}` })
  await esperarAVezDela(menuDela)
  await abrirORegistro(page)
  const menuDaVez = page.locator('.pp-batalha-menu > .bt-vez')
  await longeDoRegistro(page, menuDaVez, 'o menu da vez')

  // O bando não entra no site (D7): a Armadura Viva sai apagada, com o motivo.
  await menuDela.getByRole('button', { name: /^Habilidades/ }).click()
  const armadura = page.getByRole('button', { name: /^Armadura Viva/ }).first()
  await expect(armadura, 'o site passou a invocar: estenda esta jornada para a vez do bando').toBeDisabled()
  await expect(armadura).toContainText(SEM_INVOCAR)
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()

  // A mira do Atacar: o cartaz do Judge acima do pé, longe do Registro, e o Lançar à vista. Medido antes de marcar.
  await menuDela.getByRole('button', { name: /^Atacar/ }).click()
  await page.getByRole('list', { name: 'Atacar' }).getByRole('button', { name: /^Mão nua/ }).click()
  await alvoAcimaDoPe(menuDaVez, JUDGE)
  await longeDoRegistro(page, menuDaVez, 'a mira do Atacar')
  const lancar = menuDaVez.getByRole('button', { name: /^Lançar/ })
  await expect.soft(lancar, 'o Lançar deveria estar à vista sem rolar').toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: `${PROVAS}/LC3c-04-arena-do-treino-do-site-1280.png` })
  const alvo = menuDaVez.getByRole('checkbox', { name: new RegExp(JUDGE) })
  if (!(await alvo.isChecked())) await alvo.check()
  const lancado = await medir(page, 'treino do site: Lançar', () => lancar.click())
  if (!(await servidorDeDev(page))) expect(lancado.longtaskMaxMs).toBeLessThan(TAREFA_LONGA_MS)
  await expect(page.getByRole('list', { name: 'Registro da batalha' }).getByRole('listitem').filter({ hasText: `${KAEL} usa` }).first()).toBeVisible()
})
