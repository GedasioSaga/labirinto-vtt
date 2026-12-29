/**
 * OS AZULEJOS na tela: quem pinta (Workers), a guarda dos prontos e o desenho deles no quadro. Enquanto um azulejo
 * não chega, a tela mostra o velho; se não há velho, o do nível de cima esticado. Nada aqui espera o pintor.
 */
import { entre } from './contas.js'
import { LADO_DO_AZULEJO, NIVEIS, PX, ladoEmQuadrados } from './cena.js'

const GUARDA = 340
/** Quanto a onda espera por um azulejo atrasado antes de passar por cima dele. */
const PACIENCIA = 900
/** Lado do pedaço que cada mão adota, em quadrados. */
const REGIAO = 48
/** Beira macia da onda, em quadrados. */
const MACIO = 5

const agoraMesmo = () => performance.now()
const suaviza = (t) => 1 - (1 - t) ** 3

export function criarAzulejos({ pecas, codigoDoMotor, aoMudar }) {
  const guardados = new Map()
  const naMao = new Set()
  const nova = document.createElement('canvas').getContext('2d')
  let mapa = { largura: 1, altura: 1 }
  let versao = 0
  /** Azulejo pintado antes desta versão é de outra vista (mestre ou jogadora) e vai para o lixo. */
  let valeDesde = 0
  let fila = []
  let onda = null
  /** Onde a mão do mestre está enquanto cava: os azulejos dali vêm primeiro. */
  let foco = null
  let naTelaAgora = []

  const maos = abrirMaos()
  for (const mao of maos) mao.manda({ tipo: 'pecas', pecas })

  return { trocarCena, limpar, desenhar, emDia, ondaViva: () => onda !== null }

  function abrirMaos() {
    const quantas = entre((navigator.hardwareConcurrency || 4) - 1, 1, 3)
    try {
      const url = URL.createObjectURL(new Blob([codigoDoMotor], { type: 'text/javascript' }))
      return Array.from({ length: quantas }, (_, n) => {
        const w = new Worker(url)
        const mao = { n, livre: true, manda: (msg) => w.postMessage(msg) }
        w.onmessage = ({ data }) => chegou(mao, data)
        return mao
      })
    } catch {
      return [maoDaPagina()]
    }
  }

  /** Sem Worker, o mesmo motor roda aqui, um azulejo por quadro. */
  function maoDaPagina() {
    const mao = { n: 0, livre: true }
    const falso = { postMessage: (data) => chegou(mao, data) }
    new Function('self', codigoDoMotor)(falso)
    mao.manda = (msg) => (msg.tipo === 'pintar' ? requestAnimationFrame(() => falso.onmessage({ data: msg })) : falso.onmessage({ data: msg }))
    return mao
  }

  /**
   * Cena nova. `mudou` vem de `oQueMudou` (sem ele, tudo). `efeito`: `{ x, y, dura }` abre um círculo a partir do
   * gesto; sem `dura`, tudo troca de uma vez quando estiver pronto; com `vivo`, cada azulejo troca assim que chega.
   */
  function trocarCena(cena, mudou, efeito = null) {
    const caixas = mudou && mudou.tudo
    versao += 1
    mapa = { largura: cena.largura, altura: cena.altura }
    for (const mao of maos) mao.manda({ tipo: 'cena', versao, cena, mudou })
    terminarOnda()
    for (const a of guardados.values()) if (!caixas || caixas.some((c) => tocam(c, a.caixa))) a.precisa = versao
    foco = efeito && efeito.vivo ? efeito : null
    if (foco) {
      aoMudar()
      return
    }
    const raio = efeito && caixas ? caixas.reduce((r, c) => Math.max(r, Math.hypot(Math.max(Math.abs(c[0] - efeito.x), Math.abs(c[2] - efeito.x)), Math.max(Math.abs(c[1] - efeito.y), Math.abs(c[3] - efeito.y)))), 0) : 0
    onda = { x: 0, y: 0, dura: 0, ...efeito, raio: raio + MACIO, nasceu: agoraMesmo(), t: 0, ultimo: agoraMesmo() }
    aoMudar()
  }

  /** Joga tudo fora: o que a jogadora vê nunca reaproveita um azulejo do mestre. */
  function limpar() {
    valeDesde = versao + 1
    for (const a of guardados.values()) soltar(a)
    guardados.clear()
    onda = null
    fila = []
  }

  /** O que a caixa toca, no nível que está na tela, já foi pintado? A névoa dela só abre depois disso. */
  function emDia(caixas) {
    return !naTelaAgora.some((a) => falta(a) && caixas.some((c) => tocam(c, a.caixa)))
  }

  function soltar(a) {
    if (a.img) a.img.close()
    if (a.antes) a.antes.close()
    a.img = null
    a.antes = null
  }

  function terminarOnda() {
    onda = null
    for (const a of guardados.values()) {
      if (!a.antes) continue
      a.antes.close()
      a.antes = null
    }
  }

  function chegou(mao, { chave, versao: pintada, imagem }) {
    mao.livre = true
    naMao.delete(chave)
    const a = guardados.get(chave)
    if (!a || pintada < valeDesde) imagem.close()
    else {
      if (a.img && onda && !a.antes) a.antes = a.img
      else if (a.img) a.img.close()
      a.img = imagem
      a.versao = pintada
    }
    distribuir()
    aoMudar()
  }

  /** Cada mão prefere sempre o mesmo pedaço da caverna: o relevo de lá ela já tem calculado. */
  function distribuir() {
    for (const mao of maos) {
      if (!mao.livre || !fila.length) continue
      const dela = fila.findIndex((a) => a.bairro % maos.length === mao.n)
      const [a] = fila.splice(Math.max(0, dela), 1)
      mao.livre = false
      naMao.add(a.chave)
      mao.manda({ tipo: 'pintar', chave: a.chave, nivel: a.nivel, i: a.i, j: a.j })
    }
  }

  function azulejo(nivel, i, j) {
    const chave = `${nivel}|${i}|${j}`
    let a = guardados.get(chave)
    if (a) guardados.delete(chave)
    else {
      const l = ladoEmQuadrados(nivel)
      a = { chave, nivel, i, j, img: null, antes: null, versao: 0, precisa: valeDesde, caixa: [i * l, j * l, (i + 1) * l, (j + 1) * l], bairro: Math.floor(((i + 0.5) * l) / REGIAO) + Math.floor(((j + 0.5) * l) / REGIAO) * 2 }
    }
    guardados.set(chave, a)
    return a
  }

  function falta(a) {
    return !a.img || a.versao < a.precisa
  }

  /** Os azulejos de um nível que tocam a janela (em quadrados), do meio para fora. */
  function daJanela(nivel, [x0, y0, x1, y1], folga) {
    const l = ladoEmQuadrados(nivel)
    const lista = []
    const ate = (v, limite) => entre(v, 0, Math.ceil(limite / l) - 1)
    for (let j = ate(Math.floor(y0 / l) - folga, mapa.altura); j <= ate(Math.floor(y1 / l) + folga, mapa.altura); j += 1) {
      for (let i = ate(Math.floor(x0 / l) - folga, mapa.largura); i <= ate(Math.floor(x1 / l) + folga, mapa.largura); i += 1) lista.push([i, j, Math.hypot((i + 0.5) * l - (x0 + x1) / 2, (j + 0.5) * l - (y0 + y1) / 2)])
    }
    return lista.sort((a, b) => a[2] - b[2]).map(([i, j]) => azulejo(nivel, i, j))
  }

  /** `vista`: o canto de cima à esquerda (em quadrados) e quantos pixels da tela tem um quadrado. */
  function desenhar(ctx, vista) {
    const { width: L, height: A } = ctx.canvas
    const { x, y, escala } = vista
    // A pedra é cheia de risco fino: na dúvida entre dois níveis, o mais nítido.
    const nivel = entre(Math.round(Math.log2(PX / escala) - 0.2), 0, NIVEIS - 1)
    const janela = [x, y, x + L / escala, y + A / escala]
    const longe = daJanela(NIVEIS - 1, [0, 0, mapa.largura, mapa.altura], 0)
    const volta = daJanela(nivel, janela, 1)
    const aVista = daJanela(nivel, janela, 0)
    // Quem está perto do gesto é pintado primeiro: a onda sai dali e só anda até onde já há azulejo novo.
    naTelaAgora = aVista
    if (foco) aVista.sort((a, b) => distanciaDaCaixa(a.caixa, foco) - distanciaDaCaixa(b.caixa, foco))
    if (onda && onda.dura) aVista.sort((a, b) => distanciaDaCaixa(a.caixa, onda) - distanciaDaCaixa(b.caixa, onda))

    fila = [...new Set([...aVista, ...longe, ...volta])].filter((a) => falta(a) && !naMao.has(a.chave))
    distribuir()

    const naTela = (a) => {
      const l = ladoEmQuadrados(a.nivel)
      const [px, py] = [Math.round((a.i * l - x) * escala), Math.round((a.j * l - y) * escala)]
      return [px, py, Math.round(((a.i + 1) * l - x) * escala) - px, Math.round(((a.j + 1) * l - y) * escala) - py]
    }
    ctx.save()
    ctx.beginPath()
    ctx.rect(Math.round(-x * escala), Math.round(-y * escala), Math.round(mapa.largura * escala), Math.round(mapa.altura * escala))
    ctx.clip()
    ctx.imageSmoothingQuality = 'medium'
    for (const a of aVista) {
      const img = a.antes || a.img
      if (img) ctx.drawImage(img, ...naTela(a))
      else emprestar(ctx, a, naTela(a))
    }
    if (onda) desenharOnda(ctx, aVista, naTela, vista)
    ctx.restore()

    if (guardados.size > GUARDA) {
      const usados = new Set([...aVista, ...volta, ...longe])
      for (const [chave, a] of guardados) {
        if (guardados.size <= GUARDA) break
        if (usados.has(a) || naMao.has(chave)) continue
        soltar(a)
        guardados.delete(chave)
      }
    }
    return { nivel, prontos: aVista.every((a) => !falta(a)) }
  }

  /** O pedaço que falta, tirado do nível de cima ou, se não há, dos quatro de baixo. */
  function emprestar(ctx, a, [px, py, w, h]) {
    for (let n = a.nivel + 1; n < NIVEIS; n += 1) {
      const passo = 2 ** (n - a.nivel)
      const pai = guardados.get(`${n}|${Math.floor(a.i / passo)}|${Math.floor(a.j / passo)}`)
      if (!pai || !pai.img) continue
      const s = LADO_DO_AZULEJO / passo
      ctx.drawImage(pai.antes || pai.img, (a.i % passo) * s, (a.j % passo) * s, s, s, px, py, w, h)
      break
    }
    if (a.nivel === 0) return
    for (let k = 0; k < 4; k += 1) {
      const [u, v] = [k & 1, k >> 1]
      const filho = guardados.get(`${a.nivel - 1}|${a.i * 2 + u}|${a.j * 2 + v}`)
      if (filho && filho.img) ctx.drawImage(filho.antes || filho.img, px + (u * w) / 2, py + (v * h) / 2, w / 2, h / 2)
    }
  }

  function desenharOnda(ctx, aVista, naTela, { x, y, escala }) {
    const agora = agoraMesmo()
    const atrasado = agora - onda.nasceu < PACIENCIA ? aVista.find(falta) : null
    if (atrasado && !onda.dura) return
    const limite = atrasado ? distanciaDaCaixa(atrasado.caixa, onda) : Infinity
    const seguinte = onda.dura ? Math.min(1, onda.t + (agora - onda.ultimo) / onda.dura) : 1
    if (suaviza(seguinte) * onda.raio <= limite) onda.t = seguinte
    onda.ultimo = agora
    const { t } = onda
    const { width: L, height: A } = ctx.canvas
    if (nova.canvas.width !== L || nova.canvas.height !== A) Object.assign(nova.canvas, { width: L, height: A })
    nova.globalCompositeOperation = 'source-over'
    nova.clearRect(0, 0, L, A)
    for (const a of aVista) if (a.antes) nova.drawImage(a.img, ...naTela(a))
    if (t < 1) {
      const raio = Math.max(1, suaviza(t) * onda.raio * escala)
      const roda = nova.createRadialGradient((onda.x - x) * escala, (onda.y - y) * escala, Math.max(0, raio - MACIO * escala), (onda.x - x) * escala, (onda.y - y) * escala, raio)
      roda.addColorStop(0, '#000')
      roda.addColorStop(1, 'transparent')
      nova.globalCompositeOperation = 'destination-in'
      nova.fillStyle = roda
      nova.fillRect(0, 0, L, A)
    }
    ctx.drawImage(nova.canvas, 0, 0)
    if (t === 1) terminarOnda()
  }
}

const distanciaDaCaixa = ([x0, y0, x1, y1], { x, y }) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))
const tocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
