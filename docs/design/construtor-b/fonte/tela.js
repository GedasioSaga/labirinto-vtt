/**
 * A TELA: a câmera, o dedo e os dois quadros (o mapa em azulejos e o que vai por cima). Um cursor só: clicou, escolheu; puxou
 * a alça, mudou; com um pincel na mão, arrastar desenha, e clicar no que já existe ainda escolhe.
 */
import { TINTAS_DA_HORA } from '../../cidades/fonte/hora.js'
import { comprimento, entre } from '../../cidades/fonte/contas.js'
import { alcasDe, fantasma, puxar } from './alcas.js'
import { criarCena } from './cenaDaMesa.js'
import { caixaDaCoisa, centroDe, mover, naCaixaDeEscolha, noPonto, pontosDe, pousarCasa, quarteiraoEm, tirarPonto } from './gestos.js'
import { juntarCaixas } from './geometria.js'
import { USOS, acharCoisa } from './modelo.js'
import { AGUAS, dePassar, desenhoDe, formaAtual, gestoDe, porCliques } from './pinceis.js'
import { criarNevoa, desenharAlcas, desenharEscolha, desenharGente, desenharLaco, desenharPonta, desenharQuarteirao, desenharTraco, desenharVista, escreverNomes } from './sobreposto.js'

/** Pixels de tela por quadrado: o mais longe e o mais perto. */
const [LONGE, PERTO] = [1.6, 64]
const [COMECA_A_ARRASTAR, PEGA_ALCA] = [4, 13]
const PASSO_DO_TRACO = 0.5
/** Quanto a onda do desenho novo leva para sair do dedo, em ms. */
const ONDA = 420
const [AMANHECE, ANOITECE] = [6, 18]
const NOMES_ATE = 9
const GIRO_DA_TECLA = Math.PI / 12

export function criarTela({ mapa, cima, mesa, azulejos, aoMudarVista }) {
  const [M, C] = [mapa.getContext('2d', { alpha: false }), cima.getContext('2d')]
  const cena = criarCena()
  const nevoa = criarNevoa()
  let k = 1
  const vista = { x: 0, y: 0, escala: 4 }
  let arrasto = null
  /** O desenho ponto a ponto em andamento. */
  let cliques = []
  let dedo = null
  let naMira = null
  let pairando = null
  let alcas = []
  const sujo = { mapa: true, cima: true }
  let marcado = 0
  let mostra = { vista: null, trechos: null, gente: [], hora: 12, comGente: true, jogadora: false, nomes: true }
  let espaco = false
  let noite = false

  const pedir = (qual = 'mapa') => { sujo[qual] = true; if (!marcado) marcado = requestAnimationFrame(quadro) }
  const escuro = () => { const h = mostra.hora; return entre(Math.max((AMANHECE + 0.7 - h) / 1.4, (h - ANOITECE + 0.7) / 1.4), 0, 1) }

  function medirCanvas() {
    k = Math.min(2, window.devicePixelRatio || 1)
    const r = cima.getBoundingClientRect()
    const antes = [M.canvas.width, M.canvas.height]
    const [w, h] = [Math.max(1, Math.round(r.width * k)), Math.max(1, Math.round(r.height * k))]
    if (antes[0] === w && antes[1] === h) return
    for (const c of [mapa, cima]) Object.assign(c, { width: w, height: h })
    pedir(); pedir('cima')
  }

  function quadro() {
    marcado = 0
    if (sujo.mapa) {
      sujo.mapa = false
      M.fillStyle = '#17150f'
      M.fillRect(0, 0, mapa.width, mapa.height)
      azulejos.desenhar(M, vista)
      const e = escuro()
      if (e > 0) azulejos.anoitecer(M, vista, e, 0.75, TINTAS_DA_HORA.noite)
      if (azulejos.ondaViva()) pedir()
    }
    if (sujo.cima) { sujo.cima = false; desenharCima() }
  }

  function desenharCima() {
    const { estado, escolha, quarteirao, pincel } = mesa
    C.clearRect(0, 0, cima.width, cima.height)
    if (!estado) return
    if (mostra.vista) desenharVista(C, mostra.vista, mostra.trechos, vista, k)
    if (mostra.comGente) desenharGente(C, mostra.gente, mostra.hora, vista, k, escolha.length === 1 && escolha[0].tipo === 'casa' ? escolha[0].id : null)
    if (mostra.jogadora) { nevoa(C, estado, vista); escreverNomes(C, estado, vista, k, new Set(estado.conhecidas)); return }
    if (vista.escala / k < NOMES_ATE && mostra.nomes) escreverNomes(C, estado, vista, k, null, escolha[0]?.tipo === 'area' ? escolha[0].id : null)
    if (pairando && !arrasto && !escolha.some((r) => r.id === pairando.id)) desenharEscolha(C, estado, [pairando], vista, k, true)
    if (quarteirao) desenharQuarteirao(C, quarteirao.q, vista, k)
    desenharEscolha(C, estado, escolha, vista, k)
    if (arrasto?.andou && (arrasto.tipo === 'coisa' || arrasto.tipo === 'alca')) desenharEscolha(C, mesa.firme, escolha, vista, k, true, (ref, c) => fantasma(ref, c, arrasto, dedo))
    alcas = arrasto?.tipo === 'coisa' || cliques.length || pincel === 'forma' ? [] : alcasDe(estado, escolha, vista.escala / k)
    desenharAlcas(C, alcas, vista, k, naMira)
    if (arrasto?.tipo === 'laco') desenharLaco(C, arrasto.de, dedo, vista, k)
    if (pincel !== 'cursor') desenharPincel(pincel, mesa.opcoes[pincel])
  }
  function desenharPincel(pincel, op) {
    const traco = arrasto?.tipo === 'traco' ? arrasto.traco : cliques.length && dedo ? [...cliques, dedo] : null
    const forma = formaAtual(pincel, op)
    if (traco && !dePassar(pincel) && pincel !== 'casa' && forma !== 'quarteirao') {
      const linha = pincel === 'rua' || (pincel === 'agua' && AGUAS[op.que][1] === 'linha')
      const largura = !linha ? (pincel === 'muro' ? 2 : 0) : pincel === 'rua' ? op.largura : op.que === 'rio' ? op.raio * 2 : 4
      desenharTraco(C, desenhoDe(pincel, op, traco), { cor: pincel === 'bairro' ? USOS[op.uso].cor : pincel === 'agua' ? (op.que === 'aterro' ? '#9aa468' : '#4b8b9a') : null, largura, macia: forma === 'mao' || forma === 'curva' || forma === 'circulo' }, vista, k)
      for (const [x, y] of cliques) desenharAlcas(C, [{ q: 'ponto', x, y }], vista, k)
    }
    // Numa cidade grande o mapa espera o dedo parar: até lá, o rastro mostra por onde o pincel passou.
    if (arrasto?.tipo === 'traco' && pintaPassando() && mesa.atrasada && traco.length > 1) desenharTraco(C, { p: traco }, { cor: '#fff1d6', largura: op.raio * 2, macia: false }, vista, k)
    if (dedo && (dePassar(pincel) || forma === 'pincel')) desenharPonta(C, dedo, op.faz === 'npc' ? 1 : op.raio, vista, k)
  }

  // ---------------------------------------------------------------- o que mudou no estado

  function trocarEstado({ efeito, tudo = false, provisorio } = {}) {
    noite = escuro() > 0
    const { delta, caixas, mudou } = cena.atualizar(mesa.estado, { noite, tudo })
    if (tudo) azulejos.limpar()
    if (mudou) {
      const v = azulejos.novaVersao()
      azulejos.paraODaPagina({ tipo: 'cena', delta, versao: v })
      azulejos.trocarCena(mesa.estado, caixas, efeito && !provisorio ? { ...efeito, dura: ONDA } : null, v)
    }
    pairando = null
    pedir(); pedir('cima')
  }
  /** A hora só refaz os azulejos quando vira de dia para noite. */
  function trocarHora(h) {
    mostra.hora = h
    if (escuro() > 0 !== noite) trocarEstado({ tudo: false })
    if (escuro() > 0 || noite) pedir()
    pedir('cima')
  }

  // ---------------------------------------------------------------- câmera

  const noMapa = (e) => { const r = cima.getBoundingClientRect(); return [vista.x + ((e.clientX - r.left) * k) / vista.escala, vista.y + ((e.clientY - r.top) * k) / vista.escala] }
  function acertarVista() {
    const { largura, altura } = mesa.estado
    const [w, h] = [mapa.width / vista.escala, mapa.height / vista.escala]
    vista.x = w > largura ? (largura - w) / 2 : entre(vista.x, -w * 0.35, largura - w * 0.65)
    vista.y = h > altura ? (altura - h) / 2 : entre(vista.y, -h * 0.35, altura - h * 0.65)
    pedir(); pedir('cima')
    aoMudarVista()
  }
  function zoom(fator, onde = [vista.x + mapa.width / vista.escala / 2, vista.y + mapa.height / vista.escala / 2]) {
    const nova = entre(vista.escala * fator, LONGE * k, PERTO * k)
    const f = vista.escala / nova
    Object.assign(vista, { x: onde[0] - (onde[0] - vista.x) * f, y: onde[1] - (onde[1] - vista.y) * f, escala: nova })
    acertarVista()
  }
  function enquadrar([x0, y0, x1, y1], folga = 1.15, maximo = 26) {
    const escala = entre(Math.min(mapa.width / ((x1 - x0) * folga), mapa.height / ((y1 - y0) * folga)), LONGE * k, maximo * k)
    Object.assign(vista, { escala, x: (x0 + x1) / 2 - mapa.width / escala / 2, y: (y0 + y1) / 2 - mapa.height / escala / 2 })
    acertarVista()
  }

  // ---------------------------------------------------------------- o dedo

  const folga = () => entre((7 * k) / vista.escala, 0.25, 3)
  const alcaEm = ([x, y]) => { let melhor = null; let d = (PEGA_ALCA * k) / vista.escala; for (const a of alcas) { const v = comprimento(a.x - x, a.y - y) * (a.q === 'meio' ? 1.3 : 1); if (v < d) { d = v; melhor = a } } return melhor }
  const escolhido = (ref) => ref && mesa.escolha.some((r) => r.tipo === ref.tipo && r.id === ref.id)

  cima.addEventListener('pointerdown', (e) => {
    if (arrasto) return
    cima.setPointerCapture(e.pointerId)
    const p = noMapa(e)
    dedo = p
    const comum = { de: p, tela: [e.clientX, e.clientY], id: e.pointerId, andou: false }
    if (e.button === 2 && cliques.length === 0 && mesa.pincel === 'cursor' && alcaEm(p)?.q === 'ponto') { tirarAlca(alcaEm(p)); return }
    if (e.button !== 0 || espaco || mostra.jogadora) { arrasto = { ...comum, tipo: 'andar', largar: e.button === 2, x: vista.x, y: vista.y }; return }
    const alca = cliques.length ? null : alcaEm(p)
    if (alca) { arrasto = { ...comum, tipo: 'alca', alca }; return }
    const { pincel } = mesa
    if (pincel !== 'cursor') {
      const op = mesa.opcoes[pincel]
      const forma = formaAtual(pincel, op)
      if (porCliques(forma)) { arrasto = { ...comum, tipo: 'clique' }; return }
      arrasto = { ...comum, tipo: 'traco', pincel, traco: [p] }
      if (pintaPassando()) passar()
      return
    }
    if (e.shiftKey) { arrasto = { ...comum, tipo: 'laco' }; return }
    const ref = noPonto(mesa.estado, ...p, folga())
    if (ref && (ref.tipo === 'casa' || ref.tipo === 'objeto') && !acharCoisa(mesa.estado, ref).tranca) arrasto = { ...comum, tipo: 'coisa', ref, giro: 0 }
    else arrasto = { ...comum, tipo: 'andar', clica: true, x: vista.x, y: vista.y }
  })

  cima.addEventListener('pointermove', (e) => {
    const p = noMapa(e)
    dedo = p
    if (!arrasto) { pairar(p); return }
    if (e.pointerId !== arrasto.id) return
    if (!arrasto.andou && comprimento(e.clientX - arrasto.tela[0], e.clientY - arrasto.tela[1]) < COMECA_A_ARRASTAR) return
    if (!arrasto.andou && arrasto.tipo === 'coisa' && !escolhido(arrasto.ref)) mesa.escolher([arrasto.ref])
    arrasto.andou = true
    arrasto.reto = e.shiftKey
    arrasto.solta = e.altKey
    if (arrasto.tipo === 'andar') {
      Object.assign(vista, { x: arrasto.x - ((e.clientX - arrasto.tela[0]) * k) / vista.escala, y: arrasto.y - ((e.clientY - arrasto.tela[1]) * k) / vista.escala })
      acertarVista()
    } else if (arrasto.tipo === 'alca' || arrasto.tipo === 'coisa') tentarPuxar()
    else if (arrasto.tipo === 'traco') {
      const passos = e.getCoalescedEvents?.() || [e]
      for (const v of passos.length ? passos : [e]) { const q = noMapa(v); const u = arrasto.traco.at(-1); if (comprimento(q[0] - u[0], q[1] - u[1]) > PASSO_DO_TRACO) arrasto.traco.push(q) }
      if (arrasto.traco.length < 2 || arrasto.traco.at(-1) !== p) arrasto.ponta = p
      if (pintaPassando()) passar()
    }
    pedir('cima')
  })
  function tentarPuxar() {
    const a = arrasto
    a.fazer = a.tipo === 'alca' ? puxar(mesa.escolha, a.alca, a.de, dedo, a.reto) : arrastarCoisa(a, dedo)
    mesa.tentar(a.fazer)
  }
  function arrastarCoisa(a, ate) {
    const refs = mesa.escolha
    const [dx, dy] = [ate[0] - a.de[0], ate[1] - a.de[1]]
    const { giro, solta } = a
    if (refs.length > 1 || a.ref.tipo !== 'casa') return (e) => mover(e, refs, dx, dy)
    return (e) => { const c = acharCoisa(e, a.ref); return c && pousarCasa(e, a.ref.id, c.x + dx, c.y + dy, c.giro + giro, !solta) }
  }
  const pintaPassando = () => dePassar(mesa.pincel) && mesa.opcoes[mesa.pincel].faz !== 'npc'
  function passar() {
    const { pincel, traco } = arrasto
    const copia = [...traco]
    arrasto.fazer = gestoDe(pincel, { ...mesa.opcoes[pincel] }, copia)
    mesa.tentar(arrasto.fazer)
  }

  cima.addEventListener('pointerup', (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return
    const a = arrasto
    arrasto = null
    const p = noMapa(e)
    dedo = p
    if (a.tipo === 'andar') { if (!a.andou) { if (a.largar) largar(); else if (a.clica) clicar(p, e.shiftKey) } }
    else if (a.tipo === 'laco') { if (a.andou) lacar(a.de, p); else clicar(p, true) }
    else if (a.tipo === 'coisa') { if (a.andou) soltarCoisa(a); else clicar(p, e.shiftKey) }
    else if (a.tipo === 'alca') { if (a.andou) soltarAlca(a) }
    else if (a.tipo === 'clique') porClique(p)
    else soltarTraco(a, p, e.shiftKey)
    pedir('cima')
  })
  cima.addEventListener('pointercancel', () => { arrasto = null; mesa.largarTentativa(); pedir('cima') })
  cima.addEventListener('pointerleave', () => { if (!arrasto) { dedo = null; pairando = null; pedir('cima') } })
  cima.addEventListener('dblclick', (e) => { if (cliques.length > 1) fecharCliques(); else { const a = alcaEm(noMapa(e)); if (a?.q === 'ponto') tirarAlca(a) } })
  cima.addEventListener('contextmenu', (e) => e.preventDefault())
  cima.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-entre(e.deltaY, -160, 160) * 0.0022), noMapa(e)) }, { passive: false })

  function pairar(p) {
    const alca = alcaEm(p)
    const { pincel } = mesa
    const pega = pincel === 'cursor' && !cliques.length && !mostra.jogadora
    const ref = !alca && pega ? noPonto(mesa.estado, ...p, folga()) : null
    cima.style.cursor = mostra.jogadora ? 'grab' : alca ? (alca.q === 'girar' ? 'alias' : 'move') : !pega ? 'crosshair' : ref && ref.tipo !== 'area' && ref.tipo !== 'agua' ? 'pointer' : 'grab'
    const novo = ref && ref.tipo !== 'agua' && ref.tipo !== 'area' ? ref : null
    if (alca !== naMira || novo?.id !== pairando?.id || pincel !== 'cursor') { naMira = alca; pairando = novo; pedir('cima') }
  }
  function clicar(p, soma) {
    mesa.ondeClicou = p
    const ref = noPonto(mesa.estado, ...p, folga())
    if (soma) { if (ref) mesa.escolher(escolhido(ref) ? mesa.escolha.filter((r) => r.id !== ref.id) : [...mesa.escolha.filter((r) => r.tipo !== 'area'), ref]); return }
    // O segundo clique no chão do bairro desce para o quarteirão; o terceiro volta ao bairro.
    if (ref?.tipo === 'area' && escolhido(ref)) { const q = quarteiraoEm(mesa.estado, ...p); if (q) { mesa.escolher([], { x: p[0], y: p[1], q }); return } }
    mesa.escolher(ref ? [ref] : [])
  }
  function lacar(a, b) {
    const refs = naCaixaDeEscolha(mesa.estado, [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])])
    mesa.escolher(refs)
    mesa.recado(refs.length ? `${refs.length} ${refs.length === 1 ? 'coisa escolhida' : 'coisas escolhidas'}. Arraste, gire, copie ou apague todas juntas.` : 'Nada inteiro dentro da caixa.')
  }
  function soltarCoisa(a) {
    a.fazer ||= arrastarCoisa(a, dedo)
    mesa.firmar(a.fazer, { gesto: a.giro ? 'mover e girar' : 'mover', efeito: { x: dedo[0], y: dedo[1] }, naoDeu: 'Não há lugar livre por ali. Solte num chão aberto, fora da água.' })
  }
  function soltarAlca(a) {
    const gesto = { mover: 'mover', girar: 'girar', ponto: 'ponto', meio: 'ponto', lado: 'tamanho', tamanho: 'tamanho' }[a.alca.q]
    mesa.firmar(a.fazer, { gesto, efeito: { x: dedo[0], y: dedo[1] }, naoDeu: gesto === 'girar' || gesto === 'mover' ? 'Está trancado. Destranque para mexer.' : 'Assim não cabe.' })
  }
  function tirarAlca(alca) {
    const [ref] = mesa.escolha
    if ((pontosDe(mesa.estado, ref)?.length || 0) > 2) mesa.firmar((e) => tirarPonto(e, ref, alca.i), { gesto: 'ponto', naoDeu: 'Com menos pontos que isso ela deixa de existir. Use Apagar.' })
  }

  function porClique(p) {
    const [a] = cliques
    if (cliques.length > 2 && comprimento(a[0] - p[0], a[1] - p[1]) * vista.escala < 12 * k) fecharCliques()
    else if (!cliques.length || comprimento(cliques.at(-1)[0] - p[0], cliques.at(-1)[1] - p[1]) > 1) {
      cliques.push(p)
      if (cliques.length === 1) mesa.recado('Clique para pôr cada ponto. Enter ou dois cliques terminam; Backspace tira o último.')
    }
    pedir('cima')
  }
  function fecharCliques() {
    const traco = cliques
    cliques = []
    if (traco.length > 1) desenhar(traco)
    pedir('cima')
  }
  function soltarTraco(a, p, soma) {
    if (a.ponta && !dePassar(a.pincel)) a.traco.push(p)
    if (!a.andou && a.pincel !== 'casa' && !dePassar(a.pincel) && formaAtual(a.pincel, mesa.opcoes[a.pincel]) !== 'quarteirao') { clicar(p, soma); return }
    // Clicar numa casa pronta com o pincel Casa é escolher, não empilhar outra.
    if (!a.andou && a.pincel === 'casa' && noPonto(mesa.estado, ...p, 0.1)?.tipo === 'casa') { clicar(p, soma); return }
    desenhar(a.traco, a.fazer)
  }
  function desenhar(traco, fazer) {
    const { pincel } = mesa
    const op = mesa.opcoes[pincel]
    const fim = traco.at(-1)
    const r = mesa.firmar(fazer || gestoDe(pincel, { ...op }, traco), {
      gesto: `pincel ${pincel}`, efeito: { x: fim[0], y: fim[1] }, escolher: !dePassar(pincel) && !(op.ficar && pincel !== 'casa') || op.faz === 'npc',
      naoDeu: op.faz === 'npc' ? 'Clique em cima de uma casa.' : NAO_DEU[pincel], diz: (v) => (v.quantas ? DIZ[pincel]?.(v.quantas, op) : ''),
    })
    if (r && !op.ficar) mesa.pegar('cursor')
  }

  function largar() {
    if (cliques.length) cliques = []
    else if (arrasto) { arrasto = null; mesa.largarTentativa() }
    else if (mesa.pincel !== 'cursor') mesa.pegar('cursor')
    else if (mesa.quarteirao || mesa.escolha.length) mesa.escolher([])
    else return false
    pedir('cima')
    return true
  }

  return {
    zoom, enquadrar, irPara: (v) => { Object.assign(vista, v); acertarVista() }, trocarEstado, trocarHora, largar, medirCanvas, pedir, fecharCliques, vista,
    mostrar: (campos) => { Object.assign(mostra, campos); pedir('cima') },
    inteira: () => enquadrar([0, 0, mesa.estado.largura, mesa.estado.altura], 1.02),
    tirarClique: () => { cliques.pop(); pedir('cima') }, desenhando: () => cliques.length > 0,
    segurarEspaco: (v) => { espaco = v; cima.style.cursor = v ? 'grab' : '' },
    /** R: gira o que está no dedo ou o que está escolhido. */
    girarTecla: (sentido) => { if (arrasto?.tipo === 'coisa') { arrasto.giro += GIRO_DA_TECLA * sentido; tentarPuxar(); return true } return false },
    dedo: () => dedo, ocupado: () => azulejos.ocupado(), arrastando: () => arrasto?.andou === true && arrasto.tipo !== 'andar',
    /** O retângulo da escolha na janela, para a barrinha e a ficha ficarem junto dela. */
    ancora() {
      const { estado, escolha, quarteirao } = mesa
      const caixas = quarteirao ? [quarteirao.q.caixa] : escolha.map((r) => { const c = acharCoisa(estado, r); return c && caixaDaCoisa(r.tipo, c) }).filter(Boolean)
      if (!caixas.length) return null
      let c = juntarCaixas(caixas)
      // Rua ou rio que atravessa a tela não tem lado: a barrinha fica junto de onde ele clicou.
      const [w, h] = [mapa.width / vista.escala, mapa.height / vista.escala]
      if (c[2] - c[0] > w * 0.5 || c[3] - c[1] > h * 0.7) { const [x, y] = mesa.ondeClicou || centroDe(estado, escolha); const [mx, my] = [entre(x, vista.x + w * 0.2, vista.x + w * 0.8), entre(y, vista.y + h * 0.2, vista.y + h * 0.8)]; c = [mx, my, mx, my] }
      const r = cima.getBoundingClientRect()
      return [(c[0] - vista.x), (c[1] - vista.y), (c[2] - vista.x), (c[3] - vista.y)].map((v, i) => (v * vista.escala) / k + (i % 2 ? r.top : r.left))
    },
  }
}

const NAO_DEU = {
  bairro: 'Muito pequeno para um bairro. Desenhe uma forma maior.', rua: 'Rua curta demais. Arraste mais longe.', casa: 'Aqui não cabe casa: é água ou não sobra chão.', arvore: 'Não há chão livre para plantar aqui.',
  muro: 'Muro curto demais. Arraste mais longe.', agua: 'Curto demais. Arraste mais longe.', gente: 'Nenhuma casa debaixo do pincel.', apagar: 'Nada para apagar aqui.', forma: 'Assim o bairro some. Para tirar ele daqui, use Apagar.',
}
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const DIZ = {
  arvore: (n) => plural(n, 'planta posta', 'plantas postas'), apagar: (n) => plural(n, 'coisa apagada', 'coisas apagadas'),
  gente: (n, op) => `${op.faz === 'mais' ? 'Mais' : 'Menos'} gente em ${plural(n, 'casa', 'casas')}`,
}
