import { describe, expect, it } from 'vitest'
import { pintarMovel, type DesenhoDoMovel } from '../../texturas/meioTermo/moveis'
import { G } from '../../texturas/meioTermo/moveis/contexto'
import { VOLTA_DO_HOLOFOTE } from '../../texturas/meioTermo/moveis/vapor/comando'
import type { TipoMobilia } from '../../types/map'
import { MATERIAIS_DA_PAREDE } from '../../texturas/paredes/catalogo'
import { urlDaAmostra, urlDoMaterial } from '../../texturas/paredes/materiais'
import { LUZ_DOS_OBJETOS } from '../luzDoFogo'
import { ROTULO_MOBILIA } from '../mobilia'
import { partesDaEscolha } from './doGrupoDoObjeto/grupoPorTipo'
import { IDS_DAS_MAQUINAS_A_VAPOR, IDS_DO_VAPOR } from './doMovelDaArteNova/ids'
import { acharObjetos, grupoDoObjeto, tituloDoGrupo } from './gruposDoObjeto'
import { TIPOS_DO_OBJETO } from './pecasNovas'
import { versoesDoMovel } from './versoes'

/**
 * O CÉU STEAMPUNK, 1º LOTE (29/12/2026): cada nome do pedido acha a peça, toda peça tem três versões ou mais, os grupos cabem no menu, e o cano
 * grosso encosta em qualquer outro sem emenda.
 */

/** Os nomes do pedido. Vários são de uma versão da peça, não o rótulo dela. */
const NA_BUSCA: readonly (readonly [string, TipoMobilia])[] = [
  ['caldeira grande', 'caldeiraDeFornalha'], ['caldeira', 'caldeiraAVapor'], ['motor a vapor', 'motorAVapor'], ['volante', 'motorAVapor'], ['biela', 'motorAVapor'],
  ['turbina', 'turbinaAVapor'], ['gerador', 'geradorDeCobre'], ['compressor', 'compressorDeAr'], ['prensa', 'prensaAVapor'], ['pistões', 'pistoesEmFila'],
  ['tanque', 'tanqueDeVapor'], ['torre de resfriamento', 'torreDeResfriamento'], ['chaminé', 'chamineIndustrial'], ['bomba', 'bombaDePistao'], ['fole', 'fole'],
  ['condensador', 'condensador'], ['painel de válvulas', 'painelDeValvulas'], ['manômetro', 'painelDeValvulas'], ['mesa de comando', 'mesaDeComando'], ['alavancas', 'mesaDeComando'],
  ['telégrafo de ordens', 'telegrafoDeOrdens'], ['bobina', 'bobinaDeCobre'], ['faísca', 'bobinaDeCobre'], ['para-raios', 'paraRaios'], ['holofote', 'holofoteGiratorio'],
  ['relógio grande', 'relogioDeEngrenagens'], ['guindaste', 'guindasteDeCorrente'], ['carrinho de carvão', 'carrinhoDeMina'], ['bancada de inventor', 'bancadaDeInventor'],
  ['autômato', 'automato'], ['elevador de grade', 'elevadorDeGrade'], ['ventilador de chão', 'ventiladorDeChao'], ['grelha de vapor', 'respiroBlindado'],
  ['engrenagem', 'engrenagem'], ['engrenagem de parede', 'engrenagemDeParede'], ['cano', 'cano'], ['cano grosso', 'canoGrosso'], ['registro', 'canoGrosso'], ['steampunk', 'canoGrosso'],
]
const AS_DE_ANTES: readonly TipoMobilia[] = ['engrenagem', 'cano', 'caldeiraAVapor', 'bombaDePistao', 'fole', 'painelDeValvulas', 'respiroBlindado', 'chamineIndustrial', 'automato']
/** O que o menu mostra bem numa parte só. */
const TETO_DO_GRUPO = 30

/** De que lados cada cano sai da casa. */
const SAI_POR: Readonly<Record<string, string>> = { reto: 'oeste leste', cotovelo: 'oeste sul', juncaoEmT: 'oeste leste sul', cruz: 'oeste leste norte sul', comValvula: 'oeste leste', comRegistro: 'oeste leste', juntaVazando: 'oeste leste', vazandoOleo: 'oeste leste', bocaAberta: 'oeste' }
/** O tubo tem 0,72 de casa: a faixa que se compara, do meio para cada lado, em px do desenho. */
const MEIA_FAIXA = 19

/** As cores do tubo na última linha de pixels antes da beira da casa, de um lado ao outro dele. */
function naBeira(versao: string, lado: string): number[] {
  const desenho: DesenhoDoMovel = { tipo: 'canoGrosso', lado: 'frente', materiais: [], casasW: 1, casasH: 1, semente: 7, ...(versao === 'reto' ? {} : { versao }) }
  const { limites, pixels } = pintarMovel(desenho, 1)
  const meia = G / 2
  const cores: number[] = []
  for (let v = -MEIA_FAIXA; v < MEIA_FAIXA; v += 1) {
    const [x, y] = lado === 'oeste' ? [-meia, v] : lado === 'leste' ? [meia - 1, v] : lado === 'norte' ? [v, -meia] : [v, meia - 1]
    const onde = (Math.round(y - limites.y0) * limites.W + Math.round(x - limites.x0)) * 4
    cores.push(...pixels.subarray(onde, onde + 4))
  }
  return cores
}
const diferenca = (a: readonly number[], b: readonly number[]): number => a.reduce((soma, v, i) => soma + Math.abs(v - b[i]), 0) / a.length

describe('o céu steampunk, 1º lote (29/12/2026)', () => {
  it('cada nome do pedido acha a peça, toda peça tem três versões ou mais, e os dois grupos do menu ficam em até 30', () => {
    const itens = TIPOS_DO_OBJETO.map((tipo) => ({ tipo, rotulo: ROTULO_MOBILIA[tipo], grupo: tituloDoGrupo(grupoDoObjeto(tipo)) }))
    for (const [nome, tipo] of NA_BUSCA) expect.soft(acharObjetos(itens, nome).map((item) => item.tipo), nome).toContain(tipo)
    for (const tipo of [...IDS_DO_VAPOR, ...AS_DE_ANTES]) expect.soft(versoesDoMovel(tipo)?.opcoes.length ?? 0, tipo).toBeGreaterThanOrEqual(3)
    for (const tipo of IDS_DO_VAPOR) expect(grupoDoObjeto(tipo), tipo).toBe(IDS_DAS_MAQUINAS_A_VAPOR.some((id) => id === tipo) ? 'maquinasAVapor' : 'canosEEngrenagens')
    const partes = new Map(partesDaEscolha(TIPOS_DO_OBJETO).map((parte) => [parte.titulo, parte.tipos.length]))
    expect([partes.get('Máquinas a vapor'), partes.get('Canos e engrenagens')]).toEqual([30, 10])
    for (const titulo of ['Máquinas a vapor', 'Canos e engrenagens']) expect(partes.get(titulo) ?? Infinity).toBeLessThanOrEqual(TETO_DO_GRUPO)
    // As paredes, com imagem e amostra, na mesma posição de sempre: ela entra na semente das juntas. Depois delas, as seis com a pedra da caverna , as cinco do dieselpunk e as três da Marinha.
    const paredes = MATERIAIS_DA_PAREDE.slice(-22, -19).map(({ id }) => id)
    expect(paredes).toEqual(['ferro-com-friso', 'ferro-com-canos', 'vitral-de-engrenagem'])
    for (const id of paredes) expect([urlDoMaterial(id), urlDaAmostra(id)].every((url) => typeof url === 'string' && url.length > 0), id).toBe(true)
    // A cabeça desenhada e o facho de luz do holofote dão a volta no mesmo tempo.
    expect(LUZ_DOS_OBJETOS.holofoteGiratorio?.facho?.voltaEmSegundos).toBe(VOLTA_DO_HOLOFOTE)
  })

  it('o cano grosso encosta sem emenda: na beira da casa, toda versão e todo lado têm as mesmas cores do reto', () => {
    const doReto = naBeira('reto', 'oeste')
    expect(doReto.filter((_, i) => i % 4 === 3).every((alfa) => alfa === 255), 'o tubo vai inteiro até a beira').toBe(true)
    expect(Object.keys(SAI_POR).sort()).toEqual((versoesDoMovel('canoGrosso')?.opcoes ?? []).map((opcao) => opcao.id).sort())
    const emendas = Object.entries(SAI_POR).flatMap(([versao, lados]) => lados.split(' ').map((lado) => [`${versao}, ${lado}`, diferenca(doReto, naBeira(versao, lado))] as const))
    expect(emendas.filter(([, quanto]) => quanto > 6)).toEqual([])
    // O fim do tubo na boca aberta não é a beira: a conta de cima enxerga a diferença.
    expect(diferenca(doReto, naBeira('bocaAberta', 'leste'))).toBeGreaterThan(30)
  })
})
