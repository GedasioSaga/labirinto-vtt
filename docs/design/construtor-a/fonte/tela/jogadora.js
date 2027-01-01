/**
 * VER COMO JOGADORA: só o que ela conhece. O que a ficha dela enxerga agora aparece claro, o que ela já viu fica na
 * memória, e o resto é névoa. O bairro que o mestre marcou como conhecido já começa na memória, com o nome que ele
 * escreveu. Nada mais do mestre chega aqui: nem nome de morador, nem casa que ela nunca viu.
 */
import { comprimento, dentroDoContorno, entre } from '../../../cidades/fonte/contas.js'
import { cantosDaCasa, contornoDoBairro } from '../cidade.js'
import { meioDoContorno } from '../arruar.js'
import { tituloDaCasa } from '../vestir.js'
import { alvoEm } from './selecao.js'

/** Até onde ela enxerga e quantos raios saem dela. */
const [ALCANCE, RAIOS] = [30, 150]
const PASSO = 0.55
/** Quadrados por casa da memória. */
const GRAO = 1.5
const ANDA = 9
/** Anda isto antes de olhar de novo. */
const OLHA_A_CADA = 0.7
const NEVOA = [12, 11, 12]
/** Em volta de cada casa de um bairro conhecido sem contorno, em quadrados. */
const EM_VOLTA = 9

export function criarJogadora(app, inicio) {
  const { c } = app
  const [L, A] = [Math.ceil(c.mesa.largura / GRAO), Math.ceil(c.mesa.altura / GRAO)]
  const memoria = new OffscreenCanvas(L, A)
  const doQueViu = memoria.getContext('2d')
  const nevoa = new OffscreenCanvas(1, 1)
  const daNevoa = nevoa.getContext('2d')
  const ela = { x: inicio[0], y: inicio[1], para: null, olhou: null }
  let vista = []
  const conhecidas = new Set()
  let balao = null

  function parede(x, y) {
    const ponto = [x, y, x, y]
    for (const { casa } of c.casas.perto(ponto)) if (dentroDoContorno(cantosDaCasa(casa), x, y)) return casa.id
    for (const s of c.muros.perto(ponto)) {
      const l = comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1
      const u = entre(((x - s.a[0]) * (s.b[0] - s.a[0]) + (y - s.a[1]) * (s.b[1] - s.a[1])) / l, 0, l)
      if (comprimento(x - s.a[0] - ((s.b[0] - s.a[0]) / l) * u, y - s.a[1] - ((s.b[1] - s.a[1]) / l) * u) < s.r && !c.ruas.perto(ponto).some((r) => naRua(r, x, y))) return -1
    }
    return 0
  }
  const naRua = (s, x, y) => {
    const l = comprimento(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1
    const u = entre(((x - s.a[0]) * (s.b[0] - s.a[0]) + (y - s.a[1]) * (s.b[1] - s.a[1])) / l, 0, l)
    return comprimento(x - s.a[0] - ((s.b[0] - s.a[0]) / l) * u, y - s.a[1] - ((s.b[1] - s.a[1]) / l) * u) < s.r
  }

  /** O que ela já sabe da cidade antes de andar. */
  const nomes = []
  for (const z of c.mesa.t.zonas.values()) {
    if (!z.conhecida) continue
    doQueViu.fillStyle = '#fff'
    doQueViu.beginPath()
    if (z.p) {
      const contorno = contornoDoBairro(z)
      contorno.forEach(([x, y], k) => (k ? doQueViu.lineTo(x / GRAO, y / GRAO) : doQueViu.moveTo(x / GRAO, y / GRAO)))
      if (z.nome) nomes.push([...meioDoContorno(contorno), z.nome])
    }
    for (const casa of c.mesa.t.casas.values()) {
      if (casa.zona !== z.id) continue
      conhecidas.add(casa.id)
      if (z.p) continue
      doQueViu.moveTo((casa.x + EM_VOLTA) / GRAO, casa.y / GRAO)
      doQueViu.arc(casa.x / GRAO, casa.y / GRAO, EM_VOLTA / GRAO, 0, 7)
      if (z.nome && !nomes.some((n) => n[2] === z.nome)) nomes.push([casa.x, casa.y, z.nome])
    }
    doQueViu.fill()
  }

  /** O telhado que barra o raio aparece inteiro: ela vê a casa, só não vê atrás dela. */
  function olhar() {
    vista = Array.from({ length: RAIOS }, (_v, k) => {
      const [co, si] = [Math.cos((k / RAIOS) * Math.PI * 2), Math.sin((k / RAIOS) * Math.PI * 2)]
      let r = PASSO
      let dentro = 0
      while (r < ALCANCE) {
        const casa = parede(ela.x + co * r, ela.y + si * r)
        if (dentro && casa !== dentro) break
        if (casa) dentro = casa
        if (casa > 0) conhecidas.add(casa)
        r += PASSO
      }
      return [ela.x + co * r, ela.y + si * r]
    })
    doQueViu.fillStyle = '#fff'
    doQueViu.beginPath()
    vista.forEach(([x, y], k) => (k ? doQueViu.lineTo(x / GRAO, y / GRAO) : doQueViu.moveTo(x / GRAO, y / GRAO)))
    doQueViu.fill()
    ela.olhou = [ela.x, ela.y]
  }
  function ve(x, y) {
    return comprimento(x - ela.x, y - ela.y) < ALCANCE && dentroDoContorno(vista, x, y)
  }

  function clicar(p) {
    const alvo = alvoEm(c, p.x, p.y, 0.4, { soCasas: true })
    if (alvo && conhecidas.has(alvo.id)) {
      const casa = c.pega('casas', alvo.id)
      const perto = comprimento(casa.x - ela.x, casa.y - ela.y) < Math.max(casa.w, casa.d) / 2 + 7
      balao = { x: casa.x, y: casa.y, desde: performance.now(), frase: casa.nome ? casa.nome : perto ? `${tituloDaCasa(casa)}: a porta está ${casa.aberta ? 'aberta' : 'fechada'}` : tituloDaCasa(casa) }
      return
    }
    if (!alvo) ela.para = [p.x, p.y]
  }
  function andar(dx, dy) {
    ela.para = null
    passo(dx, dy)
  }
  function passo(dx, dy) {
    // Batendo de lado numa casa ela escorrega por ela, em vez de parar.
    for (const [u, v] of [[dx, dy], [dx, 0], [0, dy]]) {
      if ((!u && !v) || parede(ela.x + u, ela.y + v)) continue
      const [x, y] = [ela.x + u, ela.y + v]
      if (c.molhado([[x - 0.3, y - 0.3], [x + 0.3, y - 0.3], [x + 0.3, y + 0.3], [x - 0.3, y + 0.3]], true) && !c.ruas.perto([x, y, x, y]).some((s) => naRua(s, x, y)) && !c.obras.perto([x, y, x, y]).some((s) => naRua(s, x, y))) continue
      ela.x = x
      ela.y = y
      return true
    }
    return false
  }

  function desenhar(ctx, mapa, dt) {
    if (ela.para) {
      const [dx, dy] = [ela.para[0] - ela.x, ela.para[1] - ela.y]
      const l = comprimento(dx, dy)
      const anda = Math.min(l, ANDA * dt)
      if (l < 0.2 || !passo((dx / l) * anda, (dy / l) * anda)) ela.para = null
    }
    if (comprimento(ela.x - ela.olhou[0], ela.y - ela.olhou[1]) > OLHA_A_CADA) olhar()
    aNevoa(ctx, mapa)
    osNomes(ctx, mapa)
    aFicha(ctx, mapa)
  }

  /** Cobre tudo; tira meia névoa do que ela lembra e a névoa inteira do que ela vê. */
  function aNevoa(ctx, mapa) {
    const { vista: v } = mapa
    const { width, height } = ctx.canvas
    const meia = 2
    if (nevoa.width !== Math.ceil(width / meia) || nevoa.height !== Math.ceil(height / meia)) Object.assign(nevoa, { width: Math.ceil(width / meia), height: Math.ceil(height / meia) })
    const e = v.escala / meia
    daNevoa.setTransform(1, 0, 0, 1, 0, 0)
    daNevoa.globalCompositeOperation = 'source-over'
    daNevoa.fillStyle = `rgb(${NEVOA})`
    daNevoa.fillRect(0, 0, nevoa.width, nevoa.height)
    daNevoa.globalCompositeOperation = 'destination-out'
    daNevoa.globalAlpha = 0.42
    daNevoa.imageSmoothingEnabled = true
    daNevoa.drawImage(memoria, -v.x * e, -v.y * e, L * GRAO * e, A * GRAO * e)
    daNevoa.globalAlpha = 1
    daNevoa.setTransform(e, 0, 0, e, -v.x * e, -v.y * e)
    const luz = daNevoa.createRadialGradient(ela.x, ela.y, ALCANCE * 0.55, ela.x, ela.y, ALCANCE)
    luz.addColorStop(0, '#000')
    luz.addColorStop(1, 'transparent')
    daNevoa.fillStyle = luz
    daNevoa.beginPath()
    vista.forEach(([x, y], k) => (k ? daNevoa.lineTo(x, y) : daNevoa.moveTo(x, y)))
    daNevoa.fill()
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(nevoa, 0, 0, width, height)
    ctx.restore()
  }

  function osNomes(ctx, mapa) {
    const px = mapa.dpr() / mapa.vista.escala
    for (const [x, y, nome] of nomes) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(px, px)
      ctx.font = "600 18px 'Sitka Banner', 'Sitka Display', Sitka, Constantia, Georgia, serif"
      ctx.textAlign = 'center'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 5
      ctx.strokeStyle = 'rgba(20, 14, 8, 0.88)'
      ctx.strokeText(nome, 0, 0)
      ctx.fillStyle = '#fff3da'
      ctx.fillText(nome, 0, 0)
      ctx.restore()
    }
  }

  function aFicha(ctx, mapa) {
    const px = mapa.dpr() / mapa.vista.escala
    const r = Math.max(0.6, 9 * px)
    ctx.beginPath()
    ctx.arc(ela.x, ela.y, r, 0, 7)
    ctx.fillStyle = '#e0a44a'
    ctx.fill()
    ctx.lineWidth = r * 0.22
    ctx.strokeStyle = '#1c1608'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(ela.x, ela.y, r * 0.42, 0, 7)
    ctx.fillStyle = '#fff3da'
    ctx.fill()
    if (!balao || performance.now() - balao.desde > 3200) return
    ctx.save()
    ctx.translate(balao.x, balao.y)
    ctx.scale(px, px)
    ctx.font = "600 14px 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"
    const l = ctx.measureText(balao.frase).width
    ctx.fillStyle = 'rgba(23, 19, 14, 0.95)'
    ctx.beginPath()
    ctx.roundRect(-l / 2 - 12, -20, l + 24, 32, 8)
    ctx.fill()
    ctx.fillStyle = '#f3ba66'
    ctx.fillText(balao.frase, -l / 2, 1)
    ctx.restore()
  }

  olhar()
  return { desenhar, clicar, ve, onde: () => [ela.x, ela.y], andar }
}
