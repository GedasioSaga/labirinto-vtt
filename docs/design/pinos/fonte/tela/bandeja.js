// A BANDEJA DE PINOS: a tira de couro embaixo do mapa, com os pinos já fincados nela. Clica (ou aperta a tecla), e ele vai para a ponta do mouse;
// ou arrasta direto para o mapa. O buraco fica no lugar enquanto o pino está na mão.
import { ITENS } from '../../../vendedor/fonte/conta/catalogo.js'
import { pintarItem } from '../../../vendedor/fonte/arte/itens.js'
import { noCanvas } from '../../../vendedor/fonte/arte/pena.js'
import { IDS_DE_INTENCAO, INTENCOES, nomeCurto } from '../conta/intencoes.js'
import { favoritar, moldeDe, tirarMeu } from '../conta/mapa.js'
import { novaRegra, novoFazer } from '../conta/regras.js'
import { app, botaoIc, el, fazer, ic, repor } from './nucleo.js'
import { miniatura } from './pintura.js'

const DO_ACERVO = ['espadaCurta', 'escudo', 'elmo', 'machado', 'picareta', 'ferradura', 'panela', 'martelo']
const ARRASTO = 6
let desenhados = null
/** As coisas do Acervo de mentira, pintadas uma vez só, quando a prateleira abre. */
function acervo() {
  desenhados ??= DO_ACERVO.map((id) => { const c = el('canvas', { width: 200, height: 208 }); const ctx = c.getContext('2d'); ctx.scale(2, 2); noCanvas(ctx, pintarItem(id)); return { id, nome: ITENS[id].nome, imagem: c.toDataURL('image/webp', 0.9) } })
  return desenhados
}
/** O pino que nasce de uma coisa do Acervo: já tem o nome, a foto e a frase de dar o item. */
export const extraDoItem = (i) => ({ nome: i.nome, imagem: i.imagem, naCabeca: true, forma: 'papel', material: 'latao', regras: [novaRegra('clicar', [novoFazer('cartao'), { ...novoFazer('som'), som: 'moeda' }, { ...novoFazer('item'), item: i.nome }], { uma: true })] })

export function criarBandeja({ q, pegar, soltarNoMapa }) {
  const dica = el('p', { class: 'bandeja__dica', 'aria-live': 'polite' })
  const couro = el('div', { class: 'bandeja__couro' })
  const prateleira = el('div', { class: 'prateleira', hidden: true, role: 'dialog', 'aria-label': 'Do Acervo' })
  const no = el('div', { class: 'bandeja' }, prateleira, dica, couro)
  let [chave, sobre] = ['', null]

  /** Apertou e puxou: o pino sai da bandeja na ponta do mouse e finca onde soltar. Só apertou: fica na mão até clicar no mapa. */
  function agarrar(e, qual, extra = null) {
    if (e.button !== 0) return
    const alvo = e.currentTarget
    const [x0, y0] = [e.clientX, e.clientY]
    let puxou = false
    const quadro = q.canvas.getBoundingClientRect()
    const mexe = (m) => {
      if (!puxou && Math.hypot(m.clientX - x0, m.clientY - y0) < ARRASTO) return
      if (!puxou) { puxou = true; prateleira.hidden = true; pegar(qual, { extra, puxando: true }) }
      q.levarRato(m.clientX - quadro.left, m.clientY - quadro.top)
    }
    const larga = (m) => {
      removeEventListener('pointermove', mexe); removeEventListener('pointerup', larga); removeEventListener('pointercancel', larga)
      if (!puxou) return
      // Soltar em cima do próprio botão ainda conta como clique: este não vale.
      const engole = (c) => c.stopImmediatePropagation()
      alvo.addEventListener('click', engole, true)
      setTimeout(() => alvo.removeEventListener('click', engole, true), 0)
      const noCouro = couro.getBoundingClientRect()
      if (m.type === 'pointercancel' || (m.clientY > noCouro.top && m.clientX > noCouro.left && m.clientX < noCouro.right)) pegar(null)
      else soltarNoMapa(...q.mundo(m.clientX - quadro.left, m.clientY - quadro.top))
    }
    addEventListener('pointermove', mexe); addEventListener('pointerup', larga); addEventListener('pointercancel', larga)
  }
  function furo(qual, nome, tecla, molde, dicaDele, acao) {
    const naMao = app.mao?.qual === qual
    return el('div', { class: 'furo', 'data-na-mao': naMao },
      el('button', { type: 'button', class: 'furo__bt', k: `pega-${qual}`, 'aria-pressed': String(naMao), 'aria-label': `${nome}${tecla ? `, tecla ${tecla}` : ''}`, ao: { pointerdown: (e) => agarrar(e, qual), click: () => pegar(naMao ? null : qual), pointerenter: () => { sobre = dicaDele; falar() }, pointerleave: () => { sobre = null; falar() }, focus: () => { sobre = dicaDele; falar() }, blur: () => { sobre = null; falar() } } },
        el('span', { class: 'furo__buraco' }), miniatura(molde, 56, 1, 'mini furo__pino'), el('span', { class: 'furo__nome', texto: nome }), tecla ? el('kbd', { texto: tecla }) : null),
      acao)
  }
  function daIntencao(id) {
    const i = INTENCOES[id]
    const favorito = app.mundo.mapa.favoritos.includes(id)
    return furo(id, nomeCurto(id), i.tecla, i, i.dica, botaoIc(favorito ? 'Tirar dos favoritos' : 'Pôr nos favoritos', 'estrela', () => fazer(favoritar(app.mundo.mapa, id)), { class: 'furo__estrela', k: `estrela-${id}`, 'aria-pressed': String(favorito) }))
  }
  function falar() {
    const { mao, sel } = app
    const texto = app.ligando ? 'Clique nos pinos na ordem do caminho. Clicar de novo num pino tira ele do fio. Esc termina.'
      : mao ? (mao.serie ? 'Um atrás do outro: cada clique crava mais um. Esc larga.' : 'Clique no mapa para cravar. Com Shift, crava vários seguidos. Esc larga.')
        : sel.size > 1 ? '' : sobre ?? (app.mundo.mapa.ultimo || app.aberto ? '' : 'Pegue um pino e clique no mapa. As teclas de 1 a 9 também pegam.')
    dica.textContent = texto
    dica.dataset.visivel = String(texto !== '')
  }
  function abrirPrateleira() {
    if (!prateleira.hidden) { prateleira.hidden = true; return }
    repor(prateleira, el('p', { class: 'prateleira__nome', texto: 'Arraste para o mapa: vira um pino que dá o item.' }), el('div', { class: 'prateleira__coisas' }, acervo().map((i) => el('button', { type: 'button', class: 'coisa', title: i.nome, ao: { pointerdown: (e) => agarrar(e, 'tesouro', extraDoItem(i)), click: () => { prateleira.hidden = true; pegar('tesouro', { extra: extraDoItem(i) }) } } }, el('img', { src: i.imagem, alt: '', draggable: 'false' }), el('span', { texto: i.nome })))))
    prateleira.hidden = false
    prateleira.querySelector('button').focus()
  }
  function desenhar() {
    no.hidden = app.tela !== 'mestre'
    falar()
    const { mapa } = app.mundo
    const nova = JSON.stringify([mapa.favoritos, mapa.meus.map((m) => [m.id, m.nome]), app.mao?.qual, Boolean(app.mao?.extra), mapa.ultimo])
    if (nova === chave) return
    chave = nova
    const fora = IDS_DE_INTENCAO.filter((id) => !mapa.favoritos.includes(id))
    const { ultimo } = mapa
    const nomeDoUltimo = ultimo ? (INTENCOES[ultimo] ? nomeCurto(ultimo) : mapa.meus.find((m) => `meu:${m.id}` === ultimo)?.nome) : null
    repor(couro,
      mapa.favoritos.length ? [el('div', { class: 'bandeja__grupo' }, mapa.favoritos.filter((id) => INTENCOES[id]).map(daIntencao)), el('span', { class: 'costura' })] : null,
      el('div', { class: 'bandeja__grupo' }, fora.map(daIntencao)),
      mapa.meus.length ? [el('span', { class: 'costura' }), el('div', { class: 'bandeja__grupo' }, mapa.meus.map((m, i) => furo(`meu:${m.id}`, m.nome, i < 9 ? `⇧${i + 1}` : '', m.molde, `Seu pino “${m.nome}”.`, botaoIc('Tirar da bandeja', 'fechar', () => fazer(tirarMeu(app.mundo.mapa, m.id)), { class: 'furo__estrela', k: `tira-${m.id}` }))))] : null,
      el('span', { class: 'costura' }),
      el('div', { class: 'bandeja__lados' },
        el('button', { type: 'button', class: 'lado', k: 'repetir', disabled: !nomeDoUltimo, ao: { click: () => pegar(ultimo) } }, nomeDoUltimo ? miniatura(moldeDe(mapa, ultimo), 24, 0) : ic('repete'), el('span', { texto: 'Repetir' }), el('kbd', { texto: 'R' })),
        el('button', { type: 'button', class: 'lado', k: 'acervo', ao: { click: abrirPrateleira } }, ic('bolsa'), el('span', { texto: 'Do Acervo' }))))
  }
  addEventListener('pointerdown', (e) => { if (!prateleira.hidden && !prateleira.contains(e.target) && !e.target.closest('[data-k="acervo"]')) prateleira.hidden = true })
  return { no, desenhar, falar, fecharPrateleira() { const aberta = !prateleira.hidden; prateleira.hidden = true; return aberta } }
}
