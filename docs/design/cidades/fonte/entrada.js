/** A ENTRADA da página: abre as imagens embutidas, liga as peças umas nas outras e cuida do teclado. */
import { comFolego, criarAzulejos } from './azulejos.js'
import { criarJogadora } from './jogadora.js'
import { criarMesa } from './mesa.js'
import { criarPainel } from './painel.js'
import { abrirPonte } from './ponteDaConta.js'
import { criarTela } from './tela.js'

const SEMENTE_DA_ABERTURA = 4
const $ = (id) => document.getElementById(id)

/** Cada imagem embutida vira bytes: é o que o pintor entende. São cem delas, em pedaços, para a página não travar ao abrir. */
async function abrirImagens(lista) {
  const chegando = lista.map(async ({ url, ...resto }) => {
    const img = new Image()
    img.src = url
    await img.decode()
    return { img, resto }
  })
  const abertas = []
  const respirar = comFolego()
  for (const vem of chegando) {
    const { img, resto } = await vem
    const ctx = new OffscreenCanvas(resto.w, resto.h).getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    abertas.push({ ...resto, pixels: ctx.getImageData(0, 0, resto.w, resto.h).data })
    await respirar()
  }
  return abertas
}

async function abrir() {
  const { plantas, objetos, ladrilhos } = JSON.parse($('pecas').textContent)
  const pecas = { plantas, objetos: await abrirImagens(objetos), ladrilhos: await abrirImagens(ladrilhos) }

  let tela = null
  let marcada = 0
  const azulejos = criarAzulejos({ pecas, codigoDoMotor: $('motor').textContent, aoMudar: () => tela && tela.pedir() })
  await azulejos.aprontar()
  const conta = abrirPonte({ codigo: $('conta').textContent, portasDosPintores: azulejos.portas(), aoPintorDaPagina: azulejos.paraODaPagina })
  const mesa = criarMesa(await conta.comecar('murada', SEMENTE_DA_ABERTURA), conta)
  const jogadora = criarJogadora({
    conta,
    novaVersao: azulejos.novaVersao,
    aoVer(mapa, { caixas, agua, moinhos, tempestade }, versao) {
      azulejos.trocarCena(mapa, caixas, null, versao)
      tela.trocarAgua(agua)
      tela.trocarMoinhos(moinhos)
      tela.trocarTempestade(tempestade)
    },
    aoMudar: () => tela.pedir(),
    dizer: dizerParaEla,
  })
  const painel = criarPainel({ mesa, verComo })
  tela = criarTela({ canvas: $('mapa'), mesa, conta, azulejos, jogadora, objetos: pecas.objetos, aoRiscar: painel.aoRiscar, aoMostrar: painel.acertar })
  tela.trocarCidade(null)

  mesa.escutar((oQue, efeito) => {
    if (oQue === 'cidade') {
      clearTimeout(marcada)
      marcada = setTimeout(() => tela.trocarCidade(efeito), 0)
    }
    if (oQue === 'ferramenta') tela.largarTraco()
    if (oQue === 'recado') tela.largarIlhaSolta()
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
    balao.textContent = texto
    balao.classList.add('visivel')
    clearTimeout(balao.some)
    balao.some = setTimeout(() => balao.classList.remove('visivel'), 1600)
  }

  function aoTeclar(e) {
    const ela = document.body.classList.contains('e-a-jogadora')
    const noCampo = e.target instanceof HTMLInputElement
    // Escrevendo, toda tecla é do campo: nem o número pega ferramenta, nem o Ctrl+Z desfaz a cidade.
    if (noCampo && e.target.type === 'text') {
      if (e.key === 'Escape') e.target.blur()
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
    if (!ela && /^[1-9]$/.test(e.key)) painel.ferramentaNumero(Number(e.key))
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
