/**
 * O QUE SE DESENHA POR CIMA DO MAPA: a resposta imediata de cada gesto. Os azulejos levam um instante para se repintar;
 * o traço, a alça, a casa na mão e o lote que a zona pega aparecem no mesmo quadro do mouse.
 */
import { caixaDosPontos, comprimento, curva } from '../../../cidades/fonte/contas.js'
import { cantosDaCasa, portaDaCasa, terrenoDaCasa } from '../cidade.js'
import { OBRAS, SOLTAS, ZONAS, tipoDeRua } from '../catalogo.js'
import { DE_LINHA } from './app.js'
import { ehFechada, pontosDe, tracoDe } from './selecao.js'
import { circulo } from '../indice.js'

export const [LATAO, CREME, RUIM, BOM] = ['#f3ba66', '#fff3da', '#f0897f', '#b9d98a']
const CORES_DO_CHAO = { 'terra-batida': '#b79a72', cascalho: '#a99d8b', paralelepipedo: '#9c978d', lajotas: '#b9b2a4', asfalto: '#5e6064' }
const AZUL = 'rgba(74, 150, 178, 0.6)'
const TINTA = '#1c1608'
/** As alças de mover e girar são discos escuros: não se confundem com os pontos claros da forma. */
const DISCO = 'rgba(35, 27, 18, 0.96)'
/** Quanto dura a marca de uma casa que acabou de nascer, em ms. */
const NASCENDO = 620
const O_AVISO_FICA = 2600
/** Com menos movimento pedido no sistema, a casa nova só acende e apaga. */
const CRESCE = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.06
/** Enquanto o que ele puxou se repinta, a forma nova fica na tela este tempo, em ms. */
const RESTO = 420

export function criarDesenhos({ app, sobre, camada, passeio, ferramentas }) {
  const { c } = app
  let nascendo = []
  let camadaSuja = true
  let restos = []
  let vista = null
  let px = 1

  c.mesa.avisados.push((mudou) => {
    camadaSuja = true
    // Só o que ele fez com a mão: a cidade pronta não deixa rastro.
    if (mudou.length < 60) for (const m of mudou) if (m.depois && ['ruas', 'aguas', 'obras', 'muros', 'areas'].includes(m.tabela) && (!m.antes || m.antes.p !== m.depois.p)) restos.push({ tabela: m.tabela, r: m.depois, desde: performance.now() })
  })

  function quadro(mapa, dt, agora) {
    const { canvas } = sobre
    vista = mapa.vista
    px = mapa.dpr() / vista.escala
    if (camadaSuja || passeio.calorNovo()) {
      camada.desenhar(vista, px, mapa.janela())
      camadaSuja = false
    }
    sobre.setTransform(1, 0, 0, 1, 0, 0)
    sobre.clearRect(0, 0, canvas.width, canvas.height)
    sobre.setTransform(vista.escala, 0, 0, vista.escala, -vista.x * vista.escala, -vista.y * vista.escala)
    sobre.lineJoin = 'round'
    sobre.lineCap = 'round'
    if (app.jogadora) {
      passeio.desenhar(sobre, mapa, dt, app.jogadora)
      app.jogadora.desenhar(sobre, mapa, dt)
      return
    }
    osQueNascem(agora)
    osRestos(agora)
    passeio.desenhar(sobre, mapa, dt, null)
    aHora(canvas)
    aPrevia()
    oQuarteirao()
    selecionados()
    embaixoDoMouse()
    traco()
    fantasma()
    alcas()
    avisoNoLugar(agora)
  }

  const caminho = (p, fecha) => {
    sobre.beginPath()
    p.forEach(([x, y], k) => (k ? sobre.lineTo(x, y) : sobre.moveTo(x, y)))
    if (fecha) sobre.closePath()
  }
  /** Traço claro com borda escura: aparece no mar, no telhado e na grama. */
  function contornar(cor, largo = 2, tracejado = null) {
    sobre.setLineDash(tracejado ? tracejado.map((v) => v * px) : [])
    sobre.strokeStyle = 'rgba(20, 14, 8, 0.7)'
    sobre.lineWidth = (largo + 2.2) * px
    sobre.stroke()
    sobre.strokeStyle = cor
    sobre.lineWidth = largo * px
    sobre.stroke()
    sobre.setLineDash([])
  }

  /** O lote vira obra e a obra vira casa: a cidade cresce diante dele. */
  function osQueNascem(agora) {
    nascendo = nascendo.filter((n) => agora - n.desde < NASCENDO)
    for (const n of nascendo) {
      const casa = c.pega('casas', n.id)
      if (!casa) continue
      const t = (agora - n.desde) / NASCENDO
      sobre.globalAlpha = 1 - t * t
      caminho(cantosDaCasa({ ...casa, w: casa.w * (1 - CRESCE * (1 - t)), d: casa.d * (1 - CRESCE * (1 - t)) }), true)
      sobre.fillStyle = 'rgba(214, 180, 128, 0.55)'
      if (t < 0.5) sobre.fill()
      sobre.strokeStyle = CREME
      sobre.lineWidth = Math.max(2 * px, 0.12)
      sobre.stroke()
    }
    sobre.globalAlpha = 1
  }

  /** O que ele acabou de puxar continua na tela até o azulejo novo chegar por baixo. */
  function osRestos(agora) {
    restos = restos.filter((v) => agora - v.desde < RESTO)
    for (const { tabela, r, desde } of restos) {
      sobre.globalAlpha = 0.75 * (1 - (agora - desde) / RESTO)
      fita(tabela, r)
    }
    sobre.globalAlpha = 1
  }
  function fita(tabela, r) {
    const traco1 = tracoDe(tabela, r)
    caminho(traco1, ehFechada(tabela, r))
    const cor = tabela === 'aguas' ? (r.faz === 'terra' ? 'rgba(134, 168, 98, 0.8)' : AZUL) : tabela === 'muros' ? '#a8a296' : tabela === 'areas' ? (r.tipo === 'praca' ? '#b9b2a4' : '#c2a566') : CORES_DO_CHAO[r.chao]
    if (tabela === 'areas' || (tabela === 'aguas' && !r.raio)) {
      sobre.fillStyle = cor
      sobre.fill()
      return
    }
    sobre.strokeStyle = cor
    sobre.lineWidth = r.raio ? r.raio * 2 : r.largura
    sobre.stroke()
  }

  function aPrevia() {
    if (!app.previa) return
    const { tabela, r } = app.previa
    sobre.globalAlpha = 0.8
    fita(tabela, r)
    sobre.globalAlpha = 1
  }

  /** A luz da hora, por cima de tudo menos das alças. */
  function aHora(canvas) {
    if (!app.mostra.luz) return
    const { cor, quanto } = luzDaHora(app.hora)
    if (quanto < 0.01) return
    sobre.save()
    sobre.setTransform(1, 0, 0, 1, 0, 0)
    sobre.globalAlpha = quanto
    sobre.fillStyle = cor
    sobre.fillRect(0, 0, canvas.width, canvas.height)
    sobre.restore()
  }

  // -------------------------------------------------------------- escolhidos

  function marcar({ tabela, id }, cor, largo) {
    const r = c.pega(tabela, id)
    if (!r) return
    if (tabela === 'casas') caminho(cantosDaCasa(r), true)
    else if (tabela === 'plantas') {
      sobre.beginPath()
      sobre.arc(r.x, r.y, Math.max(r.r, 5 * px), 0, 7)
    } else if (tabela === 'zonas') {
      if (!r.p) {
        // Bairro só pintado não tem beira: acendem os lotes dele.
        sobre.fillStyle = cor
        sobre.globalAlpha = 0.22
        sobre.fill(lotesDaZona(id))
        sobre.globalAlpha = 1
        return
      }
      caminho(tracoDe(tabela, r), true)
      if (cor === LATAO) {
        sobre.fillStyle = 'rgba(243, 186, 102, 0.1)'
        sobre.fill()
      }
    } else if (r.largura || r.raio) {
      // A beira dos dois lados: a rua aparece acesa sem sumir embaixo da cor.
      caminho(tracoDe(tabela, r), ehFechada(tabela, r))
      sobre.strokeStyle = cor
      sobre.globalAlpha = 0.32
      sobre.lineWidth = (r.raio ? r.raio * 2 : r.largura) + 4 * px
      sobre.stroke()
      sobre.globalAlpha = 1
      contornar(cor, 1.4, [6, 5])
      return
    } else caminho(tracoDe(tabela, r), true)
    contornar(cor, largo)
  }
  let lotesAcesos = { chave: '', forma: null }
  function lotesDaZona(id) {
    const chave = `${id}|${c.versao}`
    if (lotesAcesos.chave === chave) return lotesAcesos.forma
    const forma = new Path2D()
    for (const casa of c.mesa.t.casas.values()) if (casa.zona === id) {
      terrenoDaCasa(casa).forEach(([x, y], k) => (k ? forma.lineTo(x, y) : forma.moveTo(x, y)))
      forma.closePath()
    }
    lotesAcesos = { chave, forma }
    return forma
  }
  /** O quarteirão escolhido acende por dentro; o bairro em volta fica só com a beira. */
  function oQuarteirao() {
    if (app.quarteirao) manchaDoQuarteirao(app.quarteirao.m, LATAO)
  }
  function selecionados() {
    const muitos = app.sel.length > 60
    for (const s of app.sel) {
      marcar(s, LATAO, muitos ? 1.2 : 2.2)
      const casa = s.tabela === 'casas' && !muitos && c.pega('casas', s.id)
      if (casa && casa.caminho) {
        caminho(casa.caminho)
        contornar(LATAO, 1.4, [4, 4])
      }
      if (casa && casa.trancada) cadeado(casa.x, casa.y)
    }
    if (app.sel.length > 1) {
      const pontos = app.sel.flatMap((s) => pontosDe(c, s))
      if (!pontos.length) return
      const [x0, y0, x1, y1] = caixaDosPontos(pontos, 3 * px)
      caminho([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true)
      contornar(LATAO, 1.2, [7, 6])
    }
  }
  function cadeado(x, y) {
    const u = 7 * px
    sobre.beginPath()
    sobre.arc(x, y - u * 0.5, u * 0.55, Math.PI, 0)
    sobre.strokeStyle = CREME
    sobre.lineWidth = 2 * px
    sobre.stroke()
    sobre.fillStyle = CREME
    sobre.fillRect(x - u * 0.8, y - u * 0.5, u * 1.6, u * 1.2)
  }
  function embaixoDoMouse() {
    const alvo = ferramentas.perto
    if (!alvo || alvo.alca || ferramentas.acao || app.escolhido(alvo.tabela, alvo.id)) return
    marcar(alvo, CREME, 1.4)
  }

  // -------------------------------------------------------------- o traço

  function traco() {
    const { acao } = ferramentas
    if (acao && acao.tipo === 'caixa' && acao.andou && ferramentas.onde) {
      const [a, b] = [acao.de, ferramentas.onde]
      caminho([[a.x, a.y], [b.x, a.y], [b.x, b.y], [a.x, b.y]], true)
      sobre.fillStyle = 'rgba(243, 186, 102, 0.14)'
      sobre.fill()
      contornar(LATAO, 1.4, [6, 5])
    }
    if (acao && acao.tipo === 'ponto') puxando(acao)
    if (acao && acao.tipo === 'tam' && acao.novo) {
      const r = c.pega('plantas', acao.id)
      sobre.beginPath()
      sobre.arc(r.x, r.y, acao.novo.r, 0, 7)
      contornar(CREME, 1.8)
      rotulo(r.x, r.y - acao.novo.r - 12 * px, `${Math.round(acao.novo.tam * 100)}%`, CREME, true)
    }
    const m = ferramentas.mancha()
    if (m) mostrarMancha(m)
    if (acao && acao.tipo === 'traco') riscando(acao)
    const { pedido } = app
    if (pedido && pedido.a) {
      sobre.beginPath()
      sobre.arc(...pedido.a, 6 * px, 0, 7)
      sobre.fillStyle = RUIM
      sobre.fill()
      contornar(CREME, 1.5)
    }
    if (pedido && pedido.tipo === 'colar' && ferramentas.onde && app.guardado) {
      const { itens, meio, bairros = [] } = app.guardado
      const [dx, dy] = [ferramentas.onde.x - meio[0], ferramentas.onde.y - meio[1]]
      sobre.save()
      sobre.translate(dx, dy)
      sobre.globalAlpha = 0.8
      for (const z of bairros) {
        caminho(tracoDe('zonas', z), true)
        sobre.fillStyle = ZONAS[z.tipo].cor
        sobre.globalAlpha = 0.2
        sobre.fill()
        sobre.globalAlpha = 0.8
        contornar(CREME, 2)
      }
      for (const { tabela, r } of itens) {
        caminho(tabela === 'casas' ? cantosDaCasa(r) : tabela === 'plantas' ? circulo(r.x, r.y, r.r, 10) : tracoDe(tabela, r), tabela === 'casas' || tabela === 'plantas' || ehFechada(tabela, r))
        contornar(CREME, 1.6)
      }
      sobre.restore()
    }
  }

  function riscando(acao) {
    const pontos = acao.solto ? [...acao.pontos, acao.solto] : acao.pontos
    if (pontos.length < 2) {
      if (acao.espera) bolinha(...pontos[0], CREME)
      return
    }
    const { cat, op } = app
    if (acao.forma === 'grade') return aGrade(pontos)
    const deLinha = DE_LINHA.includes(acao.forma)
    if (cat === 'ruas' || (cat === 'agua' && (deLinha || op.agua.peca === 'muro'))) {
      const linha = acao.forma === 'circulo' ? fechar(circulo(...pontos[0], comprimento(pontos[1][0] - pontos[0][0], pontos[1][1] - pontos[0][1]), 32)) : acao.forma === 'curva' ? curva(pontos) : deLinha ? pontos : fechar(voltaDe(acao.forma, pontos))
      const [largo, cor] = cat === 'ruas' ? [op.ruas.largura || tipoDeRua(op.ruas.tipo).largura, CORES_DO_CHAO[tipoDeRua(op.ruas.tipo).chao]] : op.agua.peca === 'rio' ? [op.agua.raio.rio * 2, AZUL] : [op.agua.largura[op.agua.peca], op.agua.peca === 'muro' ? '#a8a296' : CORES_DO_CHAO[OBRAS[op.agua.peca].chao]]
      caminho(linha)
      if (cat === 'ruas' && op.ruas.nascem) {
        // Os lotes que vêm dos dois lados, na cor do que vai nascer.
        sobre.globalAlpha = 0.34
        sobre.strokeStyle = ZONAS[op.ruas.nascem].cor
        sobre.lineWidth = largo + 13
        sobre.lineCap = 'butt'
        sobre.stroke()
        sobre.lineCap = 'round'
        sobre.globalAlpha = 1
      }
      sobre.strokeStyle = cor
      sobre.lineWidth = largo
      sobre.stroke()
      contornar(CREME, 1.2, [5, 5])
      if (acao.espera) for (const p of acao.pontos) bolinha(...p, CREME)
      medida(linha)
      return
    }
    if (acao.forma === 'poligono') {
      caminho(pontos)
      contornar(CREME, 1.6)
      for (const p of acao.pontos) bolinha(...p, CREME)
    }
  }
  const fechar = (p) => [...p, p[0]]
  const voltaDe = (forma, pontos) => {
    const [a, b] = [pontos[0], pontos[pontos.length - 1]]
    return forma === 'retangulo' ? [a, [b[0], a[1]], b, [a[0], b[1]]] : pontos
  }
  function aGrade([a, b]) {
    const [qx, qy] = app.op.ruas.quarteirao
    const [x0, y0, x1, y1] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]
    sobre.beginPath()
    for (let x = x0; x <= x1; x += qx) { sobre.moveTo(x, y0); sobre.lineTo(x, y1) }
    for (let y = y0; y <= y1; y += qy) { sobre.moveTo(x0, y); sobre.lineTo(x1, y) }
    sobre.strokeStyle = CORES_DO_CHAO[tipoDeRua(app.op.ruas.tipo).chao]
    sobre.lineWidth = app.op.ruas.largura || tipoDeRua(app.op.ruas.tipo).largura
    sobre.stroke()
    contornar(CREME, 1.2, [5, 5])
  }
  /** Quantos quadrados tem o traço: ajuda quem mede o mapa em passos. */
  function medida(linha) {
    let l = 0
    for (let i = 1; i < linha.length; i += 1) l += comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])
    if (l > 4 && ferramentas.onde) rotulo(ferramentas.onde.x + 16 * px, ferramentas.onde.y - 14 * px, `${Math.round(l)} quadrados`, CREME)
  }

  /** A mancha do pincel ou da forma, e o que ela pega: lotes na zona, árvores na borracha. */
  function mostrarMancha(m) {
    const { cat, op } = app
    const { modo, tipo, zona } = op.zonas
    const tirando = (cat === 'zonas' && (modo === 'tirar' || modo === 'diminuir')) || (cat === 'verde' && op.verde.tirar) || cat === 'apagar' || (cat === 'gente' && op.gente.modo === 'menos')
    const deQue = zona && c.pega('zonas', zona) ? c.pega('zonas', zona).tipo : tipo
    const cor = tirando ? RUIM : cat === 'zonas' ? (modo === 'refazer' ? CREME : ZONAS[deQue].cor) : cat === 'verde' ? BOM : cat === 'gente' ? LATAO : '#7cc4dc'
    // A forma de um bairro novo não pega lote: ela faz os dela.
    const pegaLotes = cat === 'zonas' && !m.quarteirao && (modo === 'tirar' || modo === 'refazer' || modo === 'pintar') && !ZONAS[tipo].chao
    const pegaCasas = pegaLotes || cat === 'gente' || (cat === 'apagar' && op.apagar.oQue !== 'plantas')
    const pegaPlantas = (cat === 'verde' && op.verde.tirar) || (cat === 'apagar' && op.apagar.oQue !== 'casas')
    sobre.fillStyle = cor
    if (m.linha || m.contorno === undefined) {
      const linha = m.linha || [m.comeco]
      if (m.quarteirao || m.aberto) manchaDoQuarteirao(m, cor)
      else {
        const largo = (m.raio || (m.caixa[2] - m.caixa[0]) / 2) * 2
        caminho(linha.length > 1 ? linha : [linha[0], linha[0]])
        if (cat === 'zonas' && !tirando) {
          // Um véu claro por baixo: sem ele o verde das casas simples some em cima do capim.
          sobre.globalAlpha = 0.3
          sobre.strokeStyle = CREME
          sobre.lineWidth = largo + 5 * px
          sobre.stroke()
        }
        sobre.globalAlpha = 0.3
        sobre.strokeStyle = cor
        sobre.lineWidth = largo
        sobre.stroke()
        sobre.globalAlpha = 1
      }
    } else {
      caminho(m.contorno, true)
      sobre.globalAlpha = 0.34
      sobre.fill()
      sobre.globalAlpha = 1
      // O verde das casas simples some em cima do capim: quem mostra a forma é a beira clara.
      contornar(tirando ? RUIM : CREME, 2)
    }
    if (pegaCasas) {
      sobre.beginPath()
      if (pegaLotes) for (const l of c.lotesDaCaixa(m.caixa)) if (m.dentro(l.x, l.y)) l.P.forEach(([x, y], k) => (k ? sobre.lineTo(x, y) : sobre.moveTo(x, y)))
      for (const { P, casa } of c.casas.perto(m.caixa)) if (m.dentro(casa.x, casa.y) && !(cat === 'zonas' ? casa.mao : casa.trancada)) P.forEach(([x, y], k) => (k ? sobre.lineTo(x, y) : sobre.moveTo(x, y)))
      sobre.globalAlpha = 0.55
      sobre.fill()
      sobre.globalAlpha = 1
    }
    if (pegaPlantas) {
      sobre.beginPath()
      for (const p of c.plantas.perto(m.caixa)) {
        if (!(cat === 'apagar' || (op.verde.todas ? p.grupo !== 'solta' : p.grupo === op.verde.grupo)) || !m.dentro(p.x, p.y)) continue
        sobre.moveTo(p.x + p.r, p.y)
        sobre.arc(p.x, p.y, p.r, 0, 7)
      }
      contornar(RUIM, 1.6)
    }
  }
  function manchaDoQuarteirao(m, cor) {
    if (m.aberto) {
      sobre.beginPath()
      sobre.arc(...m.meio, (m.caixa[2] - m.caixa[0]) / 2, 0, 7)
      sobre.globalAlpha = 0.2
      sobre.fill()
      sobre.globalAlpha = 1
      return
    }
    const { dentro, L, caixa } = m.quarteirao
    if (!m.imagem || m.cor !== cor) {
      const [x0, y0] = [Math.floor(caixa[0] * 2), Math.floor(caixa[1] * 2)]
      const tela = new OffscreenCanvas(Math.ceil(caixa[2] * 2) - x0, Math.ceil(caixa[3] * 2) - y0)
      const ctx = tela.getContext('2d')
      ctx.fillStyle = cor
      for (const q of dentro) ctx.fillRect((q % L) - x0, Math.floor(q / L) - y0, 1, 1)
      Object.assign(m, { imagem: tela, cor, canto: [x0 / 2, y0 / 2] })
    }
    sobre.globalAlpha = 0.36
    sobre.drawImage(m.imagem, ...m.canto, m.imagem.width / 2, m.imagem.height / 2)
    sobre.globalAlpha = 1
  }

  /** Puxando um ponto: a forma nova por cima da velha. */
  function puxando({ tabela, id, k, novo, para, andou }) {
    const r = c.pega(tabela, id)
    if (!r || !andou) return
    const anel = tabela === 'ruas' && String(r.p[0]) === String(r.p[r.p.length - 1])
    const p = novo ? [...r.p.slice(0, k), para, ...r.p.slice(k)] : r.p.map((v, i) => (i === k || (anel && k === 0 && i === r.p.length - 1) ? para : v))
    if (tabela === 'zonas') {
      caminho(tracoDe(tabela, { ...r, p }), true)
      sobre.fillStyle = ZONAS[r.tipo].cor
      sobre.globalAlpha = 0.26
      sobre.fill()
    } else {
      sobre.globalAlpha = 0.8
      fita(tabela, { ...r, p })
    }
    sobre.globalAlpha = 1
    caminho(tracoDe(tabela, { ...r, p }), ehFechada(tabela, r))
    contornar(CREME, 1.5)
  }

  // -------------------------------------------------------------- casa na mão

  function fantasma() {
    const { acao, fantasma: f } = ferramentas
    if (acao && acao.tipo === 'girar') return girando(acao)
    if (!f) return
    if (typeof f.solta === 'string') {
      const s = SOLTAS.find((v) => v.id === f.solta)
      sobre.beginPath()
      sobre.arc(f.x, f.y, s.raio, 0, 7)
      sobre.fillStyle = 'rgba(255, 243, 218, 0.3)'
      sobre.fill()
      contornar(CREME, 1.8)
      seta(f.x, f.y, f.giro, s.raio)
      return
    }
    if (f.dx !== undefined) {
      sobre.save()
      sobre.translate(f.dx, f.dy)
      for (const s of app.sel) marcar(s, CREME, 1.8)
      sobre.restore()
      return
    }
    aCasa(f)
  }
  function aCasa(f) {
    const P = cantosDaCasa(f)
    // A sombra some do lado de baixo: a casa está no ar, na mão dele.
    caminho(P.map(([x, y]) => [x + 0.8, y + 1.1]), true)
    sobre.fillStyle = 'rgba(12, 8, 4, 0.3)'
    sobre.fill()
    caminho(P, true)
    sobre.fillStyle = f.motivo ? 'rgba(214, 96, 84, 0.62)' : f.telhado ? f.telhado.cor : '#b0755a'
    sobre.globalAlpha = f.motivo ? 1 : 0.86
    sobre.fill()
    sobre.globalAlpha = 1
    const deitada = f.telhado ? !f.telhado.atraves : f.w >= f.d
    const [co, si] = [Math.cos(f.giro), Math.sin(f.giro)]
    const meia = (deitada ? f.w : f.d) / 2
    const [ux, uy] = deitada ? [co, si] : [-si, co]
    caminho([[f.x - ux * meia, f.y - uy * meia], [f.x + ux * meia, f.y + uy * meia]])
    sobre.strokeStyle = 'rgba(255, 240, 214, 0.6)'
    sobre.lineWidth = 0.18
    sobre.stroke()
    caminho(P, true)
    contornar(f.motivo ? RUIM : CREME, 2)
    const porta = portaDaCasa(f)
    seta(...porta, f.giro, 0.4)
    if (f.motivo) rotulo(f.x, Math.min(...P.map((v) => v[1])) - 14 * px, `Não cabe: ${f.motivo}`, RUIM, true)
  }
  /** Para onde a frente olha. */
  function seta(x, y, giro, longe) {
    const [dx, dy] = [-Math.sin(giro), Math.cos(giro)]
    const [a, b] = [longe + 4 * px, longe + 15 * px]
    const u = 5 * px
    caminho([[x + dx * a - dy * u, y + dy * a + dx * u], [x + dx * b, y + dy * b], [x + dx * a + dy * u, y + dy * a - dx * u]], true)
    sobre.fillStyle = LATAO
    sobre.fill()
    contornar(LATAO, 0.5)
  }
  function girando({ giro, emGrupo, meio }) {
    if (!emGrupo) {
      const [s] = app.sel
      const r = c.pega(s.tabela, s.id)
      if (s.tabela === 'casas') aCasa({ ...r, giro: r.giro + giro })
      else fantasmaDaPlanta(r, giro)
    } else {
      sobre.save()
      sobre.translate(...meio)
      sobre.rotate(giro)
      sobre.translate(-meio[0], -meio[1])
      for (const s of app.sel) marcar(s, CREME, 1.8)
      sobre.restore()
    }
    rotulo(meio[0], meio[1] - 18 * px, `${Math.round((giro * 180) / Math.PI)} graus`, CREME, true)
  }
  function fantasmaDaPlanta(r, giro) {
    sobre.beginPath()
    sobre.arc(r.x, r.y, r.r, 0, 7)
    contornar(CREME, 1.6)
    seta(r.x, r.y, r.giro + giro, r.r)
  }

  // -------------------------------------------------------------- alças e avisos

  function bolinha(x, y, cor, r = 5) {
    sobre.beginPath()
    sobre.arc(x, y, r * px, 0, 7)
    sobre.fillStyle = cor
    sobre.fill()
    sobre.strokeStyle = 'rgba(20, 14, 8, 0.85)'
    sobre.lineWidth = 1.6 * px
    sobre.stroke()
  }
  function alcas() {
    const { acao, perto } = ferramentas
    if ((acao && acao.tipo !== 'ponto') || ferramentas.mexendoNaBeira()) return
    const emCima = perto && perto.alca
    for (const a of ferramentas.alcas()) {
      const aqui = Boolean(emCima) && emCima.tipo === a.tipo && emCima.k === a.k && emCima.lado === a.lado
      if (acao && a.tipo !== 'ponto' && a.tipo !== 'novo') continue
      ALCAS[a.tipo](a, aqui)
    }
  }
  const ALCAS = {
    ponto: ({ x, y }, aqui) => bolinha(x, y, aqui ? LATAO : CREME, aqui ? 7.5 : 6),
    novo({ x, y }, aqui) {
      const u = (aqui ? 7.5 : 4.4) * px
      caminho([[x, y - u], [x + u, y], [x, y + u], [x - u, y]], true)
      sobre.fillStyle = aqui ? LATAO : 'rgba(255, 243, 218, 0.62)'
      sobre.fill()
      sobre.strokeStyle = 'rgba(20, 14, 8, 0.8)'
      sobre.lineWidth = 1.4 * px
      sobre.stroke()
      if (aqui) mais(x, y)
    },
    lado: ({ x, y }, aqui) => quadradinho(x, y, aqui),
    tam: ({ x, y }, aqui) => quadradinho(x, y, aqui),
    girar({ x, y, meio, presa }, aqui) {
      if (presa) {
        // A da casa fica na frente dela, presa por um fio curto.
        const l = comprimento(x - meio[0], y - meio[1]) || 1
        caminho([[x - ((x - meio[0]) / l) * 20 * px, y - ((y - meio[1]) / l) * 20 * px], [x, y]])
        contornar(LATAO, 1.6)
      }
      disco(x, y, aqui)
      sobre.beginPath()
      sobre.arc(x, y, 4.8 * px, -0.5, 4.2)
      sobre.stroke()
      ponta(x + Math.cos(-0.5) * 4.8 * px, y + Math.sin(-0.5) * 4.8 * px, -0.5 - Math.PI / 2)
    },
    mover({ x, y }, aqui) {
      disco(x, y, aqui)
      const u = 5.6 * px
      sobre.beginPath()
      sobre.moveTo(x - u, y)
      sobre.lineTo(x + u, y)
      sobre.moveTo(x, y - u)
      sobre.lineTo(x, y + u)
      sobre.stroke()
      for (let k = 0; k < 4; k += 1) ponta(x + Math.cos((k * Math.PI) / 2) * u, y + Math.sin((k * Math.PI) / 2) * u, (k * Math.PI) / 2)
    },
  }
  function quadradinho(x, y, aqui) {
    const u = (aqui ? 6 : 4.6) * px
    sobre.beginPath()
    sobre.rect(x - u, y - u, u * 2, u * 2)
    sobre.fillStyle = aqui ? LATAO : CREME
    sobre.fill()
    sobre.strokeStyle = 'rgba(20, 14, 8, 0.85)'
    sobre.lineWidth = 1.6 * px
    sobre.stroke()
  }
  /** O disco das alças de mover e girar; deixa o traço pronto para o desenho de dentro. */
  function disco(x, y, aqui) {
    sobre.beginPath()
    sobre.arc(x, y, (aqui ? 13.5 : 12) * px, 0, 7)
    sobre.fillStyle = aqui ? LATAO : DISCO
    sobre.fill()
    sobre.strokeStyle = aqui ? TINTA : LATAO
    sobre.lineWidth = 1.4 * px
    sobre.stroke()
    sobre.strokeStyle = sobre.fillStyle = aqui ? TINTA : CREME
    sobre.lineWidth = 1.6 * px
  }
  /** A pontinha de uma seta, virada para `rumo`. */
  function ponta(x, y, rumo) {
    const u = 3.4 * px
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    caminho([[x + co * u, y + si * u], [x - si * u * 0.8, y + co * u * 0.8], [x + si * u * 0.8, y - co * u * 0.8]], true)
    sobre.fill()
  }
  function mais(x, y) {
    const u = 3 * px
    sobre.beginPath()
    sobre.moveTo(x - u, y)
    sobre.lineTo(x + u, y)
    sobre.moveTo(x, y - u)
    sobre.lineTo(x, y + u)
    sobre.strokeStyle = TINTA
    sobre.lineWidth = 1.6 * px
    sobre.stroke()
  }

  /** Texto do mesmo tamanho em qualquer distância. */
  function rotulo(x, y, frase, cor, noMeio) {
    sobre.save()
    sobre.translate(x, y)
    sobre.scale(px, px)
    sobre.font = "600 13px 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"
    const l = sobre.measureText(frase).width
    const dx = noMeio ? -l / 2 : 0
    sobre.fillStyle = 'rgba(23, 19, 14, 0.92)'
    sobre.beginPath()
    sobre.roundRect(dx - 9, -17, l + 18, 25, 7)
    sobre.fill()
    sobre.fillStyle = cor
    sobre.fillText(frase, dx, 0)
    sobre.restore()
  }

  /** A recusa pisca em cima do que segurou o gesto. */
  function avisoNoLugar(agora) {
    const { aviso } = app
    if (!aviso || !aviso.onde || agora - aviso.desde > O_AVISO_FICA) return
    sobre.globalAlpha = 1 - ((agora - aviso.desde) / O_AVISO_FICA) ** 3
    marcar(aviso.onde, RUIM, 3)
    sobre.globalAlpha = 1
  }

  return { quadro, sujar: () => { camadaSuja = true }, nasceram: (ids) => nascendo.push(...ids.map((id) => ({ id, desde: performance.now() }))) }
}

/** `quanto` de 0 (dia claro) a 0,5 (madrugada). */
function luzDaHora(h) {
  const noite = Math.max(0, Math.min(1, h < 12 ? (6.6 - h) / 1.8 : (h - 18.4) / 1.8))
  const tarde = Math.max(0, 1 - Math.abs(h - 18.1) / 1.5) + Math.max(0, 1 - Math.abs(h - 6.4) / 1.1) * 0.7
  return noite > 0.02 && noite >= tarde * 0.4 ? { cor: '#0c1838', quanto: noite * 0.5 } : { cor: '#d9762c', quanto: tarde * 0.15 }
}
