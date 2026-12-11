'use strict'
/**
 * TRAVA DA MÁQUINA: um comando pesado (tsc, vitest, cargo) por vez.
 *
 *   node scripts/pesado.cjs -- <comando> [args...]
 *   ex.: cd client; NODE_OPTIONS=--max-old-space-size=12288 node ../scripts/pesado.cjs -- rtk proxy npx tsc --noEmit
 *
 * A trava é a pasta tmp/pesado.lock (mkdir é atômico) com um dono.txt. Só
 * quem criou solta: um agente nunca apaga a trava de outro. Trava com mais
 * de 40 min é de agente morto e sai. Espera até 8 min; sem trava nesse tempo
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
const TRAVA_VELHA_MS = 40 * 60 * 1000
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

function travaVelha() {
  try {
    return Date.now() - fs.statSync(TRAVA).mtimeMs > TRAVA_VELHA_MS
  } catch {
    return false
  }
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
      console.error('[pesado] trava com mais de 40 min (agente morto): retirada')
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
