// A PÁGINA: liga o palco, a bandeja, o cartão e a mesa das duas telas.
import { criarBandeja } from './bandeja.js'
import { criarCartao } from './cartao.js'
import { criarMesa } from './mesa.js'
import { criarPalco } from './palco.js'
import { botao, el, ic, repor, seg } from './pecas.js'
import { abrirFoto, avisar, estado, estiloDoPino, fotoDo, opcoesDe, ouvir, pinoAtual } from './estado.js'
import { prepararSom } from '../som/tocar.js'
import { ESTILOS_DO_PROGRAMA } from '../criar.js'

const ESPERA_DA_LETRA_MS = 260
const canvas = el('canvas', { class: 'palco__tela', role: 'img' })
const palco = criarPalco(canvas, { aoQuadro: (p) => mesa.copiar(p), aoMudar: () => { desenharFaixa(); mesa.desenhar(palco) } })
const bandeja = criarBandeja(palco)
const cartao = criarCartao({ aoTrazerFoto: trazerFoto })
const mesa = criarMesa({ canvas, aoChegar: chegar, aoFechar: fechar, aoPular: () => palco.pular(), aoRepetir: () => mostrar(), aoEsquecer: () => { estado.vistos.clear(); avisar('visto') } })

const topo = el('header', { class: 'topo' })
const faixa = el('div', { class: 'faixa' })
const recadoNo = el('div', { class: 'recado', role: 'status' })
mesa.lona.append(faixa)
document.body.append(topo, el('main', { class: 'corpo' }, el('div', { class: 'centro' }, mesa.no, bandeja.no), cartao.no), recadoNo)

/** Mostra o lugar escolhido. `curta`: a versão de um segundo. `parado`: já no repouso, sem tocar. */
async function mostrar({ curta = false, parado = false, em = null } = {}) {
  const p = pinoAtual()
  const imagem = await fotoDo(p)
  canvas.setAttribute('aria-label', `${p.nome || 'Lugar sem nome'}${p.linha ? `, ${p.linha}` : ''}`)
  if (!parado && em === null) estado.vistos.add(p.id)
  try { await palco.mostrar({ estilo: estiloDoPino(p), imagem, opcoes: opcoesDe(p, { curta }), tocar: !parado && em === null, em }) } catch (erro) { console.error(erro); recado('A placa de vídeo recusou esta animação. Escolha outra na bandeja.', 'ruim') }
}
/** Alguém chegou no pino. Na primeira vez toca inteira; depois, do jeito que o mestre escolheu para quem já viu. */
function chegar(p) {
  const jaViu = estado.vistos.has(p.id)
  estado.atual = p.id
  estado.vistos.add(p.id)
  avisar('pino')
  mostrar({ curta: jaViu && p.volta === 'curta', parado: jaViu && p.volta === 'parada' })
}
function fechar() { palco.fechar() }

// ---------------------------------------------------------------- a faixa por cima do palco e o topo
function desenharFaixa() {
  if (!faixa) return
  const tocando = palco.fase === 'tocando'
  repor(faixa,
    palco.fase === 'capa' ? botao('Mostrar o lugar', 'tocar', () => mostrar(), { class: 'gr-bt gr-bt--primario gr-bt--grande', k: 'mostrar' }) : null,
    tocando ? botao('Pular', 'pula', () => palco.pular(), { class: 'gr-bt gr-bt--vidro', k: 'pular' }) : null,
    palco.fase === 'repouso' ? [botao('Mostrar de novo', 'repete', () => mostrar(), { class: 'gr-bt gr-bt--vidro', k: 'repetir' }), botao('Versão de 1 s', 'tocar', () => mostrar({ curta: true }), { class: 'gr-bt gr-bt--vidro', k: 'curta' }), estado.vista === 'duas' ? botao('Voltar ao mapa', 'mapa', fechar, { class: 'gr-bt gr-bt--vidro', k: 'fechar' }) : null] : null)
  faixa.dataset.fase = palco.fase
}
function desenharTopo() {
  repor(topo,
    el('h1', { texto: 'Animações de lugar' }),
    el('label', { class: 'topo__pino' }, el('span', { class: 'so-leitor', texto: 'Pino' }), el('select', { class: 'gr-texto', k: 'pino', value: estado.atual, ao: { change: (e) => { estado.atual = e.target.value; avisar('pino'); if (estado.vista === 'palco') mostrar({ em: capa() }); else fechar() } } }, estado.pinos.map((p) => el('option', { value: p.id, texto: p.nome || 'Sem nome' })))),
    seg('Vista', [['palco', ic('uma'), 'Só o palco'], ['duas', ic('duas'), 'Jogadora e mestre']], estado.vista, (v) => { estado.vista = v; if (v === 'duas') palco.fechar(); avisar('tela'); if (v === 'palco') mostrar({ em: capa() }) }),
    el('span', { class: 'vao' }),
    el('span', { class: 'topo__teclas' }, el('kbd', { texto: 'Espaço' }), ' mostra, ', el('kbd', { texto: 'Esc' }), ' pula'),
    botao(estado.som ? 'Com som' : 'Sem som', estado.som ? 'som' : 'mudo', () => { estado.som = !estado.som; avisar('tela') }, { 'aria-pressed': String(estado.som), k: 'som-do-topo' }),
    botao('Tela cheia', 'cheia', () => mesa.lona.requestFullscreen?.(), { k: 'cheia' }))
}
const capa = () => { const e = estiloDoPino(pinoAtual()); return e.info.forte * (pinoAtual().duracaoS ?? e.info.duracaoS) }
let sumir = 0
function recado(texto, tom = 'bom') { recadoNo.textContent = texto; recadoNo.dataset.tom = tom; recadoNo.dataset.visivel = 'true'; clearTimeout(sumir); sumir = setTimeout(() => { recadoNo.dataset.visivel = 'false' }, 3200) }

// ---------------------------------------------------------------- a imagem do mestre
async function trazerFoto(arquivo) {
  if (!arquivo?.type.startsWith('image/')) { recado('Isto não é uma imagem. Use PNG, JPG ou WebP.', 'ruim'); return }
  try {
    const foto = await abrirFoto(URL.createObjectURL(arquivo))
    await foto.decode?.()
    pinoAtual().foto = foto
    recado('Imagem no lugar. Ela fica só nesta página.')
    avisar('cena')
  } catch { recado('Esta imagem não abriu. Tente salvar de novo em PNG ou JPG.', 'ruim') }
}
let dentro = 0
addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { dentro++; document.body.dataset.solta = 'true' } })
addEventListener('dragleave', () => { dentro = Math.max(0, dentro - 1); if (!dentro) delete document.body.dataset.solta })
addEventListener('dragover', (e) => e.preventDefault())
addEventListener('drop', (e) => { e.preventDefault(); dentro = 0; delete document.body.dataset.solta; if (e.dataTransfer.files[0]) trazerFoto(e.dataTransfer.files[0]) })

// ---------------------------------------------------------------- mão e teclado
mesa.lona.addEventListener('click', (e) => { if (!e.target.closest('button')) palco.pular() })
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && palco.fase === 'tocando') { palco.pular(); return }
  if (e.key !== ' ' || e.repeat || e.target.closest?.('input, select, textarea, button')) return
  e.preventDefault()
  if (palco.fase === 'tocando') palco.pular()
  else if (palco.fase !== 'vazio') mostrar()
})

let esperaDaLetra = 0
ouvir((porQue) => {
  if (porQue === 'letra') {
    clearTimeout(esperaDaLetra)
    esperaDaLetra = setTimeout(() => { desenharTopo(); mesa.desenhar(palco); if (palco.fase !== 'vazio') mostrar({ parado: true }) }, ESPERA_DA_LETRA_MS)
    return
  }
  desenharTopo()
  bandeja.marcar()
  cartao.desenhar()
  mesa.desenhar(palco)
  if (porQue === 'cena' && (estado.vista === 'palco' || palco.fase !== 'vazio')) mostrar()
  if (porQue === 'cena' || porQue === 'pino') { bandeja.pintarMiniaturas(); prepararSom(estiloDoPino(pinoAtual()), opcoesDe(pinoAtual())) }
})
let folgaDoTamanho = 0
new ResizeObserver(() => { clearTimeout(folgaDoTamanho); folgaDoTamanho = setTimeout(() => palco.ajustar(), 120) }).observe(canvas)

desenharTopo()
bandeja.marcar()
cartao.desenhar()
mesa.desenhar(palco)
// O primeiro som é escrito antes da capa: assim o primeiro toque não divide o tempo com ele.
prepararSom(estiloDoPino(pinoAtual()), opcoesDe(pinoAtual())).catch(console.error).then(() => mostrar({ em: capa() })).then(() => bandeja.pintarMiniaturas())
/** Para o passeio de prova e para quem for levar ao programa. */
window.lugares = { palco, estado, mostrar, avisar, estilos: ESTILOS_DO_PROGRAMA }
