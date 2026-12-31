/**
 * OS AZULEJOS na tela: quem pinta (Workers), a guarda dos prontos e o desenho deles. Enquanto um azulejo não chega, a
 * tela mostra o velho; se não há velho, o do nível de cima esticado. Nada aqui espera o pintor.
 */
import { entre } from '../../../cidades/fonte/contas.js'
import { LADO_DO_AZULEJO, PX, ladoEmQuadrados, niveisDoMapa } from '../../../cidades/fonte/cena.js'

const GUARDA = 420
/** Quanto a página trabalha de uma vez ao abrir, em ms, antes de deixar o navegador respirar. */
const FOLEGO = 16
/** O azulejo novo aparece por cima do velho neste tempo: a casa nasce, não pisca. */
const TROCA = 190
/** De quanto em quanto o mapa visto de longe se repinta enquanto a cidade cresce, em ms. */
const ESPERA_DE_LONGE = 900

/** Para chamar entre um pedaço e outro de um trabalho comprido: só espera quando o fôlego acabou. */
export function comFolego(folego = FOLEGO) {
  let desde = performance.now()
  return async () => {
    if (performance.now() - desde < folego) return
    await new Promise((ok) => setTimeout(ok))
    desde = performance.now()
  }
}

export function criarAzulejos({ mapa, codigoDoMotor, aoMudar }) {
  const guardados = new Map()
  const naMao = new Set()
  const niveis = niveisDoMapa(mapa)
  let versao = 0
  let fila = []
  let trocando = false
  const maos = abrirMaos()

  return { aprontar, mudar, desenhar, ocupado: () => naMao.size > 0 || fila.length > 0, trocando: () => trocando }

  function abrirMaos() {
    const quantas = entre((navigator.hardwareConcurrency || 4) - 1, 1, 4)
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

  /** Entrega as peças a cada pintor, uma imagem por vez, para a página não engasgar ao abrir. */
  async function aprontar(pecas) {
    const respirar = comFolego()
    for (const mao of maos) {
      for (const grupo of ['objetos', 'ladrilhos']) for (const imagem of pecas[grupo]) {
        mao.manda({ tipo: 'imagem', grupo, imagem })
        await respirar()
      }
      mao.manda({ tipo: 'plantas', plantas: pecas.plantas })
    }
  }

  /** A diferença vai a todos os pintores, e o que ela toca se repinta. */
  function mudar(diferenca, caixas) {
    versao += 1
    for (const mao of maos) mao.manda({ tipo: 'mudar', versao, ...diferenca })
    for (const a of guardados.values()) if (caixas.some((c) => tocam(c, a.caixa))) a.precisa = versao
    aoMudar()
  }

  function soltar(a) {
    for (const qual of ['img', 'antes']) {
      if (a[qual]) a[qual].close()
      a[qual] = null
    }
  }

  function chegou(mao, { chave, versao: pintada, imagem, erro }) {
    mao.livre = true
    naMao.delete(chave)
    const a = guardados.get(chave)
    if (erro) {
      console.error(erro)
      // Fica o desenho de antes até a cidade mudar ali: insistir só repetiria o erro.
      if (a) Object.assign(a, { versao: pintada, falhou: true })
    } else if (!a) imagem.close()
    else {
      if (a.antes) a.antes.close()
      a.antes = a.img
      Object.assign(a, { img: imagem, desde: performance.now(), versao: pintada, falhou: false })
    }
    distribuir()
    aoMudar()
  }

  /** Cada mão prefere sempre o mesmo pedaço da cidade: os telhados de lá ela já tem pintados. */
  function distribuir() {
    for (const mao of maos) {
      if (!mao.livre || !fila.length) continue
      const dela = fila.findIndex((a) => a.bairro % maos.length === mao.n)
      const [a] = fila.splice(Math.max(0, dela), 1)
      mao.livre = false
      naMao.add(a.chave)
      a.pedido = performance.now()
      mao.manda({ tipo: 'pintar', chave: a.chave, nivel: a.nivel, i: a.i, j: a.j })
    }
  }

  function azulejo(nivel, i, j) {
    const chave = `${nivel}|${i}|${j}`
    let a = guardados.get(chave)
    if (a) guardados.delete(chave)
    else {
      const l = ladoEmQuadrados(nivel)
      a = { chave, nivel, i, j, img: null, antes: null, desde: 0, pedido: 0, versao: 0, falhou: false, precisa: 1, caixa: [i * l, j * l, (i + 1) * l, (j + 1) * l], bairro: Math.floor(((i + 0.5) * l) / 51.2) + Math.floor(((j + 0.5) * l) / 51.2) * 2 }
    }
    guardados.set(chave, a)
    return a
  }

  const falta = (a) => (!a.img && !a.falhou) || a.versao < a.precisa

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
    if (!versao) return
    const { width: L, height: A } = ctx.canvas
    const { x, y, escala } = vista
    const nivel = entre(Math.round(Math.log2(PX / escala)), 0, niveis - 1)
    const janela = [x, y, x + L / escala, y + A / escala]
    const longe = daJanela(niveis - 1, [0, 0, mapa.largura, mapa.altura], 0)
    const volta = daJanela(nivel, janela, 1)
    const aVista = daJanela(nivel, janela, 0)
    const agora = performance.now()

    const deLonge = nivel === niveis - 1 ? longe : longe.filter((a) => !a.img || agora - a.pedido > ESPERA_DE_LONGE)
    fila = [...new Set([...aVista, ...deLonge, ...volta])].filter((a) => falta(a) && !naMao.has(a.chave))
    distribuir()

    ctx.save()
    ctx.beginPath()
    ctx.rect(...[-x * escala, -y * escala, mapa.largura * escala, mapa.altura * escala].map(Math.round))
    ctx.clip()
    ctx.imageSmoothingQuality = 'medium'
    trocando = false
    for (const a of aVista) {
      const lugar = lugarNaTela(a, vista)
      if (!a.img) {
        emprestar(ctx, a, lugar)
        continue
      }
      const t = a.antes ? (agora - a.desde) / TROCA : 1
      if (t >= 1) {
        if (a.antes) a.antes.close()
        a.antes = null
        ctx.drawImage(a.img, ...lugar)
        continue
      }
      ctx.drawImage(a.antes, ...lugar)
      ctx.globalAlpha = t
      ctx.drawImage(a.img, ...lugar)
      ctx.globalAlpha = 1
      trocando = true
    }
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
  }

  function lugarNaTela(a, { x, y, escala }) {
    const l = ladoEmQuadrados(a.nivel)
    const [px, py] = [Math.round((a.i * l - x) * escala), Math.round((a.j * l - y) * escala)]
    return [px, py, Math.round(((a.i + 1) * l - x) * escala) - px, Math.round(((a.j + 1) * l - y) * escala) - py]
  }

  /** O pedaço que falta, tirado do nível de cima e, se há, dos quatro de baixo. */
  function emprestar(ctx, a, [px, py, w, h]) {
    for (let n = a.nivel + 1; n < niveis; n += 1) {
      const passo = 2 ** (n - a.nivel)
      const pai = guardados.get(`${n}|${Math.floor(a.i / passo)}|${Math.floor(a.j / passo)}`)
      if (!pai || !pai.img) continue
      const s = LADO_DO_AZULEJO / passo
      ctx.drawImage(pai.img, (a.i % passo) * s, (a.j % passo) * s, s, s, px, py, w, h)
      break
    }
    if (a.nivel === 0) return
    for (let k = 0; k < 4; k += 1) {
      const [u, v] = [k & 1, k >> 1]
      const filho = guardados.get(`${a.nivel - 1}|${a.i * 2 + u}|${a.j * 2 + v}`)
      if (filho && filho.img) ctx.drawImage(filho.img, px + (u * w) / 2, py + (v * h) / 2, w / 2, h / 2)
    }
  }
}

const tocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
