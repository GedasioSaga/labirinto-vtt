// JORNADA SÓ POR CLIQUES DA ETAPA M1 (migração das habilidades, rodada 2, docs/design/migracao-habilidades/PLANO.md): no livro, o
// mestre abre a Rede da Dora (Dora Inventada, ficha inventada só desta jornada, no disco de mentira do laboratório) no editor da
// técnica e:
// - (a) no alvo (`BlocoDoAlvo.tsx`): escolhe "Vários", marca "Dividir o dano entre eles" e a opção nova "Somas inteiras em cada
//   alvo (só a base se divide)";
// - (b) nos efeitos: a Rede já leva o selo com a condição das fichas de nome maior que o teto do selo ("Preso no Campo de
//   Contenção", 27 letras, já no repo em lib/condicoes/fabrica.ts), posto no disco do laboratório; o Salvar recusava a técnica
//   com ele. O seletor do editor não lista as condições das fichas (só as de fábrica e as criadas, de até 20 letras), então
//   o selo vem do disco, como vem na carta migrada;
// salva, reabre e confere que as duas voltaram do disco (o leitor aceitou a chave nova e o nome inteiro).
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts).
//
// VERMELHO: com o `BlocoDoAlvo.tsx` de antes, a caixa "Somas inteiras em cada alvo" não existe.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-m1-pelo-editor.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { ficha } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import { comAs, comDano, FICHAS_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const DORA = 'Dora Inventada'
const REDE = 'Rede da Dora'
const SOMA_INTEIRA = 'Somas inteiras em cada alvo (só a base se divide)'
const PRESO = 'Preso no Campo de Contenção'

const doraBase = ficha(DORA, { forca: 20, espirito: 10 }, { hp: 300, sp: 100, escudo: 0 }, {})
const rede = tecnica(REDE, doraBase, (g): MecanicaV1 => ({ ...g, custos: [], teste: { tipo: 'naoErra' }, dano: comDano(g, 30), efeitos: [{ tipo: 'selo', nome: PRESO, duracao: 'ateTirar', natureza: 'debuff' }] }))
const FICHAS = [...FICHAS_DO_LABORATORIO, comAs(doraBase, [rede])]

async function abrirARedeNoEditor(page: Page) {
  const aFicha = page.getByRole('dialog', { name: DORA })
  await aFicha.getByRole('button', { name: 'Editar' }).click()
  await aFicha.getByRole('button', { name: `Abrir ${REDE} no editor` }).click()
  return { ficha: aFicha, editor: page.getByRole('dialog', { name: 'Editor da habilidade' }) }
}

async function marcar(page: Page, rotulo: string) {
  const caixa = page.getByRole('dialog', { name: 'Editor da habilidade' }).getByRole('checkbox', { name: rotulo, exact: true })
  await caixa.scrollIntoViewIfNeeded()
  await caixa.check()
  await expect(caixa).toBeChecked()
}

test('o mestre divide o dano com as somas inteiras na Rede, que leva o selo de nome longo das fichas, e salva pelo editor', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, 'MIGM1', FICHAS)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: DORA }).getByRole('button', { name: 'Abrir ficha' }).first().click()

  let { ficha, editor } = await abrirARedeNoEditor(page)
  // (a) vários alvos, o dano dividido e as somas inteiras em cada alvo.
  // O rádio de verdade fica escondido por baixo do segmento (lb-sr-only): o clique é no rótulo que a pessoa vê.
  const varios = editor.getByRole('radio', { name: 'Vários', exact: true })
  const rotuloDoVarios = editor.locator('label').filter({ has: page.getByRole('radio', { name: 'Vários', exact: true }) })
  await rotuloDoVarios.scrollIntoViewIfNeeded()
  await rotuloDoVarios.click()
  await expect(varios).toBeChecked()
  await marcar(page, 'Dividir o dano entre eles')
  await marcar(page, SOMA_INTEIRA)
  // (b) o selo da Rede, vindo do disco, com o nome inteiro da condição das fichas.
  // O seletor não lista as das fichas: a condição aparece como 'Outro nome' e o nome inteiro fica no campo Nome do selo.
  const nomeDoSelo = editor.getByRole('combobox', { name: 'Nome do selo' }).last()
  await nomeDoSelo.scrollIntoViewIfNeeded()
  await expect(nomeDoSelo).toHaveValue(PRESO)
  await page.screenshot({ path: `${PROVAS}/m1-01-editor-somas-inteiras-e-selo-longo-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()

  // Reaberto: as duas voltaram do disco.
  ;({ ficha, editor } = await abrirARedeNoEditor(page))
  const soma = editor.getByRole('checkbox', { name: SOMA_INTEIRA, exact: true })
  await soma.scrollIntoViewIfNeeded()
  await expect(soma).toBeChecked()
  const doDisco = editor.getByRole('combobox', { name: 'Nome do selo' }).last()
  await doDisco.scrollIntoViewIfNeeded()
  await expect(doDisco).toHaveValue(PRESO)
  await page.screenshot({ path: `${PROVAS}/m1-02-reaberto-do-disco-1280.png` })
})
