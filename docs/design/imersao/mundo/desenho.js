/*
 * O JOGADOR MUDA O MUNDO, protótipo: o desenho dos andares.
 * O mestre vê tudo, com o escuro pela metade. Cada jogador vê só o que a ficha dele alcança,
 * e o que já viu fica apagado, como estava da última vez. A porta que ele viu mudar muda também na lembrança.
 */
;(function () {
  'use strict'
  const { COLS, LINS, ANDARES, ESCADA, M, ouvir, andar, segmentos, poligono, casasAlcancadas, enxerga, veCoisa, seLembra } = window.Mundo

  const CREME = '#d9d2c0'
  const BRASA = '#e2645a'
  const LATAO = '#f2c14e'
  const TINTA = '#1b1208'
  const COR_DA_LUZ = { quente: '255, 206, 138', vermelha: '255, 72, 52', lente: '255, 240, 200' }

  // ------------------------------------------------------------------ utilidades

  const nova = (w, h) => {
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(w))
    c.height = Math.max(1, Math.round(h))
    return c
  }
  function sorteio(semente) {
    let a = semente
    return () => {
      a = (a + 0x6d2b79f5) | 0
      let t = Math.imul(a ^ (a >>> 15), 1 | a)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
  }
  function tom(hex, d) {
    const n = parseInt(hex.slice(1), 16)
    const f = (v) => Math.max(0, Math.min(255, Math.round(v + d)))
    return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`
  }
  function caixa(ctx, x, y, l, a, r) {
    ctx.beginPath()
    ctx.roundRect(x, y, l, a, r)
  }
  /** Letra no tamanho de pixel da tela: fonte de fração de casa sai com as letras encavaladas. */
  function escrever(ctx, texto, x, y, px, fonte, cor, borda) {
    const { a, d } = ctx.getTransform()
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.font = fonte.replace('PX', `${Math.round(px)}px`)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // O nome nunca sai cortado na beira do mapa.
    const meia = ctx.measureText(texto).width / 2 + px * 0.25
    const cx = Math.max(meia, Math.min(ctx.canvas.width - meia, x * a))
    if (borda) {
      ctx.lineJoin = 'round'
      ctx.lineWidth = px * 0.3
      ctx.strokeStyle = borda
      ctx.strokeText(texto, cx, y * d)
    }
    ctx.fillStyle = cor
    ctx.fillText(texto, cx, y * d)
    ctx.restore()
  }
  const saida = (t) => 1 - Math.pow(1 - t, 3)

  // ------------------------------------------------------------------ chão, paredes e móveis (parados: desenhados uma vez por tamanho)

  const PISOS = {
    pedra(ctx, s, rnd) {
      ctx.fillStyle = '#4d5359'
      ctx.fillRect(s.x, s.y, s.l, s.a)
      for (let l = 0, y = s.y; y < s.y + s.a; y += 0.5, l++)
        for (let x = s.x - (l % 2) * 0.5; x < s.x + s.l; x += 1) {
          ctx.fillStyle = tom('#555c63', (rnd() - 0.5) * 16)
          caixa(ctx, x + 0.025, y + 0.025, 0.95, 0.45, 0.06)
          ctx.fill()
        }
    },
    clara(ctx, s, rnd) {
      ctx.fillStyle = '#6f6b62'
      ctx.fillRect(s.x, s.y, s.l, s.a)
      for (let y = s.y; y < s.y + s.a; y++)
        for (let x = s.x; x < s.x + s.l; x++) {
          ctx.fillStyle = tom('#8a857a', (rnd() - 0.5) * 14)
          caixa(ctx, x + 0.025, y + 0.025, 0.95, 0.95, 0.05)
          ctx.fill()
        }
    },
    escura(ctx, s, rnd) {
      ctx.fillStyle = '#322f38'
      ctx.fillRect(s.x, s.y, s.l, s.a)
      for (let y = s.y; y < s.y + s.a; y++)
        for (let x = s.x; x < s.x + s.l; x++) {
          ctx.fillStyle = tom('#45414e', (rnd() - 0.5) * 14)
          caixa(ctx, x + 0.03, y + 0.03, 0.94, 0.94, 0.05)
          ctx.fill()
        }
    },
    ladrilho(ctx, s, rnd) {
      for (let y = 0; y < s.a * 2; y++)
        for (let x = 0; x < s.l * 2; x++) {
          ctx.fillStyle = tom((x + y) % 2 === 0 ? '#9b9483' : '#7f796b', (rnd() - 0.5) * 8)
          ctx.fillRect(s.x + x / 2, s.y + y / 2, 0.49, 0.49)
        }
    },
    madeira(ctx, s, rnd) {
      ctx.fillStyle = '#5e432b'
      ctx.fillRect(s.x, s.y, s.l, s.a)
      for (let y = s.y; y < s.y + s.a - 0.01; y += 1 / 3) {
        let x = s.x - rnd() * 1.6
        while (x < s.x + s.l) {
          const l = 1.5 + rnd() * 1.2
          ctx.fillStyle = tom('#8a6744', (rnd() - 0.5) * 22)
          ctx.fillRect(Math.max(s.x, x) + 0.012, y + 0.012, Math.min(x + l, s.x + s.l) - Math.max(s.x, x) - 0.024, 1 / 3 - 0.024)
          x += l
        }
      }
    },
    terra(ctx, s, rnd) {
      ctx.fillStyle = '#57483a'
      ctx.fillRect(s.x, s.y, s.l, s.a)
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = tom('#57483a', (rnd() - 0.5) * 24)
        ctx.beginPath()
        ctx.ellipse(s.x + rnd() * s.l, s.y + rnd() * s.a, 0.06 + rnd() * 0.22, 0.04 + rnd() * 0.12, rnd() * 3, 0, 7)
        ctx.fill()
      }
    },
    agua(ctx, s, rnd) {
      PISOS.madeira(ctx, { ...s, a: 2 }, rnd)
      ctx.fillStyle = '#2c5b73'
      ctx.fillRect(s.x, s.y + 2, s.l, s.a - 2)
      ctx.fillStyle = 'rgba(0,0,0,0.35)'
      ctx.fillRect(s.x, s.y + 2, s.l, 0.18)
      ctx.strokeStyle = 'rgba(180, 222, 236, 0.28)'
      ctx.lineWidth = 0.04
      for (let i = 0; i < 16; i++) {
        const x = s.x + rnd() * s.l
        const y = s.y + 2.35 + rnd() * (s.a - 2.5)
        ctx.beginPath()
        ctx.moveTo(x - 0.25, y)
        ctx.quadraticCurveTo(x, y - 0.12, x + 0.25, y)
        ctx.stroke()
      }
    },
  }

  const comSombra = (ctx, f) => {
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.45)'
    ctx.shadowBlur = ctx.getTransform().a * 0.14
    ctx.shadowOffsetY = ctx.getTransform().a * 0.07
    f()
    ctx.restore()
  }
  const peca = (ctx, x, y, l, a, r, cor) => {
    comSombra(ctx, () => {
      ctx.fillStyle = cor
      caixa(ctx, x, y, l, a, r)
      ctx.fill()
    })
    ctx.strokeStyle = 'rgba(20, 14, 8, 0.75)'
    ctx.lineWidth = 0.04
    caixa(ctx, x, y, l, a, r)
    ctx.stroke()
  }

  const MOVEIS = {
    escada(ctx) {
      ctx.fillStyle = '#2a1e13'
      ctx.fillRect(5, 0, 2, 2)
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = tom('#a07a50', -i * 11)
        ctx.fillRect(5.08, 0.06 + i * 0.275, 1.84, 0.235)
      }
      ctx.strokeStyle = '#2a1e13'
      ctx.lineWidth = 0.07
      ctx.strokeRect(5.03, 0.03, 1.94, 1.94)
    },
    gerador(ctx) {
      peca(ctx, 0.9, 0.5, 2.9, 1.7, 0.14, '#5d6d61')
      peca(ctx, 1.05, 0.65, 0.75, 1.4, 0.08, '#48564c')
      for (let i = 0; i < 3; i++) {
        const x = 2.2 + i * 0.52
        ctx.fillStyle = '#a3683b'
        ctx.beginPath()
        ctx.arc(x, 1.15, 0.23, 0, 7)
        ctx.fill()
        ctx.fillStyle = '#5c3820'
        ctx.beginPath()
        ctx.arc(x, 1.15, 0.1, 0, 7)
        ctx.fill()
      }
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#d8ab3f' : '#23211c'
        ctx.fillRect(1.95 + i * 0.21, 1.72, 0.21, 0.16)
      }
      ctx.strokeStyle = '#2d3531'
      ctx.lineWidth = 0.05
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(1.18, 0.85 + i * 0.3)
        ctx.lineTo(1.66, 0.85 + i * 0.3)
        ctx.stroke()
      }
    },
    caixas(ctx) {
      for (const [x, y, t] of [[0.45, 10.2, 1], [1.6, 10.5, 0.8], [0.5, 11.4, 0.95]]) {
        peca(ctx, x, y, t, t, 0.05, '#8c683f')
        ctx.strokeStyle = 'rgba(40, 26, 12, 0.7)'
        ctx.lineWidth = 0.05
        ctx.beginPath()
        ctx.moveTo(x + 0.1, y + 0.1)
        ctx.lineTo(x + t - 0.1, y + t - 0.1)
        ctx.moveTo(x + t - 0.1, y + 0.1)
        ctx.lineTo(x + 0.1, y + t - 0.1)
        ctx.stroke()
      }
    },
    barco(ctx) {
      comSombra(ctx, () => {
        ctx.fillStyle = '#7b5634'
        ctx.beginPath()
        ctx.moveTo(4.5, 11.1)
        ctx.quadraticCurveTo(5.5, 10.75, 6.65, 11.6)
        ctx.quadraticCurveTo(5.5, 12.5, 4.5, 12.1)
        ctx.closePath()
        ctx.fill()
      })
      ctx.strokeStyle = '#2f1f10'
      ctx.lineWidth = 0.06
      ctx.stroke()
      ctx.fillStyle = '#4c3420'
      ctx.beginPath()
      ctx.moveTo(4.68, 11.28)
      ctx.quadraticCurveTo(5.5, 11, 6.35, 11.6)
      ctx.quadraticCurveTo(5.5, 12.2, 4.68, 11.95)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#9a7046'
      ctx.fillRect(5.0, 11.1, 0.18, 1)
      ctx.fillRect(5.6, 11.12, 0.18, 0.98)
    },
    fogao(ctx) {
      peca(ctx, 0.2, 0.2, 2.6, 0.75, 0.06, '#6d5a45')
      peca(ctx, 1.0, 0.2, 0.95, 0.75, 0.06, '#4a4b4e')
      for (const x of [1.25, 1.7]) {
        ctx.strokeStyle = '#1c1c1e'
        ctx.lineWidth = 0.06
        ctx.beginPath()
        ctx.arc(x, 0.57, 0.14, 0, 7)
        ctx.stroke()
      }
      comSombra(ctx, () => {
        ctx.fillStyle = '#8f7350'
        ctx.beginPath()
        ctx.arc(2.2, 1.95, 0.45, 0, 7)
        ctx.fill()
      })
    },
    mesa(ctx) {
      ctx.fillStyle = '#6e2f2c'
      ctx.fillRect(2, 5.5, 3, 2.1)
      ctx.strokeStyle = '#c39a55'
      ctx.lineWidth = 0.05
      ctx.strokeRect(2.12, 5.62, 2.76, 1.86)
      peca(ctx, 2.5, 6.05, 2, 1, 0.08, '#a27b4d')
      for (const [x, y] of [[2.9, 6.35], [3.5, 6.7], [4.1, 6.35]]) {
        ctx.fillStyle = '#d8d0bd'
        ctx.beginPath()
        ctx.arc(x, y, 0.13, 0, 7)
        ctx.fill()
      }
    },
    bancos(ctx) {
      peca(ctx, 0.25, 10.5, 0.42, 1.5, 0.06, '#7c5c3b')
      peca(ctx, 6.33, 10.5, 0.42, 1.5, 0.06, '#7c5c3b')
    },
    lente(ctx) {
      comSombra(ctx, () => {
        ctx.fillStyle = '#4a4f55'
        ctx.beginPath()
        ctx.arc(3.5, 7, 1.35, 0, 7)
        ctx.fill()
      })
      ctx.strokeStyle = '#c39a55'
      ctx.lineWidth = 0.1
      ctx.stroke()
      const g = ctx.createRadialGradient(3.3, 6.8, 0.1, 3.5, 7, 1)
      g.addColorStop(0, '#e9f3f4')
      g.addColorStop(1, '#7fa0a9')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(3.5, 7, 0.98, 0, 7)
      ctx.fill()
      ctx.strokeStyle = 'rgba(40, 62, 70, 0.55)'
      ctx.lineWidth = 0.04
      for (const r of [0.35, 0.58, 0.8]) {
        ctx.beginPath()
        ctx.arc(3.5, 7, r, 0, 7)
        ctx.stroke()
      }
    },
    cama(ctx) {
      peca(ctx, 2.55, 11.35, 1.2, 1.5, 0.08, '#6b4b2e')
      peca(ctx, 2.63, 11.43, 1.04, 0.4, 0.08, '#ddd5c3')
      peca(ctx, 2.63, 11.85, 1.04, 0.94, 0.08, '#4b6584')
    },
    arca(ctx) {
      peca(ctx, 5.5, 11.6, 1.1, 0.75, 0.1, '#8a5a2c')
      ctx.fillStyle = '#e0b04e'
      ctx.fillRect(5.5, 11.86, 1.1, 0.09)
      ctx.fillRect(5.96, 11.8, 0.18, 0.24)
    },
  }

  const bases = new Map()
  function baseDe(andarId, c) {
    const chave = `${andarId}|${c}`
    const pronta = bases.get(chave)
    if (pronta !== undefined) return pronta
    if (bases.size > 18) bases.clear()
    const tela = nova(COLS * c, LINS * c)
    const ctx = tela.getContext('2d')
    ctx.scale(c, c)
    const rnd = sorteio(andarId.charCodeAt(0) * 91)
    const a = andar(andarId)
    for (const s of a.salas) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(s.x, s.y, s.l, s.a)
      ctx.clip()
      PISOS[s.chao](ctx, s, rnd)
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)'
      ctx.lineWidth = 0.42
      ctx.strokeRect(s.x, s.y, s.l, s.a)
      ctx.restore()
    }
    a.moveis.forEach((m) => MOVEIS[m](ctx))
    tracarParedes(ctx, a.paredes)
    bases.set(chave, tela)
    return tela
  }
  function tracarParedes(ctx, lista) {
    ctx.lineCap = 'square'
    for (const [cor, largura] of [['#0f0c09', 0.2], ['#cfc7b3', 0.1]]) {
      ctx.strokeStyle = cor
      ctx.lineWidth = largura
      for (const [x1, y1, x2, y2] of lista) {
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x2, y2)
        ctx.stroke()
      }
    }
  }

  // ------------------------------------------------------------------ valores que animam: 'm' é a vista do mestre, 'r' é a verdade (a dos jogadores)

  const valores = new Map()
  const corridas = new Map()
  const aneis = []
  let calmo = false
  let quadro = 0

  const alvoDe = (c, valor) => (c.tipo === 'luz' ? (valor === 'acesa' ? 1 : 0) : c.tipo === 'porta' ? (valor === 'aberta' ? 1 : 0) : { livre: 1, pede: 0.6, trancada: 0 }[valor])
  /** O valor que a vista do mestre mostra: na prévia, como ficaria. */
  let previa = new Map()
  const valorNoMestre = (c) => previa.get(c.id) ?? c.valor

  const DURACAO = { luz: 320, porta: 300, pino: 200, alavanca: 180 }

  function correr(chave, para, dur, atraso = 0) {
    const de = valores.get(chave) ?? para
    if (de === para && !corridas.has(chave)) {
      valores.set(chave, para)
      return
    }
    corridas.set(chave, { de, para, t0: performance.now() + atraso, dur: Math.max(1, dur) })
    pedirQuadro()
  }
  function por(chave, v) {
    valores.set(chave, v)
    corridas.delete(chave)
  }

  function zerar() {
    corridas.clear()
    aneis.length = 0
    previa = new Map()
    for (const c of M.coisas) {
      if (c.tipo === 'npc') {
        c.rota = null
        c.alfa = 1
        continue
      }
      por(`${c.id}.m`, alvoDe(c, c.valor))
      por(`${c.id}.r`, alvoDe(c, c.valor))
    }
    M.alavancas.forEach((a) => por(a.id, a.baixo ? 1 : 0))
    lembrar()
    pedirQuadro()
  }

  ouvir('zerou', zerar)
  ouvir('coisa', (c, atraso) => {
    const dur = calmo ? (c.tipo === 'luz' ? 160 : 1) : DURACAO[c.tipo]
    const espera = calmo ? 0 : atraso
    correr(`${c.id}.r`, alvoDe(c, c.valor), dur, espera)
    correr(`${c.id}.m`, alvoDe(c, valorNoMestre(c)), dur, espera)
    aneis.push({ andar: c.andar, x: c.x, y: c.y, t0: performance.now() + espera })
    pedirQuadro()
  })
  ouvir('viu', (j, c) => saber(j.id, c))
  ouvir('alavanca', (a) => correr(a.id, a.baixo ? 1 : 0, calmo ? 1 : DURACAO.alavanca))
  ouvir('ficha', () => pedirQuadro())

  /** "Ver como fica": só a tela do mestre vai para o depois; nada é gravado nem enviado. */
  function mostrarPrevia(mapa) {
    previa = mapa
    for (const c of M.coisas) if (c.tipo !== 'npc') correr(`${c.id}.m`, alvoDe(c, valorNoMestre(c)), calmo ? 1 : 220)
    pedirQuadro()
  }

  // ------------------------------------------------------------------ o NPC anda até o posto

  /** De casa em casa, só barrado por parede: NPC abre a porta por onde passa. */
  function caminho(andarId, x1, y1, x2, y2) {
    const veio = casasAlcancadas(x1, y1, andar(andarId).paredes)
    const pontos = []
    for (let p = [Math.floor(x2), Math.floor(y2)]; p != null; p = veio.get(p.join())) pontos.unshift({ andar: andarId, x: p[0] + 0.5, y: p[1] + 0.5 })
    pontos[0] = { andar: andarId, x: x1, y: y1 }
    return pontos
  }

  ouvir('npc', (c, para, atraso, naHora = false) => {
    if (calmo || naHora) {
      Object.assign(c, { andar: para.andar, x: para.x, y: para.y, alfa: 1, rota: null })
      aneis.push({ andar: c.andar, x: c.x, y: c.y, t0: performance.now() })
      return pedirQuadro()
    }
    const pontos =
      para.andar === c.andar
        ? caminho(c.andar, c.x, c.y, para.x, para.y)
        : [...caminho(c.andar, c.x, c.y, ESCADA.x, ESCADA.y), ...caminho(para.andar, ESCADA.x, ESCADA.y, para.x, para.y)]
    c.rota = { pontos, t0: performance.now() + atraso + 260, i: 0 }
    pedirQuadro()
  })

  const PASSO = 230
  function andarNpc(c, agora) {
    const r = c.rota
    if (r === null || r === undefined) return false
    const t = (agora - r.t0) / PASSO
    if (t < 0) return true
    const i = Math.floor(t)
    if (i >= r.pontos.length - 1) {
      const fim = r.pontos[r.pontos.length - 1]
      Object.assign(c, { andar: fim.andar, x: fim.x, y: fim.y, alfa: 1, rota: null })
      return false
    }
    const a = r.pontos[i]
    const b = r.pontos[i + 1]
    const f = t - i
    if (a.andar !== b.andar) Object.assign(c, f < 0.5 ? { ...a, alfa: 1 - f * 2 } : { ...b, alfa: f * 2 - 1 })
    else Object.assign(c, { andar: a.andar, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, alfa: 1 })
    return true
  }

  // ------------------------------------------------------------------ portas, pinos e fichas

  function porta(ctx, c, v, valor, doJogador) {
    const deitada = c.a[1] === c.b[1]
    const fechadaSecreta = c.folha === 'secreta' && v < 0.02
    if (fechadaSecreta) {
      tracarParedes(ctx, [[c.a[0], c.a[1], c.b[0], c.b[1]]])
      if (!doJogador) {
        ctx.strokeStyle = '#ab93d6'
        ctx.lineWidth = 0.1
        ctx.setLineDash([0.16, 0.12])
        ctx.lineCap = 'butt'
        ctx.beginPath()
        ctx.moveTo(c.a[0], c.a[1] + 0.08)
        ctx.lineTo(c.b[0], c.b[1] - 0.04)
        ctx.stroke()
        ctx.setLineDash([])
      }
      return
    }
    ctx.save()
    ctx.translate(c.a[0], c.a[1])
    ctx.rotate((deitada ? 0 : Math.PI / 2) - v * 1.45)
    const cor = valor === 'trancada' ? BRASA : c.folha === 'secreta' ? (doJogador ? CREME : '#ab93d6') : CREME
    if (c.folha === 'grade') {
      ctx.fillStyle = 'rgba(15, 12, 9, 0.55)'
      ctx.fillRect(0, -0.1, 1, 0.2)
      ctx.strokeStyle = cor
      ctx.lineWidth = 0.055
      ctx.strokeRect(0.03, -0.1, 0.94, 0.2)
      for (let x = 0.2; x < 0.95; x += 0.2) {
        ctx.beginPath()
        ctx.moveTo(x, -0.13)
        ctx.lineTo(x, 0.13)
        ctx.stroke()
      }
    } else {
      ctx.fillStyle = cor
      ctx.strokeStyle = '#17120c'
      ctx.lineWidth = 0.05
      caixa(ctx, 0.02, -0.11, 0.96, 0.22, 0.04)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = 'rgba(40, 26, 12, 0.6)'
      ctx.beginPath()
      ctx.arc(0.82, 0, 0.045, 0, 7)
      ctx.fill()
    }
    ctx.restore()
    if (valor === 'trancada' && v < 0.1) {
      ctx.strokeStyle = '#f4ead8'
      ctx.fillStyle = '#f4ead8'
      ctx.lineWidth = 0.055
      ctx.beginPath()
      ctx.arc(c.x, c.y - 0.08, 0.085, Math.PI, 0)
      ctx.stroke()
      ctx.fillRect(c.x - 0.13, c.y - 0.08, 0.26, 0.2)
    }
  }

  function cabeca(ctx, x, y, fundo, aro) {
    ctx.save()
    ctx.shadowColor = 'rgba(0,0,0,0.5)'
    ctx.shadowBlur = ctx.getTransform().a * 0.12
    ctx.shadowOffsetY = ctx.getTransform().a * 0.05
    ctx.fillStyle = fundo
    ctx.beginPath()
    ctx.arc(x, y, 0.4, 0, 7)
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = aro
    ctx.lineWidth = 0.075
    ctx.beginPath()
    ctx.arc(x, y, 0.4, 0, 7)
    ctx.stroke()
  }

  function pinoDaAlavanca(ctx, a) {
    const v = valores.get(a.id) ?? 0
    cabeca(ctx, a.x, a.y, a.tipo === 'puzzle' && a.baixo ? '#9cc5a4' : LATAO, TINTA)
    ctx.strokeStyle = TINTA
    ctx.fillStyle = TINTA
    ctx.lineWidth = 0.085
    ctx.lineCap = 'round'
    if (a.tipo === 'puzzle') {
      caixa(ctx, a.x - 0.2, a.y - 0.17, 0.4, 0.34, 0.05)
      ctx.lineWidth = 0.06
      ctx.stroke()
      for (const dx of [-0.09, 0, 0.09]) {
        ctx.beginPath()
        ctx.moveTo(a.x + dx, a.y - 0.07)
        ctx.lineTo(a.x + dx, a.y + 0.07)
        ctx.stroke()
      }
      return
    }
    ctx.beginPath()
    ctx.moveTo(a.x - 0.2, a.y + 0.2)
    ctx.lineTo(a.x + 0.2, a.y + 0.2)
    ctx.stroke()
    const ang = ((62 + v * 98) * Math.PI) / 180
    const px = a.x + Math.cos(ang) * 0.38
    const py = a.y + 0.18 - Math.sin(ang) * 0.38
    ctx.lineWidth = 0.075
    ctx.beginPath()
    ctx.moveTo(a.x, a.y + 0.18)
    ctx.lineTo(px, py)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(px, py, 0.085, 0, 7)
    ctx.fill()
  }

  function pinoDePassagem(ctx, c, valor) {
    const cor = { livre: LATAO, pede: '#79a9cc', trancada: BRASA }[valor]
    cabeca(ctx, c.x, c.y, TINTA, cor)
    ctx.strokeStyle = cor
    ctx.lineWidth = 0.06
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const traco = (...pts) => {
      ctx.beginPath()
      pts.forEach(([x, y], i) => ctx[i === 0 ? 'moveTo' : 'lineTo'](c.x + x, c.y + y))
      ctx.stroke()
    }
    if (c.id === 'bS') {
      traco([-0.2, 0.04], [-0.12, 0.17], [0.12, 0.17], [0.2, 0.04], [-0.2, 0.04])
      traco([0, 0.02], [0, -0.2], [0.13, -0.04])
    } else {
      traco([-0.1, -0.06], [0, -0.18], [0.1, -0.06])
      traco([-0.1, 0.06], [0, 0.18], [0.1, 0.06])
    }
    if (valor === 'trancada') traco([-0.24, 0.24], [0.24, -0.24])
  }

  function lampada(ctx, c, v) {
    if (c.cor === 'lente') return
    ctx.fillStyle = v > 0.5 ? (c.cor === 'vermelha' ? '#ff6a55' : '#ffe3ad') : c.cor === 'vermelha' ? '#5d2a26' : '#4b443a'
    ctx.strokeStyle = '#17120c'
    ctx.lineWidth = 0.045
    ctx.beginPath()
    ctx.arc(c.x, c.y, 0.14, 0, 7)
    ctx.fill()
    ctx.stroke()
  }

  function ficha(ctx, f, cel, dpr, { dono = false } = {}) {
    ctx.save()
    ctx.globalAlpha = f.alfa ?? 1
    ctx.shadowColor = 'rgba(0,0,0,0.55)'
    ctx.shadowBlur = cel * 0.14
    ctx.shadowOffsetY = cel * 0.06
    ctx.fillStyle = f.cor
    ctx.beginPath()
    ctx.arc(f.x, f.y, 0.4, 0, 7)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = dono ? '#ffffff' : '#12100c'
    ctx.lineWidth = 0.075
    ctx.stroke()
    escrever(ctx, f.nome[0], f.x, f.y + 0.03, cel * 0.46, "600 PX Bahnschrift, 'Segoe UI', sans-serif", '#101214')
    const letra = Math.max(10.5 * dpr, cel * 0.36)
    escrever(ctx, f.nome, f.x, f.y + 0.44 + (letra / cel) * 0.6, letra, "600 PX 'Segoe UI', sans-serif", '#f3efe6', 'rgba(10, 9, 8, 0.9)')
    ctx.restore()
  }

  // ------------------------------------------------------------------ luz e vista

  const abertaNa = (vista) => (c) => c.folha === 'grade' || (valores.get(`${c.id}.${vista}`) ?? 0) > 0.5
  const guardados = new Map()
  /** O polígono de uma luz só muda quando uma porta do andar muda. */
  function poligonoDaLuz(c, vista) {
    const estado = M.coisas.filter((p) => p.tipo === 'porta' && p.andar === c.andar).map((p) => (abertaNa(vista)(p) ? 1 : 0)).join('')
    const chave = `${c.id}|${estado}`
    let pol = guardados.get(chave)
    if (pol === undefined) {
      pol = poligono(c.x, c.y, segmentos(c.andar, abertaNa(vista)))
      guardados.set(chave, pol)
    }
    return pol
  }
  function trilha(ctx, pol) {
    ctx.beginPath()
    pol.forEach(([x, y], i) => ctx[i === 0 ? 'moveTo' : 'lineTo'](x, y))
    ctx.closePath()
  }
  function clarao(ctx, pol, x, y, raio, paradas) {
    ctx.save()
    trilha(ctx, pol)
    ctx.clip()
    const g = ctx.createRadialGradient(x, y, 0, x, y, raio)
    paradas.forEach(([p, cor]) => g.addColorStop(p, cor))
    ctx.fillStyle = g
    ctx.fillRect(x - raio, y - raio, raio * 2, raio * 2)
    ctx.restore()
  }
  const luzesDe = (andarId, vista) =>
    M.coisas
      .filter((c) => c.tipo === 'luz' && c.andar === andarId)
      .map((c) => ({ c, v: valores.get(`${c.id}.${vista}`) ?? 0 }))
      .filter((l) => l.v > 0.01)

  const trabalho = { a: nova(1, 1), b: nova(1, 1), c: nova(1, 1) }
  function limpa(qual, w, h, cel) {
    const tela = trabalho[qual]
    if (tela.width !== w || tela.height !== h) {
      tela.width = w
      tela.height = h
    }
    const ctx = tela.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.filter = 'none'
    ctx.clearRect(0, 0, w, h)
    ctx.setTransform(cel, 0, 0, cel, 0, 0)
    return ctx
  }

  function brilhoColorido(ctx, andarId, vista, forca) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const { c, v } of luzesDe(andarId, vista)) {
      const cor = COR_DA_LUZ[c.cor]
      const f = v * forca * (c.cor === 'vermelha' ? 2.1 : 1)
      clarao(ctx, poligonoDaLuz(c, vista), c.x, c.y, c.raio, [[0, `rgba(${cor}, ${0.34 * f})`], [0.4, `rgba(${cor}, ${0.14 * f})`], [1, `rgba(${cor}, 0)`]])
    }
    ctx.restore()
  }

  /** `paraLembrar`: sem as portas e os pinos, que a lembrança guarda à parte, e com a passagem secreta já no fim do movimento. */
  function coisasDoAndar(ctx, andarId, vista, paraLembrar = false) {
    const doJogador = vista === 'r'
    const valor = (c) => (doJogador ? c.valor : valorNoMestre(c))
    const daqui = M.coisas.filter((c) => c.andar === andarId && !(paraLembrar && seLembra(c)))
    daqui.filter((c) => c.tipo === 'porta').forEach((c) => porta(ctx, c, paraLembrar ? alvoDe(c, c.valor) : (valores.get(`${c.id}.${vista}`) ?? 0), valor(c), doJogador))
    daqui.filter((c) => c.tipo === 'luz').forEach((c) => lampada(ctx, c, valores.get(`${c.id}.${vista}`) ?? 0))
    daqui.filter((c) => c.tipo === 'pino').forEach((c) => pinoDePassagem(ctx, c, valor(c)))
    M.alavancas.filter((a) => a.andar === andarId).forEach((a) => pinoDaAlavanca(ctx, a))
  }

  function pintarMestre(tela, agora) {
    const { width: w, height: h } = tela.cv
    const cel = w / COLS
    const dpr = tela.dpr
    const ctx = tela.cv.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(baseDe(tela.andar, cel), 0, 0, w, h)
    ctx.setTransform(cel, 0, 0, cel, 0, 0)
    coisasDoAndar(ctx, tela.andar, 'm')
    // O escuro do mestre é pela metade: ele precisa continuar lendo o andar apagado.
    const e = limpa('a', w, h, cel)
    e.fillStyle = 'rgba(8, 11, 24, 0.58)'
    e.fillRect(0, 0, COLS, LINS)
    e.globalCompositeOperation = 'destination-out'
    for (const { c, v } of luzesDe(tela.andar, 'm')) {
      const f = v * (c.cor === 'vermelha' ? 0.62 : 1)
      clarao(e, poligonoDaLuz(c, 'm'), c.x, c.y, c.raio, [[0, `rgba(0,0,0,${f})`], [0.6, `rgba(0,0,0,${f * 0.86})`], [1, 'rgba(0,0,0,0)']])
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.filter = `blur(${cel * 0.05}px)`
    ctx.drawImage(trabalho.a, 0, 0)
    ctx.filter = 'none'
    ctx.setTransform(cel, 0, 0, cel, 0, 0)
    brilhoColorido(ctx, tela.andar, 'm', 0.8)
    // O nome da sala, baixinho, como no editor.
    const letra = Math.max(10 * dpr, cel * 0.4)
    for (const s of andar(tela.andar).salas) escrever(ctx, s.nome, s.rot[0], s.rot[1], letra, "400 PX 'Sitka Text', Constantia, Georgia, serif", 'rgba(236, 234, 228, 0.82)', 'rgba(12, 10, 8, 0.6)')
    for (const c of M.coisas) {
      if (c.tipo !== 'npc') continue
      const indo = previa.get(c.id)
      if (c.andar === tela.andar) ficha(ctx, indo === undefined ? c : { ...c, alfa: 0.35 }, cel, dpr)
      if (indo?.andar === tela.andar) ficha(ctx, { ...c, x: indo.x, y: indo.y, alfa: 0.8 }, cel, dpr)
    }
    for (const j of M.jogadores) if (j.andar === tela.andar) ficha(ctx, j, cel, dpr, { dono: true })
    for (const anel of aneis) {
      if (anel.andar !== tela.andar || agora < anel.t0) continue
      const t = Math.min(1, (agora - anel.t0) / 560)
      ctx.strokeStyle = `rgba(243, 186, 102, ${0.95 * (1 - t)})`
      ctx.lineWidth = 0.09
      ctx.beginPath()
      ctx.arc(anel.x, anel.y, calmo ? 0.62 : 0.5 + saida(t) * 0.42, 0, 7)
      ctx.stroke()
    }
  }

  // ------------------------------------------------------------------ a tela do jogador

  const LEMBRA = 36
  const memorias = new Map()
  function memoriaDe(jogadorId, andarId) {
    const chave = `${jogadorId}|${andarId}`
    let tela = memorias.get(chave)
    if (tela === undefined) {
      tela = nova(COLS * LEMBRA, LINS * LEMBRA)
      memorias.set(chave, tela)
    }
    return tela
  }

  /** A máscara do que a ficha enxerga: o que a vista alcança E está claro (ou bem perto dela). */
  function mascara(qual, w, h, cel, andarId, x, y) {
    const m = limpa(qual, w, h, cel)
    const vista = poligono(x, y, segmentos(andarId, abertaNa('r')))
    for (const { c, v } of luzesDe(andarId, 'r'))
      clarao(m, poligonoDaLuz(c, 'r'), c.x, c.y, c.raio, [[0, `rgba(255,255,255,${v})`], [0.62, `rgba(255,255,255,${v * 0.94})`], [1, 'rgba(255,255,255,0)']])
    clarao(m, vista, x, y, 1.9, [[0, 'rgba(255,255,255,0.95)'], [0.5, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']])
    m.globalCompositeOperation = 'destination-in'
    m.filter = `blur(${cel * 0.07}px)`
    m.fillStyle = '#fff'
    trilha(m, vista)
    m.fill()
    m.filter = 'none'
    m.globalCompositeOperation = 'source-over'
  }

  /** O recorte visível: o andar com a luz colorida, só dentro da máscara. Devolve em `trabalho.b`. */
  function recorte(andarId, w, h, cel, x, y, depois, paraLembrar) {
    mascara('a', w, h, cel, andarId, x, y)
    const v = limpa('b', w, h, cel)
    v.setTransform(1, 0, 0, 1, 0, 0)
    v.drawImage(baseDe(andarId, cel), 0, 0, w, h)
    v.setTransform(cel, 0, 0, cel, 0, 0)
    coisasDoAndar(v, andarId, 'r', paraLembrar)
    brilhoColorido(v, andarId, 'r', 0.9)
    depois?.(v)
    v.setTransform(1, 0, 0, 1, 0, 0)
    v.globalCompositeOperation = 'destination-in'
    v.drawImage(trabalho.a, 0, 0)
    v.globalCompositeOperation = 'source-over'
  }

  function guardarNaMemoria(jogadorId, andarId, x, y) {
    recorte(andarId, COLS * LEMBRA, LINS * LEMBRA, LEMBRA, x, y, undefined, true)
    memoriaDe(jogadorId, andarId).getContext('2d').drawImage(trabalho.b, 0, 0)
    M.coisas.filter(seLembra).filter(veCoisa({ andar: andarId, x, y })).forEach((c) => saber(jogadorId, c))
  }

  /**
   * Como cada ficha viu cada porta pela última vez. Fica à parte do chão: a porta que ela VIU fechar, no instante em que
   * a luz apagou, aparece fechada na lembrança. A que ela só ouviu continua como ela lembra.
   */
  const sabidas = new Map()
  function saber(jogadorId, c) {
    const chave = `${c.id}.${jogadorId}`
    if (sabidas.get(chave) === c.valor) return
    sabidas.set(chave, c.valor)
    // Na lembrança a porta se mexe junto com a de verdade.
    const corrida = corridas.get(`${c.id}.r`)
    if (corrida === undefined) por(chave, alvoDe(c, c.valor))
    else corridas.set(chave, { ...corrida, de: valores.get(chave) ?? corrida.de })
  }
  /** O chão que a ficha lembra, bem apagado, e por cima as portas e os pinos como ela os viu. A porta fica um pouco mais clara: é por ela que se passa. */
  function pintarLembranca(ctx, j, w, h, cel) {
    const chao = memoriaDe(j.id, j.andar)
    const apagado = (forca, imagem) => {
      ctx.globalAlpha = forca
      ctx.filter = 'grayscale(0.55)'
      ctx.drawImage(imagem, 0, 0, w, h)
      ctx.filter = 'none'
      ctx.globalAlpha = 1
    }
    apagado(0.3, chao)
    for (const [tipo, forca] of [['pino', 0.3], ['porta', 0.6]]) {
      const l = limpa('c', w, h, cel)
      for (const c of M.coisas) {
        const chave = `${c.id}.${j.id}`
        if (c.tipo !== tipo || c.andar !== j.andar || !sabidas.has(chave)) continue
        if (tipo === 'porta') porta(l, c, valores.get(chave), sabidas.get(chave), true)
        else pinoDePassagem(l, c, sabidas.get(chave))
      }
      // Só dentro do que ela conhece: o outro lado da porta continua no escuro.
      l.setTransform(1, 0, 0, 1, 0, 0)
      l.globalCompositeOperation = 'destination-in'
      l.drawImage(chao, 0, 0, w, h)
      apagado(forca, trabalho.c)
    }
  }

  /**
   * Guarda só quando a ficha andou, ou quando o andar acabou de mudar. Guardar a cada quadro engrossaria a lembrança
   * com o tempo, e aí uma espera longa deixaria marca na tela de quem puxou.
   */
  const guardado = new Map()
  function lembrarDeAgora(j) {
    const onde = `${j.andar}|${j.x}|${j.y}`
    const como = [...M.coisas, ...M.alavancas].filter((c) => c.andar === j.andar && c.tipo !== 'npc').map((c) => c.valor ?? c.baixo).join()
    const antes = guardado.get(j.id)
    if (antes?.onde === onde && (antes.como === como || corridas.size > 0)) return
    guardado.set(j.id, { onde, como })
    guardarNaMemoria(j.id, j.andar, j.x, j.y)
  }

  /** O que cada um já conhecia quando a cena começa. */
  function lembrar() {
    memorias.clear()
    guardado.clear()
    sabidas.clear()
    const passos = { teo: [[1.5, 4.5], [3.5, 6.5]], lara: [[3.5, 11.5], [5.5, 2.5], [1.5, 7.5]], bia: [[2.5, 2.5], [5.5, 8.5]] }
    for (const j of M.jogadores) passos[j.id].forEach(([x, y]) => guardarNaMemoria(j.id, j.andar, x, y))
  }

  function pintarJogador(tela) {
    const j = M.jogadores.find((o) => o.id === tela.jogador)
    const { width: w, height: h } = tela.cv
    const cel = w / COLS
    lembrarDeAgora(j)
    // Ficha que ele não enxerga não é nem desenhada: o nome, que fica embaixo dela, passaria para este lado da parede.
    const ve = enxerga(j)
    recorte(j.andar, w, h, cel, j.x, j.y, (v) => {
      for (const o of [...M.coisas.filter((c) => c.tipo === 'npc'), ...M.jogadores]) if (o !== j && o.andar === j.andar && ve(o.x, o.y)) ficha(v, o, cel, tela.dpr)
    })
    const ctx = tela.cv.getContext('2d')
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#08080a'
    ctx.fillRect(0, 0, w, h)
    pintarLembranca(ctx, j, w, h, cel)
    ctx.drawImage(trabalho.b, 0, 0)
    ctx.setTransform(cel, 0, 0, cel, 0, 0)
    ficha(ctx, j, cel, tela.dpr, { dono: true })
  }

  // ------------------------------------------------------------------ o relógio

  const telas = []
  let aoQuadro = null

  function pedirQuadro() {
    if (quadro === 0) quadro = requestAnimationFrame(pintar)
  }
  function pintar(agora) {
    quadro = 0
    let ativo = false
    for (const [chave, r] of corridas) {
      const t = (agora - r.t0) / r.dur
      if (t < 0) {
        ativo = true
        continue
      }
      valores.set(chave, t >= 1 ? r.para : r.de + (r.para - r.de) * saida(t))
      if (t >= 1) corridas.delete(chave)
      else ativo = true
    }
    for (const c of M.coisas) if (c.tipo === 'npc' && andarNpc(c, agora)) ativo = true
    for (let i = aneis.length - 1; i >= 0; i--) {
      if (agora > aneis[i].t0 + 560) aneis.splice(i, 1)
      else ativo = true
    }
    for (const tela of telas) {
      if (tela.cv.width < COLS) continue
      if (tela.jogador !== undefined) pintarJogador(tela)
      else pintarMestre(tela, agora)
    }
    aoQuadro?.()
    if (ativo) pedirQuadro()
  }

  /** Ajusta o tamanho do canvas ao espaço, em casas inteiras de pixel para a parede sair nítida. */
  function medir(tela) {
    const caixaDoMapa = tela.cv.closest('.mapa')
    const r = caixaDoMapa.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const cel = Math.max(4, Math.floor(Math.min(r.width / COLS, r.height / LINS) * dpr))
    tela.dpr = dpr
    if (tela.cv.width !== cel * COLS) {
      tela.cv.width = cel * COLS
      tela.cv.height = cel * LINS
    }
    const quadroDoMapa = tela.cv.parentElement
    quadroDoMapa.style.width = `${(cel * COLS) / dpr}px`
    quadroDoMapa.style.height = `${(cel * LINS) / dpr}px`
    pedirQuadro()
  }

  /** O andar pequeno, para a lista de cenas. */
  const miniatura = (andarId) => baseDe(andarId, 6).toDataURL()

  window.Desenho = {
    telas, medir, pedirQuadro, mostrarPrevia, miniatura,
    aoPintar: (f) => { aoQuadro = f },
    acalmar: (sim) => { calmo = sim },
    get calmo() { return calmo },
    /** Para conferir: o que cada ficha lembra de cada porta, como `pT1.lara: 'trancada'`. */
    lembradas: () => Object.fromEntries(sabidas),
    get ocupado() { return corridas.size > 0 || M.coisas.some((c) => c.rota) },
    andares: ANDARES,
  }
})()
