import type { TipoMobilia } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { Arranjo, QuantidadeDoInterior } from './arranjo'
import type { OpcoesDaArrumacaoNova } from './arrumacoesNovas'
import type { Ret } from './baseDaSala'
import type { Colocada } from './colocacao'
import { type GradeDaSala, type Lado, OPOSTO } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'
import { fileira, marcar, voltarA } from './pecasDaAdega'
import { type ArLivre, ateAEntrada, atePegada, cenaDoArLivre, type CenaDoArLivre, coladaEm, type ContaDePecas, embaralhada, ladosPelaNota, type Montado, naParede, nosFundos, quantasDe, quebrarOVazio } from './pecasDoArLivre'
import { COLA, type Posta } from './pecasDoBanheiro'

/*
 * A ARRUMAÇÃO DO ESTÁBULO (22/12/2026, item 17), pelas regras de `docs/design/referencias-casas/estabulo.md`:
 *   - ES-1 e ES-2: as baias emendadas, de costas na parede comprida, com o corredor livre na frente delas;
 *   - ES-3: na sala funda (7 casas ou mais), as duas filas frente a frente; na rasa, uma só; o cotovelo (a
 *     2ª fila na parede do lado) é a variação, e é o que cabe na sala em L;
 *   - ES-6 e ES-7: as baias começam do lado da porta, e a ponta oposta fica para o monte de feno, os sacos e as caixas;
 *   - ES-8 e ES-10: o arreio no gancho, o balde e o carrinho perto da porta; o cocho perto das baias;
 *   - ES-9: a carroça só com portão de 3 casas e sala de 60 para cima.
 * Quantas baias: pela área (`AREA_DAS_BAIAS`), porque a baia do catálogo (3x2) já são duas. O pobre tem uma a menos e
 * mais feno; o rico ganha a bancada de arreios e a luz. `null` = não cabe nem uma baia com a frente livre.
 */

const BAIA: TipoMobilia = 'baiaDeCavalo'
const FENO: TipoMobilia = 'feno'
/** As casas de uma baia do catálogo. */
const CASAS_DA_BAIA = 6
/** O chão que as baias tomam, pela quantidade da escolha. */
const AREA_DAS_BAIAS: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0.22, media: 0.27, cheia: 0.34 }
/**
 * ES-11: nas plantas medidas as baias enchem de 45% a 65% do chão. Aqui é o teto dos móveis todos, em casas da grade que
 * eles tocam; na sala pequena, onde a baia sozinha toca 12 casas, valem as da baia com o feno, o cocho e o caixote.
 */
const CASAS_COM_MOVEL = 0.65
const CASAS_DO_PEQUENO = 24
const CONTA: ContaDePecas = { fixas: 3, porCasa: { pobre: 0.075, medio: 0.09, rico: 0.1 }, folga: 2 }
/** ES-2: o corredor na frente da fila. */
const CORREDOR = 1
/** Quanto as baias pedidas pesam no estábulo inteiro; o resto é do feno e do cocho. */
const PESO_DAS_BAIAS = 0.6
/** ES-3: por dentro das paredes, o que as duas filas (2 + 2) pedem para sobrar uma casa inteira da grade no corredor. */
const FUNDO_DAS_DUAS_FILAS = 6.3
/** A sala tem de ter isto de lado menor e de área: abaixo, a baia obrigatória do modelo já a enche. */
const LADO_MINIMO = 4
const CASAS_MINIMAS = 18
/** ES-9: a largura do portão da carroça e a sala que a recebe. */
const PORTAO_DA_CARROCA = 2.5
const CASAS_DA_CARROCA = 60
/** ES-8: o arreio, o balde e o carrinho a até isto da porta. */
const PERTO_DA_PORTA = 3
/** A parede do lado das baias dobra o canto em 1 a cada 3 estábulos. */
const CHANCE_DO_COTOVELO = 0.34
/** O médio tem a bancada de arreios em 1 a cada 2; no outro, o caixote. */
const CHANCE_DA_BANCADA = 0.5
/** A frente livre da peça que se usa de pé. */
const FRENTE = 0.6

/** O que se amontoa na ponta do estoque (ES-7), e até quantos de cada. */
const ESTOQUE: readonly (readonly [TipoMobilia, number])[] = [
  ['sacosDeGrao', 2],
  ['barril', 2],
  ['caixa', 2],
  ['escadaDeMao', 1],
  ['rodaDeCarroca', 1],
]
/** O que fica perto da porta (ES-8 e ES-10). */
const DA_PORTA: readonly (readonly [TipoMobilia, number])[] = [
  ['carrinhoDeMao', 1],
  ['balde', 2],
  ['posteDeAmarrarCavalos', 1],
]
/** O que fecha o meio vazio demais: peças de parede que um estábulo tem de sobra. */
const DO_VAZIO: readonly TipoMobilia[] = ['cocho', FENO, 'posteDeAmarrarCavalos', 'carrinhoDeMao', 'sacosDeGrao']
const MAXIMO_DE_FENO: Readonly<Record<PadraoDaZona, number>> = { pobre: 3, medio: 2, rico: 2 }

function quantasBaias(cena: CenaDoArLivre): number {
  const n = Math.max(1, Math.round((AREA_DAS_BAIAS[cena.quantidade] * cena.casas) / CASAS_DA_BAIA))
  return cena.padrao === 'pobre' && n >= 3 ? n - 1 : n
}

/** As paredes das baias, na ordem, com quantas em cada uma: frente a frente, em cotovelo ou uma fila só. */
function filasDe(a: ArLivre, baias: number, sorte: () => number): (readonly [Lado, number])[] {
  const doFundo: Lado = a.entrada.x < (a.limite.x1 + a.limite.x2) / 2 ? 'leste' : 'oeste'
  const metade = Math.ceil(baias / 2)
  const funda = a.limite.y2 - a.limite.y1 >= FUNDO_DAS_DUAS_FILAS
  if (baias === 1) return [['norte', 1]]
  if (sorte() < CHANCE_DO_COTOVELO) return [['norte', metade], [doFundo, baias - metade], ['sul', baias]]
  return funda ? [['norte', metade], ['sul', baias - metade], ['norte', baias]] : [['norte', baias], [doFundo, baias]]
}

/** ES-1 a ES-6: as baias coladas, a partir do lado da porta. Devolve as postas. */
function baiasNasFilas(a: ArLivre, baias: number): Posta[] {
  const { sorte } = a.cena
  const meio = (a.limite.x1 + a.limite.x2) / 2
  const daPorta: -1 | 1 = Math.abs(a.entrada.x - meio) < 1 ? (sorte() < 0.5 ? -1 : 1) : a.entrada.x < meio ? -1 : 1
  const postas: Posta[] = []
  for (const [lado, quantas] of filasDe(a, baias, sorte)) {
    const faltam = Math.min(quantas, baias - postas.length)
    if (faltam <= 0) break
    // Na parede do lado, a fila desce do fundo; nas compridas, começa no lado da porta.
    const de = lado === 'leste' || lado === 'oeste' ? -1 : daPorta
    postas.push(...fileira(a, 'baia', BAIA, lado, { de, quantas: faltam, cabe: () => true, frente: CORREDOR, firme: true }))
  }
  return postas
}

/** ES-9: a carroça no canto perto do portão, só quando ela passa por ele. */
function carrocaNoCanto(a: ArLivre): Posta | null {
  const portao = a.portas.some((p) => Math.hypot(p.ate.x - p.de.x, p.ate.y - p.de.y) >= PORTAO_DA_CARROCA)
  if (!portao || a.cena.casas < CASAS_DA_CARROCA || a.padrao === 'pobre') return null
  return naParede(a, 'carroca', { frente: 0.5, canto: true, nota: (l, ao) => -ateAEntrada(a, l, ao) })
}

/** ES-7: o feno no canto mais longe da porta. */
const fenoNaPonta = (a: ArLivre): Posta | null =>
  naParede(a, FENO, { frente: 0.3, canto: true, nota: (l, ao) => ateAEntrada(a, l, ao) }) ??
  naParede(a, FENO, { frente: 0.3, nota: (l, ao) => ateAEntrada(a, l, ao) })

/** ES-7: o monte da ponta: o resto do estoque colado no feno. */
function monteDeFeno(a: ArLivre, primeiro: Posta | null): Posta[] {
  if (primeiro === null) return []
  const monte = [primeiro]
  const { sorte, padrao } = a.cena
  const outros: TipoMobilia[] = padrao === 'pobre' || sorte() < 0.5 ? [FENO, 'sacosDeGrao'] : ['sacosDeGrao', 'barril']
  for (const tipo of outros) {
    const colada = coladaEm(a, tipo, monte[monte.length - 1], COLA)
    if (colada !== null) monte.push(colada)
  }
  return monte
}

/** ES-10: o cocho a até 2 casas de uma baia, com o balde ao lado. */
function cochoComBalde(a: ArLivre, baias: readonly Ret[]): Posta | null {
  const cocho = naParede(a, 'cocho', { frente: FRENTE, nota: (l, ao) => -atePegada(a, l, ao, baias) - (l === 'leste' || l === 'oeste' ? 0 : 0.5) })
  if (cocho !== null && a.cena.sorte() < 0.6) coladaEm(a, 'balde', cocho, COLA)
  return cocho
}

/** Um tampo perto do feno: a bancada de arreios no rico (e em metade dos médios), senão o caixote. */
function tampoDosArreios(a: ArLivre, feno: Posta | null): void {
  const { padrao, sorte } = a.cena
  const nota = (l: Lado, ao: number): number => -0.6 * atePegada(a, l, ao, feno === null ? [] : [feno.ret])
  const comBancada = padrao === 'rico' || (padrao === 'medio' && sorte() < CHANCE_DA_BANCADA)
  if (comBancada && naParede(a, 'bancadaDeFerramentas', { frente: FRENTE, nota }) !== null) return
  naParede(a, 'mesaDeCaixote', { frente: FRENTE, nota })
}

/** Completa até o alvo: ora o estoque (perto do monte), ora o que é da porta, um de cada vez. */
function completar(a: ArLivre, monte: readonly Ret[]): void {
  const { sorte, padrao } = a.cena
  const noEstoque = (l: Lado, ao: number): number => -1.2 * atePegada(a, l, ao, monte)
  const naPorta = (l: Lado, ao: number): number => -1.2 * Math.max(0, ateAEntrada(a, l, ao) - PERTO_DA_PORTA / 2)
  const lista: [TipoMobilia, number, (l: Lado, ao: number) => number][] = embaralhada(
    [...ESTOQUE.map(([t, n]) => [t, n, noEstoque] as const), ...DA_PORTA.map(([t, n]) => [t, n, naPorta] as const), [FENO, MAXIMO_DE_FENO[padrao], noEstoque] as const],
    sorte,
  ).map((x) => [...x])
  for (let volta = 0; volta < 2; volta += 1) {
    for (const [tipo, maximo, nota] of lista) {
      if (a.s.e.colocadas.length >= a.alvo) return
      if (quantasDe(a, tipo) < Math.min(maximo, volta + 1)) naParede(a, tipo, { frente: 0.3, nota })
    }
  }
}

function montar(a: ArLivre): Montado | null {
  const { cena } = a
  const baias = quantasBaias(cena)
  const marca = marcar(a)
  const postas = baiasNasFilas(a, baias)
  if (postas.length === 0) return null
  const foco: Colocada[] = postas.map((p) => p.col)
  // As baias que juntas fecham o corredor: fica a primeira fila que deixa a porta alcançar tudo.
  while (postas.length > 1 && !a.deEmPe()) {
    voltarA(a, { pecas: marca.pecas + postas.length - 1, livres: marca.livres + postas.length - 1, firmes: marca.firmes + postas.length - 1 })
    postas.pop()
    foco.pop()
  }
  carrocaNoCanto(a)
  // O feno e o cocho antes do resto: sem os dois, é uma baia num depósito.
  const feno = fenoNaPonta(a)
  const cocho = cochoComBalde(a, postas.map((p) => p.ret))
  // O tampo antes do monte: sem ele, o acabamento põe uma prateleira onde couber.
  tampoDosArreios(a, feno)
  const monte = monteDeFeno(a, feno)
  // Antes do que pende da parede: o gancho não fecha o vazio, e tomaria o lugar de quem fecha.
  quebrarOVazio(a, embaralhada(DO_VAZIO, cena.sorte))
  // ES-8: o gancho dos arreios na parede da entrada.
  naParede(a, 'cabideDeParede', { frente: 0.3, nota: (l, ao) => -1.5 * ateAEntrada(a, l, ao) })
  if (cena.padrao !== 'pobre') naParede(a, 'lanternaGradeada', { frente: 0, nota: (l, ao) => -Math.abs(ateAEntrada(a, l, ao) - 3) })
  completar(a, monte.map((p) => p.ret))
  quebrarOVazio(a, embaralhada(DO_VAZIO, cena.sorte))
  return { foco, inteiro: (PESO_DAS_BAIAS * postas.length) / baias + ((1 - PESO_DAS_BAIAS) / 2) * (Number(feno !== null) + Number(cocho !== null)) }
}

/** O estábulo pela referência; `null` = não vale nesta sala: o `arranjar` segue peça a peça, como sempre. */
export function arrumarEstabulo(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const cena = cenaDoArLivre(grade, variante, o, reservada, sorte, CONTA)
  if (cena === null || cena.casas < CASAS_MINIMAS || Math.min(cena.largura, cena.altura) < LADO_MINIMO) return null
  const compridaNoNorte = cena.largura >= cena.altura
  // As baias na parede comprida (ES-1); a porta de preferência na parede do lado (a linha do corredor) ou na de frente.
  const nota = (l: Lado): number => {
    const comprida = (l === 'norte' || l === 'sul') === compridaNoNorte
    return (cena.largura === cena.altura || comprida ? 2 : 0) + (l === cena.daPorta ? -3 : 0) + (cena.daPorta !== undefined && l === OPOSTO[cena.daPorta] ? 0.3 : 0)
  }
  return nosFundos(cena, ladosPelaNota(cena, nota), Math.max(CASAS_DO_PEQUENO, CASAS_COM_MOVEL * cena.casas), montar)
}
