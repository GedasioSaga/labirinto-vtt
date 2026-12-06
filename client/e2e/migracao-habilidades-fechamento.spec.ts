// JORNADA SÓ POR CLIQUES DO FECHAMENTO DA MIGRAÇÃO DAS HABILIDADES (docs/design/migracao-habilidades/PLANO.md §5, Fechamento):
// a Rhea Inventada (ficha inventada, só desta jornada, no disco de mentira) tem duas técnicas:
// - o Golpe Antigo da Rhea, de texto, com o id de uma carta que tem linha na tabela à mão (`mecanicasAMao.ts`): no editor ele
//   abre só como texto ("ficou no texto", "Ainda sem peças"), porque a regra à mão continua valendo (D1);
// - o Golpe de Fogo da Rhea, montado com a peça nova P1 (a pergunta de escolha com a resposta que troca a fórmula do dano):
//   no editor ele abre com as peças, e na Arena de testes, respondido "Sim", o golpe no Bastião sai pela fórmula da resposta.
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// CONFERÊNCIA, não conserto: nada do app mudou no Fechamento para ela passar (as peças já estavam na main desde a P1-P3).
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-fechamento.spec.ts --workers=1
import { test, expect, type Page } from '@playwright/test'
import { ficha, QUEBRA_QUEIXO } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import type { PecaPergunta } from '../src/lib/batalha/mecanica/pecas'
import { comAs, comDano, FICHAS_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { novoCartao, type CartaoDaFicha } from '../src/lib/personagem'
import { abrirArenaDoLaboratorio, palcoDaArena } from './helpers/laboratorio'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const RHEA = 'Rhea Inventada'
const ANTIGO = 'Golpe Antigo da Rhea'
const FOGO = 'Golpe de Fogo da Rhea'
const DANO_DA_TECNICA = 30
const DANO_DA_RESPOSTA = 45
const PERGUNTA = 'Pôr fogo na lâmina?'
/** O teto do alcance (o editor recusa acima de 20): os lados da Arena nascem a 9 casas um do outro. */
const ALCANCE = 20

const rheaBase = ficha(RHEA, { forca: 20, agilidade: 20, espirito: 20 }, { hp: 300, sp: 200, escudo: 0 }, {})

/** A técnica de texto (números inventados) com o id de uma carta da tabela à mão: o app a lê pela linha à mão, não pelo texto. */
const antigo: CartaoDaFicha = { ...novoCartao(ANTIGO), id: QUEBRA_QUEIXO.id, campos: { acao: 'Ação Simples', custo: '-10', tempo: '1', dano: 'Força + 5 de dano base' } }

/** A P1: a pergunta de escolha de quem usa; a resposta "Sim" troca a fórmula do dano. */
const PERGUNTA_DO_FOGO: PecaPergunta = {
  tipo: 'pergunta',
  npc: 'primeira',
  perguntas: [{ texto: PERGUNTA, escolha: true, respostas: [{ nome: 'Não', dano: 0, perfuracao: 0 }, { nome: 'Sim', dano: 0, perfuracao: 0, formula: String(DANO_DA_RESPOSTA) }] }],
}
const fogo = tecnica(FOGO, rheaBase, (golpe): MecanicaV1 => ({ ...golpe, custos: [], teste: { tipo: 'naoErra' }, alvo: { ...golpe.alvo, alcance: ALCANCE }, dano: comDano(golpe, DANO_DA_TECNICA), pecas: [PERGUNTA_DO_FOGO] }))
const FICHAS = [...FICHAS_DO_LABORATORIO, comAs(rheaBase, [antigo, fogo])]

test('a técnica da tabela à mão abre só como texto; a montada com a peça nova abre com as peças e, na Arena, sai pela fórmula da resposta', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'MIGFEC', FICHAS)

  // No livro: as duas técnicas da Rhea no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: RHEA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const aFicha = page.getByRole('dialog', { name: RHEA })
  await aFicha.getByRole('button', { name: 'Editar' }).click()
  const editor = page.getByRole('dialog', { name: 'Editor da habilidade' })

  await aFicha.getByRole('button', { name: `Abrir ${ANTIGO} no editor` }).click()
  await expect(editor.getByText('Esta habilidade de antes ficou no texto')).toBeVisible()
  await expect(editor.getByText(/^Ainda sem peças: a batalha lê o texto de antes/).first()).toBeVisible()
  await expect(editor.getByRole('checkbox', { name: 'A pergunta 1 é escolha de quem usa' })).toHaveCount(0)
  await page.screenshot({ path: `${PROVAS}/fechamento-01-tabela-a-mao-so-texto-1280.png` })
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()

  await aFicha.getByRole('button', { name: `Abrir ${FOGO} no editor` }).click()
  const escolha = editor.getByRole('checkbox', { name: 'A pergunta 1 é escolha de quem usa' })
  await escolha.scrollIntoViewIfNeeded()
  await expect(escolha).toBeChecked()
  await expect(editor.getByLabel('Fórmula nova do dano na resposta Sim', { exact: true })).toHaveValue(String(DANO_DA_RESPOSTA))
  await expect(editor.getByText('Esta habilidade de antes ficou no texto')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(editor).toBeHidden()
  await aFicha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await aFicha.getByRole('button', { name: 'Fechar', exact: true }).click()

  // Na Arena: a Rhea contra o Bastião; o Golpe de Fogo respondido "Sim" sai pela fórmula da resposta.
  await page.getByRole('tab', { name: 'Arena de testes' }).click()
  await page.getByRole('button', { name: `Pôr ${RHEA} no Lado A` }).click()
  await page.getByRole('button', { name: 'Pôr Bastião no Lado B' }).click()
  await page.getByRole('button', { name: 'Começar o teste' }).click()
  await expect(palcoDaArena(page)).toBeVisible()
  const botaoDoRegistro = page.getByRole('button', { name: 'Registro', exact: true })
  await botaoDoRegistro.click()
  await expect(botaoDoRegistro).toHaveAttribute('aria-expanded', 'true')
  const registro = page.getByRole('list', { name: 'Registro da batalha' })
  await vezDe(page, RHEA)
  await page.getByRole('list', { name: `Ações de ${RHEA}` }).getByRole('button', { name: /^Habilidades/ }).click()
  await page.getByRole('button', { name: new RegExp(`^${FOGO}`) }).first().click()
  // As respostas são rótulos sobre o rádio escondido: o clique é no texto, como a pessoa faz.
  await page.getByRole('group', { name: PERGUNTA }).locator('label').filter({ hasText: /^Sim/ }).click()
  const alvo = page.getByRole('checkbox', { name: /Bastião/ })
  if (!(await alvo.isChecked())) await alvo.check()
  await page.getByRole('button', { name: /Enter/ }).click()
  await expect(registro.getByRole('listitem').filter({ hasText: FOGO }).filter({ hasText: new RegExp(`Sim\\) em Bastião: ${DANO_DA_RESPOSTA}\\b`) })).toHaveCount(1)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${PROVAS}/fechamento-02-arena-golpe-pela-formula-da-resposta-1280.png` })
})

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
