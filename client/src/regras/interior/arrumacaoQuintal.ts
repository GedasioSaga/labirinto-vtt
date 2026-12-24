import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { Arranjo } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { Ret } from './baseDaSala'
import type { Colocada } from './colocacao'
import { type GradeDaSala, type Lado, OPOSTO } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'
import { QUINTAL_SEM_POCO } from './modelos/anexos'
import { fileira } from './pecasDaAdega'
import { type ArLivre, ateAEntrada, atePegada, cabeNaConta, casasTocadas, cenaDoArLivre, type CenaDoArLivre, coladaEm, type ContaDePecas, embaralhada, ladosPelaNota, type Montar, naParede, nosFundos, quantasDe, quantasPostas, quebrarOVazio, soltoEm } from './pecasDoArLivre'
import type { Posta } from './pecasDoBanheiro'
import { type Bloco, blocoDaHorta, canteirosEmCruz, type CantoDoFundo, cercar, pertoDe, pocoNoMuro } from './pecasDoQuintal'
import type { PontoLocal } from './salao'

/*
 * A ARRUMAÇÃO DO QUINTAL (22/12/2026, item 17), pelas regras de `docs/design/referencias-casas/quintal.md`. Quatro
 * quintais, e a época com a riqueza escolhe (`DISPOSICOES`); a sala em que uma não cabe tenta a seguinte:
 *   A `patio`: o poço ao pé do muro com a água em volta (QU-2), a lenha com o cepo (QU-6), o bicho no canto mais longe da
 *     porta com o cocho (QU-5) e uma horta pequena no outro canto (QU-3);
 *   B `horta`: a horta grande num canto, com a cerca nos lados abertos (QU-4) e o poço perto;
 *   C `jardim`: a peça do meio com a volta livre, os 4 canteiros iguais em cruz e os bancos nos muros (QU-10, QU-11);
 *   D `gramado`: o gramado livre no meio, os canteiros no muro do fundo, a churrasqueira com a mesa e a casinha (QU-12).
 * Em todas o meio fica livre (QU-1), menos no jardim, em que o meio é a fonte. A peça que diz o que o lugar é (o poço, a
 * fonte, a mesa do pátio) leva o id da principal do modelo. `null` = nenhuma coube.
 */

type Disposicao = 'patio' | 'horta' | 'jardim' | 'gramado'

/** Quais quintais servem a cada época e riqueza, e quanto cada um pesa no sorteio. */
const DISPOSICOES: Readonly<Record<Epoca, Readonly<Record<PadraoDaZona, readonly (readonly [Disposicao, number])[]>>>> = {
  medieval: {
    pobre: [['patio', 1], ['horta', 1]],
    medio: [['patio', 1], ['horta', 0.8], ['jardim', 0.3]],
    rico: [['jardim', 1.4], ['patio', 0.5]],
  },
  moderno: {
    pobre: [['gramado', 1], ['horta', 0.8]],
    medio: [['gramado', 1.2], ['horta', 0.4], ['jardim', 0.3]],
    rico: [['jardim', 1], ['gramado', 1]],
  },
}

/** §6: de 12 a 22 peças por 100 casas no quintal de até 50, menos no grande. */
const CONTA: ContaDePecas = { fixas: 4, porCasa: { pobre: 0.075, medio: 0.09, rico: 0.1 }, folga: 2 }
/** Quantas casas da grade os móveis tocam, no máximo (a horta e os canteiros não contam): quintal é lugar aberto. */
const CASAS_COM_MOVEL = 0.35
/** No quintal pequeno, um terço do chão não dá o poço com a mesa, a água e o varal. */
const CASAS_DO_PEQUENO = 12
const CASAS_MINIMAS = 18
/** As casas da grade que uma sebe toca encostada no muro. */
const CASAS_DA_SEBE = 2
const LADO_MINIMO = 4
/** O chão da horta, por quintal. */
const PARTE_DA_HORTA: Readonly<Record<'patio' | 'horta', number>> = { patio: 0.1, horta: 0.2 }
const CASAS_DO_CANTEIRO = 3
/** QU-5: o bicho a isto ou mais da porta. */
const BICHO_DA_PORTA = 4
/** Do tamanho médio para cima: o chiqueiro, o forno, a pérgola e a carroça pedem quintal grande. */
const QUINTAL_MEDIO = 44
const QUINTAL_GRANDE = 70
/** QU-10: a volta livre da peça do meio. */
const VOLTA_DA_FONTE = 1
const VOLTA_DO_PEQUENO = 0.7
/** QU-11: do lado da peça do meio até o canteiro, o caminho da cruz. */
const CAMINHO_DO_JARDIM = 0.35
const CHANCE_DA_FONTE = 0.75
/** QU-12: a mesa a isto da churrasqueira. */
const MESA_DA_CHURRASQUEIRA = 1.1
const FRENTE = 0.7
/** O cocho a um palmo da casa do bicho. */
const COLA_DO_COCHO = 0.1

const quinaDoFundo = (a: ArLivre, canto: CantoDoFundo): PontoLocal => ({ x: canto === 'oeste' ? a.limite.x1 : a.limite.x2, y: a.limite.y1 })
const daPorta = (a: ArLivre, canto: CantoDoFundo): number => Math.hypot(quinaDoFundo(a, canto).x - a.entrada.x, quinaDoFundo(a, canto).y - a.entrada.y)
const outroCanto = (c: CantoDoFundo): CantoDoFundo => (c === 'oeste' ? 'leste' : 'oeste')
const meioDe = (a: ArLivre): PontoLocal => ({ x: (a.limite.x1 + a.limite.x2) / 2, y: (a.limite.y1 + a.limite.y2) / 2 })

/** QU-3: quantas colunas e linhas de canteiros: o bloco mais perto do quadrado, até a parte do chão pedida. */
function formaDaHorta(a: ArLivre, parte: number, deLado: boolean): { colunas: number; linhas: number } {
  const quantos = Math.max(1, Math.round((parte * a.cena.casas) / CASAS_DO_CANTEIRO))
  const [w, h] = deLado ? [1.5, 2] : [2, 1.5]
  // Nunca mais que metade da frente nem 6 décimos do fundo: o caminho e o canto do bicho ficam livres.
  const maxColunas = Math.max(1, Math.floor((0.55 * (a.limite.x2 - a.limite.x1)) / w))
  const maxLinhas = Math.max(1, Math.floor((0.62 * (a.limite.y2 - a.limite.y1)) / h))
  const colunas = Math.min(maxColunas, Math.max(1, Math.round(Math.sqrt((quantos * h) / w))))
  return { colunas, linhas: Math.min(maxLinhas, Math.max(1, Math.round(quantos / colunas))) }
}

function horta(a: ArLivre, parte: number, canto: CantoDoFundo): Bloco | null {
  const deLado = a.cena.sorte() < 0.5
  return blocoDaHorta(a, { tipo: 'horta', peca: 'horta', canto, deLado, ...formaDaHorta(a, parte, deLado) })
}

/** QU-2: a água do quintal junto do poço: o barril, o balde ou a tina, a até meia casa dele. */
function aguaDoPoco(a: ArLivre, poco: Ret): void {
  const tina: readonly TipoMobilia[] = a.epoca === 'medieval' && a.cena.casas >= QUINTAL_MEDIO ? ['tinaDeMadeira'] : []
  const lista = embaralhada<TipoMobilia>([...tina, 'barril', 'balde'], a.cena.sorte).slice(0, 2)
  for (const tipo of lista) naParede(a, tipo, { frente: 0, junto: { de: [poco], ate: 0.6 } })
}

/** QU-6: a lenha de costas no muro, com o cepo e o machado a menos de 1 casa. */
function lenha(a: ArLivre): void {
  const pilha = naParede(a, 'troncos', { frente: FRENTE, nota: (l, ao) => -0.4 * ateAEntrada(a, l, ao) })
  if (pilha !== null) pertoDe(a, 'tocoComMachado', 'tocoComMachado', pilha.ret, 0.35)
}

/** A mesa de trabalho do lado de fora, de costas no muro, perto da porta: é nela que ficam o vaso e a ferramenta. */
const mesaDeFora = (a: ArLivre): Posta | null => naParede(a, 'mesaDeCaixote', { frente: FRENTE, nota: (l, ao) => -0.5 * Math.abs(ateAEntrada(a, l, ao) - 2.5) })

/** QU-5: o bicho no canto mais longe da porta, com o cocho colado. */
function bicho(a: ArLivre, canto: CantoDoFundo): void {
  if (daPorta(a, canto) < BICHO_DA_PORTA) return
  const quina = quinaDoFundo(a, canto)
  const nota = (l: Lado, ao: number): number => {
    const p = l === 'norte' || l === 'sul' ? { x: ao, y: l === 'norte' ? a.limite.y1 : a.limite.y2 } : { x: l === 'oeste' ? a.limite.x1 : a.limite.x2, y: ao }
    return -2 * Math.hypot(p.x - quina.x, p.y - quina.y)
  }
  const casa: TipoMobilia = a.cena.casas >= QUINTAL_MEDIO && a.padrao !== 'rico' && a.cena.sorte() < 0.45 ? 'chiqueiroCercado' : 'galinheiro'
  const posto = naParede(a, casa, { frente: 0.8, canto: true, nota })
  if (posto !== null && a.cena.sorte() < 0.7) coladaEm(a, 'cocho', posto, COLA_DO_COCHO)
}

/** Completa até o alvo com o que combina com o quintal; cada tipo no máximo `vezes`, perto do que já está posto. */
function completar(a: ArLivre, tipos: readonly (readonly [TipoMobilia, number])[], perto: readonly Ret[]): void {
  const lista = embaralhada(tipos, a.cena.sorte)
  for (let volta = 1; volta <= 2; volta += 1) {
    for (const [tipo, vezes] of lista) {
      if (quantasPostas(a) >= a.alvo) return
      if (quantasDe(a, tipo) < Math.min(vezes, volta)) naParede(a, tipo, { frente: 0.4, nota: (l, ao) => -0.7 * atePegada(a, l, ao, perto) })
    }
  }
}

/** QU-8: o varal numa beira, longe da linha da porta. */
const varal = (a: ArLivre): Posta | null => naParede(a, 'varalDeRoupa', { frente: 0.6, nota: (l, ao) => Math.min(4, ateAEntrada(a, l, ao)) * 0.8 })

/** QU-9: os bancos de costas num muro, olhando o meio. */
function bancos(a: ArLivre, tipo: TipoMobilia, quantos: number): void {
  const meio = meioDe(a)
  for (let k = 0; k < quantos; k += 1) {
    naParede(a, tipo, { frente: FRENTE, nota: (l, ao) => -0.9 * Math.abs(ao - (l === 'norte' || l === 'sul' ? meio.x : meio.y)) })
  }
}

/** Onde fica a horta e onde fica o bicho: o bicho no canto do fundo mais longe da porta; empate, a sorte. */
function cantos(a: ArLivre): { readonly doBicho: CantoDoFundo; readonly daHorta: CantoDoFundo } {
  const d = daPorta(a, 'oeste') - daPorta(a, 'leste')
  const doBicho: CantoDoFundo = Math.abs(d) < 1 ? (a.cena.sorte() < 0.5 ? 'oeste' : 'leste') : d > 0 ? 'oeste' : 'leste'
  return { doBicho, daHorta: outroCanto(doBicho) }
}

const DO_TRABALHO: readonly (readonly [TipoMobilia, number])[] = [['carrinhoDeMao', 1], ['barril', 2], ['caixa', 1], ['cestoDeVime', 1], ['escadaDeMao', 1], ['sacosDeGrao', 1], ['bancoDeTronco', 1]]
const DO_VAZIO_DO_TRABALHO: readonly TipoMobilia[] = ['bancoDeTronco', 'carrinhoDeMao', 'troncos', 'varalDeRoupa']
const DA_HORTA: readonly (readonly [TipoMobilia, number])[] = [['carrinhoDeMao', 1], ['colmeia', 1], ['cestoDeVime', 1], ['barril', 1], ['balde', 1], ['caixa', 1], ['bancoDeTronco', 1]]

/** A: o pátio de trabalho. */
const patio: Montar = (a) => {
  const { cena } = a
  const lugar = cantos(a)
  const bloco = horta(a, PARTE_DA_HORTA.patio, lugar.daHorta)
  const poco = pocoNoMuro(a)
  if (poco === null) return null
  // A mesa antes do resto: sem ela, o acabamento põe a mesa do pátio onde couber, até colada no poço.
  mesaDeFora(a)
  aguaDoPoco(a, poco.ret)
  bicho(a, lugar.doBicho)
  lenha(a)
  if (cena.padrao !== 'pobre' && cena.epoca === 'medieval' && cena.casas >= QUINTAL_MEDIO && cena.sorte() < 0.5) {
    naParede(a, 'fornoDePao', { frente: 0.8, nota: (l, ao) => -0.3 * ateAEntrada(a, l, ao) })
  }
  if (cena.casas >= QUINTAL_GRANDE && cena.epoca === 'medieval' && cena.sorte() < 0.6) naParede(a, 'carroca', { frente: 0.5, nota: (l, ao) => -ateAEntrada(a, l, ao) })
  varal(a)
  completar(a, DO_TRABALHO, [poco.ret, ...(bloco === null ? [] : [bloco.caixa])])
  quebrarOVazio(a, embaralhada(DO_VAZIO_DO_TRABALHO, cena.sorte))
  return { foco: [poco.col], inteiro: bloco === null ? 0.6 : 1 }
}

/** B: a horta cercada, com o poço perto (ou a mesa do pátio, no quintal da cidade). */
const hortaCercada: Montar = (a) => {
  const { cena } = a
  const lugar = cantos(a)
  const bloco = horta(a, PARTE_DA_HORTA.horta, cena.sorte() < 0.5 ? lugar.daHorta : lugar.doBicho)
  if (bloco === null) return null
  const comPoco = cena.variante.id !== QUINTAL_SEM_POCO
  const poco = comPoco ? pocoNoMuro(a) : mesaDoPatio(a, null, cena.variante.principal)
  if (poco === null) return null
  const cercas = cercar(a, bloco)
  if (comPoco) {
    mesaDeFora(a)
    aguaDoPoco(a, poco.ret)
  }
  if (cena.casas >= QUINTAL_MEDIO) pertoDe(a, 'espantalho', 'espantalho', bloco.caixa, 0.5)
  naParede(a, 'carrinhoDeMao', { frente: 0.4, nota: (l, ao) => -atePegada(a, l, ao, [bloco.caixa]) })
  if (cena.casas >= QUINTAL_MEDIO) bicho(a, outroCanto(bloco.canto))
  else lenha(a)
  varal(a)
  completar(a, DA_HORTA, [bloco.caixa, poco.ret])
  quebrarOVazio(a, embaralhada(DO_VAZIO_DO_TRABALHO, cena.sorte))
  return { foco: [poco.col], inteiro: cercas > 0 ? 1 : 0.7 }
}

/** C: o jardim em cruz, com `tipo` no meio. */
const jardimCom = (tipo: TipoMobilia): Montar => (a) => {
  const { cena } = a
  const medio = cena.casas >= QUINTAL_MEDIO
  const meio = meioDe(a)
  const centro = soltoEm(a, { peca: cena.variante.principal, tipo, centro: meio, costas: 'norte', volta: medio ? VOLTA_DA_FONTE : VOLTA_DO_PEQUENO, firme: true })
  if (centro === null) return null
  const caminho = (centro.ret.x2 - centro.ret.x1) / 2 + CAMINHO_DO_JARDIM
  const canteiros = canteirosEmCruz(a, meio, caminho, a.limite.y2 - a.limite.y1 > a.limite.x2 - a.limite.x1)
  if (canteiros.length < 2) return null
  bancos(a, cena.padrao === 'rico' && cena.sorte() < 0.5 ? 'bancoDePedra' : 'bancoDePraca', medio ? 2 : 1)
  if (cena.casas >= QUINTAL_GRANDE) naParede(a, 'pergolaComTrepadeira', { frente: 0.8, nota: (l, ao) => ateAEntrada(a, l, ao) * 0.4 })
  if (medio) mesaDoPatio(a, null, 'mesa')
  if (medio && cena.sorte() < 0.6) fileira(a, 'sebe', 'sebe', 'norte', { de: cena.sorte() < 0.5 ? -1 : 1, quantas: 2, cabe: () => cabeNaConta(a, 'sebe') && casasTocadas(a) + CASAS_DA_SEBE <= a.casasMaximas, frente: 0 })
  completar(a, [['laranjeiraEmCanteiro', 2], ['vaso', 2], ['jardineira', 2]], canteiros)
  return { foco: [centro.col], inteiro: canteiros.length / 4 }
}

/** QU-10: o que vai no meio do jardim, na ordem de tentar: a fonte no rico com lugar; no resto, a peça de 1 casa. */
function doMeioDoJardim(cena: CenaDoArLivre): TipoMobilia[] {
  const pequenas = embaralhada<TipoMobilia>(cena.padrao === 'rico' ? ['estatua', 'relogioDeSol'] : ['relogioDeSol', 'laranjeiraEmCanteiro'], cena.sorte)
  return cena.padrao === 'rico' && cena.casas >= QUINTAL_MEDIO && cena.sorte() < CHANCE_DA_FONTE ? ['chafariz', ...pequenas] : pequenas
}

/** D: o gramado, com os canteiros no muro do fundo e a churrasqueira com a mesa. */
const gramado: Montar = (a) => {
  const { cena } = a
  const lugar = cantos(a)
  const larga = a.limite.x2 - a.limite.x1
  // QU-12: os canteiros em linha contra a cerca do fundo; no pobre, a horta no lugar das flores.
  const flores = cena.padrao !== 'pobre' || cena.sorte() < 0.35
  const colunas = Math.max(1, Math.floor((0.62 * larga) / (flores ? 1.65 : 2.15)))
  const bloco = blocoDaHorta(a, { tipo: flores ? 'canteiroDeFlores' : 'horta', peca: flores ? 'canteiros' : 'horta', canto: lugar.daHorta, colunas, linhas: 1, deLado: false })
  const grelha = naParede(a, 'churrasqueira', { frente: 0.8, nota: (l, ao) => -0.6 * ateAEntrada(a, l, ao) - (l === 'norte' ? 1.5 : 0) })
  const mesa = mesaDoPatio(a, grelha, cena.variante.principal)
  if (mesa === null) return null
  naParede(a, 'casinhaDeCachorro', { frente: 0.5, canto: true, nota: (l, ao) => 0.6 * ateAEntrada(a, l, ao) })
  if (cena.padrao === 'rico') {
    naParede(a, 'guardaSolComEspreguicadeira', { frente: 0.4 })
    if (cena.casas >= QUINTAL_GRANDE) naParede(a, 'pergolaComTrepadeira', { frente: 0.8, nota: (l, ao) => ateAEntrada(a, l, ao) * 0.4 })
  } else varal(a)
  if (cena.casas >= QUINTAL_MEDIO && cena.sorte() < 0.6) naParede(a, 'balanco', { frente: 1, nota: (l, ao) => 0.4 * ateAEntrada(a, l, ao) })
  completar(a, [['vaso', 2], ['bancoDePraca', 1], ['laranjeiraEmCanteiro', 2], ['jardineira', 2], ['balde', 1], ['varalDeRoupa', 1], ['carrinhoDeMao', 1]], bloco === null ? [] : [bloco.caixa])
  quebrarOVazio(a, embaralhada<TipoMobilia>(['balanco', 'bancoDePraca', 'laranjeiraEmCanteiro', 'varalDeRoupa'], cena.sorte))
  return { foco: [mesa.col], inteiro: bloco === null || grelha === null ? 0.7 : 1 }
}

/** A mesa do pátio na frente da churrasqueira ou, sem ela, ao pé de um muro; sempre com a volta de se sentar. */
function mesaDoPatio(a: ArLivre, grelha: Posta | null, peca: string): { col: Colocada; ret: Ret } | null {
  const { sorte } = a.cena
  const lugares: { readonly centro: PontoLocal; readonly nota: number }[] = []
  const L = a.limite
  for (let y = L.y1 + 1; y <= L.y2 - 1; y += 0.5)
    for (let x = L.x1 + 1; x <= L.x2 - 1; x += 0.5) {
      const d = grelha === null ? Math.min(x - L.x1, L.x2 - x, y - L.y1, L.y2 - y) : Math.abs(Math.hypot(Math.max(grelha.ret.x1 - x, 0, x - grelha.ret.x2), Math.max(grelha.ret.y1 - y, 0, y - grelha.ret.y2)) - MESA_DA_CHURRASQUEIRA - 0.6)
      lugares.push({ centro: { x, y }, nota: -2 * d + sorte() })
    }
  lugares.sort((p, q) => q.nota - p.nota)
  for (const { centro } of lugares) {
    for (const costas of sorte() < 0.5 ? (['norte', 'oeste'] as const) : (['oeste', 'norte'] as const)) {
      const posta = soltoEm(a, { peca, tipo: 'mesaDePatio', centro, costas, volta: 0.5, firme: peca === a.cena.variante.principal })
      if (posta !== null) return posta
    }
  }
  return null
}

const montarDe = (d: Disposicao, cena: CenaDoArLivre): Montar[] =>
  d === 'patio' ? [patio] : d === 'horta' ? [hortaCercada] : d === 'gramado' ? [gramado] : doMeioDoJardim(cena).map(jardimCom)

/** O quintal pela referência; `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarQuintal(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const cena = cenaDoArLivre(grade, variante, o, reservada, sorte, CONTA)
  if (cena === null || cena.casas < CASAS_MINIMAS || Math.min(cena.largura, cena.altura) < LADO_MINIMO) return null
  const ordem = DISPOSICOES[cena.epoca][cena.padrao].map(([d, peso]) => ({ d, nota: peso * sorte() })).sort((p, q) => q.nota - p.nota)
  // O fundo oposto à porta: quem entra vê o quintal inteiro, com a horta e o bicho no fim dele.
  const nota = (l: Lado): number => (l === cena.daPorta ? -3 : cena.daPorta !== undefined && l === OPOSTO[cena.daPorta] ? 0.8 : 0)
  for (const { d } of ordem) {
    for (const montar of montarDe(d, cena)) {
      const arranjo = nosFundos(cena, ladosPelaNota(cena, nota), Math.max(CASAS_DO_PEQUENO, CASAS_COM_MOVEL * cena.casas), montar)
      if (arranjo !== null) return arranjo
    }
  }
  return null
}
