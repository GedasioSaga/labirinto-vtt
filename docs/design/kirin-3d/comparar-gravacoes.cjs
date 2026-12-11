// Compara duas gravações do scripts/gravar-cena.cjs quadro a quadro e amostra a amostra: é o portão B6 do Kirin 3D
// (a 2D depois do encaixe tem de sair igual à de antes).
//
// Rodar de qualquer lugar:
//   node docs/design/kirin-3d/comparar-gravacoes.cjs <gravação A> <gravação B> [--json <arquivo>] [--wav-a <.wav>] [--wav-b <.wav>]
//
// <gravação> é a pasta de saída do gravar-cena (com quadros/ e o .wav) ou direto a pasta dos PNG.
//
// Por que não basta o SHA-256: medido em 12/11/2026, a MESMA cena gravada duas vezes nesta máquina (Edge headless,
// ANGLE D3D11, RTX 3050) não repete bit a bit: uma parte dos quadros sai com alguns pixels 1 ou 2 níveis fora. Então
// o portão é a diferença por pixel contra o piso de ruído de duas gravações sem mudança de código:
//   - maior diferença absoluta por canal (0 a 255) em qualquer pixel de qualquer quadro;
//   - maior diferença média por quadro (média de |a - b| nos 3 canais de todos os pixels);
//   - quantos quadros têm algum pixel diferente e, no pior, quantos pixels.
// PNG com os mesmos bytes é o mesmo quadro (nem é decodificado). Os outros passam pelo ffmpeg (rgb24 cru).
// Som: os dois WAV de 16 bits, amostra a amostra (maior diferença em níveis e o RMS dela em dBFS).
'use strict'
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const PIORES_NA_LISTA = 8

function pastaDosQuadros(gravacao) {
  const dentro = path.join(gravacao, 'quadros')
  return fs.existsSync(dentro) ? dentro : gravacao
}

function listarPng(pasta) {
  return fs.readdirSync(pasta).filter((f) => /^\d+\.png$/.test(f)).sort()
}

function acharWav(gravacao) {
  if (!fs.existsSync(gravacao) || !fs.statSync(gravacao).isDirectory()) return null
  const wavs = fs.readdirSync(gravacao).filter((f) => f.toLowerCase().endsWith('.wav'))
  return wavs.length === 1 ? path.join(gravacao, wavs[0]) : null
}

function pixels(arquivo) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', arquivo, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 256 * 1024 * 1024, windowsHide: true })
  if (r.error || r.status !== 0) throw new Error(`ffmpeg não leu ${arquivo}: ${r.error ? r.error.message : String(r.stderr).trim()}`)
  return r.stdout
}

function compararQuadros(pastaA, pastaB) {
  const a = listarPng(pastaA)
  const b = listarPng(pastaB)
  if (a.length !== b.length || a.some((nome, i) => nome !== b[i])) throw new Error(`as duas pastas não têm os mesmos quadros (${a.length} e ${b.length})`)
  let diferentes = 0
  let maiorDiferenca = 0
  let maiorMedia = 0
  let somaDasMedias = 0
  const piores = []
  for (const nome of a) {
    const bytesA = fs.readFileSync(path.join(pastaA, nome))
    const bytesB = fs.readFileSync(path.join(pastaB, nome))
    if (bytesA.equals(bytesB)) continue
    const pa = pixels(path.join(pastaA, nome))
    const pb = pixels(path.join(pastaB, nome))
    if (pa.length !== pb.length) throw new Error(`${nome}: tamanhos diferentes`)
    let maior = 0
    let soma = 0
    let pixelsDiferentes = 0
    for (let i = 0; i < pa.length; i += 3) {
      const d0 = Math.abs(pa[i] - pb[i])
      const d1 = Math.abs(pa[i + 1] - pb[i + 1])
      const d2 = Math.abs(pa[i + 2] - pb[i + 2])
      const d = d0 > d1 ? (d0 > d2 ? d0 : d2) : d1 > d2 ? d1 : d2
      if (d === 0) continue
      pixelsDiferentes++
      soma += d0 + d1 + d2
      if (d > maior) maior = d
    }
    // PNG com bytes diferentes e pixels iguais (compressão): não conta.
    if (pixelsDiferentes === 0) continue
    const media = soma / pa.length
    diferentes++
    somaDasMedias += media
    if (maior > maiorDiferenca) maiorDiferenca = maior
    if (media > maiorMedia) maiorMedia = media
    piores.push({ quadro: nome, maior, media: Number(media.toFixed(6)), pixels: pixelsDiferentes })
  }
  piores.sort((x, y) => y.maior - x.maior || y.media - x.media)
  return {
    quadros: a.length,
    quadrosDiferentes: diferentes,
    maiorDiferencaPorCanal: maiorDiferenca,
    maiorMediaPorQuadro: Number(maiorMedia.toFixed(6)),
    mediaDasMediasNosDiferentes: diferentes ? Number((somaDasMedias / diferentes).toFixed(6)) : 0,
    maisPixelsNumQuadro: piores.reduce((m, p) => Math.max(m, p.pixels), 0),
    piores: piores.slice(0, PIORES_NA_LISTA),
  }
}

/** As amostras de um WAV PCM de 16 bits (todas, canais intercalados). */
function amostras(arquivo) {
  const bytes = fs.readFileSync(arquivo)
  if (bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WAVE') throw new Error(`${arquivo} não é WAV`)
  let p = 12
  let canais = 2
  let taxa = 48000
  while (p + 8 <= bytes.length) {
    const id = bytes.toString('latin1', p, p + 4)
    const tamanho = bytes.readUInt32LE(p + 4)
    if (id === 'fmt ') {
      if (bytes.readUInt16LE(p + 8) !== 1 || bytes.readUInt16LE(p + 22) !== 16) throw new Error(`${arquivo}: só PCM de 16 bits`)
      canais = bytes.readUInt16LE(p + 10)
      taxa = bytes.readUInt32LE(p + 12)
    }
    if (id === 'data') return { canais, taxa, dados: new Int16Array(bytes.buffer.slice(bytes.byteOffset + p + 8, bytes.byteOffset + p + 8 + (tamanho & ~1))) }
    p += 8 + tamanho + (tamanho & 1)
  }
  throw new Error(`${arquivo} sem o bloco data`)
}

function compararSom(wavA, wavB) {
  if (fs.readFileSync(wavA).equals(fs.readFileSync(wavB))) return { identico: true, a: wavA, b: wavB }
  const a = amostras(wavA)
  const b = amostras(wavB)
  if (a.dados.length !== b.dados.length || a.canais !== b.canais || a.taxa !== b.taxa) return { identico: false, a: wavA, b: wavB, erro: 'formato ou duração diferentes' }
  let maior = 0
  let soma = 0
  let diferentes = 0
  let primeira = -1
  for (let i = 0; i < a.dados.length; i++) {
    const d = Math.abs(a.dados[i] - b.dados[i])
    if (d === 0) continue
    if (primeira < 0) primeira = i
    diferentes++
    soma += d * d
    if (d > maior) maior = d
  }
  const rms = Math.sqrt(soma / a.dados.length) / 32768
  return {
    identico: false,
    a: wavA,
    b: wavB,
    amostrasDiferentes: diferentes,
    deQuantas: a.dados.length,
    primeiraDiferencaS: Number((Math.floor(primeira / a.canais) / a.taxa).toFixed(4)),
    maiorDiferencaEmNiveis: maior,
    maiorDiferencaDbfs: Number((20 * Math.log10(maior / 32768)).toFixed(1)),
    rmsDaDiferencaDbfs: Number((20 * Math.log10(rms)).toFixed(1)),
  }
}

function main() {
  const args = process.argv.slice(2)
  const valor = (flag) => {
    const i = args.indexOf(flag)
    return i >= 0 ? args[i + 1] : undefined
  }
  const pastas = args.filter((x, i) => !x.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')))
  if (pastas.length !== 2) {
    console.error('uso: node comparar-gravacoes.cjs <gravação A> <gravação B> [--json <arquivo>] [--wav-a <.wav>] [--wav-b <.wav>]')
    process.exit(2)
  }
  const [a, b] = pastas.map((p) => path.resolve(p))
  const quadros = compararQuadros(pastaDosQuadros(a), pastaDosQuadros(b))
  const wavA = valor('--wav-a') ?? acharWav(a)
  const wavB = valor('--wav-b') ?? acharWav(b)
  const som = wavA && wavB ? compararSom(wavA, wavB) : null
  const resultado = { a, b, quadros, som }
  const json = valor('--json')
  if (json) fs.writeFileSync(path.resolve(json), `${JSON.stringify(resultado, null, 2)}\n`)
  console.log(`quadros: ${quadros.quadros} · com pixel diferente: ${quadros.quadrosDiferentes} · maior diferença por canal: ${quadros.maiorDiferencaPorCanal} · maior média por quadro: ${quadros.maiorMediaPorQuadro} · mais pixels num quadro: ${quadros.maisPixelsNumQuadro}`)
  for (const p of quadros.piores) console.log(`  ${p.quadro}: maior ${p.maior} · média ${p.media} · ${p.pixels} pixels`)
  if (!som) console.log('som: não comparado (faltou um dos .wav)')
  else if (som.identico) console.log('som: IDÊNTICO byte a byte')
  else if (som.erro) console.log(`som: ${som.erro}`)
  else console.log(`som: ${som.amostrasDiferentes} de ${som.deQuantas} amostras diferentes · primeira em ${som.primeiraDiferencaS} s · maior ${som.maiorDiferencaEmNiveis} níveis (${som.maiorDiferencaDbfs} dBFS) · RMS da diferença ${som.rmsDaDiferencaDbfs} dBFS`)
}

main()
