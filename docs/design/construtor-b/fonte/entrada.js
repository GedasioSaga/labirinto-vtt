/** A ENTRADA: abre as imagens embutidas, liga as peças umas nas outras e cuida do teclado e do tempo. */
import { lembrarCampo } from '../../cidades/fonte/agua.js'
import { comFolego, criarAzulejos } from '../../cidades/fonte/azulejos.js'
import { criarDesafios } from './desafios.js'
import { criarFicha } from './ficha.js'
import { caixaDaCoisa, colar, copiar } from './gestos.js'
import { juntarCaixas } from './geometria.js'
import { icone } from './icones.js'
import { criarMesa } from './mesa.js'
import { TECLA_DO_PINCEL, criarPainel } from './painel.js'
import { fazerPasseio } from './passeio.js'
import { ABERTURA, CONHECIDOS, passosDaCidade } from './terreno.js'
import { criarTela } from './tela.js'
import { fazerVista } from './vistas.js'

const $ = (id) => document.getElementById(id)
/** Quanto do quadro a conta da gente na rua pode tomar, em ms, e quanto ela espera depois do último gesto. */
const [FATIA_DO_PASSEIO, ESPERA_DO_PASSEIO] = [5, 450]
const HORAS_POR_SEGUNDO = 0.32
const RECADO_DURA = 4200
/** Quantos passos da cidade pronta a página ensaia ao abrir. */
const ENSAIO = 4

async function abrirImagens(lista) {
  const chegando = lista.map(async ({ url, ...resto }) => { const img = new Image(); img.src = url; await img.decode(); return { img, resto } })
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

/** O obreiro faz o terreno e a cidade grande fora da página. */
function abrirObreiro() {
  const w = new Worker(URL.createObjectURL(new Blob([$('obreiro').textContent], { type: 'text/javascript' })))
  const esperam = new Map()
  w.onmessage = ({ data }) => { const [ok, ruim] = esperam.get(data.pedido); esperam.delete(data.pedido); if (data.erro) ruim(new Error(data.erro)); else { lembrarCampo(data.estado, data.campo); ok(data.estado) } }
  return (grande) => new Promise((ok, ruim) => { const pedido = esperam.size + Math.random(); esperam.set(pedido, [ok, ruim]); w.postMessage({ pedido, grande }) })
}

async function abrir() {
  const pedirTerreno = abrirObreiro()
  const terreno = pedirTerreno(false)
  const { plantas, objetos, ladrilhos } = JSON.parse($('pecas').textContent)
  const pecas = { plantas, objetos: await abrirImagens(objetos), ladrilhos: await abrirImagens(ladrilhos) }
  const mesa = criarMesa()
  let tela = null
  const azulejos = criarAzulejos({ pecas, codigoDoMotor: $('motor').textContent, aoMudar: () => tela?.pedir() })
  await azulejos.aprontar()

  const desafios = criarDesafios()
  let passeio = { gente: [], trechos: [] }
  let esperaDoPasseio = 0
  let jogadora = false
  let copia = null
  let ultimo = 0
  let levantando = false
  let ondeEstava = null

  tela = criarTela({ mapa: $('mapa'), cima: $('cima'), mesa, azulejos, aoMudarVista: () => ficha.seguir() })
  const painel = criarPainel({
    casas: { paleta: $('paleta'), gaveta: $('gaveta'), numeros: $('numeros'), vistas: $('vistas'), relogio: $('relogio'), desafios: $('desafios') }, mesa,
    aoVista: acertarVista, aoHora: (h) => tela.trocarHora(h), aoTocar: (sim) => { if (sim) { ultimo = performance.now(); requestAnimationFrame(correr) } },
    aoPor(f) {
      if (f.cria.uso) mesa.pegar('bairro', { uso: f.cria.uso, forma: 'mao' })
      else mesa.pegar('casa', { modelo: { templo: 'templo', ferraria: 'oficina' }[f.cria.loja] || 'loja', loja: f.cria.loja })
      dizer({ texto: f.cria.uso ? 'Desenhe uma plantação no chão aberto.' : 'Clique perto de uma rua para pôr a casa deste ofício.' })
    },
  })
  const ficha = criarFicha({ casa: $('ficha'), barra: $('barrinha'), mesa, tela, cartao: $('desafios'), aoPegarForma: (id, faz) => mesa.pegar('forma', { id, faz }) })

  for (const [id, ic, nome] of [['desfazer', 'desfaz', 'Desfazer'], ['refazer', 'refaz', 'Refazer'], ['jogadora', 'olho', 'Ver como jogadora'], ['menos', 'menos'], ['mais', 'mais'], ['inteira', 'cheia'], ['comecar', 'bairro']]) { $(id).prepend(icone(ic)); if (nome) $(id).append(Object.assign(document.createElement('span'), { textContent: nome })) }

  mesa.escutar((oQue, dados) => {
    if (oQue === 'estado') {
      tela.trocarEstado(dados)
      if (dados.provisorio) { ficha.seguir(); return }
      if (dados.gesto && dados.gesto !== 'desfazer' && desafios.olhar(dados.gesto, dados.antes, mesa.estado, dados.refs)) painel.mostrarDesafios(desafios.feitos)
      if (dados.gesto) $('convite').classList.add('saiu')
      $('desfazer').disabled = !mesa.podeDesfazer
      $('refazer').disabled = !mesa.podeRefazer
      painel.mostrarNumeros()
      ficha.mostrar()
      contarPasseio()
    } else if (oQue === 'escolha') { tela.pedir('cima'); ficha.mostrar(); calar() } else if (oQue === 'pincel') { painel.mostrarPaleta(); tela.pedir('cima'); ficha.mostrar() } else if (oQue === 'recado') dizer(dados)
  })

  function dizer({ texto, ruim }) {
    const r = $('recado')
    r.textContent = texto
    r.dataset.tom = ruim ? 'ruim' : ''
    r.classList.add('visivel')
    clearTimeout(r.some)
    r.some = setTimeout(calar, RECADO_DURA)
  }
  /** Escolheu outra coisa: o recado de antes já não é sobre ela. */
  const calar = () => $('recado').classList.remove('visivel')

  function acertarVista(v) {
    const pronta = v === 'nada' ? null : fazerVista(mesa.estado, v)
    tela.mostrar({ vista: pronta, trechos: v === 'movimento' ? passeio.trechos : null })
    return pronta?.legenda || null
  }

  /** A gente na rua se conta em fatias, depois que ele para de mexer: nunca disputa com o dedo. */
  function contarPasseio() {
    clearTimeout(esperaDoPasseio)
    if (painel.vista() !== 'nada') acertarVista(painel.vista())
    esperaDoPasseio = setTimeout(() => {
      const conta = fazerPasseio(mesa.estado)
      const de = mesa.estado
      const fatia = () => {
        if (mesa.estado !== de) return
        if (tela.arrastando()) { esperaDoPasseio = setTimeout(fatia, 120); return }
        const desde = performance.now()
        let r = null
        do r = conta.next(); while (!r.done && performance.now() - desde < FATIA_DO_PASSEIO)
        if (!r.done) { esperaDoPasseio = setTimeout(fatia, 8); return }
        passeio = r.value
        tela.mostrar({ gente: passeio.gente })
        if (painel.vista() === 'movimento') acertarVista('movimento')
      }
      fatia()
    }, ESPERA_DO_PASSEIO)
  }
  function correr(agora) {
    if (!painel.tocando()) return
    painel.irPara(painel.hora() + (Math.min(100, agora - ultimo) / 1000) * HORAS_POR_SEGUNDO)
    ultimo = agora
    requestAnimationFrame(correr)
  }

  async function comecar(qual) {
    if (levantando) return
    if (jogadora) verComo(false)
    levantando = true
    const guardar = Boolean(mesa.firme)
    if (qual === 'grande') dizer({ texto: 'Levantando a cidade grande. Leva alguns segundos.' })
    const novo = await (qual === 'grande' ? pedirTerreno(true) : guardar ? pedirTerreno(false) : terreno)
    mesa.comecar(novo, { guardar })
    tela.medirCanvas()
    if (qual === 'grande') tela.enquadrar([200, 120, 620, 420])
    else tela.enquadrar([ABERTURA[0] - 126, ABERTURA[1] - 72, ABERTURA[0] + 160, ABERTURA[1] + 108], 1)
    if (qual === 'cidade') {
      // Um bairro por vez: ele vê a cidade se levantar, e cada passo é o mesmo gesto que ele faria.
      for (const passo of passosDaCidade()) {
        const r = passo(mesa.firme)
        if (r) mesa.acrescentar(r.estado, { x: 230, y: 200 })
        await new Promise((ok) => setTimeout(ok, 60))
      }
      mesa.acrescentar({ ...mesa.firme, conhecidas: mesa.firme.areas.filter((a) => CONHECIDOS.includes(a.nome)).map((a) => a.id) })
      dizer({ texto: 'Pronta. Clique em qualquer coisa para mudar.' })
    }
    if (qual === 'vazio') mesa.pegar('bairro', { forma: 'mao' })
    else { mesa.pegar('cursor'); $('convite').classList.add('saiu') }
    levantando = false
  }

  function verComo(ela) {
    // Quem vê é ela: a câmera vai para o que ela conhece, e volta para onde ele estava.
    if (ela && !jogadora) {
      ondeEstava = { ...tela.vista }
      const dela = mesa.firme.areas.filter((a) => mesa.firme.conhecidas.includes(a.id))
      if (dela.length) tela.enquadrar(juntarCaixas(dela.map((a) => caixaDaCoisa('area', a))), 1.35, 14)
    } else if (!ela && jogadora && ondeEstava) tela.irPara(ondeEstava)
    jogadora = ela
    mesa.pegar('cursor')
    mesa.escolher([])
    document.body.classList.toggle('e-a-jogadora', ela)
    $('dela').hidden = !ela
    if (ela) painel.trocarVista('nada')
    $('jogadora').setAttribute('aria-pressed', String(ela))
    tela.mostrar({ jogadora: ela })
    if (ela && !mesa.estado.conhecidas.length) dizer({ texto: 'Ela ainda não conhece nenhum bairro. Na ficha de um bairro, ligue "A jogadora conhece".', ruim: true })
  }

  const menu = $('menu-comecar')
  const abrirMenu = (sim) => { menu.hidden = !sim; $('comecar').setAttribute('aria-expanded', String(sim)) }
  $('comecar').addEventListener('click', () => abrirMenu(menu.hidden))
  menu.addEventListener('click', (e) => { const b = e.target.closest('[data-comeco]'); if (b) { abrirMenu(false); comecar(b.dataset.comeco) } })
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.comecar')) abrirMenu(false) })
  $('desfazer').addEventListener('click', () => mesa.desfazer())
  $('refazer').addEventListener('click', () => mesa.refazer())
  $('jogadora').addEventListener('click', () => verComo(!jogadora))
  $('voltar').addEventListener('click', () => verComo(false))
  $('mais').addEventListener('click', () => tela.zoom(1.5))
  $('menos').addEventListener('click', () => tela.zoom(1 / 1.5))
  $('inteira').addEventListener('click', () => tela.inteira())
  new ResizeObserver(() => { tela.medirCanvas(); ficha.seguir() }).observe($('cima'))
  document.addEventListener('keydown', aoTeclar)
  document.addEventListener('keyup', (e) => { if (e.key === ' ') tela.segurarEspaco(false) })

  function aoTeclar(e) {
    const noCampo = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement
    if (noCampo && (e.target.type === 'text' || e.target instanceof HTMLSelectElement)) return
    const tecla = e.key.toLowerCase()
    const refs = mesa.escolha
    if (e.key === 'Escape') { if (!menu.hidden) abrirMenu(false); else if (jogadora) verComo(false); else tela.largar(); return }
    if (jogadora || levantando) return
    if (e.ctrlKey || e.metaKey) {
      const feito = {
        z: () => (e.shiftKey ? mesa.refazer() : mesa.desfazer()), y: () => mesa.refazer(), d: () => refs.length && ficha.copiar(refs),
        c: () => { if (refs.length) { copia = copiar(mesa.firme, refs); dizer({ texto: 'Copiado. Ctrl+V cola onde está o cursor.' }) } },
        v: () => { const p = tela.dedo() || mesa.ondeClicou; if (copia && p) mesa.firmar((s) => colar(s, copia, ...p), { gesto: 'copiar', efeito: { x: p[0], y: p[1] }, naoDeu: 'A cópia não coube aqui.' }) },
      }[tecla]
      if (feito) { e.preventDefault(); feito() }
      return
    }
    if (e.altKey) return
    if (tela.desenhando() && (e.key === 'Enter' || e.key === 'Backspace')) { e.preventDefault(); if (e.key === 'Enter') tela.fecharCliques(); else tela.tirarClique(); return }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (refs.length || mesa.quarteirao) ficha.apagar() } else if (tecla === 'r') { if (!tela.girarTecla(e.shiftKey ? -1 : 1)) ficha.girarTudo(e.shiftKey ? -1 : 1) } else if (e.key === '+' || e.key === '=') tela.zoom(1.5)
    else if (e.key === '-') tela.zoom(1 / 1.5)
    else if (e.key === '0') tela.inteira()
    else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); tela.segurarEspaco(true) } else if (TECLA_DO_PINCEL[tecla] && !e.repeat) mesa.pegar(TECLA_DO_PINCEL[tecla])
  }

  painel.mostrarPaleta()
  painel.mostrarDesafios(desafios.feitos)
  tela.medirCanvas()
  await comecar('vazio')
  // Um ensaio fora da vista: o primeiro gesto dele já encontra as contas quentes e responde como o décimo.
  let ensaio = mesa.firme
  for (const passo of passosDaCidade().slice(0, ENSAIO)) { ensaio = passo(ensaio)?.estado || ensaio; await new Promise((ok) => setTimeout(ok, 0)) }
  $('abrindo').classList.add('saiu')
  document.body.dataset.pronto = 'sim'
  // Só para medir: `index.html?medir` deixa a mesa ao alcance do teste.
  if (location.search.includes('medir')) window.medir = { mesa, tela, painel, comecar }
}

abrir().catch((erro) => { $('abrindo-diz').textContent = `A página não abriu: ${erro.message}. Tente no Chrome ou no Edge atualizado.` })
