// Ajudantes das jornadas C2 dos dados 3D (docs/design/dados-3d/PLANO.md, seção C2): a ficha inventada que faz os testes
// contra CD por clique (o selo do golpe com teste, o "Tentar sair", o teste do fim da vez e a zona com teste) e a leitura
// da caixa do teste na mesa 3D. Usados pela jornada do mapa do mestre com a jogadora da LAN e pela do site, num lugar só.
import { expect, type Page } from '@playwright/test'
import { ficha } from '../../src/lib/batalha/fichasDaFatiaB.testkit'
import type { Efeito } from '../../src/lib/batalha/mecanica/modelo'
import { condicaoDaFabrica } from '../../src/lib/condicoes/fabrica'
import type { CondicaoNaHabilidade } from '../../src/lib/condicoes/modelo'
import { comAs, comDano, tecnica } from '../../src/lib/laboratorio/personas.testkit'
import type { Personagem } from '../../src/lib/personagem'

/** O d20 de todas as rolagens das jornadas C2 (o `fixarOD20`): 15 + o modificador (pequeno, por faixa) de quem rola. */
export const D20_DOS_TESTES = 15
/** Bem abaixo de 15 + qualquer modificador: passa sempre. */
const CD_QUE_PASSA = 5
/** A CD mais alta que a condição aceita (`CD_MAX`), bem acima de 15 + qualquer modificador (Força 300 dá só +2): não passa nunca. */
const CD_QUE_FALHA = 30
/** A caixa do teste sobe, rola (~1,1 s), diz a palavra e sai (~1,8 s depois). Com a fila do Palco antes dela, mais. */
export const ESPERA_DA_CAIXA = 15_000

export const CARCEREIRA = 'Carcereira'
export const GRILHAO = 'Grilhão'
export const LAMACAL = 'Lamaçal Fundo'
/** Sai no teste do fim da vez (Força CD 30): nunca sai. */
export const PRESO = 'Preso'
/** Sai pagando 999 SP OU pela Força CD 5 (o "Tentar sair", na vez de quem tem): sai. */
export const AMARRADO = 'Amarrado'

const ENRAIZADO = condicaoDaFabrica('enraizado')

function condicao(nome: string, saida: CondicaoNaHabilidade['saidas'][number]): CondicaoNaHabilidade {
  return { nome, cor: ENRAIZADO?.cor ?? '#888888', simbolo: ENRAIZADO?.simbolo ?? 'x', tipo: 'negativa', pecas: [], prazo: { modo: 'ateTirar', deNovo: 'renova' }, saidas: [saida] }
}

const SELO_PRESO: Efeito = { tipo: 'selo', nome: PRESO, duracao: 'ateTirar', propria: condicao(PRESO, { tipo: 'teste', atr: 'forca', cd: CD_QUE_FALHA }) }
const SELO_AMARRADO: Efeito = { tipo: 'selo', nome: AMARRADO, duracao: 'ateTirar', propria: condicao(AMARRADO, { tipo: 'pagar', como: 'ou', paga: 'sp', v: 999, atr: 'forca', cd: CD_QUE_PASSA }) }

/**
 * A Carcereira (ficha inventada): Agilidade 60, age primeiro.
 * - Grilhão: não erra, 10 de dano, bate de Impacto "com teste" (o alvo rola Resistência CD 5 e resiste: o Atordoado não
 *   entra; é o teste de origem 'selo') e põe o Preso (o teste do fim da vez) e, se pedido, o Amarrado (o "Tentar sair").
 * - Lamaçal Fundo: a zona de 1 rodada no raio 2 em volta dela; o inimigo dentro rola Espírito CD 30 (não resiste) ou fica
 *   Lento: todos os testes da zona numa mesa só (o lote).
 */
export function carcereira(opcoes: { tipo: Personagem['tipo']; amarrado: boolean; alcance: number }): Personagem {
  const base: Personagem = { ...ficha(CARCEREIRA, { forca: 20, agilidade: 60, percepcao: 20, resistencia: 20, espirito: 20 }, { hp: 900, sp: 200, escudo: 0 }, {}), tipo: opcoes.tipo }
  const grilhao = tecnica(GRILHAO, base, (golpe) => ({
    ...golpe,
    custos: [],
    alvo: { ...golpe.alvo, alcance: opcoes.alcance },
    teste: { tipo: 'naoErra' },
    dano: comDano(golpe, 10),
    golpe: { bate: { tipo: 'impacto', regra: { quando: 'teste', teste: { atributo: 'resistencia', cd: { fixo: CD_QUE_PASSA } }, vezes: 1, casas: 0 } } },
    efeitos: opcoes.amarrado ? [SELO_PRESO, SELO_AMARRADO] : [SELO_PRESO],
  }))
  const lamacal = tecnica(LAMACAL, base, (golpe) => ({
    ...golpe,
    custos: [],
    alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 2 } },
    teste: { tipo: 'naoErra' },
    dano: undefined,
    efeitos: [{ tipo: 'zona', rodadas: 1, presa: 'chao', pegas: [{ quem: 'inimigos', condicao: { nome: 'Lento', turnos: 1 }, teste: { atributo: 'espirito', cd: { fixo: CD_QUE_FALHA } } }] }],
  }))
  return comAs(base, [grilhao, lamacal])
}

/**
 * Espera o teste de `origem` chegar e confere: o bug de 07/12 (nenhum hexágono da reação e nenhum "Esquivou" na página,
 * também na região viva), o anúncio do leitor de tela (a região viva da batalha, `anuncioDoEfeito`,
 * que vale enquanto o teste toca: o efeito seguinte o troca), a palavra de cada teste (na ordem) e, depois de assentar, a
 * face de cima de cada d20 na mesa 3D: a mesma do d20 da conta escrita embaixo ("15 + 1 = 16 · CD 5").
 * `palavras`: texto exato, ou a expressão (sem ^ nem $) quando o d20 não é fixo (o treino do site rola fora da página).
 * `print`: o caminho do print de layout, tirado no instante em que a mesa assenta (vazio = sem print).
 */
export async function verOTeste(page: Page, quem: string, origem: string, palavras: readonly (string | RegExp)[], print = ''): Promise<void> {
  const caixa = page.locator(`.dados3d-teste[data-origem="${origem}"]`)
  // O que chegar primeiro: a caixa do teste ou o hexágono do d20 da reação (o que o bug mostrava).
  await expect(page.locator(`.dados3d-teste[data-origem="${origem}"], .bt-ef-selo .bt-dado`).first(), `${quem}: o teste '${origem}' chega à tela`).toBeAttached({ timeout: ESPERA_DA_CAIXA })
  expect(await page.locator('.bt-ef-selo .bt-dado').count(), `${quem}: o teste '${origem}' não pousa no hexágono da reação`).toBe(0)
  // "Esquivou" e "ESQUIVOU" (a palavra da reação e a do dano). Não "esquiva": o site explica a defesa do Judge numa nota.
  expect(await page.getByText(/esquivou/i).count(), `${quem}: o teste '${origem}' nunca diz "Esquivou" (o bug de 07/12)`).toBe(0)
  // O anúncio: "Grumete, Força: 15 · CD 5 · Saiu" (vários testes separados por "; "). A palavra no fim de cada parte.
  const fim = palavras.map((palavra) => `· (?:${typeof palavra === 'string' ? palavra : palavra.source})`).join('[^;]*; [^;]*')
  await expect(page.locator('.bt-sr[aria-live="polite"]').filter({ hasText: new RegExp(`${fim}$`) }), `${quem}: o leitor de tela anuncia o teste '${origem}'`).toHaveCount(1)
  await expect(caixa.locator('.dados3d-teste__palavra'), `${quem}: a palavra do teste '${origem}'`).toHaveText(palavras.map((palavra) => (typeof palavra === 'string' ? palavra : new RegExp(`^(?:${palavra.source})$`))))
  await expect(caixa, `${quem}: os ${palavras.length} teste(s) '${origem}' numa caixa só`).toHaveAttribute('data-quantos', String(palavras.length))
  // A mesa 3D assenta. Com outros efeitos na fila, o veredito segura só 120 ms (o modo curto): o `waitFor` vigia o DOM a
  // cada quadro, e o `expect` com espera, que volta em intervalos crescentes, perdia a janela.
  const assentada = page.locator(`.dados3d-teste[data-origem="${origem}"][data-fase="pronto"] .dados3d-mesa[data-assentado="1"]`)
  await assentada.waitFor({ state: 'attached', timeout: ESPERA_DA_CAIXA })
  // A leitura sai junto do "assentado" (mesaDeDados.ts): lida uma vez, antes do print (a caixa sai logo), para a falha
  // dizer o que a mesa mostrou.
  const leitura = await assentada.getAttribute('data-leitura', { timeout: 2000 })
  const d20DasContas = (await caixa.locator('.dados3d-teste__conta').allTextContents()).map((conta) => /^\d+/.exec(conta)?.[0] ?? `sem d20 em "${conta}"`)
  if (print !== '') await page.screenshot({ path: print })
  expect(leitura?.split(' '), `${quem}: a face de cima de cada d20 na mesa é o d20 da conta`).toEqual(d20DasContas)
}
