/**
 * O GESTO NO QUE NASCEU SOZINHO: o pincel que tira marca o lugar, o que devolve desmarca, e a árvore que o mestre pegou vira dele. As marcas
 * são do mapa (`regras/cidade/doLugar/`), a mesa é do Construtor, e daqui os dois saem no mesmo passo: um gesto, um Ctrl+Z. Puro.
 */
import type { MapData } from '../../types/map'
import type { Cidade as CidadeDaPopulacao } from '../../types/populacao'
import type { BlocoDoQuintal, CidadeDoMapa } from '../../types/mapa/cidade'
import type { GrupoDoLugar, TiradoDaCidade } from '../../types/mapa/tiradoDaCidade'
import { LADO_DO_BLOCO, lerBlocoDoQuintal, lugarDoBloco } from '../cidade/blocoDoQuintal'
import type { Ponto } from '../cidade/contas'
import { grupoDaPeca, PLANTAS_DO_LUGAR } from '../cidade/doLugar/grupos'
import { celulasDoGesto, codigoEm, comEmVolta, FICA, marcar, marcarAPeca, SEGUE, TIRADA, type ManchaDoLugar } from '../cidade/doLugar/marcas'
import { semPlantasNoChaoAberto } from '../cidade/doLugar/noCavado'
import { quintalQueSeVe } from '../cidade/doLugar/queSeVe'
import { tocou } from '../cidade/doLugar/tocou'
import { aguaEm } from '../cidade/mar/campo'
import { cenaDoMapa, comACidade, contaDoGesto } from '../cidade/noMapa'
import { marDaCosta } from '../cidade/obstaculos'
import { chaoPequeno, comOChaoDaMao, type FormaDoChao } from './chaoNaMao'
import type { Cidade } from './cidade'
import { fazer, naoDa, valorDe } from './fazer'
import { contornoDoTraco, fazerGesto, FORMA_PEQUENA, naMancha, type Ficou, type GestoDoConstrutor, type Onde } from './gestos'
import { fazerNaGente } from './gestosDaGente'
import { copiarTudo, type CopiaComBairro } from './levar'
import { Recusa } from './mesa'
import { fazerNoMoinho } from './moinhoNoConstrutor'
import { atenderNoMuro, type RespostaDoMuro } from './muroNaMao'
import { ehDoLugar, GRUPO_NO_LUGAR, plantasDoLugar } from './pegarDoLugar'
import type { Escolhido } from './tipos'

/** O gesto aconteceu na mesa, no mapa ou nos dois. `map` = o de onde ele partiu, já com o que é do lugar. */
export interface FeitoNoLugar {
  readonly feito: Ficou
  readonly map: MapData
  /** O que foi para a prancheta. */
  readonly copia?: CopiaComBairro
  /** Deu certo, com uma ressalva que ele precisa saber. */
  readonly aviso?: string
  /** As casas mudaram no mapa, e não na mesa: a cidade se relê de `map`. */
  readonly releia?: true
}

const NADA_A_DEVOLVER = 'Nada foi tirado aqui: não há o que devolver.'
const NA_CAVERNA_OU_NA_PINTURA = 'Aqui quem esconde as plantas é a caverna, ou a terra pintada: elas voltam quando você a apagar.'
const NADA_EM_VOLTA = 'Esta cidade já está assim.'
const SUMIU = 'Isto não está mais no mapa.'
const SEM_CHAO = 'Não há chão seu aqui para tirar.'
const JA_E_ASSIM = 'O chão aqui já é este.'
const [NA_AGUA, METADE_NA_AGUA] = ['Aqui é água, e o chão ficaria embaixo dela.', 'O pedaço que caiu na água ficou embaixo dela.']
/** Terra só se desenha na cidade com costa; nas outras, quem dá lugar ao chão é a beira da água. */
const comoAbrirTerra = (map: MapData): string => (marDaCosta(map) === undefined ? 'Para abrir terra ali, escolha a água e puxe a beira dela.' : 'Para criar terra ali, abra Água e muros e escolha Terra.')
const FEITO: Ficou = { ok: true, valor: [] }

// ---------------------------------------------------------------- o pincel

/** Que parte da copa o pincel precisa tocar para pegar a planta inteira. */
const DA_COPA = 0.35
/** O meio de cada planta destes grupos que a mancha toca. */
function tocadas(quintal: readonly BlocoDoQuintal[], mancha: ManchaDoLugar, grupos: ReadonlySet<GrupoDoLugar>): readonly Ponto[] {
  const [x0, y0, x1, y1] = mancha.caixa
  return quintal.flatMap((bloco) => {
    const [coluna, linha] = lugarDoBloco(bloco.id) ?? [0, 0]
    const [x, y] = [coluna * LADO_DO_BLOCO, linha * LADO_DO_BLOCO]
    if (x > x1 + LADO_DO_BLOCO || y > y1 + LADO_DO_BLOCO || x + LADO_DO_BLOCO * 2 < x0 || y + LADO_DO_BLOCO * 2 < y0) return []
    return lerBlocoDoQuintal(bloco).flatMap((p): readonly Ponto[] => {
      const grupo = grupoDaPeca(p)
      return grupo !== null && grupos.has(grupo) && tocou(p, mancha.dentro, DA_COPA) ? [[p.x, p.y]] : []
    })
  })
}

/** Marca o lugar todo da mancha, e não só as plantas de hoje: refazer o bairro não traz outra para ali. */
export function tirarNaMancha(cidade: CidadeDoMapa, mancha: ManchaDoLugar, grupos: readonly GrupoDoLugar[]): { readonly tirado: TiradoDaCidade | undefined; readonly quantas: number } {
  const pegas = tocadas(quintalQueSeVe(cidade), mancha, new Set(grupos))
  return { tirado: marcar(cidade.tirado, celulasDoGesto(mancha, pegas), grupos, TIRADA), quantas: pegas.length }
}
export function devolverNaMancha(cidade: CidadeDoMapa, mancha: ManchaDoLugar, grupos: readonly GrupoDoLugar[]): TiradoDaCidade | undefined {
  const celulas = celulasDoGesto(mancha, tocadas(cidade.quintal, mancha, new Set(grupos)))
  // Com as plantas em volta fora, devolver um pedaço é dizer que ali elas ficam.
  return marcar(cidade.tirado, celulas, grupos, cidade.tirado?.emVolta === undefined ? SEGUE : FICA)
}

/** Há planta aqui que ele não tirou, e que a caverna ou a pintura esconde? */
function escondidaPeloChao(map: MapData, tirado: TiradoDaCidade | undefined, mancha: ManchaDoLugar, grupos: readonly GrupoDoLugar[]): boolean {
  if (map.cidade === undefined) return false
  const cidade: CidadeDoMapa = { ...map.cidade, tirado }
  const [todas, quais] = [quintalQueSeVe(cidade), new Set(grupos)]
  const aVista = semPlantasNoChaoAberto(todas, map, cidade)
  return aVista !== todas && tocadas(aVista, mancha, quais).length < tocadas(todas, mancha, quais).length
}

// ---------------------------------------------------------------- o que ele pegou

type Troca = ReadonlyMap<number, number>
function comOsNumeros(g: GestoDoConstrutor, troca: Troca): GestoDoConstrutor {
  const novo = (id: number): number => troca.get(id) ?? id
  const nova = (selecao: readonly Escolhido[]): readonly Escolhido[] => selecao.map((s) => (s.tabela === 'plantas' ? { ...s, id: novo(s.id) } : s))
  if (g.tipo === 'mudarPlanta') return { ...g, id: novo(g.id) }
  return g.tipo === 'mover' || g.tipo === 'girar' || g.tipo === 'copiar' || g.tipo === 'apagar' ? { ...g, selecao: nova(g.selecao) } : g
}
const doLugarEm = (g: GestoDoConstrutor): readonly number[] =>
  (g.tipo === 'mudarPlanta' ? [g.id] : g.tipo === 'mover' || g.tipo === 'girar' || g.tipo === 'copiar' || g.tipo === 'apagar' ? g.selecao.flatMap(({ tabela, id }) => (tabela === 'plantas' ? [id] : [])) : []).filter(ehDoLugar)

/** Cada uma entra na mesa como dele, e o lugar de onde saiu fica marcado. Só dentro de um gesto. */
function adotar(c: Cidade, cidade: CidadeDoMapa, ids: readonly number[], naMesa: boolean): { readonly troca: Troca; readonly tirado: TiradoDaCidade | undefined } {
  const lugar = plantasDoLugar(cidade)
  const troca = new Map<number, number>()
  let { tirado } = cidade
  for (const id of new Set(ids)) {
    const planta = lugar.pega(id)
    if (planta === null) throw new Recusa(SUMIU)
    if (naMesa) troca.set(id, c.mesa.poe('plantas', { ...planta, id: 0, mao: true }).id)
    tirado = marcarAPeca(tirado, [planta.x, planta.y], GRUPO_NO_LUGAR[planta.grupo], TIRADA)
  }
  return { troca, tirado }
}

/** O gesto de sempre, com as peças do lugar já na mão dele. A que ele apaga nem entra na mesa: basta a marca. */
function comAsDoLugar(c: Cidade, map: MapData, cidade: CidadeDoMapa, g: GestoDoConstrutor, ids: readonly number[], prancheta: CopiaComBairro | null): FeitoNoLugar {
  let { tirado } = cidade
  let copia: CopiaComBairro | undefined
  const feito = fazer(c, 'Mexer no que nasceu aqui', null, (): readonly Escolhido[] => {
    const adotadas = adotar(c, cidade, ids, g.tipo !== 'apagar')
    tirado = adotadas.tirado
    if (g.tipo === 'apagar') {
      const resto = g.selecao.filter((s) => s.tabela !== 'plantas' || !ehDoLugar(s.id))
      return resto.length === 0 ? [] : valorDe(fazerGesto(c, { ...g, selecao: resto }, prancheta))
    }
    const novo = comOsNumeros(g, adotadas.troca)
    if (novo.tipo === 'copiar') copia = copiarTudo(c, novo.selecao)
    return valorDe(fazerGesto(c, novo, prancheta))
  })
  return copia === undefined ? { feito, map: feito.ok ? comTirado(map, tirado) : map } : { feito, map, copia }
}

// ---------------------------------------------------------------- o chão

function formaDoChao(onde: Onde, mancha: ManchaDoLugar): FormaDoChao {
  if (onde.como === 'pincel') return { mancha, pincel: onde }
  const contorno = onde.como === 'quarteirao' ? null : contornoDoTraco(onde)
  return contorno === null ? { mancha } : { mancha, contorno }
}
/** Com mais água que isto o chão não apareceria; com menos que o outro, é só a beira do pincel na praia. */
const [QUASE_TUDO, UM_POUCO] = [0.8, 0.15]
/** Em quantos lugares da mancha, de lado a lado, se pergunta se ali é água. */
const PERGUNTAS = 9
/** Que parte da mancha está dentro da água, de 0 a 1. */
function naAgua(c: Cidade, { caixa: [x0, y0, x1, y1], dentro }: ManchaDoLugar): number {
  const campo = c.campo()
  const em = (k: number, de: number, ate: number): number => de + ((k + 0.5) / PERGUNTAS) * (ate - de)
  const pontos = Array.from({ length: PERGUNTAS * PERGUNTAS }, (_, k): Ponto => [em(k % PERGUNTAS, x0, x1), em(Math.floor(k / PERGUNTAS), y0, y1)]).filter(([x, y]) => dentro(x, y))
  return pontos.length === 0 ? 0 : pontos.filter(([x, y]) => aguaEm(campo, x, y) > 0).length / pontos.length
}
/** As plantas ficam em cima do chão novo: também as que o campo plantaria ali. A que ele já tirou continua fora. */
function queFicam(tirado: TiradoDaCidade | undefined, mancha: ManchaDoLugar): TiradoDaCidade | undefined {
  if (tirado?.emVolta !== undefined) return tirado
  return PLANTAS_DO_LUGAR.reduce((marcas, grupo) => marcar(marcas, celulasDoGesto({ caixa: mancha.caixa, dentro: (x, y) => mancha.dentro(x, y) && codigoEm(tirado, grupo, x, y) === SEGUE }), [grupo], FICA), tirado)
}
/** O campo não planta em cima de terra: com a terra fora, ele volta a plantar naquele lugar. */
function comOCampoDeVolta(map: MapData, { caixa }: ManchaDoLugar): MapData {
  return map.cidade === undefined ? map : comACidade(map, contaDoGesto(cenaDoMapa(map), { tipo: 'arredoresMudaram', onde: caixa }))
}

function mexerNoChao(c: Cidade, map: MapData, g: Extract<GestoDoConstrutor, { readonly tipo: 'porChao' | 'tirarChao' }>): FeitoNoLugar {
  let depois = map
  let molhado = 0
  const feito = naMancha(c, g.onde, (mancha) => {
    const forma = formaDoChao(g.onde, mancha)
    if (chaoPequeno(forma)) return naoDa(FORMA_PEQUENA)
    if (g.tipo === 'porChao') molhado = naAgua(c, mancha)
    if (molhado > QUASE_TUDO) return naoDa(`${NA_AGUA} ${comoAbrirTerra(map)}`)
    const { floor, saiu } = comOChaoDaMao(map, forma, g.tipo === 'porChao' ? g.material : null)
    const comChao: MapData = floor === map.floor ? map : { ...map, floor }
    const { cidade } = map
    if (g.tipo === 'tirarChao') {
      if (comChao === map) return naoDa(SEM_CHAO)
      depois = comOCampoDeVolta(comTirado(comChao, cidade === undefined ? undefined : devolverNaMancha(cidade, saiu, PLANTAS_DO_LUGAR)), mancha)
      return FEITO
    }
    // As que ele plantou estão na mesa: saem por lá, no mesmo passo.
    const daMesa = g.plantas && fazerGesto(c, { tipo: 'arrancar', onde: g.onde, grupos: PLANTAS_DO_LUGAR }).ok
    depois = comTirado(comChao, cidade === undefined ? undefined : g.plantas ? tirarNaMancha(cidade, mancha, PLANTAS_DO_LUGAR).tirado : queFicam(cidade.tirado, mancha))
    return depois === map && !daMesa ? naoDa(JA_E_ASSIM) : FEITO
  })
  return { feito, map: feito.ok ? depois : map, ...(feito.ok && molhado > UM_POUCO ? { aviso: `${METADE_NA_AGUA} ${comoAbrirTerra(map)}` } : {}) }
}

// ---------------------------------------------------------------- o que vai no muro

/** A conta corre no muro de agora, e não no que a tela via quando ele clicou. A passagem é da rua: lá, só a porta sai ou volta. */
function mexerNoMuro(c: Cidade, map: MapData, { id, pedido }: Extract<GestoDoConstrutor, { readonly tipo: 'mexerNoMuro' }>): FeitoNoLugar {
  const muro = c.pega('muros', id)
  // Sem o muro, ou com ele trancado, quem recusa é o `mudarMuro`, com a frase de sempre.
  const resposta: RespostaDoMuro = muro === null || muro.trancada === true ? { partes: {} } : atenderNoMuro(map, muro, pedido)
  if ('frase' in resposta) return { feito: naoDa(resposta.frase), map }
  if ('partes' in resposta) return { feito: fazerGesto(c, { tipo: 'mudarMuro', id, partes: resposta.partes }), map }
  const walls = 'volta' in resposta ? [...map.walls, resposta.volta] : map.walls.filter((w) => w.id !== resposta.tiraPorta)
  return { feito: { ok: true, valor: [{ tabela: 'muros', id }] }, map: { ...map, walls } }
}

// ---------------------------------------------------------------- a porta

function comTirado(map: MapData, tirado: TiradoDaCidade | undefined): MapData {
  if (map.cidade === undefined || map.cidade.tirado === tirado) return map
  const { tirado: _antes, ...cidade } = map.cidade
  return { ...map, cidade: tirado === undefined ? cidade : { ...cidade, tirado } }
}

/** O que sai com o pincel, em que grupos; `null` = este gesto não tira planta do lugar. */
const gruposQueSaem = (g: GestoDoConstrutor): readonly GrupoDoLugar[] | null =>
  (g.tipo === 'arrancar' ? (g.grupos ?? PLANTAS_DO_LUGAR) : g.tipo === 'limparQuarteirao' && g.plantas ? PLANTAS_DO_LUGAR : null)

/** Todo gesto do Construtor passa por aqui. `map` = o mapa de onde ele parte; `cidades` = as da População, só para os de gente. */
export function fazerNoLugar(c: Cidade, map: MapData, g: GestoDoConstrutor, prancheta: CopiaComBairro | null, cidades: readonly CidadeDaPopulacao[] = []): FeitoNoLugar {
  const daGente = fazerNaGente(c, map, cidades, g)
  if (daGente !== null) return daGente
  const doMoinho = fazerNoMoinho(map, g, prancheta)
  if (doMoinho !== null) return doMoinho
  if (g.tipo === 'porChao' || g.tipo === 'tirarChao') return mexerNoChao(c, map, g)
  if (g.tipo === 'mexerNoMuro') return mexerNoMuro(c, map, g)
  const noMapa = map.cidade
  const tirado = noMapa?.tirado
  if (g.tipo === 'devolver') {
    let depois = tirado
    let escondida = false
    const feito = naMancha(c, g.onde, (mancha) => {
      const grupos = g.grupos ?? PLANTAS_DO_LUGAR
      if (noMapa !== undefined) depois = devolverNaMancha(noMapa, mancha, grupos)
      escondida = escondidaPeloChao(map, depois, mancha, grupos)
      return depois !== tirado ? FEITO : naoDa(escondida ? NA_CAVERNA_OU_NA_PINTURA : NADA_A_DEVOLVER)
    })
    return { feito, map: comTirado(map, depois), ...(feito.ok && escondida ? { aviso: NA_CAVERNA_OU_NA_PINTURA } : {}) }
  }
  if (g.tipo === 'plantasEmVolta') {
    const depois = comEmVolta(tirado, g.bairro ?? 'cidade', g.tira)
    const valor: readonly Escolhido[] = g.bairro === null ? [] : [{ tabela: 'zonas', id: g.bairro }]
    return noMapa === undefined || depois === tirado ? { feito: naoDa(NADA_EM_VOLTA), map } : { feito: { ok: true, valor }, map: comTirado(map, depois) }
  }
  if (noMapa === undefined) return { feito: fazerGesto(c, g, prancheta), map }
  const ids = doLugarEm(g)
  if (ids.length > 0) return comAsDoLugar(c, map, noMapa, g, ids, prancheta)
  const grupos = gruposQueSaem(g)
  if (grupos === null || !('onde' in g)) return { feito: fazerGesto(c, g, prancheta), map }
  let depois = tirado
  const feito = naMancha(c, g.onde, (mancha) => {
    const daMesa = fazerGesto(c, g, prancheta)
    const doLugar = tirarNaMancha(noMapa, mancha, grupos)
    if (!daMesa.ok && doLugar.quantas === 0) return daMesa
    depois = doLugar.tirado
    return daMesa.ok ? daMesa : FEITO
  })
  return { feito, map: comTirado(map, depois) }
}
