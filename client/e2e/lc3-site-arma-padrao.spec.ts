// A BANCADA DO SITE COM NUVEM DE MENTIRA (laboratório de mecânicas, LC-3 parte 2; sobras do S0): a "Arma padrão" pelo
// site do Lobby (TelaFicha), só por cliques. A jogadora abre a ficha dela no site, na aba "Mochila e equipamento" toca
// "Arma padrão" no Machado; a op vai à nuvem e o ack volta: a marca passa da Espada para o Machado.
//
// COMO PROVA: o site de verdade, com a fonte real (`lobby-site/dados/fonteReal.ts`), e a nuvem falsa NA REDE do
// navegador (helpers/nuvemDeMentira.ts: `/api/eu`, `/api/versao` e o WebSocket da campanha, com o protocolo do DO). Nem o
// Worker nem o login Google são tocados. Nenhum setState, evaluate nem store direto: clique e texto; a op que saiu é
// lida do que a nuvem falsa recebeu.
//
// Vista VERMELHA de verdade na 1ª rodada: o site recusava a própria marca antes de mandar ("Valor fora do formato deste
// campo": o leitor do campo da vaga, `lerCampoDoItem` em lib/nuvem/caminho.ts, conferia a marca numa vaga de teste sem
// `equipado`, e o leitor da mochila só guarda a Arma padrão em vaga equipada). Nenhuma op saía para a nuvem.
//
// COMO RODAR: o vite do SITE numa porta própria, sem HMR nem watch (as rotas do site são caminhos que o vite do app não
// serve), e o teste reaproveitando esse servidor, no Edge da máquina:
//   LAB_PORTA=1467 npx vite --config vite.lobby.recreate.config.ts
//   LAB_PORTA=1467 LAB_REUSA_SERVIDOR=1 LAB_NAVEGADOR=msedge npx playwright test e2e/lc3-site-arma-padrao.spec.ts --workers=1
import { test, expect, type Locator, type Page } from '@playwright/test'
import type { CarriedItem } from '../src/types/map'
import { montarNuvemDeMentira } from './helpers/nuvemDeMentira'

test.use({ trace: 'off', video: 'off', screenshot: 'off' })

const CAMPANHA = 'camp_lc3'
const ID_DA_FICHA = 'p-lanterna'
const ANA = { contaId: 'conta_ana', nome: 'Ana', papel: 'jogador' as const }
const MESTRE = { contaId: 'conta_mestre', nome: 'Mestre', papel: 'mestre' as const }
const ESPADA: CarriedItem = { id: 'vaga-espada', nome: 'Espada', tipo: 'corpo', equipado: true, regra: { ataque: { dano: 20, soma: '', acao: 'Ação Simples', alvos: 1 } } }
const MACHADO: CarriedItem = { id: 'vaga-machado', nome: 'Machado', tipo: 'corpo', equipado: true, regra: { ataque: { dano: 50, soma: '', acao: 'Ação Simples', alvos: 1 } } }
const PROVAS = '../docs/design/laboratorio-de-mecanicas/provas'
/** Espera de tela comum (a op cruzar o fio e o ack voltar). */
const ESPERA = 10_000

function fichaDaAna(): Record<string, unknown> {
  return {
    id: ID_DA_FICHA,
    tipo: 'jogador',
    nome: 'Lanterna',
    dono: ANA.contaId,
    atributos: { forca: 40, agilidade: 60, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 },
    recursos: { hp: 30, sp: 50 },
    maximos: { hp: 30, sp: 50 },
    // As duas armas equipadas, nenhuma marcada: a padrão é a primeira (a Espada).
    mochila: [ESPADA, MACHADO],
  }
}

/** O cartão da arma em uso na aba "Mochila e equipamento" da ficha aberta. */
function cartaoDaArma(page: Page, nome: string): Locator {
  return page.getByRole('list', { name: 'Armas e roupa em uso' }).getByRole('listitem').filter({ hasText: nome })
}

test('site: a jogadora marca o Machado como Arma padrão na ficha do Lobby e a op vai à nuvem', async ({ page }) => {
  test.setTimeout(240_000)
  page.setDefaultTimeout(15_000)
  // O vite frio transforma o site na 1ª carga.
  page.setDefaultNavigationTimeout(180_000)
  const nuvem = await montarNuvemDeMentira(page, {
    campanhaId: CAMPANHA,
    nomeDaCampanha: 'Mesa da LC-3',
    email: 'ana@exemplo.test',
    eu: ANA,
    membros: [MESTRE, ANA],
    fichas: [{ doc: fichaDaAna(), ehMinha: true, nomeDoDono: ANA.nome }],
  })
  await page.goto(`/c/${CAMPANHA}/f/${ID_DA_FICHA}`)
  await page.getByRole('tab', { name: 'Mochila e equipamento' }).click()
  const daEspada = cartaoDaArma(page, ESPADA.nome).getByRole('button', { name: 'Arma padrão' })
  const doMachado = cartaoDaArma(page, MACHADO.nome).getByRole('button', { name: 'Arma padrão' })
  await expect(daEspada, 'a jogadora deveria ter o toque "Arma padrão" no cartão de cada arma equipada, também no site').toHaveAttribute('aria-pressed', 'true')
  await expect(doMachado).toHaveAttribute('aria-pressed', 'false')

  await doMachado.click()
  await expect(page.getByText('Valor fora do formato deste campo'), 'o site não deveria recusar a própria marca').toHaveCount(0)
  await expect(doMachado, 'a marca deveria passar para o Machado').toHaveAttribute('aria-pressed', 'true', { timeout: ESPERA })
  await expect(daEspada).toHaveAttribute('aria-pressed', 'false')
  await expect(cartaoDaArma(page, MACHADO.nome)).toContainText('A técnica com "Dano da Arma" usa esta.')
  // A op saiu para a nuvem (e o ack voltou: nada fica "a caminho").
  await expect.poll(() => JSON.stringify(nuvem.ops), { timeout: ESPERA, message: 'a op da Arma padrão deveria ter ido à nuvem' }).toContain('armaPadrao')
  await page.screenshot({ path: `${PROVAS}/LC3-03-site-arma-padrao-1280.png` })
})
