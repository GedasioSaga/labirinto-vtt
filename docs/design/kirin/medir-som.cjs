// Mede o som da cena golpe/kirin (a bola de raio desde a etapa A3; a medida nasceu no som do Kirin, etapa 4a) a partir
// do WAV que scripts/gravar-cena.cjs gravou (kirin.wav na --pasta) e escreve, na mesma pasta:
//   som.json        LUFS integrado e pico verdadeiro (ffmpeg ebur128 e scripts/som/medidas.cjs), cortes, cliques
//                   (detectarCliques) e a envoltória: RMS em janelas de 0,1 s, com os critérios do plano
//   envoltoria.png  o gráfico da envoltória (tudo e a faixa da chuva, 2 a 8 kHz) com as batidas do roteiro marcadas
//   envoltoria.svg  o mesmo desenho, em vetor
// Medir não é ouvir: os números dizem volume, pico e a ordem das batidas; timbre e gosto só o ouvido decide.
// Os tempos das batidas e das pistas vêm da própria cena (client/src/animacoes/golpe/kirin.ts, empacotada pelo esbuild).
// Rodar da raiz do repo, depois de gravar:
//   node docs/design/kirin/medir-som.cjs [--pasta <saída do gravador>] [--tabela] [--sem-grafico] [--movimento <grafico.svg>]
// --movimento: o grafico.svg de medir-bola.cjs --grafico; grava também movimento-e-som.svg/.png (a envoltória embaixo
// do gráfico do movimento, no mesmo eixo de tempo).
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const medidas = require(path.join(RAIZ, 'scripts', 'som', 'medidas.cjs'))

const args = process.argv.slice(2)
const valorDe = (nome, padrao) => {
  const i = args.indexOf(nome)
  return i >= 0 && args[i + 1] ? args[i + 1] : padrao
}
const SAIDA = path.resolve(valorDe('--pasta', path.join(os.homedir(), 'Animações', 'saida', 'kirin', 'etapa-4a')))
const WAV = path.join(SAIDA, 'kirin.wav')

const JANELA_S = 0.1
const PASSO_FINO_S = 0.01
/**
 * Metas. LUFS e pico: as da bola de raio (dreamy-giggling-owl.md, Parte A: -23 a -18 LUFS, pico até -1 dBTP; as do
 * Kirin eram -22 a -18 e -1,5). A hierarquia (estrondo > carga > tempestade) é a mesma que o Kirin tinha com o rugido.
 */
const META = {
  lufs: [-23, -18],
  picoVerdadeiroDbtp: -1,
  picoDaCenaS: [10.3, 10.45],
  cargaAbaixoDoEstrondoDb: [3, 10],
  tempestadeAbaixoDaCargaDb: 10,
  brancoAbaixoDoEstrondoDb: 8,
  fimDbfs: -60,
  chuvaSomeDb: 20,
}
const FAIXA_DA_CHUVA_HZ = [2000, 8000]

const arred = (v, casas = 2) => (Number.isFinite(v) ? Math.round(v * 10 ** casas) / 10 ** casas : null)
const virgula = (v, casas = 1) => (v === null || !Number.isFinite(v) ? '?' : v.toFixed(casas).replace('.', ','))
const db = medidas.db

/** ROTEIRO_DO_KIRIN e as pistas do som, lidos da cena de verdade. */
function lerCena() {
  const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))
  const golpe = path.join(RAIZ, 'client', 'src', 'animacoes', 'golpe').split(path.sep).join('/')
  const pacote = esbuild.buildSync({
    stdin: { contents: `export { ROTEIRO_DO_KIRIN, PISTAS_DO_SOM_DO_KIRIN } from '${golpe}/kirin.ts'`, resolveDir: RAIZ, sourcefile: 'entrada.js', loader: 'js' },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'es2020',
    write: false,
  })
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', pacote.outputFiles[0].text)(modulo, modulo.exports, require)
  return modulo.exports
}

/** Lê um WAV PCM 16 bits ou float 32 em canais Float32 (o mesmo leitor de docs/design/mascara-caveira/medir.cjs). */
function lerWav(arquivo) {
  const b = fs.readFileSync(arquivo)
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error('não é WAV')
  let pos = 12
  let formato = null
  let dados = null
  while (pos + 8 <= b.length) {
    const id = b.toString('ascii', pos, pos + 4)
    const tam = b.readUInt32LE(pos + 4)
    if (id === 'fmt ') formato = { codigo: b.readUInt16LE(pos + 8), canais: b.readUInt16LE(pos + 10), taxa: b.readUInt32LE(pos + 12), bits: b.readUInt16LE(pos + 22) }
    if (id === 'data') dados = b.subarray(pos + 8, pos + 8 + tam)
    pos += 8 + tam + (tam % 2)
  }
  if (!formato || !dados) throw new Error('WAV sem fmt ou data')
  const bytes = formato.bits / 8
  const n = Math.floor(dados.length / (bytes * formato.canais))
  const canais = Array.from({ length: formato.canais }, () => new Float32Array(n))
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < formato.canais; c++) {
      const o = (i * formato.canais + c) * bytes
      canais[c][i] = formato.codigo === 3 ? dados.readFloatLE(o) : dados.readInt16LE(o) / 32768
    }
  }
  return { canais, taxa: formato.taxa, formato }
}

function ebur128(arquivo) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', arquivo, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${String(r.stderr).slice(-600)}`)
  const texto = `${r.stdout}\n${r.stderr}`
  const resumo = texto.slice(texto.lastIndexOf('Summary:'))
  return {
    lufsIntegrado: Number((resumo.match(/I:\s+(-?[0-9.]+) LUFS/) || [])[1]),
    truePeakDbtp: Number((resumo.match(/Peak:\s+(-?[0-9.]+|-inf) dBFS/) || [])[1]),
  }
}

/** Biquad de Butterworth (RBJ) aplicado duas vezes: 4ª ordem de cada lado da faixa. */
function filtrar(x, taxa, tipo, f) {
  const w = (2 * Math.PI * f) / taxa
  const alfa = Math.sin(w) / (2 * Math.SQRT1_2)
  const c = Math.cos(w)
  const a0 = 1 + alfa
  const b = tipo === 'highpass' ? [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0] : [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0]
  const a = [(-2 * c) / a0, (1 - alfa) / a0]
  let y = x
  for (let vez = 0; vez < 2; vez++) {
    const saida = new Float64Array(y.length)
    let x1 = 0
    let x2 = 0
    let y1 = 0
    let y2 = 0
    for (let i = 0; i < y.length; i++) {
      const v = b[0] * y[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2
      x2 = x1
      x1 = y[i]
      y2 = y1
      y1 = v
      saida[i] = v
    }
    y = saida
  }
  return y
}

/** RMS de qualquer trecho em O(1), pela soma acumulada dos quadrados. */
function medidorDeRms(x, taxa) {
  const acum = new Float64Array(x.length + 1)
  for (let i = 0; i < x.length; i++) acum[i + 1] = acum[i] + x[i] * x[i]
  return (de, ate) => {
    const a = Math.max(0, Math.round(de * taxa))
    const b = Math.min(x.length, Math.round(ate * taxa))
    return b > a ? Math.sqrt((acum[b] - acum[a]) / (b - a)) : 0
  }
}

/** A janela de 0,1 s mais alta com o começo entre `de` e `ate - 0,1` (passo de 10 ms): nível e centro. */
function janelaMaisAlta(rms, de, ate) {
  let melhor = { dbfs: -Infinity, centroS: de + JANELA_S / 2 }
  for (let k = 0; de + k * PASSO_FINO_S + JANELA_S <= ate + 1e-9; k++) {
    const ini = de + k * PASSO_FINO_S
    const v = db(rms(ini, ini + JANELA_S))
    if (v > melhor.dbfs) melhor = { dbfs: v, centroS: ini + JANELA_S / 2 }
  }
  return melhor
}

const mediana = (lista) => {
  const ord = [...lista].sort((a, b) => a - b)
  return ord.length ? ord[Math.floor(ord.length / 2)] : -Infinity
}

function medir() {
  if (!fs.existsSync(WAV)) throw new Error(`não achei ${WAV}; grave antes com scripts/gravar-cena.cjs`)
  const cena = lerCena()
  const R = cena.ROTEIRO_DO_KIRIN
  const pistas = cena.PISTAS_DO_SOM_DO_KIRIN
  const { canais, taxa, formato } = lerWav(WAV)
  const duracao = canais[0].length / taxa
  const mono = medidas.mono(canais)
  const rms = medidorDeRms(mono, taxa)
  const faixa = filtrar(filtrar(mono, taxa, 'highpass', FAIXA_DA_CHUVA_HZ[0]), taxa, 'lowpass', FAIXA_DA_CHUVA_HZ[1])
  const rmsDaFaixa = medidorDeRms(faixa, taxa)

  const r128 = ebur128(WAV)
  const eventos = medidas.detectarCliques(canais, taxa)
  const cliques = eventos.filter((e) => e.tipo === 'clique')
  const noLimite = canais.reduce((s, c) => s + c.reduce((n, v) => n + (Math.abs(v) >= 32767 / 32768 ? 1 : 0), 0), 0)
  let doGravador = null
  try {
    doGravador = JSON.parse(fs.readFileSync(path.join(SAIDA, 'medidas.json'), 'utf8')).som ?? null
  } catch {
    doGravador = null
  }
  const houveCorte = noLimite > 0 || Boolean(doGravador && doGravador.houveCorte)

  // Envoltória em janelas de 0,1 s na linha do tempo (para o gráfico e para o JSON).
  const janelas = Math.ceil(duracao / JANELA_S - 1e-9)
  const envoltoria = Array.from({ length: janelas }, (_, k) => db(rms(k * JANELA_S, (k + 1) * JANELA_S)))
  const envoltoriaDaFaixa = Array.from({ length: janelas }, (_, k) => db(rmsDaFaixa(k * JANELA_S, (k + 1) * JANELA_S)))

  const cenaInteira = janelaMaisAlta(rms, 0, duracao)
  const estrondo = janelaMaisAlta(rms, R.impacto, R.impacto + 0.25)
  // A carga da bola: de 7,0 a 9,5 s (os nomes do roteiro ficaram os do Kirin: `rugidoInicio` e `rugidoFim`).
  const carga = janelaMaisAlta(rms, R.rugidoInicio, R.rugidoFim)
  const cargaMedia = db(rms(R.rugidoInicio, R.rugidoFim))
  const tempestade = db(rms(0, R.bolsaoInicio))
  const brancoDe = META.picoDaCenaS[1]
  const branco = janelaMaisAlta(rms, brancoDe, R.brancoFim)
  const brancoMedio = db(rms(brancoDe, R.brancoFim))
  const fim = db(rms(duracao - 0.2, duracao))
  let picoDoFim = 0
  for (const c of canais) for (let i = Math.round((duracao - 0.2) * taxa); i < c.length; i++) picoDoFim = Math.max(picoDoFim, Math.abs(c[i]))

  // A chuva: a faixa de 2 a 8 kHz em volta de 1,0 s contra a mesma faixa depois de 12,6 s. As faíscas da cratera ainda
  // estalam até ~13,1 s e têm agudo: o critério da chuva olha as janelas SEM faísca; as com faísca vão à parte.
  const chuvaEm1s = db(rmsDaFaixa(0.75, 1.25))
  const faiscas = pistas.filter((p) => p.nome.startsWith('faisca-da-cratera-')).map((p) => p.quando)
  const depois = []
  for (let ini = 12.6; ini + JANELA_S <= duracao + 1e-9; ini += JANELA_S) {
    const comFaisca = faiscas.some((f) => f > ini - 0.25 && f < ini + JANELA_S)
    depois.push({ inicio: arred(ini, 2), dbfs: db(rmsDaFaixa(ini, ini + JANELA_S)), comFaisca })
  }
  const semFaisca = depois.filter((j) => !j.comFaisca).map((j) => j.dbfs)
  const chuvaDepoisSemFaisca = Math.max(-140, ...semFaisca)
  const chuvaDepoisComFaisca = Math.max(-140, ...depois.map((j) => j.dbfs))
  const chuvaDepoisMediana = Math.max(-140, mediana(depois.map((j) => j.dbfs)))

  const criterio = (nome, valor, meta, passou, nota) => ({ nome, valor, meta, passou, ...(nota ? { nota } : {}) })
  const criterios = [
    criterio('LUFS integrado (ebur128)', r128.lufsIntegrado, `${META.lufs[0]} a ${META.lufs[1]}`, r128.lufsIntegrado >= META.lufs[0] && r128.lufsIntegrado <= META.lufs[1]),
    criterio('pico verdadeiro (dBTP, ebur128)', r128.truePeakDbtp, `<= ${META.picoVerdadeiroDbtp}`, r128.truePeakDbtp <= META.picoVerdadeiroDbtp),
    criterio('houveCorte', houveCorte, 'false', !houveCorte),
    criterio('cliques (detectarCliques)', cliques.length, '0', cliques.length === 0),
    criterio('pico da cena inteira: centro da janela de 0,1 s mais alta (s)', arred(cenaInteira.centroS, 3), `${META.picoDaCenaS[0]} a ${META.picoDaCenaS[1]}`, cenaInteira.centroS >= META.picoDaCenaS[0] - 1e-9 && cenaInteira.centroS <= META.picoDaCenaS[1] + 1e-9, `nível ${virgula(cenaInteira.dbfs)} dBFS`),
    criterio(
      'pico da carga abaixo do estrondo (dB)',
      arred(estrondo.dbfs - carga.dbfs),
      `${META.cargaAbaixoDoEstrondoDb[0]} a ${META.cargaAbaixoDoEstrondoDb[1]}`,
      estrondo.dbfs - carga.dbfs >= META.cargaAbaixoDoEstrondoDb[0] && estrondo.dbfs - carga.dbfs <= META.cargaAbaixoDoEstrondoDb[1],
      `estrondo ${virgula(estrondo.dbfs)} dBFS; carga ${virgula(carga.dbfs)} dBFS em ${virgula(carga.centroS, 2)} s`,
    ),
    criterio('média de 0 a 3 s abaixo do pico da carga (dB)', arred(carga.dbfs - tempestade), `>= ${META.tempestadeAbaixoDaCargaDb}`, carga.dbfs - tempestade >= META.tempestadeAbaixoDaCargaDb, `tempestade ${virgula(tempestade)} dBFS; contra a MÉDIA da carga (${virgula(cargaMedia)} dBFS) fica ${virgula(cargaMedia - tempestade)} dB abaixo`),
    criterio(
      'branco (10,45 a 10,85 s) abaixo do estrondo (dB), pela janela mais alta do trecho',
      arred(estrondo.dbfs - branco.dbfs),
      `>= ${META.brancoAbaixoDoEstrondoDb}`,
      estrondo.dbfs - branco.dbfs >= META.brancoAbaixoDoEstrondoDb,
      `janela mais alta ${virgula(branco.dbfs)} dBFS em ${virgula(branco.centroS, 2)} s; média do trecho ${virgula(brancoMedio)} dBFS`,
    ),
    criterio('últimos 0,2 s (dBFS RMS)', arred(fim), `< ${META.fimDbfs}`, fim < META.fimDbfs, `pico do trecho ${picoDoFim > 0 ? `${virgula(db(picoDoFim))} dBFS` : 'zero digital'}`),
    criterio(
      'chuva depois de 12,6 s: faixa de 2 a 8 kHz abaixo do nível em 1,0 s (dB), janelas sem faísca da cratera',
      arred(chuvaEm1s - chuvaDepoisSemFaisca),
      `>= ${META.chuvaSomeDb}`,
      chuvaEm1s - chuvaDepoisSemFaisca >= META.chuvaSomeDb,
      `em 1,0 s ${virgula(chuvaEm1s)} dBFS; depois, sem faísca ${virgula(chuvaDepoisSemFaisca)} dBFS, mediana ${virgula(chuvaDepoisMediana)} dBFS; contando as janelas com faísca a mais alta chega a ${virgula(chuvaDepoisComFaisca)} dBFS (${virgula(chuvaEm1s - chuvaDepoisComFaisca)} dB abaixo)`,
    ),
  ]

  const som = {
    aviso: 'Medir não é ouvir: estes números conferem volume, pico e a ordem das batidas. Timbre e gosto só o ouvido decide.',
    wav: { arquivo: WAV, taxa, canais: formato.canais, bits: formato.bits, duracaoS: arred(duracao, 3) },
    ebur128: r128,
    lufsIntegradoMedidas: arred(medidas.lufsIntegrado(canais, taxa), 2),
    picoVerdadeiroMedidasDbtp: arred(db(medidas.picoVerdadeiro(canais)), 2),
    picoDeAmostraDbfs: arred(db(medidas.picoDeAmostra(canais)), 2),
    houveCorte,
    amostrasNoLimiteDoWav: noLimite,
    doGravador,
    cliques: cliques.length,
    eventosDeAtaque: eventos.filter((e) => e.tipo === 'ataque').length,
    eventosDeTrem: eventos.filter((e) => e.tipo === 'trem').length,
    cliquesDetalhe: cliques.slice(0, 20).map((c) => ({ t: arred(c.t, 3), saltoDbfs: arred(c.saltoDbfs, 1), razao: arred(c.razao, 1) })),
    criterios,
    passou: criterios.every((c) => c.passou),
    chuvaDepoisDe12s6: depois.map((j) => ({ ...j, dbfs: arred(j.dbfs, 1) })),
    pistas: pistas.map((p) => ({ nome: p.nome, quando: arred(p.quando, 3) })),
    envoltoria: { janelaS: JANELA_S, rmsDbfs: envoltoria.map((v) => arred(v, 1)), faixaDe2a8kHzDbfs: envoltoriaDaFaixa.map((v) => arred(v, 1)) },
  }
  fs.writeFileSync(path.join(SAIDA, 'som.json'), `${JSON.stringify(som, null, 2)}\n`)
  return { som, R, pistas, envoltoria, envoltoriaDaFaixa, duracao, estrondo, carga }
}

// ── Gráfico ─────────────────────────────────────────────────────────────────
// Uma linha por série no mesmo eixo (dBFS), tinta de texto neutra, grade recuada, legenda e rótulo direto.
// Cores: os dois primeiros lugares da paleta de referência do skill dataviz (validados juntos no modo claro).
const COR = { fundo: '#fcfcfb', tinta: '#0b0b0b', tinta2: '#52514e', apagada: '#898781', grade: '#e1e0d9', eixo: '#c3c2b7', faixa: '#f0efec', tudo: '#2a78d6', chuva: '#eb6834' }
const PISO_DB = -78

function desenhar({ som, R, pistas, envoltoria, envoltoriaDaFaixa, duracao, estrondo, carga }) {
  const L = 1600
  const A = 680
  const m = { esq: 64, dir: 28, cima: 150, baixo: 54 }
  const larg = L - m.esq - m.dir
  const alt = A - m.cima - m.baixo
  const x = (t) => m.esq + (t / duracao) * larg
  const y = (v) => m.cima + (Math.min(0, Math.max(PISO_DB, v)) / PISO_DB) * alt
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const p = []
  p.push(`<rect width="${L}" height="${A}" fill="${COR.fundo}"/>`)
  p.push(`<text x="${m.esq}" y="30" font-size="18" font-weight="600" fill="${COR.tinta}">Bola de raio · envoltória do som</text>`)
  p.push(
    `<text x="${m.esq}" y="52" font-size="13" fill="${COR.tinta2}">RMS em janelas de 0,1 s (dBFS) · ${virgula(som.ebur128.lufsIntegrado)} LUFS integrado · pico verdadeiro ${virgula(som.ebur128.truePeakDbtp)} dBTP · ${som.cliques} clique(s) · medir não é ouvir</text>`,
  )
  // Legenda (duas séries): amostra de linha + nome em tinta de texto.
  const legenda = [
    ['tudo', COR.tudo],
    ['faixa da chuva (2 a 8 kHz)', COR.chuva],
  ]
  let lx = m.esq
  for (const [nome, cor] of legenda) {
    p.push(`<line x1="${lx}" y1="72" x2="${lx + 22}" y2="72" stroke="${cor}" stroke-width="2.5" stroke-linecap="round"/>`)
    p.push(`<text x="${lx + 28}" y="76" font-size="12" fill="${COR.tinta2}">${esc(nome)}</text>`)
    lx += 28 + nome.length * 6.6 + 26
  }
  // Trechos do roteiro que os critérios medem.
  const trechos = [
    [0, R.bolsaoInicio, 'tempestade'],
    [R.rugidoInicio, R.rugidoFim, 'carga'],
    [R.impacto, R.brancoFim, 'branco'],
  ]
  for (const [de, ate, nome] of trechos) {
    p.push(`<rect x="${x(de)}" y="${m.cima}" width="${x(ate) - x(de)}" height="${alt}" fill="${COR.faixa}"/>`)
    p.push(`<text x="${(x(de) + x(ate)) / 2}" y="${m.cima + alt - 8}" font-size="11" text-anchor="middle" fill="${COR.apagada}">${nome}</text>`)
  }
  // Grade e eixos.
  for (let v = 0; v >= PISO_DB; v -= 12) {
    p.push(`<line x1="${m.esq}" y1="${y(v)}" x2="${L - m.dir}" y2="${y(v)}" stroke="${COR.grade}" stroke-width="1"/>`)
    p.push(`<text x="${m.esq - 8}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="${COR.apagada}" style="font-variant-numeric: tabular-nums">${v === 0 ? '0' : `−${-v}`}</text>`)
  }
  p.push(`<text x="${m.esq - 46}" y="${m.cima - 10}" font-size="11" fill="${COR.apagada}">dBFS</text>`)
  p.push(`<line x1="${m.esq}" y1="${m.cima + alt}" x2="${L - m.dir}" y2="${m.cima + alt}" stroke="${COR.eixo}" stroke-width="1"/>`)
  for (let t = 0; t <= duracao + 1e-9; t++) {
    p.push(`<line x1="${x(t)}" y1="${m.cima + alt}" x2="${x(t)}" y2="${m.cima + alt + 5}" stroke="${COR.eixo}" stroke-width="1"/>`)
    p.push(`<text x="${x(t)}" y="${m.cima + alt + 20}" font-size="11" text-anchor="middle" fill="${COR.apagada}" style="font-variant-numeric: tabular-nums">${t}</text>`)
  }
  p.push(`<text x="${L - m.dir}" y="${m.cima + alt + 40}" font-size="11" text-anchor="end" fill="${COR.apagada}">tempo da cena (s) · os tracinhos na base são as pistas do som</text>`)
  // As pistas (tapete de tracinhos na base).
  for (const pista of pistas) p.push(`<line x1="${x(pista.quando)}" y1="${m.cima + alt - 1}" x2="${x(pista.quando)}" y2="${m.cima + alt - 7}" stroke="${COR.tinta2}" stroke-width="1"/>`)
  // Batidas do roteiro: fio vertical e rótulo no alto, em fileiras para não encavalar.
  const batidas = [
    [R.nuvemAcende, 'nuvem acende'],
    [R.raioNaNuvem1, 'raio'],
    [R.raioNaNuvem2, 'raio'],
    [R.ramoNaSerra, 'ramo na serra'],
    [R.bolsaoInicio, 'bolsão'],
    [R.olhosAcendem, 'ignição'],
    [R.desenhoInicio, 'arcos convergem'],
    [R.rugidoInicio, 'carga'],
    [R.painel1, 'painel 1'],
    [R.painel2, 'painel 2'],
    [R.painel3, 'painel 3'],
    [R.recuoInicio, 'recuo'],
    [R.mergulhoInicio, 'queda'],
    [R.impacto, 'ESTRONDO'],
    [R.brancoFim, 'impact frame'],
    [R.anelInicio, 'anel'],
    [R.ceuAbreInicio, 'céu abre'],
    [R.chuvaFim, 'chuva zero'],
    [R.somePretoInicio, 'some em preto'],
  ]
  const FILEIRAS = 4
  const fimDaFileira = Array(FILEIRAS).fill(-Infinity)
  for (const [t, nome] of batidas) {
    const largura = nome.length * 6.4 + 10
    let f = fimDaFileira.findIndex((fimX) => x(t) - 3 >= fimX)
    if (f < 0) f = fimDaFileira.indexOf(Math.min(...fimDaFileira))
    fimDaFileira[f] = x(t) + largura
    const yRotulo = m.cima - 12 - (FILEIRAS - 1 - f) * 15
    p.push(`<line x1="${x(t)}" y1="${yRotulo + 3}" x2="${x(t)}" y2="${m.cima + alt}" stroke="${COR.eixo}" stroke-width="1"/>`)
    p.push(`<text x="${x(t) + 4}" y="${yRotulo}" font-size="11" fill="${nome === 'ESTRONDO' ? COR.tinta : COR.tinta2}"${nome === 'ESTRONDO' ? ' font-weight="600"' : ''}>${esc(nome)}</text>`)
  }
  // As duas séries (linha de 2 px; o que cai abaixo do piso encosta nele).
  const linha = (valores, cor) => {
    const pontos = valores.map((v, k) => `${x((k + 0.5) * JANELA_S).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
    p.push(`<polyline points="${pontos}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`)
  }
  linha(envoltoriaDaFaixa, COR.chuva)
  linha(envoltoria, COR.tudo)
  // Rótulo direto de cada série, num trecho calmo (5,6 s): acima da linha dela.
  const rotulo = (valores, nome, t, dy) => {
    const v = valores[Math.round(t / JANELA_S)]
    p.push(`<text x="${x(t)}" y="${y(v) + dy}" font-size="12" text-anchor="middle" fill="${COR.tinta2}" stroke="${COR.fundo}" stroke-width="3" paint-order="stroke">${esc(nome)}</text>`)
  }
  rotulo(envoltoria, 'tudo', 5.6, -12)
  rotulo(envoltoriaDaFaixa, '2 a 8 kHz', 5.6, 20)
  // Os dois níveis que mandam na hierarquia: estrondo e pico do rugido, com o valor.
  const marca = (ponto, nome, lado) => {
    p.push(`<circle cx="${x(ponto.centroS)}" cy="${y(ponto.dbfs)}" r="4.5" fill="${COR.tudo}" stroke="${COR.fundo}" stroke-width="2"/>`)
    p.push(
      `<text x="${x(ponto.centroS) + lado * 9}" y="${y(ponto.dbfs) - 8}" font-size="12" text-anchor="${lado > 0 ? 'start' : 'end'}" fill="${COR.tinta}" stroke="${COR.fundo}" stroke-width="3" paint-order="stroke">${esc(nome)} ${virgula(ponto.dbfs)} dBFS</text>`,
    )
  }
  marca(carga, 'pico da carga', -1)
  marca(estrondo, 'estrondo', 1)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">${p.join('')}</svg>`
}

/**
 * A envoltória EMBAIXO do gráfico do movimento (o grafico.svg de medir-bola.cjs --grafico), na mesma linha do tempo:
 * as constantes são as de lá (960 px, o tempo de 64 a 936 px). Se o gráfico de cima não tiver 960 px, para: a escala
 * não bateria e o desenho mentiria.
 */
const MOVIMENTO = { largura: 960, esquerda: 64, direita: 24, painel: 170, entre: 44, baixo: 40 }

function desenharComMovimento(svgDoMovimento, { som, R, pistas, envoltoria, envoltoriaDaFaixa }) {
  const largura = Number((svgDoMovimento.match(/<svg[^>]*\swidth="(\d+)"/) || [])[1])
  const alturaDeCima = Number((svgDoMovimento.match(/<svg[^>]*\sheight="(\d+)"/) || [])[1])
  if (largura !== MOVIMENTO.largura || !alturaDeCima) throw new Error(`o gráfico do movimento tem ${largura} px de largura, não ${MOVIMENTO.largura}: a linha do tempo não bateria`)
  const x0 = MOVIMENTO.esquerda
  const x1 = MOVIMENTO.largura - MOVIMENTO.direita
  const x = (t) => x0 + (t / R.fim) * (x1 - x0)
  const rotulo = alturaDeCima + 8
  const topo = rotulo + 10
  const base = topo + MOVIMENTO.painel
  const altura = base + MOVIMENTO.baixo
  const y = (v) => topo + (Math.min(0, Math.max(PISO_DB, v)) / PISO_DB) * MOVIMENTO.painel
  const p = []
  p.push(`<text x="${x0}" y="${rotulo}" font-size="13" font-weight="600" fill="#1f2328">Som: RMS em janelas de 0,1 s (dBFS) · ${virgula(som.ebur128.lufsIntegrado)} LUFS · pico ${virgula(som.ebur128.truePeakDbtp)} dBTP · ${som.cliques} clique(s) · medir não é ouvir</text>`)
  for (let v = 0; v >= PISO_DB; v -= 12) {
    p.push(`<line x1="${x0}" y1="${y(v)}" x2="${x1}" y2="${y(v)}" stroke="${COR.grade}" stroke-width="1"/>`)
    p.push(`<text x="${x0 - 6}" y="${y(v) + 4}" font-size="10" text-anchor="end" fill="${COR.apagada}">${v === 0 ? '0' : `−${-v}`}</text>`)
  }
  for (let t = 0; t <= R.fim + 1e-9; t++) {
    p.push(`<line x1="${x(t)}" y1="${topo}" x2="${x(t)}" y2="${base}" stroke="${COR.grade}" stroke-width="1"/>`)
    p.push(`<text x="${x(t)}" y="${base + 16}" font-size="10" text-anchor="middle" fill="${COR.apagada}">${t}</text>`)
  }
  p.push(`<text x="${x1}" y="${base + 32}" font-size="10" text-anchor="end" fill="${COR.apagada}">tempo da cena (s), o mesmo eixo dos painéis de cima · tracinhos: as pistas do som · azul: tudo · laranja: 2 a 8 kHz</text>`)
  for (const pista of pistas) p.push(`<line x1="${x(pista.quando)}" y1="${base - 1}" x2="${x(pista.quando)}" y2="${base - 7}" stroke="${COR.tinta2}" stroke-width="1"/>`)
  const linha = (valores, cor) => p.push(`<polyline points="${valores.map((v, k) => `${x((k + 0.5) * JANELA_S).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${cor}" stroke-width="1.6" stroke-linejoin="round"/>`)
  linha(envoltoriaDaFaixa, COR.chuva)
  linha(envoltoria, COR.tudo)
  const interno = svgDoMovimento.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${MOVIMENTO.largura}" height="${altura}" viewBox="0 0 ${MOVIMENTO.largura} ${altura}" font-family="Segoe UI, system-ui, sans-serif"><rect width="100%" height="100%" fill="#ffffff"/>${interno}${p.join('')}</svg>`
  return { svg, largura: MOVIMENTO.largura, altura }
}

async function gravarPng(svg, arquivo = 'envoltoria.png', largura = 1600, altura = 680) {
  const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
  const navegador = await chromium.launch({ channel: 'msedge' })
  try {
    const pagina = await navegador.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1 })
    await pagina.setContent(`<!doctype html><html><body style="margin:0;background:${COR.fundo}">${svg}</body></html>`)
    await pagina.screenshot({ path: path.join(SAIDA, arquivo), clip: { x: 0, y: 0, width: largura, height: altura } })
  } finally {
    await navegador.close()
  }
}

async function principal() {
  const r = medir()
  const { som } = r
  console.log(`som da bola de raio · ${som.wav.duracaoS} s · ${som.ebur128.lufsIntegrado} LUFS · pico ${som.ebur128.truePeakDbtp} dBTP · ${som.cliques} clique(s), ${som.eventosDeAtaque} ataque(s), ${som.eventosDeTrem} trem(ns)`)
  for (const c of som.criterios) console.log(`${c.passou ? 'ok  ' : 'FALHA'} ${c.nome}: ${c.valor} (meta ${c.meta})${c.nota ? ` · ${c.nota}` : ''}`)
  for (const c of som.cliquesDetalhe) console.log(`  clique em ${c.t} s · salto ${c.saltoDbfs} dBFS · razão ${c.razao}`)
  if (args.includes('--tabela')) {
    const e = som.envoltoria.rmsDbfs
    for (let k = 0; k < e.length; k += 10) console.log(`${String(k / 10).padStart(4)} s  ${e.slice(k, k + 10).map((v) => (v === null ? '  -inf' : v.toFixed(1).padStart(6))).join(' ')}`)
  }
  if (!args.includes('--sem-grafico')) {
    const svg = desenhar(r)
    fs.writeFileSync(path.join(SAIDA, 'envoltoria.svg'), svg)
    await gravarPng(svg)
    // Com --movimento <grafico.svg>: a envoltória embaixo do gráfico do movimento, no mesmo eixo de tempo.
    const movimento = valorDe('--movimento', null)
    if (movimento) {
      const junto = desenharComMovimento(fs.readFileSync(path.resolve(movimento), 'utf8'), r)
      fs.writeFileSync(path.join(SAIDA, 'movimento-e-som.svg'), junto.svg)
      await gravarPng(junto.svg, 'movimento-e-som.png', junto.largura, junto.altura)
      console.log(`movimento-e-som.png: o gráfico de ${movimento} com a envoltória embaixo, no mesmo eixo de tempo`)
    }
  }
  console.log(`${som.passou ? 'PASSOU' : 'NÃO PASSOU'} · som.json${args.includes('--sem-grafico') ? '' : ', envoltoria.png e envoltoria.svg'} em ${SAIDA}`)
  console.log('medir não é ouvir: ninguém ouviu este som ainda.')
}

principal().catch((e) => {
  console.error(e)
  process.exit(1)
})
