/**
 * A FICHA e a BARRINHA: abrem junto da coisa escolhida. Na barrinha, o que dá para fazer com ela; na ficha, tudo o que ela é.
 * A ficha do bairro junta o que nasce, a cara das casas e a gente: é uma coisa só.
 */
import { botao, campo, chave, contador, el, escolher, lista, regua, texto, trocarMiolo } from './controles.js'
import { NPCS, OFICIOS, RAMOS, comoHora, contas, escreverPessoa, hospedar, moradoresDe, nomeDoOficio, pessoasDe, ramoDo } from './gente.js'
import * as G from './gestos.js'
import { icone } from './icones.js'
import { CHAOS, CORES, ESTILOS, FORMAS_DO_TELHADO, LOJAS, NOME_DA_PECA, OBJETOS, TELHADOS, TRACADOS, USOS, acharCoisa, areaPeloId, bairroDe, estiloDaCasa, telhaDaCasa, tipoDaPeca } from './modelo.js'

const [LARGURA, FOLGA] = [312, 14]
/** Quantos ofícios a ficha mostra antes do "mais". */
const OFICIOS_A_VISTA = 6
const NA_AGUA = [['', 'Sozinha'], ['madeira', 'De madeira'], ['pedra', 'De pedra'], ['castelo', 'Com torres'], ['nada', 'Sem ponte']]
/** A distância da coisa até a barrinha e até a ficha, em pixels: as alças ficam nesse meio. */
const [ACIMA, AO_LADO] = [34, 44]

export function criarFicha({ casa, barra, mesa, tela, cartao, aoPegarForma }) {
  let aberta = true
  let quemAbriu = null
  const fazer = (f, op) => mesa.firmar(f, op)

  function mostrar() {
    const { escolha, quarteirao, estado } = mesa
    const [ref] = escolha
    const c = ref && acharCoisa(estado, ref)
    const tem = Boolean(c || quarteirao)
    barra.hidden = casa.hidden = !tem
    if (!tem) return
    const { titulo, caminho, corpo, acoes } = quarteirao ? doQuarteirao() : escolha.length > 1 ? deVarias() : { casa: daCasa, area: daArea, rua: daRua, muro: doMuro, agua: daAgua, objeto: doObjeto }[ref.tipo](c, ref)
    trocarMiolo(barra, acoes)
    casa.hidden = !aberta || !corpo
    if (corpo) trocarMiolo(casa, [el('header', { class: 'ficha__topo' }, caminho && el('nav', { class: 'trilha', 'aria-label': 'Onde fica' }, caminho), titulo, el('button', { type: 'button', class: 'ficha__fecha', 'aria-label': 'Fechar a ficha', onclick: () => { aberta = false; mostrar() } }, icone('fechar'))), el('div', { class: 'ficha__corpo rola' }, corpo)])
    if (!aberta && corpo) barra.append(botao('Ficha', () => { aberta = true; mostrar() }, { ic: 'seta' }))
    seguir()
  }

  /**
   * A barrinha em cima da coisa, a ficha do lado que tiver espaço. Nenhuma das duas cobre a outra nem o cartão Experimente:
   * se a barrinha não tem para onde ir, a ficha encurta e rola.
   */
  function seguir() {
    if (barra.hidden) return
    const a = tela.ancora()
    if (!a) return
    const prende = (v, de, ate) => Math.max(de, Math.min(ate, v))
    const { width: bw, height: bh } = barra.getBoundingClientRect()
    const c = cartao.getBoundingClientRect()
    // Embaixo fica livre a altura do recado: ele nunca aparece em cima da ficha.
    const [esq, topo, pe] = [ESQUERDA, TOPO, window.innerHeight - 124]
    const dir = window.innerWidth - 12
    const dirDaFicha = c.width && c.height > 60 ? c.left - 12 : dir
    let bx = prende((a[0] + a[2]) / 2 - bw / 2, esq, dir - bw)
    const by = prende(a[1] - bh - ACIMA > topo ? a[1] - bh - ACIMA : a[3] + ACIMA, topo, pe - bh)
    if (by < c.bottom + FOLGA) bx = Math.min(bx, dirDaFicha - bw)
    if (!casa.hidden) {
      casa.style.maxHeight = ''
      const h = casa.offsetHeight
      const naDireita = a[2] + AO_LADO + LARGURA < dirDaFicha
      const naEsquerda = a[0] - AO_LADO - LARGURA > esq
      const aDireita = naDireita || (!naEsquerda && (a[0] + a[2]) / 2 < (esq + dirDaFicha) / 2)
      const fx = naDireita ? a[2] + AO_LADO : naEsquerda ? a[0] - AO_LADO - LARGURA : aDireita ? dirDaFicha - LARGURA : esq
      let fy = prende(a[1] - 20, topo, pe - h)
      if (fy < by + bh + FOLGA && fy + h > by - FOLGA) {
        const livre = aDireita ? fx - FOLGA - bw : fx + LARGURA + FOLGA
        if (aDireita ? livre >= esq : livre + bw <= dir) bx = aDireita ? Math.min(bx, livre) : Math.max(bx, livre)
        else { fy = by + bh + FOLGA; casa.style.maxHeight = `${Math.round(pe - fy)}px` }
      }
      casa.style.transform = `translate(${Math.round(fx)}px, ${Math.round(fy)}px)`
    }
    barra.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by)}px)`
  }

  // ---------------------------------------------------------------- peças que se repetem

  const passoDaTrilha = (nome, aoClicar, k) => (aoClicar ? el('button', { type: 'button', onclick: aoClicar, dados: { k } }, nome) : el('b', {}, nome))
  function trilhaDe(area, fim) {
    const { estado } = mesa
    const bairro = bairroDe(estado, area)
    const passos = []
    if (bairro) passos.push(passoDaTrilha(bairro.nome, fim || bairro.id !== area.id ? () => mesa.escolher([{ tipo: 'area', id: bairro.id }]) : null, 't1'))
    if (area && bairro && area.id !== bairro.id) passos.push(passoDaTrilha(area.nome, fim ? () => mesa.escolher([{ tipo: 'area', id: area.id }]) : null, 't2'))
    if (fim) passos.push(passoDaTrilha(fim))
    return passos.flatMap((p, i) => (i ? [icone('seta'), p] : [p]))
  }
  const deTodas = (refs) => [botao('Copiar', () => copiar(refs), { ic: 'copiar', dica: 'Ctrl+D' }), botao('Apagar', () => apagar(), { ic: 'lixo', tom: 'ruim', dica: 'Delete' })]
  const usos = (nome, valor, aoEscolher) => el('div', { class: 'usos', role: 'radiogroup', 'aria-label': nome }, Object.entries(USOS).map(([v, u]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === valor), title: u.diz, dados: { k: `uso.${v}` }, onclick: () => aoEscolher(v) }, el('i', { estilo: { background: u.cor } }), u.nome)))
  const cores = (nomes, valor, aoEscolher, livre) => el('div', { class: 'cores', role: 'radiogroup', 'aria-label': 'Cor dos telhados' }, livre, nomes.map((c) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(c === valor), 'aria-label': CORES[c].nome, title: CORES[c].nome, dados: { k: `cor.${c}` }, estilo: { '--cor': CORES[c].mostra }, onclick: () => aoEscolher(c) })))
  const vivo = (f) => (v) => mesa.tentar(f(v))

  function copiar(refs) {
    const copia = G.copiar(mesa.firme, refs)
    const [x, y] = copia.centro
    fazer((e) => G.colar(e, copia, x + 8, y + 6), { gesto: 'copiar', naoDeu: 'A cópia não coube por perto.', diz: 'Copiado. Arraste para onde quiser.' })
  }
  function apagar() {
    const { quarteirao, escolha } = mesa
    if (quarteirao) { const casas = mesa.firme.casas.filter((c) => quarteirao.q.tem(c.x, c.y)).map((c) => ({ tipo: 'casa', id: c.id })); fazer((e) => G.apagar(e, casas), { gesto: 'apagar', naoDeu: 'Não há casa solta neste quarteirão.', diz: 'Quarteirão vazio. Ele só enche de novo se você mandar.' }); return }
    const eraArvore = escolha.some((r) => r.tipo === 'objeto' && tipoDaPeca(acharCoisa(mesa.firme, r)?.peca))
    fazer((e) => G.apagar(e, escolha), { gesto: eraArvore ? 'apagar verde' : 'apagar', naoDeu: 'Está trancado. Destranque antes de apagar.' })
  }
  function girarTudo(sentido = 1) {
    const { escolha } = mesa
    if (escolha.length) fazer((e) => G.girar(e, escolha, (sentido * Math.PI) / 12), { gesto: 'girar', naoDeu: 'Está trancado. Destranque para girar.' })
  }

  // ---------------------------------------------------------------- bairro

  function daArea(a, ref) {
    const { estado } = mesa
    const bairro = a.pai === null
    const mudar = (campos, op) => fazer((e) => G.mudarArea(e, a.id, campos), { gesto: campos.uso ? 'uso' : 'zona', ...op })
    const dele = new Set([a.id, ...G.pedacosDaArea(estado, a.id)])
    const semCasa = USOS[a.uso].semCasa
    const vazios = G.vaziosDaArea(estado, a)
    const regular = (nome, campoDela, op) => regua(nome, a[campoDela], op || {}, (v) => mudar({ [campoDela]: v }), vivo((v) => (e) => G.mudarArea(e, a.id, { [campoDela]: v })))
    const conhece = estado.conhecidas.includes(a.id)
    return {
      caminho: bairro ? null : trilhaDe(a),
      titulo: texto('Nome', a.nome, (nome) => mudar({ nome }), 'ficha__nome'),
      acoes: [
        botao('Refazer', () => fazer((e) => G.refazerArea(e, a.id), { gesto: 'refazer', diz: 'Outra versão. O que você mexeu à mão ficou.' }), { ic: 'refazer', dica: 'Sorteia outra vez o que você não mexeu' }),
        botao('Aumentar', () => aoPegarForma(a.id, 1), { ic: 'mais', dica: 'Pinte para fora da beira' }), botao('Diminuir', () => aoPegarForma(a.id, 0), { ic: 'menos', dica: 'Pinte por dentro da beira' }),
        vazios > 0 && botao(`Encher ${vazios} vazio${vazios > 1 ? 's' : ''}`, () => fazer((e) => G.encherVazios(e, a.id), { gesto: 'encher' }), { ic: 'encher' }), ...deTodas([ref]),
      ],
      corpo: [
        campo('O que nasce aqui', usos('O que nasce aqui', a.uso, (uso) => mudar({ uso }, { diz: `Agora é ${USOS[uso].nome.toLowerCase()}: mudaram as casas e a gente.` }))),
        !semCasa && blocoDaGente(a, dele, mudar),
        !semCasa && el('section', { class: 'bloco' }, el('h3', {}, 'Casas'),
          escolher('Estilo', Object.entries(ESTILOS).map(([v, s]) => [v, s.nome]), a.estilo, (estilo) => mudar({ estilo, cor: ESTILOS[estilo].cores[0] }), { colunas: 2 }),
          campo('Telhados', cores(ESTILOS[a.estilo].cores, a.cor, (cor) => mudar({ cor }))),
          regular('Tamanho das casas', 'tamanho'), regular('Espaço entre elas', 'folga'), regular('Casas tortas', 'torto'),
          regua('Árvores no quintal', a.quintal.arvores ?? 0, {}, (v) => mudar({ quintal: { ...a.quintal, arvores: v } }))),
        el('section', { class: 'bloco' }, el('h3', {}, 'Ruas e forma'),
          bairro && !a.banda && escolher('Ruas que nascem sozinhas', Object.entries(TRACADOS), a.tracado, (tracado) => mudar({ tracado }), { colunas: 2 }),
          chave('Beira arredondada', a.curva, (curva) => fazer((e) => G.trocarCurva(e, a.id, curva), { gesto: 'ponto' })),
          bairro && chave('A jogadora conhece', conhece, () => fazer((e) => ({ estado: { ...e, conhecidas: conhece ? e.conhecidas.filter((v) => v !== a.id) : [...e.conhecidas, a.id] }, refs: [ref] }), { gesto: 'conhecer' }), 'Só bairro conhecido aparece na tela dela.')),
      ],
    }
  }

  function blocoDaGente(a, dele, mudar) {
    const r = contas(mesa.estado, dele)
    const g = a.gente
    const mudarGente = (campos) => mudar({ gente: { ...g, ...campos } })
    const daGente = (campos) => (e) => G.mudarArea(e, a.id, { gente: { ...g, ...campos } })
    const peso = Object.entries(g.trabalho).sort((x, y) => y[1] - x[1])
    const total = peso.reduce((s, [, p]) => s + p, 0) || 1
    const horas = { de: 0, ate: 23, passo: 1, diz: comoHora }
    const outros = Object.keys(OFICIOS).filter((o) => !g.trabalho[o]).sort((x, y) => nomeDoOficio(x).localeCompare(nomeDoOficio(y)))
    return el('section', { class: 'bloco' }, el('h3', {}, 'Gente', el('span', { class: 'bloco__conta' }, `${r.moradores} em ${r.casas} casa${r.casas === 1 ? '' : 's'}`)),
      regua('Moradores por casa', g.porCasa, { de: 0, ate: 16, passo: 1, diz: String }, (v) => mudarGente({ porCasa: v }), vivo((v) => daGente({ porCasa: v }))),
      el('div', { class: 'par' }, regua('Saem', g.sai, horas, (v) => mudarGente({ sai: v })), regua('Voltam', g.volta, horas, (v) => mudarGente({ volta: v }))),
      campo('No que trabalham', el('ul', { class: 'oficios' }, peso.slice(0, OFICIOS_A_VISTA).map(([o, p]) => el('li', {}, el('i', { estilo: { background: RAMOS[ramoDo(o)][1] } }), el('span', {}, nomeDoOficio(o)), el('b', {}, `${Math.round((p / total) * 100)}%`),
        el('button', { type: 'button', 'aria-label': `Menos ${nomeDoOficio(o)}`, dados: { k: `${o}-` }, onclick: () => mudarGente({ trabalho: semZeros({ ...g.trabalho, [o]: p - 1 }) }) }, icone('menos')), el('button', { type: 'button', 'aria-label': `Mais ${nomeDoOficio(o)}`, dados: { k: `${o}+` }, onclick: () => mudarGente({ trabalho: { ...g.trabalho, [o]: p + 1 } }) }, icone('mais'))))),
      lista('Juntar outro ofício', [['', 'Juntar outro ofício'], ...outros.map((o) => [o, nomeDoOficio(o)])], '', (o) => o && mudarGente({ trabalho: { ...g.trabalho, [o]: Math.max(1, Math.round(total / 6)) } }), true)),
      el('div', { class: 'par' }, regua('Riqueza', g.riqueza, {}, (v) => mudarGente({ riqueza: v })), regua('Perigo', g.perigo, {}, (v) => mudarGente({ perigo: v }))))
  }
  const semZeros = (t) => Object.fromEntries(Object.entries(t).filter(([, p]) => p > 0))

  function doQuarteirao() {
    const { quarteirao: { x, y, q }, estado } = mesa
    const casas = estado.casas.filter((c) => q.tem(c.x, c.y))
    const naMao = casas.filter((c) => c.mao || c.tranca).length
    const de = (f, op) => fazer((e) => f(e, x, y), op)
    return {
      caminho: trilhaDe(q.area, 'Quarteirão'), titulo: el('h2', {}, `Quarteirão com ${casas.length} casa${casas.length === 1 ? '' : 's'}`),
      acoes: [botao('Refazer só este', () => { const r = de(G.refazerQuarteirao, { gesto: 'refazer', escolher: false }); if (r) { const novo = G.quarteiraoEm(mesa.firme, x, y); mesa.escolher([], novo && { x, y, q: novo }) } }, { ic: 'refazer', tom: 'forte', dica: 'Sorteia outra vez só estas casas' }), botao('Apagar as casas', apagar, { ic: 'lixo', tom: 'ruim' })],
      corpo: [naMao > 0 && el('p', { class: 'nota' }, `${naMao} ${naMao === 1 ? 'casa foi mexida à mão e fica' : 'casas foram mexidas à mão e ficam'} quando você refaz.`), campo('Encher só este com', usos('Encher só este com', null, (uso) => de((e) => G.encherQuarteirao(e, x, y, { uso }), { gesto: 'uso', diz: `Este quarteirão virou ${USOS[uso].nome.toLowerCase()}. A gente dele também mudou.` })))],
    }
  }

  // ---------------------------------------------------------------- casa

  function daCasa(c, ref) {
    const { estado } = mesa
    const area = areaPeloId(estado, c.area)
    const mudar = (campos, op) => fazer((e) => G.mudarCasa(e, c.id, campos), { gesto: 'casa', ...op })
    const gente = pessoasDe(c, area)
    const presa = Boolean(c.tranca)
    const estilo = estiloDaCasa(c, area)
    const [telhaDela, corDela] = telhaDaCasa(c, area)
    const livres = NPCS.filter((p) => !c.hospedes?.includes(p.id))
    return {
      caminho: trilhaDe(area, 'Casa'), titulo: el('h2', {}, c.nome || (c.loja ? LOJAS[c.loja][0] : USOS[c.uso]?.semCasa ? 'Casa' : { nobre: 'Casarão', oficina: 'Oficina', porto: 'Armazém', densas: 'Sobrado' }[c.uso] || 'Casa')),
      acoes: [
        botao('Girar', () => girarTudo(), { ic: 'girar', desliga: presa, dica: 'R. Ou puxe a bolinha' }), botao('Um andar a mais', () => mudar({ andares: Math.min(6, c.andares + 1) }), { ic: 'crescer', desliga: presa || c.andares >= 6 }),
        botao(c.aberta ? 'Fechar o telhado' : 'Abrir por dentro', () => mudar({ aberta: !c.aberta }), { ic: 'abrir', liga: Boolean(c.aberta) }),
        botao(presa ? 'Destrancar' : 'Trancar', () => mudar({ tranca: !presa }, { diz: presa ? 'Destrancada.' : 'Trancada: rua, água e refazer desviam dela.' }), { ic: presa ? 'tranca' : 'solta', liga: presa }), ...deTodas([ref]),
      ],
      corpo: [
        el('section', { class: 'bloco bloco--1' }, contador('Quem mora aqui', c.moradores ?? moradoresDe(c, area), (n) => mudar({ moradores: n }), { ate: 60 }),
          el('ul', { class: 'gente' }, gente.map((p) => pessoa(c, p, mudar))),
          livres.length > 0 && lista('Pôr um personagem seu aqui', [['', 'Pôr um personagem seu aqui'], ...livres.map((p) => [p.id, p.nome])], '', (id) => id && fazer((e) => hospedar(e, c.id, id), { gesto: 'npc', diz: `${NPCS.find((p) => p.id === id).nome} agora mora aqui.` }), true)),
        el('section', { class: 'bloco' }, el('h3', {}, 'A casa'),
          lista('O que funciona nela', [['', 'Só moradia'], ...Object.entries(LOJAS).map(([v, [nome]]) => [v, nome])], c.loja || '', (loja) => mudar({ loja: loja || undefined })),
          contador('Andares', c.andares, (andares) => mudar({ andares }), { de: 1, ate: 6 }),
          estilo !== 'moderno' && escolher('Forma do telhado', FORMAS_DO_TELHADO.map((n, i) => [i, n]), c.aguas, (aguas) => mudar({ aguas })),
          estilo !== 'moderno' && el('div', { class: 'par par--cor' }, lista('Telha', [['', 'A do bairro'], ...Object.entries(TELHADOS)], c.telha ? c.telha[0] : '', (t) => mudar({ telha: t ? [t, corDela.startsWith('#') && telhaDela !== 'cal' ? corDela : '#a1654a'] : undefined })), el('label', { class: 'campo' }, el('span', { class: 'campo__nome' }, 'Cor'), (() => { const e = el('input', { type: 'color', class: 'cor', value: corDela, 'aria-label': 'Cor do telhado', dados: { k: 'cor' } }); e.addEventListener('change', () => mudar({ telha: [c.telha?.[0] || (TELHADOS[telhaDela] ? telhaDela : 'telhas'), e.value] })); return e })())),
          c.mao && el('p', { class: 'nota' }, 'Você mexeu nesta casa: refazer o bairro não a tira daqui.')),
      ],
    }
  }
  function pessoa(c, p, mudar) {
    const chaveDela = `${c.id}.${p.npc || p.i}`
    const abre = quemAbriu === chaveDela
    const escrever = (campos) => mudar(escreverPessoa(c, p.i, campos))
    const rotina = p.oficio ? `Sai ${comoHora(p.sai)}, volta ${comoHora(p.volta)}` : 'Fica por aqui'
    return el('li', { class: p.npc ? 'e-npc' : '' },
      el('button', { type: 'button', class: 'gente__linha', 'aria-expanded': String(abre), dados: { k: chaveDela }, onclick: () => { quemAbriu = abre ? null : chaveDela; mostrar() } }, el('i', { estilo: { background: RAMOS[ramoDo(p.oficio)]?.[1] || '#8a8478' } }), el('span', {}, el('b', {}, p.nome), el('small', {}, `${p.titulo}${p.idade !== undefined ? `, ${p.idade} ano${p.idade === 1 ? '' : 's'}` : ''}. ${rotina}`)), icone('seta')),
      abre && (p.npc
        ? el('div', { class: 'gente__mais' }, el('p', { class: 'nota' }, `Personagem do mestre. ${p.nota}`), botao('Tirar desta casa', () => fazer((e) => ({ ...hospedar(e, null, p.npc), refs: [{ tipo: 'casa', id: c.id }] }), { gesto: 'npc' }), { ic: 'fechar' }))
        : el('div', { class: 'gente__mais' }, texto('Nome da pessoa', p.nome, (nome) => escrever({ nome })), lista('Ofício', [['', 'Não trabalha fora'], ...Object.keys(OFICIOS).map((o) => [o, nomeDoOficio(o, p.ela)])], p.oficio || '', (o) => escrever(o ? { oficio: o, sai: p.sai ?? 7, volta: p.volta ?? 18 } : { oficio: null })),
          p.oficio && el('div', { class: 'par' }, regua('Sai', Math.round(p.sai), { de: 0, ate: 23, passo: 1, diz: comoHora }, (sai) => escrever({ sai })), regua('Volta', Math.round(p.volta), { de: 0, ate: 23, passo: 1, diz: comoHora }, (volta) => escrever({ volta }))))))
  }

  // ---------------------------------------------------------------- rua, muro, água, árvore, várias

  function daRua(r, ref) {
    const mudar = (campos) => fazer((e) => G.mudarRua(e, r.id, campos), { gesto: 'rua mudou' })
    const naAgua = r.feitio === 'quebramar' || r.feitio === 'pier'
    const aqui = () => { const [x, y] = [mesa.ondeClicou?.[0], mesa.ondeClicou?.[1]]; return x === undefined ? G.meioDaLinha(mesa.firme, r.id) : [x, y] }
    return {
      titulo: el('h2', {}, { quebramar: 'Quebra-mar', cais: 'Cais de pedra', pier: 'Píer' }[r.feitio] || (r.area && !r.mao ? 'Rua do bairro' : 'Rua')),
      acoes: [
        !naAgua && botao('Dividir aqui', () => fazer((e) => G.dividirRua(e, r.id, ...aqui()), { gesto: 'rua mudou', naoDeu: 'Clique mais longe da ponta para dividir.', diz: 'Agora são duas ruas.' }), { ic: 'dividir' }),
        !naAgua && botao('Juntar', () => fazer((e) => G.juntarRuas(e, r.id), { gesto: 'rua mudou', naoDeu: 'Nenhuma rua encosta na ponta desta. Puxe a ponta até outra e tente de novo.' }), { ic: 'juntar', desliga: !G.vizinhaDaPonta(mesa.firme, r.id), dica: 'Vira uma rua só com a que encosta na ponta' }),
        !naAgua && botao('Apagar o trecho', () => fazer((e) => G.apagarTrecho(e, r.id, ...aqui()), { gesto: 'apagar' }), { ic: 'trecho', dica: 'De um cruzamento ao outro' }), ...deTodas([ref]),
      ],
      corpo: [regua('Largura', r.largura, { de: 1.2, ate: 8, passo: 0.2, diz: (v) => `${String(v).replace('.', ',')} quadrados` }, (largura) => mudar({ largura }), vivo((largura) => (e) => G.mudarRua(e, r.id, { largura }))), r.feitio !== 'quebramar' && r.feitio !== 'cais' && r.feitio !== 'pier' && escolher('Chão', Object.entries(CHAOS), r.chao, (chao) => mudar({ chao }), { colunas: 3 }),
        !r.feitio && escolher('Ponte sobre a água', NA_AGUA, r.travessia || '', (v) => mudar({ travessia: v || undefined }), { colunas: 2 })],
    }
  }
  function doMuro(m, ref) {
    const mudar = (campos) => fazer((e) => G.mudarMuro(e, m.id, campos), { gesto: 'muro' })
    return {
      titulo: el('h2', {}, 'Muralha'), acoes: [botao(m.fechada ? 'Abrir a volta' : 'Fechar a volta', () => mudar({ fechada: !m.fechada }), { ic: 'circulo', desliga: m.p.length < 3 }), ...deTodas([ref])],
      corpo: [regua('Grossura', m.largura, { de: 1, ate: 4, passo: 0.25, diz: (v) => String(v).replace('.', ',') }, (largura) => mudar({ largura })), regua('Uma torre a cada', m.cadaTorre, { de: 8, ate: 60, passo: 2, diz: (v) => `${v} quadrados` }, (cadaTorre) => mudar({ cadaTorre })), el('p', { class: 'nota' }, 'O portão se abre sozinho onde uma rua atravessa.')],
    }
  }
  function daAgua(f, ref) {
    const mudar = (campos) => fazer((e) => G.mudarAgua(e, f.id, campos), { gesto: 'agua' })
    return {
      titulo: texto('Nome', f.nome || 'Água', (nome) => fazer((e) => ({ estado: { ...e, agua: { ...e.agua, formas: e.agua.formas.map((v) => (v.id === f.id ? { ...v, nome } : v)) } }, refs: [ref] })), 'ficha__nome'), acoes: deTodas([ref]),
      corpo: [f.raio && regua('Largura', f.raio, { de: 1.5, ate: 16, passo: 0.5, diz: (v) => `${String(v * 2).replace('.', ',')} quadrados` }, (raio) => mudar({ raio })), escolher('Margem', [['praia', 'Areia'], ['falesia', 'Pedra'], ['cais', 'Cais']], f.beira, (beira) => mudar({ beira }))],
    }
  }
  function doObjeto(o, ref) {
    const tipo = tipoDaPeca(o.peca)
    const vestir = (campos) => fazer((e) => G.vestirObjeto(e, o.id, () => campos), { gesto: 'objeto' })
    return {
      titulo: el('h2', {}, tipo ? OBJETOS[tipo].nome : NOME_DA_PECA[o.peca.replace(/(Cinza|Azul|Vinho)?\d*$/, '')] || 'Peça'), acoes: [!tipo && botao('Girar', () => girarTudo(), { ic: 'girar' }), ...deTodas([ref])],
      corpo: tipo ? [escolher('Trocar por', Object.entries(OBJETOS).map(([v, t]) => [v, t.nome]), tipo, (v) => vestir({ peca: OBJETOS[v].pecas[o.id % OBJETOS[v].pecas.length] }), { colunas: 2 }), regua('Tamanho', o.tam || 1, { de: 0.5, ate: 2.6, passo: 0.05 }, (tam) => vestir({ tam }))] : null,
    }
  }
  function deVarias() {
    const { escolha } = mesa
    const casas = escolha.filter((r) => r.tipo === 'casa').map((r) => r.id)
    const nas = (campos, diz) => fazer((e) => ({ estado: { ...e, casas: e.casas.map((c) => (casas.includes(c.id) ? { ...c, ...campos, mao: true } : c)) }, refs: escolha }), { gesto: 'casa', diz })
    const conta = [['casa', 'casas'], ['árvore ou peça', 'árvores e peças'], ['rua', 'ruas'], ['muro', 'muros']].map((n, i) => { const q = escolha.filter((r) => r.tipo === ['casa', 'objeto', 'rua', 'muro'][i]).length; return q && `${q} ${n[q === 1 ? 0 : 1]}` }).filter(Boolean).join(', ')
    return {
      titulo: el('h2', {}, `${escolha.length} coisas escolhidas`), acoes: [botao('Girar', () => girarTudo(), { ic: 'girar' }), ...deTodas(escolha)],
      corpo: [el('p', { class: 'nota' }, conta), casas.length > 0 && el('section', { class: 'bloco' }, el('h3', {}, 'Nas casas'), campo('Telhado', el('div', { class: 'cores' }, ['barro', 'vinho', 'ardosia', 'musgo', 'palha'].map((c) => el('button', { type: 'button', 'aria-label': CORES[c].nome, title: CORES[c].nome, estilo: { '--cor': CORES[c].mostra }, onclick: () => nas({ telha: CORES[c].tons[0] }) })))), el('div', { class: 'par' }, botao('Trancar todas', () => nas({ tranca: true }, 'Trancadas.'), { ic: 'tranca' }), botao('Destrancar', () => nas({ tranca: false }), { ic: 'solta' })))],
    }
  }

  return { mostrar, seguir, apagar, girarTudo, copiar, abrir: () => { aberta = true } }
}
const [ESQUERDA, TOPO] = [104, 66]
