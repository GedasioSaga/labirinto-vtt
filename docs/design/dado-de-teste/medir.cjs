// Provas do protótipo do dado de teste de CD (docs/design/dado-de-teste/prototipo.html), sem depender de print:
//   1. propriedades do movimento (a face de cima é a sorteada, o dado para, sem salto, sem atravessar a mesa,
//      retomada sem salto, movimento reduzido sem giro);
//   2. gráfico do movimento: CSV a cada 0,1 s (provas/movimento.csv) e o desenho (grafico-do-movimento.svg/.png);
//   3. folha de contato: 16 quadros da rolagem forçada em 15 (provas/folha-de-contato.png) e 8 do 20 natural;
//   4. quadro p95 e tarefas longas durante rolagens de verdade (cliques no botão), mais pular e interromper;
//   5. prints só de layout, 1280 px de largura (4).
//
// Rodar da raiz do repo (Edge já instalado; nada de 'npx playwright install'):
//   LAB_NAVEGADOR=msedge node docs/design/dado-de-teste/medir.cjs
'use strict'
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const PROVAS = path.join(PASTA, 'provas')
const HTML = pathToFileURL(path.join(PASTA, 'prototipo.html')).href
const SEMENTE = 7
const RESULTADO = 15
const LONGA_MS = 200

function acharModulo(nome) {
  for (const base of [path.join(RAIZ, 'node_modules'), path.join(RAIZ, 'client', 'node_modules')]) {
    const p = path.join(base, nome)
    if (fs.existsSync(p)) return p
  }
  throw new Error(`não achei ${nome} em node_modules nem em client/node_modules`)
}
const png = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64')
const percentil = (valores, p) => {
  const v = [...valores].sort((a, b) => a - b)
  return v.length === 0 ? 0 : v[Math.min(v.length - 1, Math.ceil((p / 100) * v.length) - 1)]
}
const arred = (n, casas = 3) => Number(n.toFixed(casas))

// ---------------------------------------------------------------- 1. propriedades (na página, sem desenhar)
function propriedadesNaPagina() {
  const d = window.__dado
  const PASSO = 1 / 240
  const falhas = []
  const duracoes = []
  let maiorPassoDePosicao = 0
  let maiorPassoDeAngulo = 0
  let menorFolgaDaMesa = Infinity
  let maiorVelocidadeNoFim = 0
  let piorNumeroEmPe = 1
  const anguloEntre = (a, b) => (2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180) / Math.PI
  for (let resultado = 1; resultado <= 20; resultado += 1) {
    for (let semente = 1; semente <= 12; semente += 1) {
      const L = d.lance({ resultado, semente })
      duracoes.push(L.T)
      const fim = d.pose(L, L.T)
      if (fim.faceDeCima !== resultado) falhas.push(`face de cima ${fim.faceDeCima} no lugar de ${resultado} (semente ${semente})`)
      const depois = d.pose(L, L.T + 0.5)
      if (Math.hypot(depois.pos[0] - fim.pos[0], depois.pos[1] - fim.pos[1], depois.pos[2] - fim.pos[2]) > 1e-9 || anguloEntre(depois.q, fim.q) > 1e-3) falhas.push(`não parou (resultado ${resultado}, semente ${semente})`)
      // O número em pé para quem olha: o "cima" do número aponta para -z (para cima na tela), com até 7° de guinada.
      const cima = d.cimaDoNumero(fim.q)
      piorNumeroEmPe = Math.min(piorNumeroEmPe, -cima[2])
      let anterior = d.pose(L, 0)
      for (let t = PASSO; t <= L.T + 1e-9; t += PASSO) {
        const p = d.pose(L, t)
        maiorPassoDePosicao = Math.max(maiorPassoDePosicao, Math.hypot(p.pos[0] - anterior.pos[0], p.pos[1] - anterior.pos[1], p.pos[2] - anterior.pos[2]))
        const passoDeAngulo = anguloEntre(p.q, anterior.q)
        maiorPassoDeAngulo = Math.max(maiorPassoDeAngulo, passoDeAngulo)
        menorFolgaDaMesa = Math.min(menorFolgaDaMesa, p.pos[1] - p.apoio)
        if (t > L.T - 0.05) maiorVelocidadeNoFim = Math.max(maiorVelocidadeNoFim, passoDeAngulo / PASSO)
        anterior = p
      }
    }
  }
  // Os picos dos quiques descem (lance de referência).
  const ref = d.lance({ resultado: 15, semente: 7 })
  const picos = []
  let a = d.pose(ref, 0).quique
  let b = d.pose(ref, PASSO).quique
  for (let t = 2 * PASSO; t <= ref.T; t += PASSO) {
    const c = d.pose(ref, t).quique
    if (b > a && b >= c && b > 0.02) picos.push(b)
    a = b
    b = c
  }
  const picosDescem = picos.every((p, i) => i === 0 || p < picos[i - 1])
  if (!picosDescem) falhas.push(`picos dos quiques não descem: ${picos.join(', ')}`)

  // Retomada (rolar de novo no ar e parado): a pose no instante 0 do lance novo é a de onde parou.
  const retomadas = []
  for (const t of [0.12, 0.45, 0.9, ref.T]) {
    const { pose, lance } = d.retomada({ de: ref, t, resultado: 4 })
    const inicio = d.pose(lance, 0)
    const salto = Math.hypot(inicio.pos[0] - pose.pos[0], inicio.pos[1] - pose.pos[1], inicio.pos[2] - pose.pos[2])
    const giro = anguloEntre(inicio.q, pose.q)
    const fim = d.pose(lance, lance.T)
    retomadas.push({ em: Number(t.toFixed(3)), salto, giro, faceNoFim: fim.faceDeCima })
    if (salto > 1e-6 || giro > 1e-3 || fim.faceDeCima !== 4) falhas.push(`retomada em ${t}: salto ${salto}, giro ${giro}, face ${fim.faceDeCima}`)
  }

  // Movimento reduzido: sem giro e sem deslocamento, só a opacidade.
  const R = d.lance({ resultado: 9, reduzido: true })
  const r0 = d.pose(R, 0)
  const r1 = d.pose(R, R.T)
  const reduzidoParado = anguloEntre(r0.q, r1.q) === 0 && r0.pos.every((v, i) => v === r1.pos[i]) && r1.faceDeCima === 9 && r0.opacidade === 0 && r1.opacidade === 1
  if (!reduzidoParado) falhas.push('movimento reduzido mexe o dado')

  return {
    lances: duracoes.length,
    duracao: { min: Math.min(...duracoes), max: Math.max(...duracoes) },
    maiorPassoDePosicao,
    maiorPassoDeAngulo,
    menorFolgaDaMesa,
    maiorVelocidadeNoFim,
    piorNumeroEmPe,
    picos,
    retomadas,
    reduzido: { duracao: R.T, parado: reduzidoParado },
    falhas,
  }
}

// ---------------------------------------------------------------- 2. amostras para o CSV e o gráfico
function amostrasNaPagina({ resultado, semente, passo, ate }) {
  const d = window.__dado
  const L = d.lance({ resultado, semente })
  const H = 1 / 240
  const linhas = []
  for (let i = 0; i * passo <= ate + 1e-9; i += 1) {
    const t = i * passo
    const p = d.pose(L, t)
    const antes = d.pose(L, Math.max(0, t - H))
    const depois = d.pose(L, t + H)
    const dq = (a, b) => (2 * Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))) * 180) / Math.PI
    const janela = Math.min(t + H, L.T) - Math.max(0, t - H)
    linhas.push({
      t,
      x: p.pos[0],
      y: p.pos[1],
      z: p.pos[2],
      altura: p.pos[1] - d.REPOUSO,
      quique: p.quique,
      angulo: p.anguloAteOFim,
      velocidade: janela > 0 ? dq(antes.q, depois.q) / janela : 0,
      face: p.faceDeCima,
    })
  }
  const marcos = { pousos: [L.t1, ...L.arcos.map((a) => a.fim)], assenta: L.ts, revela: L.tRevela, parado: L.T }
  return { linhas, marcos }
}

// ---------------------------------------------------------------- o gráfico (SVG, três painéis com o mesmo eixo do tempo)
function graficoSvg(fino, grosso, marcos) {
  const LARGURA = 760
  const ALTURA_DO_PAINEL = 150
  const ESQ = 64
  const DIR = 24
  const TOPO = 56
  const VAO = 44
  const tMax = Math.ceil((marcos.parado + 0.2) * 10) / 10
  const paineis = [
    { titulo: 'Altura do centro acima do repouso (raios do dado)', campo: 'altura', unidade: '', passo: 0.5, max: Math.ceil(Math.max(...fino.map((l) => l.altura)) * 2) / 2 },
    { titulo: 'Rotação que falta até a orientação final (graus)', campo: 'angulo', unidade: '°', passo: 45, max: Math.ceil(Math.max(...fino.map((l) => l.angulo)) / 45) * 45 },
    { titulo: 'Posição na mesa, eixo x (raios do dado; 0 = centro)', campo: 'x', unidade: '', passo: 1, min: Math.floor(Math.min(...fino.map((l) => l.x))), max: 0 },
  ]
  const alturaTotal = TOPO + paineis.length * (ALTURA_DO_PAINEL + VAO) + 20
  const xDe = (t) => ESQ + ((LARGURA - ESQ - DIR) * t) / tMax
  const partes = []
  partes.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${alturaTotal}" viewBox="0 0 ${LARGURA} ${alturaTotal}" font-family="Bahnschrift, 'Segoe UI', sans-serif">`)
  partes.push(`<rect width="100%" height="100%" fill="#141417"/>`)
  partes.push(`<text x="${ESQ}" y="26" fill="#eceae4" font-size="16" font-weight="600">Movimento do d20: lance forçado em ${RESULTADO}, seed ${SEMENTE}</text>`)
  partes.push(`<text x="${ESQ}" y="44" fill="#a2a09a" font-size="12">Linha: amostra a cada 1/60 s. Pontos: as amostras de 0,1 s do CSV (passe o mouse). Tracejado: pousos, assenta, resultado, parado.</text>`)
  paineis.forEach((painel, i) => {
    const y0 = TOPO + i * (ALTURA_DO_PAINEL + VAO) + 22
    const min = painel.min ?? 0
    const yDe = (v) => y0 + ALTURA_DO_PAINEL - ((v - min) / (painel.max - min)) * ALTURA_DO_PAINEL
    partes.push(`<text x="${ESQ}" y="${y0 - 10}" fill="#eceae4" font-size="13" font-weight="600">${painel.titulo}</text>`)
    const marcas = Math.round((painel.max - min) / painel.passo)
    for (let k = 0; k <= marcas; k += 1) {
      const v = min + painel.passo * k
      const y = yDe(v)
      partes.push(`<line x1="${ESQ}" x2="${LARGURA - DIR}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,${k === 0 ? 0.24 : 0.08})" stroke-width="1"/>`)
      partes.push(`<text x="${ESQ - 8}" y="${y + 4}" fill="#858480" font-size="11" text-anchor="end">${arred(v, 2).toString().replace('.', ',')}${painel.unidade}</text>`)
    }
    for (const [rotulo, t] of [...marcos.pousos.map((t, k) => [k === 0 ? 'pousa' : '', t]), ['assenta', marcos.assenta], ['resultado', marcos.revela], ['parado', marcos.parado]]) {
      const x = xDe(t)
      partes.push(`<line x1="${x}" x2="${x}" y1="${y0}" y2="${y0 + ALTURA_DO_PAINEL}" stroke="rgba(236,234,228,0.28)" stroke-dasharray="3 4" stroke-width="1"/>`)
      if (i === 0 && rotulo) partes.push(`<text x="${x + 4}" y="${y0 + 10}" fill="#a2a09a" font-size="11">${rotulo}</text>`)
    }
    const caminho = fino.map((l, k) => `${k === 0 ? 'M' : 'L'}${xDe(l.t).toFixed(1)},${yDe(l[painel.campo]).toFixed(1)}`).join('')
    partes.push(`<path d="${caminho}" fill="none" stroke="#e0a44a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`)
    for (const l of grosso) {
      const valor = `${arred(l[painel.campo], 2).toString().replace('.', ',')}${painel.unidade}`
      partes.push(`<circle cx="${xDe(l.t).toFixed(1)}" cy="${yDe(l[painel.campo]).toFixed(1)}" r="4" fill="#e0a44a" stroke="#141417" stroke-width="2"><title>${l.t.toFixed(1).replace('.', ',')} s: ${valor} · face de cima ${l.face}</title></circle>`)
    }
    if (i === paineis.length - 1) {
      for (let t = 0; t <= tMax + 1e-9; t += 0.2) partes.push(`<text x="${xDe(t)}" y="${y0 + ALTURA_DO_PAINEL + 18}" fill="#858480" font-size="11" text-anchor="middle">${t.toFixed(1).replace('.', ',')} s</text>`)
    }
  })
  partes.push('</svg>')
  return partes.join('\n')
}

// ---------------------------------------------------------------- 4. desempenho durante rolagens de verdade
async function instalarSonda(pagina) {
  await pagina.evaluate(() => {
    const s = { quadros: [], longas: [], rolando: false, ultimo: null }
    window.__sonda = s
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) s.longas.push(e.duration)
    }).observe({ type: 'longtask', buffered: true })
    const laco = (agora) => {
      if (s.rolando && s.ultimo !== null) s.quadros.push(agora - s.ultimo)
      s.ultimo = agora
      requestAnimationFrame(laco)
    }
    requestAnimationFrame(laco)
  })
}
async function rolarComClique(pagina, alvo, { pularEm = null, interromperEm = null } = {}) {
  await pagina.evaluate(() => {
    window.__sonda.rolando = true
    window.__sonda.ultimo = null
  })
  const inicio = Date.now()
  await pagina.locator(alvo).click()
  if (pularEm !== null) {
    await pagina.waitForTimeout(pularEm)
    await pagina.locator('#rolar').click()
  }
  if (interromperEm !== null) {
    await pagina.waitForTimeout(interromperEm)
    await pagina.locator('#rolar-de-novo').click()
  }
  await pagina.waitForFunction(() => window.__dado.estado().assentado, null, { timeout: 8000 })
  const ms = Date.now() - inicio
  await pagina.evaluate(() => {
    window.__sonda.rolando = false
  })
  return { ms, estado: await pagina.evaluate(() => window.__dado.estado()) }
}

// ---------------------------------------------------------------- principal
async function principal() {
  fs.mkdirSync(PROVAS, { recursive: true })
  const { chromium } = require(acharModulo('playwright'))
  const canal = process.env.LAB_NAVEGADOR || 'msedge'
  const navegador = await chromium.launch({ channel: canal, headless: true })
  const erros = []
  const novaPagina = async (opcoes = {}) => {
    const pagina = await navegador.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, ...opcoes })
    pagina.on('pageerror', (e) => erros.push(String(e)))
    pagina.on('console', (m) => {
      if (m.type() === 'error') erros.push(m.text())
    })
    return pagina
  }
  const medidas = { navegador: canal, quando: new Date().toISOString() }

  // 1-3: propriedades, CSV, gráfico, folhas.
  const provas = await novaPagina()
  await provas.goto(`${HTML}?seed=${SEMENTE}&resultado=${RESULTADO}&congelar=1`)
  medidas.propriedades = await provas.evaluate(propriedadesNaPagina)
  const grosso = await provas.evaluate(amostrasNaPagina, { resultado: RESULTADO, semente: SEMENTE, passo: 0.1, ate: 1.8 })
  const fino = await provas.evaluate(amostrasNaPagina, { resultado: RESULTADO, semente: SEMENTE, passo: 1 / 60, ate: 1.8 })
  const cabecalho = 't_s,x,y_centro,z,altura_acima_do_repouso,quique,angulo_ate_o_fim_graus,velocidade_angular_graus_s,face_de_cima'
  const csv = [cabecalho, ...grosso.linhas.map((l) => [l.t.toFixed(1), arred(l.x, 4), arred(l.y, 4), arred(l.z, 4), arred(l.altura, 4), arred(l.quique, 4), arred(l.angulo, 2), arred(l.velocidade, 1), l.face].join(','))].join('\n')
  fs.writeFileSync(path.join(PROVAS, 'movimento.csv'), `${csv}\n`)
  const marcos = grosso.marcos
  const ultimas = grosso.linhas.filter((l) => l.t >= marcos.parado)
  medidas.movimento = {
    duracao_s: arred(marcos.parado),
    marcos: { pousos: marcos.pousos.map((t) => arred(t)), assenta: arred(marcos.assenta), resultado_aparece: arred(marcos.revela), parado: arred(marcos.parado) },
    face_de_cima_no_fim: grosso.linhas.at(-1).face,
    parado_depois_do_fim: ultimas.every((l) => l.angulo < 1e-3 && l.velocidade < 1e-3 && l.x === ultimas[0].x),
  }
  const svg = graficoSvg(fino.linhas, grosso.linhas, marcos)
  fs.writeFileSync(path.join(PROVAS, 'grafico-do-movimento.svg'), svg)
  const grafico = await novaPagina({ viewport: { width: 760, height: 700 } })
  await grafico.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#141417">${svg}</body></html>`)
  await grafico.locator('svg').screenshot({ path: path.join(PROVAS, 'grafico-do-movimento.png') })
  await grafico.close()

  const tempos = Array.from({ length: 15 }, (_, i) => arred(i * 0.1, 2))
  tempos.push(arred(marcos.parado, 2))
  const folha = await provas.evaluate((o) => window.__dado.folha(o), { tempos, colunas: 4, resultado: RESULTADO, semente: SEMENTE, variacao: 'A' })
  fs.writeFileSync(path.join(PROVAS, 'folha-de-contato.png'), png(folha.png))
  const L20 = await provas.evaluate(() => {
    const L = window.__dado.lance({ resultado: 20, semente: 3 })
    return { tRevela: L.tRevela, T: L.T }
  })
  const tempos20 = Array.from({ length: 8 }, (_, i) => arred(L20.tRevela - 0.1 + i * 0.1, 2))
  const folha20 = await provas.evaluate((o) => window.__dado.folha(o), { tempos: tempos20, colunas: 4, resultado: 20, semente: 3, variacao: 'B' })
  fs.writeFileSync(path.join(PROVAS, 'folha-20-natural.png'), png(folha20.png))
  await provas.close()

  // 4: desempenho com cliques de verdade, nas três variações.
  const pagina = await novaPagina()
  await pagina.goto(`${HTML}?seed=${SEMENTE}`)
  await instalarSonda(pagina)
  const rolagens = []
  for (const variacao of ['A', 'B', 'C']) {
    await pagina.locator(`input[name="variacao"][value="${variacao}"]`).check({ force: true })
    for (let i = 0; i < 3; i += 1) rolagens.push({ variacao, ...(await rolarComClique(pagina, '#rolar')) })
  }
  const pulo = await rolarComClique(pagina, '#rolar', { pularEm: 400 })
  const interrompida = await rolarComClique(pagina, '#rolar', { interromperEm: 500 })
  const sonda = await pagina.evaluate(() => window.__sonda)
  medidas.desempenho = {
    rolagens: rolagens.length + 2,
    quadros: sonda.quadros.length,
    quadro_p50_ms: arred(percentil(sonda.quadros, 50), 2),
    quadro_p95_ms: arred(percentil(sonda.quadros, 95), 2),
    quadro_max_ms: arred(Math.max(...sonda.quadros), 2),
    tarefas_longas_50ms: sonda.longas.length,
    tarefas_longas_200ms: sonda.longas.filter((d) => d >= LONGA_MS).length,
    maior_tarefa_longa_ms: sonda.longas.length ? arred(Math.max(...sonda.longas), 1) : 0,
    clique_ate_assentar_ms: rolagens.map((r) => r.ms),
    face_igual_ao_d20: rolagens.every((r) => r.estado.faceDeCima === r.estado.rolagem.d20),
    palavras: [...new Set(rolagens.map((r) => r.estado.palavra))],
    pular_aos_400ms: { ms: pulo.ms, face_igual_ao_d20: pulo.estado.faceDeCima === pulo.estado.rolagem.d20 },
    interromper_aos_500ms: { ms: interrompida.ms, face_igual_ao_d20: interrompida.estado.faceDeCima === interrompida.estado.rolagem.d20 },
  }

  // Movimento reduzido pelo controle (clique na caixa de marcar).
  await pagina.locator('#reduzido').check()
  const reduzida = await rolarComClique(pagina, '#rolar')
  medidas.desempenho.reduzido = { ms: reduzida.ms, face_igual_ao_d20: reduzida.estado.faceDeCima === reduzida.estado.rolagem.d20 }
  await pagina.close()

  // 5: prints de layout (4), só por gesto.
  const prints = await novaPagina()
  await prints.goto(`${HTML}?seed=${SEMENTE}`)
  await prints.screenshot({ path: path.join(PROVAS, 'print-1-antes-de-rolar.png'), fullPage: true })
  const cenario = async (arquivo, { exemplo, variacao, resultado }) => {
    await prints.locator(`input[name="exemplo"][value="${exemplo}"]`).check({ force: true })
    await prints.locator(`input[name="variacao"][value="${variacao}"]`).check({ force: true })
    await prints.locator('#forcar').selectOption(String(resultado))
    await prints.locator('#rolar').click()
    await prints.waitForFunction(() => window.__dado.estado().assentado, null, { timeout: 8000 })
    await prints.waitForTimeout(450) // a cascata do resultado (até 350 ms) termina
    await prints.screenshot({ path: path.join(PROVAS, arquivo), fullPage: true })
    return prints.evaluate(() => window.__dado.estado())
  }
  medidas.prints = [
    { arquivo: 'print-1-antes-de-rolar.png' },
    { arquivo: 'print-2-a-15-marcado.png', estado: await cenario('print-2-a-15-marcado.png', { exemplo: 'marcar', variacao: 'A', resultado: 15 }) },
    { arquivo: 'print-3-b-20-natural.png', estado: await cenario('print-3-b-20-natural.png', { exemplo: 'puxao', variacao: 'B', resultado: 20 }) },
    { arquivo: 'print-4-c-1-natural.png', estado: await cenario('print-4-c-1-natural.png', { exemplo: 'campo', variacao: 'C', resultado: 1 }) },
  ]
  await prints.close()
  await navegador.close()

  medidas.erros_no_console = erros
  const p = medidas.propriedades
  const d = medidas.desempenho
  medidas.veredito = {
    face_de_cima_sempre_a_sorteada: p.falhas.filter((f) => f.startsWith('face')).length === 0 && d.face_igual_ao_d20,
    dado_para: p.falhas.filter((f) => f.startsWith('não parou')).length === 0 && medidas.movimento.parado_depois_do_fim,
    duracao_entre_1_2_e_1_8_s: p.duracao.min >= 1.2 && p.duracao.max <= 1.8,
    sem_salto: p.maiorPassoDePosicao < 0.25 && p.maiorPassoDeAngulo < 10,
    nao_atravessa_a_mesa: p.menorFolgaDaMesa >= -1e-9,
    numero_em_pe: p.piorNumeroEmPe > Math.cos((8 * Math.PI) / 180),
    retomada_sem_salto: p.retomadas.every((r) => r.salto < 1e-6 && r.giro < 1e-3),
    reduzido_sem_giro: p.reduzido.parado,
    nenhuma_tarefa_longa_de_200ms: d.tarefas_longas_200ms === 0,
    sem_erro_no_console: erros.length === 0,
  }
  fs.writeFileSync(path.join(PROVAS, 'medidas.json'), `${JSON.stringify(medidas, null, 2)}\n`)
  console.log(JSON.stringify({ veredito: medidas.veredito, movimento: medidas.movimento, desempenho: d, falhas: p.falhas }, null, 2))
  if (Object.values(medidas.veredito).some((v) => v !== true)) process.exitCode = 1
}

principal().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
