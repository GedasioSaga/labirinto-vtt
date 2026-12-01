// AS PROVAS DO LOCK PICK SEM TELA (regra global de teste de jogos, camadas 1, 2 e 4; PLANO das fechaduras, tipo 1).
//   client/node_modules/.bin/esbuild docs/design/fechaduras/lockpick/gerar-provas.mts --bundle --platform=node --format=esm --outfile=tmp/provas-lockpick.mjs
//   node tmp/provas-lockpick.mjs
// Sai em docs/design/fechaduras/lockpick/provas/:
//   robo.json             200 partidas do robô que joga como gente por dificuldade (semente 3011) e a meta
//   grafico-<dif>.svg     o estado a cada 0,1 s de uma partida (altura do pino, o ponto, travou, passou)
//   estado-normal.json    as amostras da partida Normal (as propriedades viram teste em logica.test.ts)
//   som-do-lock-pick.wav  os sons numa partida curta, 48 kHz, para OUVIR (medir não é ouvir)
//   som.json              LUFS integrado, pico, cliques e cortes da gravação e de cada som
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../../../client/src/lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, NOME_DA_DIFICULDADE, type DificuldadeDaFechadura } from '../../../../client/src/lib/fechaduras/tipos'
import { CONFIG_DO_LOCK_PICK, METAS } from '../../../../client/src/fechaduras/lockpick/logica'
import { amostrarPartida, jogarLockPick, type AmostraDoLockPick } from '../../../../client/src/fechaduras/lockpick/robo'
import { RECEITAS_DO_LOCK_PICK, type SomDoLockPick } from '../../../../client/src/fechaduras/lockpick/som'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../../puzzles/caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const PROVAS = join(RAIZ, 'docs', 'design', 'fechaduras', 'lockpick', 'provas')
mkdirSync(PROVAS, { recursive: true })
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))
const SEMENTE = 3011

// ------------------------------------------------------------------ camada 1: o robô
const robo = DIFICULDADES_DA_FECHADURA.map((dificuldade) => {
  const fechadura = { tipo: 'lockpick' as const, dificuldade }
  const resumo = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarLockPick(fechadura, gente)), METAS![dificuldade].ateS)
  const conferido = confereMeta(resumo, dificuldade)
  return { dificuldade, ...CONFIG_DO_LOCK_PICK[dificuldade], meta: METAS![dificuldade], ...resumo, ok: conferido.ok, texto: conferido.texto }
})
writeFileSync(join(PROVAS, 'robo.json'), `${JSON.stringify({ semente: SEMENTE, reacao: '~250 ms (desvio 50, piso 150) + hesitação de 150-400 ms em 12% das solturas', robo }, null, 2)}\n`)

// ------------------------------------------------------------------ camada 2: o gráfico do estado
const COR = { fundo: '#201b16', grade: '#3a3027', tinta: '#f1e7d6', fraca: '#b9ab95', latao: '#d2a85a', ponto: 'rgba(210,168,90,0.22)', bom: '#8fcf7a', ruim: '#e2836f' }
function grafico(dificuldade: DificuldadeDaFechadura): { svg: string; amostras: AmostraDoLockPick[] } {
  const { amostras, partida, resultado } = amostrarPartida({ tipo: 'lockpick', dificuldade }, SEMENTE)
  const L = 960, A = 360, m = { e: 56, d: 20, c: 56, b: 52 }
  const tMax = Math.max(1, amostras[amostras.length - 1]?.t ?? 1)
  const x = (t: number) => m.e + (t / tMax) * (L - m.e - m.d)
  const y = (h: number) => A - m.b - h * (A - m.c - m.b)
  const partes: string[] = []
  // O ponto de cada pino enquanto ele é o da vez (faixa).
  for (let i = 0; i < partida.pinos.length; i++) {
    const daVez = amostras.filter((a) => a.atual === i)
    if (daVez.length === 0) continue
    const pino = partida.pinos[i]
    partes.push(`<rect x="${x(daVez[0].t)}" y="${y(pino.alvo + pino.janela)}" width="${Math.max(2, x(daVez[daVez.length - 1].t) - x(daVez[0].t))}" height="${y(pino.alvo) - y(pino.alvo + pino.janela)}" fill="${COR.ponto}"/>`)
    partes.push(`<text x="${x(daVez[0].t) + 4}" y="${y(pino.alvo + pino.janela) - 6}" fill="${COR.fraca}" font-size="12">pino ${i + 1}</text>`)
  }
  for (let v = 0; v <= 1; v += 0.25) partes.push(`<line x1="${m.e}" x2="${L - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="${COR.grade}"/><text x="${m.e - 8}" y="${y(v) + 4}" fill="${COR.fraca}" font-size="12" text-anchor="end">${v.toFixed(2)}</text>`)
  for (let t = 0; t <= tMax + 1e-9; t += tMax > 20 ? 5 : 2) partes.push(`<text x="${x(t)}" y="${A - m.b + 18}" fill="${COR.fraca}" font-size="12" text-anchor="middle">${t.toFixed(0)} s</text>`)
  partes.push(`<polyline fill="none" stroke="${COR.latao}" stroke-width="2" stroke-linejoin="round" points="${amostras.map((a) => `${x(a.t).toFixed(1)},${y(a.altura).toFixed(1)}`).join(' ')}"/>`)
  // Travou (verde) e passou do ponto (vermelho), no primeiro quadro em que aconteceu.
  for (let k = 1; k < amostras.length; k++) {
    const a = amostras[k], antes = amostras[k - 1]
    if (a.atual > antes.atual) partes.push(`<circle cx="${x(a.t)}" cy="${y(partida.pinos[antes.atual].alvo)}" r="5" fill="${COR.bom}" stroke="${COR.fundo}" stroke-width="2"/>`)
    if (a.escorregoes > antes.escorregoes) partes.push(`<path d="M${x(a.t) - 5},${y(antes.altura) - 5}l10,10m0,-10l-10,10" stroke="${COR.ruim}" stroke-width="2"/>`)
  }
  // A última folga acaba a partida: não há amostra depois dela, então o × vai no fim da linha.
  const ultima = amostras[amostras.length - 1]
  if (partida.motivo === 'escorregoes' && ultima !== undefined) partes.push(`<path d="M${x(ultima.t) - 5},${y(ultima.altura) - 5}l10,10m0,-10l-10,10" stroke="${COR.ruim}" stroke-width="2"/>`)
  const fim = resultado.venceu ? `abriu em ${resultado.segundos.toFixed(1)} s` : `falhou (${partida.motivo === 'tempo' ? 'tempo' : 'sem folga'}) em ${resultado.segundos.toFixed(1)} s`
  const titulo = `Lock pick, ${NOME_DA_DIFICULDADE[dificuldade]}: a altura do pino da vez a cada 0,1 s (semente ${SEMENTE}, robô de gente): ${fim}`
  const legenda = `<text x="${m.e}" y="${A - 12}" fill="${COR.fraca}" font-size="12">faixa = o ponto escondido do pino · ● verde = travou · × vermelho = passou do ponto (perdeu uma folga) · ${resultado.passos} toques, ${partida.escorregoes} folgas gastas</text>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" font-family="system-ui, sans-serif"><rect width="${L}" height="${A}" fill="${COR.fundo}"/><text x="${m.e}" y="30" fill="${COR.tinta}" font-size="15" font-weight="600">${titulo}</text>${partes.join('')}${legenda}</svg>\n`
  return { svg, amostras }
}
for (const dificuldade of DIFICULDADES_DA_FECHADURA) {
  const { svg, amostras } = grafico(dificuldade)
  writeFileSync(join(PROVAS, `grafico-${dificuldade}.svg`), svg)
  if (dificuldade === 'normal') writeFileSync(join(PROVAS, 'estado-normal.json'), `${JSON.stringify(amostras)}\n`)
}

// ------------------------------------------------------------------ camada 4: o som
function momentaneoMax(total: Float32Array): number {
  const bloco = Math.round(0.4 * TAXA)
  let maximo = -Infinity
  for (let i = 0; i + bloco <= total.length; i += Math.round(0.1 * TAXA)) maximo = Math.max(maximo, medidas.lufsIntegrado([total.subarray(i, i + bloco)], TAXA))
  return Math.round(maximo * 100) / 100
}
const SONS: SomDoLockPick[] = ['ponto', 'travou', 'escorregou', 'abriu', 'falhou']
const porSom = SONS.map((som) => {
  const vozes = RECEITAS_DO_LOCK_PICK[som]
  const sozinho = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.6) * TAXA))
  somar(sozinho, vozes, 0.1)
  const md = medidas.medirTudo([sozinho], TAXA)
  return { som, segundos: +duracaoDe(vozes).toFixed(3), momentaneoMax: momentaneoMax(sozinho), picoDbtp: md.picoVerdadeiroDbtp, cortes: md.cortes ?? md.cortesDigitais, cliques: md.cliques }
})
// Uma partida curta no ritmo de gente: o estalo do ponto e a soltura ~0,26 s depois; um pino passa do ponto.
const roteiro: [SomDoLockPick, number][] = [
  ['ponto', 0.9], ['travou', 1.16],
  ['ponto', 2.4], ['escorregou', 2.78],
  ['ponto', 4.0], ['travou', 4.25],
  ['ponto', 5.5], ['travou', 5.77], ['abriu', 5.95],
  ['falhou', 7.4],
]
const total = new Float32Array(Math.ceil(8.2 * TAXA))
for (const [som, em] of roteiro) somar(total, RECEITAS_DO_LOCK_PICK[som], em)
const arquivo = join(PROVAS, 'som-do-lock-pick.wav')
writeFileSync(arquivo, wav(total))
const md = medidas.medirTudo([total], TAXA)
const som = { arquivo: 'som-do-lock-pick.wav', segundos: +(total.length / TAXA).toFixed(2), roteiro, gravacao: { ...md, momentaneoMax: momentaneoMax(total) }, porSom }
writeFileSync(join(PROVAS, 'som.json'), `${JSON.stringify(som, null, 2)}\n`)
console.log(JSON.stringify({ robo: robo.map((r) => r.texto), gravacao: { lufs: md.lufsIntegrado, picoDbtp: md.picoVerdadeiroDbtp, cliques: md.cliques, cortes: md.cortes ?? md.cortesDigitais }, porSom }))
console.log(envoltoria(total))
