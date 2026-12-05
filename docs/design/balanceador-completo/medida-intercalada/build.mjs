// A medida intercalada do motor (plano do balanceador, B7, "Ficou da B7d" (f); linha 13c do laboratório).
// Uso: node build.mjs <commit> [<commit>...]
// Empacota o motor de cada commit com o esbuild (bundle de teste, NÃO é o build do app): 'git archive' do client/src do commit
// numa pasta descartável, a entrada 'zzBench.ts' (as personas 6x6 da 'personas.testkit') dentro de lib/treino, e o bundle em
// <MEDIDA_DIR ou %TEMP%/medida-intercalada>/bundles/<commit>.mjs. Nada é escrito no repo. Depois, 'run.mjs' (ou 'alta.ps1').
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(aqui, '../../../..')
const SAIDA = process.env.MEDIDA_DIR ?? join(tmpdir(), 'medida-intercalada')
const esbuild = createRequire(join(REPO, 'package.json'))('esbuild')

for (const commit of process.argv.slice(2)) {
  const curto = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', commit]).toString().trim()
  const bundle = join(SAIDA, 'bundles', `${curto}.mjs`)
  if (existsSync(bundle)) {
    console.log('já existe', curto)
    continue
  }
  const pasta = join(SAIDA, 'src', curto)
  rmSync(pasta, { recursive: true, force: true })
  mkdirSync(pasta, { recursive: true })
  const tar = join(SAIDA, 'src', `${curto}.tar`)
  execFileSync('git', ['-C', REPO, 'archive', '--format=tar', '-o', tar, curto, 'client/src'])
  execFileSync('tar', ['-xf', tar, '-C', pasta])
  rmSync(tar)
  const treino = join(pasta, 'client', 'src', 'lib', 'treino')
  copyFileSync(join(aqui, 'zzBench.ts'), join(treino, 'zzBench.ts'))
  mkdirSync(dirname(bundle), { recursive: true })
  await esbuild.build({
    entryPoints: [join(treino, 'zzBench.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: bundle,
    nodePaths: [join(REPO, 'client', 'node_modules'), join(REPO, 'node_modules')],
    logLevel: 'warning',
  })
  rmSync(pasta, { recursive: true, force: true })
  console.log('ok', curto, bundle)
}
