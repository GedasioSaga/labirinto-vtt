// O passeio: usa a página de verdade, com mouse e teclado, no ritmo de gente, e mede. Abre o navegador uma vez só.
// Rodar da raiz do repositório: node docs/design/animacoes-de-lugar/fonte/passeio.cjs <pasta> [medir] [usar] [fotos]
//   `medir`: as catorze em 1920 x 1080 (p95 do quadro e a tarefa mais longa, tocando e montando). `usar`: pular, imagem solta, as duas telas, quem já viu.
//   `fotos`: quatro prints, só para conferir o desenho da página.
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
const PAGINA = `file:///${path.join(__dirname, '..', 'index.html').split(path.sep).join('/')}`
const ATRASO = 250
const TETO = { p95: 20, tarefa: 200 }
const k = (nome) => `[data-k="${nome}"]`

const medidor = () => {
  const m = (window.medida = { quadros: [], tarefas: [], sons: [] })
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.tarefas.push(Math.round(e.duration)) }).observe({ entryTypes: ['longtask'] })
  let antes = 0
  const anda = (t) => { if (antes) m.quadros.push(t - antes); antes = t; requestAnimationFrame(anda) }
  requestAnimationFrame(anda)
  const liga = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...a) { m.sons.push({ s: Number(this.buffer?.duration.toFixed(2)), contexto: this.context.state }); return liga.apply(this, a) }
}
/** O que se passou desde a última pergunta. */
const trecho = (p) => p.evaluate(() => { const m = window.medida; const q = m.quadros.splice(0).sort((a, b) => a - b); const t = m.tarefas.splice(0); return { quadros: q.length, p95: Number((q[Math.floor(q.length * 0.95)] ?? 0).toFixed(1)), pior: Number((q.at(-1) ?? 0).toFixed(1)), tarefa: Math.max(0, ...t) } })
const fase = (p, qual, timeout = 20000) => p.waitForFunction((f) => window.lugares.palco.fase === f, qual, { timeout, polling: 'raf' })
const clicar = async (p, seletor) => { await p.waitForTimeout(ATRASO); await p.locator(seletor).first().click() }

async function abrir(navegador, w = 1920, h = 1080) {
  const p = await navegador.newPage({ viewport: { width: w, height: h } })
  p.erros = []
  p.on('pageerror', (e) => p.erros.push(e.message))
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) p.erros.push(m.text().slice(0, 400)) })
  await p.addInitScript(medidor)
  await p.goto(PAGINA)
  try { await fase(p, 'capa', 45000) } catch (e) { throw new Error(`a página não abriu: ${await p.evaluate(() => JSON.stringify({ fase: window.lugares?.palco.fase, medida: window.medida }))} ${p.erros.join(' | ')}`, { cause: e }) }
  return p
}

async function medir(p) {
  const conta = { capa: await trecho(p), animacoes: [] }
  await p.waitForSelector('.bandeja[data-pronta]', { timeout: 60000 })
  conta.miniaturas = await trecho(p)
  await clicar(p, k('cheia'))
  await p.waitForTimeout(700)
  await fase(p, 'capa')
  conta.palco = await p.evaluate(() => { const c = document.querySelector('.palco__tela'); return [c.width, c.height, Boolean(document.fullscreenElement)] })
  const nomes = await p.evaluate(() => [...document.querySelectorAll('.item')].map((n) => n.dataset.k.replace('animacao-', '')))
  const fotos = ['vale', 'gruta', 'farol', 'costa', 'bosque', null]
  for (const [i, apelido] of nomes.entries()) {
    await trecho(p)
    await p.evaluate(([a, img]) => { const x = window.lugares.estado.pinos[0]; x.animacao = a; x.img = img; window.lugares.avisar('cena') }, [apelido, fotos[i % fotos.length]])
    const t0 = Date.now()
    await fase(p, 'montando')
    await fase(p, 'tocando')
    const montou = { ms: Date.now() - t0, ...(await trecho(p)) }
    await fase(p, 'repouso')
    const tocou = await trecho(p)
    conta.animacoes.push({ apelido, imagem: fotos[i % fotos.length], montou, tocou, passa: tocou.p95 <= TETO.p95 && tocou.tarefa < TETO.tarefa && montou.tarefa < TETO.tarefa })
  }
  await p.evaluate(() => document.exitFullscreen())
  await p.evaluate(() => { const x = window.lugares.estado.pinos[0]; x.animacao = null; x.img = 'vale'; window.lugares.avisar('cena') })
  await fase(p, 'repouso')
  await p.waitForTimeout(400)
  conta.sons = await p.evaluate(() => window.medida.sons.splice(0))
  return conta
}

async function usar(p) {
  const conta = {}
  const t = () => p.evaluate(() => ({ fase: window.lugares.palco.fase, t: window.lugares.palco.t, dura: window.lugares.palco.duracaoS }))
  const pulou = async (gesto) => { await clicar(p, k('mostrar') + ', ' + k('repetir')).catch(() => p.evaluate(() => window.lugares.mostrar())); await fase(p, 'tocando'); await p.waitForTimeout(900); const t0 = Date.now(); await gesto(); await fase(p, 'repouso', 1500); return Date.now() - t0 }
  await p.hover('.lona')
  conta.pularNoPalco = await pulou(() => p.mouse.click(520, 300))
  await p.hover('.lona')
  conta.pularNoEsc = await pulou(() => p.keyboard.press('Escape'))
  await p.hover('.lona')
  conta.pularNoBotao = await pulou(() => p.locator(k('pular')).click())
  // A versão de um segundo.
  await p.hover('.lona'); await clicar(p, k('curta')); await fase(p, 'tocando'); conta.curta = (await t()).dura; await fase(p, 'repouso')
  // O mestre solta a imagem dele em qualquer canto.
  conta.imagemSolta = await p.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 420, height: 980 }); const x = c.getContext('2d'); x.fillStyle = '#7a3b2a'; x.fillRect(0, 0, 420, 980); x.fillStyle = '#f2d27a'; x.fillRect(90, 200, 240, 500)
    const dataTransfer = new DataTransfer(); dataTransfer.items.add(new File([await new Promise((f) => { c.toBlob(f) })], 'retrato.png', { type: 'image/png' }))
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }))
    await new Promise((f) => { setTimeout(f, 900) })
    const n = window.lugares.estado.pinos[0].foto
    return n ? [n.naturalWidth, n.naturalHeight, window.lugares.palco.fase] : null
  })
  await fase(p, 'repouso')
  // Trocar o tipo do pino troca a animação sozinho; o nome novo entra no repouso.
  await p.locator(k('Tipo do pino')).selectOption('floresta'); await fase(p, 'tocando'); await p.keyboard.press('Escape')
  conta.tipoTrocaAnimacao = await p.evaluate(() => document.querySelector('.item[aria-checked="true"]').dataset.k)
  // As duas telas.
  await clicar(p, k('Vista-duas'))
  conta.mapaDelaAntes = await p.locator('.tela--dela .pino').count()
  await trecho(p)
  await clicar(p, k('dele-gruta')); await fase(p, 'tocando'); await p.waitForTimeout(2300)
  conta.fotoDasDuas = true
  if (p.pasta) await p.screenshot({ path: path.join(p.pasta, 'tela-2-jogadora-e-mestre.jpg'), type: 'jpeg', quality: 86 })
  await clicar(p, k('pular-dela')); await fase(p, 'repouso', 1500)
  conta.duasTelas = await trecho(p)
  await clicar(p, k('fechar-dela')); await fase(p, 'vazio')
  conta.mapaDelaDepois = await p.locator('.tela--dela .pino').count()
  await clicar(p, k('dela-gruta')); await fase(p, 'tocando'); conta.segundaVez = (await t()).dura; await fase(p, 'repouso')
  await clicar(p, k('Vista-palco')); await fase(p, 'capa')
  return conta
}

/** O que passa da borda da janela ou fica com o texto cortado. Vazio é o certo. */
const vazamentos = (q) => q.evaluate(() => {
  const nome = (n) => `${n.className?.baseVal ?? n.className ?? n.tagName} "${(n.textContent ?? '').trim().slice(0, 24)}"`
  const visiveis = [...document.querySelectorAll('.topo *, .lado-direito *, .bandeja *')].filter((n) => n.checkVisibility() && !n.closest('.so-leitor, svg, option'))
  return visiveis.filter((n) => { const r = n.getBoundingClientRect(); return r.right > innerWidth + 0.5 || r.left < -0.5 || (n.matches('.item__nome, .gr-bt, .gr-seg__op, .campo__rot') && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 2)) }).map(nome).slice(0, 12)
})

async function fotos(navegador, p, pasta) {
  const tirar = (q, nome) => q.screenshot({ path: path.join(pasta, `${nome}.jpg`), type: 'jpeg', quality: 86 })
  await p.waitForSelector('.bandeja[data-pronta]', { timeout: 60000 })
  await p.mouse.move(1900, 20)
  await tirar(p, 'tela-1-palco')
  await clicar(p, k('mais'))
  await p.evaluate(() => { const c = document.querySelector('.couro'); c.scrollTop = 220; const x = window.lugares.estado.pinos[1]; window.lugares.estado.atual = x.id; window.lugares.avisar('pino'); return window.lugares.mostrar({ parado: true }) })
  await p.waitForTimeout(2500)
  await tirar(p, 'tela-3-mais-escolhas')
  const sobras = { grande: await vazamentos(p) }
  const menor = await abrir(navegador, 1366, 768)
  await menor.waitForSelector('.bandeja[data-pronta]', { timeout: 60000 })
  await tirar(menor, 'tela-4-notebook')
  sobras.notebook = await vazamentos(menor)
  await clicar(menor, k('Vista-duas'))
  sobras.notebookDuas = await vazamentos(menor)
  p.erros.push(...menor.erros)
  return sobras
}

async function principal() {
  const [pasta, ...partes] = process.argv.slice(2)
  if (!pasta) throw new Error('diga a pasta de saída')
  fs.mkdirSync(pasta, { recursive: true })
  const navegador = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] })
  const saida = {}
  const faz = (x) => !partes.length || partes.includes(x)
  try {
    const p = await abrir(navegador)
    if (faz('fotos')) p.pasta = pasta
    saida.placa = await p.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl?.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'sem placa' })
    for (const [nome, fn] of [['medir', () => medir(p)], ['usar', () => usar(p)], ['fotos', () => fotos(navegador, p, pasta)]]) {
      if (!faz(nome)) continue
      try { saida[nome] = await fn() ?? 'feito' } catch (e) { saida[nome] = `parou: ${e.message.split('\n')[0]}`; await p.screenshot({ path: path.join(pasta, `parou-${nome}.jpg`), type: 'jpeg', quality: 80 }).catch(() => {}) }
    }
    saida.erros = p.erros
  } finally { await navegador.close() }
  fs.writeFileSync(path.join(pasta, 'medidas.json'), JSON.stringify(saida, null, 1))
  for (const a of saida.medir?.animacoes ?? []) console.log(`${a.passa ? 'ok ' : 'NAO'} ${a.apelido.padEnd(10)} ${String(a.imagem).padEnd(7)} montou ${a.montou.ms} ms (tarefa ${a.montou.tarefa}) tocou p95 ${a.tocou.p95} pior ${a.tocou.pior} tarefa ${a.tocou.tarefa} em ${a.tocou.quadros} quadros`)
  if (saida.medir?.animacoes) delete saida.medir.animacoes
  console.log(JSON.stringify(saida, null, 1))
}
principal().catch((e) => { console.error(e); process.exitCode = 1 })
