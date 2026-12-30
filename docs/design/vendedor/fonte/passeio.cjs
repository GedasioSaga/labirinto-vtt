// O passeio: joga a página de verdade, só com mouse, como gente (250 ms de atraso e mão que erra um pouco), e mede.
// Rodar da raiz do repositório: node docs/design/vendedor/fonte/passeio.cjs <pasta> [--fotos]
//   sem --fotos: joga e mede quadro a quadro; grava o gráfico do movimento (movimento.jpg) e diz p95 e a tarefa mais longa.
//   com --fotos: grava a folha de contato de uma pechincha (folha-de-contato.jpg). Vai à parte porque fotografar atrasa os quadros.
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const daRaiz = (n) => require(path.join(RAIZ, 'node_modules', n))
const PASTA = process.argv[2]
const ATRASO = 250
const TETO = { p95: 20, tarefa: 200 }

/** Sorteio com semente: o mesmo passeio sempre. */
const semente = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** Uma mão: espera, erra um pouco o alvo e leva tempo para chegar. */
function criarMao(p, r) {
  const pausa = (ms) => p.waitForTimeout(ms)
  const alvo = async (quem) => { const c = await quem.boundingBox(); return { x: c.x + c.width * (0.5 + (r() - 0.5) * 0.4), y: c.y + c.height * (0.5 + (r() - 0.5) * 0.4) } }
  const mao = {
    async clicar(quem) { await pausa(ATRASO + r() * 160); const a = await alvo(quem); await p.mouse.move(a.x, a.y, { steps: 9 }); await p.mouse.down(); await pausa(50); await p.mouse.up() },
    async arrastar(quem, x, y) { await pausa(ATRASO + r() * 160); const a = await alvo(quem); await p.mouse.move(a.x, a.y, { steps: 6 }); await p.mouse.down(); await p.mouse.move((a.x + x) / 2, (a.y + y) / 2 - 40, { steps: 12 }); await p.mouse.move(x + r() * 20, y + r() * 14, { steps: 12 }); await p.mouse.up() },
    pausa,
  }
  return mao
}
const k = (nome) => `[data-k="${nome}"]`

async function pechinchar(p, mao, r) {
  if (!(await p.locator(`${k('pechinchar')}:enabled`).count())) return
  await mao.clicar(p.locator(k('pechinchar')))
  await mao.pausa(420)
  for (let i = 0; i < 5 && (await p.locator(`${k('oferecer')}:enabled`).count()); i++) {
    const falas = p.locator('.dito:enabled')
    if (r() < 0.6 && (await falas.count()) > 1) { await mao.clicar(falas.nth(Math.floor(r() * ((await falas.count()) - 1)))); await mao.pausa(500) }
    if (!(await p.locator(`${k('oferecer')}:enabled`).count())) break
    const regua = await p.locator('.regua input').boundingBox()
    const [dela, dele] = await p.evaluate(() => [Number(document.querySelector('.regua input').value), Number(document.querySelector('.regua__dele b').textContent)])
    if (dele - dela <= Math.max(2, dele * 0.04)) { await mao.clicar(p.locator(k('aceitar'))); break }
    const [de, ate] = await p.evaluate(() => { const i = document.querySelector('.regua input'); return [Number(i.min), Number(i.max)] })
    const x = (v) => regua.x + 17 + ((v - de) / (ate - de)) * (regua.width - 34)
    await p.mouse.move(x(dela), regua.y + regua.height / 2, { steps: 5 })
    await p.mouse.down()
    await p.mouse.move(x(Math.min(dele, dela + (dele - dela) * 0.4)), regua.y + regua.height / 2, { steps: 14 })
    await p.mouse.up()
    await mao.clicar(p.locator(k('oferecer')))
    await mao.pausa(650)
  }
  await mao.pausa(1900)
}

async function visita(p, mao, r) {
  const livres = p.locator('.estante .peca[data-estado="livre"]')
  const qual = livres.nth(Math.floor(r() * (await livres.count())))
  if (r() < 0.5) { await mao.clicar(qual); await mao.pausa(700); await mao.clicar(p.locator('.carta .bt--forte').first()) } else { const t = await p.locator('.bandeja').boundingBox(); await mao.arrastar(qual, t.x + t.width / 2, t.y + t.height * 0.7) }
  await mao.pausa(500)
  await pechinchar(p, mao, r)
  if (await p.locator(`${k('pagar')}:enabled`).count()) { await mao.clicar(p.locator(k('pagar'))); await mao.pausa(1000) } else { const c = p.locator('.posta'); if (await c.count()) await mao.clicar(c.first()); await mao.pausa(500) }
  const vende = p.locator('.coisa[aria-disabled="false"]')
  if ((await vende.count()) && r() < 0.6) { await mao.clicar(vende.first()); await mao.pausa(500); if (await p.locator(`${k('pagar')}:enabled`).count()) await mao.clicar(p.locator(k('pagar'))); await mao.pausa(900) }
}

/** Dentro da página: cada quadro, cada tarefa longa e, a cada 0,1 s, onde está o que se mexe. */
const medidor = () => {
  const m = (window.medida = { quadros: [], tarefas: [], amostras: [], ligado: true })
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.tarefas.push({ em: Math.round(e.startTime), dura: Math.round(e.duration) }) }).observe({ entryTypes: ['longtask'] })
  let antes = 0
  const anda = (t) => { if (antes && m.ligado) m.quadros.push({ em: t, dt: t - antes }); antes = t; requestAnimationFrame(anda) }
  requestAnimationFrame(anda)
  const desloca = (no) => (no ? new DOMMatrixReadOnly(getComputedStyle(no).transform) : null)
  setInterval(() => {
    const voa = [...document.querySelectorAll('.voo__coisa')].map(desloca)[0]
    const { mundo, quem } = window.vendedor.nucleo
    const n = mundo.pessoas[quem].negocio
    m.amostras.push({ t: performance.now(), voa: voa ? voa.f : null, moedas: document.querySelectorAll('.voo__moeda').length, vela: desloca(document.querySelector('.vela__corpo')).f, pedido: n?.pedido ?? null, oferta: n?.oferta ?? null, etiqueta: n?.etiqueta ?? null, humor: n?.humor ?? null, bolsa: mundo.pessoas[quem].bolsa, fala: document.querySelector('.balao').textContent })
  }, 100)
}

function grafico(amostras) {
  const [L, H] = [1800, 900]
  const t0 = amostras[0].t
  const dura = amostras.at(-1).t - t0
  const x = (t) => 110 + ((t - t0) / dura) * (L - 150)
  const faixas = [
    { nome: 'preço', cor: ['#e98a7c', '#f0b75c'], topo: 40, alto: 230, series: ['pedido', 'oferta'], legenda: ['ele pede', 'ela oferece'] },
    { nome: 'humor', cor: ['#9fd08a'], topo: 310, alto: 120, series: ['humor'], legenda: ['humor dele'] },
    { nome: 'vela', cor: ['#fff0bd'], topo: 470, alto: 100, series: ['vela'], legenda: ['cera gasta (px)'] },
    { nome: 'voo', cor: ['#8fb9d8', '#e0a44a'], topo: 610, alto: 100, series: ['voa', 'moedas'], legenda: ['altura da coisa no ar', 'moedas no ar'] },
    { nome: 'bolsa', cor: ['#e6b25e'], topo: 750, alto: 90, series: ['bolsa'], legenda: ['moedas na bolsa'] },
  ]
  const partes = faixas.map((f) => {
    const linhas = f.series.map((s, i) => {
      const v = amostras.map((a) => a[s]).filter((y) => y !== null)
      if (v.length === 0) return ''
      const [min, max] = [Math.min(...v), Math.max(...v, Math.min(...v) + 1)]
      const y = (a) => f.topo + f.alto - ((a - min) / (max - min)) * f.alto
      let d = ''
      let solto = true
      for (const a of amostras) { if (a[s] === null) { solto = true; continue } d += `${solto ? 'M' : 'L'}${x(a.t).toFixed(1)} ${y(a[s]).toFixed(1)}`; solto = false }
      return `<path d="${d}" fill="none" stroke="${f.cor[i]}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><text x="${120 + i * 260}" y="${f.topo - 8}" fill="${f.cor[i]}">${f.legenda[i]}: ${Math.round(min)} a ${Math.round(max)}</text>`
    }).join('')
    return `<rect x="110" y="${f.topo}" width="${L - 150}" height="${f.alto}" fill="#1d1812"/>${linhas}`
  }).join('')
  const segundos = Array.from({ length: Math.floor(dura / 5000) + 1 }, (_, i) => `<text x="${x(t0 + i * 5000)}" y="${H - 22}" text-anchor="middle" fill="#a9a7a0">${i * 5} s</text>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}" font-family="Segoe UI" font-size="19"><rect width="100%" height="100%" fill="#120f0b"/>${partes}${segundos}</svg>`
}

async function comFotos(p, mao, sharp) {
  const quadros = []
  let tira = true
  const t0 = Date.now()
  const fotografa = (async () => { while (tira) { quadros.push({ t: Date.now() - t0, foto: await p.screenshot({ type: 'jpeg', quality: 80 }) }); await p.waitForTimeout(60) } })()
  await mao.clicar(p.locator('.estante .peca').nth(1))
  await mao.pausa(500)
  await mao.clicar(p.locator('.carta .bt--forte').first())
  await mao.pausa(600)
  await pechinchar(p, mao, semente(5))
  await mao.clicar(p.locator(k('pagar')))
  await mao.pausa(1100)
  tira = false
  await fotografa
  const n = 16
  // Metade da folha fica com o começo e o fim, que é onde as coisas voam.
  const total = quadros.length - 1
  const escolhidos = Array.from({ length: n }, (_, i) => quadros[Math.round((i / (n - 1)) * total)])
  const [w, h] = [640, 344]
  const pecas = await Promise.all(escolhidos.map(async (q, i) => [
    { input: await sharp(q.foto).extract({ left: 0, top: 48, width: 1920, height: 1032 }).resize(w, h).toBuffer(), left: (i % 4) * (w + 8), top: Math.floor(i / 4) * (h + 34) },
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="30"><text x="8" y="22" font-family="Segoe UI" font-size="19" fill="#eceae4">${(q.t / 1000).toFixed(1)} s</text></svg>`), left: (i % 4) * (w + 8), top: Math.floor(i / 4) * (h + 34) + h },
  ]))
  await sharp({ create: { width: 4 * (w + 8) - 8, height: 4 * (h + 34), channels: 3, background: '#120f0b' } }).composite(pecas.flat()).jpeg({ quality: 82 }).toFile(path.join(PASTA, 'folha-de-contato.jpg'))
}

async function passear() {
  const sharp = daRaiz('sharp')
  const navegador = await daRaiz('playwright').chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
  try {
    const p = await navegador.newPage({ viewport: { width: 1920, height: 1080 } })
    const erros = []
    p.on('pageerror', (e) => erros.push(e.message))
    await p.goto(`file:///${path.join(__dirname, '..', 'index.html').split(path.sep).join('/')}`)
    await p.waitForTimeout(1200)
    const r = semente(41)
    const mao = criarMao(p, r)
    if (process.argv.includes('--fotos')) { await comFotos(p, mao, sharp); return }
    await p.evaluate(medidor)
    for (const loja of ['ferreiro', 'boticario', 'taverna']) {
      await p.selectOption(k('loja'), loja)
      await p.waitForTimeout(700)
      for (let i = 0; i < 2; i++) await visita(p, mao, r)
    }
    const dela = await p.evaluate(() => window.medida)
    await p.locator(k('Tela-mestre')).click()
    await p.waitForTimeout(12000)
    const tudo = await p.evaluate(() => window.medida)
    const p95 = (l) => { const s = l.map((q) => q.dt).sort((a, b) => a - b); return s[Math.floor(s.length * 0.95)] }
    const mestre = tudo.quadros.slice(dela.quadros.length)
    const pior = (l) => l.reduce((m, x) => Math.max(m, x.dura), 0)
    const conta = { jogadora: { quadros: dela.quadros.length, p95: Number(p95(dela.quadros).toFixed(1)), tarefaMaisLonga: pior(dela.tarefas), tarefas: dela.tarefas.length }, mestre: { quadros: mestre.length, p95: Number(p95(mestre).toFixed(1)), tarefaMaisLonga: pior(tudo.tarefas.slice(dela.tarefas.length)) }, erros }
    await sharp(Buffer.from(grafico(dela.amostras))).jpeg({ quality: 88 }).toFile(path.join(PASTA, 'movimento.jpg'))
    process.stdout.write(`${JSON.stringify(conta)}\n`)
    const passou = erros.length === 0 && [conta.jogadora, conta.mestre].every((c) => c.p95 <= TETO.p95 && c.tarefaMaisLonga < TETO.tarefa)
    process.stdout.write(passou ? 'PASSOU\n' : 'NÃO PASSOU\n')
    process.exitCode = passou ? 0 : 1
  } finally { await navegador.close() }
}
passear()
