// @vitest-environment node
/**
 * Transformações, etapa T2 (docs/design/transformacoes/PLANO.md): o editor da forma em 3 eixos. Os tipos do protótipo são
 * pontos de partida: o clique preenche os campos que a peça já tem (nenhum modo escondido), e o leitor aceita o resultado.
 * A frase do topo é a do quadro MECÂNICA, mais o que a forma libera e tranca na ficha.
 */
import { describe, expect, it } from 'vitest'
import { pecasDoCartao } from '../../../../lib/batalha/mecanica/leitura'
import { lerPecas, pecasParaGuardar, type PecaTransformacao } from '../../../../lib/batalha/mecanica/pecas'
import { formaMontada, kaelDragao, tecnica } from '../../../../lib/laboratorio/personas.testkit'
import { ABA_DAS_TECNICAS } from '../../../../lib/batalha/leituraDaFicha'
import { cartoesDaAba } from '../../../../lib/personagem'
import { comATecnicaTrancada } from './ligacoes'
import { paraLigarDe } from './paraLigarDaForma'
import { formaDoTipo, fraseDaForma, jeitoDaForma, tipoDaFormaAgora, TIPOS_DA_FORMA, type FormaNoEditor } from './tiposDaForma'

const KAEL = kaelDragao.ficha

/** A forma montada como o editor a abre (a peça dentro da mecânica). */
function formaNoEditor(nome: string, partes: Partial<PecaTransformacao>): FormaNoEditor & { id: string } {
  const cartao = formaMontada(nome, KAEL, partes)
  const mecanica = pecasDoCartao(cartao)
  const peca = mecanica?.pecas?.find((candidata) => candidata.tipo === 'transformacao')
  if (mecanica === null || peca?.tipo !== 'transformacao') throw new Error(`${nome} sem a peça`)
  return { peca, mecanica, id: cartao.id }
}

/** A peça passa pelo leitor e volta igual (o tipo não grava nada que a mecânica 15 recuse). */
function lidaDeVolta(peca: PecaTransformacao): unknown {
  const lidas = lerPecas(pecasParaGuardar([peca]))
  return lidas.ok ? lidas.pecas[0] : lidas.motivo
}

describe('T2: os tipos da forma preenchem os campos', () => {
  it('Despertar: liga sozinha com a vida abaixo de N% 1 vez por batalha, dura até desligar e não deixa desligar', () => {
    const { peca, mecanica } = formaDoTipo('despertar', formaNoEditor('Despertar', { dura: 3 }), 'Despertar')
    expect([peca.ligaSozinha?.quando, peca.ligaSozinha?.vezes, peca.dura, peca.travada, mecanica.limite.overload, mecanica.pecas?.[0] === peca, lidaDeVolta(peca)]).toEqual(['vidaAbaixo', 'umaPorBatalha', 0, true, undefined, true, peca])
  })

  it('Em níveis: põe o grupo (o nome da forma) e o "desce e cobra a Parte de baixo"; tira a Overload e o gatilho', () => {
    const despertar = formaDoTipo('despertar', formaNoEditor('Escamas', {}), 'Escamas')
    const { peca, mecanica } = formaDoTipo('niveis', despertar, 'Escamas')
    expect([peca.grupo, peca.semRecurso, peca.dura, peca.ligaSozinha, peca.travada, mecanica.limite.overload, lidaDeVolta(peca)]).toEqual(['Escamas', 'desceECobra', 0, undefined, undefined, undefined, peca])
  })

  it('Overload: a Overload no limite (1 por batalha, Livre, não erra), não erra, Fadiga no fim, 5 turnos se estava "até desligar"; tira o gatilho e a trava', () => {
    const despertar = formaDoTipo('despertar', formaNoEditor('Fúria', { grupo: 'Fera' }), 'Fúria')
    const overload = formaDoTipo('overload', despertar, 'Fúria')
    const { peca, mecanica } = overload
    const turnosDoDono = formaDoTipo('overload', formaNoEditor('Fúria', { dura: 2 }), 'Fúria').peca.dura
    // O uso vira Ativa (o "Ligar e manter" sai): na mecânica, a Ativa é o uso sem a chave (`trocarUso`).
    const mecanicaDaOverload = [mecanica.limite, mecanica.uso, mecanica.acao, mecanica.teste]
    const pecaDaOverload = [peca.naoErra, peca.fadiga, peca.dura, turnosDoDono, peca.ligaSozinha, peca.travada, peca.grupo]
    expect([mecanicaDaOverload, pecaDaOverload, jeitoDaForma(overload), tipoDaFormaAgora(overload), lidaDeVolta(peca)]).toEqual([
      [{ overload: true }, undefined, 'livre', { tipo: 'naoErra' }],
      [true, true, 5, 2, undefined, undefined, 'Fera'],
      'overload',
      'overload',
      peca,
    ])
  })

  it('Ligar e manter: tira a Overload, o grupo e a duração (fica até desligar), e o botão aceso é o dele', () => {
    const overload = formaDoTipo('overload', formaNoEditor('Fúria', { grupo: 'Fera' }), 'Fúria')
    const manter = formaDoTipo('manter', overload, 'Fúria')
    const { peca, mecanica } = manter
    expect([peca.grupo, peca.dura, peca.ligaSozinha, mecanica.limite.overload === true, mecanica.uso, tipoDaFormaAgora(manter), lidaDeVolta(peca)]).toEqual(['', 0, undefined, false, 'manter', 'manter', peca])
  })

  it('Por gatilho: liga sozinha ao ser atingido, sempre e sem pergunta, por 3 turnos (a forma estava "até desligar")', () => {
    const gatilho = formaDoTipo('gatilho', formaNoEditor('Pele de Pedra', { dura: 0 }), 'Pele de Pedra')
    const { peca } = gatilho
    expect([peca.ligaSozinha, peca.dura, peca.travada, tipoDaFormaAgora(gatilho), lidaDeVolta(peca)]).toEqual([{ quando: 'aoSerAtingido', n: 30, vezes: 'sempre', pergunta: false }, 3, undefined, 'gatilho', peca])
  })

  it('Troca no grupo: o grupo vira o nome da forma, dura até desligar e sem o "desce e cobra" dos níveis', () => {
    const niveis = formaDoTipo('niveis', formaNoEditor('Híbrida', { dura: 2 }), 'Híbrida')
    const grupo = formaDoTipo('grupo', niveis, 'Híbrida')
    const { peca } = grupo
    expect([peca.grupo, peca.dura, peca.semRecurso, tipoDaFormaAgora(grupo), lidaDeVolta(peca)]).toEqual(['Híbrida', 0, undefined, 'grupo', peca])
  })

  it('Descontrole: o robô controla e pode atacar aliados, por 3 turnos; os outros tipos tiram os dois campos', () => {
    const descontrole = formaDoTipo('descontrole', formaNoEditor('Fúria Cega', { dura: 0 }), 'Fúria Cega')
    const { peca } = descontrole
    const voltou = formaDoTipo('manter', descontrole, 'Fúria Cega').peca
    expect([peca.controle, peca.atacaAliados, peca.dura, tipoDaFormaAgora(descontrole), lidaDeVolta(peca), voltou.controle, voltou.atacaAliados]).toEqual(['robo', true, 3, 'descontrole', peca, undefined, undefined])
  })

  it('Carregada (pendência 20): acesa, põe "Para ligar: Concentração 2" que gasta ao ligar; trocar de tipo tira a Concentração', () => {
    const carregada = formaDoTipo('carregada', formaNoEditor('Modo Sábio', {}), 'Modo Sábio')
    const voltou = formaDoTipo('manter', carregada, 'Modo Sábio')
    const semMotivo = TIPOS_DA_FORMA.find((tipo) => tipo.tipo === 'carregada')?.motivo
    expect([semMotivo, paraLigarDe(carregada.requisitos), tipoDaFormaAgora(carregada), paraLigarDe(voltou.requisitos), tipoDaFormaAgora(voltou)]).toEqual([undefined, { tipo: 'concentracao', n: 2 }, 'carregada', { tipo: 'nada' }, 'manter'])
  })
})

describe('T2: a frase do topo do editor', () => {
  it('a Ignição montada diz "x1,2 de Agilidade" e o que tranca: "sem Controle do Fogo"', () => {
    const ignicao = formaNoEditor('Ignição', { mods: [{ atributo: 'agilidade', valor: 120, modo: 'multiplica' }], acoes: 1, grupo: 'Lunariano' })
    const controle = comATecnicaTrancada(tecnica('Controle do Fogo', KAEL, (golpe) => golpe), { id: ignicao.id, nome: 'Ignição' }, true)
    const personagem = { abas: { ...KAEL.abas, [ABA_DAS_TECNICAS]: [...cartoesDaAba(KAEL, ABA_DAS_TECNICAS), controle] } }
    const frase = fraseDaForma(ignicao.peca, ignicao.mecanica, { cartao: { id: ignicao.id, nome: 'Ignição' }, personagem }).join(' ')
    expect([frase.includes('x1,2 de Agilidade'), frase.includes('sem Controle do Fogo')]).toEqual([true, true])
  })
})
