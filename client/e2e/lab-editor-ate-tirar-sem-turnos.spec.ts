// JORNADA SÓ POR CLIQUES DO "ATÉ TIRAREM" NO EDITOR DO GATILHO (docs/design/kit-magnetico/PLANO.md §13, mecânica 16): com a
// caixa "até tirarem (no lugar dos turnos)" ligada, o "por N turnos" da condição sai da tela (uma coisa, um lugar: o motor
// ignora o número), mas o número fica guardado e volta quando o mestre desliga a caixa, mesmo depois de ir ao disco.
//
// No livro, o mestre abre a ficha da Ondina Faísca (ficha inventada), abre a passiva Fagulha Presa no editor (Dispara
// sozinha: ao acertar, o alvo fica Vulnerável por 3 turnos), troca os turnos para 4 e liga "até tirarem": o "por N turnos"
// some. Salva, fecha, abre de novo: a caixa continua ligada e o número segue fora da tela. Desliga: o 4 de antes volta.
//
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// COMO RODAR: LAB_PORTA=1741 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-editor-ate-tirar-sem-turnos.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'
import { comAs, FICHAS_DO_LABORATORIO, passivaComGatilho, SISTEMA_DO_LABORATORIO } from '../src/lib/laboratorio/personas.testkit'
import { novoPersonagem, type Personagem } from '../src/lib/personagem'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/kit-magnetico/provas'
const DONA = 'Ondina Faísca'
const PASSIVA = 'Fagulha Presa'
const ATE_TIRAREM = 'até tirarem (no lugar dos turnos)'
const TURNOS = 'Condição no alvo: turnos'
/** Os turnos da ficha (3) não são os do prazo do Vulnerável (2): o número que volta é o da peça, não o do catálogo. */
const TURNOS_DA_FICHA = 3
const TURNOS_DO_MESTRE = '4'

/** A Ondina Faísca: só a passiva Fagulha Presa (Dispara sozinha ao acertar: o alvo fica Vulnerável por 3 turnos). */
function ondinaFaisca(): Personagem {
  const dona = novoPersonagem(SISTEMA_DO_LABORATORIO, 'jogador', DONA)
  return comAs(dona, [passivaComGatilho(PASSIVA, dona, { quando: 'aoAcertar', efeitos: [{ tipo: 'condAlvo', condicao: { nome: 'Vulnerável', turnos: TURNOS_DA_FICHA } }] })])
}

test('com o "até tirarem" ligado, o "por N turnos" sai da tela, a caixa volta do disco e, desligada, o número de antes volta', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABAT', [...FICHAS_DO_LABORATORIO, ondinaFaisca()])

  // O livro: Jogadores › Ondina Faísca › Abrir ficha › Editar › a Fagulha Presa no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  let { ficha, editor } = await abrirAPassiva(page)
  const turnos = editor.getByRole('spinbutton', { name: TURNOS })
  await turnos.scrollIntoViewIfNeeded()
  await expect(turnos).toHaveValue(String(TURNOS_DA_FICHA))
  await turnos.fill(TURNOS_DO_MESTRE)
  await turnos.press('Tab')
  await expect(turnos).toHaveValue(TURNOS_DO_MESTRE)

  // Liga o "até tirarem": o "por N turnos" (o número e o "o prazo dela") sai da tela.
  const ateTirarem = editor.getByRole('checkbox', { name: ATE_TIRAREM })
  await ateTirarem.check()
  await expect(ateTirarem).toBeChecked()
  await expect(editor.getByRole('spinbutton', { name: TURNOS })).toHaveCount(0)
  await expect(editor.getByRole('button', { name: /^o prazo dela/ })).toHaveCount(0)
  await ateTirarem.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/AT-01-ate-tirarem-sem-turnos-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(ficha).toBeHidden()

  // De novo: a ficha relida do disco traz o "até tirarem" ligado e o número fora da tela.
  ;({ ficha, editor } = await abrirAPassiva(page))
  const relida = editor.getByRole('checkbox', { name: ATE_TIRAREM })
  await relida.scrollIntoViewIfNeeded()
  await expect(relida).toBeChecked()
  await expect(editor.getByRole('spinbutton', { name: TURNOS })).toHaveCount(0)

  // Desliga: o 4 que o mestre tinha posto antes de ligar volta (guardado fora do modo, como o prazo das condições).
  await relida.uncheck()
  await expect(relida).not.toBeChecked()
  const devolvidos = editor.getByRole('spinbutton', { name: TURNOS })
  await expect(devolvidos).toHaveValue(TURNOS_DO_MESTRE)
  await devolvidos.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/AT-02-desligado-volta-o-numero-1280.png` })
})

/** Jogadores › Ondina Faísca › Abrir ficha › Editar › a Fagulha Presa no editor. */
async function abrirAPassiva(page: Page): Promise<{ ficha: Locator; editor: Locator }> {
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: DONA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: DONA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  // Dois botões com o mesmo nome (o cartão e o nome dele na lista); os dois abrem o mesmo editor.
  await ficha.getByRole('button', { name: `Abrir ${PASSIVA} no editor` }).first().click()
  return { ficha, editor: page.getByRole('dialog', { name: 'Editor da habilidade' }) }
}
