// AS PROVAS DO SELO RÚNICO SEM TELA (regra global de teste de jogos, camadas 1, 2 e 4; PLANO das fechaduras, tipo 5).
//   node_modules/.bin/esbuild docs/design/fechaduras/runas/gerar-provas.mts --bundle --platform=node --format=esm --outfile=tmp/provas-runas.mjs
//   node tmp/provas-runas.mjs
// Sai em docs/design/fechaduras/runas/provas/:
//   robo.json             200 partidas do robô que joga como gente por dificuldade (semente 3011, e mais 2 sementes) e a meta
//   grafico-<dif>.svg     o estado a cada 0,1 s de uma partida: um painel por anel (quão longe a ᛟ está da marca) e a contagem na marca
//   estado-normal.json    as amostras da partida Normal (as propriedades viram teste em logica.test.ts)
//   som.json              LUFS integrado, pico, cliques e cortes da gravação e de cada som
// e em docs/design/fechaduras/provas/runas-jogada.wav: os sons numa jogada curta, 48 kHz, para OUVIR (medir não é ouvir).
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../../../client/src/lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, NOME_DA_DIFICULDADE, type DificuldadeDaFechadura } from '../../../../client/src/lib/fechaduras/tipos'
import { CONFIG_DAS_RUNAS, METAS, modulo, RUNAS_POR_ANEL } from '../../../../client/src/fechaduras/runas/logica'
import { amostrarPartida, ANIMACAO_DO_GIRO_MS, jogarRunas, type AmostraDasRunas } from '../../../../client/src/fechaduras/runas/robo'
import { RECEITAS_DAS_RUNAS, type SomDasRunas } from '../../../../client/src/fechaduras/runas/som'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../../puzzles/caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const PROVAS = join(RAIZ, 'docs', 'design', 'fechaduras', 'runas', 'provas')
const WAV = join(RAIZ, 'docs', 'design', 'fechaduras', 'provas', 'runas-jogada.wav')
mkdirSync(PROVAS, { recursive: true })
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))
const SEMENTE = 3011
const OUTRAS_SEMENTES = [7000, 12345]

// ------------------------------------------------------------------ camada 1: o robô
const robo = DIFICULDADES_DA_FECHADURA.map((dificuldade) => {
  const fechadura = { tipo: 'runas' as const, dificuldade }
  const meta = METAS![dificuldade]
  const resumo = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarRunas(fechadura, gente)), meta.ateS)
  const conferido = confereMeta(resumo, dificuldade)
  const outras = OUTRAS_SEMENTES.map((semente) => {
    const r = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, semente, (gente) => jogarRunas(fechadura, gente)), meta.ateS)
    return { semente, taxa: r.taxa, segundosMedios: +r.segundosMedios.toFixed(2), ok: confereMeta(r, dificuldade).ok }
  })
  return { dificuldade, ...CONFIG_DAS_RUNAS[dificuldade], meta, ...resumo, ok: conferido.ok, texto: conferido.texto, outrasSementes: outras }
})
const comoJoga =
  'não sabe a regra do arrasto: aprende cada anel girando-o uma vez; escolhe pelo que vê (ᛟ na marca e distância das outras); ' +
  'se nenhum giro melhora, pensa dois giros à frente; senão mexe para ver; lembra os últimos 10 estados; ' +
  `reação ~250 ms (desvio 50, piso 150) + pensar 450 ms (2 giros: 1,4 s; mexer para ver: 0,7 s) + ver o giro ${ANIMACAO_DO_GIRO_MS} ms; gira para o lado errado em ~3,6% dos giros`
writeFileSync(join(PROVAS, 'robo.json'), `${JSON.stringify({ semente: SEMENTE, runasPorAnel: RUNAS_POR_ANEL, comoJoga, robo }, null, 2)}\n`)

// ------------------------------------------------------------------ camada 2: o gráfico do estado
const COR = { fundo: '#201b16', grade: '#3a3027', tinta: '#f1e7d6', fraca: '#b9ab95', linha: '#9ad8c8', marca: 'rgba(154,216,200,0.16)', chave: '#d2a85a' }
/** Quão longe a ᛟ está da marca, com sinal: -4 a +4 (positivo = passou para a direita). */
const distancia = (p: number): number => {
  const m = modulo(p)
  return m > RUNAS_POR_ANEL / 2 ? m - RUNAS_POR_ANEL : m
}
function grafico(dificuldade: DificuldadeDaFechadura): { svg: string; amostras: AmostraDasRunas[] } {
  const { amostras, resultado } = amostrarPartida({ tipo: 'runas', dificuldade }, SEMENTE)
  const n = CONFIG_DAS_RUNAS[dificuldade].aneis
  const L = 960, m = { e: 120, d: 24, c: 58, b: 40 }, painel = 64, folga = 14
  const A = m.c + (n + 1) * (painel + folga) + m.b
  const tMax = Math.max(1, amostras[amostras.length - 1]?.t ?? 1)
  const x = (t: number) => m.e + (t / tMax) * (L - m.e - m.d)
  const partes: string[] = []
  const passoDoEixo = tMax > 30 ? 10 : tMax > 12 ? 5 : 2
  for (let t = 0; t <= tMax + 1e-9; t += passoDoEixo) {
    partes.push(`<line x1="${x(t)}" x2="${x(t)}" y1="${m.c}" y2="${A - m.b}" stroke="${COR.grade}"/>`)
    partes.push(`<text x="${x(t)}" y="${A - m.b + 18}" fill="${COR.fraca}" font-size="12" text-anchor="middle">${t.toFixed(0)} s</text>`)
  }
  // Um painel por anel, de fora (em cima) para dentro: a distância da ᛟ à marca, de -4 a +4, em degraus.
  for (let k = 0; k < n; k++) {
    const anel = n - 1 - k
    const topo = m.c + k * (painel + folga)
    const y = (d: number) => topo + painel / 2 - (d / 4) * (painel / 2)
    partes.push(`<rect x="${m.e}" y="${topo}" width="${L - m.e - m.d}" height="${painel}" fill="none" stroke="${COR.grade}"/>`)
    partes.push(`<line x1="${m.e}" x2="${L - m.d}" y1="${y(0)}" y2="${y(0)}" stroke="${COR.chave}" stroke-dasharray="4 4"/>`)
    partes.push(`<text x="${m.e - 10}" y="${topo + painel / 2 + 4}" fill="${COR.tinta}" font-size="13" text-anchor="end">anel ${anel + 1}${anel === 0 ? ' (centro)' : anel === n - 1 ? ' (borda)' : ''}</text>`)
    partes.push(`<text x="${m.e - 10}" y="${topo + 11}" fill="${COR.fraca}" font-size="10" text-anchor="end">+4</text><text x="${m.e - 10}" y="${topo + painel - 2}" fill="${COR.fraca}" font-size="10" text-anchor="end">-4</text>`)
    let caminho = ''
    for (let i = 0; i < amostras.length; i++) {
      const d = distancia(amostras[i].posicoes[anel])
      if (d === 0) partes.push(`<rect x="${x(amostras[i].t)}" y="${topo}" width="${Math.max(1, x(0.1) - x(0))}" height="${painel}" fill="${COR.marca}"/>`)
      caminho += i === 0 ? `M${x(amostras[i].t)} ${y(d)}` : ` H${x(amostras[i].t)} V${y(d)}`
    }
    partes.push(`<path d="${caminho}" fill="none" stroke="${COR.linha}" stroke-width="2"/>`)
  }
  // A contagem na marca.
  const topo = m.c + n * (painel + folga)
  const yC = (c: number) => topo + painel - (c / n) * painel
  partes.push(`<rect x="${m.e}" y="${topo}" width="${L - m.e - m.d}" height="${painel}" fill="none" stroke="${COR.grade}"/>`)
  partes.push(`<text x="${m.e - 10}" y="${topo + painel / 2 + 4}" fill="${COR.tinta}" font-size="13" text-anchor="end">ᛟ na marca</text>`)
  partes.push(`<text x="${m.e - 10}" y="${topo + 11}" fill="${COR.fraca}" font-size="10" text-anchor="end">${n}</text><text x="${m.e - 10}" y="${topo + painel - 2}" fill="${COR.fraca}" font-size="10" text-anchor="end">0</text>`)
  let cont = ''
  for (let i = 0; i < amostras.length; i++) cont += i === 0 ? `M${x(amostras[i].t)} ${yC(amostras[i].alinhados)}` : ` H${x(amostras[i].t)} V${yC(amostras[i].alinhados)}`
  partes.push(`<path d="${cont}" fill="none" stroke="${COR.chave}" stroke-width="2"/>`)
  const fim = amostras[amostras.length - 1]
  const titulo = `Selo rúnico, ${NOME_DA_DIFICULDADE[dificuldade]} (semente ${SEMENTE}): ${resultado.venceu ? 'abriu' : 'não abriu'} em ${fim?.t.toFixed(1)} s, ${resultado.passos} giros, ${resultado.erros} giro(s) para o lado errado`
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" font-family="system-ui, sans-serif">` +
    `<rect width="${L}" height="${A}" fill="${COR.fundo}"/>` +
    `<text x="${m.e}" y="26" fill="${COR.tinta}" font-size="15" font-weight="600">${titulo}</text>` +
    `<text x="${m.e}" y="44" fill="${COR.fraca}" font-size="12">Cada painel: quão longe a ᛟ do anel está da marca (-4 a +4 passos), amostrado a cada 0,1 s; faixa clara = ᛟ na marca.</text>` +
    partes.join('') +
    '</svg>'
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
const SONS: SomDasRunas[] = ['giro', 'arrasto', 'alinhou', 'abriu', 'falhou']
const porSom = SONS.map((som) => {
  const vozes = RECEITAS_DAS_RUNAS[som]
  const sozinho = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.6) * TAXA))
  somar(sozinho, vozes, 0.1)
  const md = medidas.medirTudo([sozinho], TAXA)
  return { som, segundos: +duracaoDe(vozes).toFixed(3), momentaneoMax: momentaneoMax(sozinho), picoDbtp: md.picoVerdadeiroDbtp, cortes: md.cortes ?? md.cortesDigitais, cliques: md.cliques }
})
// Uma jogada curta no ritmo de gente (Normal, ~0,9 s por giro): giros soltos e arrastados, duas ᛟ chegam à marca,
// um giro desfaz uma, depois três giros seguidos abrem. No fim, o som de falhar (outra tentativa).
const roteiro: [SomDasRunas, number][] = []
const giros: [number, boolean, boolean][] = [
  // [instante, arrastou, alinhou]
  [0.3, true, false], [1.2, true, false], [2.0, false, true], [2.9, true, false], [3.8, true, true], [4.9, true, false], [5.7, true, true], [6.5, true, true],
]
for (const [em, arrastou, alinhou] of giros) {
  roteiro.push(['giro', em])
  if (arrastou) roteiro.push(['arrasto', em])
  if (alinhou) roteiro.push(['alinhou', em])
}
roteiro.push(['abriu', 7.4], ['falhou', 9.6])
const total = new Float32Array(Math.ceil(10.6 * TAXA))
for (const [som, em] of roteiro) somar(total, RECEITAS_DAS_RUNAS[som], em)
writeFileSync(WAV, wav(total))
const md = medidas.medirTudo([total], TAXA)
const som = { arquivo: '../../provas/runas-jogada.wav', segundos: +(total.length / TAXA).toFixed(2), roteiro, gravacao: { ...md, momentaneoMax: momentaneoMax(total) }, porSom }
writeFileSync(join(PROVAS, 'som.json'), `${JSON.stringify(som, null, 2)}\n`)
console.log(
  JSON.stringify({
    robo: robo.map((r) => `${r.texto} · ${r.segundosMedios.toFixed(1)} s, ${r.passosMedios.toFixed(1)} giros, ${r.errosMedios.toFixed(2)} erros · outras sementes ${r.outrasSementes.map((o) => `${Math.round(o.taxa * 100)}%`).join(', ')}`),
    gravacao: { lufs: md.lufsIntegrado, picoDbtp: md.picoVerdadeiroDbtp, cliques: md.cliques, cortes: md.cortes ?? md.cortesDigitais },
    porSom,
  }),
)
console.log(envoltoria(total))
