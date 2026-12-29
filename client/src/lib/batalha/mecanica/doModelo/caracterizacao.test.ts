import { describe, expect, it } from 'vitest'
import { ficha, sistema } from '../../fichasDaFatiaB.testkit'
import { lerMecanica, type MecanicaV1 } from '../modelo'
import { FAMILIAS_DAS_PECAS, PECA_DE_PARTIDA, pecaNova, pecasParaGuardar } from '../pecas'
import { guardarMecanica, MODELOS_NOVOS, MODELOS_PRONTOS, mecanicaDoModelo, mecanicaDoModeloNovo, trocarUso } from '../modelos'
import { MODELOS_DE_ITEM, mecanicaDoModeloDeItem } from '../modelosDeItem'
import { MODELOS_DA_ARMA, mecanicaDoModeloDaArma } from '../modelosDaArma'
import { frasesDaReacao, frasesDasPecas, resumoDaMecanica, type FichaDaPrevia } from '../resumo'
import { acaoDasPecas, linhaDasPecas, multiplicadoresDasPecas, reacaoDasPecas, selosDasPecas, tempoDasPecas } from '../leitura'

/**
 * Caracterização da Fase 3 (partir pecas.ts, modelo.ts, resumo.ts e leitura.ts):
 * prende o que a leitura, o gravar, as frases e a linha do motor dão hoje para
 * todos os modelos prontos e para cada família de peça, mais as mensagens de
 * recusa de milhares de mecânicas tortas. Mover código entre arquivos não
 * pode mudar a digital. Se ela mudar, mudou regra: confira antes de aceitar.
 */

type Passo = string | number

const PROFUNDIDADE_MAX = 4

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

/** FNV-1a de 32 bits: a digital do texto, curta para caber no snapshot. */
function digital(texto: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function tentar(conta: () => unknown): string {
  try {
    return JSON.stringify(conta()) ?? 'undefined'
  } catch (erro) {
    return `ERRO ${erro instanceof Error ? erro.message : String(erro)}`
  }
}

function comTroca(valor: unknown, caminho: readonly Passo[], novo: (atual: unknown) => unknown): unknown {
  if (caminho.length === 0) return novo(valor)
  const [passo, ...resto] = caminho
  if (Array.isArray(valor) && typeof passo === 'number') return valor.map((item, indice) => (indice === passo ? comTroca(item, resto, novo) : item))
  if (ehRegistro(valor) && typeof passo === 'string') return { ...valor, [passo]: comTroca(valor[passo], resto, novo) }
  return valor
}

/** Os caminhos de todos os registros dentro do valor, até a profundidade máxima. */
function caminhosDosRegistros(valor: unknown, prefixo: readonly Passo[] = []): Passo[][] {
  if (prefixo.length > PROFUNDIDADE_MAX) return []
  if (Array.isArray(valor)) return valor.flatMap((item, indice) => caminhosDosRegistros(item, [...prefixo, indice]))
  if (!ehRegistro(valor)) return []
  return [[...prefixo], ...Object.keys(valor).flatMap((chave) => caminhosDosRegistros(valor[chave], [...prefixo, chave]))]
}

function registroNo(valor: unknown, caminho: readonly Passo[]): Record<string, unknown> | null {
  let atual = valor
  for (const passo of caminho) {
    if (Array.isArray(atual) && typeof passo === 'number') atual = atual[passo]
    else if (ehRegistro(atual) && typeof passo === 'string') atual = atual[passo]
    else return null
  }
  return ehRegistro(atual) ? atual : null
}

/** A mecânica guardada com uma chave torta de cada vez: estranha, nula, texto e número fora do teto. */
function tortas(guardada: unknown): unknown[] {
  const saida: unknown[] = []
  for (const caminho of caminhosDosRegistros(guardada)) {
    const registro = registroNo(guardada, caminho)
    if (registro === null) continue
    saida.push(comTroca(guardada, caminho, (atual) => (ehRegistro(atual) ? { ...atual, estranha: 1 } : atual)))
    for (const chave of Object.keys(registro)) {
      for (const torto of [null, 'x', 999_999, -1]) saida.push(comTroca(guardada, [...caminho, chave], () => torto))
    }
  }
  return saida
}

function mecanicasDosModelos(): MecanicaV1[] {
  return [
    ...MODELOS_PRONTOS.map((modelo) => mecanicaDoModelo(modelo.id, sistema)),
    ...MODELOS_NOVOS.map((modelo) => mecanicaDoModeloNovo(modelo.id, sistema)),
    ...MODELOS_DE_ITEM.map((modelo) => mecanicaDoModeloDeItem(modelo.id, sistema)),
    ...MODELOS_DA_ARMA.map((modelo) => mecanicaDoModeloDaArma(modelo.id, sistema)),
  ]
}

function mecanicasDasFamilias(bases: readonly MecanicaV1[]): MecanicaV1[] {
  return bases.flatMap((base) =>
    FAMILIAS_DAS_PECAS.flatMap((familia) => [
      { ...base, pecas: [pecaNova(familia)] },
      { ...base, pecas: [PECA_DE_PARTIDA[familia]] },
      { ...trocarUso(base, 'passiva'), pecas: [PECA_DE_PARTIDA[familia]] },
    ]),
  )
}

function saidasDaMecanica(mecanica: MecanicaV1, previa: FichaDaPrevia): string[] {
  const guardada: unknown = JSON.parse(tentar(() => guardarMecanica(mecanica)).replace(/^ERRO .*/, 'null'))
  const lida = lerMecanica(guardada)
  const saidas = [
    tentar(() => guardarMecanica(mecanica)),
    tentar(() => lida),
    tentar(() => pecasParaGuardar(mecanica.pecas ?? [])),
    tentar(() => resumoDaMecanica(mecanica)),
    tentar(() => resumoDaMecanica(mecanica, previa)),
    tentar(() => frasesDasPecas(mecanica, previa)),
    tentar(() => frasesDaReacao(mecanica, previa)),
  ]
  if (lida.tipo !== 'pecas') return saidas
  const lido = lida.mecanica
  return [
    ...saidas,
    tentar(() => linhaDasPecas('Teste', lido)),
    tentar(() => selosDasPecas(lido)),
    tentar(() => multiplicadoresDasPecas(lido)),
    tentar(() => reacaoDasPecas(lido)),
    tentar(() => tempoDasPecas(lido)),
    tentar(() => acaoDasPecas(lido)),
    ...tortas(guardada).map((torta) => tentar(() => lerMecanica(torta))),
  ]
}

describe('caracterização da mecânica montada (Fase 3)', () => {
  it('a leitura, o gravar, as frases e a linha dão o mesmo de antes', () => {
    const marinheiro = ficha('Marinheiro de Teste', { forca: 60, agilidade: 40, resistencia: 30 }, { hp: 500, sp: 100, escudo: 0 }, {})
    const previa: FichaDaPrevia = { personagem: marinheiro, sistema }
    const modelos = mecanicasDosModelos()
    const todas = [...modelos, ...mecanicasDasFamilias(MODELOS_PRONTOS.map((modelo) => mecanicaDoModelo(modelo.id, sistema)))]
    const saidas = todas.map((mecanica) => saidasDaMecanica(mecanica, previa))
    const recusas = saidas.flat().filter((saida) => saida.includes('"invalida"')).length
    expect({ mecanicas: todas.length, saidas: saidas.flat().length, recusas }).toMatchInlineSnapshot(`
      {
        "mecanicas": 1133,
        "recusas": 50507,
        "saidas": 66430,
      }
    `)
    expect(digital(saidas.map((uma) => uma.join('\n')).join('\n'))).toMatchInlineSnapshot(`"d9a511fa"`)
    // São mais de mil mecânicas com cada chave torta: com a máquina ocupada passa dos 5 s de fábrica.
  }, 30_000)
})
