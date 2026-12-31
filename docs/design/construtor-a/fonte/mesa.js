/**
 * A MESA: as tabelas da cidade e a porta única por onde tudo muda. Cada mudança anota o registro de antes e o de depois;
 * essa anotação é o desfazer, é o que o pintor repinta e é o que o robô de teste confere. Registro nunca é mexido por
 * dentro: troca-se por outro.
 */
export const TABELAS = ['ruas', 'zonas', 'casas', 'areas', 'aguas', 'obras', 'muros', 'plantas', 'npcs']

/** Um gesto que não pode acontecer: a frase é a que aparece na tela, e `onde` diz o que o segurou. */
export class Recusa extends Error {
  constructor(frase, onde = null) {
    super(frase)
    this.onde = onde
  }
}

const GESTOS_GUARDADOS = 400

export class Mesa {
  constructor(largura, altura, semente) {
    Object.assign(this, { largura, altura, semente })
    this.t = Object.fromEntries(TABELAS.map((nome) => [nome, new Map()]))
    this.proximo = 1
    this.feitos = []
    this.desfeitos = []
    this.aberto = null
    /** Quem precisa saber na hora (os índices da cidade). */
    this.ouvintes = []
    /** Quem só quer o resumo de um gesto inteiro (o pintor, a tela). */
    this.avisados = []
  }

  novoId() {
    this.proximo += 1
    return this.proximo - 1
  }

  pega(tabela, id) {
    return this.t[tabela].get(id) || null
  }

  /** A única escrita. `depois` nulo apaga. */
  muda(tabela, id, depois) {
    const antes = this.pega(tabela, id)
    if (antes === depois) return
    this.escreve(tabela, id, antes, depois)
    if (!this.aberto) return
    const chave = `${tabela}|${id}`
    const m = this.aberto.mudou.get(chave)
    if (m) m.depois = depois
    else this.aberto.mudou.set(chave, { tabela, id, antes, depois })
  }

  escreve(tabela, id, antes, depois) {
    if (depois) this.t[tabela].set(id, depois)
    else this.t[tabela].delete(id)
    for (const ouvir of this.ouvintes) ouvir(tabela, id, antes, depois)
  }

  poe(tabela, registro) {
    const id = registro.id || this.novoId()
    const pronto = { ...registro, id }
    this.muda(tabela, id, pronto)
    return pronto
  }

  troca(tabela, id, partes) {
    const antes = this.pega(tabela, id)
    if (!antes) return null
    const depois = { ...antes, ...partes }
    this.muda(tabela, id, depois)
    return depois
  }

  tira(tabela, id) {
    this.muda(tabela, id, null)
  }

  /**
   * Um gesto do mestre: ou acontece inteiro, ou não deixa rastro. `junta` é o gesto (já feito) em que a mudança se cola:
   * é assim que a casa que nasceu sozinha some junto com a rua que a fez nascer.
   */
  gesto(nome, fazer, { junta = null } = {}) {
    if (this.aberto) return { ok: true, valor: fazer() }
    this.abre(nome)
    let valor
    try {
      valor = fazer()
    } catch (erro) {
      const { mudou } = this.aberto
      this.aberto = null
      for (const m of [...mudou.values()].reverse()) this.escreve(m.tabela, m.id, this.pega(m.tabela, m.id), m.antes)
      if (!(erro instanceof Recusa)) throw erro
      return { ok: false, frase: erro.message, onde: erro.onde }
    }
    return { ok: true, valor, mudou: this.fecha(junta) }
  }

  /** O gesto comprido (a cidade pronta) abre, trabalha aos pedaços e fecha: a tela não para enquanto isso. */
  abre(nome) {
    this.aberto = { nome, mudou: new Map() }
  }

  fecha(junta = null) {
    const { nome } = this.aberto
    const mudou = [...this.aberto.mudou.values()].filter((m) => m.antes !== m.depois)
    this.aberto = null
    if (!mudou.length) return mudou
    if (junta) {
      const porChave = new Map(junta.mudou.map((m) => [`${m.tabela}|${m.id}`, m]))
      for (const m of mudou) {
        const velho = porChave.get(`${m.tabela}|${m.id}`)
        if (velho) velho.depois = m.depois
        else junta.mudou.push({ ...m })
      }
    } else {
      this.feitos.push({ nome, mudou: mudou.map((m) => ({ ...m })) })
      if (this.feitos.length > GESTOS_GUARDADOS) this.feitos.shift()
      this.desfeitos = []
    }
    this.avisar(mudou, nome)
    return mudou
  }

  avisar(mudou, nome) {
    for (const avisar of this.avisados) avisar(mudou, nome)
  }

  desfazer() {
    const g = this.feitos.pop()
    if (!g) return null
    this.desfeitos.push(g)
    this.aplicar(g.mudou.map((m) => ({ ...m, antes: m.depois, depois: m.antes })).reverse(), g.nome)
    return g.nome
  }

  refazer() {
    const g = this.desfeitos.pop()
    if (!g) return null
    this.feitos.push(g)
    this.aplicar(g.mudou, g.nome)
    return g.nome
  }

  aplicar(mudou, nome) {
    for (const m of mudou) this.escreve(m.tabela, m.id, this.pega(m.tabela, m.id), m.depois)
    this.avisar(mudou, nome)
  }

  /** As tabelas em texto, para comparar duas horas da mesma cidade. */
  retrato() {
    return TABELAS.map((nome) => `${nome}:${[...this.t[nome].values()].sort((a, b) => a.id - b.id).map((r) => JSON.stringify(r)).join('\n')}`).join('\n')
  }
}
