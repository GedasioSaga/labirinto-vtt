/** A ENTRADA da página: abre as imagens embutidas, liga as peças umas nas outras e cuida do teclado. */
import { criarAzulejos } from './azulejos.js'
import { cavernaPronta } from './cavernaPronta.js'
import { criarJogadora } from './jogadora.js'
import { criarMesa } from './mesa.js'
import { criarPainel } from './painel.js'
import { criarTela } from './tela.js'

/** A caverna em que a página abre: escolhida a olho, com ponte, patamar e luz à vista. */
const ABERTURA = ['abismo', 3]
/** Quanto tempo seguido a página trabalha ao abrir as imagens, antes de respirar. */
const FATIA = 24
const $ = (id) => document.getElementById(id)
const respirar = () => new Promise((pronto) => { setTimeout(pronto, 0) })

/** Cada imagem embutida vira bytes: é o que o pintor entende. */
async function abrirImagem({ url, ...resto }) {
  const img = new Image()
  img.src = url
  await img.decode()
  const ctx = new OffscreenCanvas(resto.w, resto.h).getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  return { ...resto, pixels: ctx.getImageData(0, 0, resto.w, resto.h).data }
}

/** Uma por vez, em fatias: todas juntas seguravam a página por mais de um décimo de segundo. */
async function abrirImagens(lista) {
  const prontas = []
  let desde = performance.now()
  for (const o of lista) {
    prontas.push(await abrirImagem(o))
    if (performance.now() - desde < FATIA) continue
    await respirar()
    desde = performance.now()
  }
  return prontas
}

async function abrir() {
  const { objetos, ladrilhos, amostras } = JSON.parse($('pecas').textContent)
  const pecas = { objetos: await abrirImagens(objetos), ladrilhos: await abrirImagens(ladrilhos) }

  const mesa = criarMesa(cavernaPronta(...ABERTURA))
  await respirar()
  let tela = null
  let marcada = 0
  const azulejos = criarAzulejos({ pecas, codigoDoMotor: $('motor').textContent, aoMudar: () => tela && tela.pedir() })
  const jogadora = criarJogadora({ azulejos, aoMudar: () => tela.pedir(), dizer: dizerParaEla })
  const painel = criarPainel({ mesa, verComo, amostras })
  tela = criarTela({ canvas: $('mapa'), mesa, azulejos, jogadora, aoRiscar: painel.aoRiscar })
  tela.trocarCaverna(null)

  // A conta do gesto e a cena nova ficam em tarefas separadas: juntas seguravam um quadro inteiro.
  mesa.escutar((oQue, efeito) => {
    if (oQue === 'caverna') {
      clearTimeout(marcada)
      marcada = setTimeout(() => tela.trocarCaverna(efeito), 0)
    }
    if (oQue === 'ferramenta') tela.largarTraco()
    tela.pedir()
  })

  $('inteira').addEventListener('click', () => tela.inteira())
  $('mais').addEventListener('click', () => tela.zoom(1.5))
  $('menos').addEventListener('click', () => tela.zoom(1 / 1.5))
  $('voltar').addEventListener('click', () => verComo(false))
  document.addEventListener('keydown', aoTeclar)
  document.addEventListener('keyup', (e) => {
    if (e.key === 'Alt') tela.segurarAlt(false)
    tela.soltarTecla(e)
  })
  document.body.dataset.pronto = 'sim'

  function verComo(ela) {
    mesa.pararAObra()
    document.body.classList.toggle('e-a-jogadora', ela)
    $('jogadora').setAttribute('aria-checked', String(ela))
    for (const id of ['lado', 'ferramentas']) $(id).inert = ela
    // O mapa muda de tamanho quando o painel some; a câmera entra com o tamanho novo.
    requestAnimationFrame(() => tela.verComo(ela ? 'jogadora' : 'mestre'))
    $('mapa').focus({ preventScroll: true })
  }

  function dizerParaEla(texto) {
    const balao = $('balao')
    if (balao.textContent !== texto) balao.textContent = texto
    balao.classList.add('visivel')
    clearTimeout(balao.some)
    balao.some = setTimeout(() => balao.classList.remove('visivel'), 1600)
  }

  function aoTeclar(e) {
    const ela = document.body.classList.contains('e-a-jogadora')
    const noCampo = e.target instanceof HTMLInputElement
    if (e.key === 'Alt') {
      // Sem isto o Alt sozinho leva o foco para o menu do navegador.
      e.preventDefault()
      tela.segurarAlt(true)
      return
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const chave = e.key.toLowerCase()
      if (chave !== 'z' && chave !== 'y') return
      e.preventDefault()
      if (ela) return
      if (chave === 'y' || e.shiftKey) mesa.refazer()
      else if (!tela.largarTraco()) mesa.desfazer()
      return
    }
    if (e.altKey) return
    if (e.key === 'Escape') {
      if (ela) verComo(false)
      else if (!tela.largarTraco()) mesa.escolher(null)
      return
    }
    if (!ela && /^[1-9lx]$/i.test(e.key)) painel.ferramentaDaTecla(e.key)
    else if (!ela && (e.key === '[' || e.key === ']')) painel.mudarPincel(e.key === '[' ? -0.5 : 0.5)
    else if (!ela && e.key === 'Delete' && mesa.escolhido) mesa.apagar(mesa.escolhido)
    else if (e.key === '+' || e.key === '=') tela.zoom(1.5)
    else if (e.key === '-') tela.zoom(1 / 1.5)
    else if (e.key === '0') tela.inteira()
    // Espaço e setas são do botão ou do controle que está em foco; no resto da página, são do mapa.
    else if (!noCampo && !(e.target instanceof HTMLButtonElement) && tela.tecla(e)) e.preventDefault()
  }
}

abrir().catch((erro) => {
  $('recado').textContent = `A página não abriu: ${erro.message}. Tente no Chrome ou no Edge atualizado.`
  $('recado').dataset.tom = 'ruim'
})
