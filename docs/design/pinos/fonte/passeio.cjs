// O passeio: usa a página de verdade, só com mouse e teclado, com ritmo de gente (250 ms de atraso, mão que erra um pouco), e mede.
// Rodar da raiz do repositório: node docs/design/pinos/fonte/passeio.cjs <pasta> [medir] [fotos] [tudo]
//   Abre o navegador uma vez só. `medir`: cravar e escrever, achar um entre 100, e 300 pinos (p95 do quadro e a tarefa mais longa).
//   `fotos`: as telas e a folha de contato do pino entrando. `tudo`: guarda também cada painel aberto, para conferir o desenho.
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const daRaiz = (n) => require(path.join(RAIZ, 'node_modules', n))
const PAGINA = `file:///${path.join(__dirname, '..', 'index.html').split(path.sep).join('/')}`
const ATRASO = 250
const TETO = { cravar: 6, achar: 5, p95: 20, tarefa: 200 }

/** Sorteio com semente: o mesmo passeio sempre. */
const semente = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const k = (nome) => `[data-k="${nome}"]`

/** Uma mão: espera, leva tempo para chegar e erra um pouco o alvo. */
function criarMao(p, r) {
  const pausa = (ms) => p.waitForTimeout(ms)
  const mao = {
    pausa,
    async ir(x, y) { await pausa(ATRASO + r() * 120); await p.mouse.move(x + (r() - 0.5) * 8, y + (r() - 0.5) * 8, { steps: 12 }) },
    async apertar() { await p.mouse.down(); await pausa(60); await p.mouse.up() },
    async clicar(seletor) { const c = await p.locator(seletor).first().boundingBox(); await mao.ir(c.x + c.width / 2, c.y + c.height / 2); await mao.apertar() },
    async noMapa(x, y) { await mao.ir(x, y); await mao.apertar() },
    async escrever(texto) { await pausa(ATRASO); await p.keyboard.type(texto, { delay: 95 + r() * 45 }) },
    async tecla(t) { await pausa(ATRASO); await p.keyboard.press(t) },
  }
  return mao
}
const medidor = () => {
  const m = (window.medida = { quadros: [], tarefas: [] })
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.tarefas.push(Math.round(e.duration)) }).observe({ entryTypes: ['longtask'] })
  let antes = 0
  const anda = (t) => { if (antes) m.quadros.push(t - antes); antes = t; requestAnimationFrame(anda) }
  requestAnimationFrame(anda)
}
/** O que se passou desde a última pergunta. */
const trecho = (p) => p.evaluate(() => { const m = window.medida; const q = m.quadros.splice(0).sort((a, b) => a - b); const t = m.tarefas.splice(0); return { quadros: q.length, p95: Number((q[Math.floor(q.length * 0.95)] ?? 0).toFixed(1)), pior: Number((q.at(-1) ?? 0).toFixed(1)), tarefaMaisLonga: Math.max(0, ...t) } })

async function abrir(navegador, w = 1920, h = 1080) {
  const p = await navegador.newPage({ viewport: { width: w, height: h } })
  p.erros = []
  p.on('pageerror', (e) => p.erros.push(e.message))
  await p.goto(PAGINA)
  await p.waitForSelector('.furo')
  await p.waitForTimeout(1500)
  return p
}
const estado = (p, fn, ...a) => p.evaluate(fn, ...a)
const cabeca = (p, nome) => estado(p, (n) => { const { q } = window.pinos; const x = q.vista.pinos.find((v) => v.nome === n); const c = q.cabeca(x.id); const m = document.querySelector('.mapa').getBoundingClientRect(); return { x: c.x + m.left, y: c.y + m.top } }, nome)

// -------------------------------------------------------------------- medir
const NOMES = ['Pegadas na lama', 'Baú do porão', 'Ponte frágil', 'O barqueiro', 'Carta rasgada']
async function medir(navegador) {
  const p = await abrir(navegador)
  const r = semente(23)
  const mao = criarMao(p, r)
  await p.evaluate(medidor)
  const conta = { cravar: [], achar: [], erros: p.erros }
  // Cravar e escrever: metade pela tecla, metade pela bandeja. O relógio para quando o cartão fecha com o nome dentro.
  for (const [i, nome] of NOMES.entries()) {
    const antes = await estado(p, () => window.pinos.app.mundo.mapa.ordem.length)
    const t0 = Date.now()
    const porTecla = i % 2 === 0
    if (porTecla) await mao.tecla(String(i + 1)); else await mao.clicar(k(['', 'pega-tesouro', '', 'pega-alguem'][i]))
    await mao.noMapa(500 + r() * 900, 300 + r() * 420)
    await mao.escrever(nome)
    await mao.tecla('Enter')
    const certo = await estado(p, ([n, a]) => { const { mapa } = window.pinos.app.mundo; return mapa.ordem.length === a + 1 && mapa.pinos[mapa.ordem.at(-1)].nome === n && window.pinos.app.aberto === null }, [nome, antes])
    conta.cravar.push({ jeito: porTecla ? 'tecla' : 'bandeja', segundos: Number(((Date.now() - t0) / 1000).toFixed(1)), certo })
    await mao.pausa(500)
  }
  // Uma imagem do computador solta no mapa vira um pino com a foto na cabeça. E a tela dela não pode levar nada do que é só do mestre.
  conta.imagemSolta = await estado(p, async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 60, height: 40 }); c.getContext('2d').fillRect(0, 0, 60, 40)
    const dataTransfer = new DataTransfer(); dataTransfer.items.add(new File([await new Promise((f) => { c.toBlob(f) })], 'retrato_antigo.png', { type: 'image/png' }))
    document.querySelector('.palco').dispatchEvent(new DragEvent('drop', { dataTransfer, clientX: 1200, clientY: 330, bubbles: true, cancelable: true }))
    await new Promise((f) => { setTimeout(f, 500) })
    const { mapa } = window.pinos.app.mundo; const u = mapa.pinos[mapa.ordem.at(-1)]
    return u.nome === 'retrato antigo' && u.naCabeca && Boolean(u.imagem)
  })
  await mao.tecla('Escape')
  conta.poucos = await trecho(p)
  // Achar um entre 100: abre a busca, escreve o começo do nome, olha a lista e escolhe.
  await estado(p, () => window.pinos.encherAte(100))
  await mao.pausa(700)
  await trecho(p)
  const alvos = await estado(p, () => { const l = window.pinos.app.mundo.mapa; return [31, 58, 77, 93].map((i) => { const id = l.ordem.filter((x) => l.pinos[x].cena === 'vila')[i]; return { id, nome: l.pinos[id].nome } }) })
  for (const a of alvos) {
    const t0 = Date.now()
    await mao.tecla('/')
    const partes = a.nome.split(' ')
    await mao.escrever(`${partes[0].slice(0, 4)} ${partes.at(-1).slice(0, 3)}`.toLowerCase())
    await mao.pausa(ATRASO)
    await p.keyboard.press('Enter')
    await p.waitForFunction((id) => window.pinos.app.aberto === id, a.id, { timeout: 4000 }).catch(() => null)
    conta.achar.push({ nome: a.nome, segundos: Number(((Date.now() - t0) / 1000).toFixed(1)), certo: await estado(p, (id) => window.pinos.app.aberto === id, a.id) })
    await mao.pausa(420)
    await mao.tecla('Escape'); await mao.clicar('.lista .busca input'); await p.keyboard.press('Control+A'); await p.keyboard.press('Delete'); await mao.tecla('Escape'); await mao.tecla('Escape')
  }
  conta.cem = await trecho(p)
  // 300 pinos: aproxima, afasta, anda com o mapa, passa o mouse, abre um monte, arrasta um pino, escreve; e a jogadora anda por ele.
  await mao.clicar(k('teste')); await mao.clicar(k('encher')); await mao.pausa(900)
  conta.encher = await trecho(p)
  for (let i = 0; i < 5; i++) { await p.mouse.move(700 + i * 120, 420 + (i % 2) * 160, { steps: 8 }); for (let j = 0; j < 9; j++) { await p.mouse.wheel(0, (i % 2 ? 1 : -1) * 120); await p.waitForTimeout(28) } await mao.pausa(200) }
  for (let i = 0; i < 4; i++) { await p.mouse.move(1000, 500); await p.mouse.down({ button: 'middle' }); await p.mouse.move(1000 + (i % 2 ? -380 : 380), 500 + (i % 2 ? 160 : -160), { steps: 34 }); await p.mouse.up({ button: 'middle' }) }
  await mao.tecla('f')
  for (let i = 0; i < 30; i++) await p.mouse.move(400 + ((i * 97) % 1100), 200 + ((i * 53) % 600), { steps: 3 })
  const monte = await estado(p, () => { const { q } = window.pinos; const g = q.vista.pinos.map((x) => q.onde(x.id)).find((y) => y.ids.length > 2 && y.ids.length < 9); const [x, y] = q.tela(g.x, g.y); return { x, y: y + 40 } })
  await mao.noMapa(monte.x, monte.y); await mao.pausa(500); conta.leque = await estado(p, () => window.pinos.q.leque !== null); await mao.tecla('Escape')
  // De perto, um pino que ninguém cobre: é o que uma pessoa pegaria para arrastar.
  await p.mouse.move(960, 500); for (let j = 0; j < 7; j++) { await p.mouse.wheel(0, -120); await p.waitForTimeout(28) } await mao.pausa(250)
  const solto = await estado(p, () => { const { q } = window.pinos; const cabe = (v) => { const c = q.cabeca(v.id); return c.x > 300 && c.x < 1500 && c.y > 120 && c.y < 760 }; const vizinho = (v) => Math.min(...q.vista.pinos.filter((o) => o !== v).map((o) => Math.hypot(o.x - v.x, o.y - v.y))); const x = q.vista.pinos.filter((v) => q.onde(v.id).ids.length === 1 && cabe(v)).sort((m, n) => vizinho(n) - vizinho(m))[0]; const c = q.cabeca(x.id); return { x: c.x, y: c.y + 48, id: x.id, em: [x.x, x.y] } })
  await p.mouse.move(solto.x, solto.y, { steps: 6 }); await p.mouse.down(); await p.mouse.move(solto.x + 160, solto.y + 60, { steps: 30 }); await p.mouse.up()
  conta.arrastou = await estado(p, (s) => window.pinos.app.mundo.mapa.pinos[s.id].x > s.em[0] + 1, solto)
  await mao.tecla('l'); await mao.pausa(400); await p.mouse.move(1750, 600); for (let i = 0; i < 20; i++) { await p.mouse.wheel(0, 240); await p.waitForTimeout(30) } await mao.tecla('l')
  conta.trezentos = await trecho(p)
  await mao.clicar(k('tela-jogadora')); await mao.pausa(700)
  await mao.noMapa(700, 560); await p.waitForTimeout(1800); await mao.tecla('Escape'); await mao.noMapa(1100, 700); await p.waitForTimeout(1800)
  conta.jogadora = await trecho(p)
  conta.semSegredo = await estado(p, () => { const { app, q } = window.pinos; const dela = JSON.stringify(q.vista.pinos.concat(q.vista.fios)); const { mapa } = app.mundo; const seus = mapa.ordem.map((id) => mapa.pinos[id]).filter((x) => x.quem.modo === 'mestre' || x.escondido); return seus.length > 0 && seus.every((x) => !dela.includes(`"${x.id}"`) && !(x.nomeMeu && dela.includes(x.nomeMeu))) })
  await p.close()
  conta.passou = p.erros.length === 0 && conta.imagemSolta && conta.semSegredo && conta.leque && conta.arrastou && conta.cravar.every((c) => c.certo && c.segundos <= TETO.cravar) && conta.achar.every((c) => c.certo && c.segundos <= TETO.achar) && [conta.trezentos, conta.jogadora].every((c) => c.p95 <= TETO.p95) && [conta.poucos, conta.cem, conta.encher, conta.trezentos, conta.jogadora].every((c) => c.tarefaMaisLonga < TETO.tarefa)
  return conta
}

// -------------------------------------------------------------------- fotos
const sharp = daRaiz('sharp')
const foto = async (p, arquivo) => sharp(await p.screenshot()).jpeg({ quality: 86 }).toFile(arquivo)
async function folha(pecas, w, h, colunas, arquivo) {
  const l = Math.ceil(pecas.length / colunas)
  const partes = await Promise.all(pecas.map(async ([nome, img], i) => { const [x, y] = [(i % colunas) * (w + 8), Math.floor(i / colunas) * (h + 32)]; return [{ input: await sharp(img).resize(w, h, { fit: 'cover' }).toBuffer(), left: x, top: y }, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="30"><text x="6" y="21" font-family="Segoe UI" font-size="18" fill="#eceae4">${nome}</text></svg>`), left: x, top: y + h }] }))
  await sharp({ create: { width: colunas * (w + 8) - 8, height: l * (h + 32), channels: 3, background: '#120f0b' } }).composite(partes.flat()).jpeg({ quality: 86 }).toFile(arquivo)
}
/** O pino entrando, quadro a quadro: o tempo da página é parado e andado na mão, para a foto não atrasar o movimento. */
async function contato(p, arquivo) {
  await estado(p, () => { const { q } = window.pinos; q.enquadrar(); window.relogio = performance.now(); performance.now = () => window.relogio })
  await p.keyboard.press('1')
  await p.mouse.move(1240, 700, { steps: 3 })
  await p.mouse.down(); await p.mouse.up()
  const pecas = []
  for (const t of [0, 40, 80, 120, 140, 170, 210, 250, 300, 350, 420, 500, 600, 700, 780]) {
    await estado(p, (v) => { window.relogio0 ??= window.relogio; window.relogio = window.relogio0 + v; window.pinos.q.pedir() }, t)
    await p.waitForTimeout(60)
    pecas.push([`${t} ms`, await p.screenshot({ clip: { x: 1130, y: 590, width: 340, height: 190 } })])
  }
  await folha(pecas, 340, 190, 5, arquivo)
  await p.reload(); await p.waitForSelector('.furo'); await p.waitForTimeout(1200)
}
async function fotos(navegador, pasta, tudo) {
  const p = await abrir(navegador)
  const mao = criarMao(p, semente(9))
  const abrirNoMapa = async (nome) => { const c = await cabeca(p, nome); await p.mouse.move(c.x, c.y, { steps: 4 }); await mao.apertar(); await mao.pausa(420) }
  let n = 0
  const guardar = async (nome, de = p) => { if (tudo) await foto(de, path.join(pasta, `painel-${String(++n).padStart(2, '0')}-${nome.replaceAll(/[ ,]+/g, '-')}.jpg`)) }
  await guardar('abriu')
  await abrirNoMapa('Barraca de temperos')
  await foto(p, path.join(pasta, 'mestre-1920.jpg'))
  if (tudo) {
    await p.click(k('mais')); await mao.pausa(400); await guardar('aparência')
    for (const [aba, nome] of [['acontece', 'o que acontece'], ['quem', 'quem vê'], ['caminho', 'caminho']]) { await p.click(k(`aba-${aba}`)); await mao.pausa(200); await guardar(nome) }
    await p.click(k('aba-acontece')); await p.click(k('exp-0')); await mao.pausa(450); await guardar('espelho'); await p.click(k('fechar-espelho'))
    await p.keyboard.press('Escape'); await p.keyboard.press('Escape')
    await p.keyboard.press('5'); await p.mouse.move(1300, 650, { steps: 5 }); await mao.pausa(250); await guardar('na mão'); await p.keyboard.press('Escape')
    await p.click(k('acervo')); await mao.pausa(300); await guardar('do Acervo'); await p.keyboard.press('Escape')
    await p.click(k('ajuda')); await mao.pausa(200); await guardar('ajuda'); await p.keyboard.press('Escape'); await mao.pausa(150)
    await p.click(k('cena-caverna')); await mao.pausa(700); await guardar('caverna, mestre'); await p.click(k('cena-salao')); await mao.pausa(700); await guardar('salão, mestre'); await p.click(k('cena-vila')); await mao.pausa(600)
    await p.mouse.move(300, 200); await p.keyboard.down('Shift'); await p.mouse.down(); await p.mouse.move(1100, 800, { steps: 10 }); await p.mouse.up(); await p.keyboard.up('Shift'); await p.keyboard.press('l'); await mao.pausa(450); await guardar('vários e lista'); await p.keyboard.press('Escape'); await p.keyboard.press('Escape')
  }
  await p.keyboard.press('Escape'); await mao.pausa(200)
  await p.click(k('tela-jogadora')); await mao.pausa(700)
  await guardar('ela, vila')
  await abrirNoMapa('Barraca de temperos')
  await foto(p, path.join(pasta, 'jogadora-1920.jpg'))
  await p.keyboard.press('Escape')
  if (tudo) {
    await abrirNoMapa('Quadro de avisos'); await p.click(k('segue')); await p.click(k('resolvido')); await mao.pausa(500); await guardar('ela, resolvido'); await p.keyboard.press('Escape')
    await p.click(k('diario')); await mao.pausa(400); await guardar('ela, diário'); await p.click(k('diario')); await mao.pausa(300)
    await p.mouse.click(700, 420, { button: 'right' }); await mao.pausa(250); await guardar('ela, chamar'); await p.keyboard.press('Escape')
    await abrirNoMapa('O salão'); await mao.pausa(700); await guardar('ela, salão'); await abrirNoMapa('Laje solta'); await mao.pausa(500); await guardar('ela, laje'); await p.keyboard.press('Escape'); await abrirNoMapa('O baú da cripta'); await mao.pausa(300); await guardar('ela, trancado'); await p.keyboard.press('Escape')
  }
  await p.click(k('tela-mestre')); await mao.pausa(500); await p.click(k('cena-vila')); await mao.pausa(500)
  await contato(p, path.join(pasta, 'cravar-quadro-a-quadro.jpg'))
  await p.click(k('teste')); await p.click(k('encher')); await mao.pausa(700)
  const g = await estado(p, () => { const { q } = window.pinos; const m = q.vista.pinos.map((x) => q.onde(x.id)).filter((y) => y.ids.length > 4 && y.ids.length < 9 && y.y > 7 && y.y < 18)[0]; const [x, y] = q.tela(m.x, m.y); return { x, y: y + 40 } })
  await p.mouse.move(g.x, g.y, { steps: 4 }); await mao.apertar(); await mao.pausa(500)
  await foto(p, path.join(pasta, '300-pinos-e-leque.jpg'))
  const erros = p.erros
  await p.close()
  const m = await abrir(navegador, 1366, 768)
  const maoM = criarMao(m, semente(9))
  const c = await cabeca(m, 'A dona da carroça')
  await m.mouse.click(c.x, c.y); await maoM.pausa(400); await m.click(k('mais')); await m.click(k('aba-acontece')); await maoM.pausa(450)
  await foto(m, path.join(pasta, 'mestre-1366.jpg'))
  await m.keyboard.press('Escape'); await m.keyboard.press('Escape'); await m.click(k('tela-jogadora')); await maoM.pausa(600)
  const d = await cabeca(m, 'Quadro de avisos')
  await m.mouse.click(d.x, d.y); await maoM.pausa(500)
  await foto(m, path.join(pasta, 'jogadora-1366.jpg'))
  erros.push(...m.erros)
  await m.close()
  return erros
}

;(async () => {
  const [pasta, ...pedidos] = process.argv.slice(2)
  const quer = (o) => pedidos.length === 0 || pedidos.includes(o)
  fs.mkdirSync(pasta, { recursive: true })
  const navegador = await daRaiz('playwright').chromium.launch({ channel: 'msedge', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
  try {
    if (quer('fotos')) { try { const erros = await fotos(navegador, pasta, pedidos.includes('tudo')); process.stdout.write(`fotos: ${erros.length ? erros.join(' | ') : 'nenhum erro na página'}\n`) } catch (e) { process.stdout.write(`fotos pararam: ${e.stack.split('\n').slice(0, 5).join(' ')}\n`); process.exitCode = 1 } }
    if (quer('medir')) { const conta = await medir(navegador); process.stdout.write(`${JSON.stringify(conta)}\n${conta.passou ? 'PASSOU' : 'NÃO PASSOU'}\n`); if (!conta.passou) process.exitCode = 1 }
  } finally { await navegador.close() }
})()
