// O CARTÃO DO MESTRE: um papel que abre do pino, já com o cursor no nome. Diz em frases o que o pino faz e quem vê; o resto mora em Mais escolhas.
import { ICONES } from '../arte/icones.js'
import { INTENCOES } from '../conta/intencoes.js'
import { apagar, duplicar, estiloDe, mudar } from '../conta/mapa.js'
import { estadoDoMestre } from '../conta/quemve.js'
import { fraseDaRegra, oQueFalta } from '../conta/regras.js'
import { acabouGesto, app, avisar, botaoIc, el, escolherImagem, fazer, ic, recado, repor } from './nucleo.js'
import { iconeSvg, miniatura } from './pintura.js'

const juntarE = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`)
/** Quem vê, numa frase. */
export function fraseDeQuem(mundo, p) {
  const nomes = (ids) => juntarE(ids.map((id) => mundo.jogo.pessoas[id].nome))
  const { modo, pessoas, tem } = p.quem
  if (modo === 'mestre') return 'Só você vê.'
  const quem = modo === 'todos' ? 'Todos veem' : modo === 'alguns' ? (pessoas.length ? `Só ${nomes(pessoas)} ${pessoas.length > 1 ? 'veem' : 'vê'}` : 'Ninguém vê: escolha quem') : tem ? `Só quem tem “${tem}” vê` : 'Ninguém vê: escreva o que é preciso ter'
  const quando = !p.escondido ? '' : p.acharA > 0 ? `, depois de passar a ${p.acharA} casa${p.acharA > 1 ? 's' : ''}` : ', quando a frase dele fizer aparecer'
  const tranca = p.tranca ? ` Trancado: pede ${p.tranca.tipo === 'item' ? `“${p.tranca.valor || 'um item'}”` : 'uma palavra'}.` : ''
  const depois = { fica: '', some: ' Some depois de usado.', lembranca: ' Depois vira lembrança.' }[p.depois]
  return `${quem}${quando}.${tranca}${depois}`
}
export function fraseDoEstado(mundo, p) {
  const e = estadoDoMestre(mundo, p)
  const nomes = (ids) => juntarE(ids.map((id) => mundo.jogo.pessoas[id].nome))
  if (e.soMeu) return ''
  const partes = []
  if (e.usado) partes.push('Já foi usado.')
  if (e.vistoPor.length) partes.push(`${nomes(e.vistoPor)} já ${e.vistoPor.length > 1 ? 'abriram' : 'abriu'}.`)
  else if (e.achadoPor.length) partes.push(`${nomes(e.achadoPor)} já ${e.achadoPor.length > 1 ? 'acharam' : 'achou'}.`)
  else partes.push(e.escondido ? 'Ninguém achou ainda.' : 'Ninguém abriu ainda.')
  return partes.join(' ')
}

export function criarCartao({ q, som, aoTerminar }) {
  const no = el('section', { class: 'cartao', role: 'dialog', 'aria-label': 'O pino', hidden: true })
  let mostrado = null
  const pino = () => app.mundo.mapa.pinos[app.aberto]
  const mudarEste = (pedaco, gesto = null, porQue = 'tudo') => fazer(mudar(app.mundo.mapa, [app.aberto], pedaco), gesto ? `${gesto}-${app.aberto}` : null, porQue)
  const porImagem = () => escolherImagem((url) => mudarEste({ imagem: url }))
  const abrirGaveta = (aba) => { app.gaveta = aba; avisar() }

  function copiarEstilo() { app.estilo = { de: app.aberto, estilo: estiloDe(pino()) }; recado('Estilo copiado. Escolha outros pinos e aperte V.'); avisar() }
  function apagarEste() { const { nome } = pino(); som.tocar('tira'); const id = app.aberto; app.aberto = null; app.gaveta = null; fazer(apagar(app.mundo.mapa, [id])); recado(`${nome ? `“${nome}”` : 'O pino'} saiu do mapa. Ctrl+Z traz de volta.`) }
  function duplicarEste() { const p = pino(); const r = duplicar(app.mundo.mapa, p.id, p.cena, p.x + 1.4, p.y + 0.8); app.aberto = r.id; fazer(r.mapa); som.tocar('crava'); q.animar(r.id, 'crava') }

  function miolo() {
    const p = pino()
    const { mapa } = app.mundo
    const i = INTENCOES[p.intencao]
    const frases = p.regras.filter((r) => r.ligada)
    return [
      el('div', { class: 'cartao__topo' },
        el('button', { type: 'button', class: 'cartao__pino', 'aria-label': 'Mudar a aparência', title: 'Mudar a aparência', k: 'pino', ao: { click: () => abrirGaveta('aparencia') } }, miniatura({ ...p, foto: p.naCabeca ? p.imagem : null }, 58)),
        el('div', { class: 'cartao__nomes' },
          el('span', { class: 'cartao__tipo', texto: i.nome }),
          el('input', { class: 'cartao__nome', k: 'nome', value: p.nome, maxlength: 60, placeholder: 'Dê um nome', 'aria-label': 'Nome do pino', autocomplete: 'off', spellcheck: 'false', ao: { input: (e) => mudarEste({ nome: e.target.value }, 'nome', 'texto'), blur: acabouGesto, keydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); aoTerminar(e.ctrlKey) } } } })),
        botaoIc('Fechar (Esc)', 'fechar', () => aoTerminar(false), { class: 'bt-ic bt-ic--tinta', k: 'fechar' })),
      p.imagem ? el('div', { class: 'cartao__foto' }, el('img', { src: p.imagem, alt: '' }), el('div', { class: 'cartao__foto-bts' },
        el('button', { type: 'button', class: 'etiqueta', k: 'na-cabeca', 'aria-pressed': String(p.naCabeca), texto: p.naCabeca ? 'No pino também' : 'Pôr no pino também', ao: { click: () => mudarEste({ naCabeca: !p.naCabeca }) } }),
        el('button', { type: 'button', class: 'etiqueta', k: 'trocar-foto', texto: 'Trocar', ao: { click: porImagem } }), el('button', { type: 'button', class: 'etiqueta', k: 'tirar-foto', texto: 'Tirar', ao: { click: () => mudarEste({ imagem: null, naCabeca: false }) } }))) : null,
      el('textarea', { class: 'cartao__texto', k: 'texto', rows: 2, placeholder: p.intencao === 'nota' ? 'Sua anotação. Só você lê.' : 'O que eles leem quando abre', 'aria-label': 'Texto do pino', value: p.texto, ao: { input: (e) => mudarEste({ texto: e.target.value }, 'texto', 'texto'), blur: acabouGesto } }),
      el('div', { class: 'cartao__frases' },
        el('button', { type: 'button', class: 'leitura', k: 'frases', ao: { click: () => abrirGaveta('acontece') } }, iconeSvg('mao', ICONES), el('span', {}, frases.length ? frases.map((r) => el('span', { class: 'leitura__frase', 'data-falta': Boolean(oQueFalta(r, mapa, p.cena)), texto: oQueFalta(r, mapa, p.cena) ? `${fraseDaRegra(r, mapa, p.cena)} ${oQueFalta(r, mapa, p.cena)}` : fraseDaRegra(r, mapa, p.cena) })) : 'Não faz nada quando tocam. Clique para dar uma frase a ele.')),
        el('button', { type: 'button', class: 'leitura', k: 'quem', ao: { click: () => abrirGaveta('quem') } }, iconeSvg('olho', ICONES), el('span', {}, fraseDeQuem(app.mundo, p), ' ', el('span', { class: 'leitura__estado', texto: fraseDoEstado(app.mundo, p) })))),
      el('div', { class: 'cartao__pe' },
        botaoIc(p.imagem ? 'Trocar a imagem' : 'Pôr uma imagem', 'foto', porImagem, { class: 'bt-ic bt-ic--tinta', k: 'imagem' }),
        p.quem.modo === 'mestre' ? null : botaoIc(p.escondido ? 'Mostrar para eles' : 'Esconder até acharem', p.escondido ? 'olho' : 'cego', () => mudarEste({ escondido: !p.escondido }), { class: 'bt-ic bt-ic--tinta', k: 'esconder', 'aria-pressed': String(p.escondido) }),
        botaoIc('Copiar o estilo (C)', 'pincel', copiarEstilo, { class: 'bt-ic bt-ic--tinta', k: 'estilo' }),
        botaoIc('Fazer outro igual (Ctrl+D)', 'copia', duplicarEste, { class: 'bt-ic bt-ic--tinta', k: 'duplicar' }),
        botaoIc('Apagar (Del)', 'lixo', apagarEste, { class: 'bt-ic bt-ic--tinta', k: 'apagar' }),
        el('span', { class: 'vao' }),
        el('button', { type: 'button', class: 'cartao__mais', k: 'mais', 'aria-expanded': String(app.gaveta !== null), ao: { click: () => abrirGaveta(app.gaveta ? null : 'aparencia') } }, app.gaveta ? 'Menos escolhas' : 'Mais escolhas', ic('baixo'))),
    ]
  }

  const LARGURA_DO_CARTAO = 316
  /** Ao lado do pino, sem sair da tela nem entrar debaixo da gaveta ou da lista. O canto que cresce é o do pino. */
  function colocar() {
    if (no.hidden) return
    const c = q.cabeca(app.aberto)
    if (!c) return
    const [W, H] = q.tamanho
    const alto = no.offsetHeight
    const [de, ate] = [app.gaveta ? 404 : 10, W - (app.lista ? 338 : 10)]
    const cabe = c.x + c.r + 20 + LARGURA_DO_CARTAO <= ate
    const x = Math.max(de, Math.min(ate - LARGURA_DO_CARTAO, cabe ? c.x + c.r + 20 : c.x - c.r - 20 - LARGURA_DO_CARTAO))
    const y = Math.max(10, Math.min(H - alto - 130, c.y - 54))
    no.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
    no.dataset.lado = cabe ? 'direita' : 'esquerda'
    no.style.setProperty('--bico', `${Math.max(20, Math.min(alto - 20, c.y - y))}px`)
    no.style.setProperty('--origem', `${cabe ? -20 : LARGURA_DO_CARTAO + 20}px ${Math.round(c.y - y)}px`)
  }
  function desenhar(porQue) {
    const ver = app.tela === 'mestre' && app.aberto !== null && pino()
    if (!ver) { no.hidden = true; mostrado = null; return }
    const abriu = mostrado !== app.aberto
    if (!abriu && porQue === 'texto' && no.contains(document.activeElement)) { colocar(); return }
    mostrado = app.aberto
    repor(no, el('div', { class: 'cartao__papel', 'data-abre': abriu && !app.calmo }, miolo()))
    no.hidden = false
    colocar()
  }
  return { no, desenhar, colocar, copiarEstilo, apagarEste, duplicarEste, focarNome() { const n = no.querySelector('.cartao__nome'); n?.focus({ preventScroll: true }); n?.select() } }
}
