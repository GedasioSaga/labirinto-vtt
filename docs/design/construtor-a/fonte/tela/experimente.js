/** O CARTÃO "EXPERIMENTE": seis coisas para fazer, que se marcam sozinhas quando ele faz. "Mostrar" abre a gaveta certa. */
import { linhaDaRua } from '../cidade.js'
import { comprimento } from '../../../cidades/fonte/contas.js'
import { botao, el, icone } from './dom.js'

/** A rua conta como curva quando é bem mais comprida que a reta entre as pontas, em proporção. */
const TORTA = 1.035

export function criarExperimente({ app, cartao }) {
  const { c } = app
  const feitos = app.desafios
  const meio = { moveu: false, girou: false, tirou: false }
  const DESAFIOS = [
    ['bairro', 'Desenhe um bairro e veja ele se encher.', 'Arraste dando a volta num pedaço de terra e solte.', () => { Object.assign(app.op.zonas, { modo: 'por', forma: 'laco', tipo: 'simples', zona: 0 }); app.trocarCategoria('zonas') }],
    ['zona', 'Encha um quarteirão só com outra coisa.', 'Clique no chão do bairro, clique de novo no quarteirão e escolha na ficha da esquerda.', () => app.trocarCategoria('selecionar')],
    ['rua', 'Faça uma rua curva com casas dos dois lados.', 'Arraste no mapa fazendo uma curva e solte.', () => { Object.assign(app.op.ruas, { forma: 'mao', nascem: app.op.ruas.nascem || 'simples', lados: 'ed' }); app.trocarCategoria('ruas') }],
    ['casa', 'Pegue uma casa, mova e gire.', 'Arraste uma casa; depois puxe o disco da seta curva, ou aperte R.', () => app.trocarCategoria('selecionar')],
    ['quebramar', 'Puxe o quebra-mar para outra forma.', 'Desenhe um da praia para o mar, depois arraste um dos pontos claros dele.', irAoMar],
    ['arvores', 'Tire as árvores de um lugar e ponha em outro.', 'Pinte sobre a mata para tirar. Depois troque para Planta e pinte num lugar limpo.', () => { Object.assign(app.op.verde, { tirar: !meio.tirou, grupo: 'arvore', forma: 'pincel', todas: false }); app.trocarCategoria('verde') }],
  ]
  let aberto = true
  let mostrando = null
  const fez = (id) => {
    if (feitos.has(id)) return
    feitos.add(id)
    if (mostrando === id) mostrando = null
    pintar(id)
  }

  /** Só contam as ruas que ele fez: a cidade pronta já vem cheia de ruas curvas. */
  const dele = new Set()
  c.mesa.avisados.push((mudou) => {
    if (app.ocupada || feitos.has('rua')) return
    for (const m of mudou) if (m.tabela === 'ruas' && m.depois && !m.depois.da && (!m.antes || m.antes.p !== m.depois.p)) dele.add(m.id)
    conferirRua()
  })
  app.ouvir('fezBairro', () => fez('bairro'))
  app.ouvir('trocouZona', () => fez('zona'))
  app.ouvir('moveu', () => { meio.moveu = true; if (meio.girou) fez('casa'); else pintar() })
  app.ouvir('girou', () => { meio.girou = true; if (meio.moveu) fez('casa'); else pintar() })
  app.ouvir('puxou-obras', () => { const [s] = app.sel; if (s && s.tabela === 'obras' && c.pega('obras', s.id).feitio === 'quebramar') fez('quebramar') })
  app.ouvir('arrancou', () => { meio.tirou = true; pintar() })
  app.ouvir('plantou', () => { if (meio.tirou) fez('arvores') })
  pintar()

  /** Uma rua torta com casa dos dois lados, contada pelo lado em que cada casa cai. */
  function conferirRua() {
    for (const id of dele) {
      const rua = c.pega('ruas', id)
      const casas = rua && c.casasDaRua.get(id)
      if (!casas || casas.size < 4) continue
      const linha = linhaDaRua(rua)
      let l = 0
      for (let i = 1; i < linha.length; i += 1) l += comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1])
      if (l < comprimento(linha[0][0] - linha[linha.length - 1][0], linha[0][1] - linha[linha.length - 1][1]) * TORTA) continue
      const lados = new Set([...casas].map((id) => c.pega('casas', id)).filter(Boolean).map((o) => o.lado))
      if (lados.size > 1) return void fez('rua')
    }
  }
  function irAoMar() {
    app.op.agua.peca = 'quebramar'
    app.op.agua.forma.quebramar = 'mao'
    app.trocarCategoria('agua')
    app.irPara(COSTA[0], COSTA[1])
  }

  function pintar(novo) {
    const parte = { casa: meio.moveu ? 'Falta girar.' : meio.girou ? 'Falta mover.' : '', arvores: meio.tirou ? 'Agora ponha em outro lugar.' : '' }
    cartao.replaceChildren(
      el('button', { type: 'button', class: 'experimente__topo', 'aria-expanded': String(aberto), aoclick: () => { aberto = !aberto; pintar() } }, el('h2', { texto: feitos.size === DESAFIOS.length ? 'Você fez tudo' : 'Experimente' }), el('span', { texto: `${feitos.size} de ${DESAFIOS.length}` }), icone('seta')),
      aberto ? el('ol', {}, DESAFIOS.map(([id, frase, como, mostrar]) => el('li', { class: `${feitos.has(id) ? 'feito' : ''}${novo === id ? ' agora' : ''}` }, el('i', { class: 'marca' }, feitos.has(id) && icone('certo')), el('div', {}, el('p', { texto: frase }), !feitos.has(id) && (mostrando === id || parte[id]) && el('small', { texto: [parte[id], mostrando === id && como].filter(Boolean).join(' ') })), !feitos.has(id) && botao({ texto: 'Mostrar', titulo: `Abrir onde se faz: ${frase}`, chave: `mostrar-${id}`, ao: () => { mostrando = id; mostrar(); pintar() } })))) : '')
    cartao.dataset.aberto = String(aberto)
  }
}
/** Um lugar da costa perto do começo, com mar de um lado e terra do outro. */
const COSTA = [98, 262]
