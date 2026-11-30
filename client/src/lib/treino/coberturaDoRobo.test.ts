/**
 * O REGISTRO DE COBERTURA DO ROBÔ (balanceador completo, docs/design/balanceador-completo/PLANO.md §4.2, B3): o que o tsc
 * não vê em `coberturaDoRobo.ts`. As listas que o app executa (as famílias das peças e o registro delas na tela, a
 * condição posta, os tipos do golpe, as famílias, os bloqueios e as saídas da condição, os selos com regra, os tipos do
 * item, as funções da store) têm linha cada uma, e nenhuma linha sobra; toda opção existe e liga alguma linha; todo
 * motivo diz algo; e o robô lê da tabela por que deixa uma técnica de fora.
 * Ambiente jsdom (o padrão): o registro das peças da tela traz os componentes React.
 */
import { describe, expect, it } from 'vitest'
import { REGISTRO_DAS_PECAS } from '../../components/batalha/editor/pecas/registro'
import { criarBatalhaStore } from '../../stores/batalhaFabrica'
import { tecnicasNoMenu, type TecnicaNoMenu } from '../batalha/acoes'
import { SELOS_COM_REGRA } from '../batalha/condicoes'
import { ESCOLHAS_DA_SAIDA } from '../batalha/condicoesNaVez'
import { COMO_MARCA } from '../batalha/marca'
import { TIPOS_QUE_BATEM, TIPOS_QUE_CAUSAM } from '../batalha/mecanica/modelo'
import { CHAVES_DA_INVOCACAO, CHAVES_DO_PEDIDO_DA_CONDICAO, FAMILIAS_DAS_PECAS } from '../batalha/mecanica/pecas'
import { BLOQUEIOS_DA_CONDICAO, FAMILIAS_DA_CONDICAO, TIPOS_DE_SAIDA } from '../condicoes/modelo'
import { TIPOS_DO_ITEM } from '../itens/modelo'
import type { Personagem } from '../personagem'
import { BOTOES_DO_AJUSTE } from './balanceadorComum'
import * as REGISTRO from './coberturaDoRobo'
import { PULOS_DO_ROBO, TABELAS_DA_COBERTURA, type Cobertura } from './coberturaDoRobo'
import { doisContraUm, SISTEMA_DO_TESTE, VINCENT, ze } from './fichasDeTreino.testkit'
import { criarMesaEmMemoria } from './mesaEmMemoria'
import { OPCOES_DE_HOJE } from './opcoesDoRobo'
import { motivoDoPulo } from './robo'

const ARQUIVO = 'lib/treino/coberturaDoRobo.ts'
/** O motivo de pular tem de dizer algo para a tela "O que ficou de fora" (B4): uma palavra só não diz. */
const MOTIVO_MIN = 12

function tabela(eixo: string): Readonly<Record<string, Cobertura>> {
  const achada = TABELAS_DA_COBERTURA[eixo]
  if (achada === undefined) throw new Error(`sem a tabela ${eixo} em ${ARQUIVO}`)
  return achada
}

/** O que falta e o que sobra entre a lista que o app executa e as linhas da tabela, com a frase que diz o que fazer. */
function diferencas(eixo: string, lista: readonly string[]): string[] {
  const linhas = Object.keys(tabela(eixo))
  const naLista = new Set(lista)
  return [
    ...lista.filter((chave) => !linhas.includes(chave)).map((chave) => `Peça nova ${eixo}.${chave} sem linha em ${ARQUIVO}: diga como o robô a usa ou por que pula.`),
    ...linhas.filter((chave) => !naLista.has(chave)).map((chave) => `A linha ${eixo}.${chave} de ${ARQUIVO} não existe mais no app: tire a linha.`),
  ]
}

/** A técnica da ficha como o menu a lê fora da luta (sem ação gasta, sem arma); ausente = erro do teste. */
function tecnicaDa(personagem: Personagem, cartaoId: string): TecnicaNoMenu {
  const achada = tecnicasNoMenu(personagem, SISTEMA_DO_TESTE, undefined, null, null).find((tecnica) => tecnica.cartao.id === cartaoId)
  if (achada === undefined) throw new Error(`sem a técnica ${cartaoId} na ficha ${personagem.nome}`)
  return achada
}

describe('o registro de cobertura do robô (B3)', () => {
  it('toda peça, condição, tipo, item e função da store que o app executa tem a linha dela, e nenhuma linha sobra', () => {
    const loja = criarBatalhaStore(criarMesaEmMemoria(SISTEMA_DO_TESTE, doisContraUm()), { rolarD20: () => 10, outraBatalhaLigada: () => false, treino: true })
    // B1: na store do treino as ações moram no protótipo do estado (`storeSemCopiarAsAcoes`, batalhaFabrica.ts).
    const estado = loja.getState()
    const acoesDaLoja = Object.entries({ ...(Object.getPrototypeOf(estado) as object), ...estado })
      .filter(([, valor]) => typeof valor === 'function')
      .map(([chave]) => chave)
    expect([
      ...diferencas('pecas', [...FAMILIAS_DAS_PECAS, 'acumulador']),
      ...diferencas('pecas', Object.keys(REGISTRO_DAS_PECAS)),
      ...diferencas('condicaoPosta', [...CHAVES_DO_PEDIDO_DA_CONDICAO, 'ajuste', 'propria']),
      ...diferencas('tiposDoGolpe', [...TIPOS_QUE_BATEM, ...TIPOS_QUE_CAUSAM]),
      ...diferencas('condicao', FAMILIAS_DA_CONDICAO),
      ...diferencas('bloqueios', BLOQUEIOS_DA_CONDICAO),
      ...diferencas('saidas', TIPOS_DE_SAIDA),
      ...diferencas('escolhasDaSaida', ESCOLHAS_DA_SAIDA),
      ...diferencas('selosComRegra', SELOS_COM_REGRA),
      ...diferencas('itens', TIPOS_DO_ITEM),
      ...diferencas('respostasDaMarca', COMO_MARCA),
      ...diferencas('invocacao', CHAVES_DA_INVOCACAO.filter((chave) => chave !== 'tipo')),
      ...diferencas('acoesDaLoja', acoesDaLoja),
      ...diferencas('botoesDoAchar', BOTOES_DO_AJUSTE),
    ]).toEqual([])
  })

  it('toda tabela COBERTURA_ do registro entra em TABELAS_DA_COBERTURA (a guarda dos motivos e das opções lê de lá)', () => {
    const nasTabelas = new Set<unknown>(Object.values(TABELAS_DA_COBERTURA))
    const fora = Object.entries(REGISTRO)
      .filter(([nome, valor]) => nome.startsWith('COBERTURA_') && !nasTabelas.has(valor))
      .map(([nome]) => nome)
    expect(fora).toEqual([])
  })

  it('toda opção existe e liga alguma linha, todo motivo diz algo, e o robô lê da tabela por que pula a técnica', () => {
    const opcoes = new Set(Object.keys(OPCOES_DE_HOJE))
    const usadas = new Set<string>()
    const tortas: string[] = []
    for (const [eixo, linhas] of Object.entries(TABELAS_DA_COBERTURA)) {
      for (const [chave, cobertura] of Object.entries(linhas)) {
        const opcao = cobertura.como === 'motor' ? undefined : (cobertura.opcao ?? undefined)
        if (opcao !== undefined) {
          usadas.add(opcao)
          if (!opcoes.has(opcao)) tortas.push(`${eixo}.${chave}: a opção ${opcao} não existe em OpcoesDoRobo`)
        }
        if (cobertura.como === 'pula' && cobertura.motivo.trim().length < MOTIVO_MIN) tortas.push(`${eixo}.${chave}: motivo curto "${cobertura.motivo}"`)
      }
    }
    for (const [pulo, motivo] of Object.entries(PULOS_DO_ROBO)) {
      if (motivo.trim().length < MOTIVO_MIN) tortas.push(`PULOS_DO_ROBO.${pulo}: motivo curto "${motivo}"`)
    }
    expect(tortas).toEqual([])
    expect([...opcoes].filter((opcao) => !usadas.has(opcao))).toEqual([])

    // O Corte Duplo do Zé (Força + 60, 30 SP) o robô usa; a passiva da marca fica com as passivas; as outras, o motivo da tabela.
    const zeDe60 = ze(60)
    const corte = tecnicaDa(zeDe60, 'tec_corte')
    expect(motivoDoPulo(corte, zeDe60, SISTEMA_DO_TESTE)).toBeNull()
    expect(motivoDoPulo(tecnicaDa(VINCENT, 'tec_olhar'), VINCENT, SISTEMA_DO_TESTE)).toBeNull()
    expect(motivoDoPulo({ ...corte, cartao: { ...corte.cartao, aMao: true } }, zeDe60, SISTEMA_DO_TESTE)).toBe(PULOS_DO_ROBO.aMao)
    expect(motivoDoPulo({ ...corte, acao: null }, zeDe60, SISTEMA_DO_TESTE)).toBe(PULOS_DO_ROBO.semAcao)
    expect(motivoDoPulo({ ...corte, dano: { tipo: 'naoEntende', texto: '1d6' } }, zeDe60, SISTEMA_DO_TESTE)).toBe(PULOS_DO_ROBO.danoIlegivel)
  })
})
