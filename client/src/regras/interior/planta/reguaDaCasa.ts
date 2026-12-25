import { casasEstreitas, maiorReta } from './larguraDoCorredor'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { arestaDaGrade, casasDaArestaNaGrade } from './arestaDaGrade'
import { faixaDaArea, riquezaDoTamanho } from './areaDoComodo'
import { aprovadaPeloDono, medidaDasCasas } from './casasAprovadas'
import type { EntradaDaPlanta, GradeDaPlanta, PlantaGerada } from './gerador'
import { casaQueOLotePede, faltaQuarto, quartoDeCasal, type UsoDoComodo } from './programa'

/*
 * A RÉGUA DA CASA (24/12/2026): o que uma casa bem dividida tem, tirado de
 * `docs/design/referencias-casas/como-se-divide-uma-casa.md` (as 14 regras) e de `cotejo-com-o-gerador.md` (§1, o
 * tamanho de cada cômodo no catálogo). Confere só a divisão; o móvel de cada cômodo é da régua do Mobiliar
 * (`interior/regua/`). Pura: quem a lê é o teste e a medida das casas. Número marcado PALPITE não tem fonte.
 */

export type RegraDaCasa =
  | 'tamanho'
  | 'salaMenor'
  | 'tripa'
  | 'corredor'
  | 'corredorEstreito'
  | 'corredorTunel'
  | 'semPorta'
  | 'banheiroNoLugarErrado'
  | 'quartoNaEntrada'
  | 'cozinhaLonge'
  | 'despensaLonge'
  | 'repetido'
  | 'semBanheiro'
  | 'lojaLongeDaRua'
  | 'ruaForaDoSalao'
  | 'salaSemCorredor'
  | 'depositoLongeDaLoja'
  | 'oficinaSemRua'
  | 'semOBasico'
  | 'salaDoRico'
  | 'guardadaGrande'
  | 'quartoPorQuarto'
  | 'quintalDemais'
  | 'poucosQuartos'

export const NOME_DA_REGRA: Readonly<Record<RegraDaCasa, string>> = {
  tamanho: 'cômodo grande ou pequeno demais para o uso',
  salaMenor: 'a sala menor que um quarto',
  tripa: 'cômodo comprido e estreito',
  corredor: 'o corredor come a casa',
  corredorEstreito: 'casa grande com corredor em que duas pessoas não se cruzam',
  corredorTunel: 'corredor de uma casa de largura comprido demais',
  semPorta: 'cômodo sem porta, ou só por dentro de outro que não é passagem',
  banheiroNoLugarErrado: 'banheiro que abre para a cozinha ou para a sala',
  quartoNaEntrada: 'quarto colado à porta da rua',
  cozinhaLonge: 'cozinha longe de onde se come',
  despensaLonge: 'despensa ou adega longe da cozinha',
  repetido: 'o mesmo cômodo de serviço duas vezes',
  semBanheiro: 'casa moderna sem banheiro',
  lojaLongeDaRua: 'a loja nos fundos: o freguês atravessa a casa para chegar nela',
  ruaForaDoSalao: 'na casa de salão, a porta da rua dá em outro cômodo',
  salaSemCorredor: 'da sala não se vai ao corredor sem passar por outro cômodo',
  depositoLongeDaLoja: 'a mercadoria atravessa a casa do depósito até a loja',
  oficinaSemRua: 'a oficina sem parede para abrir a porta da rua',
  semOBasico: 'casa sem a sala, a cozinha ou nenhum quarto',
  salaDoRico: 'na casa rica, a sala do tamanho de um quarto',
  guardadaGrande: 'a biblioteca ou a adega maior que a sala ou que a cozinha',
  quartoPorQuarto: 'quarto a que só se chega por dentro de outro quarto',
  quintalDemais: 'o quintal maior que a casa',
  poucosQuartos: 'a casa grande com um quarto só',
}

export interface FaltaDaCasa {
  readonly regra: RegraDaCasa
  readonly uso?: UsoDoComodo
  readonly numero: number
}

/** O que não pode faltar; a casa de um cômodo só tem a sala. */
const O_BASICO: readonly UsoDoComodo[] = ['salaDeEstar', 'cozinha', 'quarto']

/** Os números da régua; troca-se qualquer um. */
export const NUMEROS_DA_CASA = {
  /** Regra 13: até 2:1. */
  proporcao: 2,
  /** Regra 2: a sala nunca menor que o maior quarto. */
  salaDoQuarto: 1,
  /** Item 12 do conselho: na casa rica a sala é maior que o maior quarto este tanto. */
  salaDoRico: 1.5,
  /** Item 13: só a casa pobre com até tantos quartos tem um por dentro do outro. */
  quartoPorQuartoAte: 2,
  /** Regra 8, circulação mínima: o corredor e a entrada até esta parte da casa (PALPITE). */
  corredorAte: 0.15,
  /** Item 9 do conselho: desta área por dentro em diante o corredor tem 2 casas; abaixo, 1, até `corredorEmLinha` em reta. */
  corredorLargoDesde: 200,
  corredorEmLinha: 8,
  /** Regra 6: a cozinha até tantas casas andadas de onde se come, e a despensa até tantas da cozinha (9 m; PALPITE). */
  pertoAte: 6,
  /** A porta da oficina para a rua e uma casa de parede de cada lado. */
  beiraDaOficina: 3,
  /** Regra 7: a porta do quarto a pelo menos tantas casas andadas da porta da rua (PALPITE). */
  quartoLongeDaRua: 4,
  /** A casa moderna pobre a partir de tantas casas tem banheiro; a média e a rica, sempre. */
  banheiroDoPobreAPartirDe: 100,
} as const

const CIRCULACAO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['corredor', 'hall'])
/** Por estes se passa para chegar a outro; pelos outros (quarto, banheiro, despensa) não. */
const DE_PASSAR: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['corredor', 'hall', 'salaDeEstar', 'jantar', 'cozinha', 'loja', 'quintal'])
/** Regra 6: o que guarda comida fica perto da cozinha. */
const DE_COMIDA: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['despensa', 'adega'])
/** Quantos de cada uso a casa pode ter sem parecer enchimento; ausente = 1. As duas despensas são as da regra 6. */
const ATE_QUANTOS: Readonly<Partial<Record<UsoDoComodo, number>>> = { quarto: 6, banheiro: 2, despensa: 2 }

export interface CasaParaConferir {
  readonly planta: PlantaGerada
  readonly grade: GradeDaPlanta
  readonly entrada: EntradaDaPlanta
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
}

/** As faltas da casa pela régua, na ordem da tabela. Vazia = a casa está boa. */
export function conferirCasa({ planta, grade, entrada, epoca, padrao }: CasaParaConferir): FaltaDaCasa[] {
  const N = NUMEROS_DA_CASA
  const { colunas } = grade
  const saida: FaltaDaCasa[] = []
  const usos = planta.comodos.map((c) => c.comodo.uso)
  const areas = planta.comodos.map((c) => c.casas.length)
  const total = areas.reduce((s, a, k) => s + (usos[k] === 'quintal' ? 0 : a), 0)
  const fechados = planta.comodos.map((_, k) => k).filter((k) => !CIRCULACAO.has(usos[k]) && usos[k] !== 'quintal')

  for (const k of fechados) {
    const c = planta.comodos[k]
    const faixa = faixaDaArea(usos[k], quartoDeCasal(c.comodo.variante), riquezaDoTamanho(padrao, planta.programa.casas))
    if (faixa !== undefined && (areas[k] < faixa[0] || areas[k] > faixa[1])) saida.push({ regra: 'tamanho', uso: usos[k], numero: areas[k] })
  }
  const sala = usos.indexOf('salaDeEstar')
  const maior = Math.max(0, ...fechados.filter((k) => usos[k] === 'quarto').map((k) => areas[k]))
  if (sala >= 0 && areas[sala] < N.salaDoQuarto * maior) saida.push({ regra: 'salaMenor', uso: 'salaDeEstar', numero: areas[sala] / maior })
  for (const k of fechados) {
    const cs = planta.comodos[k].casas.map((i) => i % colunas)
    const ls = planta.comodos[k].casas.map((i) => Math.floor(i / colunas))
    const w = Math.max(...cs) - Math.min(...cs) + 1
    const h = Math.max(...ls) - Math.min(...ls) + 1
    if (Math.max(w, h) > N.proporcao * Math.min(w, h)) saida.push({ regra: 'tripa', uso: usos[k], numero: Math.max(w, h) / Math.min(w, h) })
  }
  const circulacao = areas.reduce((s, a, k) => s + (CIRCULACAO.has(usos[k]) ? a : 0), 0) / total
  if (circulacao > N.corredorAte) saida.push({ regra: 'corredor', numero: circulacao })
  const doCorredor = planta.comodos.filter((c) => c.comodo.uso === 'corredor').flatMap((c) => c.casas)
  const passagem = new Set(planta.comodos.filter((c) => CIRCULACAO.has(c.comodo.uso)).flatMap((c) => c.casas))
  const estreitas = casasEstreitas(doCorredor, passagem, colunas)
  if (total >= N.corredorLargoDesde && estreitas > 0) saida.push({ regra: 'corredorEstreito', uso: 'corredor', numero: estreitas })
  if (total < N.corredorLargoDesde && estreitas > 0 && maiorReta(doCorredor, colunas) > N.corredorEmLinha) saida.push({ regra: 'corredorTunel', uso: 'corredor', numero: maiorReta(doCorredor, colunas) })

  // Por onde se passa: as portas e as bocas sem parede.
  const dono = new Map<number, number>()
  planta.comodos.forEach((c, k) => c.casas.forEach((i) => dono.set(i, k)))
  const vizinhos = planta.comodos.map(() => new Set<number>())
  const ligar = (a: number | undefined, b: number | undefined): void => {
    if (a === undefined || b === undefined || a === b) return
    vizinhos[a].add(b)
    vizinhos[b].add(a)
  }
  for (const p of planta.portas) ligar(p.comodos[0], p.comodos[1])
  for (const chave of planta.passagens) ligar(...paresDaAresta(dono, colunas, chave))
  const inicio = dono.get(entrada.casa)
  const chega = new Set<number>(inicio === undefined ? [] : [inicio])
  for (const k of chega) if (DE_PASSAR.has(usos[k]) || k === inicio) for (const v of vizinhos[k]) chega.add(v)
  const semPassarPorQuarto = new Set(chega)
  // Na casa de salão medieval a câmara de dentro abre para a do lado, e a tina para o quarto: um quarto no caminho, só um.
  if (planta.estrategia === 'salao' && epoca === 'medieval') for (const k of [...chega]) if (usos[k] === 'quarto') for (const v of vizinhos[k]) if (usos[v] === 'quarto' || usos[v] === 'banheiro') chega.add(v)
  usos.forEach((uso, k) => {
    if (!chega.has(k)) saida.push({ regra: 'semPorta', uso, numero: 0 })
  })
  usos.forEach((uso, k) => {
    if (uso !== 'banheiro') return
    if (![...vizinhos[k]].every((v) => CIRCULACAO.has(usos[v]) || usos[v] === 'quarto')) saida.push({ regra: 'banheiroNoLugarErrado', uso, numero: 0 })
  })
  // 24/12/2026: a porta da rua é da loja (ou do hall colado nela); até aqui o mercador recebia o freguês na sala.
  const loja = usos.indexOf('loja')
  const naRua = inicio !== undefined && (inicio === loja || (usos[inicio] === 'hall' && vizinhos[inicio].has(loja)))
  if (loja >= 0 && !naRua) saida.push({ regra: 'lojaLongeDaRua', uso: 'loja', numero: 0 })
  if (planta.estrategia === 'salao' && loja < 0 && inicio !== sala) saida.push({ regra: 'ruaForaDoSalao', numero: 0 })
  // Item 10 do conselho dos cômodos. A oficina abre na parede de fora, fora do quintal (`portasDeFora.ts`), e pede 3 casas dela.
  const abre = (a: UsoDoComodo, b: UsoDoComodo): boolean => usos.some((u, k) => u === a && [...vizinhos[k]].some((v) => usos[v] === b))
  // Na casa do mercador o corredor sai da loja, e a sala abre para ela: ali não há volta.
  if (sala >= 0 && loja < 0 && usos.includes('corredor') && !abre('salaDeEstar', 'corredor')) saida.push({ regra: 'salaSemCorredor', numero: 0 })
  if (loja >= 0 && usos.includes('deposito') && !abre('deposito', 'loja')) saida.push({ regra: 'depositoLongeDaLoja', uso: 'deposito', numero: 0 })
  usos.forEach((uso, k) => {
    const deFora = uso === 'oficina' ? maiorBeira(planta.comodos[k].casas, grade) : N.beiraDaOficina
    if (deFora < N.beiraDaOficina) saida.push({ regra: 'oficinaSemRua', uso, numero: deFora })
  })
  const andado = andarDe(planta, grade, [entrada.casa])
  usos.forEach((uso, k) => {
    if (uso !== 'quarto') return
    const perto = Math.min(...planta.comodos[k].casas.map((i) => andado.get(i) ?? Number.POSITIVE_INFINITY))
    if (perto < N.quartoLongeDaRua) saida.push({ regra: 'quartoNaEntrada', uso, numero: perto })
  })
  /** As casas andadas do cômodo `k` ao mais perto dos `alvos`, pelas portas. */
  const longe = (k: number, alvos: readonly number[]): number => {
    const d = andarDe(planta, grade, planta.comodos[k].casas)
    return Math.min(...alvos.flatMap((a) => planta.comodos[a].casas.map((i) => d.get(i) ?? Number.POSITIVE_INFINITY)))
  }
  const cozinhas = fechados.filter((k) => usos[k] === 'cozinha')
  const jantares = fechados.filter((k) => usos[k] === 'jantar')
  const comer = jantares.length > 0 ? jantares : fechados.filter((k) => usos[k] === 'salaDeEstar')
  for (const k of cozinhas) {
    const d = comer.length > 0 ? longe(k, comer) : 0
    if (d > N.pertoAte) saida.push({ regra: 'cozinhaLonge', uso: 'cozinha', numero: d })
  }
  for (const k of fechados) {
    const d = DE_COMIDA.has(usos[k]) && cozinhas.length > 0 ? longe(k, cozinhas) : 0
    if (d > N.pertoAte) saida.push({ regra: 'despensaLonge', uso: usos[k], numero: d })
  }
  for (const uso of planta.programa.tipo === 'umComodo' ? O_BASICO.slice(0, 1) : O_BASICO) if (!usos.includes(uso)) saida.push({ regra: 'semOBasico', uso, numero: 0 })
  for (const uso of new Set(usos)) {
    const n = usos.filter((u) => u === uso).length
    if (n > (ATE_QUANTOS[uso] ?? 1)) saida.push({ regra: 'repetido', uso, numero: n })
  }
  if (epoca === 'moderno' && !usos.includes('banheiro') && (padrao !== 'pobre' || total >= N.banheiroDoPobreAPartirDe)) saida.push({ regra: 'semBanheiro', numero: total })
  if (aprovadaPeloDono({ tipo: planta.marca.tipo, epoca, padrao }, medidaDasCasas(planta.comodos.flatMap((c) => c.casas), colunas))) return saida
  // Os itens 12 e 13 do conselho dos cômodos: valem em toda casa que o dono ainda não aprovou.
  if (padrao === 'rico' && sala >= 0 && areas[sala] < N.salaDoRico * maior) saida.push({ regra: 'salaDoRico', uso: 'salaDeEstar', numero: areas[sala] / maior })
  const daGuardada = Math.min(...fechados.filter((k) => usos[k] === 'salaDeEstar' || usos[k] === 'cozinha').map((k) => areas[k]))
  for (const k of fechados) if ((usos[k] === 'biblioteca' || usos[k] === 'adega') && areas[k] > daGuardada) saida.push({ regra: 'guardadaGrande', uso: usos[k], numero: areas[k] / daGuardada })
  const quartos = fechados.filter((k) => usos[k] === 'quarto')
  if (padrao !== 'pobre' || quartos.length > N.quartoPorQuartoAte) for (const k of quartos) if (!semPassarPorQuarto.has(k)) saida.push({ regra: 'quartoPorQuarto', uso: 'quarto', numero: 0 })
  // A de um quarto só que completa a tela já entrou por último, e o cartão diz o que falta (`escolhaDaTela.ts`).
  if (planta.programa.umQuartoSo !== true && faltaQuarto(planta.programa)) saida.push({ regra: 'poucosQuartos', uso: 'quarto', numero: quartos.length })
  // A de quintal maior já entrou na tela por último, no lugar de cartão nenhum (`escolhaDaTela.ts`).
  if (planta.quintalMaior !== true && quintalPassaDaCasa(planta.comodos, planta.programa)) saida.push({ regra: 'quintalDemais', uso: 'quintal', numero: doQuintalDe(planta.comodos) / total })
  return saida
}

const casasDe = (comodos: PlantaGerada['comodos'], serve: (uso: UsoDoComodo) => boolean): number => comodos.reduce((s, c) => s + (serve(c.comodo.uso) ? c.casas.length : 0), 0)
const doQuintalDe = (comodos: PlantaGerada['comodos']): number => casasDe(comodos, (uso) => uso === 'quintal')

/** O quintal é maior que a casa, e o lote pede uma casa maior que esta. */
export function quintalPassaDaCasa(comodos: PlantaGerada['comodos'], programa: PlantaGerada['programa']): boolean {
  const casa = casasDe(comodos, (uso) => uso !== 'quintal')
  return doQuintalDe(comodos) > casa && casa < casaQueOLotePede(programa)
}

/** Quantas casas seguidas do cômodo encostam na parede de fora, no melhor lado dele. */
function maiorBeira(casas: readonly number[], { colunas, linhas, dentro }: GradeDaPlanta): number {
  const naRua = (c: number, l: number): boolean => c < 0 || l < 0 || c >= colunas || l >= linhas || dentro[l * colunas + c] !== 1
  let maior = 0
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const n = casas.filter((i) => naRua((i % colunas) + dx, Math.floor(i / colunas) + dy)).length
    maior = Math.max(maior, n)
  }
  return maior
}

function paresDaAresta(dono: ReadonlyMap<number, number>, colunas: number, chave: number): [number | undefined, number | undefined] {
  const [a, b] = casasDaArestaNaGrade(colunas, chave)
  return [dono.get(a), dono.get(b)]
}

/** As casas andadas de `de` até cada casa, pelas portas (abertas ou não) e pelas bocas sem parede. */
function andarDe(planta: PlantaGerada, grade: GradeDaPlanta, de: readonly number[]): Map<number, number> {
  const portas = new Set(planta.portas.flatMap((p) => p.arestas))
  const paredes = new Set(planta.paredes.filter((c) => !portas.has(c)))
  const visto = new Map<number, number>(de.map((i) => [i, 0]))
  for (const [i, d] of visto) {
    const c = i % grade.colunas
    for (const j of [c > 0 ? i - 1 : -1, c < grade.colunas - 1 ? i + 1 : -1, i - grade.colunas, i + grade.colunas]) {
      if (j < 0 || grade.dentro[j] !== 1 || visto.has(j)) continue
      if (!paredes.has(arestaDaGrade(grade.colunas, i, j))) visto.set(j, d + 1)
    }
  }
  return visto
}

/** O banheiro divide uma parede com a sala: não é falta (a casa estreita não tem outro jeito), mas a tela o mostra por último. */
export function banheiroEncostaNaSala(comodos: PlantaGerada['comodos'], colunas: number): boolean {
  const daSala = new Set(comodos.find((c) => c.comodo.uso === 'salaDeEstar')?.casas ?? [])
  const encosta = (i: number): boolean => [i % colunas > 0 ? i - 1 : -1, i % colunas < colunas - 1 ? i + 1 : -1, i - colunas, i + colunas].some((j) => daSala.has(j))
  return comodos.some((c) => c.comodo.uso === 'banheiro' && c.casas.some(encosta))
}
