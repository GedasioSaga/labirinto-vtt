/**
 * A GENTE NA RUA: cada pontinho é um morador de uma casa, indo para o trabalho dele na hora dele. O caminho é pelas ruas
 * de verdade; rua nova muda o caminho no dia seguinte. Poucos por quadro, para nunca pesar.
 */
import { caixaDosPontos, comprimento, sorte } from '../../../cidades/fonte/contas.js'
import { OFICIOS } from '../catalogo.js'
import { portaDaCasa } from '../cidade.js'
import { distanciaAoContorno } from '../indice.js'
import { agora as ondeEsta, npcsDaCasa, ondePassaANoite, ondeTrabalha } from '../gente.js'

/** Distância entre os nós de uma rua e a que liga duas ruas que se cruzam, em quadrados. */
const [ENTRE_NOS, CRUZA] = [6, 4.4]
/** Caminhos calculados por quadro. */
const POR_QUADRO = 3
/** Nem todo mundo sai na mesma hora: para ver tantos na rua, segue-se este tanto a mais. */
const PARA_CADA_UM = 8
/** Viagens somadas na vista de movimento. */
const VIAGENS = 320
const ESPERA_DA_AMOSTRA = 1100
const ROUPAS = { plantacao: '#8a7a3c', porto: '#3f6d86', oficina: '#7a4636', comercio: '#b0702f', templo: '#e6dfc6', nobre: '#76508c', rua: '#5c6a4c', casa: '#8a5f78' }
const CABELOS = ['#3a2718', '#5b3a20', '#1f1a17', '#8c6a3c', '#77706a']
const DE_CRIANCA = '#d8a95c'

export function criarPasseio(app) {
  const { c } = app
  let grafo = null
  let ruasMudaram = true
  let amostra = []
  let amostraDe = { versao: -1, quanta: -1, desde: 0 }
  let calor = null
  let calorPintado = 0
  let sobra = 0

  c.mesa.avisados.push((mudou) => { if (mudou.some((m) => ['ruas', 'aguas', 'areas'].includes(m.tabela))) ruasMudaram = true })

  // -------------------------------------------------------------- as ruas como nós

  function fazerGrafo() {
    const nos = []
    const vizinhos = []
    const grade = new Map()
    const casaDaGrade = (x, y) => Math.floor(x / 8) * 1024 + Math.floor(y / 8)
    for (const rua of c.mesa.t.ruas.values()) {
      const { chao, obras } = c.partes(rua)
      for (const linha of [...chao, ...obras.map((o) => o.linha)]) {
        let antes = -1
        let andou = ENTRE_NOS
        linha.forEach(([x, y], k) => {
          if (k) andou += comprimento(x - linha[k - 1][0], y - linha[k - 1][1])
          if (andou < ENTRE_NOS && k < linha.length - 1) return
          andou = 0
          const n = nos.push({ x, y, r: rua.largura / 2, rua: rua.id }) - 1
          vizinhos.push([])
          if (antes >= 0) ligar(antes, n)
          antes = n
          const g = casaDaGrade(x, y)
          if (!grade.has(g)) grade.set(g, [])
          grade.get(g).push(n)
        })
      }
    }
    function ligar(a, b) {
      const d = comprimento(nos[a].x - nos[b].x, nos[a].y - nos[b].y)
      vizinhos[a].push([b, d])
      vizinhos[b].push([a, d])
    }
    const perto = (x, y, folga) => {
      const o = []
      for (let i = Math.floor((x - folga) / 8); i <= Math.floor((x + folga) / 8); i += 1) for (let j = Math.floor((y - folga) / 8); j <= Math.floor((y + folga) / 8); j += 1) for (const n of grade.get(i * 1024 + j) || []) o.push(n)
      return o
    }
    nos.forEach((a, n) => { for (const m of perto(a.x, a.y, CRUZA)) if (m > n && comprimento(nos[m].x - a.x, nos[m].y - a.y) < CRUZA) ligar(n, m) })
    return { nos, vizinhos, perto, custo: new Float64Array(nos.length), veio: new Int32Array(nos.length), vez: new Int32Array(nos.length), agora: 0 }
  }
  function noMaisPerto(x, y) {
    for (const folga of [8, 20, 46]) {
      let melhor = null
      for (const n of grafo.perto(x, y, folga)) {
        const d = comprimento(grafo.nos[n].x - x, grafo.nos[n].y - y)
        if (!melhor || d < melhor.d) melhor = { d, n }
      }
      if (melhor) return melhor.n
    }
    return -1
  }

  /** O caminho mais curto entre dois nós, ou `null`. Fila simples em pilha: as cidades têm poucos milhares de nós. */
  function acharCaminho(de, ate) {
    if (de < 0 || ate < 0) return null
    const { nos, vizinhos, custo, veio, vez } = grafo
    grafo.agora += 1
    const dessaVez = grafo.agora
    const monte = [[0, de]]
    const alvo = nos[ate]
    custo[de] = 0
    vez[de] = dessaVez
    veio[de] = -1
    while (monte.length) {
      const [, n] = tirarDoMonte(monte)
      if (n === ate) break
      for (const [m, d] of vizinhos[n]) {
        const novo = custo[n] + d
        if (vez[m] === dessaVez && custo[m] <= novo) continue
        vez[m] = dessaVez
        custo[m] = novo
        veio[m] = n
        porNoMonte(monte, [novo + comprimento(nos[m].x - alvo.x, nos[m].y - alvo.y), m])
      }
    }
    if (vez[ate] !== dessaVez) return null
    const o = []
    for (let n = ate; n >= 0; n = veio[n]) o.push(n)
    return o.reverse()
  }

  // -------------------------------------------------------------- quem se segue

  function refazerAmostra() {
    const agoraMs = performance.now()
    if ((amostraDe.versao === c.versao && amostraDe.quanta === app.quanta) || agoraMs - amostraDe.desde < ESPERA_DA_AMOSTRA) return
    amostraDe = { versao: c.versao, quanta: app.quanta, desde: agoraMs }
    const velhos = new Map(amostra.map((v) => [v.chave, v]))
    const casas = c.mesa.t.casas
    const parte = Math.min(1, (app.quanta * PARA_CADA_UM) / Math.max(1, casas.size * 5))
    amostra = []
    for (const casa of casas.values()) {
      for (const p of app.moradores(casa)) {
        if (sorte(casa.semente, 7, p.k) > parte) continue
        const chave = `${casa.id}|${p.k}`
        const velho = velhos.get(chave)
        amostra.push(velho && velho.casa === casa ? velho : { chave, casa, p, rotas: new Map() })
      }
      for (const n of npcsDaCasa(c, casa.id)) amostra.push({ chave: `npc${n.id}`, casa, p: { ...n, k: 30 + n.id, idade: 40, sai: 9, volta: 19, taverna: true }, npc: true, rotas: new Map() })
    }
  }

  /** De onde para onde ela vai agora, e quanto já andou: `{ nome, a, b, t }`; `null` se está dentro de casa ou no trabalho. */
  function viagem(v, h) {
    const e = ondeEsta(v.p, h)
    if (e.onde === 'casa' || e.onde === 'taverna') return null
    const casa = portaDaCasa(v.casa)
    if (e.onde === 'indo' || e.onde === 'voltando') {
      const alvo = trabalho(v)
      if (!alvo) return null
      return e.onde === 'indo' ? { nome: 'ida', a: casa, b: alvo.ponto, t: e.t } : { nome: 'ida', a: casa, b: alvo.ponto, t: 1 - e.t }
    }
    if (e.onde === 'para-a-taverna' || e.onde === 'da-taverna') {
      const r = v.noite === undefined ? (v.noite = ondePassaANoite(c, v.casa, v.p)) : v.noite
      if (!r) return null
      return { nome: 'noite', a: casa, b: r.p ? r.p[0] : portaDaCasa(r), t: e.onde === 'da-taverna' ? 1 - e.t : e.t }
    }
    const alvo = trabalho(v)
    if (!alvo) return null
    if (alvo.tipo === 'area') return { parado: alvo.dentro(h) }
    if (alvo.tipo !== 'rua') return null
    // Quem trabalha na rua faz uma volta por hora, sempre partindo de perto de casa.
    const volta = Math.floor(h)
    const longe = v.p.oficio === 'crianca' ? 22 : 70
    const em = (k) => [v.casa.x + (sorte(v.casa.semente, v.p.k, k) - 0.5) * longe * 2, v.casa.y + (sorte(v.casa.semente, v.p.k, k + 50) - 0.5) * longe * 2]
    return { nome: `volta${volta}`, a: em(volta), b: em(volta + 1), t: h - volta }
  }

  function trabalho(v) {
    if (v.alvo !== undefined && v.alvoDe === grafo) return v.alvo
    v.alvoDe = grafo
    const onde = ondeTrabalha(c, v.casa, v.p)
    if (!onde || onde.tipo === 'em-casa') v.alvo = null
    else if (onde.tipo === 'rua') {
      const n = noMaisPerto(v.casa.x + (sorte(v.casa.semente, v.p.k) - 0.5) * 60, v.casa.y + (sorte(v.casa.semente, v.p.k, 2) - 0.5) * 60)
      v.alvo = n < 0 ? null : { tipo: 'rua', ponto: [grafo.nos[n].x, grafo.nos[n].y] }
    }
    else if (onde.tipo === 'area') v.alvo = { tipo: 'area', ponto: onde.r.p[0], dentro: (h) => noCampo(onde.r, v, h) }
    else v.alvo = { tipo: 'casa', ponto: portaDaCasa(onde.r) }
    return v.alvo
  }
  /** Na lavoura cada um capina uma fileira: anda devagar de um ponto a outro. */
  function noCampo(area, v, h) {
    const [x0, y0, x1, y1] = caixaDaArea(area)
    const em = (k) => {
      for (let vez = 0; vez < 5; vez += 1) {
        const p = [x0 + (x1 - x0) * sorte(v.casa.semente, v.p.k, k, vez), y0 + (y1 - y0) * sorte(v.casa.semente, v.p.k, k + 9, vez)]
        if (distanciaAoContorno(area.p, ...p) < -1) return p
      }
      return area.p[0]
    }
    const n = Math.floor(h * 2)
    const t = h * 2 - n
    const [a, b] = [em(n), em(n + 1)]
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  }

  function rota(v, { nome, a, b }, conta) {
    const pronta = v.rotas.get(nome)
    if (pronta && pronta.grafo === grafo) return pronta
    if (conta.resta <= 0) return null
    conta.resta -= 1
    const nos = acharCaminho(noMaisPerto(...a), noMaisPerto(...b))
    const deVolta = nome.startsWith('volta')
    const p = nos && [...(deVolta ? [] : [a]), ...nos.map((n) => [grafo.nos[n].x, grafo.nos[n].y]), ...(deVolta ? [] : [b])]
    const somas = [0]
    if (p) for (let i = 1; i < p.length; i += 1) somas.push(somas[i - 1] + comprimento(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    const feita = { grafo, p, nos, somas, i: 0 }
    if (v.rotas.size > 4) v.rotas.delete(v.rotas.keys().next().value)
    v.rotas.set(nome, feita)
    return feita
  }
  function noCaminho(r, t, lado) {
    const s = t * r.somas[r.somas.length - 1]
    let { i } = r
    while (i > 0 && r.somas[i] > s) i -= 1
    while (i < r.somas.length - 2 && r.somas[i + 1] < s) i += 1
    r.i = i
    const [a, b] = [r.p[i], r.p[i + 1] || r.p[i]]
    const l = r.somas[i + 1] - r.somas[i] || 1
    const u = (s - r.somas[i]) / l
    const [dx, dy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    return [a[0] + (b[0] - a[0]) * u - dy * lado, a[1] + (b[1] - a[1]) * u + dx * lado, dx, dy]
  }

  // -------------------------------------------------------------- desenho

  function desenhar(ctx, mapa, dt, jogadora) {
    if (!app.mostra.gente || !app.quanta) {
      sobra = 0
      return
    }
    prontoOGrafo()
    refazerAmostra()
    const janela = mapa.janela(1)
    const deLonge = mapa.vista.escala / mapa.dpr() < 9
    const conta = { resta: POR_QUADRO }
    const pontos = new Map()
    sobra = 0
    for (const v of amostra) {
      const g = viagem(v, app.hora)
      if (!g) continue
      const lado = (sorte(v.casa.semente, v.p.k, 5) - 0.5) * 1.7
      let onde = g.parado
      if (!onde) {
        const r = rota(v, g, conta)
        if (!r || !r.p) continue
        onde = noCaminho(r, g.t, lado)
      }
      sobra += 1
      const [x, y] = onde
      if (x < janela[0] || y < janela[1] || x > janela[2] || y > janela[3] || (jogadora && !jogadora.ve(x, y))) continue
      const cor = v.npc ? '#f3ba66' : v.p.oficio === 'crianca' ? DE_CRIANCA : corDe(v)
      if (deLonge) {
        if (!pontos.has(cor)) pontos.set(cor, [])
        pontos.get(cor).push(x, y)
      } else figura(ctx, x, y, onde[2] || 0, onde[3] || 1, cor, v)
    }
    const r = Math.max(0.34, (1.5 * mapa.dpr()) / mapa.vista.escala)
    for (const [borda, extra] of [['rgba(20, 14, 8, 0.75)', 0.45], [null, 0]]) {
      for (const [cor, lista] of pontos) {
        ctx.fillStyle = borda || cor
        ctx.beginPath()
        for (let k = 0; k < lista.length; k += 2) {
          ctx.moveTo(lista[k] + r, lista[k + 1])
          ctx.arc(lista[k], lista[k + 1], r * (1 + extra), 0, 7)
        }
        ctx.fill()
      }
    }
  }
  const corDe = (v) => v.cor || (v.cor = ROUPAS[ondeTrabalhaPorNome(v.p.oficio)] || ROUPAS.casa)

  /** De cima se vê ombro e cabeça; o passo balança de leve. */
  function figura(ctx, x, y, dx, dy, cor, v) {
    const crianca = v.p.oficio === 'crianca'
    const u = crianca ? 0.7 : 1
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = 'rgba(18, 12, 8, 0.32)'
    ctx.beginPath()
    ctx.ellipse(0.16, 0.24, 0.42 * u, 0.32 * u, 0, 0, 7)
    ctx.fill()
    ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2 + Math.sin(performance.now() / 130 + v.p.k) * 0.09)
    ctx.beginPath()
    ctx.ellipse(0, 0, 0.44 * u, 0.25 * u, 0, 0, 7)
    ctx.fillStyle = cor
    ctx.fill()
    ctx.lineWidth = 0.07
    ctx.strokeStyle = 'rgba(28, 18, 10, 0.8)'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, -0.03, 0.18 * u, 0, 7)
    ctx.fillStyle = CABELOS[(v.casa.semente + v.p.k) % CABELOS.length]
    ctx.fill()
    ctx.restore()
  }

  function prontoOGrafo() {
    if (!ruasMudaram && grafo) return
    grafo = fazerGrafo()
    ruasMudaram = false
    calor = null
  }

  // -------------------------------------------------------------- movimento

  /** Soma as idas ao trabalho aos poucos. `true` quando há linha nova para pintar. */
  function calorNovo() {
    if (app.vistaCor !== 'movimento') return false
    prontoOGrafo()
    refazerAmostra()
    if (!calor || calor.amostra !== amostra) calor = { amostra, vezes: new Map(), k: 0, feitas: 0 }
    const conta = { resta: POR_QUADRO }
    while (calor.k < amostra.length && calor.feitas < VIAGENS && conta.resta > 0) {
      const v = amostra[calor.k]
      calor.k += 1
      const alvo = trabalho(v)
      if (!alvo) continue
      const r = rota(v, { nome: 'ida', a: portaDaCasa(v.casa), b: alvo.ponto }, conta)
      if (!r || !r.nos) continue
      calor.feitas += 1
      for (let i = 1; i < r.nos.length; i += 1) {
        const chave = r.nos[i] < r.nos[i - 1] ? r.nos[i] * 65536 + r.nos[i - 1] : r.nos[i - 1] * 65536 + r.nos[i]
        calor.vezes.set(chave, (calor.vezes.get(chave) || 0) + 1)
      }
    }
    if (calorPintado === calor.feitas) return false
    calorPintado = calor.feitas
    return true
  }
  function linhasDoCalor() {
    if (!grafo || !calor) return []
    const o = []
    const { nos, vizinhos } = grafo
    vizinhos.forEach((lista, n) => {
      for (const [m] of lista) if (m > n) o.push({ a: [nos[n].x, nos[n].y], b: [nos[m].x, nos[m].y], r: Math.min(nos[n].r, nos[m].r), vezes: calor.vezes.get(n * 65536 + m) || 0 })
    })
    return o.sort((a, b) => a.vezes - b.vezes)
  }

  return { desenhar, calor: linhasDoCalor, calorNovo, quantosNaRua: () => sobra }
}

const caixas = new WeakMap()
function caixaDaArea(area) {
  if (!caixas.has(area)) caixas.set(area, caixaDosPontos(area.p))
  return caixas.get(area)
}
const ondeTrabalhaPorNome = (oficio) => (OFICIOS[oficio] || { onde: 'casa' }).onde

function porNoMonte(monte, item) {
  let k = monte.push(item) - 1
  while (k > 0) {
    const pai = (k - 1) >> 1
    if (monte[pai][0] <= item[0]) break
    monte[k] = monte[pai]
    k = pai
  }
  monte[k] = item
}
function tirarDoMonte(monte) {
  const topo = monte[0]
  const fim = monte.pop()
  if (monte.length) {
    let k = 0
    for (;;) {
      let f = k * 2 + 1
      if (f >= monte.length) break
      if (f + 1 < monte.length && monte[f + 1][0] < monte[f][0]) f += 1
      if (monte[f][0] >= fim[0]) break
      monte[k] = monte[f]
      k = f
    }
    monte[k] = fim
  }
  return topo
}
