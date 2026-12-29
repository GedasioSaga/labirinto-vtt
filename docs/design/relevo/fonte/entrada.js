/** A ENTRADA da página: abre as imagens embutidas, liga as peças umas nas outras e cuida do teclado. */
import { criarAzulejos } from './azulejos.js'
import { criarJogadora } from './jogadora.js'
import { criarMesa } from './mesa.js'
import { criarPainel } from './painel.js'
import { criarTela } from './tela.js'

/** A primeira cena que ele vê: vista de cima, a mais parecida com os mapas que ele já faz. */
const CENA_DA_ABERTURA = 'penhascos'
const $ = (id) => document.getElementById(id)

/** Cada imagem embutida vira bytes: é o que o pintor entende. */
async function abrirImagem({ url, ...resto }) {
  const img = new Image()
  img.src = url
  await img.decode()
  const ctx = new OffscreenCanvas(resto.w, resto.h).getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  return { ...resto, pixels: ctx.getImageData(0, 0, resto.w, resto.h).data }
}

async function abrir() {
  const { objetos, ladrilhos } = JSON.parse($('pecas').textContent)
  const pecas = { objetos: await Promise.all(objetos.map(abrirImagem)), ladrilhos: await Promise.all(ladrilhos.map(abrirImagem)) }

  const mesa = criarMesa(CENA_DA_ABERTURA)
  let tela = null
  let marcada = 0
  const azulejos = criarAzulejos({ pecas, codigoDoMotor: $('motor').textContent, aoMudar: () => tela && tela.pedir() })
  const jogadora = criarJogadora({
    aoVer: azulejos.trocarCena,
    aoMudar: () => tela.pedir(),
    dizer: dizerParaEla,
  })
  const painel = criarPainel({ mesa, verComo })
  tela = criarTela({ canvas: $('mapa'), mesa, azulejos, jogadora, aoRiscar: painel.aoRiscar, aoQueda: (texto) => { $('queda').textContent = texto } })
  azulejos.trocarVista(mesa.olhar.vista)
  tela.novoMapa()

  // A conta do gesto e a cena nova ficam em tarefas separadas: juntas seguravam um quadro inteiro.
  mesa.escutar((oQue, efeito) => {
    if (oQue === 'relevo') {
      clearTimeout(marcada)
      marcada = setTimeout(() => tela.trocarRelevo(efeito), 0)
    }
    if (oQue === 'mapa') {
      jogadora.esquecer()
      tela.novoMapa()
    }
    if (oQue === 'olhar') tela.trocarJeito()
    if (oQue === 'ferramenta') tela.largarTraco()
    tela.pedir()
  })

  $('inteira').addEventListener('click', () => tela.inteira())
  $('mais').addEventListener('click', () => tela.zoom(1.5))
  $('menos').addEventListener('click', () => tela.zoom(1 / 1.5))
  $('voltar').addEventListener('click', () => verComo(false))
  document.addEventListener('keydown', aoTeclar)
  document.addEventListener('keyup', (e) => tela.soltarTecla(e))
  document.body.dataset.pronto = 'sim'

  function verComo(ela) {
    mesa.fecharEnsaio()
    document.body.classList.toggle('e-a-jogadora', ela)
    $('jogadora').setAttribute('aria-checked', String(ela))
    for (const id of ['lado', 'ferramentas']) $(id).inert = ela
    // O mapa muda de tamanho quando o painel some; a câmera entra com o tamanho novo.
    requestAnimationFrame(() => tela.verComo(ela ? 'jogadora' : 'mestre'))
    $('mapa').focus({ preventScroll: true })
  }

  function dizerParaEla(texto) {
    const balao = $('balao')
    balao.textContent = texto
    balao.classList.add('visivel')
    clearTimeout(balao.some)
    balao.some = setTimeout(() => balao.classList.remove('visivel'), 1600)
  }

  function aoTeclar(e) {
    const ela = document.body.classList.contains('e-a-jogadora')
    const noCampo = e.target instanceof HTMLInputElement
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const chave = e.key.toLowerCase()
      if (chave !== 'z' && chave !== 'y') return
      e.preventDefault()
      if (ela) return
      if (chave === 'y' || e.shiftKey) mesa.refazer()
      else if (!tela.largarTraco()) mesa.desfazer()
      return
    }
    if (e.key === 'Alt') {
      // Sem isto o Windows leva o foco para o menu do navegador quando ele solta o Alt.
      e.preventDefault()
      tela.tecla(e)
      return
    }
    if (e.altKey) return
    if (e.key === 'Escape') {
      if (ela) verComo(false)
      else if (!tela.largarTraco()) mesa.escolher(null)
      return
    }
    if (!ela && /^[1-8]$/.test(e.key)) painel.ferramentaNumero(Number(e.key))
    else if (!noCampo && e.key.toLowerCase() === 'v') painel.outroJeito()
    else if (!ela && !noCampo && e.key.toLowerCase() === 'f') tela.virar()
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
