import { atributoComposto, maximoComposto, partesDoDanoDaForma } from '../ajusteDaFicha'
import { normalizar } from '../normalizar'
import { FORCA_PADRAO, aplicarForca, forcaDe, numeroDaFicha, type CartaoDaFicha, type Personagem } from '../personagem'
import type { AtributoDoSistema, SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida, recursoDoCusto, recursoDoEscudo, vidaDoPersonagem } from '../vidaDaFicha'
import { acumuladoresDoPersonagem } from './acumuladorNaBatalha'
import { ALVO_DO_DANO, partesDoBonus, valorComAsPartes, type BonusDaBatalha, type ParteDoBonus } from './combate'
import { valoresDaFicha } from './valoresDaFicha'

/**
 * O DANO DA FICHA, F2 (seção 3.2 de docs/planos/batalha-one-piece-f2-plano.md):
 * a fórmula livre do cartão ("(Força + 20) + Dano da Arma") vira número com a
 * conta ao lado. Gramática pequena, descida recursiva, SEM `eval`:
 *
 *   soma    := produto (("+" | "-") produto)*
 *   produto := unario (("*" | "x" | "×" | "/") unario)*
 *   unario  := "-" unario | primario
 *   primario:= (numero | variavel | "(" soma ")") enfeite*
 *
 * Variáveis (sem acento e sem caixa): o nome ou a abreviação de cada atributo
 * do sistema (o TOTAL, `atributoComposto`), e "dano da arma", "dano de arma"
 * ou "arma" (o campo Dano da arma, lido pela mesma gramática, sem arma
 * dentro), e "dano da bala" (o dano da bala escolhida na mira; 0 sem bala).
 * Enfeite depois de número ou variável: "de dano", "de dano base",
 * "dano", "base", "pontos"; "de" + palavra desconhecida vira rótulo da conta
 * ("50 de queimadura" = "50 queimadura"). Qualquer outra palavra, dado
 * ("1d6") ou sobra = `naoEntende`: leitura errada é pior que vazia (R3).
 *
 * L4 (FOR, laboratório de mecânicas): as variáveis da batalha, lidas na hora
 * como os Valores da ficha: "Vida", "Vida máxima", "Vida que falta", "SP",
 * "SP máximo", "SP que falta" e "Escudo", de quem usa (ou "de quem usa" no
 * fim) e "do alvo" (do alvo do golpe: sem ele, `precisaAlvo`), e o nível de
 * agora de cada acumulador de quem usa pelo nome ("Fúria"). O atributo do
 * sistema com o mesmo nome vence (`variaveisEscondidasPeloAtributo` avisa).
 *
 * Antes da gramática: sai a pontuação final ("30 de dano." , "base;") e o
 * rótulo "Dano:" / "Dano 1:"; com várias partes rotuladas na mesma célula,
 * lê só a primeira e avisa (`aviso`). Texto antes do primeiro rótulo = não lê.
 * Atalho antes da gramática: "N% de/da vida/HP (atual/máxima) do alvo".
 * Resultado arredondado para BAIXO, nunca negativo.
 *
 * Puro: sem store, sem rede.
 */

export interface ContextoDaFormula {
  personagem: Personagem
  sistema: SistemaDeRpg
  /** A arma escolhida para o golpe; `null` = nenhuma. */
  arma: CartaoDaFicha | null
  /** A vida do alvo, quando quem calcula pode vê-la; `null` = não sabe (o jogador nunca vê a do NPC). */
  vidaDoAlvo: AlvoDaFormula | null
  /**
   * L4 (FOR): o nível de agora de cada acumulador de quem usa (`CombateDoPersonagem.acumuladores`, id → nível), que a
   * fórmula lê pelo nome do acumulador. Ausente (fora da batalha, a prévia do editor) = nível 0, como fora do mapa.
   */
  acumuladores?: Readonly<Record<string, number>>
  /**
   * A bala escolhida na mira (`BalaDaArma`, só nome e dano). No Atacar
   * (`danoDoAtaque`) muda o "Dano da arma". Numa fórmula que diz "Dano da
   * Bala" (tipos de habilidade F1), é o número da bala ("+15" = 15) e o "Dano
   * da arma" fica o da arma sozinha. Ausente ou `null` = sem bala especial
   * ("Dano da Bala" = 0).
   */
  bala?: { nome: string; dano: string } | null
  /**
   * Tipos de habilidade F2: o que os selos de quem age somam
   * (`bonusDaBatalha`). Atributo: entra no total dele com o nome do selo na
   * conta ("160 Força +20 (Fúria)"); "dano": no fim da sugestão ("= 165 +30
   * (Fúria) = 195"). Ausente = sem selo (a Saúde e o livro não passam).
   */
  bonusDaBatalha?: BonusDaBatalha
  /**
   * Construtor C4: o modificador do teste de um atributo (o d20 + mod do
   * teste, `modificadorDoTeste`), que a fórmula lê como "mod(Carisma)" (a CD
   * "12 + mod(Carisma)"). Ausente = "mod(...)" não é entendido, como sempre
   * foi (o dano das fichas de hoje não passa por aqui).
   */
  modificador?: (atributoId: string) => number
}

/** Atual e máximo de um recurso, como a fórmula lê (o Escudo não tem máximo: o máximo é o de agora). */
export interface MedidaDaFormula {
  atual: number
  maximo: number
}

/**
 * O alvo como a fórmula o lê: a vida (o "N% da vida do alvo" de sempre) e, L4 (FOR), o SP e o Escudo ("SP do alvo",
 * "Escudo do alvo"). `sp` ou `escudo` ausentes = quem montou não leu: a variável não fecha (nunca vira 0 calado).
 */
export interface AlvoDaFormula extends MedidaDaFormula {
  sp?: MedidaDaFormula | null
  escudo?: number | null
}

export type LeituraDoDano =
  /** "-": habilidade de suporte. */
  | { tipo: 'semDano' }
  /**
   * "(160 Força + 20) + 8 Gram = 188". `aviso` = a leitura deixou algo de
   * fora que a pessoa precisa saber (a célula com "Dano 1:" e "Dano 2:" leu
   * só o primeiro).
   */
  | { tipo: 'valor'; valor: number; conta: string; aviso?: string }
  /** Fala de "Dano da Arma" e não há arma escolhida. */
  | { tipo: 'precisaArma'; conta: string }
  /** "% da vida do alvo" sem a vida do alvo conhecida. */
  | { tipo: 'precisaAlvo' }
  /** Campo vazio ou fora da gramática: digita à mão. */
  | { tipo: 'naoEntende'; texto: string }

// L4 (FOR): o `normalizar` mora em lib/normalizar.ts (a vida da ficha também o usa, sem passar pela fórmula); quem já
// importa daqui continua importando.
export { normalizar }

/** O campo Dano dos cartões (técnica e arma). */
export const CAMPO_DO_DANO = 'dano'
/**
 * O campo "Soma no ataque" da arma (pedido de 31/10/2026, o Vincent atirador):
 * o atributo que o Atacar soma ao Dano da arma, guardado como o nome do
 * atributo. Vazio, ausente (ficha antiga) ou um atributo que o sistema não tem
 * = a Força, como antes (`atributoDoAtaque`).
 */
export const CAMPO_DO_ATRIBUTO_DO_ATAQUE = 'atributoDoAtaque'
/** O atributo do Atacar quando a arma não diz outro, e sempre no ataque desarmado. */
export const ATRIBUTO_PADRAO_DO_ATAQUE = 'Força'
/**
 * Construtor C8 (o Boomerang do Vincent, 09/11: "ele não dá dano, ele é só
 * efeito"): o "Soma no ataque" que diz que a arma NÃO dá dano. O Atacar com
 * ela não tem número: o alvo reage só quando há selo (o do Efeito ou o da
 * mecânica), e o selo pega no acerto.
 */
export const ATAQUE_SO_DE_EFEITO = 'Nada'
/**
 * Bug de 28/11/2026 (item com "Soma no ataque: Nada"): o ataque que soma só o Dano da arma, sem atributo. Só o
 * cartão lido do item escreve (o "Nada" do item dá o dano dele; o "Nada" do cartão de texto é a arma só de efeito).
 */
export const ATAQUE_SEM_ATRIBUTO = 'Sem atributo'
const FORMULA_DO_ATAQUE_SO_DA_ARMA = 'Dano da arma'
/** Q2: o dano do Atacar com arma que não diz outro atributo. Sem arma, só a Força. */
export const FORMULA_DO_ATAQUE = `${ATRIBUTO_PADRAO_DO_ATAQUE} + Dano da arma`
const FORMULA_DO_ATAQUE_SEM_ARMA = ATRIBUTO_PADRAO_DO_ATAQUE
/** Fórmula mais comprida que isto não é fórmula: é descrição. */
const FORMULA_MAX = 200


type Token = { tipo: 'numero'; valor: number; texto: string } | { tipo: 'op'; op: '+' | '-' | '*' | '/' | '(' | ')' } | { tipo: 'palavra'; texto: string; chave: string }

const OPERADORES: Readonly<Record<string, '+' | '-' | '*' | '/' | '(' | ')'>> = { '+': '+', '-': '-', '*': '*', '×': '*', '/': '/', '(': '(', ')': ')' }
const NUMERO = /^\d+(?:[.,]\d+)?/
const PALAVRA = /^\p{L}+/u
/** "1.000" pode ser mil ou um: na dúvida, não entende. */
const MILHAR_AMBIGUO = /^\d+\.\d{3}$/

/** Os tokens do texto; `null` = caractere que a gramática não conhece. */
function tokens(texto: string): Token[] | null {
  const lista: Token[] = []
  let resto = texto.trim()
  while (resto.length > 0) {
    const espacos = /^\s+/.exec(resto)
    if (espacos !== null) {
      resto = resto.slice(espacos[0].length)
      continue
    }
    const op = OPERADORES[resto.charAt(0)]
    if (op !== undefined) {
      lista.push({ tipo: 'op', op })
      resto = resto.slice(1)
      continue
    }
    const numero = NUMERO.exec(resto)
    if (numero !== null) {
      if (MILHAR_AMBIGUO.test(numero[0])) return null
      lista.push({ tipo: 'numero', valor: Number.parseFloat(numero[0].replace(',', '.')), texto: numero[0] })
      resto = resto.slice(numero[0].length)
      continue
    }
    const palavra = PALAVRA.exec(resto)
    if (palavra !== null) {
      lista.push({ tipo: 'palavra', texto: palavra[0], chave: normalizar(palavra[0]) })
      resto = resto.slice(palavra[0].length)
      continue
    }
    return null
  }
  return lista
}

/** Um pedaço já calculado: o número e como ele aparece na conta. */
interface Parcial {
  valor: number
  conta: string
}

/** Erro de leitura que sobe até `lerDano` e vira a saída. */
type Falha = { tipo: 'naoEntende' } | { tipo: 'precisaArma' } | { tipo: 'precisaAlvo' }

/** L4 (FOR): o recurso que uma variável da batalha lê ("Vida…" = hp, "SP…", "Escudo"). */
export type RecursoDaVariavel = 'hp' | 'sp' | 'escudo'
/** L4 (FOR): a primeira palavra de cada variável da batalha e o recurso que ela lê. */
const RECURSO_DA_VARIAVEL: Readonly<Record<string, RecursoDaVariavel>> = { vida: 'hp', hp: 'hp', sp: 'sp', escudo: 'escudo' }

/** L4 (FOR): o recurso de quem usa, lido na ficha de agora; `null` = o sistema não tem. O Escudo: o máximo é o de agora. */
function medidaDaFicha(personagem: Personagem, sistema: SistemaDeRpg, recurso: RecursoDaVariavel): MedidaDaFormula | null {
  if (recurso === 'hp') {
    const vida = recursoDeVida(sistema)
    return vida === null ? null : vidaDoPersonagem(personagem, vida)
  }
  const doSistema = recurso === 'sp' ? recursoDoCusto(sistema, 'sp') : recursoDoEscudo(sistema)
  if (doSistema === null) return null
  const atual = Math.max(0, numeroDaFicha(personagem.recursos, doSistema.id))
  return recurso === 'sp' ? { atual, maximo: maximoComposto(personagem, doSistema.id).total } : { atual, maximo: atual }
}

/**
 * L4 (FOR): o alvo como a fórmula lê ("Vida que falta do alvo", "SP do alvo", "Escudo do alvo"), da ficha dele agora.
 * `null` = o sistema não tem vida (o golpe fica com o número da mira, como no "% da vida do alvo").
 */
export function alvoDaFormula(personagem: Personagem, sistema: SistemaDeRpg): AlvoDaFormula | null {
  const vida = medidaDaFicha(personagem, sistema, 'hp')
  if (vida === null) return null
  return { ...vida, sp: medidaDaFicha(personagem, sistema, 'sp'), escudo: medidaDaFicha(personagem, sistema, 'escudo')?.atual ?? null }
}

/** L4 (FOR): os acumuladores de quem usa pelas palavras do nome (o mais comprido primeiro); nome com número ou símbolo fica de fora. */
function acumuladoresPelasPalavras(personagem: Pick<Personagem, 'abas'>): { id: string; nome: string; palavras: string[] }[] {
  return acumuladoresDoPersonagem(personagem)
    .flatMap((acumulador) => {
      const lista = tokens(acumulador.nome)
      if (lista === null || lista.length === 0) return []
      const palavras = lista.flatMap((token) => (token.tipo === 'palavra' ? [token.chave] : []))
      return palavras.length === lista.length ? [{ id: acumulador.id, nome: acumulador.nome.trim(), palavras }] : []
    })
    .sort((a, b) => b.palavras.length - a.palavras.length)
}

/**
 * L4 (FOR): as palavras da fórmula que seriam variável da batalha (vida, SP, Escudo, o nome de um acumulador) mas que o
 * sistema tem como atributo: o atributo vence, e o editor avisa. Sem repetição, como a pessoa escreveu.
 */
export function variaveisEscondidasPeloAtributo(texto: string, sistema: SistemaDeRpg, personagem: Pick<Personagem, 'abas'> | null): string[] {
  const lista = tokens(semPontuacaoFinal(texto)) ?? []
  const primeiras = new Set([...Object.keys(RECURSO_DA_VARIAVEL), ...(personagem === null ? [] : acumuladoresPelasPalavras(personagem).flatMap((acumulador) => acumulador.palavras.slice(0, 1)))])
  const achadas = new Map<string, string>()
  for (const token of lista) {
    if (token.tipo === 'palavra' && primeiras.has(token.chave) && atributoPelaChave(sistema, token.chave) !== null && !achadas.has(token.chave)) achadas.set(token.chave, token.texto)
  }
  return [...achadas.values()]
}

const ENFEITES: ReadonlySet<string> = new Set(['dano', 'base', 'pontos', 'extra'])

/** O "multiplica" da forma guarda o fator em % (150 = x1,5). */
const PORCENTO = 100

function formatarNumero(valor: number): string {
  return Number.isInteger(valor) ? String(valor) : String(valor).replace('.', ',')
}

/** "dano da bala", "dano de bala", "dano do bala" a partir do token `i`. */
function ehDanoDaBala(lista: readonly Token[], i: number): boolean {
  const [primeira, segunda, terceira] = [lista[i], lista[i + 1], lista[i + 2]]
  return (
    primeira?.tipo === 'palavra' &&
    primeira.chave === 'dano' &&
    segunda?.tipo === 'palavra' &&
    (segunda.chave === 'da' || segunda.chave === 'de' || segunda.chave === 'do') &&
    terceira?.tipo === 'palavra' &&
    terceira.chave === 'bala'
  )
}

/** O atributo de uma palavra já normalizada: o nome, a abreviação ou o id. `null` = o sistema não tem. */
function atributoPelaChave(sistema: SistemaDeRpg, chave: string): AtributoDoSistema | null {
  return sistema.atributos.find((candidato) => normalizar(candidato.nome) === chave || normalizar(candidato.abreviacao) === chave || candidato.id === chave) ?? null
}

/**
 * O atributo que um texto do "Soma no ataque" nomeia, casado como a fórmula
 * casa ("Percepção", "percepcao", "PER"). Vazio, ou um que o sistema não tem
 * = `null`: o Atacar soma a Força.
 */
export function lerAtributoDoAtaque(texto: string, sistema: SistemaDeRpg): AtributoDoSistema | null {
  const chave = normalizar(texto)
  return chave.length === 0 ? null : atributoPelaChave(sistema, chave)
}

/** O texto do "Soma no ataque" diz "Nada" (arma só de efeito, construtor C8)? Sem acento e sem caixa, como os atributos. */
export function ehAtaqueSoDeEfeito(texto: string): boolean {
  return normalizar(texto) === normalizar(ATAQUE_SO_DE_EFEITO)
}

/** Construtor C8: a arma é só de efeito (o "Soma no ataque" diz "Nada"): o Atacar com ela não dá dano. */
export function armaSoDeEfeito(arma: Pick<CartaoDaFicha, 'campos'>): boolean {
  return ehAtaqueSoDeEfeito(arma.campos[CAMPO_DO_ATRIBUTO_DO_ATAQUE] ?? '')
}

/** O atributo que o Atacar com esta arma soma (o campo "Soma no ataque"). `null` = a arma não diz: a Força. */
export function atributoDoAtaque(arma: CartaoDaFicha, sistema: SistemaDeRpg): AtributoDoSistema | null {
  return lerAtributoDoAtaque(arma.campos[CAMPO_DO_ATRIBUTO_DO_ATAQUE] ?? '', sistema)
}

/**
 * A palavra que a gramática lê de volta como este atributo: o nome, a
 * abreviação ou o id, o primeiro que é uma palavra só e que casa com ELE (um
 * nome de duas palavras, "Força de Vontade", a gramática não lê). `null` =
 * nenhum serve.
 */
function palavraDoAtributo(sistema: SistemaDeRpg, atributo: AtributoDoSistema): string | null {
  const candidatas = [atributo.nome, atributo.abreviacao, atributo.id].map((texto) => texto.trim())
  return candidatas.find((texto) => PALAVRA.exec(texto)?.[0] === texto && atributoPelaChave(sistema, normalizar(texto))?.id === atributo.id) ?? null
}

/**
 * A fórmula do Atacar: "Percepção + Dano da arma" com a arma que soma a
 * Percepção; a arma que não diz (ou diz um atributo que o sistema não tem)
 * soma a Força; sem arma, só a Força.
 */
export function formulaDoAtaque(arma: CartaoDaFicha | null, sistema: SistemaDeRpg): string {
  if (arma === null) return FORMULA_DO_ATAQUE_SEM_ARMA
  if (normalizar(arma.campos[CAMPO_DO_ATRIBUTO_DO_ATAQUE] ?? '') === normalizar(ATAQUE_SEM_ATRIBUTO)) return FORMULA_DO_ATAQUE_SO_DA_ARMA
  const atributo = atributoDoAtaque(arma, sistema)
  const palavra = atributo === null ? null : palavraDoAtributo(sistema, atributo)
  return palavra === null ? FORMULA_DO_ATAQUE : `${palavra} + Dano da arma`
}

/** A fórmula fala do "Dano da Bala"? A tela usa para oferecer a escolha da bala também na técnica. */
export function formulaUsaBala(texto: string): boolean {
  const lista = tokens(semPontuacaoFinal(texto))
  return lista !== null && lista.some((_, i) => ehDanoDaBala(lista, i))
}

/** O leitor de uma fórmula. `arma` false = dentro do dano da arma (sem arma de novo). */
class Leitor {
  private i = 0
  falha: Falha | null = null
  /** A fórmula tem "Dano da Bala": então o "Dano da arma" não soma a bala de novo. */
  private readonly falaDaBala: boolean

  constructor(
    private readonly lista: readonly Token[],
    private readonly ctx: ContextoDaFormula,
    private readonly podeArma: boolean,
  ) {
    this.falaDaBala = lista.some((_, i) => ehDanoDaBala(lista, i))
  }

  ler(): Parcial | null {
    const soma = this.soma()
    if (soma === null) return null
    if (this.i < this.lista.length) return this.falhar({ tipo: 'naoEntende' })
    return soma
  }

  private falhar(falha: Falha): null {
    // A primeira falha manda: "precisa de arma" não vira "não entende" no caminho de volta.
    if (this.falha === null) this.falha = falha
    return null
  }

  private olhar(deslocamento = 0): Token | undefined {
    return this.lista[this.i + deslocamento]
  }

  private ehOp(token: Token | undefined, ...ops: string[]): boolean {
    return token !== undefined && token.tipo === 'op' && ops.includes(token.op)
  }

  private soma(): Parcial | null {
    let esquerda = this.produto()
    if (esquerda === null) return null
    for (;;) {
      const token = this.olhar()
      if (!this.ehOp(token, '+', '-') || token === undefined || token.tipo !== 'op') return esquerda
      this.i += 1
      const direita = this.produto()
      if (direita === null) return null
      esquerda =
        token.op === '+'
          ? { valor: esquerda.valor + direita.valor, conta: `${esquerda.conta} + ${direita.conta}` }
          : { valor: esquerda.valor - direita.valor, conta: `${esquerda.conta} - ${direita.conta}` }
    }
  }

  /** O próximo token é de multiplicar ou dividir ("x" conta como vezes)? */
  private operadorDeProduto(): '*' | '/' | null {
    const token = this.olhar()
    if (token === undefined) return null
    if (token.tipo === 'op') return token.op === '*' || token.op === '/' ? token.op : null
    return token.tipo === 'palavra' && token.chave === 'x' ? '*' : null
  }

  private produto(): Parcial | null {
    let esquerda = this.unario()
    if (esquerda === null) return null
    for (;;) {
      const op = this.operadorDeProduto()
      if (op === null) return esquerda
      this.i += 1
      const direita = this.unario()
      if (direita === null) return null
      if (op === '/' && direita.valor === 0) return this.falhar({ tipo: 'naoEntende' })
      esquerda =
        op === '*'
          ? { valor: esquerda.valor * direita.valor, conta: `${esquerda.conta} × ${direita.conta}` }
          : { valor: esquerda.valor / direita.valor, conta: `${esquerda.conta} / ${direita.conta}` }
    }
  }

  private unario(): Parcial | null {
    if (this.ehOp(this.olhar(), '-')) {
      this.i += 1
      const dentro = this.unario()
      return dentro === null ? null : { valor: -dentro.valor, conta: `-${dentro.conta}` }
    }
    return this.primario()
  }

  private primario(): Parcial | null {
    const token = this.olhar()
    if (token === undefined) return this.falhar({ tipo: 'naoEntende' })
    let parcial: Parcial | null
    if (token.tipo === 'numero') {
      this.i += 1
      parcial = { valor: token.valor, conta: formatarNumero(token.valor) }
    } else if (token.tipo === 'op' && token.op === '(') {
      this.i += 1
      const dentro = this.soma()
      if (dentro === null) return null
      if (!this.ehOp(this.olhar(), ')')) return this.falhar({ tipo: 'naoEntende' })
      this.i += 1
      return { valor: dentro.valor, conta: `(${dentro.conta})` }
    } else if (token.tipo === 'palavra') {
      parcial = this.variavel()
    } else {
      return this.falhar({ tipo: 'naoEntende' })
    }
    return parcial === null ? null : this.enfeites(parcial)
  }

  /** "dano da arma", "dano de arma", "arma", "dano da bala", ou um atributo. */
  private variavel(): Parcial | null {
    const primeira = this.olhar()
    if (primeira === undefined || primeira.tipo !== 'palavra') return this.falhar({ tipo: 'naoEntende' })
    if (ehDanoDaBala(this.lista, this.i)) {
      this.i += 3
      return this.danoDaBala()
    }
    const segunda = this.olhar(1)
    const terceira = this.olhar(2)
    const ehDanoDaArma =
      primeira.chave === 'dano' &&
      segunda?.tipo === 'palavra' &&
      (segunda.chave === 'da' || segunda.chave === 'de' || segunda.chave === 'do') &&
      terceira?.tipo === 'palavra' &&
      terceira.chave === 'arma'
    if (ehDanoDaArma || primeira.chave === 'arma') {
      this.i += ehDanoDaArma ? 3 : 1
      return this.danoDaArma()
    }
    // Construtor C4: "mod(Carisma)" só com o modificador no contexto, e nunca no lugar de um atributo chamado "mod".
    if (primeira.chave === 'mod' && this.ctx.modificador !== undefined && atributoPelaChave(this.ctx.sistema, primeira.chave) === null) return this.modDoAtributo(this.ctx.modificador)
    const atributo = atributoPelaChave(this.ctx.sistema, primeira.chave)
    // Kit magnético (PLANO.md D8): sem atributo com o nome, um valor da ficha de quem usa ("Proficiência em Fruta").
    // L4 (FOR): antes dele, as variáveis da batalha e o nível do acumulador pelo nome (o atributo do sistema vence as duas).
    if (atributo === null) {
      const daBatalha = this.variavelDaBatalha()
      if (daBatalha !== undefined) return daBatalha
      return this.nivelDoAcumulador() ?? this.valorDaFicha()
    }
    this.i += 1
    const total = atributoComposto(this.ctx.personagem, atributo.id).total
    // Tipos de habilidade F2: o selo soma no atributo, e a conta diz qual ("160 Força +20 (Fúria)"); F2 (fatia A): o Cego deixa a Percepção em 0 ("→ 0 (Cego)").
    const partes = partesDoBonus(this.ctx.bonusDaBatalha, atributo.id)
    const valor = valorComAsPartes(total, partes)
    return { valor, conta: `${formatarNumero(total)} ${atributo.nome}${textoDoBonus(partes)}` }
  }

  /** As palavras `chaves`, em ordem, a partir do token `k` daqui. */
  private casa(k: number, ...chaves: string[]): boolean {
    return chaves.every((chave, j) => {
      const token = this.olhar(k + j)
      return token !== undefined && token.tipo === 'palavra' && token.chave === chave
    })
  }

  /** L4 (FOR): o recurso que a variável lê no alvo do golpe; `null` = quem montou o alvo não leu esse recurso. */
  private medidaDoAlvo(alvo: AlvoDaFormula, recurso: RecursoDaVariavel): MedidaDaFormula | null {
    if (recurso === 'hp') return alvo
    if (recurso === 'sp') return alvo.sp ?? null
    return alvo.escudo === undefined || alvo.escudo === null ? null : { atual: alvo.escudo, maximo: alvo.escudo }
  }

  /**
   * L4 (FOR): "Vida", "Vida máxima", "Vida que falta", "SP", "SP máximo", "SP que falta" e "Escudo", com "do alvo" ou
   * "de quem usa" no fim (sem nada = de quem usa), lidos na hora ("50 Vida que falta" na conta). `undefined` = não é
   * uma delas (segue para o acumulador e os valores da ficha). O Escudo não tem máximo nem "que falta".
   */
  private variavelDaBatalha(): Parcial | null | undefined {
    const primeira = this.olhar()
    const recurso = primeira !== undefined && primeira.tipo === 'palavra' && Object.hasOwn(RECURSO_DA_VARIAVEL, primeira.chave) ? RECURSO_DA_VARIAVEL[primeira.chave] : undefined
    if (recurso === undefined) return undefined
    let k = 1
    let qual: 'atual' | 'maximo' | 'falta' = 'atual'
    if (this.casa(k, 'que', 'falta')) {
      qual = 'falta'
      k += 2
    } else if (this.casa(k, 'maxima') || this.casa(k, 'maximo') || this.casa(k, 'max')) {
      qual = 'maximo'
      k += 1
    } else if (this.casa(k, 'atual')) k += 1
    const doAlvo = this.casa(k, 'do', 'alvo') || this.casa(k, 'da', 'alvo')
    if (doAlvo) k += 2
    else if (this.casa(k, 'de', 'quem', 'usa')) k += 3
    const rotulo = this.lista
      .slice(this.i, this.i + k)
      .flatMap((token) => (token.tipo === 'palavra' ? [token.texto] : []))
      .join(' ')
    this.i += k
    if (recurso === 'escudo' && qual !== 'atual') return this.falhar({ tipo: 'naoEntende' })
    const { vidaDoAlvo } = this.ctx
    if (doAlvo && vidaDoAlvo === null) return this.falhar({ tipo: 'precisaAlvo' })
    const medida = doAlvo && vidaDoAlvo !== null ? this.medidaDoAlvo(vidaDoAlvo, recurso) : medidaDaFicha(this.ctx.personagem, this.ctx.sistema, recurso)
    if (medida === null) return this.falhar({ tipo: 'naoEntende' })
    const valor = qual === 'atual' ? medida.atual : qual === 'maximo' ? medida.maximo : Math.max(0, medida.maximo - medida.atual)
    return { valor, conta: `${formatarNumero(valor)} ${rotulo}` }
  }

  /** L4 (FOR): o nível de agora de um acumulador de quem usa, pelo nome ("2 Fúria"); fora da batalha, 0. `undefined` = nenhum. */
  private nivelDoAcumulador(): Parcial | undefined {
    for (const acumulador of acumuladoresPelasPalavras(this.ctx.personagem)) {
      if (!this.casa(0, ...acumulador.palavras)) continue
      this.i += acumulador.palavras.length
      const niveis = this.ctx.acumuladores
      const valor = niveis !== undefined && Object.hasOwn(niveis, acumulador.id) ? (niveis[acumulador.id] ?? 0) : 0
      return { valor, conta: `${formatarNumero(valor)} ${acumulador.nome}` }
    }
    return undefined
  }

  /**
   * Kit magnético (PLANO.md D8): o valor da ficha (a peça "Valores da ficha" das técnicas de quem usa), lido
   * na hora; o nome de várias palavras casa inteiro, o mais comprido primeiro ("1 Proficiência em Fruta" na conta).
   */
  private valorDaFicha(): Parcial | null {
    for (const valor of valoresDaFicha(this.ctx.personagem)) {
      const casa = valor.palavras.every((palavra, k) => {
        const token = this.olhar(k)
        return token !== undefined && token.tipo === 'palavra' && token.chave === palavra
      })
      if (!casa) continue
      this.i += valor.palavras.length
      return { valor: valor.n, conta: `${formatarNumero(valor.n)} ${valor.nome}` }
    }
    return this.falhar({ tipo: 'naoEntende' })
  }

  /** Construtor C4: "mod(Carisma)" = o modificador do teste de quem usa ("+2 mod(Carisma)" na conta). */
  private modDoAtributo(modificador: (atributoId: string) => number): Parcial | null {
    const [abre, nome, fecha] = [this.olhar(1), this.olhar(2), this.olhar(3)]
    if (!this.ehOp(abre, '(') || nome === undefined || nome.tipo !== 'palavra' || !this.ehOp(fecha, ')')) return this.falhar({ tipo: 'naoEntende' })
    const atributo = atributoPelaChave(this.ctx.sistema, nome.chave)
    if (atributo === null) return this.falhar({ tipo: 'naoEntende' })
    this.i += 4
    const valor = modificador(atributo.id)
    return { valor, conta: `${valor < 0 ? '' : '+'}${formatarNumero(valor)} mod(${atributo.nome})` }
  }

  /**
   * O "Dano da arma". Com bala escolhida (`ctx.bala`): "+15" soma ao da arma
   * ("20 Rosa Fúnebre + 15 Bala de Prata"), "40" troca o da arma ("40 Bala
   * Explosiva"); bala sem dano = o da arma.
   */
  private danoDaArma(): Parcial | null {
    if (!this.podeArma) return this.falhar({ tipo: 'naoEntende' })
    const { arma } = this.ctx
    // Com "Dano da Bala" na mesma fórmula, a bala já entra por lá: aqui, só a arma.
    const bala = this.falaDaBala ? null : this.ctx.bala
    if (arma === null) return this.falhar({ tipo: 'precisaArma' })
    const nomeDaBala = bala === undefined || bala === null ? '' : bala.nome.trim() || 'Bala'
    const lista = bala === undefined || bala === null ? [] : tokens(semPontuacaoFinal(bala.dano))
    if (lista === null) return this.falhar({ tipo: 'naoEntende' })
    const [sinal, ...resto] = lista
    const daArma = (): Parcial | null => this.trecho(tokens(semPontuacaoFinal(arma.campos[CAMPO_DO_DANO] ?? '')), arma.nome.trim() || 'Arma')
    // Sem bala, bala sem dano, ou só "-"/"+": o dano da arma.
    if (sinal === undefined || (sinal.tipo === 'op' && (sinal.op === '+' || sinal.op === '-') && resto.length === 0)) return daArma()
    if (sinal.tipo !== 'op' || (sinal.op !== '+' && sinal.op !== '-')) return this.trecho(lista, nomeDaBala)
    const base = daArma()
    if (base === null) return null
    const somado = this.trecho(resto, nomeDaBala)
    if (somado === null) return null
    const valor = sinal.op === '+' ? somado.valor : -somado.valor
    return { valor: base.valor + valor, conta: `${base.conta} ${valor < 0 ? '-' : '+'} ${formatarNumero(Math.abs(valor))} ${nomeDaBala}` }
  }

  /**
   * O "Dano da Bala" (tipos de habilidade F1, resposta solta de 31/10): o
   * número da bala escolhida na mira, sem o sinal de soma ("+15" = "15 Bala de
   * Prata", "40" = "40 Bala Explosiva"). Sem bala especial, ou bala sem dano:
   * 0 ("0 sem bala"). Não precisa de arma.
   */
  private danoDaBala(): Parcial | null {
    if (!this.podeArma) return this.falhar({ tipo: 'naoEntende' })
    const { bala } = this.ctx
    const texto = bala === undefined || bala === null ? '' : semPontuacaoFinal(bala.dano).replace(/^\+\s*/u, '')
    if (bala === undefined || bala === null || texto.length === 0) return { valor: 0, conta: '0 sem bala' }
    return this.trecho(tokens(texto), bala.nome.trim() || 'Bala')
  }

  /** Um dano de cartão (arma ou bala), sem arma dentro: "20" vira "20 Rosa Fúnebre". */
  private trecho(lista: Token[] | null, rotulo: string): Parcial | null {
    if (lista === null || lista.length === 0) return this.falhar({ tipo: 'naoEntende' })
    const leitor = new Leitor(lista, this.ctx, false)
    const lido = leitor.ler()
    if (lido === null) return this.falhar(leitor.falha ?? { tipo: 'naoEntende' })
    return { valor: lido.valor, conta: `${formatarNumero(lido.valor)} ${rotulo}` }
  }

  /** Os enfeites depois de um número ou variável; "de" + palavra desconhecida vira rótulo. */
  private enfeites(parcial: Parcial): Parcial {
    let atual = parcial
    for (;;) {
      const token = this.olhar()
      if (token === undefined || token.tipo !== 'palavra') return atual
      if (ENFEITES.has(token.chave)) {
        this.i += 1
        continue
      }
      if (token.chave !== 'de') return atual
      const seguinte = this.olhar(1)
      if (seguinte === undefined || seguinte.tipo !== 'palavra') return atual
      if (ENFEITES.has(seguinte.chave)) {
        this.i += 1
        continue
      }
      // "de" + palavra que não é atributo nem arma: o rótulo ("50 de queimadura").
      if (seguinte.chave === 'arma' || seguinte.chave === 'x' || this.ctx.sistema.atributos.some((atributo) => normalizar(atributo.nome) === seguinte.chave || normalizar(atributo.abreviacao) === seguinte.chave)) return atual
      this.i += 2
      atual = { valor: atual.valor, conta: `${atual.conta} ${seguinte.texto}` }
    }
  }
}

const PORCENTAGEM_DA_VIDA = /^(\d+(?:[.,]\d+)?) ?% ?(?:(?:de|da|do) )?(?:vida|hp)(?: (atual|maxima|maximo|max))? (?:do|da) alvo$/

function lerPorcentagem(normal: string, ctx: ContextoDaFormula): LeituraDoDano | null {
  const achado = PORCENTAGEM_DA_VIDA.exec(normal)
  const numero = achado?.[1]
  if (achado === null || numero === undefined) return null
  if (ctx.vidaDoAlvo === null) return { tipo: 'precisaAlvo' }
  const porcento = Number.parseFloat(numero.replace(',', '.'))
  const maxima = achado[2] !== undefined && achado[2] !== 'atual'
  const vida = maxima ? ctx.vidaDoAlvo.maximo : ctx.vidaDoAlvo.atual
  const valor = Math.max(0, Math.floor((porcento * vida) / 100))
  return { tipo: 'valor', valor, conta: `${formatarNumero(porcento)}% de ${vida} = ${valor}` }
}

/**
 * MUNDO DO LIVRO (M1): a força do NPC de combate multiplica o dano que a
 * fórmula deu, com a conta à vista ("188 x1,5 = 282"). Só o mestre vê a
 * conta de NPC: NPC não vai ao jogador, e o fio tira a força (`paraOFio`).
 * Jogador e NPC sem marca têm força 1: a leitura sai como entrou.
 */
function comForca(leitura: LeituraDoDano, personagem: Personagem): LeituraDoDano {
  const forca = forcaDe(personagem)
  if (leitura.tipo !== 'valor' || forca === FORCA_PADRAO) return leitura
  const valor = aplicarForca(leitura.valor, forca)
  return { ...leitura, valor, conta: `${leitura.conta} x${formatarNumero(forca)} = ${valor}` }
}

/** Pontuação de fim de frase que a ficha costuma deixar: "30 de dano.", "45 de dano base;". */
const PONTUACAO_FINAL = /[\s.;!]+$/u

/** "Dano:", "Dano 1:", "dano 2 :" — o rótulo de uma parte da célula. */
const ROTULO_DO_DANO = /\bdano\s*(\d*)\s*:/giu

function semPontuacaoFinal(texto: string): string {
  return texto.replace(PONTUACAO_FINAL, '').trim()
}

/** O trecho que a gramática lê, e o aviso quando a célula tinha mais de uma parte rotulada. `null` = ambíguo. */
interface TrechoDoDano {
  texto: string
  aviso?: string
}

/**
 * Tira o rótulo "Dano N:" e a pontuação final. Com várias partes rotuladas
 * ("Dano 1: ... Dano 2: ..."), lê só a primeira e avisa. Texto antes do
 * primeiro rótulo ("Corte Dano 1: 20") é ambíguo: `null`.
 */
function trechoDoDano(texto: string): TrechoDoDano | null {
  const rotulos: RegExpExecArray[] = []
  const busca = new RegExp(ROTULO_DO_DANO)
  for (let achado = busca.exec(texto); achado !== null; achado = busca.exec(texto)) rotulos.push(achado)
  const [primeiro, segundo] = rotulos
  if (primeiro === undefined) return { texto: semPontuacaoFinal(texto) }
  if (texto.slice(0, primeiro.index).trim().length > 0) return null
  const fim = segundo === undefined ? texto.length : segundo.index
  // Entre uma parte e a seguinte a ficha põe "/", "|" ou ",": não é conta, é separador.
  const parte = semPontuacaoFinal(texto.slice(primeiro.index + primeiro[0].length, fim).replace(/[\s/|,]+$/u, ''))
  if (segundo === undefined) return { texto: parte }
  const nome = primeiro[1] === undefined || primeiro[1] === '' ? 'Dano' : `Dano ${primeiro[1]}`
  return { texto: parte, aviso: `A célula tem ${rotulos.length} partes de dano; lido só o "${nome}".` }
}

export function lerDano(texto: string, ctx: ContextoDaFormula): LeituraDoDano {
  return comBonusDeDano(comForca(lerDanoSemForca(texto, ctx), ctx.personagem), ctx)
}

/**
 * Construtor C4 (revisão): a fórmula como número SEM o que só vale para dano,
 * nem a força do NPC (`comForca`) nem o "dano" dos selos (`comBonusDeDano`).
 * O selo que sobe um atributo continua entrando nele (o Leitor). Assim a CD
 * "12 + mod(Carisma)" dá o mesmo número que a CD digitada como "14".
 */
export function lerFormula(texto: string, ctx: ContextoDaFormula): LeituraDoDano {
  return lerDanoSemForca(texto, ctx)
}

/**
 * Pendência 36 das transformações: a cura, o Reviver e a cura "em quem usa".
 * Bônus de dano não é cura: lê a fórmula como `lerDano`, mas sem o "dano" dos
 * selos nem o Dano da forma ligada (`comBonusDeDano`). O selo que sobe um
 * atributo continua entrando (o Leitor). A força do NPC segue multiplicando,
 * como antes: ela não é bônus de dano, e tirá-la mudaria o NPC que cura.
 */
export function lerCura(texto: string, ctx: ContextoDaFormula): LeituraDoDano {
  return comForca(lerDanoSemForca(texto, ctx), ctx.personagem)
}

/** " +20 (Fúria) -15 (Lento)": as partes de um bônus como a conta as mostra (com espaço na frente; nenhuma = vazio). A que zera: " → 0 (Cego)". */
export function textoDoBonus(partes: readonly ParteDoBonus[]): string {
  return partes.map(textoDaParte).join('')
}

/** Uma parte como a conta a mostra: " +20 (Fúria)", " → 0 (Cego)", " → 5 (Preso)" (o "fica em"), " máx. 30 (Fraco)" (o "no máximo"). */
function textoDaParte(parte: ParteDoBonus): string {
  if (parte.zera === true) return ` → 0 (${parte.nome})`
  if (parte.fica !== undefined) return ` → ${formatarNumero(parte.fica)} (${parte.nome})`
  if (parte.teto !== undefined) return ` máx. ${formatarNumero(parte.teto)} (${parte.nome})`
  return ` ${parte.delta < 0 ? '-' : '+'}${formatarNumero(Math.abs(parte.delta))} (${parte.nome})`
}

/**
 * Tipos de habilidade F2: o "dano" dos selos soma no FIM da sugestão, depois
 * da força do NPC ("= 165 +30 (Fúria) = 195"), nunca abaixo de 0. Só no dano
 * lido: sem número, a tela pede à mão (e o mestre corrige pelo registro).
 * Transformações, item 35: o Dano das formas ligadas segue a mesma regra, depois
 * dos selos; as multiplicações dela vêm por último ("= 165 +20 (Fúria) x1,5
 * (Brasa) = 277"), em inteiros, como o atributo multiplicado. Só na batalha
 * (`bonusDaBatalha` presente, mesmo vazio): o valor na ficha e o livro leem sem
 * os selos e sem a forma.
 */
function comBonusDeDano(leitura: LeituraDoDano, ctx: Pick<ContextoDaFormula, 'personagem' | 'sistema' | 'bonusDaBatalha'>): LeituraDoDano {
  if (leitura.tipo !== 'valor' || ctx.bonusDaBatalha === undefined) return leitura
  const daForma = partesDoDanoDaForma(ctx.personagem, ctx.sistema)
  const partes = [...partesDoBonus(ctx.bonusDaBatalha, ALVO_DO_DANO), ...daForma.somas]
  if (partes.length === 0 && daForma.multiplicadores.length === 0) return leitura
  let valor = Math.max(0, partes.reduce((soma, parte) => soma + parte.delta, leitura.valor))
  let conta = `${leitura.conta}${textoDoBonus(partes)}`
  for (const { nome, vezes } of daForma.multiplicadores) {
    valor = Math.trunc((valor * vezes) / PORCENTO)
    conta += ` x${formatarNumero(vezes / PORCENTO)} (${nome})`
  }
  return { ...leitura, valor, conta: `${conta} = ${valor}` }
}

function lerDanoSemForca(texto: string, ctx: ContextoDaFormula): LeituraDoDano {
  const trecho = trechoDoDano(texto)
  if (trecho === null) return { tipo: 'naoEntende', texto }
  const lido = lerTrecho(trecho.texto, texto, ctx)
  return lido.tipo === 'valor' && trecho.aviso !== undefined ? { ...lido, aviso: trecho.aviso } : lido
}

function lerTrecho(limpo: string, texto: string, ctx: ContextoDaFormula): LeituraDoDano {
  const normal = normalizar(limpo)
  if (normal === '-') return { tipo: 'semDano' }
  if (normal.length === 0 || normal.length > FORMULA_MAX) return { tipo: 'naoEntende', texto }
  const porcentagem = lerPorcentagem(normal, ctx)
  if (porcentagem !== null) return porcentagem
  const lista = tokens(limpo)
  if (lista === null || lista.length === 0) return { tipo: 'naoEntende', texto }
  const leitor = new Leitor(lista, ctx, true)
  const lido = leitor.ler()
  if (lido === null) {
    if (leitor.falha?.tipo === 'precisaArma') return { tipo: 'precisaArma', conta: limpo }
    // L4 (FOR): "Vida que falta do alvo" sem o alvo: a conta fecha alvo a alvo, como o "% da vida do alvo".
    return leitor.falha?.tipo === 'precisaAlvo' ? { tipo: 'precisaAlvo' } : { tipo: 'naoEntende', texto }
  }
  if (!Number.isFinite(lido.valor)) return { tipo: 'naoEntende', texto }
  const valor = Math.max(0, Math.floor(lido.valor))
  return { tipo: 'valor', valor, conta: `${lido.conta} = ${valor}` }
}

/**
 * Q2: o dano do Atacar: "Força + Dano da arma" (Balmung: "160 Força + 5 Balmung = 165"); sem arma, a Força. Editável sempre.
 * A arma que diz outro atributo no "Soma no ataque" soma ele no lugar da Força (`formulaDoAtaque`:
 * "10 Percepção + 20 Rosa Fúnebre = 30"); o selo que sobe aquele atributo entra nele.
 * Com `bala` (a arma de fogo ou híbrida): "+15" soma ("160 Força + 20 Rosa Fúnebre + 15 Bala de Prata = 195"),
 * "40" troca o dano da arma ("160 Força + 40 Bala Explosiva = 200"); a força do NPC vale do mesmo jeito.
 */
export function danoDoAtaque(ctx: ContextoDaFormula, bala?: { nome: string; dano: string } | null): LeituraDoDano {
  // Construtor C8: a arma só de efeito (o Boomerang) não dá dano, nem com bala.
  if (ctx.arma !== null && armaSoDeEfeito(ctx.arma)) return { tipo: 'semDano' }
  const comBala = bala === undefined || bala === null || ctx.arma === null ? ctx : { ...ctx, bala }
  return lerDano(formulaDoAtaque(ctx.arma, ctx.sistema), comBala)
}
