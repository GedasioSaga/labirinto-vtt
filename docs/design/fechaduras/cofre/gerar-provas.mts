// AS PROVAS DO COFRE DE DISCO SEM TELA (regra global de teste de jogos, camadas 1, 2 e 4; PLANO das fechaduras, tipo 4).
//   client/node_modules/.bin/esbuild docs/design/fechaduras/cofre/gerar-provas.mts --bundle --platform=node --format=esm --outfile=tmp/provas-cofre.mjs
//   node tmp/provas-cofre.mjs
// Sai em docs/design/fechaduras/cofre/provas/:
//   robo.json             200 partidas do robô que joga como gente por dificuldade (semente 3011) e a meta
//   grafico-<dif>.svg     o estado a cada 0,1 s de uma partida (o número sob a marca, o número da vez, clique, encaixe, escapada)
//   estado-normal.json    as amostras da partida Normal (as propriedades viram teste em logica.test.ts)
//   som.json              LUFS integrado, pico, cliques e cortes da gravação e de cada som
// e em docs/design/fechaduras/provas/cofre-jogada.wav: os sons numa jogada curta, 48 kHz, para OUVIR (medir não é ouvir).
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../../../client/src/lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, NOME_DA_DIFICULDADE, type DificuldadeDaFechadura } from '../../../../client/src/lib/fechaduras/tipos'
import { CONFIG_DO_COFRE, EMBALO, METAS, NUMEROS_NO_DISCO, VELOCIDADE } from '../../../../client/src/fechaduras/cofre/logica'
import { amostrarPartida, jogarCofre, type AmostraDoCofre } from '../../../../client/src/fechaduras/cofre/robo'
import { RECEITAS_DO_COFRE, type SomDoCofre } from '../../../../client/src/fechaduras/cofre/som'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../../puzzles/caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const PROVAS = join(RAIZ, 'docs', 'design', 'fechaduras', 'cofre', 'provas')
const WAV = join(RAIZ, 'docs', 'design', 'fechaduras', 'provas', 'cofre-jogada.wav')
mkdirSync(PROVAS, { recursive: true })
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))
const SEMENTE = 3011

// ------------------------------------------------------------------ camada 1: o robô
const robo = DIFICULDADES_DA_FECHADURA.map((dificuldade) => {
  const fechadura = { tipo: 'cofre' as const, dificuldade }
  const resumo = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarCofre(fechadura, gente)), METAS![dificuldade].ateS)
  const conferido = confereMeta(resumo, dificuldade)
  return { dificuldade, ...CONFIG_DO_COFRE[dificuldade], meta: METAS![dificuldade], ...resumo, ok: conferido.ok, texto: conferido.texto }
})
const comoJoga = `reação ~250 ms (desvio 50, piso 150); hesita +150-400 ms em 12% das solturas; aperta a seta errada em 6% dos giros; depois de ver o número escapar, antecipa a soltura (mira ${'45%'} da janela, erro de 60 ms)`
writeFileSync(join(PROVAS, 'robo.json'), `${JSON.stringify({ semente: SEMENTE, disco: { numeros: NUMEROS_NO_DISCO, velocidade: VELOCIDADE, embalo: EMBALO }, comoJoga, robo }, null, 2)}\n`)

// ------------------------------------------------------------------ camada 2: o gráfico do estado
const COR = { fundo: '#201b16', grade: '#3a3027', tinta: '#f1e7d6', fraca: '#b9ab95', latao: '#d2a85a', alvo: 'rgba(210,168,90,0.35)', solta: 'rgba(185,171,149,0.08)', aco: '#a9b1b6', bom: '#8fcf7a', ruim: '#e2836f' }
function grafico(dificuldade: DificuldadeDaFechadura): { svg: string; amostras: AmostraDoCofre[] } {
  const { amostras, partida, resultado } = amostrarPartida({ tipo: 'cofre', dificuldade }, SEMENTE)
  const L = 960, A = 380, m = { e: 56, d: 20, c: 56, b: 56 }
  const tMax = Math.max(1, amostras[amostras.length - 1]?.t ?? 1)
  const x = (t: number) => m.e + (t / tMax) * (L - m.e - m.d)
  const y = (n: number) => A - m.b - (n / NUMEROS_NO_DISCO) * (A - m.c - m.b)
  const partes: string[] = []
  for (let v = 0; v <= NUMEROS_NO_DISCO; v += 10) partes.push(`<line x1="${m.e}" x2="${L - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="${COR.grade}"/><text x="${m.e - 8}" y="${y(v) + 4}" fill="${COR.fraca}" font-size="12" text-anchor="end">${v}</text>`)
  for (let t = 0; t <= tMax + 1e-9; t += tMax > 20 ? 5 : 2) partes.push(`<text x="${x(t)}" y="${A - m.b + 18}" fill="${COR.fraca}" font-size="12" text-anchor="middle">${t.toFixed(0)} s</text>`)
  // A roda solta (segurando antes da meia volta): faixa clara.
  for (const a of amostras) if (a.segurando !== null && a.embalo < EMBALO) partes.push(`<rect x="${x(a.t) - 2}" y="${m.c}" width="4.2" height="${A - m.c - m.b}" fill="${COR.solta}"/>`)
  // O número da vez enquanto ele é o da vez (linha tracejada de latão).
  for (let i = 0; i < partida.combinacao.length; i++) {
    const daVez = amostras.filter((a) => a.atual === i)
    if (daVez.length === 0) continue
    const yAlvo = y(partida.combinacao[i])
    partes.push(`<line x1="${x(daVez[0].t)}" x2="${x(daVez[daVez.length - 1].t)}" y1="${yAlvo}" y2="${yAlvo}" stroke="${COR.alvo}" stroke-width="6"/>`)
    partes.push(`<text x="${x(daVez[0].t) + 4}" y="${yAlvo - 8}" fill="${COR.fraca}" font-size="12">${i + 1}º: ${partida.combinacao[i]} ${daVez[0].sentido === 'horario' ? '↻' : '↺'}</text>`)
  }
  // O número sob a marca: a linha quebra quando o disco dá a volta (39 → 0).
  let trecho: string[] = []
  const linhas: string[] = []
  amostras.forEach((a, k) => {
    if (k > 0 && Math.abs(a.posicao - amostras[k - 1].posicao) > NUMEROS_NO_DISCO / 2) {
      linhas.push(trecho.join(' '))
      trecho = []
    }
    trecho.push(`${x(a.t).toFixed(1)},${y(a.posicao).toFixed(1)}`)
  })
  linhas.push(trecho.join(' '))
  for (const pontos of linhas) partes.push(`<polyline fill="none" stroke="${COR.aco}" stroke-width="2" stroke-linejoin="round" points="${pontos}"/>`)
  // Clique (latão), encaixou (verde), escapou (× vermelho), no primeiro quadro em que aconteceu.
  for (let k = 1; k < amostras.length; k++) {
    const a = amostras[k], antes = amostras[k - 1]
    if (a.janelaMs !== null && antes.janelaMs === null) partes.push(`<circle cx="${x(a.t)}" cy="${y(a.posicao)}" r="4" fill="none" stroke="${COR.latao}" stroke-width="2"/>`)
    if (a.atual > antes.atual) partes.push(`<circle cx="${x(a.t)}" cy="${y(a.posicao)}" r="5" fill="${COR.bom}" stroke="${COR.fundo}" stroke-width="2"/>`)
    if (a.escapadas > antes.escapadas) partes.push(`<path d="M${x(a.t) - 5},${y(a.posicao) - 5}l10,10m0,-10l-10,10" stroke="${COR.ruim}" stroke-width="2"/>`)
  }
  const ultima = amostras[amostras.length - 1]
  if (partida.fase === 'aberta' && ultima !== undefined) partes.push(`<circle cx="${x(ultima.t)}" cy="${y(ultima.posicao)}" r="5" fill="${COR.bom}" stroke="${COR.fundo}" stroke-width="2"/>`)
  if (partida.motivo === 'escapadas' && ultima !== undefined) partes.push(`<path d="M${x(ultima.t) - 5},${y(ultima.posicao) - 5}l10,10m0,-10l-10,10" stroke="${COR.ruim}" stroke-width="2"/>`)
  const fim = resultado.venceu ? `abriu em ${resultado.segundos.toFixed(1)} s` : `falhou (${partida.motivo === 'tempo' ? 'tempo' : 'sem folga'}) em ${resultado.segundos.toFixed(1)} s`
  const titulo = `Cofre de disco, ${NOME_DA_DIFICULDADE[dificuldade]}: o número sob a marca a cada 0,1 s (semente ${SEMENTE}, robô de gente): ${fim}`
  const legenda = `<text x="${m.e}" y="${A - 12}" fill="${COR.fraca}" font-size="12">faixa de latão = o número da vez · faixa clara = segurando antes de a roda pegar · ○ clique · ● verde = encaixou · × = escapou (folga) · ${resultado.passos} giros, ${partida.escapadas} folgas gastas</text>`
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
const SONS: SomDoCofre[] = ['pegou', 'clique', 'encaixou', 'escapou', 'contramao', 'abriu', 'falhou']
const porSom = SONS.map((som) => {
  const vozes = RECEITAS_DO_COFRE[som]
  const sozinho = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.6) * TAXA))
  somar(sozinho, vozes, 0.1)
  const md = medidas.medirTudo([sozinho], TAXA)
  return { som, segundos: +duracaoDe(vozes).toFixed(3), momentaneoMax: momentaneoMax(sozinho), picoDbtp: md.picoVerdadeiroDbtp, cortes: md.cortes ?? md.cortesDigitais, cliques: md.cliques }
})
// Uma jogada curta no ritmo de gente (Normal): a roda pega na meia volta (1,25 s), o clique, a soltura ~0,26 s depois;
// a seta do lado errado uma vez; o 2º número escapa e clica de novo na volta seguinte; o 3º abre. No fim, o som de falhar.
const roteiro: [SomDoCofre, number][] = [
  ['pegou', 1.25], ['clique', 2.1], ['encaixou', 2.36],
  ['contramao', 3.2],
  ['pegou', 4.95], ['clique', 5.6], ['escapou', 5.875], ['clique', 8.1], ['encaixou', 8.34],
  ['pegou', 9.85], ['clique', 10.4], ['encaixou', 10.66], ['abriu', 10.7],
  ['falhou', 12.4],
]
const total = new Float32Array(Math.ceil(13.2 * TAXA))
for (const [som, em] of roteiro) somar(total, RECEITAS_DO_COFRE[som], em)
writeFileSync(WAV, wav(total))
const md = medidas.medirTudo([total], TAXA)
const som = { arquivo: '../../provas/cofre-jogada.wav', segundos: +(total.length / TAXA).toFixed(2), roteiro, gravacao: { ...md, momentaneoMax: momentaneoMax(total) }, porSom }
writeFileSync(join(PROVAS, 'som.json'), `${JSON.stringify(som, null, 2)}\n`)
console.log(JSON.stringify({ robo: robo.map((r) => `${r.texto} · ${r.segundosMedios.toFixed(1)} s, ${r.passosMedios.toFixed(1)} giros, ${r.errosMedios.toFixed(2)} erros`), gravacao: { lufs: md.lufsIntegrado, picoDbtp: md.picoVerdadeiroDbtp, cliques: md.cliques, cortes: md.cortes ?? md.cortesDigitais }, porSom }))
console.log(envoltoria(total))
