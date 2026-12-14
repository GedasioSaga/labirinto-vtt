/*
 * O JOGADOR MUDA O MUNDO, protótipo: os mapas, os cliques, o arrasto e as situações prontas.
 * A regra está em mundo.js, o desenho em desenho.js e o texto dos painéis em paineis.js.
 */
;(function () {
  'use strict'
  const W = window.Mundo
  const D = window.Desenho
  const { ic, por } = window.Pecas
  const P = window.Paineis
  const { ui } = P
  const { M, ANDARES, ESTADOS, COLS, LINS } = W
  const $ = (id) => document.getElementById(id)

  // ------------------------------------------------------------------ os mapas e os pontos de clique

  function montarMapas() {
    $('andares-mestre').innerHTML = ANDARES.map(
      (a) => `<section class="andar" data-andar="${a.id}" aria-label="${a.nome}"><h3 class="andar__nome"><b>${a.nome}</b></h3><div class="mapa"><div class="mapa__quadro" data-mestre="${a.id}"><canvas></canvas><i class="casa-alvo"></i><div class="pontos"></div></div></div></section>`,
    ).join('')
    $('andares-jogadores').innerHTML = M.jogadores.map(
      (j) => `<section class="andar" aria-label="Tela de ${j.nome}"><h3 class="andar__nome" id="nome-${j.id}"></h3><div class="mapa"><div class="mapa__quadro" data-jogador="${j.id}"><canvas></canvas><div class="pontos"></div></div></div></section>`,
    ).join('')
    $('pes').innerHTML = M.jogadores.map((j) => `<div class="pe"><div class="pe__agir" id="agir-${j.id}"></div><div class="recados" id="recados-${j.id}" role="log" aria-label="Recados de ${j.nome}"></div></div>`).join('')
    const vigia = new ResizeObserver((lista) => lista.forEach((e) => D.medir(D.telas.find((t) => t.cv.closest('.mapa') === e.target))))
    document.querySelectorAll('.mapa__quadro').forEach((q) => {
      D.telas.push({ cv: q.querySelector('canvas'), andar: q.dataset.mestre, jogador: q.dataset.jogador, dpr: 1 })
      vigia.observe(q.parentElement)
    })
  }

  const pontosDe = (seletor) => document.querySelector(`.mapa__quadro[${seletor}] .pontos`)
  const lugar = (o) => `left:${(o.x / COLS) * 100}%;top:${(o.y / LINS) * 100}%`

  const COMO = {
    porta: { aberta: 'aberta. Clique para fechar.', fechada: 'fechada. Clique para abrir.', trancada: 'trancada. Clique para abrir.' },
    luz: { acesa: 'acesa. Clique para apagar.', apagada: 'apagada. Clique para acender.' },
  }

  function pintarPontos() {
    const emJogo = M.painel.tipo === 'prende' ? W.presosPor(M.painel.itens).flatMap((p) => p.portas.map((c) => c.id)) : P.marcadas(P.listaAtual()).map((i) => i.coisa.id)
    const vao = new Set(emJogo)
    const juntando = P.juntando()
    const g = M.grupo
    const parado = juntando ? 'disabled' : ''
    const juntarEsta = (c, classe, selo = '') => `<button type="button" class="${classe} e-pode ${ui.juntar.id === c.id ? 'e-escolhida' : ''}" style="${lugar(c)}" data-ponto="${c.id}" data-acao="juntar-esta" data-id="${c.id}" data-chave="p-${c.id}" aria-label="Juntar: ${c.nome}" title="Juntar: ${c.nome}">${selo}</button>`
    for (const andar of ANDARES) {
      const coisas = M.coisas
        .filter((c) => c.tipo !== 'npc' && c.andar === andar.id)
        .map((c) => {
          const classe = `ponto ponto--${c.tipo} ${vao.has(c.id) && !juntando ? 'e-vai' : ''}`
          const selo = c.espera !== null ? `<span class="selo selo--espera">${ic('relogio')}</span>` : c.folha === 'secreta' ? `<span class="selo selo--secreta">${ic('oculto')}</span>` : c.mao ? `<span class="selo">${ic('mao')}</span>` : ''
          if (c.tipo === 'pino') return `<span class="${classe}" style="${lugar(c)}" data-ponto="${c.id}" data-chave="p-${c.id}"></span>`
          if (juntando) return juntarEsta(c, classe, selo)
          return `<button type="button" class="${classe}" style="${lugar(c)}" data-ponto="${c.id}" data-acao="mexer" data-id="${c.id}" data-chave="p-${c.id}" aria-label="${c.nome}, ${COMO[c.tipo][c.valor]}" title="${c.nome}${c.mao ? ' (mexida à mão)' : ''}">${selo}</button>`
        })
      const alavancas = M.alavancas
        .filter((a) => a.andar === andar.id)
        .map((a) => {
          const n = g.ligado && g.modo === 'ordem' ? g.ordem.indexOf(a.id) : -1
          const puxada = W.noGrupo(a) && g.puxadas.includes(a.id)
          const selo = W.noGrupo(a) ? `<span class="selo selo--ordem ${puxada ? 'e-puxada' : ''}">${n >= 0 ? n + 1 : puxada ? ic('ok') : ''}</span>` : ''
          return `<button type="button" class="ponto ponto--alavanca ${ui.modo === 'montar' && ui.pagina === 'ficha' && a.id === M.selecionada ? 'e-escolhida' : ''}" style="${lugar(a)}" data-ponto="${a.id}" data-acao="selecionar" data-id="${a.id}" data-chave="p-${a.id}" aria-label="${a.nome}. Abrir a ficha." title="${a.nome}" ${parado}>${selo}</button>`
        })
      const gente = [...M.coisas.filter((c) => c.tipo === 'npc'), ...M.jogadores]
        .filter((f) => f.andar === andar.id)
        .map((f) => {
          if (juntando && f.tipo === 'npc') return juntarEsta(f, 'ponto ponto--npc')
          return `<button type="button" class="ponto ponto--ficha ${vao.has(f.id) && !juntando ? 'e-vai' : ''}" style="${lugar(f)}" data-ponto="${f.id}" data-ficha="${f.id}" data-chave="p-${f.id}" aria-label="${f.nome}. Arraste, ou use as setas." title="Arraste ${f.nome}" ${parado}></button>`
        })
      por(pontosDe(`data-mestre="${andar.id}"`), [...coisas, ...alavancas, ...gente].join(''))
    }
    for (const j of M.jogadores) {
      const aVista = W.enxerga(j)
      const aoLado = (c) => Math.hypot(c.x - j.x, c.y - j.y)
      const portas = M.coisas
        .filter((c) => c.tipo === 'porta' && c.folha !== 'secreta' && c.andar === j.andar && aoLado(c) <= W.ALCANCE && aoLado(c) > 0.5 && aVista(c.x + (j.x - c.x) * 0.06, c.y + (j.y - c.y) * 0.06))
        .map((c) => `<button type="button" class="ponto ponto--porta" style="${lugar(c)}" data-acao="porta-jogador" data-id="${c.id}" data-jogador="${j.id}" data-chave="j-${c.id}" aria-label="${c.valor === 'aberta' ? 'Fechar a porta' : 'Abrir a porta'}" title="${c.valor === 'aberta' ? 'Fechar a porta' : 'Abrir a porta'}"></button>`)
      const alavancas = M.alavancas
        .filter((a) => a.andar === j.andar && aVista(a.x, a.y))
        .map((a) => `<button type="button" class="ponto ponto--alavanca" style="${lugar(a)}" data-acao="puxar" data-id="${a.id}" data-jogador="${j.id}" data-chave="j-${a.id}" aria-label="${rotuloDeUsar(a)}" title="${rotuloDeUsar(a)}"></button>`)
      const eu = `<button type="button" class="ponto ponto--ficha" style="${lugar(j)}" data-ficha="${j.id}" data-jogador="${j.id}" data-chave="j-eu" aria-label="${j.nome}. Arraste para andar, ou use as setas." title="Arraste para andar"></button>`
      por(pontosDe(`data-jogador="${j.id}"`), [...portas, ...alavancas, eu].join(''))
    }
  }

  // ------------------------------------------------------------------ o pé de cada jogador

  /** O botão diz sempre a mesma coisa: nada nele conta se a alavanca é solta, de conjunto ou se o mestre está decidindo. */
  const rotuloDeUsar = (a) => (a.tipo === 'puzzle' ? 'Resolver o painel' : 'Puxar a alavanca')

  function pintarPes() {
    for (const j of M.jogadores) {
      $(`nome-${j.id}`).innerHTML = `<span class="avatar" style="background:${j.cor}">${j.nome[0]}</span><span class="andar__quem"><b>${j.nome}</b>${W.andar(j.andar).nome}</span>`
      const a = W.aoAlcance(j)
      const presa = M.coisas.find((c) => c.tipo === 'porta' && c.espera !== null && W.ocupada(c).includes(j))
      const puxando = a !== null && W.puxando(j, a)
      const usar = a === null ? '' : `<button type="button" class="agir" data-acao="puxar" data-id="${a.id}" data-jogador="${j.id}" data-chave="usar" ${puxando ? 'disabled' : ''}>${puxando ? (a.tipo === 'puzzle' ? 'Resolvendo…' : 'Puxando…') : rotuloDeUsar(a)}</button>`
      const sair = presa ? `<button type="button" class="agir agir--outra" data-acao="sair-do-vao" data-id="${presa.id}" data-jogador="${j.id}" data-chave="sair">Sair do vão</button>` : ''
      por($(`agir-${j.id}`), usar + sair || '<p class="pe__longe">Nada para usar por perto.</p>')
      const recados = M.recados[j.id]
      const caixa = $(`recados-${j.id}`)
      const antes = new Map([...caixa.children].map((r) => [r, r.offsetTop]))
      por(caixa, recados.length === 0 ? '<p class="recados__nada">Nenhum recado.</p>' : recados.map((r) => `<p class="recado" data-chave="r${r.id}">${r.texto}</p>`).join(''))
      // O recado novo entra em cima: os outros descem, em vez de pular.
      if (!D.calmo) for (const [r, topo] of antes) if (r.isConnected && r.offsetTop !== topo) r.animate([{ transform: `translateY(${topo - r.offsetTop}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' })
    }
  }

  // ------------------------------------------------------------------ juntar tudo

  let chaveDaPrevia = ''
  function pintarPrevia() {
    // Juntando um NPC, a sombra dele já aparece no lugar escolhido.
    const mapa = new Map(M.previa ? P.marcadas(P.listaAtual()).map((i) => [i.coisa.id, i.para]) : P.juntando() && ui.juntar.para ? [[ui.juntar.id, ui.juntar.para]] : [])
    const chave = [...mapa].map(([id, para]) => `${id}${typeof para === 'string' ? para : para.onde}`).join()
    if (chave === chaveDaPrevia) return
    chaveDaPrevia = chave
    D.mostrarPrevia(mapa)
  }

  function pintarTopo() {
    const ultima = M.historico[M.historico.length - 1]
    // O botão diz o que ele volta: é sempre a mudança mais nova.
    const qual = ultima ? `${P.nomeDaMudanca(ultima)}, ${ultima.deQuem}` : ''
    por(
      $('topo-mestre'),
      `<h2 class="tela__nome">Tela do mestre</h2>
       ${Object.entries(ESTADOS).map(([id, e]) => `<span class="estado-agora" data-chave="e-${id}">${e.nome}<b>${M.valores[id]}</b></span>`).join('')}
       <span class="tela__folga" data-chave="folga"></span>
       <button type="button" class="gr-bt gr-bt--p desfazer ${M.painel.tipo === 'feito' ? 'gr-bt--primario' : ultima ? 'gr-bt--latao' : ''}" data-acao="desfazer" data-chave="desf-topo" ${ultima ? '' : 'disabled'} title="${ultima ? `Desfazer: ${qual}` : 'Nada para desfazer'}">${ic('desfazer')}<span class="desfazer__qual">Desfazer${ultima ? `: ${qual}` : ''}</span></button>`,
    )
  }

  const LEGENDA = `<span data-chave="lg-vai"><i class="legenda__vai"></i>vai mudar</span><span data-chave="lg-mao">${ic('mao')}mexida à mão</span><span data-chave="lg-esp">${ic('relogio')}espera alguém sair</span>`

  const miniaturas = {}
  let assuntoAntes = ''
  function pintarAvisos() {
    const { painel } = M
    const assunto = `${painel.tipo}-${(painel.tipo === 'pedido' ? M.fila[0]?.id : painel.entrada?.id) ?? ''}`
    // Assunto novo chega com a lista fechada.
    if (assunto !== assuntoAntes) ui.lista = false
    assuntoAntes = assunto
    const cartao = P.aviso()
    const focoNoCartao = $('aviso').contains(document.activeElement)
    $('mesa').dataset.vista = P.vistaAtual()
    $('mesa').dataset.aviso = cartao === '' ? 'nada' : painel.tipo
    $('mesa').dataset.lista = String(ui.lista && cartao !== '')
    $('mesa').dataset.juntar = !P.juntando() ? '' : ui.juntar.id === null ? 'coisa' : P.escolhendoLugar() ? 'lugar' : 'pronto'
    por($('aviso'), cartao === '' ? '' : `<div class="aviso" data-tipo="${painel.tipo}" data-chave="${assunto}">${cartao}</div>`)
    // Quem respondeu pelo teclado não perde o lugar: o foco vai para o que sobra fazer.
    if (focoNoCartao && document.activeElement === document.body) (document.querySelector('#topo-mestre [data-acao="desfazer"]:not(:disabled)') ?? document.querySelector('#aviso button'))?.focus()
    por($('painel'), ui.modo === 'montar' ? `<div class="painel__corpo" data-chave="corpo-${ui.juntar === null ? 'antes' : `juntar-${ui.juntar.id ?? ''}${P.escolhendoLugar() ? '-lugar' : ''}`}">${P.painelDeMontar()}</div>` : '')
    por($('cenas'), P.cenas(miniaturas))
    por($('legenda'), M.previa ? '<b class="legenda__previa" data-chave="lg-previa">Prévia: nada mudou ainda</b>' : LEGENDA)
    document.querySelectorAll('#andares-mestre .andar').forEach((s) => s.setAttribute('data-atual', String(s.dataset.andar === ui.andar)))
  }

  let pedido = false
  function pintar() {
    if (pedido) return
    pedido = true
    queueMicrotask(() => {
      pedido = false
      $('palco').dataset.modo = ui.modo
      $('palco').dataset.vista = P.vistaAtual()
      document.querySelectorAll('.topo__modo .gr-seg__op').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.valor === ui.modo)))
      const frase = fraseDeCima()
      if ($('narrador').textContent !== frase) $('narrador').textContent = frase
      pintarTopo()
      por($('livro'), P.livro())
      pintarAvisos()
      // No meio de um arrasto os pontos ficam: refazer soltaria a ficha da mão.
      if (arrasto === null) pintarPontos()
      pintarPes()
      pintarPrevia()
      pintarSituacoes()
      apontar()
      contarOQueSobra()
      const foco = emFoco
      emFoco = null
      focar(foco)
    })
  }

  // ------------------------------------------------------------------ o guia: a frase de cima diz o próximo clique

  /** O pedido que está no cartão agora. */
  const pedidoNaTela = () => (M.painel.tipo === 'pedido' ? M.fila[0] : undefined)

  /**
   * A frase de cima fala sempre do que está na tela: o "Juntar" aberto, o pedido novo que chegou no meio do guia,
   * o passo do guia ou o que acabou de acontecer.
   */
  function fraseDeCima() {
    const doGuia = andarNoGuia()
    const p = pedidoNaTela()
    guiaCalado = P.juntando() || (p !== undefined && guia?.passos[guia.n]?.pedido !== p.fonte)
    if (P.juntando()) return P.fraseDeJuntar()
    if (doGuia !== null && !guiaCalado) return doGuia
    if (p === undefined) return M.narrador
    const quem = W.juntar(p.quem)
    if (doGuia !== null) return `Chegou o pedido de ${quem}: ${W.alavanca(p.fonte).nome}. Responda primeiro no cartão.`
    return M.narrouPedido ? M.narrador : `${M.narrador} Falta responder o pedido de ${quem}.`
  }

  /**
   * Cada passo: `frase` (o próximo clique), `alvo` (o que ganha um aro), `feito` (já clicou?) e `vale` (ainda dá para clicar?).
   * `pedido` é a alavanca do pedido de que o passo fala. Com outro pedido no cartão, o guia espera a resposta e depois segue.
   * Saiu do caminho? O guia se cala e a frase de cima volta a contar o que aconteceu.
   */
  let guia = null
  let guiaCalado = false
  function guiar(passos) {
    guia = passos ? { passos, n: 0 } : null
  }
  function andarNoGuia() {
    while (guia !== null) {
      const passo = guia.passos[guia.n]
      if (passo === undefined) {
        guia = null
        break
      }
      if (passo.feito()) {
        guia.n++
        guia.passos[guia.n]?.entra?.()
        continue
      }
      if (!passo.vale()) {
        guia = null
        break
      }
      return typeof passo.frase === 'function' ? passo.frase() : passo.frase
    }
    return null
  }
  function apontar() {
    document.querySelectorAll('.e-guia').forEach((o) => o.classList.remove('e-guia'))
    const alvo = guiaCalado ? undefined : guia?.passos[guia.n]?.alvo
    if (alvo) document.querySelector(alvo)?.classList.add('e-guia')
  }

  // ------------------------------------------------------------------ situações prontas: a página arruma a cena e para

  const fraseDoMontar = () => `Escolha o que ${W.alavanca(M.selecionada).tipo === 'puzzle' ? 'este puzzle' : 'esta alavanca'} muda. Depois clique em Jogar.`
  const jogar = (andar) => Object.assign(ui, { modo: 'jogar', andar })
  const levar = (id, onde) => {
    Object.assign(W.jogador(id), onde)
    W.avisar('ficha', W.jogador(id))
  }
  /** Os casos guiados são todos da Chave geral: o pedido dela está chegando ou na fila? E a última mudança é a dela? */
  const CHAVE = 'L1'
  const chegandoOuNaFila = () => [...M.gestos, ...M.fila].some((p) => p.fonte === CHAVE)
  const mudouPelaChave = () => M.historico[M.historico.length - 1]?.fonte === W.alavanca(CHAVE).nome
  const BOTAO = { deixar: '[data-chave="r-deixar"]', desfazer: '[data-chave="desf-topo"]' }
  /** Espera o dono decidir: o passo acaba quando a mudança acontece. */
  const decida = (frase, alvo = BOTAO.deixar) => ({ frase, alvo, pedido: CHAVE, feito: mudouPelaChave, vale: chegandoOuNaFila })
  const desfaca = (frase, mais = {}) => ({ frase, alvo: BOTAO.desfazer, feito: () => M.painel.tipo === 'prende' || M.painel.tipo === 'desfeito', vale: mudouPelaChave, ...mais })

  const SITUACOES = [
    { grupo: 'Experimente' },
    {
      id: 'chave', nome: 'Chave geral', arruma() {
        jogar('T')
        W.puxar('lara', 'L1')
      },
    },
    {
      id: 'ordem', nome: 'Três em ordem',
      arruma() {
        W.mudarQuemPuxa(W.alavanca('L1'), 'ordem')
        W.narrar('Uma alavanca em cada andar.')
      },
      passos: [
        { frase: 'Uma alavanca em cada andar, e só valem nesta ordem. Clique em Jogar.', alvo: '[data-chave="modo-jogar"]', feito: () => ui.modo === 'jogar', vale: () => ui.modo === 'montar' && M.grupo.modo === 'ordem' && M.selecionada === 'L1' },
        { frase: 'Puxe na ordem: Téo, Lara e Bia. Fora da ordem, todas voltam.', feito: () => M.grupo.puxadas.length > 0, vale: () => ui.modo === 'jogar' },
      ],
    },
    {
      id: 'puzzle', nome: 'O puzzle religa', arruma() {
        W.forcar('energia', 'Desligada')
        W.alavanca('L1').baixo = true
        M.selecionada = 'P1'
        levar('teo', { x: 5.5, y: 3.5 })
        W.avisar('zerou')
        jogar('S')
        W.puxar('teo', 'P1')
      },
    },
    {
      id: 'direto', nome: 'Sem perguntar', arruma() {
        W.alavanca('L1').cfg.perguntar = false
        jogar('T')
        W.puxar('lara', 'L1')
      },
    },
    { grupo: 'Casos difíceis' },
    {
      id: 'juntos', nome: 'Duas pessoas juntas',
      arruma() {
        jogar('T')
        W.puxar('lara', 'L1')
        W.puxar('teo', 'L2')
      },
      passos: [decida('A Lara e o Téo puxaram juntos. Vem um pedido por vez: clique em Deixar.')],
    },
    {
      id: 'dentro', nome: 'Alguém lá dentro',
      arruma() {
        // A Lara entrou na Cozinha e fechou a porta. Quem puxa é o Téo, que subiu para o Salão.
        Object.assign(W.coisa('pT1'), { valor: 'fechada', mao: false })
        levar('lara', { x: 1.5, y: 3.5 })
        levar('teo', { andar: 'T', x: 1.5, y: 7.5 })
        W.avisar('zerou')
        jogar('T')
        W.puxar('teo', 'L1')
      },
      passos: [decida('A Lara está na Cozinha, e essa porta vai trancar. Leia o aviso e escolha.', '')],
    },
    {
      id: 'vao', nome: 'Alguém no vão',
      arruma() {
        levar('bia', { x: 3.5, y: 4 })
        jogar('A')
        W.puxar('lara', 'L1')
      },
      passos: [
        decida('A Bia está no vão da Porta de ferro, que vai fechar. Clique em Deixar.'),
        { frase: 'Só essa porta espera. Na tela da Bia, clique em Sair do vão.', alvo: '#agir-bia [data-acao="sair-do-vao"]', feito: () => W.coisa('pA1').valor !== 'aberta', vale: () => W.coisa('pA1').espera !== null },
      ],
    },
    {
      id: 'mao', nome: 'Porta na mão',
      arruma() {
        jogar('T')
        W.puxar('lara', 'L1')
      },
      passos: [
        decida('Alguém já tinha aberto a Porta da cozinha à mão. Clique em Deixar.'),
        { frase: 'Ela trancou. Agora abra a Porta da rua: clique nela no mapa, embaixo.', alvo: '[data-mestre] [data-ponto="pT2"]', feito: () => W.coisa('pT2').valor === 'aberta', vale: mudouPelaChave },
        desfaca('Você abriu essa à mão. Agora clique em Desfazer.'),
      ],
    },
    {
      id: 'volta', nome: 'Desfazer com gente dentro',
      arruma() {
        jogar('S')
        W.puxar('lara', 'L1')
      },
      passos: [
        decida('A Lara puxou a Chave geral, e a Grade da galeria vai abrir. Clique em Deixar.'),
        desfaca(() => (W.jogador('teo').y > 8 ? 'O Téo entrou na Galeria e a Bia parou na passagem secreta. Agora clique em Desfazer.' : 'A Grade da galeria abriu. O Téo vai entrar…'), {
          alvo: BOTAO.desfazer,
          entra: () =>
            W.depois(1500, () => {
              if (!mudouPelaChave()) return
              levar('teo', { x: 1.5, y: 9.5 })
              levar('bia', { x: 4, y: 11.5 })
              pintar()
            }),
        }),
        { frase: 'Desfazer prenderia o Téo, então nada voltou ainda. Escolha um dos dois.', feito: () => M.painel.tipo === 'desfeito', vale: () => M.painel.tipo === 'prende' },
      ],
    },
  ]

  function pintarSituacoes() {
    por(
      $('situacoes'),
      SITUACOES.map((s) => (s.grupo ? `<span class="situacoes__rot">${s.grupo}</span>` : `<button type="button" class="gr-chip" aria-pressed="${ui.situacao === s.id}" data-acao="situacao" data-id="${s.id}" data-chave="s-${s.id}">${s.nome}</button>`)).join(''),
    )
  }

  // ------------------------------------------------------------------ o que cada botão faz

  const escolhida = () => W.alavanca(M.selecionada)
  const limitar = (v, min, max) => Math.max(min, Math.min(max, v))

  /** Trocou de tela: o cartão que só contava o que aconteceu sai da frente. O que ainda pede resposta fica. */
  const largarNoticia = () => {
    if (M.painel.tipo === 'feito' || M.painel.tipo === 'desfeito') W.painelDeAntes()
  }
  /** Mexeu na configuração: o painel volta para o "antes", e a mudança aparece na hora. O que ele estava juntando continua ali. */
  function montando(f) {
    f()
    W.painelDeAntes()
  }
  /** Cada alavanca guarda o que o mestre estava juntando nela: ir olhar outra não apaga a escolha. */
  function trocarDeAlavanca(id) {
    if (id === M.selecionada) return
    ui.rascunhos[M.selecionada] = ui.juntar?.id ? ui.juntar : null
    ui.juntar = ui.rascunhos[id] ?? null
    M.selecionada = id
  }

  const ACOES = {
    modo: ({ valor }) => {
      if (valor === ui.modo) return
      ui.modo = valor
      M.previa = false
      largarNoticia()
      if (M.fila.length > 0) return
      const espera = ui.juntar?.id ? ` ${W.coisa(ui.juntar.id).nome} ainda não entrou na lista: a escolha espera no Montar.` : ''
      W.narrar(valor === 'montar' ? fraseDoMontar() : `Puxe uma alavanca na tela de um jogador.${espera}`)
    },
    rolar: ({ valor }, botao) => {
      const lista = botao.parentElement.querySelector('.listas')
      lista.scrollBy({ top: Number(valor) * Math.max(44, lista.clientHeight - 70), behavior: D.calmo ? 'instant' : 'smooth' })
    },
    'ver-andar': ({ valor }) => { ui.andar = valor },
    pagina: ({ valor }) => {
      if (ui.modo === 'jogar') largarNoticia()
      Object.assign(ui, { pagina: valor, modo: 'montar' })
    },
    'abrir-ficha': ({ id }) => ACOES.selecionar({ id }),
    selecionar: ({ id }) => {
      Object.assign(ui, { pagina: 'ficha', modo: 'montar' })
      montando(() => trocarDeAlavanca(id))
      if (M.fila.length === 0) W.narrar(fraseDoMontar())
    },
    vira: ({ valor }) => montando(() => { W.cfgDe(escolhida()).valor = valor }),
    faz: ({ valor }) => montando(() => Object.assign(W.cfgDe(escolhida()), { faz: valor, antes: null })),
    perguntar: () => {
      const cfg = W.cfgDe(escolhida())
      cfg.perguntar = !cfg.perguntar
    },
    liberar: () => montando(() => W.liberar(escolhida())),
    'quem-puxa': ({ valor }) => {
      W.mudarQuemPuxa(escolhida(), valor)
      const vale = { todas: 'Só muda quando puxarem todas.', ordem: 'Só vale nesta ordem. Errou, todas voltam para cima.' }[valor]
      if (M.fila.length === 0) W.narrar(vale ? `${vale} Depois clique em Jogar.` : fraseDoMontar())
    },
    ordem: ({ id, valor }) => W.subirNaOrdem(id, Number(valor)),
    tempo: ({ valor }) => { M.grupo.tempo = limitar(M.grupo.tempo + Number(valor) * 10, 0, 120) },
    'de-novo': ({ valor }) => montando(() => { W.cfgDe(escolhida()).deNovo = valor }),
    'percebe-luz': () => { M.percebem.luz = !M.percebem.luz },
    ouvir: ({ valor }) => { M.percebem.ouvir = limitar(M.percebem.ouvir + Number(valor), 0, 15) },
    vao: ({ valor }) => { M.vao = valor },
    estado: ({ id, valor }) => W.trocarEstado(id, valor),

    juntar: () => {
      M.previa = false
      ui.juntar = { id: null }
    },
    'juntar-nao': () => { ui.juntar = null },
    'juntar-esta': ({ id }) => {
      ui.juntar = { id, faz: W.sugestao(W.coisa(id)), onde: ui.juntar?.onde ?? 'esta' }
    },
    'juntar-sala': ({ id, valor }) => { ui.juntar.para = W.lugarEm(id, ...valor.split(',').map(Number)) },
    'juntar-trocar': () => { ui.juntar.para = undefined },
    'juntar-faz': ({ valor }) => { ui.juntar.faz = valor },
    'juntar-onde': ({ valor }) => { ui.juntar.onde = valor },
    'juntar-sim': () => {
      const { nome } = W.coisa(ui.juntar.id)
      montando(() => W.juntarCoisa(escolhida(), ui.juntar))
      ui.juntar = null
      W.narrar(`${nome} entrou na lista. Junte mais uma coisa, ou clique em Jogar.`)
    },
    tirar: ({ id }) => {
      montando(() => W.tirarCoisa(escolhida(), id))
      W.narrar(`${W.coisa(id).nome} saiu da lista.`)
    },

    desfazer: () => W.desfazer(),
    'decidir-preso': ({ valor }) => W.decidirDoPreso(valor),
    previa: () => { M.previa = !M.previa },
    'ver-lista': () => { ui.lista = !ui.lista },
    responder: ({ valor }) => W.responder(valor),
    'fechar-mesmo': ({ id }) => W.mexerNaMao(id),
    'deixar-aberta': ({ id }) => W.deixarAberta(id),
    'voltar-tambem': ({ id }) => W.voltarTambem(id),
    'tirar-portas': ({ id }) => id.split(',').forEach((porta) => M.fila[0].fora.add(porta)),
    'fechar-aviso': () => {
      if (M.painel.tipo === 'prende') W.largarPergunta()
      else W.painelDeAntes()
    },
    mexer: ({ id }) => W.mexerNaMao(id),
    puxar: ({ id, jogador }) => W.puxar(jogador, id),
    'porta-jogador': ({ id, jogador }) => W.portaDoJogador(jogador, id),
    'sair-do-vao': ({ id, jogador }) => {
      W.sairDoVao(W.jogador(jogador), W.coisa(id))
      W.conferirVaos()
    },
    situacao: ({ id }) => {
      Object.assign(ui, { pagina: 'ficha', modo: 'montar', juntar: null, rascunhos: {} })
      W.reiniciar()
      const situacao = SITUACOES.find((o) => o.id === id)
      ui.situacao = id
      situacao.arruma()
      guiar(situacao.passos)
    },
  }
  /** Os campos que mudam por `change`: a lista e as caixinhas. */
  const MUDAM = {
    liga: (alvo) => montando(() => W.ligarA(escolhida(), alvo.value)),
    fora: ({ dataset, checked }) => W.cfgDe(escolhida()).fora[checked ? 'delete' : 'add'](dataset.id),
    'fora-do-pedido': ({ dataset, checked }) => M.fila[0].fora[checked ? 'delete' : 'add'](dataset.id),
    'no-conjunto': ({ dataset, checked }) => W.porNoConjunto(dataset.id, checked),
  }

  document.addEventListener('click', (ev) => {
    const alvo = ev.target.closest('[data-acao]')
    if (alvo === null || alvo.matches('input, select')) return
    const f = ACOES[alvo.dataset.acao]
    if (f === undefined) return
    f(alvo.dataset, alvo)
    pintar()
  })
  // Juntando um NPC: o clique no mapa é o lugar para onde ele vai.
  const casaDe = (quadro, ev) => {
    const p = aoPonto(quadro, ev)
    return [Math.floor(limitar(p.x, 0, COLS - 0.01)), Math.floor(limitar(p.y, 0, LINS - 0.01))]
  }
  $('andares-mestre').addEventListener('click', (ev) => {
    const quadro = ev.target.closest('[data-mestre]')
    if (quadro === null || !P.escolhendoLugar()) return
    ui.juntar.para = W.lugarEm(quadro.dataset.mestre, ...casaDe(quadro, ev))
    pintar()
  })
  $('andares-mestre').addEventListener('pointermove', (ev) => {
    const quadro = ev.target.closest('[data-mestre]')
    if (quadro === null || !P.escolhendoLugar()) return
    const [x, y] = casaDe(quadro, ev)
    Object.assign(quadro.querySelector('.casa-alvo').style, { left: `${(x / COLS) * 100}%`, top: `${(y / LINS) * 100}%` })
  })
  document.addEventListener('change', (ev) => {
    const f = MUDAM[ev.target.dataset.acao]
    if (f === undefined) return
    f(ev.target)
    pintar()
  })

  // Setas andam entre as opções de um grupo de rádio e entre os marcadores, como no programa.
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && P.juntando()) {
      ui.juntar = null
      return pintar()
    }
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key]
    if (passo === undefined) return
    const grupo = ev.target.closest('[role="radiogroup"], [role="tablist"]')
    if (grupo === null) return
    ev.preventDefault()
    const opcoes = [...grupo.querySelectorAll('button')]
    const proxima = opcoes[(opcoes.indexOf(ev.target) + passo + opcoes.length) % opcoes.length]
    proxima.focus()
    proxima.click()
  })

  // Passar o mouse (ou o foco) numa linha mostra no mapa de que coisa ela fala.
  let emFoco = null
  function focar(coisaId) {
    if (coisaId === emFoco) return
    document.querySelectorAll('.ponto.e-foco').forEach((p) => p.classList.remove('e-foco'))
    emFoco = coisaId
    if (coisaId !== null) document.querySelector(`[data-mestre] [data-ponto="${coisaId}"]`)?.classList.add('e-foco')
  }
  const linhaDe = (no) => no.closest?.('.muda[data-coisa]')?.dataset.coisa ?? null
  for (const caixa of [$('painel'), $('aviso')]) {
    caixa.addEventListener('pointerover', (ev) => focar(linhaDe(ev.target)))
    caixa.addEventListener('pointerleave', () => focar(null))
    caixa.addEventListener('focusin', (ev) => focar(linhaDe(ev.target)))
    caixa.addEventListener('focusout', () => focar(null))
  }

  // ------------------------------------------------------------------ arrastar as fichas

  const gente = (id) => W.jogador(id) ?? W.coisa(id)
  let arrasto = null

  function aoPonto(quadro, ev) {
    const r = quadro.getBoundingClientRect()
    return { x: ((ev.clientX - r.left) / r.width) * COLS, y: ((ev.clientY - r.top) / r.height) * LINS }
  }
  const dentro = (quadro, ev) => {
    const r = quadro.getBoundingClientRect()
    return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom
  }
  const passaLivre = (f, x, y) => W.linhaLivre(f.x, f.y, x, y, W.segmentos(f.andar, W.deixaPassar))
  const noMeio = (v, total) => Math.floor(limitar(v, 0, total - 0.01)) + 0.5

  document.addEventListener('pointerdown', (ev) => {
    const ponto = ev.target.closest('[data-ficha]')
    if (ponto === null || ponto.disabled || ev.button !== 0 || arrasto !== null) return
    const f = gente(ponto.dataset.ficha)
    arrasto = { f, ponto, doJogador: ponto.dataset.jogador !== undefined, quadro: ponto.closest('.mapa__quadro'), pointerId: ev.pointerId, de: { andar: f.andar, x: f.x, y: f.y }, andou: false }
    ponto.setPointerCapture(ev.pointerId)
  })
  document.addEventListener('pointermove', (ev) => {
    if (arrasto === null || ev.pointerId !== arrasto.pointerId) return
    const { f } = arrasto
    if (!arrasto.andou) {
      arrasto.andou = true
      arrasto.ponto.classList.add('e-arrastando')
      f.rota = null
      f.alfa = 1
    }
    if (arrasto.doJogador) {
      const p = aoPonto(arrasto.quadro, ev)
      const x = limitar(p.x, 0.35, COLS - 0.35)
      const y = limitar(p.y, 0.35, LINS - 0.35)
      if (passaLivre(f, x, y)) Object.assign(f, { x, y })
      else if (passaLivre(f, x, f.y)) f.x = x
      else if (passaLivre(f, f.x, y)) f.y = y
    } else {
      const quadro = [...document.querySelectorAll('[data-mestre]')].find((q) => dentro(q, ev))
      if (quadro !== undefined) {
        const p = aoPonto(quadro, ev)
        Object.assign(f, { andar: quadro.dataset.mestre, x: limitar(p.x, 0.35, COLS - 0.35), y: limitar(p.y, 0.35, LINS - 0.35) })
      }
    }
    D.pedirQuadro()
  })
  function soltar(ev) {
    if (arrasto === null || ev.pointerId !== arrasto.pointerId) return
    const { f, de, andou, ponto, doJogador } = arrasto
    arrasto = null
    ponto.classList.remove('e-arrastando')
    if (!andou) return
    if (ev.type === 'pointercancel') Object.assign(f, de)
    else encaixar(f, doJogador)
    chegou(f)
  }
  document.addEventListener('pointerup', soltar)
  document.addEventListener('pointercancel', soltar)
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || arrasto === null) return
    const { f, de, ponto } = arrasto
    arrasto = null
    ponto.classList.remove('e-arrastando')
    Object.assign(f, de)
    chegou(f)
  })

  /** A ficha para no meio da casa, ou no meio do vão quando largada numa porta aberta. */
  function encaixar(f, doJogador) {
    const vao = M.coisas.find((c) => c.tipo === 'porta' && c.andar === f.andar && c.valor === 'aberta' && Math.hypot(c.x - f.x, c.y - f.y) < 0.34)
    if (vao !== undefined) return Object.assign(f, { x: vao.x, y: vao.y })
    const x = noMeio(f.x, COLS)
    const y = noMeio(f.y, LINS)
    if (!doJogador || passaLivre(f, x, y)) Object.assign(f, { x, y })
  }
  function chegou(f) {
    if (f.tipo === 'npc') {
      f.valor = { andar: f.andar, x: f.x, y: f.y, onde: 'onde você deixou' }
      W.tocar(f)
      W.narrar(`Você levou ${f.nome} para outro lugar. A próxima mudança pode chamar de volta.`)
    }
    W.avisar('ficha', f)
    W.conferirVaos()
    pintar()
  }

  document.addEventListener('keydown', (ev) => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[ev.key]
    const ponto = ev.target.closest?.('[data-ficha]')
    if (d === undefined || !ponto) return
    ev.preventDefault()
    const f = gente(ponto.dataset.ficha)
    f.rota = null
    f.alfa = 1
    // Do meio do vão para a casa do lado é meio passo.
    const passo = (v, dir) => v + dir * (Math.abs(v - Math.floor(v) - 0.5) < 0.01 ? 1 : 0.5)
    const x = d[0] === 0 ? f.x : passo(f.x, d[0])
    const y = d[1] === 0 ? f.y : passo(f.y, d[1])
    if (x < 0 || y < 0 || x > COLS || y > LINS) return
    if (ponto.dataset.jogador !== undefined && !passaLivre(f, x, y)) return
    Object.assign(f, { x, y })
    chegou(f)
  })

  // ------------------------------------------------------------------ a lista nunca mostra linha pela metade

  /** Cobre a linha cortada e diz quantas sobram, em cima e embaixo. Cabendo tudo, não há aviso nenhum. */
  function contarOQueSobra() {
    const ALTURA = 22
    for (const rolo of document.querySelectorAll('.rolo')) {
      const [lista, cima, baixo] = rolo.children
      const r = lista.getBoundingClientRect()
      const blocos = [...lista.querySelectorAll('.lista')].map((bloco) => ({ nome: bloco.querySelector('.lista__nome'), linhas: [...bloco.querySelectorAll('.linha')].map((l) => l.getBoundingClientRect()) }))
      const linhas = blocos.flatMap((b) => b.linhas)
      const avisar = (botao, sobram, altura, texto) => {
        botao.hidden = sobram === 0
        botao.style.height = `${Math.max(ALTURA, Math.ceil(altura))}px`
        botao.textContent = sobram === 0 ? '' : `mais ${sobram} ${texto}`
      }
      const temEmbaixo = lista.scrollHeight - lista.scrollTop - lista.clientHeight > 2
      const embaixo = temEmbaixo ? linhas.filter((l) => l.bottom > r.bottom - ALTURA + 0.5) : []
      // O nome do andar não fica sozinho: sem nenhuma linha dele à vista, é coberto junto.
      const nomes = blocos.filter((b) => b.linhas.length > 0 && embaixo.includes(b.linhas[0])).map((b) => b.nome.getBoundingClientRect().top)
      avisar(baixo, embaixo.length, r.bottom - Math.min(r.bottom, ...embaixo.map((l) => l.top), ...nomes), 'abaixo')
      const emCima = lista.scrollTop > 2 ? linhas.filter((l) => l.top < r.top + ALTURA - 0.5) : []
      avisar(cima, emCima.length, Math.max(r.top, ...emCima.map((l) => l.bottom)) - r.top, 'acima')
    }
  }
  document.addEventListener('scroll', (ev) => { if (ev.target.matches?.('.listas')) contarOQueSobra() }, true)
  window.addEventListener('resize', contarOQueSobra)

  // ------------------------------------------------------------------ abrir

  const calmo = $('calmo')
  function acalmar(sim) {
    calmo.setAttribute('aria-checked', String(sim))
    document.body.classList.toggle('calmo', sim)
    D.acalmar(sim)
  }
  calmo.addEventListener('click', () => acalmar(calmo.getAttribute('aria-checked') !== 'true'))
  const preferencia = window.matchMedia('(prefers-reduced-motion: reduce)')
  acalmar(preferencia.matches)
  preferencia.addEventListener('change', (ev) => acalmar(ev.matches))

  const zerar = $('zerar')
  zerar.innerHTML = `${ic('comeco')}Voltar ao começo`
  zerar.addEventListener('click', () => {
    guiar(null)
    Object.assign(ui, { modo: 'montar', andar: 'T', pagina: 'ficha', situacao: null, juntar: null, rascunhos: {} })
    W.reiniciar()
    pintar()
  })

  for (const evento of ['tela', 'recado', 'ficha', 'npc']) W.ouvir(evento, pintar)
  // As fichas andam no canvas: o ponto de clique vai junto, sem refazer a lista.
  D.aoPintar(() => {
    for (const f of [...M.coisas.filter((c) => c.tipo === 'npc'), ...M.jogadores]) {
      const andarNaTela = document.querySelector(`[data-mestre="${f.andar}"] .pontos`)
      const ponto = document.querySelector(`[data-mestre] [data-ponto="${f.id}"]`)
      if (ponto !== null) {
        if (ponto.parentElement !== andarNaTela && arrasto?.f !== f) andarNaTela.append(ponto)
        ponto.style.left = `${(f.x / COLS) * 100}%`
        ponto.style.top = `${(f.y / LINS) * 100}%`
      }
      if (f.tipo === undefined) {
        const eu = document.querySelector(`.pontos [data-jogador="${f.id}"][data-ficha]`)
        if (eu !== null) {
          eu.style.left = `${(f.x / COLS) * 100}%`
          eu.style.top = `${(f.y / LINS) * 100}%`
        }
      }
    }
    // Um NPC também segura a porta: assim que ele sai do vão, ela fecha.
    if (arrasto === null && M.coisas.some((c) => c.tipo === 'porta' && c.espera !== null)) W.conferirVaos()
  })
  // O relógio do "Tempo, desde a primeira" só corre quando há prazo.
  setInterval(() => {
    if (M.grupo?.prazo) pintar()
  }, 500)

  W.reiniciar()
  for (const a of ANDARES) miniaturas[a.id] = D.miniatura(a.id)
  montarMapas()
  pintar()
})()
