import type { TipoMobilia } from '../../types/map'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { Ret } from './baseDaSala'
import { celaApertada, temOndeDeitar } from './celaApertada'
import type { GradeDaSala, Lado } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'
import type { Posta } from './pecasDoBanheiro'
import { marcar, voltarA } from './pecasDaAdega'
import {
  arrumarPelosFundos,
  chance,
  type Comodo,
  completar,
  daVariante,
  fixar,
  medieval,
  medirOChao,
  mesaNaParede,
  mesaPrincipal,
  type NaParede,
  naParede,
  pecaDe,
  type PedidaDeCompletar,
  tapeteDoGrupo,
  tiposDa,
  VAZIO_BOM,
} from './pecasDoEscritorio'

/*
 * A ARRUMAÇÃO DA CELA (22/12/2026, item 17): as disposições de `docs/design/referencias-casas/cela.md` §2, com as regras
 * CE-1 a CE-12 (§4):
 *   - `camas` (a base, X2 e X3): a cama com o lado comprido numa lateral e a cabeceira no fundo (CE-1), 1 por 4 casas ou
 *     mais (CE-2), uma de cada lado na cela larga; o vaso no fundo, ao lado da cabeceira, no moderno (CE-4), e o balde num
 *     canto longe da porta no medieval (CE-3); a mesinha na parede da frente da cama (CE-5) e o meio livre (CE-6);
 *   - `masmorra` (X1): os grilhões no fundo, a palha debaixo deles e o balde no canto;
 *   - `refem` (X5): a cama, a escrivaninha com a cadeira, o baú e o tapete de quem vale resgate (CE-12).
 * O xadrez coletivo (X4) segue peça a peça: já fecha a régua inteira. A cela pequena com as portas em paredes vizinhas, em
 * que nada disso acha lugar para a cama, é a de `celaApertada.ts`.
 */

/** Acima disto é um pavilhão: vai peça a peça, com a repetição da sala grande. */
const CASAS_MAXIMAS = 60

type Disposicao = 'camas' | 'masmorra' | 'refem'
const DA_VARIANTE: Readonly<Record<string, Disposicao>> = { base: 'camas', celaDaVila: 'camas', celaIndividual: 'camas', masmorra: 'masmorra', refemNobre: 'refem' }

/** O chão coberto, em centésimos (a régua pede de 15 a 65): a cela é nua, a do refém não. */
const OCUPACAO = { piso: 17, alvo: 26, teto: 42 }
const OCUPACAO_DO_REFEM = { piso: 24, alvo: 34, teto: 48 }

/** CE-2: uma cama por tantas casas, e o teto delas. */
const CASAS_POR_CAMA = 9
const CAMAS_NO_MAXIMO = 4
/** CE-3: o balde e a latrina longe da porta. */
const LATERAIS: readonly Lado[] = ['oeste', 'leste']
/** A partir disto a cela tem mais que a cama e o balde. */
const CELA_MEDIA = 12
const CELA_GRANDE = 20

/** `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarCela(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const casas = grade.dentro.reduce((n, d) => n + d, 0)
  const d = DA_VARIANTE[variante.id]
  if (d === undefined || casas > CASAS_MAXIMAS) return null
  const feita = arrumarPelosFundos({ grade, variante, o, reservada, sorte, ocupacao: d === 'refem' ? OCUPACAO_DO_REFEM : OCUPACAO, montar: MONTAR[d] })
  // Cela sem cama não é cela: quando ela não acha lugar, entra antes de tudo, a um palmo da casa da porta.
  return feita !== null && temOndeDeitar(feita.pecas) ? feita : (celaApertada(grade, variante, o, sorte) ?? feita)
}

const MONTAR: Readonly<Record<Disposicao, (a: Comodo) => boolean>> = { camas: (a) => camas(a), masmorra: (a) => masmorra(a), refem: (a) => refem(a) }

/** A cama deitada no desenho (o lado comprido ao longo das costas): vai com as costas na lateral, não no fundo. */
const DEITADAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['catreDeFerro'])

/** CE-1: a cama no canto do fundo, com o lado comprido na lateral `lado`; sem lugar lá, em qualquer ponto da lateral. */
function camaNoCanto(a: Comodo, peca: string, tipo: TipoMobilia, lado: Lado, outras: readonly Ret[]): Posta | null {
  const longe = { de: outras, ate: PASSAGEM_ENTRE_CAMAS }
  if (DEITADAS.has(tipo)) return naParede(a, { peca, tipo }, { lados: [lado], noVazio: 0, frente: 0.6, longe, nota: (_, ao) => -ao * 3 })
  return naParede(a, { peca, tipo }, { lados: ['norte'], noVazio: 0, frente: 0.5, longe, nota: (_, ao) => (lado === 'oeste' ? -ao : ao) * 3 })
}
/** CE-6: o corredor entre uma cama e a outra. */
const PASSAGEM_ENTRE_CAMAS = 0.75

/** As camas da cela, uma de cada lado primeiro; a primeira é firme. Vazio = não coube. */
function porCamas(a: Comodo, peca: string, tipo: TipoMobilia, quantas: number): Ret[] {
  const lados = a.s.sorte() < 0.5 ? LATERAIS : [...LATERAIS].reverse()
  const rs: Ret[] = []
  for (let k = 0; k < quantas; k += 1) {
    // A cela de 9 casas com a porta na ponta: a 1ª cama vai à parede em que couber, ainda de costas nela.
    const p = camaNoCanto(a, peca, tipo, lados[k % 2], rs) ?? camaNoCanto(a, peca, tipo, lados[(k + 1) % 2], rs) ?? (k === 0 ? naParede(a, { peca, tipo }, { noVazio: 0, frente: 0.3, nota: (lado) => (lado === a.daPorta ? -3 : 0) }) : null)
    if (p === null) break
    if (k === 0) fixar(a, p)
    rs.push(p.ret)
  }
  return rs
}

const quantasCamas = (a: Comodo): number => {
  const por = CASAS_POR_CAMA + (a.opcoes.quantidade === 'pouca' ? 4 : a.opcoes.quantidade === 'cheia' ? -2 : 0)
  return Math.min(CAMAS_NO_MAXIMO, Math.max(1, Math.round(a.casas / por)))
}

/** CE-3 e CE-4: o vaso ao lado da cabeceira, no fundo; o balde num canto, longe da porta. */
function porPrivada(a: Comodo): void {
  const longeDaPorta: NaParede = { noVazio: 0, nota: (lado) => (lado === a.daPorta ? -3 : lado === 'norte' ? 2 : 0) }
  const daVariante = tiposDa(a, 'latrina')[0] ?? tiposDa(a, 'vaso')[0]
  const tipo: TipoMobilia = daVariante ?? (medieval(a) ? 'baldeDeDejetos' : 'vasoComPiaDeAco')
  if (tipo === 'vasoComPiaDeAco') {
    if (naParede(a, pecaDe(a, tipo), { ...longeDaPorta, frente: 0.45 }) !== null) return
  }
  if (tipo === 'latrinaDeCela' && naParede(a, pecaDe(a, tipo), { ...longeDaPorta, canto: true }) !== null) return
  if (naParede(a, pecaDe(a, 'baldeDeDejetos'), { ...longeDaPorta, canto: true }) !== null) return
  // Sem canto livre, em qualquer pedaço de parede: a cela sem onde fazer as necessidades não é cela.
  naParede(a, pecaDe(a, 'baldeDeDejetos'), { ...longeDaPorta, frente: 0.1 })
}

/** Na de 9 casas a mesinha (é onde fica a caneca) entra sozinha, logo depois do vaso; quando ele tomou a única parede dela, os dois trocam de vez. */
function privadaEMesinha(a: Comodo): void {
  const antes = marcar(a)
  porPrivada(a)
  if (a.casas >= CELA_MEDIA) return
  const mesinha = (): Posta | null => naParede(a, pecaDe(a, 'mesinhaDeCela'), { noVazio: 0, frente: 0.4 })
  if (mesinha() !== null) return
  voltarA(a, antes)
  mesinha()
  porPrivada(a)
}

/** A cela de sempre: a cama, a privada, a mesinha na parede da frente dela e, na grande, o banco de pedra. */
function camas(a: Comodo): boolean {
  const tipo = tiposDa(a, a.variante.principal)[0]
  if (tipo === undefined) return false
  const rs = porCamas(a, a.variante.principal, tipo, a.variante.id === 'celaIndividual' && a.casas <= CELA_MEDIA ? 1 : quantasCamas(a))
  if (rs.length === 0) return false
  privadaEMesinha(a)
  // CE-7: a corrente ao alcance da cama.
  if (medieval(a)) naParede(a, pecaDe(a, 'corrente'), { noVazio: 0, junto: { de: rs, ate: 1 } })
  if (a.casas >= CELA_MEDIA) mesaNaParede(a, pecaDe(a, 'mesinhaDeCela'), { peca: 'assentos', tipo: medieval(a) || a.padrao === 'pobre' ? 'banqueta' : 'cadeiraDeFerro' }, { longe: 0 })
  completar(a, [...(a.casas >= CELA_MEDIA ? daVariante(a, new Set(['latrina', 'vaso', 'mesinha', 'balde', 'corrente'])) : []), ...deCompletar(a, rs)])
  raloNoMeio(a)
  return true
}

/** O que a cela ganha quando sobra parede: o banco chumbado, a trouxa de quem dorme, a palha de quem ficou sem cama. */
function deCompletar(a: Comodo, camasPostas: readonly Ret[]): PedidaDeCompletar[] {
  const banco: TipoMobilia = medieval(a) ? 'bancoDePedra' : 'bancoCorrido'
  const daCama: NaParede = { noVazio: 0, junto: { de: camasPostas, ate: 0.8 } }
  const grande = a.casas >= CELA_GRANDE
  return [
    ...(a.casas >= CELA_MEDIA ? [{ ...pecaDe(a, banco) }] : []),
    { ...pecaDe(a, 'trouxaDeRoupa'), ...daCama },
    ...(a.padrao === 'pobre' && medieval(a) ? [{ ...pecaDe(a, 'ossos'), canto: true }] : []),
    ...(grande ? [{ ...pecaDe(a, banco) }] : []),
    ...(a.padrao === 'rico' ? [{ ...pecaDe(a, medieval(a) ? 'bau' : 'estanteDeLivros') }] : []),
    ...(grande && !medieval(a) ? [{ ...pecaDe(a, 'bancoCorrido') }] : []),
  ]
}

/** A cela grande que ainda ficou com o meio vazio ganha o ralo no meio dele: é por onde se lava o chão. */
function raloNoMeio(a: Comodo): void {
  const { vazio, onde } = medirOChao(a)
  if (a.casas >= CELA_GRANDE && vazio > VAZIO_BOM) tapeteDoGrupo(a, pecaDe(a, 'raloDeMasmorra'), { cols: [], mesa: onde, caixa: onde })
}

/** X1: a masmorra: os grilhões no fundo, a palha debaixo deles, o balde no canto e os restos de quem ficou. */
function masmorra(a: Comodo): boolean {
  const id = a.variante.principal
  const quantos = a.casas >= CELA_GRANDE ? 3 : a.casas >= CELA_MEDIA ? 2 : 1
  const rs: Ret[] = []
  for (let k = 0; k < quantos; k += 1) {
    const p = naParede(a, { peca: id, tipo: 'grilhoesDeParede' }, { lados: k === 0 ? ['norte'] : ['norte', ...LATERAIS], noVazio: 0, longe: { de: rs, ate: 1.2 } })
    if (p === null) break
    if (k === 0) fixar(a, p)
    rs.push(p.ret)
  }
  if (rs.length === 0) return false
  naParede(a, pecaDe(a, 'baldeDeDejetos'), { noVazio: 0, canto: true, nota: (lado) => (lado === a.daPorta ? -3 : 0) })
  // A palha de dormir; sem lugar para ela, o banco de pedra, que serve de cama.
  const lados = a.s.sorte() < 0.5 ? LATERAIS : [...LATERAIS].reverse()
  const deDormir = Array.from({ length: quantos }, (_, k) => camaNoCanto(a, 'palha', 'camaDeTrapos', lados[k % 2], []) ?? camaNoCanto(a, 'palha', 'camaDeTrapos', lados[(k + 1) % 2], []))
  if (deDormir.every((p) => p === null)) naParede(a, pecaDe(a, 'bancoDePedra'), { noVazio: 0, frente: 0.3 })
  completar(a, [
    { peca: 'bola', tipo: 'bolaDeFerroComCorrente', precisa: true, junto: { de: rs, ate: 1.2 } },
    { peca: 'ossos', tipo: chance(a, 0.5) ? 'ossos' : 'cranio', canto: true, precisa: a.casas > CELA_MEDIA },
    { ...pecaDe(a, 'bancoDePedra') },
    { ...pecaDe(a, 'barril'), canto: true },
  ])
  raloNoMeio(a)
  return true
}

/** X5: o refém nobre: um quarto trancado. */
function refem(a: Comodo): boolean {
  const p = mesaPrincipal(a)
  if (p === null) return false
  // A de casal toma a cela pequena inteira.
  const rs = porCamas(a, p.mesa.peca, a.casas <= CELA_MEDIA ? 'catre' : p.mesa.tipo, 1)
  if (rs.length === 0) return false
  naParede(a, pecaDe(a, 'baldeDeDejetos'), { noVazio: 0, canto: true, nota: (lado) => (lado === a.daPorta ? -3 : 0) })
  mesaNaParede(a, { peca: 'escrita', tipo: 'escrivaninha' }, { peca: 'assentos', tipo: 'cadeira' }, { longe: 0 })
  naParede(a, pecaDe(a, 'bau'))
  if (a.opcoes.enfeites && a.casas >= CELA_MEDIA) tapeteDoGrupo(a, { peca: 'tapete', tipo: 'peleDeAnimal' }, { cols: [], mesa: medirOChao(a).onde, caixa: medirOChao(a).onde })
  completar(a, [{ ...pecaDe(a, 'estanteDeLivros') }, { ...pecaDe(a, 'poltrona') }, { ...pecaDe(a, 'candelabroDeChao'), canto: true }, { ...pecaDe(a, 'armario') }, { ...pecaDe(a, 'cestoDeVime'), canto: true }])
  return true
}
