/**
 * A BARRINHA: o que mais se faz com o que está escolhido, ao lado dele no mapa. A ficha da esquerda continua com todo o
 * resto. Ela some enquanto a mão está ocupada, para nunca ficar entre o mouse e o desenho.
 */
import { entre } from '../../../cidades/fonte/contas.js'
import * as b from '../bairro.js'
import * as g from '../gestos.js'
import * as t from '../terreno.js'
import { caixaDaSelecao } from './selecao.js'
import { botao } from './dom.js'

/** Distância até o que está escolhido, em pixels; em cima, ela pula também as alças de mover e girar. */
const [PERTO, POR_CIMA] = [16, 62]
/** De quanto em quanto tempo ela confere se os botões ainda são os mesmos, em ms. */
const CONFERE = 250

export function criarBarrinha({ app, no, mapa, ferramentas }) {
  const { c } = app
  let suja = true
  let conferiu = 0
  let assinatura = ''
  let tamanho = [0, 0]
  let lugar = ''
  for (const oQue of ['sel', 'barra', 'pedido']) app.ouvir(oQue, () => { suja = true; conferiu = 0 })
  c.mesa.avisados.push(() => { suja = true })

  function quadro(agora) {
    const naBeira = ferramentas.mexendoNaBeira()
    const caixa = app.sel.length && !app.jogadora && !app.ocupada && !app.pedido && !ferramentas.ocupada() ? app.quarteirao ? app.quarteirao.m.caixa : caixaDaSelecao(c, app.sel) : null
    const naVista = caixa && aVista(caixa)
    no.classList.toggle('visivel', Boolean(naVista))
    if (!naVista) return
    if (suja && agora - conferiu > CONFERE) {
      suja = false
      conferiu = agora
      montar(naBeira ? doPincel() : botoes())
    }
    pendurar(naVista)
  }

  /** A caixa em pixels da tela, se algum pedaço dela aparece fora dos painéis. */
  function aVista(caixa) {
    const livre = mapa().livre()
    const [[x0, y0], [x1, y1]] = [mapa().naTela(caixa[0], caixa[1]), mapa().naTela(caixa[2], caixa[3])]
    return x1 < livre[0] || x0 > livre[2] || y1 < livre[1] || y0 > livre[3] ? null : { caixa: [x0, y0, x1, y1], livre }
  }

  function montar(lista) {
    const nova = JSON.stringify(lista.map((v) => [v.texto, v.ic, v.parado, v.ligado]))
    if (nova === assinatura) {
      // Os mesmos botões, para outra coisa escolhida: só o que eles fazem muda.
      lista.forEach((v, k) => { no.children[k].agora = v.ao })
      return
    }
    assinatura = nova
    const foco = no.contains(document.activeElement) ? document.activeElement.dataset.chave : null
    no.replaceChildren(...lista.map((v) => {
      const bt = botao({ ...v, chave: `ao-lado-${v.texto}`, ao: () => bt.agora() })
      bt.agora = v.ao
      return bt
    }))
    if (foco) no.querySelector(`[data-chave="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true })
    tamanho = [no.offsetWidth, no.offsetHeight]
  }

  function pendurar({ caixa: [x0, y0, x1, y1], livre }) {
    const [w, h] = tamanho
    const x = entre((Math.max(x0, livre[0]) + Math.min(x1, livre[2])) / 2 - w / 2, livre[0], Math.max(livre[0], livre[2] - w))
    const embaixo = y1 + PERTO
    const emCima = y0 - POR_CIMA - h
    const y = embaixo + h <= livre[3] ? embaixo : emCima >= livre[1] ? emCima : livre[3] - h
    const novo = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
    if (novo !== lugar) no.style.transform = lugar = novo
  }

  // -------------------------------------------------------------- os botões de cada coisa

  const COPIAR = { texto: 'Copiar', ic: 'copiar', titulo: 'Copiar (Ctrl+C)', ao: () => app.copiarSelecao() }
  const apagar = (parado) => ({ texto: 'Apagar', ic: 'apagar', titulo: 'Apagar (Delete)', perigo: true, parado, ao: () => app.apagarSelecao() })
  const pedir = (tipo, frase, id) => () => {
    app.pedido = { tipo, frase, id }
    app.mudou('pedido')
  }

  function botoes() {
    if (app.sel.length > 1) return [{ texto: 'Girar', ic: 'girar', titulo: 'Girar o grupo (R)', ao: () => app.girar(Math.PI / 12) }, COPIAR, apagar()]
    const [{ tabela, id }] = app.sel
    const r = c.pega(tabela, id)
    if (!r) return []
    if (tabela === 'zonas') return app.quarteirao ? doQuarteirao(r) : doBairro(r)
    return { casas: daCasa, ruas: daRua, muros: doMuro, plantas: daPlanta }[tabela]?.(r) || [COPIAR, apagar()]
  }

  function doPincel() {
    const o = app.op.zonas
    const trocar = (mais) => () => { o.modo = mais ? 'aumentar' : 'diminuir'; app.mudou('barra') }
    return [
      { texto: 'Aumentar', ic: 'mais', ligado: o.modo === 'aumentar', ao: trocar(true) }, { texto: 'Diminuir', ic: 'menos', ligado: o.modo === 'diminuir', ao: trocar(false) },
      { texto: 'Pronto', ic: 'certo', titulo: 'Largar o pincel (Esc)', ao: () => { app.largarBairro(); app.mudou('barra', 'sel') } },
    ]
  }
  function doBairro(z) {
    const refazer = { texto: 'Refazer', ic: 'refaz', titulo: 'Outras ruas e outras casas. O que você mexeu à mão fica', ao: () => app.agirNoBairro(b.refazerBairro(c, z.id), z.id) }
    if (!z.p) return [refazer, { texto: 'Dar contorno', ic: 'laco', titulo: 'Desenha uma beira que se puxa, em volta do que você pintou', ao: () => app.agirNoBairro(b.darForma(c, z.id), z.id) && app.mudou('sel') }, apagar()]
    const vazios = b.vaziosDoBairro(c, z.id)
    return [
      refazer,
      { texto: 'Aumentar', ic: 'mais', titulo: 'Pintar para fora da beira', ao: () => app.mexerNaBeira(z.id, true) },
      { texto: 'Diminuir', ic: 'menos', titulo: 'Pintar por cima da beira', ao: () => app.mexerNaBeira(z.id, false) },
      vazios > 0 && { texto: vazios === 1 ? 'Encher 1 vazio' : `Encher ${vazios} vazios`, ic: 'predios', titulo: 'Os lugares de onde você tirou uma casa voltam a nascer', ao: () => app.agirNoBairro(b.encherVazios(c, z.id), z.id) },
      COPIAR, apagar(),
    ].filter(Boolean)
  }
  function doQuarteirao(z) {
    return [
      { texto: 'Refazer só este', ic: 'refaz', titulo: 'Outras casas só neste quarteirão', ao: () => { if (app.agir(g.refazerPedaco(c, app.quarteirao.m))) app.pressa = app.quarteirao.m.caixa } },
      { texto: 'Apagar as casas', ic: 'apagar', titulo: 'O quarteirão fica vazio (Delete)', perigo: true, ao: () => app.apagarSelecao() },
      { texto: 'Bairro inteiro', ic: 'zonas', titulo: 'Voltar ao bairro (Esc)', ao: () => app.selecionar([{ tabela: 'zonas', id: z.id }]) },
    ]
  }
  function daCasa(o) {
    const mudar = (partes, nome) => app.agir(g.mudarCasa(c, o.id, partes, nome))
    const parado = Boolean(o.trancada)
    return [
      { texto: 'Girar', ic: 'girar', titulo: 'Um quarto de volta (R gira aos poucos)', parado, ao: () => app.agir(g.girarCasa(c, o.id, o.giro + Math.PI / 2)) && app.mudou('girou') },
      { texto: 'Um andar a mais', ic: 'mais', parado: parado || o.andares >= 20, ao: () => mudar({ andares: o.andares + 1 }, 'Pôr um andar') },
      { texto: o.aberta ? 'Fechar o telhado' : 'Abrir por dentro', ic: 'vistas', ao: () => mudar({ aberta: !o.aberta }, o.aberta ? 'Fechar o telhado' : 'Abrir a casa') },
      { texto: o.trancada ? 'Destrancar' : 'Trancar', ic: o.trancada ? 'tranca' : 'destranca', titulo: 'Trancada, nada mexe nela', ao: () => mudar({ trancada: !o.trancada }, o.trancada ? 'Destrancar a casa' : 'Trancar a casa') },
      COPIAR, apagar(parado),
    ]
  }
  function daRua(r) {
    const aqui = app.clicou
    return [
      { texto: 'Dividir aqui', ic: 'dividir', titulo: 'No lugar em que você clicou, a rua vira duas', ao: aqui ? () => app.agir(g.dividirRua(c, r.id, aqui)) : pedir('dividir', 'Clique no lugar onde a rua vira duas.', r.id) },
      { texto: 'Juntar', ic: 'juntar', titulo: 'Junta esta rua com outra', ao: pedir('juntar', 'Clique na rua que se junta a esta. As pontas precisam estar perto.', r.id) },
      { texto: 'Apagar o trecho', ic: 'apagar', ao: pedir('trecho', 'Clique no começo do trecho.', r.id) },
      COPIAR, { ...apagar(), texto: 'Apagar tudo' },
    ]
  }
  const doMuro = (m) => [
    { texto: m.fechada ? 'Abrir a volta' : 'Fechar a volta', ic: m.fechada ? 'laco' : 'circulo', titulo: m.fechada ? 'Tira o pedaço que liga a última ponta à primeira' : 'Liga a última ponta à primeira', parado: !m.fechada && m.p.length < 3, ao: () => app.agir(t.mudarLinha(c, 'muros', m.id, { fechada: !m.fechada }, m.fechada ? 'Abrir a muralha' : 'Fechar a muralha')) },
    COPIAR, apagar(),
  ]
  const daPlanta = (p) => [{ texto: 'Girar', ic: 'girar', titulo: 'Girar (R)', ao: () => app.agir(t.mudarPlanta(c, p.id, { giro: p.giro + Math.PI / 4 }, 'Girar')) }, COPIAR, apagar()]

  return { quadro }
}
