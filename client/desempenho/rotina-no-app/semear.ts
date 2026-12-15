// SEMEAR A CÓPIA (R0.4 de docs/planos/imersao/ROTINA-ARQUITETURA.md, 15/12/2026).
//
// Põe a mesa do peso da rotina (o mesmo mapa de 8 salas do `peso-da-rotina.spec.ts`: 4 áreas somando 80 figurantes,
// 30 fichas em ronda e as fichas das 5 jogadoras) numa CÓPIA da campanha, a pasta de dados de um app de prova.
// Nunca toca a campanha do dono: o identificador tem de começar com `com.labirinto.noite`.
// COMO RODA (bash, da raiz): `node_modules/.bin/esbuild client/desempenho/rotina-no-app/semear.ts --bundle
// --platform=node --format=cjs --outfile=<scratch>/semear.cjs && node <scratch>/semear.cjs com.labirinto.noite44`
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { discoDaRotina } from '../mapaDaRotina'

const IDENTIFICADOR = process.argv[2] ?? ''
if (!/^com\.labirinto\.noite[a-z0-9]*$/.test(IDENTIFICADOR)) throw new Error(`só app de prova (com.labirinto.noite…): ${IDENTIFICADOR}`)
const appdata = process.env.APPDATA
if (appdata === undefined) throw new Error('sem APPDATA')
const dados = join(appdata, IDENTIFICADOR)
if (!existsSync(dados)) throw new Error(`${dados} não existe: faça a cópia antes`)

// O disco de mentira mora em `C:/appdata/...`; aqui vira a pasta de dados da cópia. Os itens da cópia ficam.
const { arquivos } = discoDaRotina(1)
// `--gente N`: a escada do R0.4 (80, 60, 40) e a prova sem multidão (0, as áreas desligadas). Ausente = as 80 do R0.3.
const i = process.argv.indexOf('--gente')
const gente = i >= 0 ? Number(process.argv[i + 1]) : null
if (gente !== null && (!Number.isInteger(gente) || gente < 0 || gente > 80)) throw new Error(`--gente de 0 a 80: ${process.argv[i + 1]}`)
function comGente(texto: string): string {
  if (gente === null) return texto
  const mapa = JSON.parse(texto) as { gente?: Array<{ quantidade: number; ligada?: boolean }> }
  const areas = mapa.gente ?? []
  const total = areas.reduce((s, a) => s + a.quantidade, 0)
  let sobra = gente
  areas.forEach((a, k) => {
    const parte = k === areas.length - 1 ? sobra : Math.round((a.quantidade * gente) / Math.max(1, total))
    sobra -= parte
    a.quantidade = Math.max(0, parte)
    if (a.quantidade === 0) a.ligada = false
  })
  return JSON.stringify(mapa)
}
let gravados = 0
for (const [caminho, original] of Object.entries(arquivos)) {
  if (!caminho.startsWith('C:/appdata/maps/')) continue
  const texto = caminho.endsWith('map.json') ? comGente(original) : original
  const destino = join(dados, caminho.slice('C:/appdata/'.length))
  mkdirSync(join(destino, '..'), { recursive: true })
  writeFileSync(destino, texto)
  gravados += 1
  console.log(`gravado ${destino} (${(texto.length / 1024).toFixed(1)} KB)`)
}
if (gravados === 0) throw new Error('nenhum arquivo da mesa da rotina')
