// AS DUAS TELAS: o mapa com os pinos. A jogadora só tem os pinos que já achou; o mestre tem todos e vê, num cartão, o que ela está vendo.
import { pintarPino } from '../../../pinos/fonte/arte/pinos.js'
import { noCanvas } from '../../../vendedor/fonte/arte/pena.js'
import { botao, el, ic, repor } from './pecas.js'
import { ESTILOS } from '../estilos/indice.js'
import { estado, estiloDoPino, imagens, pinoAtual } from './estado.js'

const COR_DO_TIPO = { moldura: '#8a6a4a', mapa: '#d59a3a', nevoa: '#6b6f76', caverna: '#8a6a4a', porta: '#a94a40', cidade: '#c9774a', mar: '#4d8a93', floresta: '#55805a', ruina: '#6b6f76', vitral: '#d59a3a', perigo: '#a94a40', maquina: '#6b6f76', sonho: '#7a5b93', lembranca: '#8a4a63' }
const [CAIXA_W, CAIXA_H, ESCALA] = [72, 124, 1.5]
const desenhados = new Map()
function desenhoDoPino(tipo) {
  if (!desenhados.has(tipo)) {
    const c = document.createElement('canvas')
    c.width = CAIXA_W * ESCALA
    c.height = CAIXA_H * ESCALA
    const ctx = c.getContext('2d')
    ctx.setTransform(ESCALA, 0, 0, ESCALA, (CAIXA_W / 2) * ESCALA, 114 * ESCALA)
    noCanvas(ctx, pintarPino({ forma: 'alfinete', material: 'latao', cor: COR_DO_TIPO[tipo], icone: ESTILOS.find((e) => e.apelido === tipo).info.icone, foto: false }))
    desenhados.set(tipo, c.toDataURL())
  }
  return desenhados.get(tipo)
}

export function criarMesa({ canvas, aoChegar, aoFechar, aoPular, aoRepetir, aoEsquecer }) {
  const mapa = () => el('img', { class: 'mapa', src: imagens.mesa, alt: '', draggable: 'false' })
  const pinosDela = el('div', { class: 'pinos' })
  const pinosDele = el('div', { class: 'pinos' })
  const espelho = el('canvas', { class: 'espelho', width: 480, height: 270, 'aria-label': 'O que a jogadora está vendo', role: 'img' })
  const andamento = el('i')
  const dizer = el('p', { class: 'veela__diz' })
  const acoes = el('div', { class: 'linha' })
  const lona = el('div', { class: 'lona' }, canvas)
  const nela = el('div', { class: 'tela__miolo' }, mapa(), pinosDela, lona)
  const jogadora = el('section', { class: 'tela tela--dela', 'aria-label': 'Tela da jogadora' }, el('h2', { texto: 'Tela da jogadora' }), nela)
  const mestre = el('section', { class: 'tela tela--dele', 'aria-label': 'Tela do mestre' }, el('h2', { texto: 'Tela do mestre' }), el('div', { class: 'tela__miolo' }, mapa(), pinosDele, el('div', { class: 'veela' }, el('div', { class: 'veela__vidro' }, espelho, el('span', { class: 'veela__fio' }, andamento)), dizer, acoes)))
  const no = el('div', { class: 'mesa' }, jogadora, mestre)

  const umPino = (p, dele) => el('button', {
    type: 'button', class: 'pino', k: `${dele ? 'dele' : 'dela'}-${p.id}`, 'aria-pressed': String(p.id === estado.atual), 'data-escondido': dele && !estado.vistos.has(p.id),
    estilo: { left: `${p.em[0] * 100}%`, top: `${p.em[1] * 100}%` }, ao: { click: () => aoChegar(p) },
    'aria-label': dele ? `${estado.vistos.has(p.id) ? 'Mostrar de novo' : 'Revelar'}: ${p.nome || 'lugar sem nome'}` : `Ir até ${p.nome || 'lugar sem nome'}`,
  }, el('img', { src: desenhoDoPino(p.tipo), alt: '', width: CAIXA_W, height: CAIXA_H }), el('span', { class: 'pino__nome' }, dele && !estado.vistos.has(p.id) ? ic('cego') : null, p.nome || 'Sem nome'))

  function desenhar(palco) {
    no.dataset.vista = estado.vista
    no.dataset.fase = palco.fase
    repor(pinosDela, estado.pinos.filter((p) => estado.vistos.has(p.id)).map((p) => umPino(p, false)))
    repor(pinosDele, estado.pinos.map((p) => umPino(p, true)))
    const p = pinoAtual()
    const aberto = palco.fase !== 'vazio'
    dizer.textContent = !aberto ? (estado.vistos.size ? 'Ela está no mapa.' : 'Clique num pino para revelar o lugar a ela.') : palco.fase === 'tocando' || palco.fase === 'montando' ? `Ela está vendo ${p.nome || 'o lugar'}: ${estiloDoPino(p).info.nome.toLowerCase()}.` : `Ela está com ${p.nome || 'o lugar'} aberto.`
    repor(acoes,
      palco.fase === 'tocando' ? botao('Pular para ela', 'pula', aoPular, { class: 'gr-bt gr-bt--mini', k: 'pular-dela' }) : null,
      palco.fase === 'repouso' ? botao('Mostrar de novo', 'repete', aoRepetir, { class: 'gr-bt gr-bt--mini', k: 'repetir-dela' }) : null,
      palco.fase === 'repouso' ? botao('Fechar para ela', 'fechar', aoFechar, { class: 'gr-bt gr-bt--mini', k: 'fechar-dela' }) : null,
      palco.fase === 'vazio' && estado.vistos.size ? botao('Esquecer o que ela viu', 'repete', aoEsquecer, { class: 'gr-bt gr-bt--mini', k: 'esquecer' }) : null)
    if (!aberto) { espelho.getContext('2d').clearRect(0, 0, espelho.width, espelho.height); andamento.style.transform = 'scaleX(0)' }
  }
  return {
    no, lona, desenhar,
    /** A cópia sai no mesmo quadro em que a tela dela foi pintada: as duas andam juntas. */
    copiar(palco) {
      if (estado.vista !== 'duas') return
      espelho.getContext('2d').drawImage(canvas, 0, 0, espelho.width, espelho.height)
      andamento.style.transform = `scaleX(${(palco.t / palco.duracaoS).toFixed(3)})`
    },
  }
}
