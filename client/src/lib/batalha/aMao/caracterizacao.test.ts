// @vitest-environment node
/**
 * CARACTERIZAÇÃO DO CORTE de `mecanicasAMao.ts` (Fase 3 do plano de arrumação). Prende, antes de mover
 * código para esta pasta, o que a fachada exporta e o que cada linha da tabela à mão devolve pelas
 * funções públicas. Mudou a digital = mudou regra, texto ou export: o corte não pode mudar nada.
 * As chaves saem do próprio código (os ids `cart_`/`pers_` e as raças), lido da fachada e desta pasta.
 */
import { describe, expect, it, vi } from 'vitest'
import * as M from '../mecanicasAMao'

/** O fonte da fachada e dos módulos desta pasta, como está no disco. */
async function fontesDaTabela(): Promise<string> {
  const fs = await vi.importActual<{ readFileSync(caminho: string, codificacao: 'utf8'): string; readdirSync(caminho: string): string[] }>('node:fs')
  const { fileURLToPath } = await vi.importActual<{ fileURLToPath(url: string): string }>('node:url')
  const { dirname, join } = await vi.importActual<{ dirname(caminho: string): string; join(...partes: string[]): string }>('node:path')
  const pasta = dirname(fileURLToPath(import.meta.url))
  const daPasta = fs.readdirSync(pasta).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
  return [join(pasta, '..', 'mecanicasAMao.ts'), ...daPasta.map((f) => join(pasta, f))].map((f) => fs.readFileSync(f, 'utf8')).join('\n')
}

async function chavesDaTabela(): Promise<string[]> {
  const fonte = await fontesDaTabela()
  const chaves = new Set<string>()
  for (const m of fonte.matchAll(/'(cart_[0-9a-f-]{36})'/g)) chaves.add(m[1])
  for (const m of fonte.matchAll(/\$\{CHAVE_DA_FICHA\}(pers_[0-9a-f-]{36})/g)) chaves.add(M.CHAVE_DA_FICHA + m[1])
  for (const m of fonte.matchAll(/\$\{CHAVE_DA_RACA\}(\w+)/g)) chaves.add(M.CHAVE_DA_RACA + m[1])
  return [...chaves].sort()
}

/** FNV-1a de 32 bits: digital curta e estável do texto. */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

function seguro(f: () => unknown): string {
  try {
    return JSON.stringify(f()) ?? 'undefined'
  } catch (e) {
    return 'lançou: ' + String(e)
  }
}

const POR_CHAVE: readonly [string, (k: string) => unknown][] = [
  ['mecanicaDoCartao', (k) => M.mecanicaDoCartao(k)],
  ['perguntasDoCartao', (k) => M.perguntasDoCartao(k)],
  ['respostasPadrao', (k) => M.respostasPadrao(k)],
  ['mudancaDasRespostas', (k) => M.mudancaDasRespostas(k, M.respostasPadrao(k))],
  ['formulaDaMecanica', (k) => M.formulaDaMecanica(k, M.respostasPadrao(k))],
  ['seloDaMecanica', (k) => M.seloDaMecanica(k, M.respostasPadrao(k))],
  ['seloPegaNoAlvo', (k) => M.seloPegaNoAlvo(k, 'pers_x', new Set(['pers_x']), 'pers_y')],
  ['motivoDoTetoDeDano', (k) => M.motivoDoTetoDeDano(k, 'Golpe', ['pers_x', 'pers_y'], new Set(['pers_x']))],
  ['semSeloPelaResposta', (k) => M.semSeloPelaResposta(k, M.respostasPadrao(k))],
  ['rotulosDasRespostas', (k) => M.rotulosDasRespostas(k, M.respostasPadrao(k))],
  ['perguntasDoGolpe', (k) => M.perguntasDoGolpe(k, [k])],
  ['extraDeTodoGolpe', (k) => M.extraDeTodoGolpe([k], M.respostasPadrao(k))],
  ['disputaNoAcerto', (k) => M.disputaNoAcerto(k)],
  ['rebatePertoDe', (k) => M.rebatePertoDe(k)],
  ['perfuranteDaMecanica', (k) => M.perfuranteDaMecanica(k, M.respostasPadrao(k))],
  ['perfuracaoDasRespostas', (k) => M.perfuracaoDasRespostas(k, M.respostasPadrao(k))],
  ['disputaNoUso', (k) => M.disputaNoUso(k)],
  ['reacaoAMaoDe', (k) => M.reacaoAMaoDe(k)],
  ['motivoDaRespostaVetada', (k) => M.motivoDaRespostaVetada(k, M.respostasPadrao(k), [k])],
  ['usosContamOAdicional', (k) => M.usosContamOAdicional(k)],
  ['limpezaDe', (k) => M.limpezaDe(k)],
  ['mantidaDe', (k) => M.mantidaDe(k)],
  ['gastaACarga', (k) => M.gastaACarga(k)],
  ['moverDoGolpe', (k) => M.moverDoGolpe(k, M.respostasPadrao(k))],
  ['corpoACorpoDe', (k) => M.corpoACorpoDe(k)],
  ['partesEmOrdem', (k) => M.partesEmOrdem(k)],
  ['sobeDeParte', (k) => M.sobeDeParte(k)],
  ['reageContraOverload', (k) => M.reageContraOverload(k)],
  ['reageContraSurpresa', (k) => M.reageContraSurpresa(k)],
  ['soOMestreReage', (k) => M.soOMestreReage(k)],
  ['itemQueATecnicaGasta', (k) => M.itemQueATecnicaGasta(k)],
  ['motivoDoSeloPedido', (k) => M.motivoDoSeloPedido(k, [[]], [[]])],
  ['custoPeloMaximo', (k) => M.custoPeloMaximo(k, { sp: 100, hp: 80 })],
  ['somaDasRespostas', (k) => M.somaDasRespostas(k, M.respostasPadrao(k))],
  ['vezesDaForma', (k) => M.vezesDaForma(k)],
  ['bateDoCartao', (k) => M.bateDoCartao(k)],
  ['bateDasRespostas', (k) => M.bateDasRespostas(k, M.respostasPadrao(k))],
  ['selosDasRespostas', (k) => M.selosDasRespostas(k, M.respostasPadrao(k))],
  ['marcaDoCartao', (k) => M.marcaDoCartao(k)],
  ['custoDaMarca', (k) => M.custoDaMarca(k, M.respostasPadrao(k))],
  ['custoDaPergunta', (k) => M.custoDaPergunta(k, M.respostasPadrao(k))],
  ['respostasDeMaisDano', (k) => M.respostasDeMaisDano(k, { sp: 100, hp: 100, balas: 3 }, 10)],
]

describe('corte de mecanicasAMao.ts: nada muda', () => {
  it('a fachada exporta os mesmos nomes, do mesmo tipo', () => {
    const superficie = Object.entries(M)
      .map(([k, v]) => `${k}:${typeof v}`)
      .sort()
    expect({ quantos: superficie.length, digital: digital(superficie.join(',')) }).toMatchInlineSnapshot(`
      {
        "digital": "6b6afcdd",
        "quantos": 99,
      }
    `)
  })

  it('cada linha da tabela devolve o mesmo pelas funções públicas', async () => {
    const chaves = await chavesDaTabela()
    const linhas = chaves.map((k) => [k, ...POR_CHAVE.map(([nome, f]) => `${nome}=${seguro(() => f(k))}`)].join('|'))
    const doDono = [
      seguro(() => M.resistesDoDono(chaves)),
      seguro(() => M.racaDoDono(chaves)),
      seguro(() => M.saidasTiradasDoDono(chaves)),
      seguro(() => M.saidasTiradasPeloAtacante(chaves)),
      seguro(() => M.fatorDaVelocidade(chaves)),
      seguro(() => M.golpesSaoOverload(chaves)),
      seguro(() => M.perdaNoFimDaVez(chaves)),
      seguro(() => M.imbuirSempreDoDono(chaves)),
      seguro(() => M.contaQuemOViuLutar(chaves)),
      seguro(() => M.perguntaAArma(chaves)),
      seguro(() => M.formaQueMarca(chaves)),
      seguro(() => M.avisoAoCairDe(chaves)),
      seguro(() => M.extraDeTodoGolpe(chaves, undefined)),
      seguro(() => M.somaCorpoACorpo(chaves, null, true)),
      seguro(() => M.somaNosFisicos(chaves, null, null)),
      seguro(() => M.bonusDasPassivas(chaves, () => null)),
    ]
    expect({ chaves: chaves.length, digital: digital([...linhas, ...doDono].join('\n')) }).toMatchInlineSnapshot(`
      {
        "chaves": 56,
        "digital": "4e0f3fb6",
      }
    `)
  })
})
