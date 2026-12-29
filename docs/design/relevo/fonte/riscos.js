/**
 * OS RISCOS: o que vai por cima do mapa pintado. A maquete da montanha que ele está puxando, a beira do penhasco, o
 * pincel, o que está escolhido, as fichas e a altura escrita. Tudo passa por `v.naTela(x, y, z)`, que já sabe o jeito
 * de ver: aqui ninguém faz conta de tela.
 */
import { comprimento, entre, mistura } from './contas.js'
import {
  METROS_POR_ALTURA, alturaDaFicha, celulasDoTraco, contornoDoPenhasco, degrausDaMontanha, larguraDaFace, linhaDoRio, malhaDe, numerosDosAndares, preverPassagem,
} from './relevo.js'
import { quedaPerto } from './visao.js'

const LATAO = '#f3ba66'
const BRASA = '#f0897f'
const CLARO = 'rgba(255, 250, 238, 0.85)'
/** Barro da maquete por material: o topo e a parede. */
const BARRO = {
  grama: ['#93a062', '#6d645a'], terra: ['#c9a47c', '#7d5f49'], pedra: ['#cdc5b6', '#7b736a'], areia: ['#e3cc98', '#97784e'], neve: ['#eaf1f5', '#7f8b97'], vulcanica: ['#9a8d92', '#4f454c'],
}
const TINTA = { grama: '#7fae4e', terra: '#a47c58', pedra: '#b9b0a1', areia: '#dcc27f', neve: '#f2f7fb', vulcanica: '#5b4f57' }

const metros = (altura) => (altura * METROS_POR_ALTURA).toLocaleString('pt-BR')
export const dizerQueda = (q) => (q.semFundo ? 'Não dá para ver o fundo' : `Queda de ${metros(q.altura)} m (${q.altura} ${q.altura === 1 ? 'quadrado' : 'quadrados'})`)

/** Quantos pixels da maquete por meio quadrado: a montanha enorme se vê de longe e pede menos. */
const finura = (L, A) => (L * A > 9000 ? 2 : L * A > 4000 ? 3 : 4)

/** A mancha de um andar sem a escadinha dos meios quadrados: a média da vizinhança, cortada no meio. */
function contornoMacio({ L, A, degrau }, acima) {
  const fino = finura(L, A)
  const img = new ImageData(L * fino, A * fino)
  const media = new Float32Array(L * A)
  for (let j = 1; j < A - 1; j += 1) {
    for (let i = 1; i < L - 1; i += 1) {
      let n = 0
      for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) if (degrau[(j + b) * L + i + a] >= acima) n += 1
      media[j * L + i] = n / 9
    }
  }
  for (let y = 0; y < A * fino; y += 1) {
    const v = entre((y + 0.5) / fino - 0.5, 0, A - 1.001)
    const j = Math.floor(v)
    for (let x = 0; x < L * fino; x += 1) {
      const u = entre((x + 0.5) / fino - 0.5, 0, L - 1.001)
      const q = j * L + Math.floor(u)
      const cima = mistura(media[q], media[q + 1], u % 1)
      const m = mistura(cima, mistura(media[q + L], media[q + L + 1], u % 1), v % 1)
      if (m > 0.4) img.data[(y * L * fino + x) * 4 + 3] = entre((m - 0.4) * 5, 0, 1) * 255
    }
  }
  return img
}

export function criarRiscos({ mesa }) {
  /** A maquete guardada: só se refaz quando o puxão muda de verdade. */
  let maquete = { chave: '', andares: [], d: null }
  let numeros = { M: null, lista: [] }

  return { traco, escolhido, passando, pincel, fichas, anel, alturas, rotulo }

  // -------------------------------------------------------------- pena

  function caminho(ctx, v, pontos, fecha, z = null) {
    ctx.beginPath()
    for (const [x, y] of pontos) ctx.lineTo(...v.naTela(x, y, z === null ? v.chao(x, y) : z))
    if (fecha) ctx.closePath()
  }

  /** Risco claro com beira escura: aparece em cima de grama, pedra e água. */
  function riscar(ctx, v, cor, grossura) {
    Object.assign(ctx, { lineJoin: 'round', lineCap: 'round' })
    ctx.strokeStyle = 'rgba(12, 10, 8, 0.65)'
    ctx.lineWidth = (grossura + 2) * v.dpr
    ctx.stroke()
    ctx.strokeStyle = cor
    ctx.lineWidth = grossura * v.dpr
    ctx.stroke()
  }

  /** Um texto curto numa plaquinha, preso num ponto da tela. */
  function rotulo(ctx, v, [px, py], texto, cor = '#eceae4') {
    ctx.font = `600 ${13 * v.dpr}px 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif`
    const w = ctx.measureText(texto).width + 16 * v.dpr
    const h = 24 * v.dpr
    const x = entre(px - w / 2, 4, ctx.canvas.width - w - 4)
    const y = entre(py - h / 2, 4, ctx.canvas.height - h - 4)
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 7 * v.dpr)
    ctx.fillStyle = 'rgba(23, 19, 14, 0.94)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(224, 164, 74, 0.45)'
    ctx.lineWidth = v.dpr
    ctx.stroke()
    ctx.fillStyle = cor
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(texto, x + w / 2, y + h / 2 + v.dpr)
  }

  function retangulo({ a, b, largura }) {
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [nx, ny] = [(-(b[1] - a[1]) / l) * (largura / 2), ((b[0] - a[0]) / l) * (largura / 2)]
    return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]
  }

  // -------------------------------------------------------------- o que está sendo puxado

  /** `t`: o gesto em andamento (`tela.js`). Devolve o que não cabe (tudo ou uma parte), se ele soltasse agora. */
  function traco(ctx, v, t) {
    if (t.tipo === 'montanha') return aMontanha(ctx, v, t)
    if (t.tipo === 'penhasco') return oPenhasco(ctx, v, t)
    if (t.tipo === 'passagem') return aPassagem(ctx, v, t)
    if (t.tipo === 'rio') return oRio(ctx, v, t)
    if (t.tipo === 'lago' || t.tipo === 'material' || t.tipo === 'altura') return aMancha(ctx, v, t)
    return null
  }

  /** A maquete de barro: cada andar já na altura dele, no jeito de ver que está na tela. */
  function aMontanha(ctx, v, { x, y, raio, semente, z }) {
    const { montanha } = mesa.novo
    const chave = JSON.stringify([x, y, Math.round(raio * 4), semente, montanha])
    if (chave !== maquete.chave) maquete = moldar(chave, { ...montanha, x, y, raio, semente })
    const { d, andares } = maquete
    const por = (img, altura) => {
      const [x0, y0] = v.naTela(d.i0 / 2, d.j0 / 2, altura)
      const [x1, y1] = v.naTela((d.i0 + d.L) / 2, (d.j0 + d.A) / 2, altura)
      ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0)
    }
    ctx.imageSmoothingQuality = 'high'
    let baixo = 0
    andares.forEach(({ altura, claro, escuro, branco }, n) => {
      if (v.proj.vista === 'inclinada') for (let k = baixo; k < altura; k += 0.4) por(escuro, z + k)
      else {
        // Visto de cima a parede é um anel em volta do andar, com a sombra dele caindo para longe da luz.
        const longe = larguraDaFace(altura - baixo, 0) * v.escala
        const pousar = (dx, dy, forca) => {
          ctx.globalAlpha = forca
          ctx.translate(dx, dy)
          por(escuro, z + baixo)
          ctx.setTransform(1, 0, 0, 1, 0, 0)
        }
        pousar(longe * 0.9, longe * 1.4, 0.35)
        for (let k = 0; k < 12; k += 1) pousar(Math.cos((k / 6) * Math.PI) * longe * 0.7, Math.sin((k / 6) * Math.PI) * longe * 0.7, 1)
      }
      por(claro, z + altura)
      // Cada andar de cima é um pouco mais claro que o de baixo.
      if (n) {
        ctx.globalAlpha = Math.min(0.5, n * 0.16)
        por(branco, z + altura)
        ctx.globalAlpha = 1
      }
      baixo = altura
    })
    const [px, py] = v.naTela(x, y, z + baixo)
    rotulo(ctx, v, [px, py], `${baixo ? `+${baixo}` : 'pequena demais'}${andares.length > 1 ? `, ${andares.length} andares` : ''}`)
    return null

    function moldar(nome, m) {
      const conta = degrausDaMontanha(m)
      const forma = (molde, cor) => {
        const c = document.createElement('canvas')
        Object.assign(c, { width: molde.width, height: molde.height })
        const cc = c.getContext('2d')
        cc.putImageData(molde, 0, 0)
        cc.globalCompositeOperation = 'source-in'
        cc.fillStyle = cor
        cc.fillRect(0, 0, c.width, c.height)
        return c
      }
      const cores = BARRO[m.material]
      return { chave: nome, d: conta, andares: conta.meios.map((a) => {
        const molde = contornoMacio(conta, a.altura)
        return { altura: a.altura, claro: forma(molde, cores[0]), escuro: forma(molde, cores[1]), branco: forma(molde, '#fff8e4') }
      }) }
    }
  }

  function oPenhasco(ctx, v, { pontos, lado }) {
    const { altura, fundo } = mesa.novo.penhasco
    if (pontos.length > 1) {
      caminho(ctx, v, contornoDoPenhasco({ linha: pontos, lado, fundo }), true)
      ctx.fillStyle = 'rgba(243, 186, 102, 0.24)'
      ctx.fill()
    }
    hachura(ctx, v, pontos, lado, LATAO)
    const m = Math.floor(pontos.length / 2)
    const a = pontos[Math.max(0, m - 1)]
    const b = pontos[Math.min(pontos.length - 1, m + 1)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [x, y] = [pontos[m][0] + ((b[1] - a[1]) / l) * 3 * lado, pontos[m][1] - ((b[0] - a[0]) / l) * 3 * lado]
    rotulo(ctx, v, v.naTela(x, y, v.chao(x, y)), `+${altura} deste lado (F vira)`)
    return null
  }

  /** O sinal de barranco dos mapas: a beira com dentes para o lado que desce. */
  function hachura(ctx, v, pontos, lado, cor) {
    caminho(ctx, v, pontos, false)
    let resto = 0
    for (let k = 1; k < pontos.length; k += 1) {
      const [a, b] = [pontos[k - 1], pontos[k]]
      const l = comprimento(b[0] - a[0], b[1] - a[1])
      for (let s = resto; s < l; s += 1.6) {
        const [x, y] = [mistura(a[0], b[0], s / l), mistura(a[1], b[1], s / l)]
        ctx.moveTo(...v.naTela(x, y, v.chao(x, y)))
        const [fx, fy] = [x - ((b[1] - a[1]) / l) * 0.8 * lado, y + ((b[0] - a[0]) / l) * 0.8 * lado]
        ctx.lineTo(...v.naTela(fx, fy, v.chao(fx, fy)))
        resto = s + 1.6 - l
      }
    }
    riscar(ctx, v, cor, 2)
  }

  function aPassagem(ctx, v, { a, b }) {
    const { faixas, faltou, recusa, aviso } = preverPassagem(mesa.estado, a, b, mesa.novo.passagem)
    caminho(ctx, v, [a, b], false)
    ctx.setLineDash([6 * v.dpr, 6 * v.dpr])
    riscar(ctx, v, recusa ? BRASA : LATAO, 2)
    ctx.setLineDash([])
    for (const f of faixas) {
      const [za, zb] = [f.de ?? v.chao(...f.a), f.para ?? v.chao(...f.b)]
      const cantos = retangulo(f).map(([x, y], i) => v.naTela(x, y, i === 0 || i === 3 ? za : zb))
      ctx.beginPath()
      for (const p of cantos) ctx.lineTo(...p)
      ctx.closePath()
      ctx.fillStyle = 'rgba(243, 186, 102, 0.42)'
      ctx.fill()
      riscar(ctx, v, LATAO, 1.5)
      rotulo(ctx, v, v.naTela((f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2, (za + zb) / 2), `${Math.round(za)} a ${Math.round(zb)}`)
    }
    // O andar em que não cabe fica marcado no lugar dele: sem isso a escada pela metade parece inteira.
    for (const f of faltou) {
      const [p, q] = [v.naTela(...f.a, f.de), v.naTela(...f.b, f.para)]
      ctx.beginPath()
      ctx.moveTo(...p)
      ctx.lineTo(...q)
      riscar(ctx, v, BRASA, 4)
      // Uma linha acima: num andar estreito ele cairia em cima do número da escada que coube.
      rotulo(ctx, v, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 28 * v.dpr], `${f.de} a ${f.para}: não cabe`, BRASA)
    }
    return recusa || aviso
  }

  function oRio(ctx, v, { pontos }) {
    const { largura } = mesa.novo.agua
    const linha = pontos.length > 1 ? linhaDoRio({ linha: pontos }) : pontos
    caminho(ctx, v, linha, false)
    Object.assign(ctx, { lineJoin: 'round', lineCap: 'round', strokeStyle: 'rgba(58, 140, 148, 0.72)', lineWidth: largura * v.escala })
    ctx.stroke()
    ctx.strokeStyle = 'rgba(214, 240, 236, 0.9)'
    ctx.lineWidth = 1.5 * v.dpr
    ctx.stroke()
    if (linha.length > 1) {
      const desce = v.chao(...linha[0]) >= v.chao(...linha[linha.length - 1])
      const [fim, antes] = desce ? [linha[linha.length - 1], linha[Math.max(0, linha.length - 4)]] : [linha[0], linha[Math.min(linha.length - 1, 3)]]
      const [px, py] = v.naTela(...fim, v.chao(...fim))
      const [qx, qy] = v.naTela(...antes, v.chao(...antes))
      const g = Math.atan2(py - qy, px - qx)
      ctx.beginPath()
      for (const lado of [2.5, -2.5]) {
        ctx.moveTo(px, py)
        ctx.lineTo(px + Math.cos(g + lado) * 14 * v.dpr, py + Math.sin(g + lado) * 14 * v.dpr)
      }
      riscar(ctx, v, '#d6f0ec', 2.5)
    }
    return null
  }

  /** O que o pincel já cobriu, enquanto o mapa de verdade não chega. */
  function aMancha(ctx, v, { tipo, pontos }) {
    const { tamanho } = mesa.novo[tipo === 'lago' ? 'agua' : tipo]
    const { largura } = mesa.estado
    ctx.fillStyle = { lago: 'rgb(58, 140, 148)', altura: LATAO, material: TINTA[mesa.novo.material.material] }[tipo]
    ctx.globalAlpha = { lago: 0.7, altura: 0.2, material: 0.45 }[tipo]
    const lado = Math.ceil(v.escala / 2) + 1
    // Um caminho só: quadradinho por cima de quadradinho não escurece duas vezes.
    ctx.beginPath()
    for (const q of celulasDoTraco(mesa.estado, pontos, tamanho)) {
      const [x, y] = [(q % (largura * 2)) / 2, Math.floor(q / (largura * 2)) / 2]
      const [px, py] = v.naTela(x, y, v.chao(x + 0.25, y + 0.25))
      ctx.rect(Math.round(px), Math.round(py), lado, lado)
    }
    ctx.fill()
    ctx.globalAlpha = 1
    return null
  }

  // -------------------------------------------------------------- pincel, escolha e o que está debaixo do mouse

  function pincel(ctx, v, [x, y], { inverte }) {
    const f = mesa.ferramenta
    const { altura, agua, material } = mesa.novo
    if (f !== 'altura' && f !== 'material' && !(f === 'agua' && agua.tipo === 'lago')) return
    const r = (f === 'altura' ? altura : f === 'agua' ? agua : material).tamanho / 2
    const z = v.chao(x, y)
    caminho(ctx, v, Array.from({ length: 48 }, (_, k) => [x + Math.cos((k / 24) * Math.PI) * r, y + Math.sin((k / 24) * Math.PI) * r]), true, z)
    riscar(ctx, v, f === 'altura' ? LATAO : f === 'agua' ? '#8fd6d2' : TINTA[material.material], 2)
    if (f !== 'altura') return
    const h = Math.round(z)
    const vai = entre(h + (altura.desce !== inverte ? -altura.degrau : altura.degrau), -5, 20)
    const [px, py] = v.naTela(x, y - r, z)
    rotulo(ctx, v, [px, py - 18 * v.dpr], `${h} vira ${vai}`)
  }

  /** O contorno de fora de uma montanha, em raios a partir do meio. */
  function voltaDaMontanha(f) {
    const d = degrausDaMontanha(f)
    return Array.from({ length: 96 }, (_, k) => {
      const [dx, dy] = [Math.cos((k / 48) * Math.PI), Math.sin((k / 48) * Math.PI)]
      let s = f.raio * 2
      while (s > 1) {
        const [i, j] = [Math.floor((f.x + dx * s) * 2) - d.i0, Math.floor((f.y + dy * s) * 2) - d.j0]
        if (i >= 0 && j >= 0 && i < d.L && j < d.A && d.degrau[j * d.L + i]) break
        s -= 0.25
      }
      return [f.x + dx * s, f.y + dy * s]
    })
  }

  function contornar(ctx, v, coisa, cor, grossura) {
    const M = malhaDe(mesa.estado)
    if (coisa.tipo === 'ficha' || coisa.tipo === 'peca') {
      const c = (coisa.tipo === 'ficha' ? mesa.estado.fichas : mesa.estado.pecas).find((p) => p.id === coisa.id)
      if (!c) return
      ctx.beginPath()
      ctx.arc(...v.naTela(c.x, c.y, coisa.tipo === 'ficha' ? alturaDaFicha(M, c) : v.chao(c.x, c.y)), (coisa.tipo === 'ficha' ? 0.62 : 1) * v.escala, 0, Math.PI * 2)
      riscar(ctx, v, cor, grossura)
      return
    }
    const f = mesa.estado.formas.find((p) => p.id === coisa.id)
    if (!f) return
    if (f.tipo === 'montanha') caminho(ctx, v, voltaDaMontanha(f), true, M.coube.get(f.id)?.base ?? 0)
    else if (f.tipo === 'penhasco') {
      hachura(ctx, v, f.linha, f.lado, cor)
      caminho(ctx, v, contornoDoPenhasco(f), true)
      ctx.setLineDash([8 * v.dpr, 7 * v.dpr])
      riscar(ctx, v, cor, grossura)
      ctx.setLineDash([])
      return
    } else if (f.tipo === 'rio') {
      const linha = linhaDoRio(f)
      for (const lado of [1, -1]) {
        caminho(ctx, v, paralela(linha, (lado * f.largura) / 2), false)
        riscar(ctx, v, cor, grossura)
      }
      return
    } else if (f.tipo === 'ponte' || f.tipo === 'passagem') {
      const [za, zb] = f.tipo === 'ponte' ? [M.pontes.find((p) => p.id === f.id)?.za ?? 0, M.pontes.find((p) => p.id === f.id)?.zb ?? 0] : [f.de, f.para]
      ctx.beginPath()
      retangulo(f).forEach(([x, y], i) => ctx.lineTo(...v.naTela(x, y, i === 0 || i === 3 ? za : zb)))
      ctx.closePath()
    } else {
      const [L] = [mesa.estado.largura * 2]
      const [sx, sy] = f.celulas.reduce((s, q) => [s[0] + (q % L), s[1] + Math.floor(q / L)], [0, 0]).map((s) => (s / f.celulas.length + 0.5) / 2)
      ctx.beginPath()
      ctx.arc(...v.naTela(sx, sy, v.chao(sx, sy)), Math.sqrt(f.celulas.length / 4 / Math.PI) * v.escala, 0, Math.PI * 2)
    }
    if (f.tipo === 'montanha') ctx.setLineDash([9 * v.dpr, 7 * v.dpr])
    riscar(ctx, v, cor, grossura)
    ctx.setLineDash([])
  }

  function escolhido(ctx, v) {
    return mesa.escolhido && contornar(ctx, v, mesa.escolhido, LATAO, 2)
  }
  function passando(ctx, v, coisa) {
    return contornar(ctx, v, coisa, mesa.ferramenta === 'apagar' ? BRASA : CLARO, 1.5)
  }

  // -------------------------------------------------------------- fichas

  /**
   * As fichas de uma camada: `lista` = `[{ x, y, z, cor, dela }]`. Quem está atrás de uma montanha, na vista inclinada,
   * vira um anel fraco: dá para saber que está ali sem parecer que flutua.
   */
  /** A ficha que está atrás da montanha ou embaixo da ponte: só o contorno, para ninguém a perder de vista. */
  function anel(ctx, v, f) {
    const [px, py] = v.naTela(f.x, f.y, f.z)
    const r = Math.max(5 * v.dpr, 0.44 * v.escala * v.cresce(f.z))
    ctx.beginPath()
    ctx.arc(px, py - (v.proj.vista === 'inclinada' ? r * 0.45 : 0), r, 0, Math.PI * 2)
    ctx.lineWidth = 4 * v.dpr
    ctx.strokeStyle = 'rgba(12, 10, 8, 0.6)'
    ctx.stroke()
    ctx.setLineDash([3.5 * v.dpr, 2.5 * v.dpr])
    ctx.lineWidth = 2 * v.dpr
    ctx.strokeStyle = f.cor
    ctx.stroke()
    ctx.setLineDash([])
  }

  function fichas(ctx, v, lista) {
    for (const f of [...lista].sort((a, b) => a.y - b.y)) {
      const [px, py] = v.naTela(f.x, f.y, f.z)
      const r = Math.max(5 * v.dpr, 0.44 * v.escala * v.cresce(f.z))
      const deLado = v.proj.vista === 'inclinada'
      if (v.tapado(f.x, f.y, f.z)) {
        anel(ctx, v, f)
        continue
      }
      ctx.beginPath()
      if (deLado) ctx.ellipse(px + r * 0.2, py + r * 0.35, r * 1.05, r * 0.6, 0, 0, Math.PI * 2)
      else ctx.arc(px + r * 0.2, py + r * 0.32, r * 1.08, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(10, 28, 40, 0.42)'
      ctx.fill()
      const y = deLado ? py - r * 0.45 : py
      ctx.beginPath()
      ctx.arc(px, y, r, 0, Math.PI * 2)
      ctx.fillStyle = f.cor
      ctx.fill()
      ctx.lineWidth = Math.max(1.5 * v.dpr, r * 0.16)
      ctx.strokeStyle = f.dela ? '#fff' : 'rgba(20, 16, 12, 0.85)'
      ctx.stroke()
    }
  }

  /** Um número por andar, no meio dele: só o mestre vê. */
  function alturas(ctx, v) {
    const M = malhaDe(mesa.estado)
    if (numeros.M !== M) numeros = { M, lista: numerosDosAndares(M, v.escala / v.dpr < 12 ? 90 : 24) }
    for (const n of numeros.lista) rotulo(ctx, v, v.naTela(n.x, n.y, n.altura), n.altura > 0 ? `+${n.altura}` : String(n.altura))
  }
}

/** A queda ao lado de uma ficha do mestre, já em palavras; `null` longe da beira. */
export function quedaDaFicha(estado, ficha) {
  const q = quedaPerto(malhaDe(estado), ficha)
  return q ? dizerQueda(q) : null
}

/** A linha deslocada para o lado. */
function paralela(linha, d) {
  return linha.map((p, i) => {
    const a = linha[Math.max(0, i - 1)]
    const b = linha[Math.min(linha.length - 1, i + 1)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d]
  })
}
