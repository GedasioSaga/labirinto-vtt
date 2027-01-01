/**
 * A MESA DO CONSTRUTOR: as tabelas da cidade e a porta única por onde tudo muda. Cada mudança anota o registro de antes e o de
 * depois; essa anotação é o desfazer, é o que o pintor repinta e é o que o robô de teste confere. Registro nunca é mexido por
 * dentro: troca-se por outro.
 */
import { TABELAS, type Escolhido, type Feito, type Mudanca, type Registros, type Tabela } from './tipos'

/** Um gesto que não pode acontecer: a frase é a que aparece na tela, e `onde` diz o que o segurou. */
export class Recusa extends Error {
  readonly onde: Escolhido | null

  constructor(frase: string, onde: Escolhido | null = null) {
    super(frase)
    this.onde = onde
  }
}

const GESTOS_GUARDADOS = 400

/** Um gesto já feito. `mudou` cresce com a casa que nasceu sozinha por causa dele. */
export interface GestoFeito {
  readonly nome: string
  readonly mudou: Map<string, Mudanca>
}

type Tabelas = { readonly [T in Tabela]: Map<number, Registros[T]> }
type Ouvintes = { readonly [T in Tabela]: ((id: number, antes: Registros[T] | null, depois: Registros[T] | null) => void)[] }

const mudanca = <T extends Tabela>(tabela: T, id: number, antes: Registros[T] | null, depois: Registros[T] | null): Mudanca =>
  ({ tabela, id, antes, depois }) as Mudanca // as Mudanca: a tabela e os dois registros saem do mesmo T, e o TypeScript não junta os três numa união

const tabelasVazias = (): Tabelas => ({ ruas: new Map(), zonas: new Map(), casas: new Map(), areas: new Map(), aguas: new Map(), obras: new Map(), muros: new Map(), plantas: new Map(), npcs: new Map() })

export class Mesa {
  readonly largura: number
  readonly altura: number
  readonly semente: number
  readonly t: Tabelas = tabelasVazias()
  proximo = 1
  feitos: GestoFeito[] = []
  desfeitos: GestoFeito[] = []
  /** Quem precisa saber na hora (os índices da cidade), por tabela. */
  readonly ouvintes: Ouvintes = { ruas: [], zonas: [], casas: [], areas: [], aguas: [], obras: [], muros: [], plantas: [], npcs: [] }
  /** Quem só quer o resumo de um gesto inteiro (o pintor, a tela). */
  readonly avisados: ((mudou: readonly Mudanca[], nome: string) => void)[] = []
  private aberto: { readonly nome: string; readonly mudou: Map<string, Mudanca> } | null = null

  constructor(largura: number, altura: number, semente: number) {
    this.largura = largura
    this.altura = altura
    this.semente = semente
  }

  /** Há um gesto no meio: quem chama outro gesto entra nele. */
  get noMeioDoGesto(): boolean {
    return this.aberto !== null
  }

  get ultimoFeito(): GestoFeito | null {
    return this.feitos[this.feitos.length - 1] ?? null
  }

  novoId(): number {
    this.proximo += 1
    return this.proximo - 1
  }

  pega<T extends Tabela>(tabela: T, id: number): Registros[T] | null {
    return this.t[tabela].get(id) ?? null
  }

  /** O registro que tem de existir: quem chama acabou de ler o número dele na própria cidade. */
  exige<T extends Tabela>(tabela: T, id: number): Registros[T] {
    const registro = this.pega(tabela, id)
    if (registro === null) throw new Error(`O construtor procurou ${tabela} ${id}, que não existe.`)
    return registro
  }

  /** A única escrita. `depois` nulo apaga. */
  private muda<T extends Tabela>(tabela: T, id: number, depois: Registros[T] | null): void {
    const antes = this.pega(tabela, id)
    if (antes === depois) return
    this.escreve(tabela, id, antes, depois)
    if (this.aberto === null) return
    colar(this.aberto.mudou, [mudanca(tabela, id, antes, depois)])
  }

  private escreve<T extends Tabela>(tabela: T, id: number, antes: Registros[T] | null, depois: Registros[T] | null): void {
    if (depois !== null) this.t[tabela].set(id, depois)
    else this.t[tabela].delete(id)
    this.ouvintes[tabela].forEach((ouvir) => ouvir(id, antes, depois))
  }

  /** `id` 0 = nasce agora, com o próximo número. */
  poe<T extends Tabela>(tabela: T, registro: Registros[T]): Registros[T] {
    const id = registro.id === 0 ? this.novoId() : registro.id
    const pronto = { ...registro, id }
    this.muda(tabela, id, pronto)
    return pronto
  }

  troca<T extends Tabela>(tabela: T, id: number, partes: Partial<Registros[T]>): Registros[T] {
    const depois = { ...this.exige(tabela, id), ...partes }
    this.muda(tabela, id, depois)
    return depois
  }

  tira(tabela: Tabela, id: number): void {
    this.muda(tabela, id, null)
  }

  /**
   * Um gesto do mestre: ou acontece inteiro, ou não deixa rastro. `junta` é o gesto (já feito) em que a mudança se cola:
   * é assim que a casa que nasceu sozinha some junto com a rua que a fez nascer.
   */
  gesto<V>(nome: string, fazer: () => V, junta: GestoFeito | null = null): Feito<V> {
    if (this.aberto !== null) return { ok: true, valor: fazer() }
    this.abre(nome)
    try {
      const valor = fazer()
      this.fecha(junta)
      return { ok: true, valor }
    } catch (erro) {
      this.largar()
      if (!(erro instanceof Recusa)) throw erro
      return { ok: false, frase: erro.message, onde: erro.onde }
    }
  }

  /** O gesto comprido (a cidade pronta) abre, trabalha aos pedaços e fecha: a tela não para enquanto isso. */
  abre(nome: string): void {
    this.aberto = { nome, mudou: new Map() }
  }

  fecha(junta: GestoFeito | null = null): readonly Mudanca[] {
    if (this.aberto === null) return []
    const { nome } = this.aberto
    const mudou = [...this.aberto.mudou.values()].filter((m) => m.antes !== m.depois)
    this.aberto = null
    if (mudou.length === 0) return mudou
    if (junta !== null) colar(junta.mudou, mudou)
    else {
      this.feitos.push({ nome, mudou: colar(new Map(), mudou) })
      if (this.feitos.length > GESTOS_GUARDADOS) this.feitos.shift()
      this.desfeitos = []
    }
    this.avisar(mudou, nome)
    return mudou
  }

  /** Volta tudo o que o gesto aberto mexeu, do fim para o começo. */
  private largar(): void {
    if (this.aberto === null) return
    const mudou = [...this.aberto.mudou.values()].reverse()
    this.aberto = null
    for (const m of mudou) this.escreve(m.tabela, m.id, this.pega(m.tabela, m.id), m.antes)
  }

  private avisar(mudou: readonly Mudanca[], nome: string): void {
    for (const avisar of this.avisados) avisar(mudou, nome)
  }

  /** O nome do gesto que voltou; `null` se não há nenhum. */
  desfazer(): string | null {
    const gesto = this.feitos.pop()
    if (gesto === undefined) return null
    this.desfeitos.push(gesto)
    this.aplicar([...gesto.mudou.values()].map((m) => mudanca(m.tabela, m.id, m.depois, m.antes)).reverse(), gesto.nome)
    return gesto.nome
  }

  refazer(): string | null {
    const gesto = this.desfeitos.pop()
    if (gesto === undefined) return null
    this.feitos.push(gesto)
    this.aplicar([...gesto.mudou.values()], gesto.nome)
    return gesto.nome
  }

  private aplicar(mudou: readonly Mudanca[], nome: string): void {
    for (const m of mudou) this.escreve(m.tabela, m.id, this.pega(m.tabela, m.id), m.depois)
    this.avisar(mudou, nome)
  }

  /** As tabelas em texto, para comparar duas horas da mesma cidade. */
  retrato(): string {
    return TABELAS.map((nome) => `${nome}:${[...this.t[nome].values()].sort((a, b) => a.id - b.id).map((r) => JSON.stringify(r)).join('\n')}`).join('\n')
  }
}

/** As mudanças novas coladas nas que já havia: de cada registro ficam o primeiro antes e o último depois. */
function colar(mudou: Map<string, Mudanca>, novas: readonly Mudanca[]): Map<string, Mudanca> {
  for (const m of novas) {
    const chave = `${m.tabela}|${m.id}`
    const velha = mudou.get(chave)
    mudou.set(chave, velha === undefined ? m : mudanca(m.tabela, m.id, velha.antes, m.depois))
  }
  return mudou
}
