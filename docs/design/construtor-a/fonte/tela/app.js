/** O ESTADO DA TELA: o que está na mão, o que está escolhido e quem precisa saber quando isso muda. */
import { apagarZona, manchaDoQuarteirao } from '../gestos.js'
import { apagarTudo, caixaDoBairro, colarTudo, copiarTudo } from '../bairro.js'
import { LOJAS, ZONAS, tituloDaZona, zonaDeLote } from '../catalogo.js'
import { moradores } from '../gente.js'
import { caixaDaSelecao } from './selecao.js'

/** `[id, nome, o que se faz, tecla]`. */
export const CATEGORIAS = [
  ['selecionar', 'Selecionar', 'Clique numa coisa do mapa para abrir a ficha dela; clique de novo no bairro para pegar só o quarteirão. Arraste no vazio para escolher várias; Shift junta mais uma.', 'V'],
  ['zonas', 'Bairros', 'Desenhe a forma do bairro: ruas, casas e gente nascem dentro dela na hora.', 'B'],
  ['ruas', 'Ruas', 'A rua cria lotes dos dois lados. Dentro de um bairro, o que nasce na beira dela é do bairro.', 'U'],
  ['predios', 'Prédios', 'Um clique põe. Perto de uma rua a casa vira de frente para ela; R gira, Alt solta da rua.', 'C'],
  ['gente', 'Gente', 'Clique numa casa para ver quem mora, ou pinte por cima das casas para pôr e tirar moradores.', 'G'],
  ['agua', 'Água e muros', 'Tudo o que você fizer aqui fica com pontos para puxar depois.', 'A'],
  ['verde', 'Verde', 'Cada planta se põe e se tira separada das outras.', 'P'],
  ['apagar', 'Apagar', 'Pinte por cima do que deve sair. O que está trancado fica.', 'X'],
  ['vistas', 'Vistas', 'Cores no mapa para enxergar a cidade de outro jeito. Clique de novo para tirar.', ''],
]

/** O jeito de fazer cada coisa: linha (rua, rio, muro) ou mancha (bairro, lago, árvore). */
export const FORMAS = {
  mao: ['À mão', 'Arraste e solte. Com Shift, sai reto.'], curva: ['Curva', 'Clique em cada ponto. Dois cliques ou Enter termina; Backspace tira o último.'], reta: ['Reta', 'Arraste do começo ao fim. Com Shift, encaixa no ângulo.'], grade: ['Grade', 'Arraste um retângulo: ele se enche de ruas.'], circulo: ['Círculo', 'Arraste do meio para fora.'],
  pincel: ['Pincel', 'Pinte arrastando.'], quarteirao: ['Quarteirão', 'Clique dentro de um quarteirão.'], retangulo: ['Retângulo', 'Arraste de um canto ao outro.'], poligono: ['Polígono', 'Clique em cada canto. Dois cliques ou Enter fecha; Backspace tira o último.'], laco: ['À mão', 'Desenhe a volta e solte.'],
}
export const DE_LINHA = ['mao', 'curva', 'reta']
export const DE_MANCHA = ['pincel', 'quarteirao', 'retangulo', 'circulo', 'poligono', 'laco']
const FECHADAS = ['laco', 'retangulo', 'circulo', 'poligono']
export const DO_BAIRRO = [...FECHADAS, 'pincel', 'quarteirao']
/** Aumentar e diminuir um bairro: qualquer forma, menos o quarteirão, que já é dele. */
export const DA_BEIRA = ['pincel', ...FECHADAS]
export const FORMAS_DA_AGUA = { rio: DE_LINHA, quebramar: DE_LINHA, pier: ['reta', 'mao', 'curva'], cais: DE_LINHA, lago: FECHADAS, mar: ['pincel', ...FECHADAS], terra: ['pincel', ...FECHADAS], muro: [...DE_LINHA, 'circulo', 'retangulo', 'poligono'] }

/** Gavetas que não fazem nada novo: trocar para elas não larga o que está escolhido. */
const SO_OLHAM = new Set(['selecionar', 'gente', 'vistas'])
/** Espaço entre a coisa e a cópia que Ctrl+D põe ao lado, em quadrados. */
const AO_LADO = 4
/** O prédio em que cada tipo de loja funciona. */
const PREDIO_DO_USO = { comercio: 'loja', oficina: 'ferraria', porto: 'armazem', simples: 'casinha' }

/** O tipo de bairro que mais traz este ofício. */
export const zonaQueTraz = (oficio) => Object.keys(ZONAS).filter(zonaDeLote).map((id) => [id, ZONAS[id].gente.oficios[oficio] || 0]).sort((a, b) => b[1] - a[1])[0][0]

export function criarApp(c) {
  const ouvintes = new Map()
  const app = {
    c,
    cat: 'zonas',
    op: {
      estilo: 'medieval', cores: null,
      ruas: { forma: 'mao', tipo: 'pedra', largura: 0, nascem: 'simples', lados: 'ed', quarteirao: [44, 24], travessia: 'auto' },
      /** `modo`: `por` faz bairro, `pintar` pinta só a beira da rua, `aumentar` e `diminuir` mexem no bairro `zona`. */
      zonas: { forma: 'laco', tipo: 'simples', raio: 9, modo: 'por', zona: 0, tracado: 'torto', torto: 0.3, curva: true },
      predios: { peca: 'predio:casinha', giro: 0, girado: false, loja: null },
      gente: { npc: 0, modo: 'ver', raio: 10, passada: 1 },
      agua: { peca: 'rio', forma: { rio: 'mao', quebramar: 'mao', pier: 'reta', cais: 'mao', lago: 'laco', mar: 'pincel', terra: 'pincel', muro: 'circulo' }, raio: { rio: 6, mar: 12, terra: 10 }, largura: { quebramar: 4, pier: 2.6, cais: 5, muro: 2.4 }, torre: 20, beira: 'praia' },
      verde: { grupo: 'arvore', tirar: false, forma: 'pincel', raio: 8, quanto: 0.8, todas: false },
      apagar: { oQue: 'plantas', forma: 'pincel', raio: 6 },
      /** Se a ferramenta continua na mão depois de cada traço. */
      fica: { zonas: true, ruas: true, predios: true, gente: true, agua: true, verde: true, apagar: true },
    },
    sel: [],
    /** O quarteirão escolhido dentro do bairro da seleção: `{ onde, m }`, com a mancha dele em `m`. */
    quarteirao: null,
    /** Onde foi o último clique que escolheu alguma coisa: é ali que a rua se divide. */
    clicou: null,
    /** A forma que estava na mão antes de aumentar ou diminuir um bairro: ela volta depois. */
    formaDeAntes: 'laco',
    /** O que ele já fez do cartão "Experimente". */
    desafios: new Set(),
    /** O pedaço que se enche já, com todo o fôlego do quadro, seja qual for a pressa da cidade. */
    pressa: null,
    /** Um pedido da ficha que espera um clique no mapa: `{ tipo, frase, ... }`. */
    pedido: null,
    vistaCor: null,
    mostra: { gente: true, luz: true, nomes: true, zonas: false },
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
      Object.assign(app, { sel: [], quarteirao: null })
      app.mudou('barra', 'sel')
    },
    /** Trocar de gaveta larga o que estava na mão. */
    trocarCategoria(cat) {
      app.gavetaFechada = false
      app.largarBairro()
      Object.assign(app, { cat, pedido: null })
      if (!SO_OLHAM.has(cat)) Object.assign(app, { sel: [], quarteirao: null })
      app.mudou('barra', 'largar', 'sel')
    },
    selecionar(sel, quarteirao = null) {
      app.sel = sel.filter((s) => c.pega(s.tabela, s.id))
      app.quarteirao = quarteirao
      app.mudou('sel')
    },
    escolhido: (tabela, id) => app.sel.some((s) => s.tabela === tabela && s.id === id),
    /** O número do bairro escolhido, sozinho; 0 se não é um bairro. */
    bairro: () => (app.sel.length === 1 && app.sel[0].tabela === 'zonas' ? app.sel[0].id : 0),
    /** O quarteirão daquele ponto, dentro do bairro escolhido. Sem rua fechando a volta não há quarteirão. */
    pegarQuarteirao(onde) {
      const m = manchaDoQuarteirao(c, ...onde)
      if (!m || m.aberto) return false
      app.quarteirao = { onde, m }
      app.mudou('sel')
      return true
    },
    /** Toda mudança da tela passa aqui: o que não coube vira frase; o que coube, se quiser, vira a seleção. */
    agir(r, tabela) {
      if (!r) return false
      if (!r.ok) app.dizer(r.frase, 'ruim', r.onde)
      else if (tabela && r.valor) app.selecionar([{ tabela, id: r.valor }])
      return r.ok
    },
    /** Um gesto num bairro inteiro: as casas dele nascem já. */
    agirNoBairro(r, id = r.valor) {
      if (!app.agir(r)) return false
      app.pressa = caixaDoBairro(c, id) || app.pressa
      return true
    },
    dizer(frase, tom = 'bom', onde = null) {
      app.aviso = { frase, tom, onde, desde: performance.now() }
      app.mudou('aviso')
    },
    desfazer() {
      const nome = c.mesa.desfazer()
      app.pressa = null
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
    /** Abre a gaveta de bairros com aquele tipo na mão. */
    pegarZona(tipo) {
      Object.assign(app.op.zonas, { tipo, modo: 'por', forma: app.op.zonas.forma === 'quarteirao' ? 'laco' : app.op.zonas.forma, zona: 0 })
      app.trocarCategoria('zonas')
    },
    /** O pincel que aumenta ou diminui um bairro: ele continua escolhido, com o contorno à vista. */
    mexerNaBeira(id, mais) {
      app.trocarCategoria('zonas')
      const z = c.pega('zonas', id)
      app.formaDeAntes = app.op.zonas.forma
      Object.assign(app.op.zonas, { zona: id, modo: mais ? 'aumentar' : 'diminuir', forma: 'pincel' })
      app.selecionar([{ tabela: 'zonas', id }])
      app.mudou('barra')
      app.dizer(`${mais ? 'Pinte encostado na beira para aumentar' : 'Pinte por cima da beira para diminuir'}: ${z.nome || tituloDaZona(z).toLowerCase()}. Esc termina.`)
    },
    largarBairro() {
      const o = app.op.zonas
      if (o.modo !== 'aumentar' && o.modo !== 'diminuir') return false
      Object.assign(o, { modo: 'por', zona: 0, forma: app.formaDeAntes })
      return true
    },
    /** O que falta na cidade, na mão: a loja certa num prédio ou, sem loja, o bairro que traz esse ofício. */
    pegarOficio(oficio) {
      const loja = Object.keys(LOJAS).find((id) => LOJAS[id][2] === oficio)
      if (!loja) return app.pegarZona(zonaQueTraz(oficio))
      Object.assign(app.op.predios, { peca: `predio:${loja === 'taverna' ? 'taverna' : PREDIO_DO_USO[LOJAS[loja][3]]}`, loja, giro: 0, girado: false })
      app.trocarCategoria('predios')
      return app.dizer(`${LOJAS[loja][1]} na mão. Clique na beira de uma rua para pôr.`)
    },
    apagarSelecao() {
      if (app.quarteirao) return void app.agir(apagarZona(c, app.quarteirao.m))
      if (app.sel.length && app.agir(apagarTudo(c, app.sel))) app.selecionar([])
    },
    copiarSelecao() {
      const sel = app.sel.filter((s) => s.tabela !== 'zonas' || c.bairros.has(s.id))
      if (!sel.length) return app.sel.length ? app.dizer('Este bairro foi só pintado. Dê um contorno a ele antes de copiar.', 'ruim') : undefined
      app.guardado = copiarTudo(c, sel)
      app.pedido = { tipo: 'colar', frase: 'Clique onde colar. Com Shift, cola mais de uma vez.' }
      return app.mudou('pedido')
    },
    /** Ctrl+D: uma cópia ao lado, no primeiro lado em que ela couber. */
    duplicar() {
      const sel = app.sel.filter((s) => s.tabela !== 'zonas' || c.bairros.has(s.id))
      if (!sel.length) return
      const copia = copiarTudo(c, sel)
      const [w, h] = [copia.caixa[2] - copia.caixa[0] + AO_LADO, copia.caixa[3] - copia.caixa[1] + AO_LADO]
      let r = null
      for (const [dx, dy] of [[w, 0], [0, h], [-w, 0], [0, -h]]) {
        r = colarTudo(c, copia, [copia.meio[0] + dx, copia.meio[1] + dy])
        if (r.ok) return void app.ficarComOColado(r.valor)
      }
      app.agir(r)
    },
    /** O que acabou de ser colado: do bairro, só ele; do resto, tudo. */
    ficarComOColado(postos) {
      const bairros = postos.filter((s) => s.tabela === 'zonas')
      app.selecionar(bairros.length ? bairros : postos)
      if (bairros.length) app.pressa = caixaDaSelecao(c, bairros)
    },
    jeito: (tipo) => ({ tipo, estilo: app.op.estilo, cores: app.op.cores }),
    moradores: (casa) => moradores(c, casa),
  }
  // A rua que nasceu ou sumiu muda o quarteirão escolhido.
  c.mesa.avisados.push((mudou) => {
    if (!app.quarteirao || !mudou.some((m) => ['ruas', 'aguas', 'areas', 'muros'].includes(m.tabela))) return
    const m = manchaDoQuarteirao(c, ...app.quarteirao.onde)
    app.quarteirao = m && !m.aberto ? { onde: app.quarteirao.onde, m } : null
  })
  return app
}
