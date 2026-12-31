/**
 * OS AZULEJOS na tela: quem pinta (Workers), a guarda dos prontos e o desenho deles no quadro. Enquanto um azulejo
 * não chega, a tela mostra o velho; se não há velho, o do nível de cima esticado. Nada aqui espera o pintor.
 */
import { entre } from './contas.js'
import { LADO_DO_AZULEJO, PX, ladoEmQuadrados, niveisDoMapa } from './cena.js'
import { quantoDeLuz } from './hoje/noite.js'

const GUARDA = 340
/** Quanto a onda espera por um azulejo atrasado antes de passar por cima dele. */
const PACIENCIA = 900
/** Beira macia da onda, em quadrados. */
const MACIO = 5
/** Quanto a onda da barragem espera pela cidade alagada, em ms, e a espessura da frente dela (de 255 horas). */
const [PACIENCIA_DA_ONDA, LARGURA_DA_FRENTE] = [9000, 14]

const agoraMesmo = () => performance.now()
const suaviza = (t) => 1 - (1 - t) ** 3

/** Quanto a página trabalha de uma vez ao abrir, em milissegundos, antes de deixar o navegador respirar. */
const FOLEGO = 24
/** O resto que serve também para o azulejo de além do mapa, de número negativo. */
const resto = (v, n) => ((v % n) + n) % n

/** O que se pinta, em pixels da tela: o mapa e, em volta dele, a paisagem. */
export function paisagemNaTela({ largura, altura, borda = 0 }, { x, y, escala }) {
  return [(-borda - x) * escala, (-borda - y) * escala, (largura + borda * 2) * escala, (altura + borda * 2) * escala].map(Math.round)
}

/** Para chamar entre um pedaço e outro de um trabalho comprido: só espera quando o fôlego acabou. */
export function comFolego() {
  let desde = performance.now()
  return async () => {
    if (performance.now() - desde < FOLEGO) return
    await new Promise((ok) => setTimeout(ok))
    desde = performance.now()
  }
}

export function criarAzulejos({ pecas, codigoDoMotor, aoMudar }) {
  const guardados = new Map()
  const naMao = new Set()
  const nova = document.createElement('canvas').getContext('2d')
  /** `borda`: quantos quadrados de paisagem se pintam além do mapa, de cada lado. */
  let mapa = { largura: 1, altura: 1, borda: 0 }
  let niveis = niveisDoMapa(mapa)
  /** A versão que os pintores já têm e a última que se pediu. */
  let versao = 0
  let pedida = 0
  /** Azulejo pintado antes desta versão é de outra vista (mestre ou jogadora) e vai para o lixo. */
  let valeDesde = 0
  let fila = []
  let onda = null
  /** O que o último quadro desenhou: é por cima disto que o véu da água é recortado. */
  let naJanela = []

  const maos = abrirMaos()

  return { aprontar, novaVersao, portas, paraODaPagina, trocarCena, limpar, desenhar, cobrir, anoitecer, ocupado: () => naMao.size > 0 || fila.length > 0, ondaViva: () => onda !== null, alagando: () => onda !== null && Boolean(onda.horas) }

  function abrirMaos() {
    const quantas = entre((navigator.hardwareConcurrency || 4) - 1, 1, 3)
    try {
      const url = URL.createObjectURL(new Blob([codigoDoMotor], { type: 'text/javascript' }))
      return Array.from({ length: quantas }, (_, n) => {
        const w = new Worker(url)
        const mao = { n, livre: true, manda: (msg, leva) => w.postMessage(msg, leva) }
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
    mao.daPagina = true
    mao.manda = (msg) => (msg.tipo === 'pintar' ? requestAnimationFrame(() => falso.onmessage({ data: msg })) : falso.onmessage({ data: msg }))
    return mao
  }

  /** Entrega as peças a cada pintor. São dezenas de megabytes copiados: uma imagem por vez, para a página não engasgar ao abrir. */
  async function aprontar() {
    const respirar = comFolego()
    for (const mao of maos) {
      for (const grupo of ['objetos', 'ladrilhos']) for (const imagem of pecas[grupo]) {
        mao.manda({ tipo: 'imagem', grupo, imagem })
        await respirar()
      }
      mao.manda({ tipo: 'plantas', plantas: pecas.plantas })
    }
  }

  /** Um canal da conta direto a cada pintor; `null` quando o pintor roda aqui na página. */
  function portas() {
    if (maos.some((m) => m.daPagina)) return null
    return maos.map((mao) => {
      const { port1, port2 } = new MessageChannel()
      mao.manda({ tipo: 'porta', porta: port1 }, [port1])
      return port2
    })
  }
  function paraODaPagina(msg) {
    for (const mao of maos) mao.manda(msg)
  }

  /** O número da próxima cena nasce só aqui: a conta e os pintores o devolvem. */
  function novaVersao() {
    pedida += 1
    return pedida
  }

  /**
   * Cena nova, já entregue aos pintores com o número `qual`. `caixas` são os lugares que mudaram (sem elas, tudo). `efeito`: `{ x, y, dura }` abre um círculo a
   * partir do gesto; sem `dura`, tudo troca de uma vez quando estiver pronto.
   */
  function trocarCena(cena, caixas, efeito, qual) {
    versao = qual
    mapa = { largura: cena.largura, altura: cena.altura, borda: cena.borda || 0 }
    niveis = niveisDoMapa(mapa)
    terminarOnda()
    for (const a of guardados.values()) if (!caixas || caixas.some((c) => tocam(c, a.caixa))) a.precisa = versao
    const raio = efeito && caixas ? caixas.reduce((r, c) => Math.max(r, Math.hypot(Math.max(Math.abs(c[0] - efeito.x), Math.abs(c[2] - efeito.x)), Math.max(Math.abs(c[1] - efeito.y), Math.abs(c[3] - efeito.y)))), 0) : 0
    onda = { x: 0, y: 0, dura: 0, ...efeito, raio: raio + MACIO, nasceu: agoraMesmo(), t: 0, ultimo: agoraMesmo() }
    aoMudar()
  }

  /** Joga tudo fora: o que a jogadora vê nunca reaproveita um azulejo do mestre. */
  function limpar(desde = pedida + 1) {
    valeDesde = desde
    for (const a of guardados.values()) soltar(a)
    guardados.clear()
    onda = null
    fila = []
  }

  function soltar(a) {
    if (a.img) a.img.close()
    if (a.antes) a.antes.close()
    if (a.mascara) a.mascara.close()
    if (a.luz) a.luz.close()
    a.img = null
    a.antes = null
    a.mascara = null
    a.luz = null
  }

  function terminarOnda() {
    onda = null
    for (const a of guardados.values()) {
      if (!a.antes) continue
      a.antes.close()
      a.antes = null
    }
  }

  function chegou(mao, { chave, versao: pintada, imagem, mascara, luz, erro }) {
    mao.livre = true
    naMao.delete(chave)
    const a = guardados.get(chave)
    if (erro) {
      console.error(erro)
      // Fica o desenho de antes (ou o do nível de cima) até a cidade mudar ali: insistir só repetiria o erro.
      if (a) Object.assign(a, { versao: pintada, falhou: true })
    } else if (!a || pintada < valeDesde) {
      imagem.close()
      if (mascara) mascara.close()
      if (luz) luz.close()
    } else {
      if (a.img && onda && !a.antes) a.antes = a.img
      else if (a.img) a.img.close()
      if (a.mascara) a.mascara.close()
      if (a.luz) a.luz.close()
      a.img = imagem
      a.mascara = mascara
      a.luz = luz
      a.versao = pintada
      a.falhou = false
    }
    distribuir()
    aoMudar()
  }

  /** Cada mão prefere sempre o mesmo pedaço da cidade: os telhados de lá ela já tem pintados. */
  function distribuir() {
    for (const mao of maos) {
      if (!mao.livre || !fila.length) continue
      const dela = fila.findIndex((a) => resto(a.bairro, maos.length) === mao.n)
      const [a] = fila.splice(Math.max(0, dela), 1)
      mao.livre = false
      naMao.add(a.chave)
      mao.manda({ tipo: 'pintar', versao, chave: a.chave, nivel: a.nivel, i: a.i, j: a.j })
    }
  }

  function azulejo(nivel, i, j) {
    const chave = `${nivel}|${i}|${j}`
    let a = guardados.get(chave)
    if (a) guardados.delete(chave)
    else {
      const l = ladoEmQuadrados(nivel)
      a = { chave, nivel, i, j, img: null, antes: null, mascara: null, luz: null, versao: 0, falhou: false, precisa: valeDesde, caixa: [i * l, j * l, (i + 1) * l, (j + 1) * l], bairro: Math.floor(((i + 0.5) * l) / 51.2) + Math.floor(((j + 0.5) * l) / 51.2) * 2 }
    }
    guardados.set(chave, a)
    return a
  }

  function falta(a) {
    return (!a.img && !a.falhou) || a.versao < a.precisa
  }

  /** Os azulejos de um nível que tocam a janela (em quadrados), do meio para fora. */
  function daJanela(nivel, [x0, y0, x1, y1], folga) {
    const l = ladoEmQuadrados(nivel)
    const lista = []
    const { borda } = mapa
    const ate = (v, limite) => entre(v, Math.floor(-borda / l), Math.ceil((limite + borda) / l) - 1)
    for (let j = ate(Math.floor(y0 / l) - folga, mapa.altura); j <= ate(Math.floor(y1 / l) + folga, mapa.altura); j += 1) {
      for (let i = ate(Math.floor(x0 / l) - folga, mapa.largura); i <= ate(Math.floor(x1 / l) + folga, mapa.largura); i += 1) lista.push([i, j, Math.hypot((i + 0.5) * l - (x0 + x1) / 2, (j + 0.5) * l - (y0 + y1) / 2)])
    }
    return lista.sort((a, b) => a[2] - b[2]).map(([i, j]) => azulejo(nivel, i, j))
  }

  /** `vista`: o canto de cima à esquerda (em quadrados) e quantos pixels da tela tem um quadrado. */
  function desenhar(ctx, vista) {
    // Antes da primeira cena não há o que pintar: o pintor que recebesse o pedido morreria sem responder, e o azulejo
    // dele ficaria preto para sempre.
    if (!versao) return { prontos: false }
    const { width: L, height: A } = ctx.canvas
    const { x, y, escala } = vista
    const nivel = entre(Math.round(Math.log2(PX / escala)), 0, niveis - 1)
    const janela = [x, y, x + L / escala, y + A / escala]
    const longe = daJanela(niveis - 1, [-mapa.borda, -mapa.borda, mapa.largura + mapa.borda, mapa.altura + mapa.borda], 0)
    const volta = daJanela(nivel, janela, 1)
    const aVista = daJanela(nivel, janela, 0)
    // Quem está perto do gesto é pintado primeiro: a onda sai dali e só anda até onde já há azulejo novo.
    if (onda && onda.dura) aVista.sort((a, b) => distanciaDaCaixa(a.caixa, onda) - distanciaDaCaixa(b.caixa, onda))

    naJanela = aVista
    fila = [...new Set([...aVista, ...longe, ...volta])].filter((a) => falta(a) && !naMao.has(a.chave))
    distribuir()

    const naTela = (a) => lugarNaTela(a, vista)
    ctx.save()
    ctx.beginPath()
    ctx.rect(...paisagemNaTela(mapa, vista))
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
    return { prontos: aVista.every((a) => !falta(a)) }
  }

  function lugarNaTela(a, { x, y, escala }) {
    const l = ladoEmQuadrados(a.nivel)
    const [px, py] = [Math.round((a.i * l - x) * escala), Math.round((a.j * l - y) * escala)]
    return [px, py, Math.round(((a.i + 1) * l - x) * escala) - px, Math.round(((a.j + 1) * l - y) * escala) - py]
  }

  /** Pinta em `ctx` o que os azulejos da tela têm por cima da água. Azulejo que ainda não chegou usa o do nível de cima; sem ele, cobre tudo. */
  function cobrir(ctx, vista) {
    folhas(ctx, vista, 'mascara', (lugar) => ctx.fillRect(...lugar))
  }

  /** A noite por cima do que `desenhar` pôs: escurece o mapa e soma a folha da luz. `escuro` vai de 0 (dia) a 1. */
  function anoitecer(ctx, vista, escuro, forca, tinta) {
    const { x, y, escala } = vista
    ctx.save()
    ctx.beginPath()
    ctx.rect(...paisagemNaTela(mapa, vista))
    ctx.clip()
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = `rgb(${tinta.map((v) => Math.round(255 + (v - 255) * escuro))})`
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = escuro * quantoDeLuz(forca)
    folhas(ctx, vista, 'luz', () => {})
    ctx.restore()
  }

  /** A folha `qual` (máscara ou luz) de cada azulejo da tela, tirada do nível de cima enquanto a dele não chega. */
  function folhas(ctx, vista, qual, semNada) {
    for (const a of naJanela) {
      const lugar = lugarNaTela(a, vista)
      if (a.img) {
        if (a[qual]) ctx.drawImage(a[qual], ...lugar)
        continue
      }
      let pai = null
      let passo = 1
      for (let n = a.nivel + 1; n < niveis && !(pai && pai.img); n += 1) {
        passo = 2 ** (n - a.nivel)
        pai = guardados.get(`${n}|${Math.floor(a.i / passo)}|${Math.floor(a.j / passo)}`)
      }
      if (!pai || !pai.img) semNada(lugar)
      else if (pai[qual]) {
        const s = pai[qual].width / passo
        ctx.drawImage(pai[qual], resto(a.i, passo) * s, resto(a.j, passo) * s, s, s, ...lugar)
      }
    }
  }

  /** O pedaço que falta, tirado do nível de cima ou, se não há, dos quatro de baixo. */
  function emprestar(ctx, a, [px, py, w, h]) {
    for (let n = a.nivel + 1; n < niveis; n += 1) {
      const passo = 2 ** (n - a.nivel)
      const pai = guardados.get(`${n}|${Math.floor(a.i / passo)}|${Math.floor(a.j / passo)}`)
      if (!pai || !pai.img) continue
      const s = LADO_DO_AZULEJO / passo
      ctx.drawImage(pai.antes || pai.img, resto(a.i, passo) * s, resto(a.j, passo) * s, s, s, px, py, w, h)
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
    if (onda.horas && onda.dura) return desenharAlagamento(ctx, aVista, naTela, { x, y, escala }, agora)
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

  /**
   * A onda da barragem: cada lugar troca de desenho na hora em que a água chega nele, com a espuma na frente. Só corre
   * quando a cidade alagada inteira já está pintada, ou quando a paciência acaba.
   */
  function desenharAlagamento(ctx, aVista, naTela, { x, y, escala }, agora) {
    const espera = aVista.some(falta) && agora - onda.nasceu < PACIENCIA_DA_ONDA
    if (!espera) onda.t = Math.min(1, onda.t + (agora - onda.ultimo) / onda.dura)
    onda.ultimo = agora
    const { L, A, lado, horas } = onda
    onda.mapas ??= [0, 1].map(() => new OffscreenCanvas(L, A).getContext('2d'))
    const [agua, espuma] = onda.mapas.map((c) => c.createImageData(L, A))
    const frente = onda.t * (255 + LARGURA_DA_FRENTE)
    for (let q = 0; q < horas.length; q += 1) {
      const passou = frente - horas[q]
      agua.data[q * 4 + 3] = entre(passou / LARGURA_DA_FRENTE, 0, 1) * 255
      espuma.data.set([255, 255, 255, passou > 0 && passou < LARGURA_DA_FRENTE * 1.6 ? 235 * Math.sin((passou / (LARGURA_DA_FRENTE * 1.6)) * Math.PI) * (0.55 + ((q * 7919) % 97) / 200) : 0], q * 4)
    }
    onda.mapas[0].putImageData(agua, 0, 0)
    onda.mapas[1].putImageData(espuma, 0, 0)
    const { width: w, height: h } = ctx.canvas
    if (nova.canvas.width !== w || nova.canvas.height !== h) Object.assign(nova.canvas, { width: w, height: h })
    const lugar = [-x * escala, -y * escala, L * lado * escala, A * lado * escala]
    nova.globalCompositeOperation = 'source-over'
    nova.clearRect(0, 0, w, h)
    for (const a of aVista) if (a.antes) nova.drawImage(a.img, ...naTela(a))
    if (onda.t < 1) {
      nova.globalCompositeOperation = 'destination-in'
      nova.drawImage(onda.mapas[0].canvas, ...lugar)
    }
    ctx.drawImage(nova.canvas, 0, 0)
    if (onda.t < 1) ctx.drawImage(onda.mapas[1].canvas, ...lugar)
    else terminarOnda()
    if (espera) respingar(ctx, [(onda.x - x) * escala, (onda.y - y) * escala], escala, agora - onda.nasceu)
  }
}

/** Enquanto a cidade alagada se pinta, o muro já espirra: o clique tem resposta na hora. */
function respingar(ctx, [x, y], escala, idade) {
  const r = Math.max(14, escala * (7 + 3 * Math.sin(idade / 90))) * Math.min(1, idade / 250)
  if (!r) return
  const nuvem = ctx.createRadialGradient(x, y, 0, x, y, r)
  nuvem.addColorStop(0, 'rgba(255, 255, 255, 0.9)')
  nuvem.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)')
  nuvem.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = nuvem
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

const distanciaDaCaixa = ([x0, y0, x1, y1], { x, y }) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))
const tocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
