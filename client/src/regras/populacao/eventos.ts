/**
 * OS EVENTOS DA CIDADE (Cidade viva, parte 2, B8, 27/12/2026; a conta é a do protótipo aprovado, `docs/design/imersao/populacao/cidade.js`):
 * a Feira, a Festa e o Toque de recolher. Cada um só mexe no que já existe (quanta gente, o que ela faz, a % por hora, a fila das lojas e
 * onde cada morador está), por cima do que a zona diz, na hora de ler: nada disto é gravado na zona nem na sala, e desligar devolve tudo.
 *
 * - FEIRA: as zonas de Comércio enchem (+força%, com gente de fora da zona), fazem fila nas bancas, e as lojas da cena ganham fila.
 * - TOQUE DE RECOLHER: de Tarde e de Noite as salas das zonas ficam com no máximo a força, menos as Militares; cada morador vai para casa
 *   e as lojas fecham.
 * - FESTA: a zona escolhida enche com gente da cidade inteira, assiste, e de Tarde e de Noite tem pelo menos a força. Tem hora
 *   (`populacaoNaHora`): fora dela, não há festa nenhuma, nem a gente, nem o palco. Os enfeites moram em `enfeites/`.
 *
 * A ordem é a do protótipo (feira, recolher, festa): a festa vence o toque na zona dela. O INCÊNDIO do protótipo segue só no arquivo.
 * Decisão do Claude: no protótipo o toque valia só na rua; aqui toda área é uma Sala, então ele vale em todas as salas das zonas.
 *
 * O que cada evento faz com uma cena (as casas, as lojas, de que cidade ela é) mora em `eventosNaCena.ts`; as bancas, em
 * `bancasDaFeira.ts`. Segredo: nada daqui vai à jogadora. Ela recebe a gente à vista, pelo recorte de sempre. Puro.
 */
import type { Periodo } from '../../types/map'
import { type FazerDaGente, type GenteNaHora, PORCENTAGEM_MAXIMA_DA_HORA, QUANTIDADE_DO_NIVEL } from '../../types/mapa/genteDeFundo'
import { QUANTIDADE_MAXIMA_DA_AREA } from '../../types/mapa/vida'
import {
  BANCAS_DA_FEIRA, type Cidade, ENFEITES_DE_FABRICA, type EnfeitesDaFesta, EVENTOS_DA_CIDADE_PADRAO, type EventoDaCidade, type EventosDaCidade, LIMITES_DOS_ENFEITES, type PopulacaoDaCampanha,
  type UsoDaZona, type Zona,
} from '../../types/populacao'
import { EVENTOS_NA_CIDADE } from './chaveDosEventos'
import { FILA_MAX } from './loja/limites'
import { eZonaDasCasas } from './zonaDasCasas'

/** Os eventos que têm botão na aba, na ordem da tela. */
export const EVENTOS_DE_UM_BOTAO = ['feira', 'festa', 'recolher'] as const
export type EventoDeUmBotao = (typeof EVENTOS_DE_UM_BOTAO)[number]

/** Onde a feira acontece. */
export const USO_DA_FEIRA: UsoDaZona = 'comercio'
/** Quem não obedece ao toque: o Quartel do protótipo. */
export const USO_SEM_TOQUE: UsoDaZona = 'militar'

/** O evento ligado agora; `null` = desligado, nunca ligado ou com a chave desligada. */
export function eventoLigado(cidade: Pick<Cidade, 'eventos'> | null, nome: EventoDeUmBotao): EventoDaCidade | null {
  if (!EVENTOS_NA_CIDADE || cidade?.eventos === undefined) return null
  const evento = cidade.eventos[nome]
  return evento?.ligado === true ? evento : null
}

const naHora = new WeakMap<PopulacaoDaCampanha, Map<Periodo, PopulacaoDaCampanha>>()

/** A festa desta cidade tem hora marcada, e não é agora. */
const festaForaDeHora = (cidade: Cidade, periodo: Periodo): boolean => {
  const festa = cidade.eventos?.festa
  return festa?.ligado === true && festa.enfeites !== undefined && !festa.enfeites.horas.includes(periodo)
}

/** A campanha como ela é nesta hora: a festa fora da hora dela conta como desligada. Sem nenhuma assim, a MESMA campanha; se há, a mesma cópia. */
export function populacaoNaHora(populacao: PopulacaoDaCampanha, periodo: Periodo): PopulacaoDaCampanha {
  if (!populacao.cidades.some((c) => festaForaDeHora(c, periodo))) return populacao
  const porHora = naHora.get(populacao) ?? new Map<Periodo, PopulacaoDaCampanha>()
  naHora.set(populacao, porHora)
  const antes = porHora.get(periodo)
  if (antes !== undefined) return antes
  const cidades = populacao.cidades.map((c): Cidade => {
    const festa = c.eventos?.festa
    return festa === undefined || !festaForaDeHora(c, periodo) ? c : { ...c, eventos: { ...c.eventos, festa: { ...festa, ligado: false } } }
  })
  const agora = { ...populacao, cidades }
  porHora.set(periodo, agora)
  return agora
}

/** O toque vale de Tarde e de Noite. */
export const horaDoToque = (periodo: Periodo): boolean => periodo !== 'dia'

/** O que os eventos podem mudar numa área de gente. */
export interface GenteComEventos {
  readonly quantidade: number
  readonly fazer: FazerDaGente
  readonly porHora: Readonly<GenteNaHora>
}

/** A Tarde e a Noite por `muda`. A hora desligada vale 100% o dia todo, então ligá-la com 100 não muda o que se via. */
function naTardeENaNoite(hora: Readonly<GenteNaHora>, muda: (agora: number) => number): GenteNaHora {
  const { dia, tarde, noite } = hora.ligada ? hora : { dia: PORCENTAGEM_MAXIMA_DA_HORA, tarde: PORCENTAGEM_MAXIMA_DA_HORA, noite: PORCENTAGEM_MAXIMA_DA_HORA }
  return { ligada: true, dia, tarde: muda(tarde), noite: muda(noite) }
}

/** As zonas em que a festa pode ser: a lista de quem mora nas casas de um mapa não é lugar para ninguém se juntar. */
export const zonasDeFesta = ({ zonas }: Pick<Cidade, 'zonas'>): Zona[] => zonas.filter((z) => !eZonaDasCasas(z.id))

/**
 * Onde a festa é agora: a zona que o mestre escolheu; sem escolha, ou com a zona apagada, o Parque (a praça), senão o Comércio, senão a
 * primeira zona. `undefined` = a cidade não tem zona para ela. Resolvido na hora de ler: ligar a festa não grava onde.
 */
export function ondeDaFesta(cidade: Pick<Cidade, 'zonas' | 'eventos'>): string | undefined {
  const escolhida = cidade.eventos?.festa?.onde
  const zonas = zonasDeFesta(cidade)
  const zona = zonas.find((z) => z.id === escolhida) ?? zonas.find((z) => z.uso === 'parque') ?? zonas.find((z) => z.uso === 'comercio') ?? zonas[0]
  return zona?.id
}

/** O que os eventos precisam saber da cidade. */
export type CidadeDosEventos = Pick<Cidade, 'zonas' | 'eventos' | 'moradores'>

/** Os eventos ligados que pegam esta zona, na ordem em que valem. */
export function eventosDaZona(zona: Pick<Zona, 'id' | 'uso'>, cidade: CidadeDosEventos): { nome: EventoDeUmBotao; valor: number }[] {
  const feira = zona.uso === USO_DA_FEIRA ? eventoLigado(cidade, 'feira') : null
  const recolher = zona.uso === USO_SEM_TOQUE ? null : eventoLigado(cidade, 'recolher')
  const festa = eventoLigado(cidade, 'festa')
  return [
    ...(feira === null ? [] : [{ nome: 'feira' as const, valor: feira.valor }]),
    ...(recolher === null ? [] : [{ nome: 'recolher' as const, valor: recolher.valor }]),
    ...(festa === null || ondeDaFesta(cidade) !== zona.id ? [] : [{ nome: 'festa' as const, valor: festa.valor }]),
  ]
}

/** A gente da área com os eventos por cima do que a zona diz. Nenhum evento a pega: o MESMO objeto. */
export function comOsEventos(base: GenteComEventos, zona: Pick<Zona, 'id' | 'uso'>, cidade: CidadeDosEventos): GenteComEventos {
  let gente = base
  for (const { nome, valor } of eventosDaZona(zona, cidade)) {
    if (nome === 'feira') gente = { ...gente, quantidade: Math.min(QUANTIDADE_MAXIMA_DA_AREA, Math.round(gente.quantidade * (1 + valor / 100))), fazer: 'fila' }
    else if (nome === 'recolher') gente = { ...gente, porHora: naTardeENaNoite(gente.porHora, (agora) => Math.min(agora, valor)) }
    else gente = { quantidade: Math.max(gente.quantidade, QUANTIDADE_DO_NIVEL.cheia), fazer: 'assiste', porHora: naTardeENaNoite(gente.porHora, (agora) => Math.max(agora, valor)) }
  }
  return gente
}

/**
 * O teto da gente de uma zona (os `moradores` dela) com os eventos: a feira traz gente de fora, na mesma força; a festa junta a cidade
 * inteira. Sem isto o teto da zona pequena comeria a feira toda. Nenhum evento a pega: os moradores dela.
 */
export function moradoresComEventos(zona: Pick<Zona, 'id' | 'uso' | 'moradores'>, cidade: CidadeDosEventos): number {
  let teto = zona.moradores
  for (const { nome, valor } of eventosDaZona(zona, cidade)) {
    if (nome === 'feira') teto = Math.round(teto * (1 + valor / 100))
    else if (nome === 'festa') teto = Math.max(teto, cidade.moradores)
  }
  return teto
}

/** A fila que a feira dá a cada loja: a força toda enche a fila, a metade dá a metade; sempre alguém. */
export function filaDaFeira(valor: number): number {
  return Math.min(FILA_MAX, Math.max(1, Math.round((valor / EVENTOS_DA_CIDADE_PADRAO.feira.max) * FILA_MAX)))
}

/** Quantas bancas a feira põe em cada sala do Comércio agora; 0 = desligada, ou o mestre não quer nenhuma. */
export function bancasPorSala(cidade: Pick<Cidade, 'eventos'> | null): number {
  const feira = eventoLigado(cidade, 'feira')
  return feira === null ? 0 : (feira.bancas ?? BANCAS_DA_FEIRA.padrao)
}

/** O que muda num evento; ausente = fica. */
export interface MudancaDoEvento {
  ligado?: boolean
  /** A força, presa nos limites de `EVENTOS_DA_CIDADE_PADRAO`. */
  valor?: number
  /** Onde é a festa: o id da zona. */
  onde?: string
  /** Quantas bancas por sala na feira, preso em `BANCAS_DA_FEIRA`. */
  bancas?: number
  /** O que muda nos enfeites da festa, preso em `LIMITES_DOS_ENFEITES`. */
  enfeites?: Partial<EnfeitesDaFesta>
}

/** Os enfeites como a tela os mostra: os guardados ou, na festa de antes deles, os de fábrica com a chave desligada. */
export function enfeitesDaTela(festa: Pick<EventoDaCidade, 'enfeites'>): EnfeitesDaFesta {
  return festa.enfeites ?? { ...ENFEITES_DE_FABRICA, ligado: false }
}

/** Os enfeites que a festa põe no mapa; `null` = nenhum. */
export function enfeitesLigados(festa: EventoDaCidade | null): EnfeitesDaFesta | null {
  return festa?.enfeites?.ligado === true ? festa.enfeites : null
}

const inteiroAte = (valor: number, max: number, senao: number): number => (Number.isFinite(valor) ? Math.min(max, Math.max(0, Math.round(valor))) : senao)
const mesmosEnfeites = (a: EnfeitesDaFesta | undefined, b: EnfeitesDaFesta | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && JSON.stringify([a.ligado, a.horas, a.palco, a.musicos, a.roda, a.bandeirinhas, a.lanternas, a.cor, a.musica, a.limpa === true]) === JSON.stringify([b.ligado, b.horas, b.palco, b.musicos, b.roda, b.bandeirinhas, b.lanternas, b.cor, b.musica, b.limpa === true]))

/** Os enfeites depois da mudança. A festa que nasce agora ganha os de fábrica; a que já estava ligada sem eles só muda se o mestre mexer. */
function enfeitesMudados(antes: EventoDaCidade, ligou: boolean, mudanca: Partial<EnfeitesDaFesta> | undefined): EnfeitesDaFesta | undefined {
  if (mudanca === undefined) return antes.enfeites ?? (ligou ? { ...ENFEITES_DE_FABRICA } : undefined)
  const eram = enfeitesDaTela(antes)
  const quer = { ...eram, ...mudanca }
  const { varais, musicos } = LIMITES_DOS_ENFEITES
  const horas = ENFEITES_DE_FABRICA.horas.filter((h) => quer.horas.includes(h))
  return {
    ...quer,
    // Festa em hora nenhuma é a festa desligada: a última hora não sai.
    horas: horas.length === 0 ? eram.horas : horas,
    musicos: inteiroAte(quer.musicos, musicos, eram.musicos),
    bandeirinhas: inteiroAte(quer.bandeirinhas, varais, eram.bandeirinhas),
    lanternas: inteiroAte(quer.lanternas, varais, eram.lanternas),
  }
}

/** O evento como a tela o mostra: o guardado, ou desligado com a força de fábrica. */
export function eventoDaTela(cidade: Pick<Cidade, 'eventos'>, nome: EventoDeUmBotao): EventoDaCidade {
  return cidade.eventos?.[nome] ?? { ligado: false, valor: EVENTOS_DA_CIDADE_PADRAO[nome].valor }
}

/**
 * A cidade com o evento mudado; nada mudou = a MESMA cidade. O evento desligado que está como nasceu sai do arquivo: ligar e desligar devolve
 * a cidade de antes, campo por campo.
 */
export function comEventoMudado(cidade: Cidade, nome: EventoDeUmBotao, mudanca: MudancaDoEvento): Cidade {
  const antes = eventoDaTela(cidade, nome)
  const { valor: padrao, min, max } = EVENTOS_DA_CIDADE_PADRAO[nome]
  const pedido = mudanca.valor ?? antes.valor
  const valor = Number.isFinite(pedido) ? Math.min(max, Math.max(min, Math.round(pedido))) : antes.valor
  const ligado = mudanca.ligado ?? antes.ligado
  const onde = mudanca.onde ?? antes.onde
  const pedidas = nome === 'feira' ? (mudanca.bancas ?? antes.bancas ?? BANCAS_DA_FEIRA.padrao) : BANCAS_DA_FEIRA.padrao
  const presas = Number.isFinite(pedidas) ? Math.min(BANCAS_DA_FEIRA.max, Math.max(0, Math.round(pedidas))) : BANCAS_DA_FEIRA.padrao
  // As bancas de fábrica não vão ao arquivo: ausente já diz a mesma coisa.
  const bancas = presas === BANCAS_DA_FEIRA.padrao ? undefined : presas
  const enfeites = nome === 'festa' ? enfeitesMudados(antes, ligado && !antes.ligado, mudanca.enfeites) : undefined
  if (ligado === antes.ligado && valor === antes.valor && onde === antes.onde && bancas === antes.bancas && mesmosEnfeites(enfeites, antes.enfeites)) return cidade
  const { [nome]: _sai, ...outros }: EventosDaCidade = cidade.eventos ?? {}
  const comoNasceu = valor === padrao && onde === undefined && bancas === undefined && (enfeites === undefined || mesmosEnfeites(enfeites, ENFEITES_DE_FABRICA))
  const eventos: EventosDaCidade = !ligado && comoNasceu ? outros : { ...outros, [nome]: { ligado, valor, ...(onde === undefined ? {} : { onde }), ...(bancas === undefined ? {} : { bancas }), ...(enfeites === undefined ? {} : { enfeites }) } }
  const { eventos: _antigos, ...resto } = cidade
  return Object.keys(eventos).length === 0 ? resto : { ...resto, eventos }
}
