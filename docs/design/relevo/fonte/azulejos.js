/**
 * OS AZULEJOS na tela: quem pinta (Workers), a guarda dos prontos e o desenho deles no quadro, nos três jeitos de ver.
 * Enquanto um azulejo não chega, a tela mostra o velho; se não há velho, o de outro nível esticado. Nada aqui espera o
 * pintor.
 */
import { entre } from './contas.js'
import { LADO_DO_AZULEJO, LUZES, NIVEIS, PX, ladoEmQuadrados } from './cena.js'
import { CRESCE, MARGEM_DE_CIMA } from './vistas.js'

/** Memória das imagens prontas, em bytes. */
const GUARDA = 120 * 1024 * 1024
/** Quanto a onda espera por um azulejo atrasado antes de passar por cima dele. */
const PACIENCIA = 900
/** Beira macia da onda, em quadrados. */
const MACIO = 5
/** Até onde uma mudança de altura mexe em volta: a distância da beira e a sombra comprida. */
const EM_VOLTA = [10, 14, 9, 9]

const agoraMesmo = () => performance.now()
const suaviza = (t) => 1 - (1 - t) ** 3

export function criarAzulejos({ pecas, codigoDoMotor, aoMudar }) {
  const guardados = new Map()
  const naMao = new Set()
  const nova = document.createElement('canvas').getContext('2d')
  let cena = null
  let vista = 'pintado'
  let peso = 0
  let versao = 0
  /** Azulejo pintado antes desta versão é de outra pessoa (mestre ou jogadora) e vai para o lixo. */
  let valeDesde = 0
  let fila = []
  let onda = null

  const maos = abrirMaos()
  for (const mao of maos) mao.manda({ tipo: 'pecas', pecas })

  return { trocarCena, trocarVista, limpar, desenhar, pontes, ondaViva: () => onda !== null }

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
    mao.manda = (msg) => (msg.tipo === 'pintar' || msg.tipo === 'ponte' ? requestAnimationFrame(() => falso.onmessage({ data: msg })) : falso.onmessage({ data: msg }))
    return mao
  }

  /**
   * Cena nova. `caixas` são os lugares que mudaram (sem elas, tudo). `efeito`: `{ x, y, dura }` abre um círculo a partir
   * do gesto, em medida de tela; sem `dura`, tudo troca de uma vez quando estiver pronto.
   */
  function trocarCena(novaCena, caixas, efeito = null) {
    versao += 1
    cena = novaCena
    for (const mao of maos) mao.manda({ tipo: 'cena', versao, cena, caixas })
    terminarOnda()
    for (const a of guardados.values()) if (!a.ponte && (!caixas || caixas.some((c) => tocam(c, a.caixa)))) a.precisa = versao
    onda = { x: 0, y: 0, dura: 0, ...efeito, raio: 60, nasceu: agoraMesmo(), t: 0, ultimo: agoraMesmo() }
    if (caixas && efeito) onda.raio = MACIO + caixas.reduce((r, c) => Math.max(r, Math.hypot(Math.max(Math.abs(c[0] - efeito.x), Math.abs(c[2] - efeito.x)), Math.max(Math.abs(c[1] - margem() - efeito.y), Math.abs(c[3] - efeito.y)))), 0)
    aoMudar()
  }

  /** Outro jeito de ver: os azulejos do jeito de antes ficam guardados, trocar de volta é na hora. */
  function trocarVista(qual) {
    vista = qual
    terminarOnda()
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

  function fechar(partes) {
    for (const p of partes || []) {
      p.imagem.close()
      peso -= p.L * p.A * 4
    }
  }
  function soltar(a) {
    fechar(a.partes)
    fechar(a.antes)
    a.partes = null
    a.antes = null
  }

  function terminarOnda() {
    onda = null
    for (const a of guardados.values()) {
      if (!a.antes) continue
      fechar(a.antes)
      a.antes = null
    }
  }

  function chegou(mao, { chave, versao: pintada, partes }) {
    mao.livre = true
    naMao.delete(chave)
    for (const p of partes) peso += p.L * p.A * 4
    const a = guardados.get(chave)
    if (!a || pintada < valeDesde) fechar(partes)
    else {
      if (a.partes && onda && !a.antes && !a.ponte) a.antes = a.partes
      else fechar(a.partes)
      a.partes = partes
      a.versao = pintada
    }
    distribuir()
    aoMudar()
  }

  /** Cada mão prefere sempre o mesmo canto do mapa: as distâncias de lá ela já tem contadas. */
  function distribuir() {
    for (const mao of maos) {
      if (!mao.livre || !fila.length) continue
      const dela = fila.findIndex((a) => a.bairro % maos.length === mao.n)
      const [a] = fila.splice(Math.max(0, dela), 1)
      mao.livre = false
      naMao.add(a.chave)
      mao.manda(a.ponte ? { tipo: 'ponte', chave: a.chave, vista: a.vista, nivel: a.nivel, ponte: a.ponte } : { tipo: 'pintar', chave: a.chave, vista: a.vista, nivel: a.nivel, i: a.i, j: a.j })
    }
  }

  function margem() {
    return vista === 'inclinada' ? MARGEM_DE_CIMA : 0
  }

  /** `[x0, y0, x1, y1]` do azulejo na tela, em quadrados. */
  function lugar({ nivel, i, j }) {
    const l = ladoEmQuadrados(nivel)
    return [i * l, j * l - margem(), (i + 1) * l, (j + 1) * l - margem()]
  }

  function azulejo(nivel, i, j) {
    const chave = `${vista}|${nivel}|${i}|${j}`
    let a = guardados.get(chave)
    if (a) guardados.delete(chave)
    else {
      const [x0, y0, x1, y1] = lugar({ nivel, i, j })
      const caixa = [x0 - EM_VOLTA[0], y0 - EM_VOLTA[1], x1 + EM_VOLTA[2], y1 + EM_VOLTA[3] + margem()]
      a = { chave, vista, nivel, i, j, partes: null, antes: null, versao: 0, precisa: valeDesde, caixa, bairro: Math.floor((x0 + x1) / 2 / 16) + Math.floor((y0 + y1 + margem()) / 2 / 16) * 2 }
    }
    guardados.set(chave, a)
    return a
  }

  function falta(a) {
    return !a.partes || a.versao < a.precisa
  }

  /** Os azulejos de um nível que tocam a janela, do meio para fora. */
  function daJanela(nivel, [x0, y0, x1, y1], folga) {
    const l = ladoEmQuadrados(nivel)
    const m = margem()
    const lista = []
    const ate = (v, limite) => entre(v, 0, Math.ceil(limite / l) - 1)
    for (let j = ate(Math.floor((y0 + m) / l) - folga, cena.altura + m); j <= ate(Math.floor((y1 + m) / l) + folga, cena.altura + m); j += 1) {
      for (let i = ate(Math.floor(x0 / l) - folga, cena.largura); i <= ate(Math.floor(x1 / l) + folga, cena.largura); i += 1) lista.push([i, j, Math.hypot((i + 0.5) * l - (x0 + x1) / 2, (j + 0.5) * l - m - (y0 + y1) / 2)])
    }
    return lista.sort((a, b) => a[2] - b[2]).map(([i, j]) => azulejo(nivel, i, j))
  }

  /**
   * `camera`: o canto de cima à esquerda (em quadrados da tela) e quantos pixels tem um quadrado. `olho`: o centro da
   * paralaxe e a altura que a vista tem em foco.
   */
  function desenhar(ctx, camera, olho) {
    const { width: L, height: A } = ctx.canvas
    const { x, y, escala } = camera
    const nivel = entre(Math.round(Math.log2(PX / escala)), 0, NIVEIS - 1)
    const janela = janelaNoMapa([x, y, x + L / escala, y + A / escala], olho)
    const longe = daJanela(NIVEIS - 1, [0, -margem(), cena.largura, cena.altura], 0)
    const volta = daJanela(nivel, janela, 1)
    const aVista = daJanela(nivel, janela, 0)
    // Quem está perto do gesto é pintado primeiro: a onda sai dali e só anda até onde já há azulejo novo.
    if (onda && onda.dura) aVista.sort((a, b) => distanciaDaCaixa(lugar(a), onda) - distanciaDaCaixa(lugar(b), onda))
    fila = [...new Set([...aVista, ...longe, ...volta])].filter((a) => falta(a) && !naMao.has(a.chave))
    distribuir()

    ctx.save()
    ctx.beginPath()
    ctx.rect(Math.round(-x * escala), Math.round((-margem() - y) * escala), Math.round(cena.largura * escala), Math.round((cena.altura + margem()) * escala))
    ctx.clip()
    ctx.imageSmoothingQuality = 'medium'
    compor(ctx, aVista, camera, olho, true)
    if (onda) desenharOnda(ctx, aVista, camera, olho)
    ctx.restore()

    if (peso > GUARDA) {
      const usados = new Set([...aVista, ...longe])
      for (const [chave, a] of guardados) {
        if (peso <= GUARDA) break
        if (usados.has(a) || naMao.has(chave) || a.ponte) continue
        soltar(a)
        guardados.delete(chave)
      }
    }
    return { nivel, prontos: aVista.every((a) => !falta(a)) }
  }

  /** Que pedaço do mapa aparece na janela: em andares cada altura abre um pouco mais ou um pouco menos. */
  function janelaNoMapa([x0, y0, x1, y1], { cx, cy }) {
    if (vista !== 'andares') return [x0, y0, x1, y1]
    const lados = [1 + CRESCE * -5, 1 + CRESCE * 20]
    const de = (v, c) => lados.map((k) => c + (v - c) / k)
    return [Math.min(...de(x0, cx)), Math.min(...de(y0, cy)), Math.max(...de(x1, cx)), Math.max(...de(y1, cy))]
  }

  /** Põe na tela as partes de cada azulejo, da altura mais baixa para a mais alta, com um véu de névoa entre elas. */
  function compor(ctx, aVista, { x, y, escala }, { cx, cy, foco }, velhas) {
    const porAltura = new Map()
    for (const a of aVista) {
      for (const p of pedacosDe(a, velhas)) {
        if (!porAltura.has(p.z)) porAltura.set(p.z, [])
        porAltura.get(p.z).push(p)
      }
    }
    const [r, g, b] = LUZES[cena.hora].nevoa
    const emAndares = vista === 'andares'
    let primeira = true
    for (const z of [...porAltura.keys()].sort((a, b) => a - b)) {
      if (emAndares && !primeira && cena.nevoa > 0 && z < foco + 1) {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${cena.nevoa * (1 - Math.exp(-Math.max(0, foco + 1 - z) / 5)) * 0.42})`
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      }
      primeira = false
      const k = emAndares ? 1 + CRESCE * z : 1
      const px = (v) => Math.round((cx + (v - cx) * k - x) * escala)
      const py = (v) => Math.round((cy + (v - cy) * k - y) * escala)
      for (const p of porAltura.get(z)) {
        const [a0, b0] = [px(p.x0), py(p.y0)]
        ctx.drawImage(p.imagem, p.u, p.v, p.w, p.h, a0, b0, px(p.x1) - a0, py(p.y1) - b0)
      }
    }
  }

  /** As imagens que cobrem um azulejo: as dele ou, se faltam, as do nível de cima ou as dos quatro de baixo. */
  function pedacosDe(a, velhas) {
    const dele = (velhas && a.antes) || a.partes
    if (dele) return dele.map((p) => inteiro(a, p))
    for (let n = a.nivel + 1; n < NIVEIS; n += 1) {
      const passo = 2 ** (n - a.nivel)
      const pai = guardados.get(`${vista}|${n}|${Math.floor(a.i / passo)}|${Math.floor(a.j / passo)}`)
      if (!pai || !pai.partes) continue
      const s = LADO_DO_AZULEJO / passo
      const corte = [(a.i % passo) * s, (a.j % passo) * s, s]
      return pai.partes.map((p) => recortado(pai, p, corte)).filter(Boolean)
    }
    if (a.nivel === 0) return []
    return [0, 1, 2, 3].flatMap((k) => {
      const filho = guardados.get(`${vista}|${a.nivel - 1}|${a.i * 2 + (k & 1)}|${a.j * 2 + (k >> 1)}`)
      return filho && filho.partes ? filho.partes.map((p) => inteiro(filho, p)) : []
    })
  }

  function inteiro(a, p) {
    const [x0, y0] = lugar(a)
    const passo = ladoEmQuadrados(a.nivel) / LADO_DO_AZULEJO
    return { z: p.z, imagem: p.imagem, u: 0, v: 0, w: p.L, h: p.A, x0: x0 + p.x * passo, y0: y0 + p.y * passo, x1: x0 + (p.x + p.L) * passo, y1: y0 + (p.y + p.A) * passo }
  }

  function recortado(pai, p, [cx, cy, s]) {
    const [u0, v0, u1, v1] = [Math.max(cx, p.x), Math.max(cy, p.y), Math.min(cx + s, p.x + p.L), Math.min(cy + s, p.y + p.A)]
    if (u1 <= u0 || v1 <= v0) return null
    const [x0, y0] = lugar(pai)
    const passo = ladoEmQuadrados(pai.nivel) / LADO_DO_AZULEJO
    return { z: p.z, imagem: p.imagem, u: u0 - p.x, v: v0 - p.y, w: u1 - u0, h: v1 - v0, x0: x0 + u0 * passo, y0: y0 + v0 * passo, x1: x0 + u1 * passo, y1: y0 + v1 * passo }
  }

  function desenharOnda(ctx, aVista, camera, olho) {
    const agora = agoraMesmo()
    const atrasado = agora - onda.nasceu < PACIENCIA ? aVista.find(falta) : null
    if (atrasado && !onda.dura) return
    const limite = atrasado ? distanciaDaCaixa(lugar(atrasado), onda) : Infinity
    const seguinte = onda.dura ? Math.min(1, onda.t + (agora - onda.ultimo) / onda.dura) : 1
    if (suaviza(seguinte) * onda.raio <= limite) onda.t = seguinte
    onda.ultimo = agora
    const { t } = onda
    if (t === 1) {
      terminarOnda()
      ctx.fillStyle = '#0c0c0e'
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      compor(ctx, aVista, camera, olho, false)
      return
    }
    const { width: L, height: A } = ctx.canvas
    if (nova.canvas.width !== L || nova.canvas.height !== A) Object.assign(nova.canvas, { width: L, height: A })
    nova.globalCompositeOperation = 'source-over'
    nova.clearRect(0, 0, L, A)
    compor(nova, aVista, camera, olho, false)
    const { x, y, escala } = camera
    const raio = Math.max(1, suaviza(t) * onda.raio * escala)
    const roda = nova.createRadialGradient((onda.x - x) * escala, (onda.y - y) * escala, Math.max(0, raio - MACIO * escala), (onda.x - x) * escala, (onda.y - y) * escala, raio)
    roda.addColorStop(0, '#000')
    roda.addColorStop(1, 'transparent')
    nova.globalCompositeOperation = 'destination-in'
    nova.fillStyle = roda
    nova.fillRect(0, 0, L, A)
    ctx.drawImage(nova.canvas, 0, 0)
  }

  /** As pontes, soltas por cima dos azulejos. O nível que falta é emprestado de outro já pronto. */
  function pontes(ctx, { x, y, escala }, { cx, cy }, nivel) {
    const vivas = new Set()
    const luz = `${cena.hora}|${cena.hora === 'noite' ? JSON.stringify(cena.fogos) : ''}`
    let prontas = true
    for (const p of cena.pontes) {
      const nome = `ponte|${vista}|${JSON.stringify(p)}|${luz}`
      const chave = `${nome}|${nivel}`
      if (!guardados.has(chave)) guardados.set(chave, { chave, nome, ponte: p, vista, nivel, partes: null, antes: null, versao: 0, precisa: 0, bairro: 0 })
      const a = guardados.get(chave)
      vivas.add(nome)
      let mostra = a
      if (!a.partes) {
        prontas = false
        if (!naMao.has(chave) && !fila.includes(a)) fila.unshift(a)
        mostra = [...guardados.values()].find((v) => v.nome === nome && v.partes)
      }
      if (!mostra) continue
      const f = mostra.partes[0]
      const k = vista === 'andares' ? 1 + CRESCE * f.z : 1
      ctx.drawImage(f.imagem, (cx + (f.x - cx) * k - x) * escala, (cy + (f.y - cy) * k - y) * escala, f.L * f.passo * k * escala, f.A * f.passo * k * escala)
    }
    // Ponte que saiu ou mudou de lugar não volta: a imagem dela vai embora.
    for (const [chave, a] of guardados) {
      if (!a.ponte || a.vista !== vista || vivas.has(a.nome) || naMao.has(chave)) continue
      soltar(a)
      guardados.delete(chave)
    }
    distribuir()
    return prontas
  }
}

const distanciaDaCaixa = ([x0, y0, x1, y1], { x, y }) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))
const tocam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]
