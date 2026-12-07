// Provas dos 7 dados 3D (docs/design/dado-de-teste/dados-3d.html), sem depender de print:
//   1. faces: para cada tipo, pelo menos 120 lances (resultado x seed). No fim, o que fica para cima é o sorteado
//      e o número lido está de frente, em pé e com tamanho na tela (provas/dados-3d-faces.json);
//   2. vários dados: cada um mostra o próprio valor, a soma confere, '+N' acima de 12, ninguém atravessa ninguém,
//      sem salto, sem entrar na mesa, duração de 1,2 a 1,8 s; rolar de novo no meio sem salto; movimento reduzido;
//   3. folhas de contato de 16 quadros: d4, d100 e 4d6 (provas/folha-d4.png, folha-d100.png, folha-4d6.png);
//   4. quadro p95 e tarefas longas rolando 8d6 e 1d100 de verdade (cliques), mais pular e rolar de novo no meio;
//   5. prints só de layout a 1280 px (5).
//
// Rodar da raiz do repo (Edge já instalado; nada de 'npx playwright install'):
//   LAB_NAVEGADOR=msedge node docs/design/dado-de-teste/medir-dados.cjs
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { pathToFileURL } = require('url')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const PROVAS = path.join(PASTA, 'provas')
const HTML = pathToFileURL(path.join(PASTA, 'dados-3d.html')).href
const SEMENTE = 7
const LONGA_MS = 200
const MB = 1024 * 1024
const RAM_MINIMA = 4 * 1024 * MB
const ESPERA_DA_RAM_MS = 5 * 60 * 1000
const ESPERA_MAXIMA_MS = 60 * 60 * 1000

function acharModulo(nome) {
  for (const base of [path.join(RAIZ, 'node_modules'), path.join(RAIZ, 'client', 'node_modules')]) {
    const p = path.join(base, nome)
    if (fs.existsSync(p)) return p
  }
  throw new Error(`não achei ${nome} em node_modules nem em client/node_modules`)
}
const dadosDaUrl = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64')
const percentil = (valores, p) => {
  const v = [...valores].sort((a, b) => a - b)
  return v.length === 0 ? 0 : v[Math.min(v.length - 1, Math.ceil((p / 100) * v.length) - 1)]
}
const arred = (n, casas = 3) => Number(n.toFixed(casas))

/** Antes de abrir o navegador: pelo menos 4 GB livres; senão espera 5 min e confere de novo, até 1 hora. */
async function esperarRam() {
  const inicio = Date.now()
  for (;;) {
    const livre = os.freemem()
    if (livre >= RAM_MINIMA) return arred(livre / 1024 / MB, 2)
    if (Date.now() - inicio >= ESPERA_MAXIMA_MS) throw new Error(`RAM livre ${arred(livre / 1024 / MB, 2)} GB depois de 1 hora de espera`)
    console.log(`RAM livre ${arred(livre / 1024 / MB, 2)} GB (< 4 GB): esperando 5 min`)
    await new Promise((r) => setTimeout(r, ESPERA_DA_RAM_MS))
  }
}

// ---------------------------------------------------------------- 1. faces (na página, sem desenhar)
function provaDeFaces({ lados, sementes }) {
  const d = window.__dados
  const PASSO = 1 / 120
  const r = {
    tipo: `d${lados}`,
    lances: 0,
    certos: 0,
    falhas: [],
    frenteMin: Infinity,
    nitidezMin: Infinity,
    desvioMaxGraus: 0,
    alturaDoNumeroMinPx: Infinity,
    alturaDoNumeroMaxPx: 0,
    duracao: { min: Infinity, max: 0 },
    paradoDepoisDoFim: true,
    folgaDaMesaMin: Infinity,
  }
  for (let valor = 1; valor <= lados; valor += 1) {
    for (const semente of sementes) {
      const { A, plano } = d.arremesso({ formula: `1d${lados}`, semente, forcar: valor })
      const fim = d.poses(A, A.T)
      const lido = d.leituras(plano, A, fim)[0]
      r.lances += 1
      if (lido === valor) r.certos += 1
      else r.falhas.push(`valor ${valor} seed ${semente}: mostrou ${lido}`)
      for (const l of d.legibilidade(A, fim)) {
        r.frenteMin = Math.min(r.frenteMin, l.frente)
        r.nitidezMin = Math.min(r.nitidezMin, l.nitidez)
        r.desvioMaxGraus = Math.max(r.desvioMaxGraus, Math.abs(l.desvioGraus))
        r.alturaDoNumeroMinPx = Math.min(r.alturaDoNumeroMinPx, l.alturaDoNumeroPx)
        r.alturaDoNumeroMaxPx = Math.max(r.alturaDoNumeroMaxPx, l.alturaDoNumeroPx)
      }
      r.duracao.min = Math.min(r.duracao.min, A.T)
      r.duracao.max = Math.max(r.duracao.max, A.T)
      const depois = d.poses(A, A.T + 0.5)
      fim.forEach((p, i) => {
        if (Math.hypot(depois[i].pos[0] - p.pos[0], depois[i].pos[1] - p.pos[1], depois[i].pos[2] - p.pos[2]) > 1e-9 || d.qAngulo(depois[i].q, p.q) > 1e-3) r.paradoDepoisDoFim = false
      })
      for (let t = 0; t <= A.T + 1e-9; t += PASSO) for (const p of d.poses(A, t)) r.folgaDaMesaMin = Math.min(r.folgaDaMesaMin, p.pos[1] - p.apoio)
    }
  }
  return r
}

// ---------------------------------------------------------------- 2. vários dados juntos
function provaDeVarios({ formulas, sementes }) {
  const d = window.__dados
  const PASSO = 1 / 240
  const linhas = []
  for (const formula of formulas) {
    const r = { formula, rolagens: 0, leiturasCertas: 0, somaCerta: 0, falhas: [], maisDe12: null, duracao: { min: Infinity, max: 0 }, menorRazaoDeContato: Infinity, quadrosComEmpurrao: 0, quadros: 0, maiorPassoDePosicao: 0, maiorPassoDeAngulo: 0, folgaDaMesaMin: Infinity, escala: null }
    for (const semente of sementes) {
      const { A, plano } = d.arremesso({ formula, semente })
      r.rolagens += 1
      r.escala = A.escala
      const fim = d.poses(A, A.T)
      const lidas = d.leituras(plano, A, fim)
      const esperadas = plano.dados.slice(0, plano.visiveis).map((x) => x.valor)
      if (lidas.every((v, i) => v === esperadas[i])) r.leiturasCertas += 1
      else r.falhas.push(`seed ${semente}: mostrou ${lidas.join(',')} no lugar de ${esperadas.join(',')}`)
      // A soma refeita aqui, independente da página: os valores de todos os dados (também os fora da mesa) e os fixos.
      const fixos = formula.replace(/\s+/g, '').match(/[+-]?[^+-]+/g).filter((p) => /^[+-]?\d+$/.test(p)).reduce((s, p) => s + Number(p), 0)
      const soma = plano.dados.reduce((s, x) => s + x.sinal * x.valor, 0) + fixos
      if (soma === plano.soma) r.somaCerta += 1
      else r.falhas.push(`seed ${semente}: soma ${plano.soma} no lugar de ${soma}`)
      const corposNaMesa = A.corpos.length
      if (plano.ocultos.length || corposNaMesa > 12) r.maisDe12 = { dados: plano.dados.length, naMesa: plano.visiveis, corposNaMesa, foraDaMesa: plano.ocultos.length }
      r.duracao.min = Math.min(r.duracao.min, A.T)
      r.duracao.max = Math.max(r.duracao.max, A.T)
      let anterior = d.poses(A, 0)
      for (let t = PASSO; t <= A.T + 1e-9; t += PASSO) {
        const poses = d.poses(A, t)
        const cruas = d.posesCruas(A, t)
        r.quadros += 1
        let empurrou = false
        for (let i = 0; i < poses.length; i += 1) {
          r.maiorPassoDePosicao = Math.max(r.maiorPassoDePosicao, Math.hypot(poses[i].pos[0] - anterior[i].pos[0], poses[i].pos[1] - anterior[i].pos[1], poses[i].pos[2] - anterior[i].pos[2]))
          r.maiorPassoDeAngulo = Math.max(r.maiorPassoDeAngulo, d.qAngulo(poses[i].q, anterior[i].q))
          r.folgaDaMesaMin = Math.min(r.folgaDaMesaMin, poses[i].pos[1] - poses[i].apoio)
          if (Math.abs(poses[i].pos[0] - cruas[i].pos[0]) + Math.abs(poses[i].pos[2] - cruas[i].pos[2]) > 1e-9) empurrou = true
          for (let j = i + 1; j < poses.length; j += 1) {
            const contato = (A.corpos[i].solido.contato + A.corpos[j].solido.contato) * A.escala
            const dist = Math.hypot(poses[j].pos[0] - poses[i].pos[0], poses[j].pos[2] - poses[i].pos[2])
            r.menorRazaoDeContato = Math.min(r.menorRazaoDeContato, dist / contato)
          }
        }
        if (empurrou) r.quadrosComEmpurrao += 1
        anterior = poses
      }
    }
    linhas.push(r)
  }
  // Rolar de novo no meio (e parado): o lance novo sai exatamente da pose em que os dados estavam.
  const retomadas = []
  for (const formula of ['4d6', '1d100', '1d12 + 2d4 + 1']) {
    const { A: velho } = d.arremesso({ formula, semente: 3 })
    for (const t of [0.12, 0.45, 0.9, velho.T]) {
      const { poses, A, plano } = d.retomada({ de: velho, t, formula, semente: 3, k: 1 })
      const inicio = d.poses(A, 0)
      let salto = 0
      let giro = 0
      inicio.forEach((p, i) => {
        salto = Math.max(salto, Math.hypot(p.pos[0] - poses[i].pos[0], p.pos[1] - poses[i].pos[1], p.pos[2] - poses[i].pos[2]))
        giro = Math.max(giro, d.qAngulo(p.q, poses[i].q))
      })
      const lidas = d.leituras(plano, A, d.poses(A, A.T))
      const certas = lidas.every((v, i) => v === plano.dados[i].valor)
      retomadas.push({ formula, em: Number(t.toFixed(3)), salto, giro, leiturasCertas: certas })
    }
  }
  // Movimento reduzido: os dados aparecem no lugar (só a opacidade), já com o número certo para cima.
  const { A: R, plano: PR } = d.arremesso({ formula: '8d6', semente: 5, reduzido: true })
  const r0 = d.poses(R, 0)
  const r1 = d.poses(R, R.T)
  const reduzido = {
    duracao: R.T,
    parado: r0.every((p, i) => d.qAngulo(p.q, r1[i].q) < 1e-3 && p.pos.every((v, k) => Math.abs(v - r1[i].pos[k]) < 1e-12)),
    opacidade: [r0[0].opacidade, r1[0].opacidade],
    leiturasCertas: d.leituras(PR, R, r1).every((v, i) => v === PR.dados[i].valor),
  }
  return { linhas, retomadas, reduzido }
}

// ---------------------------------------------------------------- 4. desempenho durante rolagens de verdade
async function instalarSonda(pagina) {
  await pagina.evaluate(() => {
    // Cada tarefa longa guarda quando começou; cada rolagem guarda a janela dela (do gesto até assentar).
    const s = { quadros: [], longas: [], janelas: [], rolando: false, ultimo: null }
    window.__sonda = s
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) s.longas.push({ inicio: e.startTime, duracao: e.duration })
    }).observe({ type: 'longtask', buffered: true })
    const laco = (agora) => {
      if (s.rolando && s.ultimo !== null) s.quadros.push(agora - s.ultimo)
      s.ultimo = agora
      requestAnimationFrame(laco)
    }
    requestAnimationFrame(laco)
  })
}
async function rolarComGesto(pagina, gesto) {
  await pagina.evaluate(() => {
    window.__sonda.rolando = true
    window.__sonda.ultimo = null
    window.__sonda.janelas.push([performance.now(), null])
  })
  const inicio = Date.now()
  await gesto()
  await pagina.waitForFunction(() => window.__dados.estado().rolagem.assentado, null, { timeout: 8000 })
  const ms = Date.now() - inicio
  await pagina.evaluate(() => {
    window.__sonda.rolando = false
    window.__sonda.janelas.at(-1)[1] = performance.now()
  })
  const e = await pagina.evaluate(() => window.__dados.estado().rolagem)
  const visiveis = e.valores.slice(0, e.visiveis)
  return { ms, formula: e.formula, certas: e.leituras.every((v, i) => v === visiveis[i]) && Number(e.total) === e.soma, duracao: e.duracao }
}

// ---------------------------------------------------------------- principal
async function principal() {
  fs.mkdirSync(PROVAS, { recursive: true })
  const ramLivreGb = await esperarRam()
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
  const medidas = { navegador: canal, quando: new Date().toISOString(), ram_livre_gb: ramLivreGb }

  // 1-2: faces e vários dados (sem desenhar).
  const provas = await novaPagina()
  await provas.goto(`${HTML}?seed=${SEMENTE}&congelar=1`)
  await provas.waitForFunction(() => window.__dados && window.__dados.estado().rolagem.fase === 'espera')
  const descricao = await provas.evaluate(() => ({ solidos: window.__dados.descricao, somasOpostas: Object.fromEntries(['d6', 'd8', 'd10', 'd12', 'd20'].map((k) => [k, window.__dados.somasOpostas(k)])) }))
  const plano = [
    { lados: 4, sementes: 30 },
    { lados: 6, sementes: 20 },
    { lados: 8, sementes: 15 },
    { lados: 10, sementes: 12 },
    { lados: 12, sementes: 10 },
    { lados: 20, sementes: 6 },
    { lados: 100, sementes: 2 },
  ]
  const faces = []
  for (const { lados, sementes } of plano) {
    faces.push(await provas.evaluate(provaDeFaces, { lados, sementes: Array.from({ length: sementes }, (_, i) => i + 1) }))
  }
  const varios = await provas.evaluate(provaDeVarios, {
    formulas: ['2d6 + 3', '1d8 + 1d4', '8d6', '1d100', '1d12 + 2d4 + 1', '4d6', '12d6', '6d100', '20d6', '3d20 + 2d10 - 2'],
    sementes: [1, 2, 3, 4, 5, 6, 7, 8],
  })
  const mesaDeReferencia = await provas.evaluate(() => {
    const { A } = window.__dados.arremesso({ formula: '1d20' })
    return { largura: A.cena.largura, altura: A.cena.altura }
  })
  fs.writeFileSync(
    path.join(PROVAS, 'dados-3d-faces.json'),
    `${JSON.stringify({ quando: medidas.quando, mesa_px: mesaDeReferencia, criterio_de_legivel: 'face lida com nitidez 1 (número inteiro, sem esmaecer), desvio do em pé <= 8 graus, algarismo >= 12 px na mesa da rolagem', descricao, faces, varios }, null, 2)}\n`,
  )

  // 3: folhas de contato (16 quadros cada).
  const folhas = {}
  for (const [nome, opcoes] of [
    ['folha-d4', { formula: '1d4', forcar: 3 }],
    ['folha-d100', { formula: '1d100', forcar: 37 }],
    ['folha-4d6', { formula: '4d6', semente: 3 }],
  ]) {
    const T = await provas.evaluate((o) => window.__dados.arremesso({ semente: 7, ...o, largura: 400, altura: 190 }).A.T, opcoes)
    const tempos = Array.from({ length: 15 }, (_, i) => arred(i * 0.1, 2))
    tempos.push(arred(T, 2))
    const folha = await provas.evaluate((o) => window.__dados.folha(o), { semente: 7, ...opcoes, tempos, colunas: 4, largura: 400, altura: 190 })
    let arquivo = `${nome}.png`
    let bytes = dadosDaUrl(folha.png)
    if (bytes.length >= MB) {
      arquivo = `${nome}.jpg`
      bytes = dadosDaUrl(folha.jpeg)
    }
    fs.writeFileSync(path.join(PROVAS, arquivo), bytes)
    folhas[nome] = { arquivo, kb: arred(bytes.length / 1024, 1), duracao_s: arred(folha.duracao), valores: folha.valores }
  }
  await provas.close()

  // 4: desempenho com cliques de verdade: 8d6 e 1d100 repetidos, pular e rolar de novo no meio.
  const pagina = await novaPagina()
  await pagina.goto(`${HTML}?seed=${SEMENTE}`)
  await instalarSonda(pagina)
  const rolagens = []
  for (const formula of ['8d6', '1d100']) {
    rolagens.push(await rolarComGesto(pagina, () => pagina.getByRole('button', { name: formula, exact: true }).click()))
    for (let i = 0; i < 4; i += 1) rolagens.push(await rolarComGesto(pagina, () => pagina.locator('#rl-rolar').click()))
  }
  await pagina.getByRole('button', { name: '8d6', exact: true }).click()
  await pagina.waitForFunction(() => window.__dados.estado().rolagem.assentado, null, { timeout: 8000 })
  const pulo = await rolarComGesto(pagina, async () => {
    await pagina.locator('#rl-rolar').click()
    await pagina.waitForTimeout(400)
    await pagina.locator('#rl-rolar').click()
  })
  const noMeio = await rolarComGesto(pagina, async () => {
    await pagina.locator('#rl-rolar').click()
    await pagina.waitForTimeout(500)
    await pagina.locator('#rl-campo').press('Enter')
  })
  const sonda = await pagina.evaluate(() => window.__sonda)
  // Uma tarefa longa conta como "rolando" se encosta em alguma janela de rolagem (do gesto até assentar).
  const naRolagem = (l) => sonda.janelas.some(([de, ate]) => l.inicio < ate && l.inicio + l.duracao > de)
  const rolando = sonda.longas.filter(naRolagem)
  const fora = sonda.longas.filter((l) => !naRolagem(l))
  medidas.desempenho = {
    rolagens: rolagens.length + 2,
    quadros: sonda.quadros.length,
    quadro_p50_ms: arred(percentil(sonda.quadros, 50), 2),
    quadro_p95_ms: arred(percentil(sonda.quadros, 95), 2),
    quadro_max_ms: arred(Math.max(...sonda.quadros), 2),
    tarefas_longas_50ms: sonda.longas.length,
    tarefas_longas_rolando_50ms: rolando.length,
    tarefas_longas_200ms: sonda.longas.filter((l) => l.duracao >= LONGA_MS).length,
    maior_tarefa_longa_ms: sonda.longas.length ? arred(Math.max(...sonda.longas.map((l) => l.duracao)), 1) : 0,
    maior_tarefa_longa_rolando_ms: rolando.length ? arred(Math.max(...rolando.map((l) => l.duracao)), 1) : 0,
    tarefas_longas_fora_das_rolagens: fora.map((l) => ({ inicio_ms: arred(l.inicio, 0), duracao_ms: arred(l.duracao, 1), na_carga_da_pagina: l.inicio < sonda.janelas[0][0] })),
    clique_ate_assentar_ms: rolagens.map((r) => `${r.formula}: ${r.ms}`),
    leituras_e_soma_certas: rolagens.every((r) => r.certas),
    pular_aos_400ms: pulo,
    rolar_de_novo_aos_500ms: noMeio,
  }
  await pagina.locator('#reduzido').check()
  medidas.desempenho.reduzido = await rolarComGesto(pagina, () => pagina.locator('#rl-rolar').click())
  await pagina.close()

  // 5: prints de layout (5), só por gesto.
  const prints = await novaPagina()
  await prints.goto(`${HTML}?seed=${SEMENTE}`)
  await prints.waitForTimeout(200)
  await prints.screenshot({ path: path.join(PROVAS, 'dados-3d-print-1-inicio.png'), fullPage: true })
  const assentar = async () => {
    await prints.waitForFunction(() => window.__dados.estado().rolagem.assentado, null, { timeout: 8000 })
    await prints.waitForTimeout(700) // a cascata do resultado (até ~540 ms) termina
  }
  const variacaoPorClique = (v) => prints.locator(`input[name="variacao"][value="${v}"]`).check({ force: true })
  await variacaoPorClique('A')
  await prints.getByRole('button', { name: '2d6 + 3', exact: true }).click()
  await assentar()
  await prints.screenshot({ path: path.join(PROVAS, 'dados-3d-print-2-2d6-mais-3-A.png'), fullPage: true })
  await variacaoPorClique('B')
  await prints.getByRole('button', { name: '20d6', exact: true }).click()
  await assentar()
  await prints.screenshot({ path: path.join(PROVAS, 'dados-3d-print-3-20d6-B.png'), fullPage: true })
  await variacaoPorClique('C')
  await prints.getByRole('button', { name: '1d100', exact: true }).click()
  await prints.locator('#t-rolar').click()
  await prints.locator('#r-rolar').click()
  await prints.waitForFunction(() => window.__dados.estado().teste.assentado, null, { timeout: 8000 })
  await assentar()
  await prints.screenshot({ path: path.join(PROVAS, 'dados-3d-print-4-1d100-C-e-teste.png'), fullPage: true })
  await variacaoPorClique('A')
  await prints.getByRole('button', { name: 'Rolar 1d4' }).click()
  await assentar()
  await prints.locator('#rl-forcar').selectOption('3')
  await prints.locator('#rl-rolar').click()
  await assentar()
  await prints.screenshot({ path: path.join(PROVAS, 'dados-3d-print-5-d4-forcado-em-3.png'), fullPage: true })
  medidas.prints_estado_final = await prints.evaluate(() => window.__dados.estado())
  await prints.close()
  await navegador.close()

  medidas.folhas = folhas
  medidas.erros_no_console = erros
  const d = medidas.desempenho
  const v = varios
  medidas.veredito = {
    faces_certas_nos_7_tipos: faces.every((f) => f.lances >= 120 && f.certos === f.lances),
    numero_lido_de_frente_inteiro: faces.every((f) => f.nitidezMin >= 1),
    numero_em_pe_ate_8_graus: faces.every((f) => f.desvioMaxGraus <= 8),
    numero_com_12px_ou_mais: faces.every((f) => f.alturaDoNumeroMinPx >= 12),
    dado_para: faces.every((f) => f.paradoDepoisDoFim),
    nao_atravessa_a_mesa: faces.every((f) => f.folgaDaMesaMin >= -1e-9) && v.linhas.every((l) => l.folgaDaMesaMin >= -1e-9),
    duracao_entre_1_2_e_1_8_s: faces.every((f) => f.duracao.min >= 1.2 && f.duracao.max <= 1.8) && v.linhas.every((l) => l.duracao.min >= 1.2 && l.duracao.max <= 1.8),
    varios_leem_e_somam_certo: v.linhas.every((l) => l.leiturasCertas === l.rolagens && l.somaCerta === l.rolagens),
    mais_de_12_mostra_12: v.linhas.filter((l) => l.maisDe12).every((l) => l.maisDe12.corposNaMesa <= 12),
    dados_nao_se_atravessam: v.linhas.every((l) => l.menorRazaoDeContato >= 0.94),
    sem_salto: v.linhas.every((l) => l.maiorPassoDePosicao < 0.25 && l.maiorPassoDeAngulo < 10),
    rolar_de_novo_sem_salto: v.retomadas.every((r) => r.salto < 1e-6 && r.giro < 1e-3 && r.leiturasCertas),
    reduzido_sem_giro: v.reduzido.parado && v.reduzido.leiturasCertas,
    nenhuma_tarefa_longa_de_200ms_rolando: d.maior_tarefa_longa_rolando_ms < LONGA_MS,
    cliques_leem_e_somam_certo: d.leituras_e_soma_certas && d.pular_aos_400ms.certas && d.rolar_de_novo_aos_500ms.certas && d.reduzido.certas,
    folhas_abaixo_de_1_mb: Object.values(folhas).every((f) => f.kb < 1024),
    sem_erro_no_console: erros.length === 0,
  }
  fs.writeFileSync(path.join(PROVAS, 'dados-3d-medidas.json'), `${JSON.stringify(medidas, null, 2)}\n`)
  const resumoFaces = faces.map((f) => `${f.tipo}: ${f.certos}/${f.lances} certas, frente >= ${arred(f.frenteMin, 2)}, desvio <= ${arred(f.desvioMaxGraus, 1)}°, número ${arred(f.alturaDoNumeroMinPx, 1)}-${arred(f.alturaDoNumeroMaxPx, 1)} px, ${arred(f.duracao.min, 2)}-${arred(f.duracao.max, 2)} s`)
  const resumoVarios = v.linhas.map((l) => `${l.formula}: ${l.leiturasCertas}/${l.rolagens} leituras, soma ${l.somaCerta}/${l.rolagens}, contato >= ${arred(l.menorRazaoDeContato, 2)}x, empurrão em ${arred((100 * l.quadrosComEmpurrao) / l.quadros, 1)}% dos quadros, escala ${arred(l.escala, 2)}${l.maisDe12 ? `, ${l.maisDe12.dados} dados: ${l.maisDe12.naMesa} na mesa +${l.maisDe12.foraDaMesa}` : ''}`)
  console.log(JSON.stringify({ veredito: medidas.veredito, faces: resumoFaces, varios: resumoVarios, retomadas: v.retomadas, reduzido: v.reduzido, desempenho: d, folhas }, null, 2))
  if (Object.values(medidas.veredito).some((x) => x !== true)) process.exitCode = 1
}

principal().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
