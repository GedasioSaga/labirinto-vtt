/** O ESTADO DA TELA: o que está na mão, o que está escolhido e quem precisa saber quando isso muda. */
import { apagarVarios, copiar } from '../gestos.js'
import { moradores } from '../gente.js'

export const CATEGORIAS = [
  ['selecionar', 'Selecionar', 'Clique numa coisa do mapa para abrir a ficha dela. Arraste no vazio para escolher várias; Shift junta mais uma.'],
  ['ruas', 'Ruas', 'A rua vem primeiro: ela cria os lotes dos dois lados, e as casas nascem neles.'],
  ['zonas', 'Zonas', 'A zona diz que casas nascem ali e que gente mora nelas. Pinte na beira de uma rua.'],
  ['predios', 'Prédios', 'Um clique põe. Perto de uma rua a casa vira de frente para ela; R gira, Alt solta da rua.'],
  ['gente', 'Gente', 'Clique numa casa para ver quem mora. Escolha um personagem seu e clique na casa onde ele vai morar.'],
  ['agua', 'Água e muros', 'Tudo o que você fizer aqui fica com pontos para puxar depois.'],
  ['verde', 'Verde', 'Cada planta se põe e se tira separada das outras.'],
  ['vistas', 'Vistas', 'Cores no mapa para enxergar a cidade de outro jeito. Clique de novo para tirar.'],
]

/** O jeito de fazer cada coisa: linha (rua, rio, muro) ou mancha (zona, lago, árvore). */
export const FORMAS = {
  mao: ['À mão', 'Arraste e solte.'], curva: ['Curva', 'Clique em cada ponto. Dois cliques ou Enter termina.'], reta: ['Reta', 'Arraste do começo ao fim.'], grade: ['Grade', 'Arraste um retângulo: ele se enche de ruas.'], circulo: ['Círculo', 'Arraste do meio para fora.'],
  pincel: ['Pincel', 'Pinte arrastando.'], quarteirao: ['Encher quarteirão', 'Clique dentro de um quarteirão.'], retangulo: ['Retângulo', 'Arraste de um canto ao outro.'], poligono: ['Polígono', 'Clique em cada canto. Dois cliques ou Enter fecha.'], laco: ['Contorno', 'Desenhe a volta e solte.'],
}
export const DE_LINHA = ['mao', 'curva', 'reta']
export const DE_MANCHA = ['pincel', 'quarteirao', 'retangulo', 'circulo', 'poligono', 'laco']
const FECHADAS = ['laco', 'retangulo', 'circulo', 'poligono']
export const FORMAS_DA_AGUA = { rio: DE_LINHA, quebramar: DE_LINHA, pier: ['reta', 'mao', 'curva'], cais: DE_LINHA, lago: FECHADAS, mar: ['pincel', ...FECHADAS], terra: ['pincel', ...FECHADAS], muro: [...DE_LINHA, 'circulo', 'retangulo', 'poligono', 'laco'] }

/** Gavetas que não fazem nada novo: trocar para elas não larga o que está escolhido. */
const SO_OLHAM = new Set(['selecionar', 'gente', 'vistas'])

export function criarApp(c) {
  const ouvintes = new Map()
  const app = {
    c,
    cat: 'ruas',
    op: {
      estilo: 'medieval', cores: null,
      ruas: { forma: 'mao', tipo: 'pedra', largura: 0, nascem: 'simples', lados: 'ed', quarteirao: [44, 24], travessia: 'auto' },
      zonas: { forma: 'pincel', tipo: 'simples', raio: 7, modo: 'por', zona: 0 },
      predios: { peca: 'predio:casinha', giro: 0, girado: false },
      gente: { npc: 0 },
      agua: { peca: 'rio', forma: { rio: 'mao', quebramar: 'mao', pier: 'reta', cais: 'mao', lago: 'laco', mar: 'pincel', terra: 'pincel', muro: 'circulo' }, raio: { rio: 6, mar: 12, terra: 10 }, largura: { quebramar: 4, pier: 2.6, cais: 5, muro: 2.4 }, beira: 'praia' },
      verde: { grupo: 'arvore', tirar: false, forma: 'pincel', raio: 8, quanto: 0.8, todas: false },
    },
    sel: [],
    /** Um pedido da ficha que espera um clique no mapa: `{ tipo, frase, ... }`. */
    pedido: null,
    vistaCor: null,
    mostra: { gente: true, luz: true, nomes: false, zonas: false },
    quanta: 160,
    hora: 8.4,
    relogio: true,
    ritmo: 'devagar',
    jogadora: null,
    guardado: null,
    /** A gaveta recolhida: a ferramenta continua na mão e o mapa fica livre. */
    gavetaFechada: false,
    /** A forma que a régua está puxando, antes de valer: `{ tabela, r }`. */
    previa: null,
    ocupada: '',
    aviso: null,
    ouvir(oQue, f) {
      if (!ouvintes.has(oQue)) ouvintes.set(oQue, [])
      ouvintes.get(oQue).push(f)
    },
    mudou(...oQue) {
      for (const qual of oQue) for (const f of ouvintes.get(qual) || []) f()
    },
    /** Pegar outra peça solta a de antes: os pontos dela não ficam no caminho do traço novo. */
    pegarPeca() {
      app.sel = []
      app.mudou('barra', 'sel')
    },
    /** Trocar de gaveta larga o que estava na mão. */
    trocarCategoria(cat) {
      app.gavetaFechada = false
      Object.assign(app, { cat, pedido: null })
      if (!SO_OLHAM.has(cat)) app.sel = []
      app.mudou('barra', 'largar', 'sel')
    },
    selecionar(sel) {
      app.sel = sel.filter((s) => c.pega(s.tabela, s.id))
      app.mudou('sel')
    },
    escolhido: (tabela, id) => app.sel.some((s) => s.tabela === tabela && s.id === id),
    /** Toda mudança da tela passa aqui: o que não coube vira frase; o que coube, se quiser, vira a seleção. */
    agir(r, tabela) {
      if (!r) return false
      if (!r.ok) app.dizer(r.frase, 'ruim', r.onde)
      else if (tabela && r.valor) app.selecionar([{ tabela, id: r.valor }])
      return r.ok
    },
    dizer(frase, tom = 'bom', onde = null) {
      app.aviso = { frase, tom, onde, desde: performance.now() }
      app.mudou('aviso')
    },
    desfazer() {
      const nome = c.mesa.desfazer()
      c.atualizarLotes()
      app.selecionar(app.sel)
      app.dizer(nome ? `Desfeito: ${nome.toLowerCase()}` : 'Não há mais nada para desfazer.')
    },
    refazer() {
      const nome = c.mesa.refazer()
      c.atualizarLotes()
      app.selecionar(app.sel)
      app.dizer(nome ? `Refeito: ${nome.toLowerCase()}` : 'Não há nada para refazer.')
    },
    /** Abre a gaveta de zonas com aquele tipo na mão; com `zona`, aumenta aquele bairro. */
    pegarZona(tipo, zona = null) {
      Object.assign(app.op.zonas, { tipo, modo: 'por', forma: 'pincel', zona: zona ? zona.id : 0 })
      if (zona) Object.assign(app.op, { estilo: zona.estilo, cores: zona.cores })
      app.trocarCategoria('zonas')
    },
    apagarSelecao() {
      if (app.sel.length && app.agir(apagarVarios(c, app.sel))) app.selecionar([])
    },
    copiarSelecao() {
      const sel = app.sel.filter((s) => s.tabela !== 'zonas')
      if (!sel.length) return
      app.guardado = copiar(c, sel)
      app.pedido = { tipo: 'colar', frase: 'Clique onde colar. Com Shift, cola mais de uma vez.' }
      app.mudou('pedido')
    },
    jeito: (tipo) => ({ tipo, estilo: app.op.estilo, cores: app.op.cores }),
    moradores: (casa) => moradores(c, casa),
  }
  return app
}
