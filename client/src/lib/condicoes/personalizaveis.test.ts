import { describe, expect, it } from 'vitest'
import { avisosDe, frasePeca, textoDaFrase } from './frasesDaCondicao'
import { condicaoDaFabrica, condicaoDaFabricaDoSelo, condicaoDasFichasDoSelo, LISTA_DA_FABRICA, LISTA_DAS_FICHAS, type CondicaoDeFabrica } from './fabrica'
import foto from './fotoDeHoje.json'
import { lerAjusteDaCondicao, lerPecaDaCondicao } from './leitura'
import { PRAZO_PADRAO, type CondicaoMontada, type PecaDaCondicao } from './modelo'
import { traduzirCondicao, type PedidoDaCondicao } from './traducao'
import { ajusteEntre, aplicarAjuste, nomeDaVariacao } from './variacao'

/**
 * CONDIÇÕES PERSONALIZÁVEIS, E1 (docs/design/condicoes-personalizaveis/PLANO.md §4): os 3 testes da etapa.
 *  1. golden: as 36 de fábrica traduzem igual à foto de hoje (`fotoDeHoje.json`, gravada na main antes de mexer), e as
 *     6 das fichas (`LISTA_DAS_FICHAS`) fazem o mesmo que a tabela pelo nome fazia;
 *  2. variação: `aplicarAjuste(base, ajusteEntre(base, x))` = x, sem mudança dá `null`, e a base mudada numa seção
 *     não mexida muda a variação;
 *  3. a frase cita só o ligado.
 */

/** Os mesmos pedidos da foto (a foto os guarda; o teste confere que são estes). */
const PEDIDOS: PedidoDaCondicao[] = [{}, { pilhas: 2 }, { pilhas: 3, quemPos: { personagemId: 'p-quem-pos' } }, { turnos: 5, nome: 'Outro nome' }, { turnos: null }, { pilhas: 9 }]

function montada(condicao: CondicaoDeFabrica): CondicaoMontada {
  return { id: condicao.id, nome: condicao.nome, tipo: condicao.tipo, pecas: condicao.pecas, prazo: condicao.prazo, saidas: condicao.saidas }
}

function deFabrica(id: string): CondicaoMontada {
  const condicao = condicaoDaFabrica(id)
  if (condicao === null) throw new Error(`sem a de fábrica ${id}`)
  return montada(condicao)
}

/** A condição de uma peça só, para a frase e os avisos. */
function comPeca(peca: PecaDaCondicao): CondicaoMontada {
  return { id: 'cond_teste', nome: 'Teste', tipo: 'negativa', pecas: [peca], prazo: PRAZO_PADRAO, saidas: [] }
}

/** O que a tabela pelo nome fazia, tirado da tradução da das fichas (os mesmos campos do `ComportamentoDoSelo`). */
function efeitoDaFicha(ficha: CondicaoDeFabrica): Record<string, unknown> {
  const selo = traduzirCondicao(ficha)
  const regras = selo.regras
  const zera = regras?.ficaEm?.find((fica) => fica.v === 0)
  return {
    nome: ficha.nome,
    ...(regras?.curaDoDano === undefined ? {} : { curaDoDano: regras.curaDoDano }),
    ...(regras?.notas === undefined ? {} : { lembrete: regras.notas.join('; ') }),
    ...(selo.regra?.reageComDesvantagem === true ? { reageComDesvantagem: true } : {}),
    ...(zera === undefined ? {} : { zera: zera.alvo }),
    ...(selo.saiNoProximoGolpe === true ? { saiNoProximoGolpe: true } : {}),
  }
}

describe('E1 (1): a foto de hoje', () => {
  it('as 36 de fábrica traduzem igual à foto, em cada pedido', () => {
    expect(foto.pedidos).toEqual(PEDIDOS)
    expect(LISTA_DA_FABRICA).toHaveLength(36)
    expect(Object.keys(foto.traducoes)).toEqual(LISTA_DA_FABRICA.map((condicao) => condicao.id))
    for (const [id, esperadas] of Object.entries(foto.traducoes)) {
      const condicao = condicaoDaFabrica(id)
      expect(condicao, id).not.toBeNull()
      if (condicao === null) continue
      expect(
        PEDIDOS.map((pedido) => traduzirCondicao(condicao, pedido)),
        id,
      ).toEqual(esperadas)
    }
  })

  it('as 6 das fichas fazem o que a tabela pelo nome fazia, sem nada a mais, e a de fábrica não as acha', () => {
    expect(LISTA_DAS_FICHAS).toHaveLength(6)
    for (const [nome, esperado] of Object.entries(foto.dasFichas)) {
      const ficha = condicaoDasFichasDoSelo(nome)
      expect(ficha, nome).not.toBeNull()
      if (ficha === null) continue
      const { sinal: _sinal, ...efeito } = esperado
      expect(efeitoDaFicha(ficha), nome).toEqual(efeito)
      expect(condicaoDaFabricaDoSelo(nome), nome).toBeNull()
      const selo = traduzirCondicao(ficha)
      // Nenhum efeito escondido: o selo só leva o que a tabela fazia (mais o tipo, o "se ganhar de novo" e a regra da Redoma).
      expect(Object.keys(selo).filter((chave) => !['nome', 'turnos', 'saiNoProximoGolpe', 'regra', 'regras'].includes(chave)), nome).toEqual([])
      expect(Object.keys(selo.regras ?? {}).filter((chave) => !['condId', 'tipo', 'deNovo', 'curaDoDano', 'notas', 'ficaEm', 'tiraComAjuda'].includes(chave)), nome).toEqual([])
    }
  })
})

describe('E1 (2): a variação', () => {
  it('aplicar o ajuste entre a base e a editada dá a editada; sem mudança, null; só as seções mexidas', () => {
    const base = deFabrica('envenenado')
    const editada: CondicaoMontada = {
      ...base,
      pecas: [{ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 5, conta: 'fixo', recurso: 'vida' }, { tipo: 'danoCura', curaV: -50 }],
      prazo: { modo: 'turnos', n: 3, deNovo: 'pilha', umAlvo: true },
      saidas: [],
    }
    const ajuste = ajusteEntre(base, editada, 'Punho Tóxico')
    expect(ajuste).toEqual({ rotulo: 'Punho Tóxico', pecas: editada.pecas, prazo: { teto: null, umAlvo: true }, saidas: [] })
    if (ajuste === null) return
    expect(aplicarAjuste(base, ajuste)).toEqual(editada)
    // O ajuste guardado (JSON, o `null` do campo que volta ao padrão junto) se lê igual.
    expect(lerAjusteDaCondicao(JSON.parse(JSON.stringify(ajuste)))).toEqual(ajuste)
    expect(nomeDaVariacao(base.nome, ajuste.rotulo)).toBe('Envenenado (Punho Tóxico)')

    expect(ajusteEntre(base, base, 'Punho Tóxico')).toBeNull()
    const mesmaEmOutraOrdem: CondicaoMontada = { ...base, prazo: { teto: 5, deNovo: 'pilha', n: 3, modo: 'turnos' } }
    expect(ajusteEntre(base, mesmaEmOutraOrdem, 'Punho Tóxico')).toBeNull()
  })

  it('a base que muda numa seção não mexida muda a variação junto', () => {
    const base = deFabrica('envenenado')
    const soSaidas = ajusteEntre(base, { ...base, saidas: [] }, 'Punho Tóxico')
    expect(soSaidas).toEqual({ rotulo: 'Punho Tóxico', saidas: [] })
    if (soSaidas === null) return
    const baseMudada: CondicaoMontada = { ...base, pecas: [{ tipo: 'vez', quando: 'comeco', faz: 'tira', v: 7, conta: 'fixo', recurso: 'vida' }], prazo: { modo: 'turnos', n: 4, deNovo: 'renova' } }
    expect(aplicarAjuste(baseMudada, soSaidas)).toEqual({ ...baseMudada, saidas: [] })
  })
})

describe('E1 (3): a frase cita só o ligado', () => {
  it('Marca sem "Desvia", "Não desvia" só da Esquiva, Marca ×1 sem vantagem com aviso', () => {
    const marcaSemDesvia: PecaDaCondicao = { tipo: 'marca', mult: 2, quem: 'todos', sai: true, desvDesv: false }
    expect(textoDaFrase(frasePeca(marcaSemDesvia, comPeca(marcaSemDesvia)))).toBe('O próximo golpe nele dá 2× o dano; a marca sai com esse golpe.')
    const marcaComDesvia: PecaDaCondicao = { ...marcaSemDesvia, desvDesv: true }
    expect(textoDaFrase(frasePeca(marcaComDesvia, comPeca(marcaComDesvia)))).toContain('Desvia com desvantagem')

    const soDaEsquiva: PecaDaCondicao = { tipo: 'bloqueio', itens: { naoDesvia: true }, desviaTira: ['esquiva'] }
    const fraseDaEsquiva = textoDaFrase(frasePeca(soDaEsquiva, comPeca(soDaEsquiva)))
    expect(fraseDaEsquiva).toBe('Não pode usar a Esquiva.')
    expect(traduzirCondicao(comPeca(soDaEsquiva)).regras?.desviaTira).toEqual(['esquiva'])
    expect(lerPecaDaCondicao(soDaEsquiva)).toEqual(soDaEsquiva)
    // As duas reações são o de sempre: a leitura guarda o padrão como ausente, e a frase e o selo ficam os de hoje.
    const asDuas: PecaDaCondicao = { tipo: 'bloqueio', itens: { naoDesvia: true }, desviaTira: ['contra', 'esquiva'] }
    expect(lerPecaDaCondicao(asDuas)).toEqual({ tipo: 'bloqueio', itens: { naoDesvia: true } })
    expect(textoDaFrase(frasePeca(asDuas, comPeca(asDuas)))).toBe('Não pode desviar.')
    expect(traduzirCondicao(comPeca(asDuas)).regras?.desviaTira).toBeUndefined()

    const marcaVazia: PecaDaCondicao = { tipo: 'marca', mult: 1, quem: 'todos', sai: true, desvDesv: false }
    expect(lerPecaDaCondicao(marcaVazia)).toEqual(marcaVazia)
    const fraseVazia = textoDaFrase(frasePeca(marcaVazia, comPeca(marcaVazia)))
    expect(fraseVazia).not.toMatch(/×|vantagem|desvia/i)
    expect(avisosDe(comPeca(marcaVazia)).map((aviso) => aviso.texto)).toContain('Marca sem efeito: não multiplica o dano, não dá vantagem e não faz desviar com desvantagem.')
    expect(avisosDe(comPeca(marcaSemDesvia)).map((aviso) => aviso.texto).filter((texto) => texto.startsWith('Marca sem efeito'))).toEqual([])
  })
})
