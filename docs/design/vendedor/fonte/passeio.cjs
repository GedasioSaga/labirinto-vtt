// O passeio: usa a página de verdade, só com mouse e teclado, como gente (250 ms de atraso e mão que erra um pouco), e mede.
// Rodar da raiz do repositório: node docs/design/vendedor/fonte/passeio.cjs <pasta>
//   Abre o navegador uma vez só. Primeiro mede (quanto demora pôr 20 coisas na vitrine, p95 do quadro e a tarefa mais longa com 60 imagens,
//   e o gráfico do movimento); depois, noutra página, tira a folha de contato, porque fotografar atrasa os quadros.
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const daRaiz = (n) => require(path.join(RAIZ, 'node_modules', n))
const PAGINA = `file:///${path.join(__dirname, '..', 'index.html').split(path.sep).join('/')}`
const ATRASO = 250
const TETO = { p95: 20, tarefa: 200, vinte: 60 }
const QUANTAS = 20

/** Sorteio com semente: o mesmo passeio sempre. */
const semente = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** Uma mão: espera, erra um pouco o alvo e leva tempo para chegar. */
function criarMao(p, r) {
  const pausa = (ms) => p.waitForTimeout(ms)
  const alvo = async (quem) => { await quem.scrollIntoViewIfNeeded(); const c = await quem.boundingBox(); return { x: c.x + c.width * (0.5 + (r() - 0.5) * 0.4), y: c.y + c.height * (0.5 + (r() - 0.5) * 0.4) } }
  return {
    pausa,
    async clicar(quem) { await pausa(ATRASO + r() * 160); const a = await alvo(quem); await p.mouse.move(a.x, a.y, { steps: 9 }); await p.mouse.down(); await pausa(50); await p.mouse.up() },
    async arrastar(quem, x, y) { await pausa(ATRASO + r() * 160); const a = await alvo(quem); await p.mouse.move(a.x, a.y, { steps: 6 }); await p.mouse.down(); await p.mouse.move((a.x + x) / 2, (a.y + y) / 2 - 40, { steps: 12 }); await p.mouse.move(x + r() * 20, y + r() * 14, { steps: 12 }); await p.mouse.up() },
    async escrever(texto) { await p.keyboard.type(texto, { delay: 95 + r() * 50 }) },
  }
}
const k = (nome) => `[data-k="${nome}"]`
const naLoja = (p) => p.evaluate(() => window.loja.nucleo.mundo.loja.estoque.length)

// -------------------------------------------------------------------- o mestre põe 20 coisas na vitrine
async function esvaziar(p) {
  await p.click(k('aba-lugar'))
  if (await p.locator(`${k('esvaziar')}:enabled`).count()) await p.click(k('esvaziar'))
  await p.waitForTimeout(300)
}
async function cronometrar(p, faz) { await esvaziar(p); const t0 = Date.now(); await faz(); return { segundos: Number(((Date.now() - t0) / 1000).toFixed(1)), coisas: await naLoja(p) } }
async function arrastandoUmaAUma(p, mao, r) {
  const palco = await p.locator('.vidro').boundingBox()
  const falta = p.locator('[data-item][data-na-loja="false"]')
  while ((await naLoja(p)) < QUANTAS) {
    if ((await falta.count()) === 0) await mao.clicar(p.locator('.pasta__nome[aria-expanded="false"]').first())
    await mao.arrastar(falta.first(), palco.x + palco.width * (0.25 + r() * 0.5), palco.y + palco.height * (0.2 + r() * 0.45))
  }
}
async function buscando(p, mao) {
  const nomes = await p.evaluate(() => window.loja.nucleo.acervo.itens.map((i) => i.nome))
  await mao.clicar(p.locator(k('busca')))
  for (const nome of nomes) {
    if ((await naLoja(p)) >= QUANTAS) break
    await mao.pausa(ATRASO)
    await mao.escrever(nome.toLowerCase().slice(0, 5))
    await p.keyboard.press('Enter')
  }
  await p.keyboard.press('Escape')
}
async function porPastas(p, mao) {
  const palco = await p.locator('.vidro').boundingBox()
  for (let i = 0; (await naLoja(p)) < QUANTAS; i++) await mao.arrastar(p.locator('.pasta[data-fundo="0"] > .pasta__topo').nth(i), palco.x + palco.width / 2, palco.y + palco.height * 0.4)
}

// -------------------------------------------------------------------- ela compra, vende e pechincha
async function pechinchar(p, mao, r) {
  if (!(await p.locator(`${k('pechinchar')}:enabled`).count())) return
  await mao.clicar(p.locator(k('pechinchar')))
  await mao.pausa(420)
  /** Espera a loja pensar. `false`: a conversa acabou. */
  const minhaVez = async () => { for (let i = 0; i < 30 && (await p.locator(k('oferecer')).count()); i++) { if (await p.locator(`${k('oferecer')}:enabled`).count()) return true; await p.waitForTimeout(100) } return false }
  for (let i = 0; i < 5 && (await minhaVez()); i++) {
    const falas = p.locator('.dito:enabled')
    if (r() < 0.6 && (await falas.count()) > 1) { await mao.clicar(falas.nth(Math.floor(r() * ((await falas.count()) - 1)))); await mao.pausa(500) }
    if (!(await minhaVez())) break
    const regua = await p.locator('.regua input').boundingBox()
    const { dela, loja, de, ate } = await p.evaluate(() => { const i = document.querySelector('.regua input'); return { dela: Number(i.value), loja: Number(document.querySelector('.regua__loja b').textContent), de: Number(i.min), ate: Number(i.max) } })
    if (loja - dela <= Math.max(2, loja * 0.04)) { await mao.clicar(p.locator(k('aceitar'))); break }
    const x = (v) => regua.x + 17 + ((v - de) / (ate - de)) * (regua.width - 34)
    await p.mouse.move(x(dela), regua.y + regua.height / 2, { steps: 5 })
    await p.mouse.down()
    await p.mouse.move(x(Math.min(loja, dela + (loja - dela) * 0.4)), regua.y + regua.height / 2, { steps: 14 })
    await p.mouse.up()
    if (await minhaVez()) await mao.clicar(p.locator(k('oferecer')))
    await mao.pausa(650)
  }
  await minhaVez()
  // Cinco ofertas e nada: quem joga cansa e aceita o que a loja pede. Se a bolsa não alcança, deixa no preço da etiqueta.
  for (const saida of [`${k('aceitar')}:enabled`, k('largar')]) if (await p.locator(saida).count()) { await mao.clicar(p.locator(saida)); break }
  await mao.pausa(1900)
}
async function visita(p, mao, r) {
  // A pessoa de mentira pode ter deixado uma pechincha no meio, e com ela aberta nada mais se pega.
  if (await p.locator(k('largar')).count()) { await mao.clicar(p.locator(k('largar'))); await mao.pausa(500) }
  const livres = p.locator('.nicho[data-estado="livre"] .peca')
  const qual = livres.nth(Math.floor(r() * (await livres.count())))
  if (r() < 0.5) { await mao.clicar(qual); await mao.pausa(700); await mao.clicar(p.locator('.carta .bt--forte').first()) } else { const t = await p.locator('.palco').boundingBox(); await mao.arrastar(qual, t.x + t.width / 2, t.y + t.height * 0.7) }
  await mao.pausa(500)
  await pechinchar(p, mao, r)
  if (await p.locator(`${k('pagar')}:enabled`).count()) { await mao.clicar(p.locator(k('pagar'))); await mao.pausa(1000) } else { const c = p.locator('.posta'); if (await c.count()) await mao.clicar(c.first()); await mao.pausa(500) }
  const vende = p.locator('.coisa[aria-disabled="false"]')
  if ((await vende.count()) && r() < 0.6) { await mao.clicar(vende.first()); await mao.pausa(500); if (await p.locator(`${k('pagar')}:enabled`).count()) await mao.clicar(p.locator(k('pagar'))); await mao.pausa(900) }
}

// -------------------------------------------------------------------- a medida
/** Dentro da página: cada quadro, cada tarefa longa e, a cada 0,1 s, onde está o que se mexe. */
const medidor = () => {
  const m = (window.medida = { quadros: [], tarefas: [], amostras: [] })
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.tarefas.push({ em: Math.round(e.startTime), dura: Math.round(e.duration) }) }).observe({ entryTypes: ['longtask'] })
  let antes = 0
  const anda = (t) => { if (antes) m.quadros.push({ em: t, dt: t - antes }); antes = t; requestAnimationFrame(anda) }
  requestAnimationFrame(anda)
  const jeito = (s) => { const no = document.querySelector(s); return no ? new DOMMatrixReadOnly(getComputedStyle(no).transform) : null }
  setInterval(() => {
    const voa = jeito('.voo__coisa')
    const braco = jeito('.travessao')
    const { mundo, quem } = window.loja.nucleo
    const n = mundo.pessoas[quem].negocio
    m.amostras.push({ t: performance.now(), voa: voa ? voa.f : null, moedas: document.querySelectorAll('.voo__moeda').length, vela: n ? jeito('.vela__corpo').f : null, balanca: (Math.atan2(braco.b, braco.a) * 180) / Math.PI, pedido: n?.pedido ?? null, oferta: n?.oferta ?? null, bolsa: mundo.pessoas[quem].bolsa })
  }, 100)
}
function grafico(amostras) {
  const [L, H] = [1800, 900]
  const t0 = amostras[0].t
  const dura = amostras.at(-1).t - t0
  const x = (t) => 110 + ((t - t0) / dura) * (L - 150)
  const faixas = [
    { cor: ['#e98a7c', '#f0b75c'], topo: 40, alto: 230, series: ['pedido', 'oferta'], legenda: ['a loja pede', 'ela oferece'] },
    { cor: ['#9fd08a'], topo: 310, alto: 120, series: ['balanca'], legenda: ['braço da balança (graus)'] },
    { cor: ['#fff0bd'], topo: 470, alto: 100, series: ['vela'], legenda: ['cera gasta (px)'] },
    { cor: ['#8fb9d8', '#e0a44a'], topo: 610, alto: 100, series: ['voa', 'moedas'], legenda: ['altura da coisa no ar', 'moedas no ar'] },
    { cor: ['#e6b25e'], topo: 750, alto: 90, series: ['bolsa'], legenda: ['moedas na bolsa'] },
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

async function abrir(navegador, w = 1920, h = 1080) {
  const p = await navegador.newPage({ viewport: { width: w, height: h } })
  p.erros = []
  p.on('pageerror', (e) => p.erros.push(e.message))
  await p.goto(PAGINA)
  await p.waitForSelector('.acervo')
  await p.waitForTimeout(1200)
  return p
}
const robos = (p) => p.click(k('Garoa e Tordo jogam sozinhos'))

async function medir(navegador, pasta) {
  const p = await abrir(navegador)
  const r = semente(41)
  const mao = criarMao(p, r)
  await p.evaluate(medidor)
  let [quadrosAte, tarefasAte] = [0, 0]
  /** O que se passou desde a última vez que se perguntou. */
  async function trecho() {
    const { quadros, tarefas } = await p.evaluate(() => ({ quadros: window.medida.quadros.map((q) => q.dt), tarefas: window.medida.tarefas.map((t) => t.dura) }))
    const [q, t] = [quadros.slice(quadrosAte).sort((a, b) => a - b), tarefas.slice(tarefasAte)]
    ;[quadrosAte, tarefasAte] = [quadros.length, tarefas.length]
    return { quadros: q.length, p95: Number((q[Math.floor(q.length * 0.95)] ?? 0).toFixed(1)), tarefaMaisLonga: Math.max(0, ...t) }
  }
  const conta = { vinte: {}, erros: p.erros }
  await robos(p)
  await trecho()
  for (const [jeito, faz] of Object.entries({ arrastando: arrastandoUmaAUma, buscando, porPastas })) conta.vinte[jeito] = await cronometrar(p, () => faz(p, mao, r))
  conta.porItens = await trecho()

  // Tudo o que há no Acervo, 60 por página: mexe com a vitrine cheia, depois deixa as pessoas de mentira comprarem.
  await esvaziar(p)
  await p.locator(k('Coisas por página')).fill('60')
  for (let i = 0; i < (await p.locator('.pasta[data-fundo="0"]').count()); i++) await mao.arrastar(p.locator('.pasta[data-fundo="0"] > .pasta__topo').nth(i), 960, 300)
  // A última pasta abriu a página dela: volta para a cheia.
  if (await p.locator(`${k('folha-volta')}:enabled`).count()) await mao.clicar(p.locator(k('folha-volta')))
  await p.waitForTimeout(600)
  conta.imagens = await p.locator('.nicho').count()
  await p.mouse.move(760, 300)
  for (let i = 0; i < 40; i++) await p.mouse.move(560 + ((i * 83) % 800), 180 + ((i * 47) % 260), { steps: 3 })
  await mao.clicar(p.locator(k('conta-+10%')))
  await mao.clicar(p.locator(k('arruma-preco')))
  await mao.arrastar(p.locator('.nicho .peca').nth(12), 1200, 420)
  for (const lugar of ['taverna', 'joalheiro', 'feira']) { await mao.clicar(p.locator(k('aba-lugar'))); await mao.clicar(p.locator(k(`lugar-${lugar}`))); await mao.pausa(500) }
  await robos(p)
  await p.waitForTimeout(12000)
  conta.mestre = await trecho()

  await p.click(k('Tela-jogadora'))
  await p.waitForTimeout(900)
  const antes = await p.evaluate(() => window.medida.amostras.length)
  // Se o robô se perder no fim, o que já foi medido não se perde junto.
  try { for (let i = 0; i < 6; i++) await visita(p, mao, r) } catch (e) { conta.travou = e.message.split('\n').slice(0, 3).join(' ') }
  conta.jogadora = await trecho()
  const amostras = (await p.evaluate(() => window.medida.amostras)).slice(antes)
  await daRaiz('sharp')(Buffer.from(grafico(amostras))).jpeg({ quality: 88 }).toFile(path.join(pasta, 'movimento.jpg'))
  await p.close()
  const passou = !conta.travou && conta.erros.length === 0 && [conta.porItens, conta.mestre, conta.jogadora].every((c) => c.p95 <= TETO.p95 && c.tarefaMaisLonga < TETO.tarefa) && Object.values(conta.vinte).every((v) => v.segundos < TETO.vinte && v.coisas >= QUANTAS)
  return { ...conta, passou }
}

/** Uma compra com pechincha, do clique à moeda, em 16 quadros. */
async function folhaDeContato(p, pasta) {
  const sharp = daRaiz('sharp')
  const mao = criarMao(p, semente(5))
  const quadros = []
  let tira = true
  const t0 = Date.now()
  const fotografa = (async () => { while (tira) { quadros.push({ t: Date.now() - t0, foto: await p.screenshot({ type: 'jpeg', quality: 80 }) }); await p.waitForTimeout(60) } })()
  await mao.clicar(p.locator('.nicho[data-estado="livre"] .peca').nth(3))
  await mao.pausa(500)
  await mao.clicar(p.locator('.carta .bt--forte').first())
  await mao.pausa(600)
  await pechinchar(p, mao, semente(5))
  await mao.clicar(p.locator(k('pagar')))
  await mao.pausa(1100)
  tira = false
  await fotografa
  const n = 16
  const escolhidos = Array.from({ length: n }, (_, i) => quadros[Math.round((i / (n - 1)) * (quadros.length - 1))])
  const [w, h] = [640, 344]
  const pecas = await Promise.all(escolhidos.map(async (q, i) => [
    { input: await sharp(q.foto).extract({ left: 0, top: 48, width: 1920, height: 1032 }).resize(w, h).toBuffer(), left: (i % 4) * (w + 8), top: Math.floor(i / 4) * (h + 34) },
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="30"><text x="8" y="22" font-family="Segoe UI" font-size="19" fill="#eceae4">${(q.t / 1000).toFixed(1)} s</text></svg>`), left: (i % 4) * (w + 8), top: Math.floor(i / 4) * (h + 34) + h },
  ]))
  await sharp({ create: { width: 4 * (w + 8) - 8, height: 4 * (h + 34), channels: 3, background: '#120f0b' } }).composite(pecas.flat()).jpeg({ quality: 82 }).toFile(path.join(pasta, 'folha-de-contato.jpg'))
}

const abrirNavegador = () => daRaiz('playwright').chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
module.exports = { abrir, abrirNavegador, criarMao, folhaDeContato, k, medir, robos, semente }

if (require.main === module) (async () => {
  const pasta = process.argv[2]
  const navegador = await abrirNavegador()
  try {
    const conta = await medir(navegador, pasta)
    process.stdout.write(`${JSON.stringify(conta)}\n${conta.passou ? 'PASSOU' : 'NÃO PASSOU'}\n`)
    process.exitCode = conta.passou ? 0 : 1
    const p = await abrir(navegador)
    await robos(p)
    await p.click(k('encher'))
    await p.click(k('Tela-jogadora'))
    await p.waitForTimeout(900)
    await folhaDeContato(p, pasta)
  } finally { await navegador.close() }
})()
