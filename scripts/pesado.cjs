'use strict'
/**
 * TRAVA DA MÁQUINA: um comando pesado (tsc, vitest, cargo) por vez.
 *
 *   node scripts/pesado.cjs -- <comando> [args...]
 *   ex.: cd client; NODE_OPTIONS=--max-old-space-size=12288 node ../scripts/pesado.cjs -- rtk proxy npx tsc --noEmit
 *
 * A trava é a pasta tmp/pesado.lock (mkdir é atômico) com um dono.txt. Só
 * quem criou solta: um agente nunca apaga a trava de outro. Trava cujo
 * processo dono sumiu (morto pelo timeout da tool) é de agente morto e sai.
 * Dono vivo só perde a trava depois de 3 h: o notebook em espera (tampa
 * fechada) faz a trava parecer velha sem o comando ter acabado, e tirar a
 * trava de um tsc vivo põe dois de 12 GB na máquina. Espera até 8 min; sem trava nesse tempo
 * sai com 75 (rode de novo). Fora isso, sai com o código do comando.
 */
const { spawnSync } = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..')
const TRAVA = path.join(RAIZ, 'tmp', 'pesado.lock')
const DONO = path.join(TRAVA, 'dono.txt')
const ESPERA_MAX_MS = 8 * 60 * 1000
/** Só contra pid reaproveitado pelo Windows; dono morto já sai na hora. */
const TRAVA_VELHA_MS = 3 * 60 * 60 * 1000
const PASSO_MS = 5000
const CODIGO_SEM_TRAVA = 75

function dormir(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/** Tenta criar a trava; devolve a marca do dono ou null se já existe. */
function pegarTrava() {
  fs.mkdirSync(path.dirname(TRAVA), { recursive: true })
  try {
    fs.mkdirSync(TRAVA)
  } catch (erro) {
    if (erro.code === 'EEXIST') return null
    throw erro
  }
  const marca = `${process.pid} ${crypto.randomUUID()} ${new Date().toISOString()}`
  fs.writeFileSync(DONO, marca)
  return marca
}

/** O processo dono ainda existe? (kill com sinal 0 só pergunta.) */
function donoVivo() {
  let pid
  try {
    pid = Number(fs.readFileSync(DONO, 'utf8').split(' ')[0])
  } catch {
    return true // dono.txt ainda sendo escrito: conta como vivo
  }
  if (!Number.isInteger(pid) || pid <= 0) return true
  try {
    process.kill(pid, 0)
    return true
  } catch (erro) {
    return erro.code === 'EPERM'
  }
}

/** Trava de agente morto: o processo dono sumiu (morto pelo timeout da tool) ou passou de 3 h. */
function travaVelha() {
  try {
    if (Date.now() - fs.statSync(TRAVA).mtimeMs > TRAVA_VELHA_MS) return true
  } catch {
    return false
  }
  return !donoVivo()
}

function soltarTrava(marca) {
  try {
    if (fs.readFileSync(DONO, 'utf8') === marca) fs.rmSync(TRAVA, { recursive: true, force: true })
  } catch {
    // trava já saiu: nada a soltar
  }
}

function esperarTrava() {
  const inicio = Date.now()
  for (;;) {
    const marca = pegarTrava()
    if (marca !== null) return marca
    if (travaVelha()) {
      console.error('[pesado] trava de agente morto (processo dono sumiu ou mais de 3 h): retirada')
      fs.rmSync(TRAVA, { recursive: true, force: true })
      continue
    }
    if (Date.now() - inicio > ESPERA_MAX_MS) {
      console.error('[pesado] trava ocupada há 8 min: rode de novo')
      process.exit(CODIGO_SEM_TRAVA)
    }
    dormir(PASSO_MS)
  }
}

const separador = process.argv.indexOf('--')
const comando = separador < 0 ? [] : process.argv.slice(separador + 1)
if (comando.length === 0) {
  console.error('uso: node scripts/pesado.cjs -- <comando> [args...]')
  process.exit(2)
}

const marca = esperarTrava()
process.on('exit', () => soltarTrava(marca))
process.on('SIGINT', () => process.exit(130))
process.on('SIGTERM', () => process.exit(143))
/**
 * No Windows o comando passa pelo cmd (npx e rtk são .cmd), que junta os
 * argumentos com espaço: argumento com espaço ou símbolo do cmd vai entre aspas.
 */
function argumentoParaOCmd(argumento) {
  return /[\s"&|<>^()]/.test(argumento) ? `"${argumento.replace(/"/g, '""')}"` : argumento
}
const noWindows = process.platform === 'win32'
const resultado = noWindows
  ? spawnSync(comando.map(argumentoParaOCmd).join(' '), { stdio: 'inherit', shell: true })
  : spawnSync(comando[0], comando.slice(1), { stdio: 'inherit' })
if (resultado.error) console.error(`[pesado] ${comando[0]} não rodou: ${resultado.error.message}`)
process.exit(resultado.status ?? 1)
