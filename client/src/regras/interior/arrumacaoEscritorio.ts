import type { TipoMobilia } from '../../types/map'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import { medidaNaParede } from './baseDaSala'
import type { GradeDaSala, Lado } from './gradeDaSala'
import { idDaPeca } from './grupoDoQuarto'
import type { VarianteDoInterior } from './modelos'
import {
  arrumarPelosFundos,
  bastaDeMoveis,
  chance,
  type Comodo,
  completar,
  emFileira,
  emVolta,
  embaralhar,
  type GrupoPosto,
  daVariante,
  medieval,
  medirOChao,
  meiosNasCasas,
  mesaDeQuemManda,
  mesaNaParede,
  mesaPrincipal,
  naParede,
  type NaParede,
  type Pedida,
  type PedidaDeCompletar,
  pecaDe,
  rodaDeMesa,
  salaDeBalcao,
  tapeteDoGrupo,
  tiposDa,
  umDe,
  VAZIO_BOM,
} from './pecasDoEscritorio'

/*
 * A ARRUMAÇÃO DO ESCRITÓRIO (22/12/2026, item 17): as disposições de `docs/design/referencias-casas/escritorio.md` §2,
 * com as regras EC-1 a EC-15 (§4):
 *   - `gabinete` (A e B): a mesa solta de frente para a sala, a cadeira ENTRE ela e a parede do fundo (EC-1), as visitas
 *     do outro lado (EC-3), a estante atrás ou ao lado (EC-4), o tapete debaixo do grupo (EC-9) e, na sala média para
 *     cima, um 2º grupo a 1 casa ou mais: a mesa do escrivão noutra parede (EC-6) ou a de conversa (EC-10); o fogo numa
 *     lateral no medieval (EC-11). É a da casa de contas, do mago e do detetive, cada um com as peças da variante;
 *   - `parede` (C): a mesa encostada com a cadeira na frente (EC-7), só na sala pequena;
 *   - `copistas`: o scriptorium, as escrivaninhas em duas fileiras desencontradas viradas para o mesmo lado;
 *   - `reparticao` (D): o balcão perto da porta com a passagem numa ponta, a espera do lado do público e as mesas atrás
 *     dele em fileira, com os arquivos no fundo.
 * A sala de guerra (E3) segue peça a peça: já fecha a régua inteira, e nenhuma referência a mostra.
 */

/** Acima disto a sala é um andar inteiro de mesas, que nenhuma referência mostra: vai peça a peça, com a repetição da sala grande. */
const CASAS_MAXIMAS = 120

type Disposicao = 'gabinete' | 'parede' | 'copistas' | 'reparticao'

/** O chão coberto por móvel, em centésimos (a régua pede 20; `escritorio.md` §6 mede de 20 a 42 peças por 100 casas). */
const OCUPACAO = { piso: 22, alvo: 28, teto: 40 }
/** EC-7: só na sala até isto a mesa pode ir encostada. */
const CASAS_DA_MESA_NA_PAREDE = 20
/** A sala média (o 2º grupo) e a grande (o 3º, e a mesa fora do meio). */
const CASAS_DO_SEGUNDO_GRUPO = 28
const CASAS_DO_TERCEIRO_GRUPO = 50
const LARGURA_FORA_DO_MEIO = 8
/** EC-11: o fogo a partir desta sala. */
const CASAS_DO_FOGO = 28
/** EC-1: da parede do fundo às costas da cadeira: com a estante atrás e a casa de passagem, ou só a cadeira. */
const RECUOS_COM_ESTANTE: readonly number[] = [0.98, 0.7, 0.12]
const RECUOS_SEM_ESTANTE: readonly number[] = [0.12, 0.45]
/** Com esta fundura a estante cabe atrás de quem senta. */
const FUNDURA_DA_ESTANTE_ATRAS = 6

function disposicao(v: VarianteDoInterior, casas: number, sorte: () => number): Disposicao | null {
  if (v.id === 'salaDeGuerra') return null
  if (v.id === 'scriptorium') return 'copistas'
  if (v.id === 'reparticao') return 'reparticao'
  if (v.id === 'base' && casas <= CASAS_DA_MESA_NA_PAREDE && sorte() < 0.35) return 'parede'
  return 'gabinete'
}

/** `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarEscritorio(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const casas = grade.dentro.reduce((n, d) => n + d, 0)
  if (casas > CASAS_MAXIMAS) return null
  const d = disposicao(variante, casas, sorte)
  if (d === null) return null
  return arrumarPelosFundos({ grade, variante, o, reservada, sorte, ocupacao: OCUPACAO, soOposto: d === 'reparticao', montar: MONTAR[d] })
}

const MONTAR: Readonly<Record<Disposicao, (a: Comodo) => boolean>> = { gabinete, parede: naParedeSo, copistas, reparticao: (a) => reparticao(a) }

/** EC-3: quem vem falar senta do outro lado: a banqueta do pobre, a cadeira do médio, a poltrona do rico. */
function visitas(a: Comodo): Pedida[] {
  const doCliente = tiposDa(a, 'cliente')[0]
  const tipo: TipoMobilia = doCliente ?? (a.padrao === 'pobre' ? (medieval(a) ? 'banqueta' : 'cadeira') : a.padrao === 'rico' && a.fundura >= 5 ? 'poltrona' : 'cadeira')
  const quantas = a.casas <= 16 || a.opcoes.quantidade === 'pouca' ? 1 : 2
  return Array.from({ length: quantas }, () => ({ peca: doCliente === undefined ? 'assentos' : 'cliente', tipo }))
}

/** Os meios da mesa ao longo do fundo: o lugar sorteado primeiro (o meio na sala estreita, um terço na larga). */
function aosDaMesa(a: Comodo, comprido: number): number[] {
  const { x1, x2 } = a.limite
  const largo = x2 - x1
  const alvo = a.largura >= LARGURA_FORA_DO_MEIO ? x1 + largo * (umDe(a, [0.32, 0.5, 0.68]) ?? 0.5) : (x1 + x2) / 2 + (a.s.sorte() - 0.5) * Math.max(0, largo - 3.4)
  const aos = meiosNasCasas(a, comprido, a.s.u1, a.s.u2).sort((p, q) => Math.abs(p - alvo) - Math.abs(q - alvo))
  // A vez seguinte no mesmo fundo começa por outro lugar.
  return [...aos.slice(a.vez), ...aos.slice(0, a.vez)]
}

const TAPETE_DA_RIQUEZA: Readonly<Record<string, readonly TipoMobilia[]>> = {
  medio: ['tapeteLiso', 'tapeteRedondo'],
  rico: ['tapete', 'tapeteRedondo'],
}

function comTapete(a: Comodo, g: GrupoPosto): void {
  if (!a.opcoes.enfeites) return
  for (const tipo of embaralhar(a, TAPETE_DA_RIQUEZA[a.padrao] ?? [])) if (tapeteDoGrupo(a, { peca: idDaPeca(a.variante, tipo, 'tapete'), tipo }, g) !== null) return
}

/** O peso de ficar atrás de quem senta, na parede do fundo (EC-4). */
const atrasDe = (ao: number): NaParede => ({ lados: ['norte'], noVazio: 0, nota: (_, x) => -Math.abs(x - ao) })

function gabinete(a: Comodo): boolean {
  const p = mesaPrincipal(a)
  if (p === null) return false
  const comEstanteAtras = a.fundura >= FUNDURA_DA_ESTANTE_ATRAS
  const g = mesaDeQuemManda(a, { ...p, visitas: visitas(a), recuos: comEstanteAtras ? RECUOS_COM_ESTANTE : RECUOS_SEM_ESTANTE, aos: aosDaMesa(a, medidaNaParede(a, p.mesa.tipo, 'norte').comprido) })
  if (g === null) return false
  // Na sala pequena o tapete vem por último: antes, ele tirava o lugar da peça de parede que divide a casa com ele.
  const tapeteAntes = a.casas > CASAS_DO_SEGUNDO_GRUPO
  if (tapeteAntes) comTapete(a, g)
  const ao = (g.mesa.x1 + g.mesa.x2) / 2
  const guardar = tiposDa(a, 'estante')[0] ?? tiposDa(a, 'estantes')[0] ?? tiposDa(a, 'livros')[0] ?? tiposDa(a, 'arquivo')[0] ?? 'estanteDeLivros'
  if (sobraNaParede(a)) naParede(a, pecaDe(a, guardar), atrasDe(ao))
  fogo(a)
  outrosGrupos(a)
  completar(a, [...daVariante(a, JA_POSTAS, g.mesa), ...deCompletar(a)])
  if (!tapeteAntes) comTapete(a, g)
  // As paredes acabaram e a sala ainda está vazia: mais um grupo.
  const m = medirOChao(a)
  if (m.vazio > VAZIO_BOM || m.ocupado * 100 < a.minimo) if (!conversa(a)) escrivao(a)
  return true
}

const sobraNaParede = (a: Comodo): boolean => a.casas > 12

/** EC-11: o fogo numa parede lateral, com a boca a 1 casa ou mais da cadeira. */
function fogo(a: Comodo): void {
  if (!medieval(a) || a.padrao === 'pobre' || a.casas < CASAS_DO_FOGO || !chance(a, 0.75)) return
  naParede(a, pecaDe(a, 'lareira'), { lados: LATERAIS, frente: 1, lado: 0.3 })
}
const LATERAIS: readonly Lado[] = ['oeste', 'leste']

/** O 2º e o 3º grupos da sala média e da grande: o escrivão numa parede e a mesa de conversa no vazio. */
function outrosGrupos(a: Comodo): void {
  if (a.casas < CASAS_DO_SEGUNDO_GRUPO) return
  const ordem = embaralhar(a, [escrivao, conversa])
  // A Muita enche com gente trabalhando, não só com móvel na parede; a Pouca fica com um grupo a mais e só.
  const quantos = a.opcoes.quantidade === 'pouca' ? 1 : a.casas >= CASAS_DO_TERCEIRO_GRUPO || a.opcoes.quantidade === 'cheia' ? 2 : 1
  let postos = 0
  for (const montar of ordem) if (postos < quantos && !(bastaDeMoveis(a) && postos > 0) && montar(a)) postos += 1
  if (a.opcoes.quantidade === 'cheia' && a.casas >= CASAS_DO_TERCEIRO_GRUPO) escrivao(a)
}

/** EC-6: a 2ª mesa, a de quem escreve, encostada noutra parede. */
function escrivao(a: Comodo): boolean {
  const tipo: TipoMobilia = medieval(a) ? 'escrivaninha' : 'mesaComComputador'
  const cadeira: TipoMobilia = medieval(a) ? (a.padrao === 'pobre' ? 'banqueta' : 'cadeira') : 'cadeiraGiratoria'
  const id = a.variante.pecas.some((x) => x.id === 'escriturarios') ? 'escriturarios' : a.variante.principal
  return mesaNaParede(a, { peca: id, tipo }, { peca: 'assentos', tipo: cadeira }) !== null
}

/** EC-10: a mesa de conversa com 2 a 4 assentos, no meio do vazio. */
function conversa(a: Comodo): boolean {
  const cadeira: TipoMobilia = a.padrao === 'pobre' ? (medieval(a) ? 'banqueta' : 'cadeira') : a.padrao === 'rico' && medieval(a) ? 'cadeiraDeEspaldarAlto' : 'cadeira'
  const mesa: TipoMobilia = a.padrao === 'pobre' ? 'mesa' : (umDe(a, ['mesaRedonda', 'mesa'] as const) ?? 'mesaRedonda')
  const quantos = a.opcoes.quantidade === 'pouca' ? 2 : a.casas >= CASAS_DO_TERCEIRO_GRUPO ? 4 : 3
  const g = rodaDeMesa(a, { mesa: pecaDe(a, mesa), assentos: (emPe) => emVolta({ peca: 'assentos', tipo: cadeira }, quantos, emPe, mesa === 'mesa') })
  if (g === null) return false
  if (medirOChao(a).vazio > VAZIO_BOM) comTapete(a, g)
  return true
}

/** As peças da variante que os grupos ou a estante já põem. */
const JA_POSTAS: ReadonlySet<string> = new Set(['cliente', 'escriturarios', 'mesaDeEstudo', 'mesaCentral', 'estante', 'estantes', 'livros'])
/** O que completa as paredes até o chão ficar coberto, na ordem de `escritorio.md` §3, pela época e pela riqueza. */
function deCompletar(a: Comodo): PedidaDeCompletar[] {
  const estante: TipoMobilia = 'estanteDeLivros'
  const lista: readonly TipoMobilia[] = medieval(a)
    ? a.padrao === 'pobre'
      ? [estante, 'bau', 'bancoCorrido', 'barril', 'quadroDeAvisos', 'armario', 'cestoDeVime']
      : a.padrao === 'rico'
        ? [estante, 'globoTerrestre', 'relogioDePe', 'candelabroDeChao', 'bau', 'armario', 'poltrona']
        : [estante, 'bau', 'candelabroDeChao', 'bancoCorrido', 'quadroDeAvisos', 'armario', 'cestoDeVime']
    : a.padrao === 'pobre'
      ? [estante, 'armarioDeFerro', 'lixeiraDePedal', 'bancoCorrido', 'armario', 'caixa', 'quadroDeAvisos']
      : a.padrao === 'rico'
        ? [estante, 'sofa', 'vaso', 'abajurDePe', 'armarioDeFerro', 'relogioDePe', 'poltrona']
        : [estante, 'armarioDeFerro', 'sofa', 'vaso', 'lixeiraDePedal', 'quadroDeAvisos', 'armario']
  const [primeira, ...resto] = lista
  // As duas primeiras são da riqueza; o resto muda de ordem com a semente.
  return [primeira, ...embaralhar(a, resto)].filter((t): t is TipoMobilia => t !== undefined).map((tipo) => ({ ...pecaDe(a, tipo), ...(DE_CANTO.has(tipo) ? { canto: true } : {}) }))
}
const DE_CANTO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['vaso', 'globoTerrestre', 'candelabroDeChao', 'relogioDePe', 'abajurDePe', 'cestoDeVime', 'barril', 'lixeiraDePedal', 'caixa'])

/** C: a sala pequena de quem só escreve: a mesa encostada, a cadeira na frente e a estante ao alcance. */
function naParedeSo(a: Comodo): boolean {
  const p = mesaPrincipal(a)
  if (p === null || mesaNaParede(a, p.mesa, p.cadeira) === null) return false
  completar(a, [...daVariante(a, JA_POSTAS), { ...pecaDe(a, 'estanteDeLivros'), precisa: true }, ...deCompletar(a)])
  return true
}

/** O scriptorium: as escrivaninhas em duas fileiras desencontradas, todas viradas para o fundo, e as estantes em volta. */
function copistas(a: Comodo): boolean {
  const p = mesaPrincipal(a)
  if (p === null) return false
  const querem = Math.max(2, Math.round(a.casas / (a.opcoes.quantidade === 'pouca' ? 15 : a.opcoes.quantidade === 'cheia' ? 9 : 11)))
  // A linha encostada no fundo tapa a parede: as estantes ficam nas laterais e na parede da porta.
  const postas = emFileira(a, p.mesa, p.cadeira, 'sul', querem, { ...a.limite, y1: a.limite.y1 + 0.9 })
  if (postas === 0) return false
  completar(a, [{ ...pecaDe(a, 'estanteDeLivros'), precisa: true }, ...daVariante(a, JA_POSTAS), { ...pecaDe(a, 'candelabroDeChao'), canto: true, precisa: true }, ...deCompletar(a)])
  return true
}

/** D: a repartição: o balcão, quem espera de um lado, quem trabalha do outro. */
const reparticao = (a: Comodo): boolean =>
  salaDeBalcao(a, {
    balcao: { peca: a.variante.principal, tipo: tiposDa(a, a.variante.principal)[0] ?? 'balcao' },
    mesa: { peca: 'mesas', tipo: 'mesaComComputador' },
    cadeira: { peca: 'assentos', tipo: 'cadeiraGiratoria' },
    quantasMesas: Math.max(1, Math.round(a.casas / (a.opcoes.quantidade === 'pouca' ? 20 : 13))),
    espera: { peca: 'espera', tipo: tiposDa(a, 'espera')[0] ?? 'cadeiraDePlastico' },
    arquivo: { peca: 'arquivos', tipo: tiposDa(a, 'arquivos')[0] ?? 'armarioDeFerro' },
    resto: [...daVariante(a, new Set(['espera', 'mesas'])), ...deCompletar(a)],
  })
