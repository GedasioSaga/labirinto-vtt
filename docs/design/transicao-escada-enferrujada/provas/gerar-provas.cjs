'use strict'
/**
 * PROVAS DA "ESCADA ENFERRUJADA" (regra de teste de animação: print não é a prova principal).
 *
 *   node docs/design/transicao-escada-enferrujada/provas/gerar-provas.cjs <escada-enferrujada.wav do conferir-som>
 *
 * Abre o prototipo.html no Edge (Playwright, channel msedge, WebGL na GPU; o
 * three da CDN é servido do node_modules) e grava nesta pasta:
 *   grafico-movimento.png  altura de quem desce (A e B), as luvas, a luz que chega, a cortina e a
 *                          envoltória do som, no mesmo tempo; cena amostrada sem renderizar
 *   medidas.json           os números do gráfico (a tabela), o desempenho (p95 do quadro, tarefas
 *                          longas) tocando em tempo real, e o Pular
 *   print-1-subindo.png, print-2-descendo.png, print-3-escuro-pulado.png   só layout (3 no máximo)
 */
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const AQUI = __dirname
const RAIZ = path.resolve(AQUI, '..', '..', '..', '..')
const PROTOTIPO = path.join(AQUI, '..', 'prototipo.html')
const THREE_BUILD = path.join(RAIZ, 'node_modules', 'three', 'build')
const DURACAO = 11.4
const INICIO = 0.8
const DEGRAU = 1.4
const DEGRAUS = 7
const PE = [0.38, 0.86]

function playwright() {
  for (const nome of ['playwright', '@playwright/test']) {
    for (const base of [RAIZ, path.join(RAIZ, 'client')]) {
      try {
        return require(require.resolve(nome, { paths: [base] }))
      } catch {
        // tenta o próximo
      }
    }
  }
  throw new Error('playwright não encontrado no node_modules')
}

/** .wav PCM 16 bits: devolve a mistura mono e a taxa. */
function lerWav(arquivo) {
  const buf = fs.readFileSync(arquivo)
  let pos = 12
  let taxa = 48000
  let canais = 2
  let dados = null
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4)
    const tam = buf.readUInt32LE(pos + 4)
    if (id === 'fmt ') {
      canais = buf.readUInt16LE(pos + 10)
      taxa = buf.readUInt32LE(pos + 12)
    }
    if (id === 'data') dados = buf.subarray(pos + 8, pos + 8 + tam)
    pos += 8 + tam + (tam % 2)
  }
  if (!dados) throw new Error(`${arquivo}: sem bloco data`)
  const n = dados.length / 2 / canais
  const mono = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let soma = 0
    for (let c = 0; c < canais; c++) soma += dados.readInt16LE((i * canais + c) * 2) / 32768
    mono[i] = soma / canais
  }
  return { taxa, mono }
}

/** RMS em janelas de `passo` segundos, em dBFS (piso -80). */
function envoltoria({ taxa, mono }, passo) {
  const janela = Math.round(passo * taxa)
  const pontos = []
  for (let i = 0; i + janela <= mono.length; i += janela) {
    let soma = 0
    for (let j = i; j < i + janela; j++) soma += mono[j] * mono[j]
    const rms = Math.sqrt(soma / janela)
    pontos.push({ t: (i + janela / 2) / taxa, db: Math.max(-80, 20 * Math.log10(rms || 1e-9)) })
  }
  return pontos
}

const naJanelaDoPe = (t) => {
  const w = (t - INICIO) / DEGRAU
  if (w < 0 || w >= DEGRAUS) return false
  const s = (w - Math.floor(w)) * DEGRAU
  return s > PE[0] - 0.011 && s < PE[1] + 0.011
}

/** Os números que o gráfico mostra, conferidos nas amostras de 0,01 s. */
function medirMovimento({ linhas, reduzido }) {
  const subida = (chave) => Math.max(0, ...linhas.slice(1).map((l, i) => l[chave] - linhas[i][chave]))
  const em = (t) => linhas[Math.round(t * 100)]
  const marcos = Array.from({ length: DEGRAUS + 1 }, (_, k) => em(INICIO + k * DEGRAU))
  const degraus = (chave) => marcos.slice(1).map((m, k) => +(m[chave] - marcos[k][chave]).toFixed(6))
  const descida = (chave) => Math.max(0, ...linhas.slice(1).map((l, i) => linhas[i][chave] - l[chave]))
  const foraDaJanela = (chave) => linhas.filter((l, i) => i > 0 && l[chave] !== linhas[i - 1][chave] && !naJanelaDoPe(l.t) && !naJanelaDoPe(linhas[i - 1].t)).length
  // O jeito da câmera (cabeça e inclinação) tem de ser o mesmo subindo e descendo.
  const diferencaDoJeito = Math.max(...linhas.map((l) => Math.max(Math.abs(l.cabeca - l.cabecaS), Math.abs(l.rolDeg - l.rolDegS))))
  const luzA0 = linhas[0].dA
  const luzB0 = linhas[0].dB
  const luzS0 = linhas[0].dS
  const luzNoMeio = em(FIM_VISIVEL)
  const cortes = (chave) => reduzido.filter((r, i) => i > 0 && r[chave] !== reduzido[i - 1][chave]).map((r) => r.t)
  return {
    duracaoS: DURACAO,
    degrausDescidos: DEGRAUS,
    duracaoDoDegrauS: DEGRAU,
    subidaPorDegrauM: degraus('sobe'),
    maiorDescidaNaSubidaM: descida('sobe'),
    descidaPorDegrauM: { a: degraus('olho'), b: degraus('quadril') },
    maiorSubidaNaDescidaM: { a: subida('olho'), b: subida('quadril'), cameraB: subida('camB') },
    amostrasComOCorpoAndandoForaDaJanelaDoPe: { subindo: foraDaJanela('sobe'), descendo: foraDaJanela('olho'), b: foraDaJanela('quadril') },
    maiorDiferencaDoJeitoDaCameraEntreSubirEDescerGraus: +diferencaDoJeito.toFixed(9),
    momentosDoPousoS: Array.from({ length: DEGRAUS }, (_, k) => +(INICIO + k * DEGRAU + PE[1]).toFixed(2)),
    luzQueChegaNoFimDaParteVisivel: { descendo: +((luzA0 / luzNoMeio.dA) ** 2).toFixed(3), subindo: +((luzS0 / luzNoMeio.dS) ** 2).toFixed(3), b: +((luzB0 / luzNoMeio.dB) ** 2).toFixed(3), em: FIM_VISIVEL, unidade: '1 = a luz no começo da mesma cena' },
    cortina: { inicio: linhas[0].fade, fim: linhas[linhas.length - 1].fade },
    reduzido: { cortesEmS: { subindo: cortes('sobe'), descendo: cortes('olho'), b: cortes('quadril') }, maiorDesvioLateralM: Math.max(...reduzido.map((r) => Math.abs(r.x))), maiorRolagemRad: Math.max(...reduzido.map((r) => Math.abs(r.rol))) },
  }
}
const FIM_VISIVEL = 10.0

/** Desenha o gráfico no navegador (canvas 2D) e devolve o PNG em data URL. */
function desenharGrafico(dados) {
  const W = 1600
  const H = 1620
  const L = 120
  const R = 190
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  const TINTA = '#1f1d1a'
  const TINTA2 = '#666666'
  const GRADE = '#ececec'
  const fonte = (px, peso = 400) => `${peso} ${px}px system-ui, "Segoe UI", sans-serif`
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, W, H)
  const x = (t) => L + (t / dados.duracao) * (W - L - R)
  g.fillStyle = TINTA
  g.font = fonte(26, 600)
  g.fillText('Escada enferrujada: movimento e som no mesmo tempo', L, 48)
  g.fillStyle = TINTA2
  g.font = fonte(17)
  g.fillText('Cena amostrada a cada 0,1 s sem renderizar. Faixa cinza: janela do pé (o corpo só anda nela). Tracejado: a bota pousa (1,66 + k·1,4 s).', L, 78)
  const paineis = [
    { titulo: 'Altura de quem anda (m)', min: -1.7, max: 1.9, passo: 0.5, series: [{ chave: 'olho', nome: 'A descendo: olho', cor: '#257de0' }, { chave: 'sobe', nome: 'A subindo: olho', cor: '#f47230' }, { chave: 'quadril', nome: 'B: quadril', cor: '#00b894' }] },
    { titulo: 'Câmera A, sem mãos (graus, 0 = repouso; igual subindo e descendo)', min: -1, max: 2, passo: 0.5, series: [{ chave: 'cabeca', nome: 'cabeça baixa', cor: '#257de0' }, { chave: 'rolDeg', nome: 'inclinação lateral', cor: '#6a4ce2' }] },
    { titulo: 'Luz que chega (1 = começo da descida) e cortina (1 = preto)', min: 0, max: 1.75, passo: 0.25, series: [{ chave: 'luzA', nome: 'A descendo', cor: '#257de0' }, { chave: 'luzS', nome: 'A subindo', cor: '#f47230' }, { chave: 'luzB', nome: 'B', cor: '#00b894' }, { chave: 'fade', nome: 'cortina', cor: TINTA2, tracejado: true }] },
    { titulo: 'Som: envoltória RMS (dBFS, janelas de 50 ms)', min: -60, max: 0, passo: 20, series: [{ chave: 'db', nome: 'som', cor: TINTA, fonte: 'som' }] },
  ]
  const alturaDoPainel = 300
  const vao = 72
  paineis.forEach((p, i) => {
    const topo = 140 + i * (alturaDoPainel + vao)
    const base = topo + alturaDoPainel
    const y = (v) => base - ((v - p.min) / (p.max - p.min)) * alturaDoPainel
    // Janelas do pé e pousos, primeiro, por baixo de tudo.
    for (let k = 0; k < dados.degraus; k++) {
      const c = dados.inicio + k * dados.degrau
      g.fillStyle = '#f3f2ef'
      g.fillRect(x(c + dados.pe[0]), topo, x(c + dados.pe[1]) - x(c + dados.pe[0]), alturaDoPainel)
      g.strokeStyle = '#bdbdbd'
      g.setLineDash([4, 4])
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(x(c + dados.pe[1]) + 0.5, topo)
      g.lineTo(x(c + dados.pe[1]) + 0.5, base)
      g.stroke()
      g.setLineDash([])
    }
    g.font = fonte(15)
    for (let v = p.min; v <= p.max + 1e-9; v += p.passo) {
      const vv = Math.round(v / p.passo) * p.passo
      if (vv < p.min - 1e-9) continue
      g.strokeStyle = GRADE
      g.beginPath()
      g.moveTo(L, Math.round(y(vv)) + 0.5)
      g.lineTo(W - R, Math.round(y(vv)) + 0.5)
      g.stroke()
      g.fillStyle = TINTA2
      g.textAlign = 'right'
      g.fillText(String(+vv.toFixed(2)).replace('.', ','), L - 10, y(vv) + 5)
    }
    g.textAlign = 'left'
    g.fillStyle = TINTA
    g.font = fonte(19, 600)
    g.fillText(p.titulo, L, topo - 30)
    // Legenda na linha do título (identidade nunca só pela cor: rótulo direto no fim de cada linha também).
    let lx = L + g.measureText(p.titulo).width + 28
    g.font = fonte(15)
    for (const s of p.series) {
      g.fillStyle = s.cor
      g.fillRect(lx, topo - 41, 14, 4)
      g.fillStyle = TINTA2
      g.fillText(s.nome, lx + 20, topo - 33)
      lx += 20 + g.measureText(s.nome).width + 22
    }
    const rotulos = []
    for (const s of p.series) {
      const pontos = s.fonte === 'som' ? dados.som : dados.linhas
      g.strokeStyle = s.cor
      g.lineWidth = 2
      g.lineJoin = 'round'
      g.setLineDash(s.tracejado ? [7, 5] : [])
      g.beginPath()
      pontos.forEach((pt, j) => {
        const v = Math.min(p.max, Math.max(p.min, pt[s.chave]))
        if (j === 0) g.moveTo(x(pt.t), y(v))
        else g.lineTo(x(pt.t), y(v))
      })
      g.stroke()
      g.setLineDash([])
      const ultimo = pontos[pontos.length - 1]
      rotulos.push({ y: y(Math.min(p.max, Math.max(p.min, ultimo[s.chave]))), s })
    }
    // Rótulos diretos à direita, afastados uns dos outros.
    rotulos.sort((a, b) => a.y - b.y)
    for (let j = 1; j < rotulos.length; j++) rotulos[j].y = Math.max(rotulos[j].y, rotulos[j - 1].y + 20)
    for (const r of rotulos) {
      g.fillStyle = r.s.cor
      g.fillRect(W - R + 12, r.y - 4, 8, 8)
      g.fillStyle = TINTA
      g.font = fonte(15)
      g.fillText(r.s.nome, W - R + 26, r.y + 5)
    }
    g.strokeStyle = '#9a9a9a'
    g.beginPath()
    g.moveTo(L, base + 0.5)
    g.lineTo(W - R, base + 0.5)
    g.stroke()
    if (i === paineis.length - 1) {
      g.fillStyle = TINTA2
      g.font = fonte(15)
      g.textAlign = 'center'
      for (let t = 0; t <= dados.duracao + 1e-9; t += 1) g.fillText(`${t} s`, x(t), base + 24)
      g.textAlign = 'left'
    }
  })
  return canvas.toDataURL('image/png')
}

async function main() {
  const wavArq = process.argv[2]
  if (!wavArq || !fs.existsSync(wavArq)) throw new Error('passe o .wav do conferir-som (escada-enferrujada.wav)')
  const som = envoltoria(lerWav(wavArq), 0.05)
  const { chromium } = playwright()
  const canal = process.env.LAB_NAVEGADOR || 'msedge'
  const navegador = await chromium.launch({ channel: canal, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
  const abrir = async (colorScheme) => {
    const contexto = await navegador.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, colorScheme })
    await contexto.route('https://cdn.jsdelivr.net/npm/three@0.186.1/build/**', (rota) => {
      const nome = path.basename(new URL(rota.request().url()).pathname)
      return rota.fulfill({ path: path.join(THREE_BUILD, nome), contentType: 'text/javascript' })
    })
    await contexto.addInitScript(() => {
      window.__longas = []
      try {
        new PerformanceObserver((lista) => {
          for (const e of lista.getEntries()) window.__longas.push({ inicio: Math.round(e.startTime), duracao: Math.round(e.duration) })
        }).observe({ type: 'longtask', buffered: true })
      } catch {
        // sem longtask: o relatório diz
      }
    })
    const pagina = await contexto.newPage()
    const erros = []
    pagina.on('pageerror', (e) => erros.push(String(e)))
    pagina.on('console', (m) => {
      if (m.type() === 'error') erros.push(m.text())
    })
    await pagina.goto(pathToFileURL(PROTOTIPO).href)
    await pagina.waitForFunction(() => /^\d+,\d s \//.test(document.getElementById('tempo').textContent) && document.getElementById('tempo').textContent !== '0,0 s / 11,4 s', null, { timeout: 20000 })
    return { contexto, pagina, erros }
  }

  const { contexto, pagina, erros } = await abrir('light')
  const gpu = await pagina.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'desconhecida'
  })

  // 1) A cena amostrada sem renderizar: as duas variantes, normal e reduzida.
  const amostras = await pagina.evaluate(async (fim) => {
    const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js')
    const montar = (criar, reduzir) => {
      const c = criar(THREE, { reduzirMovimento: reduzir })
      c.ajustarTela(16 / 9)
      return c
    }
    const v = () => new THREE.Vector3()
    const rodar = (reduzir) => {
      const A = montar(window.EscadaEnferrujada.descendo, reduzir)
      const S = montar(window.EscadaEnferrujada.subindo, reduzir)
      const B = montar(window.EscadaEnferrujada.b, reduzir)
      const luzA = A.scene.getObjectByName('luz-do-alto').position
      const luzS = S.scene.getObjectByName('luz-do-alto').position
      const luzB = B.scene.getObjectByName('luz-do-alto').position
      const quadril = B.scene.getObjectByName('quadril')
      A.atualizar(0)
      /** A inclinação de repouso da câmera A (o 0 do gráfico). */
      const base = A.camera.rotation.x
      S.atualizar(0)
      const baseS = S.camera.rotation.x
      const linhas = []
      for (let i = 0; i <= Math.round(fim * 100); i++) {
        const t = i / 100
        const fade = A.atualizar(t).fade
        B.atualizar(t)
        S.atualizar(t)
        const olho = A.camera.position.clone()
        const pelve = quadril.getWorldPosition(v())
        linhas.push({ t, olho: olho.y, quadril: pelve.y, camB: B.camera.position.y, cabeca: (-(A.camera.rotation.x - base) * 180) / Math.PI, rolDeg: (A.camera.rotation.z * 180) / Math.PI, fade, dA: olho.distanceTo(luzA), dB: pelve.distanceTo(luzB), x: A.camera.position.x, rol: A.camera.rotation.z, sobe: S.camera.position.y, dS: S.camera.position.distanceTo(luzS), cabecaS: (-(S.camera.rotation.x - baseS) * 180) / Math.PI, rolDegS: (S.camera.rotation.z * 180) / Math.PI })
      }
      A.descartar()
      S.descartar()
      B.descartar()
      return linhas
    }
    return { linhas: rodar(false), reduzido: rodar(true) }
  }, DURACAO)
  const medidas = medirMovimento(amostras)
  const a0 = amostras.linhas[0]
  const linhasDoGrafico = amostras.linhas.filter((_, i) => i % 10 === 0).map((l) => ({ ...l, luzA: (a0.dA / l.dA) ** 2, luzS: (a0.dA / l.dS) ** 2, luzB: (a0.dB / l.dB) ** 2 }))
  const png = await pagina.evaluate(desenharGrafico, { duracao: DURACAO, inicio: INICIO, degrau: DEGRAU, degraus: DEGRAUS, pe: PE, linhas: linhasDoGrafico, som })
  fs.writeFileSync(path.join(AQUI, 'grafico-movimento.png'), Buffer.from(png.split(',')[1], 'base64'))

  // 2) Desempenho tocando de verdade, 1280x720 no palco: intervalo entre quadros e tarefas longas (montar a cena conta).
  const desempenho = {}
  /** Os botões que levam a cada cena (clicar o que já está marcado não remonta; o Repetir recomeça do 0). */
  const CAMINHOS = { 'A-sobe': ['varA', 'sobe'], 'A-desce': ['desce', 'varA'], 'B-desce': ['desce', 'varB'] }
  for (const variante of Object.keys(CAMINHOS)) {
    desempenho[variante] = await pagina.evaluate(async ({ variante, ms }) => {
      window.__longas = []
      for (const id of variante) document.getElementById(id).click()
      document.getElementById('repetir').click()
      const deltas = []
      await new Promise((pronto) => {
        let antes = null
        const limite = performance.now() + ms
        const passo = (agora) => {
          if (antes !== null) deltas.push(agora - antes)
          antes = agora
          if (agora < limite) requestAnimationFrame(passo)
          else pronto()
        }
        requestAnimationFrame(passo)
      })
      const ordenados = [...deltas].sort((x, y) => x - y)
      const p = (q) => ordenados[Math.min(ordenados.length - 1, Math.floor(q * ordenados.length))]
      return {
        quadros: deltas.length,
        p50Ms: +p(0.5).toFixed(2),
        p95Ms: +p(0.95).toFixed(2),
        maiorMs: +ordenados[ordenados.length - 1].toFixed(2),
        acimaDe33Ms: deltas.filter((d) => d > 33.4).length,
        tarefasLongas: window.__longas.slice(),
        tarefasDe200MsOuMais: window.__longas.filter((l) => l.duracao >= 200).length,
      }
    }, { variante: CAMINHOS[variante], ms: DURACAO * 1000 + 200 })
  }

  // 3) Prints de layout (3 no máximo): A e B tocando, e o tema escuro depois do Pular.
  await pagina.click('#varA')
  await pagina.click('#sobe')
  await pagina.waitForTimeout(4600)
  await pagina.screenshot({ path: path.join(AQUI, 'print-1-subindo.png') })
  await pagina.click('#desce')
  await pagina.waitForTimeout(4600)
  await pagina.screenshot({ path: path.join(AQUI, 'print-2-descendo.png') })
  const escuro = await abrir('dark')
  await escuro.pagina.waitForTimeout(6000)
  await escuro.pagina.keyboard.press('Escape')
  await escuro.pagina.waitForTimeout(400)
  const pulado = await escuro.pagina.evaluate(() => ({
    tempo: document.getElementById('tempo').textContent,
    cortina: getComputedStyle(document.getElementById('cortina')).opacity,
    pularEscondido: document.getElementById('pular').hidden,
    foco: document.activeElement && document.activeElement.id,
  }))
  await escuro.pagina.screenshot({ path: path.join(AQUI, 'print-3-escuro-pulado.png') })
  await escuro.contexto.close()
  await contexto.close()
  await navegador.close()

  const relatorio = { geradoEm: new Date().toISOString(), navegador: canal, gpu, movimento: medidas, desempenho, pular: pulado, erros: [...erros, ...escuro.erros] }
  fs.writeFileSync(path.join(AQUI, 'medidas.json'), `${JSON.stringify(relatorio, null, 2)}\n`)
  console.log(JSON.stringify({ gpu, erros: relatorio.erros }))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
