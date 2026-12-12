import { describe, expect, it } from 'vitest'
import { ENCAIXE_DA_PECA_QUE_FALTA } from '../../deslizantes/deslizantes'
import { progressoInicial } from '../../motor'
import { puzzleDoModelo } from '../../padroes'
import { FORMAS_DO_FIO, GIROS_DO_FIO, LADO_DOS_FIOS_MAX, LADO_DOS_FIOS_MIN, PLACAS_DE_FABRICA } from '../../tipos'
import type { FiosDoPuzzle, PecaDeFio, Puzzle, QuemMexe } from '../../tipos'
import * as porta from '../fios'
import {
  buscarPares,
  comecoDosFios,
  comFusivelQueFalta,
  conferirCaminho,
  descricaoDoFusivelQueFalta,
  encaixeDoFusivelNoPuzzle,
  encaixeDoFusivelQueFalta,
  energiaDaPlaca,
  energiaDaVista,
  estadoDosPares,
  faltaNosFios,
  fiosCertos,
  fiosNaVista,
  fiosNoProgresso,
  fiosPadrao,
  fiosResolvidos,
  formaQueGira,
  fusivelForaDaVista,
  fusivelQueFalta,
  girarNaPlaca,
  girosAteResolver,
  idDoItemDoFusivelQueFalta,
  indicesQueGiram,
  ladoEntre,
  lampadasMaxDoLado,
  lerFios,
  lerPecasDeFio,
  ligarNaPlaca,
  nomeDaPlaca,
  nomeDoFusivelQueFalta,
  parLigado,
  paresDaPlaca,
  paresDaVista,
  paresMaxDoLado,
  pecasNoEstado,
  periodoDaForma,
  placaDosFios,
  placaSemFusivel,
  preverCaminho,
  preverGiro,
  saidasDaPeca,
  solucaoDosPares,
  terminaisSemPar,
  textoDaConferencia,
  textoDaPlaca,
  textoDosFios,
  todasAcesas,
  vistaResolvida,
} from '../fios'

/**
 * CARACTERIZAÇÃO dos fios e conexões (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md): prende, pela porta `fios.ts`, o que
 * cada função devolve hoje (a placa de fábrica e a gerada, o começo, a corrente,
 * os pares, a busca, o fusível que falta, a vista e os textos), para o corte do
 * arquivo em `doFios/` não mudar nada. A varredura das placas geradas vira um
 * resumo (FNV-1a do JSON), para o snapshot não ficar enorme.
 */

const LARA: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }

function puzzleCom(mudar: Partial<FiosDoPuzzle> = {}): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: { ...fiosPadrao(4242), ...mudar } }
}

function fiosDe(puzzle: Puzzle): FiosDoPuzzle {
  const fios = lerFios(puzzle.futuro)
  if (fios === null) throw new Error('o puzzle de teste não é de fios')
  return fios
}

function peca(forma: PecaDeFio['forma'], x: number, y: number, mudar: Partial<PecaDeFio> = {}, lado = 4): PecaDeFio {
  return { forma, casa: y * lado + x, giro: 0, fixa: !formaQueGira(forma), cor: 0, ...mudar }
}

/** FNV-1a de 32 bits, em hexa: o resumo da varredura. */
function resumo(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** A energia em objeto simples (o `Map` da corrente vira lista ordenada pela casa). */
function energiaSimples(energia: ReturnType<typeof energiaDaPlaca>) {
  return { ...energia, corrente: [...energia.corrente.entries()] }
}

function tudoDaPlaca(fios: FiosDoPuzzle) {
  const placa = placaDosFios(fios)
  const comeco = comecoDosFios(fios)
  return {
    placa,
    semFusivel: placaSemFusivel(fios),
    comeco,
    resolvidos: fiosResolvidos(fios),
    certoNoComeco: fiosCertos(comeco, fios),
    solucao: placa.modo === 'pares' ? solucaoDosPares(fios) : null,
    giros: placa.modo === 'girar' ? girosAteResolver(fios) : null,
    nome: nomeDaPlaca(fios),
    texto: textoDaPlaca(fios),
    conferencia: textoDaConferencia(fios),
    fusivel: fusivelQueFalta(fios),
    encaixe: encaixeDoFusivelQueFalta(fios),
    energia: placa.modo === 'girar' ? energiaSimples(energiaDaPlaca(placa.lado, placa.pecas, fios.cores)) : null,
    vista: fiosNaVista(fios, { fios: comeco }, comeco),
  }
}

describe('caracterização dos fios e conexões (antes do corte em doFios/)', () => {
  it('a porta exporta os mesmos nomes', () => {
    expect(Object.keys(porta).sort()).toMatchSnapshot()
  })

  it('as peças, as saídas e a grade', () => {
    const saidas = FORMAS_DO_FIO.map((forma) => [forma, formaQueGira(forma), periodoDaForma(forma), Array.from({ length: GIROS_DO_FIO + 2 }, (_, giro) => saidasDaPeca({ forma, giro: giro - 1 }))])
    const tetos = Array.from({ length: LADO_DOS_FIOS_MAX - LADO_DOS_FIOS_MIN + 1 }, (_, k) => [LADO_DOS_FIOS_MIN + k, lampadasMaxDoLado(LADO_DOS_FIOS_MIN + k), paresMaxDoLado(LADO_DOS_FIOS_MIN + k)])
    const lados = [ladoEntre(5, 1, 4), ladoEntre(5, 6, 4), ladoEntre(5, 9, 4), ladoEntre(5, 4, 4), ladoEntre(3, 4, 4), ladoEntre(0, 0, 4)]
    expect({ saidas, tetos, lados }).toMatchSnapshot()
  })

  it('a leitura do futuro (entrada hostil) e o padrão', () => {
    const lidos = [
      fiosPadrao(4242),
      fiosPadrao(1),
      lerFios(null),
      lerFios({ tipo: 'outro' }),
      lerFios({ tipo: 'fios' }),
      lerFios({ tipo: 'fios', desenho: 'montado', modo: 'pares', lado: 99, quantos: 'x', semente: -3, material: 'ouro', cores: 1, cobrir: false, pecaFora: 'sim' }),
      lerFios({ tipo: 'fios', desenho: 'gerado', modo: 'girar', lado: 6, quantos: 4, fontes: 2, semente: 77, embaralho: 9, material: 'ferro', cores: true, pecaFora: true }),
      lerFios({ tipo: 'fios', desenho: 'fabrica', fabrica: 'tomadas', modo: 'girar' }),
    ]
    const pecas = [
      lerPecasDeFio('nada', 4, 'girar'),
      lerPecasDeFio(
        [
          { forma: 'fonte', casa: 0, giro: 1, cor: 9 },
          { forma: 'reta', casa: 1, giro: 3, fixa: true },
          { forma: 'reta', casa: 1, giro: 2 },
          { forma: 'cruz', casa: 2, giro: 3 },
          { forma: 'terminal', casa: 3 },
          { forma: 'curva', casa: 16 },
          { forma: 'te', casa: 5, giro: 7 },
          'lixo',
        ],
        4,
        'girar',
      ),
      lerPecasDeFio(
        [
          { forma: 'terminal', casa: 0, cor: 1 },
          { forma: 'terminal', casa: 1, cor: 1 },
          { forma: 'terminal', casa: 2, cor: 1 },
          { forma: 'reta', casa: 3 },
          { forma: 'terminal', casa: 4, giro: 2, cor: 2 },
        ],
        4,
        'pares',
      ),
    ]
    expect({ lidos, pecas }).toMatchSnapshot()
  })

  it('toda placa de fábrica, com e sem o fusível que falta', () => {
    const placas = PLACAS_DE_FABRICA.flatMap((fabrica) => [false, true].map((pecaFora) => [fabrica, pecaFora, tudoDaPlaca({ ...fiosPadrao(777), desenho: 'fabrica', fabrica, cores: true, ...(pecaFora ? { pecaFora: true as const } : {}) })]))
    expect(placas).toMatchSnapshot()
  })

  it('a varredura das placas geradas (resumo)', () => {
    const resumos: string[] = []
    for (let lado = LADO_DOS_FIOS_MIN; lado <= LADO_DOS_FIOS_MAX; lado++) {
      for (let quantos = 1; quantos <= lampadasMaxDoLado(lado); quantos++) {
        for (const fontes of [1, 2, 3]) {
          for (const cores of [false, true]) {
            const fios: FiosDoPuzzle = { ...fiosPadrao(31 * lado + quantos), desenho: 'gerado', modo: 'girar', lado, quantos, fontes, semente: 31 * lado + quantos + fontes, cores, pecaFora: true }
            resumos.push(`girar ${lado} ${quantos} ${fontes} ${cores}: ${resumo(JSON.stringify(tudoDaPlaca(fios)))}`)
          }
        }
      }
      for (let quantos = 2; quantos <= paresMaxDoLado(lado); quantos++) {
        for (const cobrir of [false, true]) {
          const fios: FiosDoPuzzle = { ...fiosPadrao(17 * lado + quantos), desenho: 'gerado', modo: 'pares', lado, quantos, semente: 17 * lado + quantos, cobrir }
          resumos.push(`pares ${lado} ${quantos} ${cobrir}: ${resumo(JSON.stringify(tudoDaPlaca(fios)))}`)
        }
      }
    }
    expect(resumos).toMatchSnapshot()
  })

  it('a corrente: rede, cor, curto, pontas soltas', () => {
    const linha = [peca('fonte', 0, 1, { giro: 1 }), peca('reta', 1, 1, { giro: 1 }), peca('destino', 2, 1, { giro: 3, cor: 1 })]
    const curto = [peca('fonte', 0, 0, { giro: 1 }), peca('te', 1, 0, { giro: 1 }), peca('fonte', 2, 0, { giro: 3, cor: 1 }), peca('destino', 1, 1, { giro: 0 }), peca('cruz', 3, 3), peca('curva', 2, 2, { giro: 2 })]
    const casos = [
      energiaSimples(energiaDaPlaca(4, linha, false)),
      energiaSimples(energiaDaPlaca(4, linha, true)),
      energiaSimples(energiaDaPlaca(4, curto, true)),
      energiaSimples(energiaDaPlaca(4, curto, false)),
      energiaSimples(energiaDaPlaca(4, [peca('fonte', 1, 1, { giro: 2 }), peca('curva', 1, 2, { giro: 0 }), { ...peca('reta', 0, 0), casa: -1 }], false)),
      energiaSimples(energiaDaPlaca(4, [], false)),
    ]
    expect({ casos, acesas: [todasAcesas({ lampadas: [], acesas: [] }), todasAcesas({ lampadas: [1, 2], acesas: [1] }), todasAcesas({ lampadas: [2], acesas: [2] })] }).toMatchSnapshot()
  })

  it('os pares: a lista, os soltos, o estado, a conferência do fio e a busca', () => {
    const terminais = [peca('terminal', 0, 1), peca('terminal', 3, 1), peca('terminal', 1, 0, { cor: 1 }), peca('terminal', 1, 3, { cor: 1 }), peca('terminal', 3, 3, { cor: 4 })]
    const pares = paresDaPlaca(terminais)
    const semCruzar = [peca('terminal', 0, 0), peca('terminal', 0, 3), peca('terminal', 1, 0, { cor: 1 }), peca('terminal', 1, 3, { cor: 1 })]
    const conferidos = [
      conferirCaminho(4, pares, [[], []], 0, [4, 5, 6, 7]),
      conferirCaminho(4, pares, [[4, 5, 6, 7], []], 1, [1, 5, 9, 13]),
      conferirCaminho(4, pares, [[4, 5, 6, 7], []], 1, [1, 0, 4]),
      conferirCaminho(4, pares, [[], []], 1, [1, 9]),
      conferirCaminho(4, pares, [[], []], 1, [1]),
      conferirCaminho(4, pares, [[], []], 1, []),
      conferirCaminho(4, pares, [[], []], 5, [1, 5]),
      conferirCaminho(4, pares, [[], []], 0, [7, 6, 5, 4]),
      conferirCaminho(4, pares, [[], []], 0, [4, 5, 7]),
      conferirCaminho(4, pares, [[], []], 0, [4, 5, 4]),
      conferirCaminho(4, pares, [[], []], 0, [4, 8, 9, 10, 11, 7]),
      conferirCaminho(4, pares, [[], []], 0, [4, 5, 6, 7, 11]),
    ]
    const buscas = [
      buscarPares(4, pares, false),
      buscarPares(4, paresDaPlaca(semCruzar), true),
      buscarPares(4, paresDaPlaca(semCruzar), false),
      buscarPares(5, paresDaPlaca([peca('terminal', 0, 0, {}, 5), peca('terminal', 4, 4, {}, 5), peca('terminal', 4, 0, { cor: 2 }, 5), peca('terminal', 0, 4, { cor: 2 }, 5)]), true),
      buscarPares(4, [], true),
    ]
    expect({
      pares,
      soltos: terminaisSemPar(terminais),
      ligado: [parLigado({ cor: 0, a: 4, b: 7 }, [4, 5, 6, 7]), parLigado({ cor: 0, a: 4, b: 7 }, [7, 6, 5, 4]), parLigado({ cor: 0, a: 4, b: 7 }, [4, 5]), parLigado({ cor: 0, a: 4, b: 7 }, [4])],
      estados: [estadoDosPares(4, terminais, [[4, 5, 6, 7], [1, 0]], false), estadoDosPares(4, semCruzar, [[0, 4, 8, 12], [1, 5, 9, 13]], true), estadoDosPares(4, semCruzar, [[0, 4, 8, 12], [1, 5, 9, 13]], false)],
      conferidos,
      buscas,
    }).toMatchSnapshot()
  })

  it('o progresso: começo, guardado, girar e ligar no host, e a vista que a tela prevê', () => {
    const girar = fiosDe(puzzleCom({ fabrica: 'maquinas', cores: true }))
    const comeco = comecoDosFios(girar)
    const girado = girarNaPlaca(comeco, girar, 1, ((comeco.giros[1] ?? 0) + 1) % 4, LARA)
    const pares = fiosDe(puzzleCom({ fabrica: 'telefonista' }))
    const comecoDosPares = comecoDosFios(pares)
    const solucao = fiosResolvidos(pares)?.caminhos ?? []
    const ligado = ligarNaPlaca(comecoDosPares, pares, 0, (solucao[0] ?? []).slice(0, 3), LARA)
    const vistaGirar = fiosNaVista(girar, { fios: girado ?? comeco })
    const vistaPares = fiosNaVista(pares, { fios: ligado !== null && ligado !== 'ocupado' ? ligado : comecoDosPares })
    expect({
      girado,
      mesmoGiro: girado === null ? null : girarNaPlaca(girado, girar, 1, girado.giros[1] ?? 0, LARA),
      giroTorto: [girarNaPlaca(comeco, girar, 999, 0, LARA), girarNaPlaca(comeco, girar, 0, 4, LARA), girarNaPlaca(comecoDosPares, pares, 0, 1, LARA)],
      ligado,
      ligarTorto: [ligarNaPlaca(comecoDosPares, pares, 0, [999], LARA), ligarNaPlaca(comeco, girar, 0, [1, 2], LARA)],
      guardados: [
        fiosNoProgresso({}, girar),
        fiosNoProgresso({ fios: { giros: [9], caminhos: [], movimentos: 3, ultimas: [] } }, girar),
        fiosNoProgresso({ fios: { ...comeco, movimentos: 7, ultimas: [{ peca: 0, por: LARA }, { peca: 99, por: LARA }] } }, girar),
        fiosNoProgresso({ fios: { giros: [], caminhos: solucao, movimentos: 2, ultimas: [{ peca: 1, por: LARA }] } }, pares),
        fiosNoProgresso({ fios: { giros: [], caminhos: [solucao[0] ?? [], solucao[0] ?? []], movimentos: 2, ultimas: [] } }, pares),
      ],
      noEstado: pecasNoEstado(placaDosFios(girar), [3, 2, 1]),
      indices: indicesQueGiram(placaDosFios(girar).pecas),
      vistaGirar,
      vistaPares,
      previstos: [
        preverGiro(vistaGirar, 0, 2),
        preverGiro(vistaGirar, 999, 1),
        preverGiro(vistaGirar, 1, vistaGirar.pecas.find((p) => p.movel === 1)?.giro ?? 0) === vistaGirar,
        preverCaminho(vistaPares, 1, (solucao[1] ?? []).slice(0, 2)),
        preverCaminho(vistaPares, 0, (solucao[0] ?? []).slice(0, 3)) === vistaPares,
        preverCaminho(vistaPares, 1, [999]),
      ],
      resolvidas: [vistaResolvida(vistaGirar), vistaResolvida(vistaPares), vistaResolvida(fiosNaVista(pares, { fios: { giros: [], caminhos: solucao, movimentos: 0, ultimas: [] } }))],
      energia: energiaSimples(energiaDaVista(vistaGirar)),
      paresDaVista: paresDaVista(vistaPares),
    }).toMatchSnapshot()
  })

  it('o fusível que falta: o encaixe, a falta, a vista e os textos do mestre', () => {
    const puzzle = comFusivelQueFalta(puzzleCom({ fabrica: 'elevador', pecaFora: true, material: 'ferro' }))
    const fios = fiosDe(puzzle)
    const vazio = faltaNosFios(puzzle, fios, { encaixes: {} })
    const posto = faltaNosFios(puzzle, fios, { encaixes: { [ENCAIXE_DA_PECA_QUE_FALTA]: { a: null, b: null } } })
    const comeco = comecoDosFios(fios)
    const vistaVazia = fiosNaVista(fios, { fios: comeco }, comeco, vazio)
    const vistaPosta = fiosNaVista(fios, { fios: comeco }, comeco, posto)
    const resolvida = fiosResolvidos(fios)
    const semFusivel = puzzleCom({ fabrica: 'elevador' })
    const progresso = progressoInicial(puzzle)
    expect({
      encaixes: puzzle.encaixes,
      deNovo: comFusivelQueFalta(puzzle) === puzzle,
      tirado: comFusivelQueFalta({ ...puzzle, futuro: { ...fios, pecaFora: undefined } }).encaixes,
      noPuzzle: [encaixeDoFusivelNoPuzzle(puzzle, fios), encaixeDoFusivelNoPuzzle(semFusivel, fiosDe(semFusivel)), encaixeDoFusivelNoPuzzle({ encaixes: [] }, fios)],
      faltas: [vazio, posto, faltaNosFios(semFusivel, fiosDe(semFusivel), {}), faltaNosFios(puzzle, fios, {})],
      foraDaVista: [fusivelForaDaVista(vistaVazia), fusivelForaDaVista(vistaPosta), fusivelForaDaVista({})],
      energias: [energiaSimples(energiaDaVista(vistaVazia)), energiaSimples(energiaDaVista(vistaPosta))],
      certos: resolvida === null ? null : [fiosCertos(resolvida, fios, vazio), fiosCertos(resolvida, fios, posto), fiosCertos(resolvida, fios)],
      item: [idDoItemDoFusivelQueFalta(fios), nomeDoFusivelQueFalta(fios), descricaoDoFusivelQueFalta(fios), idDoItemDoFusivelQueFalta({ material: 'latao' }), nomeDoFusivelQueFalta({ material: 'latao' }), descricaoDoFusivelQueFalta({ material: 'latao' })],
      textos: [
        textoDosFios(fios, progresso),
        textoDosFios(fios, { ...progresso, encaixes: { [ENCAIXE_DA_PECA_QUE_FALTA]: { a: null, b: null } } }),
        textoDosFios(fios, { ...progresso, resolvido: { por: 'Lara', em: 1 } }),
        textoDosFios(fiosDe(semFusivel), progressoInicial(semFusivel)),
        textoDosFios(fiosDe(puzzleCom({ fabrica: 'tomadas' })), { fios: undefined, resolvido: null }),
        textoDosFios(fiosDe(puzzleCom({ fabrica: 'tomadas', cobrir: false })), { fios: undefined, resolvido: null }),
        textoDosFios(fiosDe(puzzleCom({ fabrica: 'tomadas' })), { fios: undefined, resolvido: { por: 'Lara', em: 1 } }),
      ],
    }).toMatchSnapshot()
  })

  it('a conferência do editor na placa montada', () => {
    const montada = (mudar: Partial<FiosDoPuzzle>) => ({ ...fiosPadrao(55), desenho: 'montado' as const, lado: 4, ...mudar })
    const textos = [
      montada({ modo: 'girar', pecas: [] }),
      montada({ modo: 'girar', pecas: [peca('fonte', 0, 1, { giro: 1 })] }),
      montada({ modo: 'girar', pecas: [peca('fonte', 0, 1, { giro: 1 }), peca('destino', 2, 1, { giro: 3 })] }),
      montada({ modo: 'girar', pecas: [peca('fonte', 0, 1, { giro: 1 }), peca('reta', 1, 1, { giro: 0 }), peca('destino', 2, 1, { giro: 3 })] }),
      montada({ modo: 'girar', pecas: [peca('fonte', 0, 1, { giro: 1 }), peca('reta', 1, 1, { giro: 1 }), peca('destino', 2, 1, { giro: 3 })] }),
      montada({ modo: 'girar', cores: true, pecas: [peca('fonte', 0, 0, { giro: 1 }), peca('te', 1, 0, { giro: 1 }), peca('fonte', 2, 0, { giro: 3, cor: 1 }), peca('destino', 1, 1, { giro: 0 })] }),
      montada({ modo: 'pares', pecas: [] }),
      montada({ modo: 'pares', pecas: [peca('terminal', 0, 0, { cor: 2 })] }),
      montada({ modo: 'pares', cobrir: false, pecas: [peca('terminal', 0, 1), peca('terminal', 3, 1), peca('terminal', 1, 0, { cor: 1 }), peca('terminal', 1, 3, { cor: 1 })] }),
      montada({ modo: 'pares', cobrir: true, pecas: [peca('terminal', 0, 0), peca('terminal', 0, 3), peca('terminal', 1, 0, { cor: 1 }), peca('terminal', 1, 3, { cor: 1 })] }),
      montada({ modo: 'pares', cobrir: false, pecas: [peca('terminal', 0, 0), peca('terminal', 3, 3)] }),
    ].map((fios) => [textoDaPlaca(fios), textoDaConferencia(fios), nomeDaPlaca(fios), fiosResolvidos(fios), placaDosFios({ ...fios, pecaFora: true }).fusivel ?? null])
    expect(textos).toMatchSnapshot()
  })
})
