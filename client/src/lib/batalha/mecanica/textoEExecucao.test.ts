import { describe, expect, it } from 'vitest'
import { sistema } from '../fichasDaFatiaB.testkit'
import { mecanicaDoModelo } from './modelos'
import { REGRA_DE_PARTIDA, VERSAO_DA_MECANICA, type GolpeDaMecanica, type MecanicaV1, type TipoQueBate, type TipoQueCausa } from './modelo'
import { PECA_DE_PARTIDA, pecaNova } from './pecas'
import { fraseDaPeca, frasesDoGolpe } from './resumo'

/**
 * Condições personalizáveis, E4 (docs/design/condicoes-personalizaveis/PLANO.md, D3: o texto é o que executa): a frase
 * da condição posta sai do selo resultante. Nos 8 tipos que põem condição, na Marca, no Diminui e na forma, cada efeito
 * do selo aparece na frase e nenhum desligado aparece. Dados inventados.
 */

/** A técnica da versão 7 (a do "Só o que o tipo diz" e das escolhas novas das peças). */
const TECNICA: MecanicaV1 = { ...mecanicaDoModelo('golpe', sistema), versao: VERSAO_DA_MECANICA }

const SO_O_TIPO = 'só o que o tipo diz'

/** O que a condição de fábrica do tipo põe (sai com "Só o que o tipo diz") e o que o próprio tipo põe (fica nos dois). */
interface EsperadoDoTipo {
  daCondicao: readonly string[]
  doTipo: readonly string[]
}

const ESPERADO_QUE_BATE: Readonly<Record<Exclude<TipoQueBate, 'perfurante'>, EsperadoDoTipo>> = {
  impacto: { daCondicao: ['trava: perde a vez e não pode reagir'], doTipo: [] },
  cortante: { daCondicao: ['sai ao receber qualquer cura', 'soma uma pilha (até 3)'], doTipo: ['perde 10 de vida no começo de cada vez dele'] },
}

const ESPERADO_QUE_CAUSA: Readonly<Record<Exclude<TipoQueCausa, 'outro'>, EsperadoDoTipo>> = {
  queimadura: { daCondicao: ['sai pagando a ação simples', 'o prazo recomeça'], doTipo: ['perde 10 de vida no começo de cada vez dele'] },
  veneno: { daCondicao: ['teste de Resistência (CD 12)', 'soma uma pilha (até 5)'], doTipo: ['perde 10 de vida no começo de cada vez dele', 'recebe metade da cura'] },
  congelamento: { daCondicao: ['−10 de Velocidade', 'toma +50% de dano de Impacto', 'apaga Queimando', 'sai ao tomar dano de Fogo'], doTipo: ['reage com desvantagem', 'alcança 2 casas a menos'] },
  choque: { daCondicao: ['reage com desvantagem'], doTipo: ['perde 10 de SP no fim de cada vez dele'] },
  cegueira: { daCondicao: ['Percepção fica em 0'], doTipo: [] },
  enfraquecer: { daCondicao: ['causa −10% de dano'], doTipo: ['−20 de Força', '−10 de Dano'] },
}

/** Os 6 que causam e põem condição de fábrica (o "Outro" põe a do nome que o mestre escolhe). */
const QUE_CAUSAM_COM_CONDICAO: readonly Exclude<TipoQueCausa, 'outro'>[] = ['queimadura', 'veneno', 'congelamento', 'choque', 'cegueira', 'enfraquecer']

function fraseDoGolpe(golpe: GolpeDaMecanica): string {
  const frases = frasesDoGolpe({ ...TECNICA, golpe })
  expect(frases).toHaveLength(1)
  return frases[0] ?? ''
}

function confereOTipo(rotulo: string, comCondicao: string, soOTipo: string, esperado: EsperadoDoTipo): void {
  for (const parte of [...esperado.daCondicao, ...esperado.doTipo]) expect(comCondicao, `${rotulo}: ${parte}`).toContain(parte)
  expect(comCondicao, rotulo).not.toContain(SO_O_TIPO)
  for (const parte of esperado.daCondicao) expect(soOTipo, `${rotulo} só o tipo: ${parte}`).not.toContain(parte)
  for (const parte of esperado.doTipo) expect(soOTipo, `${rotulo} só o tipo: ${parte}`).toContain(parte)
  expect(soOTipo, rotulo).toContain(SO_O_TIPO)
}

describe('E4: o texto da condição posta é o selo resultante', () => {
  it('nos 8 tipos do golpe, na Marca, no Diminui e na forma, cada efeito ligado aparece e nenhum desligado aparece', () => {
    // Os tipos que batem, com a regra de partida e o "sempre que acertar".
    const impacto = { ...REGRA_DE_PARTIDA.impacto, quando: 'sempre' as const }
    confereOTipo('impacto', fraseDoGolpe({ bate: { tipo: 'impacto', regra: impacto } }), fraseDoGolpe({ bate: { tipo: 'impacto', regra: { ...impacto, soOQueOTipoDiz: true } } }), ESPERADO_QUE_BATE.impacto)
    const cortante = { ...REGRA_DE_PARTIDA.cortante, quando: 'sempre' as const }
    confereOTipo('cortante', fraseDoGolpe({ bate: { tipo: 'cortante', regra: cortante } }), fraseDoGolpe({ bate: { tipo: 'cortante', regra: { ...cortante, soOQueOTipoDiz: true } } }), ESPERADO_QUE_BATE.cortante)
    for (const tipo of QUE_CAUSAM_COM_CONDICAO) {
      const esperado = ESPERADO_QUE_CAUSA[tipo]
      const causa = (soOQueOTipoDiz: boolean): GolpeDaMecanica => ({ causa: [{ tipo, regra: { ...REGRA_DE_PARTIDA[tipo], quando: 'sempre', ...(soOQueOTipoDiz ? { soOQueOTipoDiz: true } : {}) } } as NonNullable<GolpeDaMecanica['causa']>[number]] }) // a regra de partida do MESMO `tipo` da chave: o mapeado do Record não liga a chave ao valor
      confereOTipo(tipo, fraseDoGolpe(causa(false)), fraseDoGolpe(causa(true)), esperado)
    }

    // A Marca: a peça nova (sem a caixa) não desvia com desvantagem; a de antes (sem a chave) segue o nome; o x1 dá o dano normal.
    const marcaNova = fraseDaPeca(pecaNova('marca'), TECNICA)
    expect(marcaNova).toContain('o próximo golpe do dono nela dá 2× o dano e a marca some')
    expect(marcaNova).not.toContain('desvia')
    expect(fraseDaPeca(PECA_DE_PARTIDA.marca, TECNICA)).toContain('enquanto marcado, desvia (Esquiva e Contra-ataque) com desvantagem')
    expect(fraseDaPeca({ ...PECA_DE_PARTIDA.marca, vezes: 1, desvDesv: false }, TECNICA)).toContain('nela dá o dano normal e a marca some.')

    // O Diminui: sem a regra de Lento, só o nome; com ela, o que o Lento faz; com o Congelado, o resto da condição (a queda da peça vence o −10).
    const diminuiNovo = fraseDaPeca(pecaNova('diminui'), TECNICA)
    expect(diminuiNovo).toContain('No alvo aparece como Lento, só o nome (sem a regra de Lento).')
    expect(diminuiNovo).not.toContain('só usa ação simples')
    expect(fraseDaPeca(PECA_DE_PARTIDA.diminui, TECNICA)).toContain('No alvo aparece como Lento (só usa ação simples).')
    const diminuiCongelado = fraseDaPeca({ ...PECA_DE_PARTIDA.diminui, nome: 'Congelado' }, TECNICA)
    for (const parte of ['reage com desvantagem', 'toma +50% de dano de Impacto', 'sai ao tomar dano de Fogo']) expect(diminuiCongelado).toContain(parte)
    for (const parte of ['−10 de Velocidade', 'se ganhar de novo']) expect(diminuiCongelado).not.toContain(parte)

    // A forma: a marca da peça Marca de partida (ou a do "jeito da marca") e a condição do fim, sem a frase fixa de antes.
    const forma = fraseDaPeca({ ...PECA_DE_PARTIDA.transformacao, marca: true }, TECNICA)
    expect(forma).toContain('cada ataque deixa Marcado no alvo (até 3 turnos); o próximo golpe do dono nela dá 2× o dano e a marca some')
    expect(forma).toContain('Quando acaba: Fadiga por 2 turnos (−10 de Agilidade).')
    expect(forma).not.toContain('o dobro')
    const formaDoJeito = fraseDaPeca({ ...PECA_DE_PARTIDA.transformacao, marca: true, marcaComo: { nome: 'Marcado', vezes: 3, quem: 'dono', some: true, turnos: 3, desvDesv: false }, fadigaCond: 'Congelado' }, TECNICA)
    expect(formaDoJeito).toContain('nela dá 3× o dano e a marca some')
    expect(formaDoJeito).not.toContain('desvia')
    expect(formaDoJeito).toContain('Quando acaba: Congelado por 2 turnos (reage com desvantagem; −10 de Velocidade; toma +50% de dano de Impacto; ao entrar, apaga Queimando; sai ao tomar dano de Fogo).')
    expect(fraseDaPeca({ ...PECA_DE_PARTIDA.transformacao, fadiga: false }, TECNICA)).not.toContain('Quando acaba')
  })
})
