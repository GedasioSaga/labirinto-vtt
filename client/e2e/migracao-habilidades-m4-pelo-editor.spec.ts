// JORNADA SÓ POR CLIQUES DA M4 (migração das habilidades, rodada 2, acabamento do editor; docs/design/migracao-habilidades/PLANO.md).
// Dois testes, cada um com o laboratório limpo:
// P6: no Pacto Variável da Lyra do Pacto (persona do laboratório), "Pôr peça" > Imbuir troca a Ação para "Ligar e manter";
//     marcar "Vale sem ligar" volta a Ação para Ataque Simples SOZINHO (sem clicar na Ação); salvar e reabrir: Ataque Simples e
//     a caixa marcada.
// P11: no Toque da Vera (Vera Inventada, só desta jornada: uma técnica sem peças, porque a Pergunta do Pacto não vale na
//      passiva), a técnica vira Passiva; a linha Efeitos aparece sem efeito e a caixa do reforço do dono está lá desde o início;
//      marcar cria o selo; salvar e reabrir: a caixa marcada.
// Nenhum setState, evaluate, dispatchEvent nem store.
//
// VERMELHO: P6, com a troca guardada que nunca se desfaz (`semATroca` de `PecasDaHabilidade.tsx` trocado por nada), a Ação fica
// em "Ligar e manter"; P11, sem a linha Efeitos na passiva (`efeitosNaTela` de `LinhaDosEfeitos.tsx`), a caixa não existe.
//
// COMO RODAR: LAB_PORTA=<porta> LAB_NAVEGADOR=msedge npx playwright test e2e/migracao-habilidades-m4-pelo-editor.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ficha as fichaInventada } from '../src/lib/batalha/fichasDaFatiaB.testkit'
import type { MecanicaV1 } from '../src/lib/batalha/mecanica/modelo'
import type { Personagem } from '../src/lib/personagem'
import { comAs, comDano, FICHAS_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { abrirAventuraDoLaboratorio } from './helpers/laboratorio'
import { salvarSePerguntar } from './helpers/salvarSePerguntar'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/migracao-habilidades/provas'
const LYRA = 'Lyra do Pacto'
const PACTO = 'Pacto Variável'
const VERA = 'Vera Inventada'
const TOQUE = 'Toque da Vera'
const REFORCO = 'Todo golpe do dono em quem tem o selo soma dano'
const FRASE_DA_PASSIVA = 'Vale sozinha, sem gastar ação. Monta com peças: dispara sozinha, raça.'

const veraBase = fichaInventada(VERA, { forca: 10, espirito: 10 }, { hp: 300, sp: 120, escudo: 0 }, {})
const toque = tecnica(TOQUE, veraBase, (g): MecanicaV1 => ({ ...g, custos: [], dano: comDano(g, 20) }))
const COM_A_VERA = [...FICHAS_DO_LABORATORIO, comAs(veraBase, [toque])]

async function abrirNoEditor(page: Page, nomeDaFicha: string, nomeDaTecnica: string): Promise<{ ficha: Locator; editor: Locator }> {
  const ficha = page.getByRole('dialog', { name: nomeDaFicha })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: `Abrir ${nomeDaTecnica} no editor` }).click()
  return { ficha, editor: page.getByRole('dialog', { name: 'Editor da habilidade' }) }
}

async function salvarEReabrir(page: Page, ficha: Locator, editor: Locator, nomeDaFicha: string, nomeDaTecnica: string) {
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  return abrirNoEditor(page, nomeDaFicha, nomeDaTecnica)
}

async function abrirAFicha(page: Page, codigo: string, nomeDaFicha: string, fichas: readonly Personagem[] = FICHAS_DO_LABORATORIO) {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(180_000)
  await abrirAventuraDoLaboratorio(page, codigo, fichas)
  await page.getByRole('complementary', { name: 'Livro do mestre' }).getByRole('button', { name: 'Arquivo', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Voltar ao início', exact: true }).click()
  await salvarSePerguntar(page)
  await page.getByRole('button', { name: /Livros/ }).first().click()
  await page.getByRole('button', { name: /One Piece/ }).first().click()
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: nomeDaFicha }).getByRole('button', { name: 'Abrir ficha' }).first().click()
}

test('P6: o Imbuir sem ligar desfaz sozinho a troca da Ação', async ({ page }) => {
  await abrirAFicha(page, 'MIGM4A', LYRA)
  let { ficha, editor } = await abrirNoEditor(page, LYRA, PACTO)
  const porPeca = editor.getByRole('group', { name: 'Pôr peça' })
  await porPeca.scrollIntoViewIfNeeded()
  await porPeca.getByRole('button', { name: /^Imbuir/ }).click()
  const acao = editor.getByRole('radiogroup', { name: 'Ação' })
  await expect(acao.getByRole('radio', { name: /^Ligar e manter/ })).toBeChecked()
  const semLigar = editor.getByRole('checkbox', { name: /^Vale sem ligar a técnica/ })
  await semLigar.scrollIntoViewIfNeeded()
  await semLigar.check()
  await expect(acao.getByRole('radio', { name: /^Ataque Simples/ })).toBeChecked()
  await page.screenshot({ path: `${PROVAS}/m4-01-imbuir-sem-ligar-volta-a-acao-1280.png` })
  ;({ ficha, editor } = await salvarEReabrir(page, ficha, editor, LYRA, PACTO))
  await expect(editor.getByRole('radiogroup', { name: 'Ação' }).getByRole('radio', { name: /^Ataque Simples/ })).toBeChecked()
  await expect(editor.getByRole('checkbox', { name: /^Vale sem ligar a técnica/ })).toBeChecked()
})

test('P11: na passiva sem selo, a caixa do reforço do dono vem desde o início e cria o selo', async ({ page }) => {
  await abrirAFicha(page, 'MIGM4B', VERA, COM_A_VERA)
  const { ficha, editor } = await abrirNoEditor(page, VERA, TOQUE)
  // O rádio de verdade fica por baixo do cartão (como na jornada P4-P6): o clique é na frase do cartão da Passiva.
  const acao = editor.getByRole('radiogroup', { name: 'Ação' })
  const cartaoDaPassiva = acao.getByText(FRASE_DA_PASSIVA, { exact: true })
  await cartaoDaPassiva.scrollIntoViewIfNeeded()
  await cartaoDaPassiva.click()
  await expect(acao.getByRole('radio', { name: /^Passiva/ })).toBeChecked()
  const reforco = editor.getByRole('checkbox', { name: REFORCO })
  await reforco.scrollIntoViewIfNeeded()
  await reforco.check()
  await expect(reforco).toBeChecked()
  await page.screenshot({ path: `${PROVAS}/m4-02-passiva-reforco-cria-o-selo-1280.png` })
  const reaberto = await salvarEReabrir(page, ficha, editor, VERA, TOQUE)
  const doDisco = reaberto.editor.getByRole('checkbox', { name: REFORCO })
  await doDisco.scrollIntoViewIfNeeded()
  await expect(doDisco).toBeChecked()
})
