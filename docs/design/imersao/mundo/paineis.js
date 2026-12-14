/*
 * O JOGADOR MUDA O MUNDO, protótipo: o que se lê na tela do mestre. O livro (Ficha e Aventura), a lista do Montar,
 * o cartão de aviso do Jogar e a lista de cenas. Só devolve HTML: quem pinta e quem ouve o clique é o tela.js.
 */
;(function () {
  'use strict'
  const W = window.Mundo
  const { ic, seg, campo, liga, numero, bt } = window.Pecas
  const { M, ANDARES, ESTADOS, FAZ } = W

  /** O que é só da tela: nada disto existe no mundo. */
  const ui = { modo: 'montar', andar: 'T', pagina: 'ficha', situacao: null, lista: false, juntar: null, rascunhos: {} }
  /** Montar mostra os três andares, porque a lista é andar por andar. Jogar mostra um por vez, como no programa. */
  const vistaAtual = () => (ui.modo === 'montar' ? 'tres' : 'um')

  const { plural, juntar } = W

  // ------------------------------------------------------------------ o livro: a ficha da alavanca

  function paginaDaFicha() {
    const a = W.alavanca(M.selecionada)
    const cfg = W.cfgDe(a)
    const ehPuzzle = a.tipo === 'puzzle'
    const estado = ESTADOS[cfg.liga]
    const porta = cfg.liga.startsWith('porta:') ? W.coisa(cfg.liga.slice(6)) : null
    const portas = M.coisas.filter((c) => c.tipo === 'porta' && c.andar === a.andar && c.folha !== 'secreta')
    const opcao = (valor, nome) => `<option value="${valor}" ${cfg.liga === valor ? 'selected' : ''}>${nome}</option>`
    const muda = cfg.liga !== '' || cfg.extras.length > 0
    const quandoPuxarem = ehPuzzle ? 'Quando resolverem, muda' : 'Quando puxarem, muda'

    const quando = `
      <section class="gr-ficha" data-chave="cartao-quando"><div class="gr-ficha__dentro">
        ${campo(
          quandoPuxarem,
          `<select class="gr-entrada" data-acao="liga" data-chave="liga" aria-label="${quandoPuxarem}">
            ${opcao('', cfg.extras.length > 0 ? 'Só o que está na lista' : 'Nada')}
            <optgroup label="O mundo inteiro">${Object.entries(ESTADOS).map(([id, e]) => opcao(id, `${e.nome} (todos os andares)`)).join('')}</optgroup>
            <optgroup label="Portas deste andar">${portas.map((p) => opcao(`porta:${p.id}`, p.nome)).join('')}</optgroup>
          </select>`,
        )}
        ${estado ? campo(`${estado.nome} vira`, seg(`${estado.nome} vira`, estado.valores.map((v) => [v, v]), cfg.valor, 'vira')) : ''}
        ${porta ? campo('O que ela faz com a porta', seg('O que ela faz com a porta', W.podeFazer(porta).map((f) => [f, FAZ[f].nome]), cfg.faz, 'faz')) : ''}
        ${muda ? liga('Perguntar antes', cfg.perguntar, 'perguntar', cfg.perguntar ? 'Você vê o que muda e decide.' : 'Muda na hora. Só pergunto se alguém for ficar preso.') : ''}
      </div></section>`

    const destino = W.jaVale(cfg) ? W.alvoDaVolta(cfg) : M.valores[cfg.liga]
    const frases = {
      volta: estado ? `${estado.nome} volta para ${destino}.` : porta ? 'A porta volta a ficar como era.' : 'Tudo volta a ficar como era.',
      nada: 'Depois da primeira vez, ela não se move mais.',
    }
    const deNovo =
      ehPuzzle || !muda
        ? ''
        : `<section class="gr-ficha" data-chave="cartao-denovo"><div class="gr-ficha__dentro">
            ${campo('Se puxarem de novo', seg('Se puxarem de novo', [['volta', 'Volta'], ['nada', 'Só uma vez']], cfg.deNovo, 'de-novo'))}
            <p class="gr-nota">${frases[cfg.deNovo]}</p>
          </div></section>`

    return `
      <div class="cabeca" data-chave="cabeca">
        <span class="cabeca__med">${ic(a.tipo)}</span>
        <div><h2 class="cabeca__nome">${a.nome}</h2><p class="cabeca__tipo">${ehPuzzle ? 'Puzzle' : 'Alavanca'} · ${W.andar(a.andar).nome}, ${a.sala}</p></div>
      </div>
      <div class="escolha" role="group" aria-label="Escolher a alavanca ou o puzzle" data-chave="escolha">
        ${M.alavancas.map((o) => `<button type="button" class="gr-chip" aria-pressed="${o.id === a.id}" data-acao="selecionar" data-id="${o.id}" data-chave="sel-${o.id}">${ic(o.tipo)}${o.curto}</button>`).join('')}
      </div>
      ${quando}${ehPuzzle ? '' : cartaoDoConjunto(a)}${deNovo}`
  }

  function cartaoDoConjunto(a) {
    const g = M.grupo
    const dentro = W.noGrupo(a)
    const ordem = g.modo === 'ordem'
    const posicao = (o) => (g.ordem.includes(o.id) ? g.ordem.indexOf(o.id) : 9)
    const linhas = M.alavancas
      .filter((o) => o.tipo === 'alavanca')
      .sort((x, y) => posicao(x) - posicao(y))
      .map((o) => {
        const n = g.ordem.indexOf(o.id)
        const seta = (passo, nome, icone, parado) => `<button type="button" data-acao="ordem" data-id="${o.id}" data-valor="${passo}" data-chave="${icone}-${o.id}" aria-label="${nome} ${o.curto}" ${parado ? 'disabled' : ''}>${ic(icone)}</button>`
        return `<li class="conjunto__linha" data-chave="linha-${o.id}">
          <input type="checkbox" class="caixinha" id="cj-${o.id}" data-acao="no-conjunto" data-id="${o.id}" data-chave="cj-${o.id}" ${n >= 0 ? 'checked' : ''} ${n >= 0 && g.ordem.length <= 2 ? 'disabled' : ''} aria-label="${o.nome}" />
          ${ordem && n >= 0 ? `<span class="conjunto__n">${n + 1}</span>` : '<span></span>'}
          <label for="cj-${o.id}">${o.curto}</label>
          ${ordem && n >= 0 ? `<span class="conjunto__setas">${seta(-1, 'Subir', 'cima', n === 0)}${seta(1, 'Descer', 'baixo', n === g.ordem.length - 1)}</span>` : '<span></span>'}
        </li>`
      })
      .join('')
    return `<section class="gr-ficha" data-chave="cartao-conjunto"><div class="gr-ficha__dentro">
        ${campo('Quem precisa puxar', seg('Quem precisa puxar', [['so', 'Só esta'], ['todas', 'Todas'], ['ordem', 'Em ordem']], dentro ? g.modo : 'so', 'quem-puxa'))}
        ${dentro ? `<ul class="conjunto">${linhas}</ul>${campo('Tempo, desde a primeira', numero('Tempo, desde a primeira', g.tempo === 0 ? 'sem pressa' : `${g.tempo} segundos`, 'tempo', g.tempo === 0, g.tempo >= 120))}` : ''}      </div></section>`
  }

  // ------------------------------------------------------------------ o livro: a aventura

  /** "Energia Desligada", "Dora foi para a Cozinha" ou, com várias coisas, o nome da alavanca. */
  const nomeDaMudanca = (e) => (e.para !== null ? `${ESTADOS[e.liga].nome} ${e.para}` : e.itens.length === 1 ? W.noPassado(e.itens[0].coisa.nome, e.itens[0].texto) : e.fonte)

  function paginaDaAventura() {
    const quemMuda = (id) => M.alavancas.filter((a) => W.cfgDe(a).liga === id)
    return `
      <h2 class="titulo-pagina" data-chave="tit-aventura">Aventura</h2>
      <section class="gr-ficha" data-chave="cartao-estado"><div class="gr-ficha__dentro">
        <h3 class="gr-ficha__tit">Estado do mundo</h3>
        ${Object.entries(ESTADOS)
          .map(
            ([id, e]) => `<div class="gr-campo"><span class="gr-campo__rot">${e.nome}</span>
              ${seg(e.nome, e.valores.map((v) => [v, v]), M.valores[id], 'estado', id)}
              <p class="quem-muda">${quemMuda(id).length === 0 ? 'Só você muda.' : `Também mudam: ${quemMuda(id).map((a) => `<button type="button" class="gr-link" data-acao="abrir-ficha" data-id="${a.id}" data-chave="q-${id}-${a.id}">${a.curto}</button>`).join(' ')}`}</p></div>`,
          )
          .join('')}
      </div></section>
      <section class="gr-ficha" data-chave="cartao-percebe"><div class="gr-ficha__dentro">
        <h3 class="gr-ficha__tit">O que os jogadores percebem<small>No prédio todo, seja qual for a alavanca.</small></h3>
        ${liga('Avisar quando a luz muda', M.percebem.luz, 'percebe-luz')}
        ${campo('Ouvem portas até', numero('Ouvem portas até', M.percebem.ouvir === 0 ? 'não ouvem' : plural(M.percebem.ouvir, 'casa', 'casas'), 'ouvir', M.percebem.ouvir === 0, M.percebem.ouvir >= 15))}
        ${campo('Alguém no vão da porta', seg('Alguém no vão da porta', [['espera', 'A porta espera'], ['empurra', 'Fecha e empurra']], M.vao, 'vao'))}
        <p class="gr-nota">Passagem secreta nunca avisa ninguém.</p>
      </div></section>
      <section class="gr-ficha" data-chave="cartao-historico"><div class="gr-ficha__dentro">
        <h3 class="gr-ficha__tit">Últimas mudanças</h3>
        ${M.historico.length === 0 ? '<p class="gr-nota">Nada mudou ainda.</p>' : `<ol class="historico">${[...M.historico]
          .reverse()
          .map((e) => `<li data-chave="h-${e.id}"><span>${nomeDaMudanca(e)}<small>${e.quem} · ${W.conta(e.itens, 'mudou', 'mudaram')}</small></span></li>`)
          .join('')}</ol>${M.historico.length > 1 ? '<p class="gr-nota">O Desfazer volta uma por vez, da mais nova.</p>' : ''}`}
      </div></section>`
  }

  function livro() {
    const aberto = ui.modo === 'montar'
    const marcador = (id, nome) => `<button type="button" role="tab" class="marcador" aria-selected="${aberto && ui.pagina === id}" data-acao="pagina" data-valor="${id}" data-chave="m-${id}">${ic(id)}${nome}</button>`
    const recolher = aberto ? 'Recolher o livro' : 'Abrir o livro'
    return `<div class="lombada" data-chave="lombada">
        <div role="tablist" aria-label="Livro do mestre" aria-orientation="vertical">${marcador('ficha', 'Ficha')}${marcador('aventura', 'Aventura')}</div>
        <button type="button" class="lombada__pe" data-acao="modo" data-valor="${aberto ? 'jogar' : 'montar'}" data-chave="recolher" aria-label="${recolher}" title="${recolher}">${ic('recolher')}</button>
      </div>
      <div class="pagina" role="tabpanel" data-chave="pagina-${ui.pagina}">${ui.pagina === 'ficha' ? paginaDaFicha() : paginaDaAventura()}</div>`
  }

  // ------------------------------------------------------------------ as listas

  /** A lista de que a tela fala agora: a do pedido, ou a da alavanca aberta no Montar. O mapa traceja o que está nela. */
  function listaAtual() {
    if (M.painel.tipo === 'pedido' && M.fila[0]) return { itens: W.listaDoPedido(M.fila[0]), fora: M.fila[0].fora }
    return M.painel.tipo === 'antes' && ui.modo === 'montar' ? listaDaFicha() : null
  }
  /** O que a alavanca aberta no livro faria se puxassem agora. */
  function listaDaFicha() {
    const a = W.alavanca(M.selecionada)
    const cfg = W.cfgDe(a)
    const puxada = W.previsao(a)
    return { puxada, itens: W.listaDe(cfg, puxada, true), fora: cfg.fora }
  }
  const marcadas = (l) => (l?.itens ?? []).filter((i) => !l.fora.has(i.coisa.id) && !i.parado)

  /** "Energia vira Desligada: 14 coisas em 3 andares." */
  function resumo(puxada, itens) {
    const conta = `${plural(itens.length, 'coisa', 'coisas')} em ${plural(new Set(itens.map((i) => i.andar)).size, 'andar', 'andares')}`
    if (ESTADOS[puxada.liga]) return `${ESTADOS[puxada.liga].nome} ${puxada.volta ? 'volta para' : 'vira'} <b>${puxada.alvo}</b>: ${conta}.`
    return itens.length === 1 ? `${itens[0].texto}.` : `Muda ${conta}.`
  }

  const porAndar = (itens, linha, todos) =>
    ANDARES.map((andar) => ({ andar, daqui: itens.filter((i) => i.andar === andar.id) }))
      .filter(({ daqui }) => todos || daqui.length > 0)
      .map(
        ({ andar, daqui }) =>
          `<div class="lista" data-chave="lista-${andar.id}"><p class="lista__nome"><span>${andar.nome}</span><span>${daqui.length || ''}</span></p>${daqui.length === 0 ? '<p class="lista__nada">Nada muda aqui.</p>' : daqui.map(linha).join('')}</div>`,
      )
      .join('')

  /** A lista rola, e nunca mostra linha pela metade: o que não coube vira "mais 2 abaixo" (a conta é do tela.js). */
  const rolo = (miolo, chave = 'rolo') =>
    `<div class="rolo" data-chave="${chave}"><div class="listas" data-chave="listas" tabindex="0" role="group" aria-label="O que muda, andar por andar">${miolo}</div><button type="button" class="rolo__mais rolo__mais--cima" data-acao="rolar" data-valor="-1" data-chave="cima" tabindex="-1" hidden></button><button type="button" class="rolo__mais" data-acao="rolar" data-valor="1" data-chave="baixo" tabindex="-1" hidden></button></div>`

  const vistaPor = (c) => {
    const texto = W.quemVaiVer(c)
    return texto.startsWith('ninguém') ? 'ninguém vê' : texto
  }
  const seloDaSecreta = (c) => (c.folha === 'secreta' ? ` <span class="muda__so">${vistaPor(c)}</span>` : '')
  const comCaixinha = (fora, acao) => (i) => {
    const { id, tipo } = i.coisa
    const marca = i.parado
      ? ic('igual')
      : `<input type="checkbox" class="caixinha" data-acao="${acao}" data-id="${id}" data-chave="c-${id}" ${fora.has(id) ? '' : 'checked'} ${i.fixa ? 'disabled' : ''} />`
    const selo = i.posta && acao === 'fora' ? ` <span class="muda__posta">${i.posta === 'esta' ? 'só nesta' : 'sempre'}</span>` : ''
    return `<div class="linha" data-chave="l-${id}"><label class="muda ${fora.has(id) ? 'e-fora' : ''} ${i.parado ? 'e-parado' : ''}" data-coisa="${id}">${marca}${ic(tipo)}<span>${i.texto}${i.parado ? ' (já está assim)' : ''}${selo}${seloDaSecreta(i.coisa)}</span></label>${selo ? `<button type="button" class="linha__x" data-acao="tirar" data-id="${id}" data-chave="t-${id}" aria-label="Tirar da lista: ${i.coisa.nome}" title="Tirar da lista">${ic('x')}</button>` : ''}</div>`
  }
  const comSinal = (icone) => (i) => {
    const [sinal, texto] = i.ficou ? [ic('igual'), `${i.coisa.nome} ficou aberta`] : W.esperando(i) ? [ic('relogio', 'ic--espera'), `${i.coisa.nome} espera`] : [ic(icone, 'ic--ok'), W.noPassado(i.coisa.nome, i.texto)]
    return `<div class="linha" data-chave="l-${i.coisa.id}"><div class="muda" data-coisa="${i.coisa.id}">${sinal}${ic(i.coisa.tipo)}<span>${texto}</span></div></div>`
  }

  // ------------------------------------------------------------------ o pé do Montar: se puxarem agora, e juntar mais uma coisa

  /** De onde vem a lista: ela já nasce marcada porque é a do estado, que o mestre monta em outro lugar. */
  function origemDaLista({ liga: estadoId, alvo, volta }, valorEscolhido) {
    const estado = ESTADOS[estadoId]
    if (estado === undefined) return ''
    const vem = `Esta lista vem da <b>${estado.nome} ${alvo}</b>, que você já monta nos estados da aventura.`
    const frase = volta ? `A <b>${estado.nome}</b> já está <b>${valorEscolhido}</b>, então puxar agora volta para ${alvo}. ${vem}` : `${vem} Aqui você só tira ou junta.`
    return `<p class="painel__origem" data-chave="origem">${frase}</p>`
  }

  function painelDeMontar() {
    if (ui.juntar !== null) return ui.juntar.id === null ? escolherNoMapa() : faltaOLugar() ? escolherOLugar() : escolherOFeito()
    const a = W.alavanca(M.selecionada)
    const l = listaDaFicha()
    const { puxada } = l
    const g = M.grupo
    const ehPuzzle = a.tipo === 'puzzle'
    const noGrupo = W.noGrupo(a)
    const titulo = ehPuzzle ? 'Se resolverem agora' : noGrupo && !W.completo() ? 'Se completarem' : 'Se puxarem agora'
    const conta = noGrupo ? `<span class="painel__conta">${g.puxadas.length} de ${g.ordem.length}${g.prazo === null ? '' : ` · ${Math.max(0, Math.ceil((g.prazo - Date.now()) / 1000))} s`}</span>` : ''
    const itens = marcadas(l)
    const vazio = {
      solta: `${ehPuzzle ? 'Este puzzle' : 'Esta alavanca'} ainda não muda nada. Escolha ao lado, ou junte uma porta, uma luz ou um NPC.`,
      'uma vez': ehPuzzle ? 'Já foi resolvido. Não muda mais nada.' : 'Já foi usada. Não se move mais.',
      rearma: 'Estão todas embaixo e nada mudou. Para valer, levante uma e puxe de novo.',
    }[puxada.nada] ?? (ESTADOS[puxada.liga] ? `${ESTADOS[puxada.liga].nome} já está em ${puxada.alvo}: nada mudaria, e ninguém te pergunta.` : 'Já está tudo assim: nada mudaria, e ninguém te pergunta.')
    const deNovo = puxada.nada === 'uma vez' ? bt('Deixar usar de novo', 'liberar', { classe: 'gr-bt--latao' }) : ''
    const podeJuntar = puxada.nada !== 'uma vez' && puxada.nada !== 'rearma' && !puxada.volta
    const pe = (podeJuntar ? bt('Juntar mais uma coisa', 'juntar', { icone: 'mais', classe: 'gr-bt--p gr-bt--latao' }) : '') + (itens.length > 0 ? bt('Ver como fica', 'previa', { icone: 'olho', extra: `aria-pressed="${M.previa}"` }) : '')
    return `<header class="painel__cab">
        <div class="painel__quem"><h3 class="painel__tit">${titulo}${conta}</h3>${itens.length > 0 ? `<p class="painel__linha">${resumo(puxada, itens)}</p>` : ''}</div>
      </header>
      ${l.itens.length === 0 ? `<div class="painel__vazio"><p>${vazio}</p>${deNovo}</div>` : origemDaLista(puxada, W.cfgDe(a).valor) + rolo(porAndar(l.itens, comCaixinha(l.fora, 'fora'), true), `rolo-${a.id}`)}
      ${pe ? `<footer class="painel__pe">${pe}</footer>` : ''}`
  }

  const escolherNoMapa = () => `<header class="painel__cab"><h3 class="painel__tit">Juntar mais uma coisa</h3>${bt('Cancelar', 'juntar-nao')}</header>
      <div class="painel__vazio"><p>Clique no mapa: uma porta, uma luz ou um NPC, de qualquer andar.</p></div>`

  /** O "Juntar" está aberto na tela? A escolha fica guardada quando o mestre vai para Jogar, para a Aventura ou responde um pedido. */
  const juntando = () => ui.modo === 'montar' && ui.juntar !== null && M.painel.tipo === 'antes'
  /** Juntando um NPC, falta dizer para onde ele vai. */
  const faltaOLugar = () => ui.juntar !== null && ui.juntar.faz === 'vai' && ui.juntar.para === undefined
  const escolhendoLugar = () => juntando() && faltaOLugar()
  /** A frase de cima, no meio do "Juntar": o próximo clique. */
  function fraseDeJuntar() {
    const { id, faz, para } = ui.juntar
    if (id === null) return 'Clique no mapa no que vai entrar na lista: uma porta, uma luz ou um NPC.'
    const { nome } = W.coisa(id)
    if (faltaOLugar()) return `Para onde ${nome} vai? Clique no lugar, no mapa ou na lista ao lado.`
    return `${nome} ${faz === 'vai' ? `vai para ${para.onde}` : FAZ[faz].nome.toLowerCase()}. Para valer, clique em Pôr na lista.`
  }
  function escolherOLugar() {
    const { nome } = W.coisa(ui.juntar.id)
    return `<header class="painel__cab"><h3 class="painel__tit">Para onde vai: ${nome}</h3>${bt('Cancelar', 'juntar-nao')}</header>
      <div class="juntar">
        <p>Clique no lugar do mapa, em qualquer andar. Ou escolha a sala:</p>
        ${ANDARES.map((a) => `<div class="gr-campo" role="group" aria-label="${a.nome}" data-chave="salas-${a.id}"><span class="gr-campo__rot">${a.nome}</span><div class="salas">${a.salas.map((s) => `<button type="button" class="gr-chip" data-acao="juntar-sala" data-id="${a.id}" data-valor="${s.vaga.join()}" data-chave="sala-${a.id}-${s.nome}">${s.nome}</button>`).join('')}</div></div>`).join('')}
      </div>`
  }

  function escolherOFeito() {
    const a = W.alavanca(M.selecionada)
    const cfg = W.cfgDe(a)
    const estado = ESTADOS[cfg.liga]
    const { id, faz, para } = ui.juntar
    const onde = estado ? ui.juntar.onde : 'esta'
    const c = W.coisa(id)
    const npc = c.tipo === 'npc'
    const ela = c.tipo === 'luz' ? 'luz' : 'porta'
    const oque = npc
      ? campo(`${c.nome} vai para`, `<div class="destino">${ic('lugar')}<span>${para.onde[0].toUpperCase()}${para.onde.slice(1)}, no ${W.andar(para.andar).nome}</span>${bt('Trocar', 'juntar-trocar')}</div>`)
      : campo(`O que a ${ela} faz`, seg(`O que a ${ela} faz`, W.podeFazer(c).map((f) => [f, FAZ[f].nome]), faz, 'juntar-faz'))
    const agora = npc ? '' : FAZ[faz].ja(c.valor) ? ` Agora já está ${c.valor}: só muda se estiver diferente na hora.` : ''
    const vale = onde === 'esta' ? `Vale só quando ${a.tipo === 'puzzle' ? 'resolverem este puzzle' : 'puxarem esta alavanca'}.` : `Vale sempre que a ${estado.nome} virar ${cfg.valor}, por qualquer alavanca ou pela sua mão.`
    const jaNaLista = listaDaFicha().itens.some((i) => i.coisa.id === id) ? 'Já está na lista: aqui você troca o que ela faz. ' : ''
    return `<header class="painel__cab"><h3 class="painel__tit">Juntar: ${c.nome} <span class="painel__conta">${W.andar(c.andar).nome}${npc ? '' : `, agora ${c.valor}`}</span></h3>${bt('Cancelar', 'juntar-nao')}</header>
      <div class="juntar">
        ${oque}
        ${estado ? campo('Quando', seg('Quando', [['esta', a.tipo === 'puzzle' ? 'Só neste puzzle' : 'Só nesta alavanca'], ['sempre', `Sempre que ${estado.nome} virar ${cfg.valor}`]], onde, 'juntar-onde')) : ''}
        <p class="gr-nota">${jaNaLista}${vale}${agora}</p>
        ${npc ? '<p class="gr-nota">Aqui é só um lugar, sem horários.</p>' : ''}
        ${bt('Pôr na lista', 'juntar-sim', { classe: 'gr-bt--primario', icone: 'mais' })}
      </div>`
  }

  // ------------------------------------------------------------------ o cartão de aviso: pedido, mudou, desfeito e a pergunta antes de voltar

  /** Título, linha de baixo, a frase, o que merece atenção, as ferramentas, a lista e os botões. Só o que tiver. */
  const cartao = ({ icone, titulo, sob = '', linha = '', atencao = '', ferramentas = '', lista = '', acoes = '', fechar = false }) => `
      <div class="aviso__texto">
        <header class="aviso__cab"><span class="aviso__med">${ic(icone)}</span><div><h3 class="aviso__tit">${titulo}</h3>${sob ? `<p class="aviso__sob">${sob}</p>` : ''}</div>${fechar ? bt('', 'fechar-aviso', { icone: 'x', classe: 'gr-bt--p gr-bt--x', extra: 'aria-label="Fechar"' }) : ''}</header>
        ${linha ? `<p class="aviso__linha">${linha}</p>` : ''}
        ${atencao ? `<ul class="aviso__atencao">${atencao}</ul>` : ''}
        ${ferramentas ? `<div class="aviso__ferramentas">${ferramentas}</div>` : ''}
      </div>
      ${ui.lista && lista ? rolo(lista) : ''}
      ${acoes ? `<div class="aviso__acoes">${acoes}</div>` : ''}`

  const atento = (icone, texto, botoes = '', chave = texto) => `<li data-chave="at-${chave}">${ic(icone)}<span>${texto}</span>${botoes ? `<span class="aviso__botoes">${botoes}</span>` : ''}</li>`
  const verLista = (n) => bt(`${ui.lista ? 'Fechar a lista' : `Ver a lista (${n})`}`, 'ver-lista', { icone: ui.lista ? 'cima' : 'baixo', extra: `aria-expanded="${ui.lista}"` })
  const resposta = (nome, sob, acao, valor, { primario = false, parado = false } = {}) =>
    `<button type="button" class="gr-bt resposta ${primario ? 'gr-bt--primario' : ''}" data-acao="${acao}" data-valor="${valor}" data-chave="r-${valor}" ${parado ? 'disabled' : ''}>${nome}<small>${sob}</small></button>`
  /** Onde aconteceu. Com um andar por vez na tela, leva até lá. */
  const lugar = (a) => (vistaAtual() === 'um' && ui.andar !== a.andar ? `<button type="button" class="gr-link" data-acao="ver-andar" data-valor="${a.andar}" data-chave="la-${a.andar}">${W.andar(a.andar).nome}, ${a.sala}</button>` : `${W.andar(a.andar).nome}, ${a.sala}`)

  /** As portas que ainda esperam. Ficam no cartão, seja qual for o assunto dele, até o mestre decidir ou o vão ficar livre. */
  const portasNaEspera = () =>
    W.queEsperam()
      .map(({ c, texto }) =>
        atento('relogio', texto, bt('Fechar assim mesmo', 'fechar-mesmo', { dados: { id: c.id }, chave: `fechar-${c.id}` }) + bt('Deixar aberta', 'deixar-aberta', { dados: { id: c.id }, chave: `deixar-${c.id}` }), `e-${c.id}`),
      )
      .join('')
  /** O que ainda pede a sua mão, em qualquer andar: porta que espera e gente presa. */
  function pendencias() {
    const presos = W.quemEstaPreso().map((p) => {
      const porta = p.portas[0]
      return atento('cadeado', `${p.j.nome} está ${p.j.preso} ${p.sala.na}.`, porta ? bt('Abrir a porta', 'mexer', { dados: { id: porta.id }, chave: `abrir-${porta.id}` }) : '', `p-${p.j.id}`)
    })
    return portasNaEspera() + presos.join('')
  }

  const AVISOS = {
    pedido() {
      const p = M.fila[0]
      if (p === undefined) return ''
      const a = W.alavanca(p.fonte)
      const puzzle = a.tipo === 'puzzle'
      const { todos } = p
      const itens = W.marcadasDo(p)
      const total = W.listaDoPedido(p).length
      const fora = total - itens.length
      const titulo = p.conjunto ? `${juntar(todos)} ${todos.length > 1 ? 'puxaram' : 'puxou'} as ${M.grupo.ordem.length}` : `${juntar(todos)} ${puzzle ? 'resolveu' : todos.length > 1 ? 'puxaram' : 'puxou'}: ${a.nome}`
      const esta = p.conjunto ? 'a última' : 'a alavanca'
      const recusar = puzzle ? 'o painel apaga sozinho' : W.caemTodas(p) ? 'todas voltam sozinhas' : `${esta} ${W.jaVoltou(p) ? 'já voltou na mão' : 'volta sozinha'}`
      const comBotao = ({ icone, texto, portas }) => atento(icone, texto, portas ? bt(portas.length > 1 ? 'Tirar essas portas da lista' : `Tirar da lista: ${portas[0].nome}`, 'tirar-portas', { dados: { id: portas.map((c) => c.id).join() }, chave: `tirar-${portas[0].id}` }) : '')
      const resto = M.fila.slice(1).map((r) => `${juntar(r.quem)}, ${W.alavanca(r.fonte).nome}`)
      return cartao({
        icone: a.tipo,
        titulo,
        sob: `${p.conjunto ? 'A última: ' : ''}${lugar(a)}${p.porPreso ? '. Parei só por quem fica preso.' : ''}`,
        linha: itens.length === 0 ? 'Nada marcado na lista.' : `${resumo(p.puxada, itens)}${fora > 0 ? ` ${plural(fora, 'fica', 'ficam')} de fora.` : ''}`,
        atencao:
          W.atencaoDe(itens).map(comBotao).join('') +
          (p.mexeramDeNovo ? atento('alavanca', 'Mexeram nela de novo. Conta uma vez só.', '', 'de-novo') : '') +
          portasNaEspera() +
          (resto.length > 0 ? atento('seta', `Na fila: ${resto.join('; ')}.`, '', 'fila') : ''),
        ferramentas: verLista(total) + bt('Ver como fica', 'previa', { icone: 'olho', extra: `aria-pressed="${M.previa}"` }),
        lista: porAndar(W.listaDoPedido(p), comCaixinha(p.fora, 'fora-do-pedido'), false),
        acoes: `<div class="respostas">
            ${resposta('Deixar', itens.length === 0 ? 'nada marcado' : plural(itens.length, 'coisa muda', 'coisas mudam'), 'responder', 'deixar', { primario: true, parado: itens.length === 0 })}
            ${resposta('Recusar', recusar, 'responder', 'recusar')}
            ${W.daParaFingir(p) ? resposta('Fingir', `a alavanca fica ${a.baixo ? 'puxada' : 'levantada'}, nada muda`, 'responder', 'fingir') : ''}
          </div>`,
      })
    },

    feito() {
      const { entrada } = M.painel
      return cartao({
        icone: 'ok',
        titulo: entrada.para !== null ? `${ESTADOS[entrada.liga].nome} agora: ${entrada.para}` : nomeDaMudanca(entrada),
        sob: `${W.conta(entrada.itens, 'mudou', 'mudaram')}${entrada.fora > 0 ? `, ${entrada.fora} de fora` : ''} · por ${entrada.quem === 'Você' ? 'você' : entrada.quem}`,
        atencao: pendencias(),
        ferramentas: entrada.itens.length > 0 ? verLista(entrada.itens.length) : '',
        lista: porAndar(entrada.itens, comSinal('ok'), false),
        fechar: true,
      })
    },

    desfeito() {
      const { voltou, ficou, entrada, saiuDaTela } = M.painel
      const ficaram = ficou.map((i) => atento('mao', `${i.coisa.nome} ficou: ${i.motivo}.`, i.motivo === 'mexeram depois' ? bt('Voltar também', 'voltar-tambem', { dados: { id: i.coisa.id }, chave: `volta-${i.coisa.id}` }) : '', `f-${i.coisa.id}`)).join('')
      return cartao({
        icone: 'desfazer',
        titulo: entrada.para !== null ? `Desfeito: ${ESTADOS[entrada.liga].nome} voltou para ${entrada.de}` : `Desfeito: ${entrada.fonte}`,
        sob: `${W.conta(voltou, 'voltou', 'voltaram')}${saiuDaTela ? ' · os recados dessa mudança saíram da tela deles' : ''}`,
        atencao: ficaram + pendencias(),
        ferramentas: voltou.length > 0 ? verLista(voltou.length) : '',
        lista: porAndar(voltou, comSinal('desfazer'), false),
        fechar: true,
      })
    },

    /** Antes de prender alguém, por qualquer caminho: a Energia à mão, o Desfazer e o Voltar também. Nada mudou ainda. */
    prende() {
      const { acao, itens, liga, valor, coisaId } = M.painel
      const presos = W.presosPor(itens)
      const oque = acao === 'troca' ? `Com ${ESTADOS[liga].nome} ${valor}` : acao === 'desfazer' ? 'Se desfizer' : `Se a ${W.coisa(coisaId).nome} voltar`
      const verbo = acao === 'troca' ? 'Mudar' : 'Voltar'
      const portas = [...W.portasParaManter(itens)].map(W.coisa)
      const tranca = portas.some((c) => itens.find((i) => i.coisa === c).para === 'trancada')
      const respostas =
        presos.length === 0
          ? resposta(`${verbo} agora`, 'ninguém mais fica preso', 'decidir-preso', 'mudar', { primario: true })
          : resposta(portas.length > 1 ? 'Deixar essas portas como estão' : 'Deixar essa porta como está', juntar(portas.map((c) => `${c.nome}, ${c.valor}`)), 'decidir-preso', 'manter', { primario: true }) +
            resposta(`${tranca ? 'Trancar' : 'Fechar'} assim mesmo`, `${juntar(presos.map((p) => p.j.nome))} ${presos.length > 1 ? 'ficam' : 'fica'} lá dentro`, 'decidir-preso', 'mudar')
      return cartao({
        icone: 'cadeado',
        titulo: presos.length === 0 ? `${oque}, ninguém fica preso` : `${oque}, ${W.ficaPreso(presos)}`,
        sob: acao === 'troca' ? 'Nada mudou ainda.' : 'Nada voltou ainda.',
        atencao: W.portasDe(itens).noVao.map((i) => atento('relogio', W.estaNoVao(i.coisa))).join(''),
        acoes: `<div class="respostas">${respostas}</div>`,
        fechar: true,
      })
    },

    /** Cartão fechado, mas com porta esperando: ela não some da vista do mestre. */
    antes() {
      const esperam = ui.modo === 'jogar' ? portasNaEspera() : ''
      return esperam === '' ? '' : cartao({ icone: 'relogio', titulo: 'Falta resolver', atencao: esperam })
    },
  }
  const aviso = () => AVISOS[M.painel.tipo]?.() ?? ''

  // ------------------------------------------------------------------ as cenas: um andar por vez, como no programa

  function cenas(miniaturas) {
    const fala = { pedido: ['muda', 'mudam'], feito: ['mudou', 'mudaram'], desfeito: ['voltou', 'voltaram'] }[M.painel.tipo]
    const itens = M.painel.tipo === 'pedido' ? marcadas(listaAtual()) : M.painel.tipo === 'feito' ? M.painel.entrada.itens.filter(W.mudou) : M.painel.tipo === 'desfeito' ? M.painel.voltou.filter(W.mudou) : []
    const esperam = W.queEsperam().map(({ c }) => c.andar)
    return `<p class="cenas__tit">Cenas</p>${[...ANDARES]
      .reverse()
      .map((a) => {
        const n = itens.filter((i) => i.andar === a.id).length
        const gente = M.jogadores.filter((j) => j.andar === a.id)
        return `<button type="button" class="cena" aria-pressed="${ui.andar === a.id}" data-acao="ver-andar" data-valor="${a.id}" data-chave="cena-${a.id}">
          <img class="cena__mini" src="${miniaturas[a.id]}" alt="" /><span class="cena__nome">${a.nome}</span>
          ${esperam.includes(a.id) ? `<span class="cena__espera" title="Uma porta espera alguém sair do vão">${ic('relogio')}${esperam.filter((id) => id === a.id).length}</span>` : ''}
          ${n > 0 ? `<span class="cena__conta ${M.painel.tipo === 'pedido' ? 'e-vai' : ''}">${n} ${n === 1 ? fala[0] : fala[1]}</span>` : ''}
          <span class="cena__gente">${gente.map((j) => `<span class="avatar" style="background:${j.cor}" title="${j.nome}">${j.nome[0]}</span>`).join('')}</span></button>`
      })
      .join('')}`
  }

  window.Paineis = { ui, vistaAtual, juntando, escolhendoLugar, fraseDeJuntar, livro, painelDeMontar, aviso, cenas, listaAtual, marcadas, nomeDaMudanca }
})()
