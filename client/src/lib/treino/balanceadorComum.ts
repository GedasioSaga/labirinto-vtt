import { maximoComposto } from '../ajusteDaFicha'
import { ABA_DAS_TECNICAS } from '../batalha/leituraDaFicha'
import { cartaoComTextoGerado } from '../batalha/mecanica/textoGerado'
import { FORCA_MAX, FORCA_MIN, forcaDe, forcaNoPasso, numeroDaFicha, type CartaoDaFicha, type MecanicaGuardada, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida } from '../vidaDaFicha'
import type { LadoDoTreino, LutadoresDoTreino } from './mesaEmMemoria'
import { ehRegistro } from './protocoloDasLutas'

/**
 * O BALANCEADOR DE "COMPARAR E BALANCEAR" (docs/design/balanceamento/NOTAS.md):
 * o que a página e o worker dividem — os tipos do pedido e da resposta, o
 * ajuste de uma ficha (HP, Escudo, Dano, Atributos) e as contas de
 * estatística. Sem o motor da luta: a página importa este arquivo sem levar a
 * batalha para o pacote dela (o motor fica em `balanceador.ts`, no worker).
 */

/** Quantas lutas um teste pode ter (o seletor "Lutas por teste"). */
export const LUTAS_POR_TESTE = [100, 200, 500] as const // `as const`: a tupla de literais vira o tipo `LutasPorTeste`, não é cast
export type LutasPorTeste = (typeof LUTAS_POR_TESTE)[number]

/** Lutas por tentativa do resolvedor: o motor de verdade é ~100x mais lento que o do protótipo (NOTAS.md, "Velocidade"). */
export const LUTAS_POR_TENTATIVA = 40
/** Lutas novas da conferência. */
export const LUTAS_DA_CONFERENCIA = 200

/**
 * Os botões do "Achar os números": o HP vem ligado; os outros, só se o mestre ligar. `tecnicas` (pedido do dono de
 * 30/11): os números das técnicas montadas do inimigo (o dano fixo e o da fórmula; o custo de SP quando o SP acaba antes).
 */
export type BotaoDoAjuste = 'hp' | 'escudo' | 'dano' | 'atributos' | 'tecnicas'
export const BOTOES_DO_AJUSTE: readonly BotaoDoAjuste[] = ['hp', 'escudo', 'dano', 'atributos', 'tecnicas']
export const NOME_DO_BOTAO: Readonly<Record<BotaoDoAjuste, string>> = { hp: 'HP', escudo: 'Escudo', dano: 'Dano', atributos: 'Atributos', tecnicas: 'Técnicas' }

/**
 * O ajuste do resolvedor sobre uma ficha: HP × `hp` (o máximo de hoje, com a
 * força), Escudo + `escudo`, dano × `dano` (pela força do NPC, de ×0,5 a ×2),
 * cada atributo × `atributos`, o dano base de cada técnica montada × `tecnicas`
 * e o custo de SP de cada técnica montada × `custo`.
 */
export interface AjusteDaFicha {
  hp: number
  escudo: number
  dano: number
  atributos: number
  tecnicas: number
  custo: number
}

export const AJUSTE_NEUTRO: Readonly<AjusteDaFicha> = { hp: 1, escudo: 0, dano: 1, atributos: 1, tecnicas: 1, custo: 1 }

/** O HP sai de 10 em 10, como o protótipo arredonda. */
const HP_EM_PASSOS_DE = 10
const HP_MINIMO = 10
/** O máximo composto cresce com a base: 4 correções chegam ao alvo dentro do arredondamento. */
const CORRECOES_DO_HP = 4

/** O ajuste que não muda nada (a proposta igual à de hoje). */
export function ajusteNeutro(ajuste: AjusteDaFicha): boolean {
  return ajuste.hp === 1 && ajuste.escudo === 0 && ajuste.dano === 1 && ajuste.atributos === 1 && ajuste.tecnicas === 1 && ajuste.custo === 1
}

// ───────────────────────────────────────────────────────────────────────────
// Os números das técnicas (o botão "Técnicas")
// ───────────────────────────────────────────────────────────────────────────

/** A fórmula que é só um número ("800", o dano fixo como o editor grava). */
const SO_UM_NUMERO = /^\s*(\d+(?:[.,]\d+)?)\s*$/u
/** Dano e custo escalados nunca descem disto (a técnica continua batendo e custando). */
const MINIMO_ESCALADO = 1

/**
 * Um número da peça (`NumeroSimples` ou o "% do máximo/atual" do custo, como a mecânica guardada o tem) × `fator`: o fixo e a
 * fórmula que é só um número saem arredondados (no mínimo 1); a fórmula de verdade vira "(fórmula) * N / 100", que a
 * leitura da fórmula entende; o "%" do custo sai arredondado. Outra forma volta igual (`mudou: false`).
 */
function numeroEscalado(numero: unknown, fator: number, aceitaPorcento: boolean): { valor: unknown; mudou: boolean } {
  if (!ehRegistro(numero)) return { valor: numero, mudou: false }
  const escalar = (valor: number): number => Math.max(MINIMO_ESCALADO, Math.round(valor * fator))
  if (typeof numero.fixo === 'number') return { valor: { ...numero, fixo: escalar(numero.fixo) }, mudou: true }
  if (typeof numero.formula === 'string') {
    const so = SO_UM_NUMERO.exec(numero.formula)
    const formula = so === null ? `(${numero.formula}) * ${Math.round(fator * 100)} / 100` : String(escalar(Number.parseFloat(so[1].replace(',', '.'))))
    return { valor: { ...numero, formula }, mudou: true }
  }
  if (aceitaPorcento && typeof numero.porcento === 'number') return { valor: { ...numero, porcento: escalar(numero.porcento) }, mudou: true }
  return { valor: numero, mudou: false }
}

/** O dano base da mecânica guardada escala (fixo ou fórmula; o "% da vida do alvo" não)? */
function danoQueEscala(mecanica: MecanicaGuardada): boolean {
  return ehRegistro(mecanica.dano) && numeroEscalado(mecanica.dano.base, 2, false).mudou
}

/** Algum custo de SP (ao usar ou por vez) da mecânica guardada escala? */
function custoQueEscala(mecanica: MecanicaGuardada): boolean {
  return Array.isArray(mecanica.custos) && mecanica.custos.some((custo: unknown) => ehRegistro(custo) && custo.recurso === 'sp' && numeroEscalado(custo.quanto, 2, true).mudou)
}

/** A mecânica guardada com o dano base × `tecnicas` e os custos de SP × `custo`; nada a mudar = a MESMA mecânica. */
function mecanicaEscalada(mecanica: MecanicaGuardada, tecnicas: number, custo: number): MecanicaGuardada {
  let nova: MecanicaGuardada = mecanica
  if (tecnicas !== 1 && ehRegistro(mecanica.dano)) {
    const base = numeroEscalado(mecanica.dano.base, tecnicas, false)
    if (base.mudou) nova = { ...nova, dano: { ...mecanica.dano, base: base.valor } }
  }
  if (custo !== 1 && Array.isArray(mecanica.custos)) {
    let mudou = false
    const custos = mecanica.custos.map((item: unknown) => {
      if (!ehRegistro(item) || item.recurso !== 'sp') return item
      const quanto = numeroEscalado(item.quanto, custo, true)
      if (quanto.mudou) mudou = true
      return quanto.mudou ? { ...item, quanto: quanto.valor } : item
    })
    if (mudou) nova = { ...nova, custos }
  }
  return nova
}

/** As técnicas da ficha: a aba das técnicas inteira e, nas outras abas, os subcartões (as técnicas da transformação). */
function cartoesDeTecnica(personagem: Pick<Personagem, 'abas'>): CartaoDaFicha[] {
  const lista: CartaoDaFicha[] = []
  const juntar = (cartoes: readonly CartaoDaFicha[], ehTecnica: boolean): void => {
    for (const cartao of cartoes) {
      if (ehTecnica) lista.push(cartao)
      juntar(cartao.subcartoes, true)
    }
  }
  for (const [aba, cartoes] of Object.entries(personagem.abas)) juntar(cartoes, aba === ABA_DAS_TECNICAS)
  return lista
}

/** As técnicas que o ajuste mudou (a mecânica de `depois` não é a de `antes`), o cartão de antes e o de depois pelo id. */
export function tecnicasMudadas(antes: Pick<Personagem, 'abas'>, depois: Pick<Personagem, 'abas'>): { antes: CartaoDaFicha; depois: CartaoDaFicha }[] {
  const deAntes = new Map(cartoesDeTecnica(antes).map((cartao) => [cartao.id, cartao]))
  const pares: { antes: CartaoDaFicha; depois: CartaoDaFicha }[] = []
  for (const cartao of cartoesDeTecnica(depois)) {
    const velho = deAntes.get(cartao.id)
    if (velho !== undefined && velho.mecanica !== cartao.mecanica) pares.push({ antes: velho, depois: cartao })
  }
  return pares
}

/** O que o botão "Técnicas" alcança na ficha: técnicas montadas com dano fixo ou de fórmula, e com custo de SP. */
export function tecnicasQueEscalam(personagem: Pick<Personagem, 'abas'>): { dano: number; custo: number } {
  let dano = 0
  let custo = 0
  for (const cartao of cartoesDeTecnica(personagem)) {
    if (cartao.mecanica === undefined) continue
    if (danoQueEscala(cartao.mecanica)) dano += 1
    if (custoQueEscala(cartao.mecanica)) custo += 1
  }
  return { dano, custo }
}

/**
 * As abas com as técnicas montadas escaladas. O texto do cartão (Dano, Custo) segue a mecânica pelo ponto único que o
 * escreve (`cartaoComTextoGerado`); sem sistema, só a mecânica muda. O cartão de texto (sem mecânica) fica igual.
 */
function abasEscaladas(abas: Personagem['abas'], tecnicas: number, custo: number, sistema: SistemaDeRpg | null): Personagem['abas'] {
  const escalar = (cartoes: readonly CartaoDaFicha[], ehTecnica: boolean): CartaoDaFicha[] =>
    cartoes.map((cartao) => {
      const subcartoes = escalar(cartao.subcartoes, true)
      const comSub = subcartoes.some((sub, i) => sub !== cartao.subcartoes[i]) ? { ...cartao, subcartoes } : cartao
      if (!ehTecnica || cartao.mecanica === undefined) return comSub
      const mecanica = mecanicaEscalada(cartao.mecanica, tecnicas, custo)
      if (mecanica === cartao.mecanica) return comSub
      const depois = { ...comSub, mecanica }
      return sistema === null ? depois : cartaoComTextoGerado(comSub, depois, sistema, 'tecnica')
    })
  return Object.fromEntries(Object.entries(abas).map(([aba, cartoes]) => [aba, escalar(cartoes, aba === ABA_DAS_TECNICAS)]))
}

/** O Escudo do sistema (One Piece: `escudo`); `null` = o sistema não tem. */
export function idDoEscudo(sistema: SistemaDeRpg | null): string | null {
  return sistema?.recursos.find((recurso) => recurso.id === 'escudo')?.id ?? null
}

/** O HP máximo da ficha como a batalha lê (força e modificadores); `null` = o sistema não tem HP. */
export function hpMaximo(personagem: Personagem, sistema: SistemaDeRpg | null): number | null {
  const vida = recursoDeVida(sistema)
  return vida === null ? null : maximoComposto(personagem, vida.id).total
}

/** O Escudo de agora (0 sem Escudo no sistema). */
export function escudoDe(personagem: Personagem, sistema: SistemaDeRpg | null): number {
  const id = idDoEscudo(sistema)
  return id === null ? 0 : Math.max(0, numeroDaFicha(personagem.recursos, id))
}

/** De quanto a força pode multiplicar o dano a partir da de hoje: [mínimo, máximo]. Jogador não tem força: [1, 1]. */
export function faixaDoDano(personagem: Personagem): [number, number] {
  if (personagem.tipo !== 'npc') return [1, 1]
  const hoje = forcaDe(personagem)
  return [FORCA_MIN / hoje, FORCA_MAX / hoje]
}

/**
 * A ficha com o ajuste, para lutar ou para virar variação: a força nova (o
 * dano), os atributos multiplicados, o HP máximo levado a `hoje × hp` (a base
 * é recalculada porque a força também multiplica o HP) e cheio, e o Escudo
 * somado. Ajuste neutro devolve a MESMA ficha. A ficha recebida não muda.
 */
export function ajustarFicha(personagem: Personagem, ajuste: AjusteDaFicha, sistema: SistemaDeRpg | null): Personagem {
  if (ajusteNeutro(ajuste)) return personagem
  let copia: Personagem = { ...personagem }
  if (ajuste.dano !== 1 && personagem.tipo === 'npc') copia.combate = { ...personagem.combate, forca: forcaNoPasso(forcaDe(personagem) * ajuste.dano) }
  if (ajuste.atributos !== 1) {
    copia.atributos = Object.fromEntries(Object.entries(personagem.atributos).map(([id, valor]) => [id, Math.round(valor * ajuste.atributos)]))
  }
  const vida = recursoDeVida(sistema)
  if (vida !== null) {
    const hoje = maximoComposto(personagem, vida.id).total
    const alvo = Math.max(HP_MINIMO, Math.round((hoje * ajuste.hp) / HP_EM_PASSOS_DE) * HP_EM_PASSOS_DE)
    let base = personagem.maximos[vida.id] ?? numeroDaFicha(personagem.recursos, vida.id)
    for (let i = 0; i < CORRECOES_DO_HP && base > 0; i += 1) {
      const lido = maximoComposto({ ...copia, maximos: { ...copia.maximos, [vida.id]: Math.round(base) } }, vida.id).total
      if (lido === alvo || lido <= 0) break
      base = (base * alvo) / lido
    }
    copia.maximos = { ...copia.maximos, [vida.id]: Math.max(1, Math.round(base)) }
    copia = { ...copia, recursos: { ...copia.recursos, [vida.id]: maximoComposto(copia, vida.id).total } }
  }
  const escudo = idDoEscudo(sistema)
  if (ajuste.escudo !== 0 && escudo !== null) {
    const novo = Math.max(0, Math.round((numeroDaFicha(personagem.recursos, escudo) + ajuste.escudo) / HP_EM_PASSOS_DE) * HP_EM_PASSOS_DE)
    copia.recursos = { ...copia.recursos, [escudo]: novo }
  }
  if (ajuste.tecnicas !== 1 || ajuste.custo !== 1) copia.abas = abasEscaladas(personagem.abas, ajuste.tecnicas, ajuste.custo, sistema)
  return copia
}

/** Os lutadores com o ajuste nas cópias cujas fichas de origem estão em `alvos`. */
export function ajustarLutadores(lutadores: LutadoresDoTreino, alvos: ReadonlySet<string>, ajuste: AjusteDaFicha, sistema: SistemaDeRpg | null): LutadoresDoTreino {
  if (ajusteNeutro(ajuste)) return lutadores
  const ajustadas = new Set(lutadores.vagas.filter((vaga) => alvos.has(vaga.origem)).map((vaga) => vaga.personagemId))
  // B8: `...lutadores` leva junto os companions que esperam o dono (as cópias deles não são ajustadas: o alvo é a ficha).
  return {
    ...lutadores,
    personagens: lutadores.personagens.map((personagem) => (ajustadas.has(personagem.id) ? ajustarFicha(personagem, ajuste, sistema) : personagem)),
  }
}

// ───────────────────────────────────────────────────────────────────────────
// Estatística
// ───────────────────────────────────────────────────────────────────────────

/**
 * A mediana "suavizada" dentro do turno (40% das lutas em 2 e 45% em 3 dá
 * 2,7): o resolvedor persegue este número. Com a média, a meta de 10 saía com
 * mediana 9 (NOTAS.md, "O resolvedor").
 */
export function medianaSuave(ordenados: readonly number[]): number {
  const n = ordenados.length
  if (n === 0) return 0
  const meio = n / 2
  let i = 0
  while (i < n) {
    const valor = ordenados[i]
    let j = i
    while (j < n && ordenados[j] === valor) j += 1
    if (j >= meio) return valor - 0.5 + (meio - i) / (j - i)
    i = j
  }
  return ordenados[n - 1]
}

/** O quantil `q` (0 a 1) da lista ordenada, pelo vizinho mais perto. */
export function quantil(ordenados: readonly number[], q: number): number {
  if (ordenados.length === 0) return 0
  const indice = Math.min(ordenados.length - 1, Math.max(0, Math.round(q * (ordenados.length - 1))))
  return ordenados[indice]
}

/** O intervalo de Wilson com 95% de certeza para a proporção `p` em `n` lutas. */
export function wilson(p: number, n: number): [number, number] {
  if (n <= 0) return [0, 1]
  const z = 1.96
  const den = 1 + (z * z) / n
  const centro = (p + (z * z) / (2 * n)) / den
  const meio = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / den
  return [Math.max(0, centro - meio), Math.min(1, centro + meio)]
}

// ───────────────────────────────────────────────────────────────────────────
// O pedido e a resposta
// ───────────────────────────────────────────────────────────────────────────

/** Uma vaga no balanço: as médias por luta. */
export interface VagaNoBalanco {
  vaga: string
  lado: LadoDoTreino
  /** A ficha de onde a cópia veio. */
  origem: string
  nome: string
  hpMaximo: number
  spMaximo: number
  danoCausado: number
  danoSofrido: number
  cura: number
  spGasto: number
  /** Parte das lutas em que caiu (0 a 1) e a rodada média da queda. */
  caiu: number
  caiuNaRodada: number
  /** Parte das lutas em que foi a primeira a cair. */
  primeiro: number
  /** Parte das lutas em que ficou sem SP e a rodada média. */
  semSp: number
  semSpNaRodada: number
  /** A técnica que mais usou e quantas vezes por luta; `null` = não usou nada. */
  maisUsada: { nome: string; vezes: number } | null
  /** B7d (c): sem rank de Agilidade, andou pelo teto do robô (`CASAS_SEM_LIMITE`) em alguma luta. Ausente = não andou assim. */
  andouSemLimite?: true
}

export interface TecnicaNoBalanco {
  nome: string
  lado: LadoDoTreino
  /** O nome de quem usa (a cópia). */
  quem: string
  /** Vezes por luta, em média. */
  vezes: number
}

/** Quantas lutas acabaram neste turno, por quem venceu. */
export interface TurnoNoHistograma {
  turno: number
  a: number
  b: number
  empate: number
}

export interface LutaTipica {
  semente: number
  rodada: number
  vencedor: LadoDoTreino | null
  registro: readonly string[]
}

/** Uma técnica de uma ficha que ficou de fora, com o porquê. */
export interface TecnicaDeFora {
  nome: string
  motivo: string
}

/** As técnicas de uma ficha (a de origem; as cópias somam) que ficaram de fora. */
export interface FichaDeFora {
  origem: string
  nome: string
  tecnicas: readonly TecnicaDeFora[]
}

/** O que o robô ainda não faz (a linha "pula" do registro de cobertura) e onde aparece nas fichas desta luta. */
export interface AindaNaoFaz {
  motivo: string
  /** "Técnica (Ficha)", sem repetir. */
  onde: readonly string[]
}

/**
 * B4 (PLANO do balanceador completo §3.3): o que ficou de fora da luta, montado no worker. Vazio em tudo = "Considerou
 * tudo o que as fichas têm".
 */
export interface CoberturaDoBalanco {
  /** B9: a estratégia do robô destas lutas, pelo nome da tela ("Esperta"): o resultado diz "Estratégia: Esperta". */
  estrategia: string
  /** 1. As opções do menu desligadas, pelo rótulo. */
  desligadas: readonly string[]
  /** 2. O que o robô ainda não faz e as fichas desta luta têm. */
  aindaNao: readonly AindaNaoFaz[]
  /** 3. As técnicas que o robô pula, por ficha, lida a ficha. */
  puladas: readonly FichaDeFora[]
  /** 4. As que o robô sabe usar e ficaram com 0 usos nas N lutas (o motivo, quando conhecido). */
  nuncaUsadas: readonly FichaDeFora[]
}

export interface BalancoDaSerie {
  n: number
  semente: number
  vitorias: { a: number; b: number; empate: number }
  /** Empates pelo teto de rodadas ou de passos. */
  noTeto: number
  mediana: number
  media: number
  q25: number
  q75: number
  p10: number
  p90: number
  histograma: readonly TurnoNoHistograma[]
  /** Média de vagas de pé no fim, de cada lado. */
  dePe: { a: number; b: number }
  vagas: readonly VagaNoBalanco[]
  tecnicas: readonly TecnicaNoBalanco[]
  tipica: LutaTipica | null
  /** B4: o que ficou de fora (as opções desligadas, o que o robô não faz, as técnicas puladas e as nunca usadas). */
  cobertura: CoberturaDoBalanco
}

/** A meta do "Achar os números". */
export interface MetaDoAchar {
  /** Mediana de turnos pedida; `null` = sem meta de duração. */
  turnos: number | null
  /** Vitória dos aliados pedida (0 a 1); `null` = sem meta de vitória. */
  vitoria: number | null
}

/** Uma tentativa da procura (04/12: a mediana e a vitória de cada uma, para o "Como achei" mostrar as duas metas). */
export interface TentativaDoAchar {
  /** A meta que a reta desta tentativa perseguia. */
  meta: 'turnos' | 'vitoria'
  /** Todos os botões da tentativa (a procura mexe em mais de um, para baixo e para cima de ×1). */
  ajuste: AjusteDaFicha
  /** A mediana de turnos e a vitória dos aliados (0 a 1) nas lutas da tentativa. */
  mediana: number
  vitoria: number
  /** Lutas da tentativa: `LUTAS_POR_TENTATIVA` na procura, mais no ajuste fino. */
  n: number
}

export type AvisoDoAchar =
  /** A meta ficou longe com o botão no limite da faixa (no mínimo ou no máximo: a tela lê o lado no ajuste). */
  | { tipo: 'limiteTurnos'; botao: BotaoDoAjuste }
  | { tipo: 'limiteVitoria'; botao: BotaoDoAjuste }
  /** Meta de vitória sem botão de ameaça (Dano, Atributos ou Técnicas): só a duração foi perseguida. */
  | { tipo: 'semAmeaca' }
  /** Meta de duração sem botão de vida (HP ou Escudo), com a de vitória junto: só a vitória foi perseguida. */
  | { tipo: 'semVida' }
  /** Nenhum botão ligado mexe nesta ficha (o Dano é a força de NPC; as Técnicas pedem técnica montada com dano). */
  | { tipo: 'semBotao' }
  /** A meta de turnos passa do teto de rodadas da luta (empate pelo tempo): a procura foi até o teto. */
  | { tipo: 'tetoDaLuta'; rodadas: number }
  /** A meta ficou longe sem botão no limite: mexer mais não aproximou. `chegou` = o mais perto (turnos, ou vitória de 0 a 1). */
  | { tipo: 'longe'; meta: 'turnos' | 'vitoria'; chegou: number }
  /** Botão "Técnicas": nenhum alvo tem técnica montada com dano fixo ou de fórmula (nada a escalar). */
  | { tipo: 'semTecnicas' }
  /**
   * Botão "Técnicas": na luta de hoje o SP do alvo acabava na rodada `rodada` (mediana) de uma luta de `mediana` turnos;
   * o custo de SP das técnicas foi × `custo` antes de procurar o dano. Informa, não baixa a confiança.
   */
  | { tipo: 'spAcaba'; rodada: number; mediana: number; custo: number }

/** Os avisos que só informam (não dizem que a busca falhou). */
export function avisoSoInforma(aviso: AvisoDoAchar): boolean {
  return aviso.tipo === 'semAmeaca' || aviso.tipo === 'semVida' || aviso.tipo === 'spAcaba'
}

export interface ConferenciaDoAchar {
  n: number
  mediana: number
  q25: number
  q75: number
  vitoria: number
  vitoriaMin: number
  vitoriaMax: number
}

export interface PropostaDoAchar {
  ajuste: AjusteDaFicha
  tentativas: readonly TentativaDoAchar[]
  /** A luta de hoje (a primeira medida). */
  hoje: { mediana: number; vitoria: number }
  conferencia: ConferenciaDoAchar
  avisos: readonly AvisoDoAchar[]
  /**
   * Botão "Técnicas": usos por luta de cada técnica dos alvos (id do cartão → vezes, as cópias somadas) nas lutas da
   * conferência, para a proposta dizer qual técnica pesa mais. Vazio com o botão desligado.
   */
  usosDasTecnicas: Readonly<Record<string, number>>
  /**
   * B9b (sobra 1 do P4): o dano por luta que cada técnica dos alvos tirou do outro lado nas lutas da conferência (o
   * contador por técnica do `lutaContada`): o "pesa mais" pelo dano real. Ausente com o botão desligado (ou proposta de
   * antes da B9b: a tela volta à estimativa usos × dano da proposta).
   */
  danoDasTecnicas?: Readonly<Record<string, number>>
}

/** Um passo do progresso: lutas feitas, total previsto e a frase da fase ("Tentativa 3: HP ×2,45 dá 9,6 turnos"). */
export type AvisoDoBalanceador = (feitas: number, total: number, fase: string) => void

/**
 * A régua do pedido do dono (04/12): a proposta chegou na meta com a mediana conferida a até 1,5 turno e a vitória a até
 * 10 pontos. Uma régua só para a procura (o aviso de "longe"), a tela (a confiança e os avisos) e a bateria.
 */
export const TOLERANCIA_DO_PEDIDO: Readonly<{ turnos: number; vitoria: number }> = { turnos: 1.5, vitoria: 0.1 }

/** O que a tela mostra da proposta: o nível da confiança e os avisos, pela conferência (as 200 lutas novas). */
export interface LeituraDaProposta {
  nivel: 'alta' | 'media' | 'baixa'
  avisos: readonly AvisoDoAchar[]
  /** Quanto a conferência ficou da meta: turnos e pontos de vitória (0 na meta não pedida). */
  faltaTurnos: number
  faltaVitoria: number
}

/** Os avisos que dizem "não chegou": dentro da régua eles contradizem a conferência e saem. */
const AVISOS_DE_DISTANCIA: ReadonlySet<AvisoDoAchar['tipo']> = new Set(['longe', 'limiteTurnos', 'limiteVitoria'])

export function lerProposta(proposta: PropostaDoAchar, turnos: number | null, vitoria: number | null): LeituraDaProposta {
  const { conferencia } = proposta
  const faltaTurnos = turnos === null ? 0 : Math.abs(conferencia.mediana - turnos)
  const faltaVitoria = vitoria === null ? 0 : Math.abs(conferencia.vitoria - vitoria)
  const dentro = faltaTurnos <= TOLERANCIA_DO_PEDIDO.turnos && faltaVitoria <= TOLERANCIA_DO_PEDIDO.vitoria
  const avisos = dentro ? proposta.avisos.filter((aviso) => !AVISOS_DE_DISTANCIA.has(aviso.tipo)) : proposta.avisos
  const nivel = !dentro || avisos.some((aviso) => !avisoSoInforma(aviso)) ? 'baixa' : faltaTurnos <= 0.6 && faltaVitoria <= 0.05 ? 'alta' : 'media'
  return { nivel, avisos, faltaTurnos, faltaVitoria }
}
