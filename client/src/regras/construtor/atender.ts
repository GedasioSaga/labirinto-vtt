/**
 * O ATENDENTE DO CONSTRUTOR: guarda a cidade aberta entre um gesto e outro, para o segundo não pagar a leitura do mapa de novo. Cada
 * resposta é uma REVISÃO, e o pedido diz de qual ele parte: depois de um Ctrl+Z, ou de uma resposta que chegou tarde e ninguém usou, a mesa
 * volta sozinha até lá. Corre no worker da cidade e, sem ele, na página (`stores/construtor/fazerNoConstrutor.ts`).
 */
import type { MapData } from '../../types/map'
import type { Zona as ZonaDaPopulacao } from '../../types/populacao'
import { TETO_DE_CASAS } from '../cidade/encher'
import { AVISO_DO_TETO } from '../cidade/resultado'
import { continuarRuas } from './bairro'
import { crescer } from './casas'
import type { Cidade } from './cidade'
import { abrirDoMapa } from './combinar'
import { emDados, type DadosDaCidade } from './dados'
import type { EmComum } from './deHoje'
import type { GestoDoConstrutor } from './gestos'
import { copiarTudo, type CopiaComBairro } from './levar'
import type { GestoFeito } from './mesa'
import { chaoDosMoinhos } from './moinhoNoConstrutor'
import { fazerNoLugar } from './noLugar'
import { paraHoje } from './paraHoje'
import { ateOFim } from './prontas'
import { remendoDe, type Remendo } from './remendo'
import type { Escolhido } from './tipos'

export interface PedidoDoConstrutor {
  readonly numero: number
  readonly construtor: {
    /** O mapa em texto, quando a página não está em nenhuma revisão daqui. */
    readonly abre?: { readonly mapa: string; readonly zonas: readonly ZonaDaPopulacao[]; readonly revisao: number }
    /** Ausente = só abrir. */
    readonly faz?: {
      readonly gesto: GestoDoConstrutor
      /** A revisão que está na tela: o remendo é em cima dela. */
      readonly sobre: number
      /** A revisão de onde o gesto parte. No arrasto, a de quando ele começou: o segundo passo não soma ao primeiro. */
      readonly de: number
      readonly revisao: number
    }
  }
}

export interface RespostaDoConstrutor {
  readonly aberta?: { readonly revisao: number; readonly dados: DadosDaCidade }
  readonly fez:
    | { readonly como: 'abriu' | 'perdida' }
    | {
        readonly como: 'feito'
        readonly revisao: number
        readonly remendo: Remendo | null
        readonly ficou: readonly Escolhido[]
        /** Os registros relidos do mapa novo: o gesto mudou casas que não estavam na mesa. */
        readonly dados?: DadosDaCidade
        readonly aviso?: string
      }
    | { readonly como: 'recusado'; readonly frase: string; readonly onde: Escolhido | null }
}
export interface VoltaDoConstrutor {
  readonly numero: number
  readonly construtor: RespostaDoConstrutor
}

/**
 * O que o Construtor lê do que o mestre constrói, e tudo o que ele pode escrever: mudou um destes por fora, a cidade se relê. A ficha, o pino, a
 * poça e o que mais anda sozinho ficam de fora: valem como estavam na leitura, e o remendo nunca toca neles.
 */
export const LIDOS = ['id', 'width', 'height', 'grid', 'cidade', 'floor', 'aguas', 'walls', 'regions', 'props', 'stairs', 'drawings', 'lugares', 'trilhos', 'abismos', 'abismoPintado', 'penhascos', 'barranco', 'texturas', 'cavernas'] as const satisfies readonly (keyof MapData)[] // as const: a lista é fechada, e cada nome é um campo do mapa
const soOsLidos = (map: MapData): Readonly<Record<string, unknown>> => Object.fromEntries(LIDOS.map((campo) => [campo, map[campo]]))

interface Revisao {
  readonly map: MapData
  readonly em: EmComum
  readonly ultimo: GestoFeito | null
  /** Um passo do meio de um arrasto: nenhum Ctrl+Z volta nele. */
  readonly doMeio: boolean
}
/** Quantos Ctrl+Z para trás ainda se voltam sem reler o mapa. */
const REVISOES_GUARDADAS = 60
const CASAS_POR_VEZ = 500

const QUEBROU = 'O Construtor não conseguiu fazer isto. Nada mudou no mapa.'

export function criarAtendente(): (pedido: PedidoDoConstrutor) => VoltaDoConstrutor {
  let cidade: Cidade | null = null
  let prancheta: CopiaComBairro | null = null
  const revisoes = new Map<number, Revisao>()

  let zonas: readonly ZonaDaPopulacao[] = []

  function ler(map: MapData, revisao: number): DadosDaCidade {
    const aberto = ateOFim(abrirDoMapa(map, zonas))
    cidade = aberto.cidade
    // O que a leitura fez não é gesto dele.
    cidade.mesa.feitos = []
    cidade.mesa.desfeitos = []
    revisoes.clear()
    revisoes.set(revisao, { map, em: aberto, ultimo: null, doMeio: false })
    return emDados(cidade)
  }

  function abrir({ mapa, zonas: daPopulacao, revisao }: NonNullable<PedidoDoConstrutor['construtor']['abre']>): DadosDaCidade {
    zonas = daPopulacao
    return ler(JSON.parse(mapa) as MapData, revisao) // as MapData: o texto é o mapa que a página acabou de montar
  }

  /** Leva a mesa até uma revisão, para trás ou para a frente. */
  function irPara(c: Cidade, { ultimo }: Revisao): boolean {
    const { mesa } = c
    if (mesa.ultimoFeito === ultimo) return true
    if (ultimo !== null && mesa.desfeitos.includes(ultimo)) while (mesa.ultimoFeito !== ultimo) mesa.refazer()
    else if (ultimo === null || mesa.feitos.includes(ultimo)) while (mesa.ultimoFeito !== ultimo) mesa.desfazer()
    else return false
    c.atualizarLotes()
    return true
  }

  /** O arrasto acabou: dele só fica o último passo, que é o que está na tela. */
  function largarOMeio(daTela: number, revisao: Revisao): void {
    for (const [numero, { doMeio }] of revisoes) if (doMeio) revisoes.delete(numero)
    revisoes.set(daTela, { ...revisao, doMeio: false })
  }

  function fazer({ gesto, sobre, de, revisao }: NonNullable<PedidoDoConstrutor['construtor']['faz']>): RespostaDoConstrutor['fez'] {
    const [daTela, partida] = [revisoes.get(sobre), revisoes.get(de)]
    if (cidade === null || daTela === undefined || partida === undefined || !irPara(cidade, partida)) return { como: 'perdida' }
    const { mesa } = cidade
    const eram = mesa.t.casas.size
    cidade.rodas = chaoDosMoinhos(partida.map)
    const { feito, map, copia, aviso, releia } = fazerNoLugar(cidade, partida.map, gesto, prancheta)
    if (!feito.ok) return { como: 'recusado', frase: feito.frase, onde: feito.onde }
    const recado = aviso === undefined ? {} : { aviso }
    // O Ctrl+Z para antes daqui não acha a revisão, e a página pede a leitura de novo.
    if (releia === true) return { como: 'feito', revisao, dados: ler(map, revisao), remendo: remendoDe(soOsLidos(daTela.map), soOsLidos(map)), ficou: feito.valor, ...recado }
    if (gesto.tipo === 'copiar') {
      prancheta = copia ?? copiarTudo(cidade, gesto.selecao)
      // Para copiar a árvore do lugar, a mesa a pegou: ela volta para onde estava.
      irPara(cidade, partida)
    }
    const naMesa = mesa.ultimoFeito !== partida.ultimo
    if (!naMesa && map === partida.map) return { como: 'feito', revisao: sobre, remendo: null, ficou: feito.valor }
    if (naMesa) {
      continuarRuas(cidade)
      while (mesa.t.casas.size <= TETO_DE_CASAS && crescer(cidade, CASAS_POR_VEZ).length > 0);
      if (mesa.t.casas.size > Math.max(TETO_DE_CASAS, eram)) {
        irPara(cidade, partida)
        return { como: 'recusado', frase: AVISO_DO_TETO, onde: null }
      }
    }
    // Só o lugar mudou: nenhuma casa nem rua se refaz. O moinho novo gastou um número da cidade sem passar pela mesa.
    const volta = naMesa ? paraHoje(map, partida.em, cidade) : { ...partida.em, map, proximo: Math.max(mesa.proximo, map.cidade?.proximo ?? 1) }
    // A casa de cima da ponte e o portão ganharam número na conta: a próxima casa daqui começa depois deles.
    mesa.proximo = Math.max(mesa.proximo, volta.proximo)
    if (sobre === de) largarOMeio(sobre, daTela)
    revisoes.set(revisao, { map: volta.map, em: volta, ultimo: mesa.ultimoFeito, doMeio: sobre !== de })
    for (const velha of revisoes.keys()) {
      if (revisoes.size <= REVISOES_GUARDADAS) break
      // No arrasto comprido, a de onde ele partiu é a mais velha e a que mais falta faz.
      if (velha !== de && velha !== sobre) revisoes.delete(velha)
    }
    return { como: 'feito', revisao, remendo: remendoDe(soOsLidos(daTela.map), soOsLidos(volta.map)), ficou: feito.valor, ...recado }
  }

  return ({ numero, construtor: { abre, faz } }) => {
    let aberta: RespostaDoConstrutor['aberta']
    try {
      if (abre !== undefined) aberta = { revisao: abre.revisao, dados: abrir(abre) }
      return { numero, construtor: { aberta, fez: faz === undefined ? { como: 'abriu' } : fazer(faz) } }
    } catch (erro) {
      // Um erro solto derrubaria o worker, que é também o das outras ferramentas da cidade. A mesa pode ter parado no meio: ela se relê.
      cidade = null
      revisoes.clear()
      return { numero, construtor: { fez: { como: 'recusado', frase: `${QUEBROU} (${erro instanceof Error ? erro.message : String(erro)})`, onde: null } } }
    }
  }
}
