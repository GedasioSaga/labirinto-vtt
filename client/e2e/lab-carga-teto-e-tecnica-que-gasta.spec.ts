// JORNADA SÓ POR CLIQUES DAS TÉCNICAS MAGNÉTICAS (docs/design/kit-magnetico/PLANO.md §10, G1 em uso): o mestre monta,
// pelo editor, a passiva que guarda a Carga com o teto de 1 por rodada SOMANDO todas as regras de subir e liga a ela uma
// técnica que gasta de 1 até 3 Cargas, escolhidas na hora. Ficha e nomes inventados (a Bruna Ímã do laboratório).
//
// No livro, o mestre abre a ficha da Bruna Ímã, abre a passiva Carga de Ímã no editor, marca "no máximo por rodada,
// somando todas as regras", põe o marco do nível 1, libera o Soco de Ímã nele e escolhe "gasta de 1 até um teto", com o
// teto 3. Salva, fecha, abre de novo: o teto e o gasto voltaram do disco, e o Soco de Ímã diz o que pede.
//
// Nenhum setState, evaluate, dispatchEvent nem store: o disco é de mentira (helpers/laboratorio.ts), o resto é clique e tecla.
//
// COMO RODAR: LAB_PORTA=1737 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lab-carga-teto-e-tecnica-que-gasta.spec.ts --workers=1 --reporter=line --trace=off
import { test, expect, type Locator, type Page } from '@playwright/test'
import { abrirArenaDoLaboratorio } from './helpers/laboratorio'
import { acumuladoresNaFicha, comAcumuladorNovo, comOAcumuladorGravado } from '../src/components/batalha/acumulador/acumuladoresDaFicha'
import { ABA_DAS_TECNICAS } from '../src/lib/batalha/leituraDaFicha'
import { comDano, FICHAS_DO_LABORATORIO, SISTEMA_DO_LABORATORIO, tecnica } from '../src/lib/laboratorio/personas.testkit'
import { novoPersonagem, type Personagem } from '../src/lib/personagem'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const PROVAS = '../docs/design/kit-magnetico/provas'
const DONA = 'Bruna Ímã'
const PASSIVA = 'Carga de Ímã'
const TECNICA = 'Soco de Ímã'
const TETO = 'Sobe no máximo 1 por rodada, somando todas as regras.'
const GASTA_ATE = 'gasta de 1 até um teto, escolhe na hora'
const TETO_DO_GASTO = `Até quanto ${TECNICA} gasta de ${PASSIVA}`

/**
 * A Bruna Ímã: o "+ Acumulador" com a Carga de Ímã (até 3, sobe ao acertar, +10 por Carga gasta, sem teto) num cartão que
 * é também uma passiva com peças (os Valores, pelo Salvar do editor; o leiaute das mecânicas fundamentais), e o Soco de
 * Ímã (sem pedir Carga).
 */
function brunaIma(): Personagem {
  const novo = comAcumuladorNovo(novoPersonagem(SISTEMA_DO_LABORATORIO, 'jogador', DONA))
  const item = acumuladoresNaFicha(novo.personagem).find((candidato) => candidato.acumulador.id === novo.id)
  if (item === undefined) throw new Error('o + Acumulador não criou a Carga')
  const comCarga = comOAcumuladorGravado(novo.personagem, item, { ...item.acumulador, nome: PASSIVA, maximo: 3, sobe: [{ quando: 'acerta', quanto: 1 }], ganho: { ganho: 'dano', cada: 10 }, bonusPor: 'gasto' })
  const daCarga = (comCarga.abas[ABA_DAS_TECNICAS] ?? []).find((cartao) => cartao.id === item.cartaoId)
  if (daCarga?.acumulador === undefined) throw new Error('a Carga sumiu do cartão')
  const passiva = tecnica(PASSIVA, comCarga, (modelo) => ({ ...modelo, versao: 6, uso: 'passiva', acao: 'livre', custos: [], limite: {}, alvo: { quem: 'si', forma: { tipo: 'um' } }, teste: { tipo: 'naoErra' }, dano: undefined, efeitos: [], pecas: [{ tipo: 'valor', valores: [{ nome: 'Campo', n: 2 }] }] }))
  const comPecas = { ...passiva, id: daCarga.id, acumulador: daCarga.acumulador }
  const soco = tecnica(TECNICA, comCarga, (golpe) => ({ ...golpe, dano: comDano(golpe, 20) }))
  return { ...comCarga, abas: { ...comCarga.abas, [ABA_DAS_TECNICAS]: [comPecas, soco] } }
}

test('o mestre põe o teto de 1 por rodada somando tudo na Carga e liga a ela uma técnica que gasta de 1 a 3; tudo volta do disco', async ({ page }) => {
  test.setTimeout(300_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o app inteiro na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  await abrirArenaDoLaboratorio(page, 'LABVT', [...FICHAS_DO_LABORATORIO, brunaIma()])

  // O livro: Jogadores › Bruna Ímã › Abrir ficha › Editar › a Carga de Ímã no editor.
  await page.getByRole('tab', { name: 'Jogadores' }).click()
  let { ficha, editor } = await abrirNoEditor(page, PASSIVA)
  const teto = editor.getByRole('checkbox', { name: 'no máximo por rodada, somando todas as regras' })
  await teto.scrollIntoViewIfNeeded()
  await teto.check()
  await expect(emPalavras(editor).getByText(TETO, { exact: true })).toBeVisible()

  // O marco do nível 1 libera o Soco de Ímã, que gasta de 1 até 3 Cargas, escolhidas na hora.
  await editor.getByRole('button', { name: 'Pôr o marco' }).click()
  await editor.getByRole('combobox', { name: 'Libera no nível 1' }).selectOption({ label: TECNICA })
  const gasto = editor.getByRole('group', { name: `O que ${TECNICA} gasta de ${PASSIVA}` })
  await gasto.getByText(GASTA_ATE, { exact: true }).click()
  const ate = editor.getByRole('spinbutton', { name: TETO_DO_GASTO })
  await ate.fill('3')
  await ate.press('Tab')
  await expect(ate).toHaveValue('3')
  await gasto.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/VT-01-teto-e-gasto-no-editor-1280.png` })
  await editor.getByRole('button', { name: /^Salvar na ficha/ }).click()
  await expect(editor).toBeHidden()
  await ficha.getByRole('button', { name: 'Salvar', exact: true }).click()
  await ficha.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(ficha).toBeHidden()

  // De novo: a ficha relida do disco traz o teto marcado, o Soco de Ímã liberado no nível 1 e o gasto de 1 até 3.
  ;({ ficha, editor } = await abrirNoEditor(page, PASSIVA))
  await expect(editor.getByRole('checkbox', { name: 'no máximo por rodada, somando todas as regras' })).toBeChecked()
  await expect(emPalavras(editor).getByText(TETO, { exact: true })).toBeVisible()
  await expect(editor.getByRole('group', { name: `O que ${TECNICA} gasta de ${PASSIVA}` }).getByRole('radio', { name: GASTA_ATE })).toBeChecked()
  const relido = editor.getByRole('spinbutton', { name: TETO_DO_GASTO })
  await expect(relido).toHaveValue('3')
  await relido.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${PROVAS}/VT-02-relido-do-disco-1280.png` })
})

/** Jogadores › Bruna Ímã › Abrir ficha › Editar › o cartão `nome` no editor. */
async function abrirNoEditor(page: Page, nome: string): Promise<{ ficha: Locator; editor: Locator }> {
  await page.getByRole('list', { name: 'Fichas de jogador' }).getByRole('listitem').filter({ hasText: DONA }).getByRole('button', { name: 'Abrir ficha' }).first().click()
  const ficha = page.getByRole('dialog', { name: DONA })
  await ficha.getByRole('button', { name: 'Editar' }).click()
  await ficha.getByRole('button', { name: `Abrir ${nome} no editor` }).first().click()
  return { ficha, editor: page.getByRole('dialog', { name: 'Editor da habilidade' }) }
}

/** O "Em palavras" da peça Acumulador. */
function emPalavras(editor: Locator): Locator {
  return editor.locator('.lb-pc__palavras')
}
