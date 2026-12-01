// AS PROVAS DO ARROMBAR SEM TELA (regra global de teste de jogos, camadas 1, 2 e 4; PLANO das fechaduras, tipo 6).
//   node_modules/.bin/esbuild docs/design/fechaduras/arrombar/gerar-provas.mts --bundle --platform=node --format=esm --outfile=tmp/provas-arrombar.mjs
//   node tmp/provas-arrombar.mjs
// Sai em docs/design/fechaduras/arrombar/provas/ (e o .wav em docs/design/fechaduras/provas/):
//   robo.json             200 partidas do robô que joga como gente por dificuldade (semente 3011) e a meta
//   grafico-<dif>.svg     o estado a cada 0,1 s de uma partida (o marcador, a zona, golpe certo, fora da zona)
//   estado-normal.json    as amostras da partida Normal (as propriedades viram teste em logica.test.ts)
//   som.json              LUFS integrado, pico, cliques e cortes da gravação e de cada som
//   ../../provas/arrombar-jogada.wav   os sons numa jogada, 48 kHz, para OUVIR (medir não é ouvir)
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { confereMeta, jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../../../client/src/lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, NOME_DA_DIFICULDADE, type DificuldadeDaFechadura } from '../../../../client/src/lib/fechaduras/tipos'
import { ACELERA_POR_GOLPE, CONFIG_DO_ARROMBAR, METAS, PASSO_DO_RANGIDO_MS, RECUO_MS } from '../../../../client/src/fechaduras/arrombar/logica'
import { amostrarPartida, jogarArrombar, jogarArrombarDeOuvido, type AmostraDoArrombar } from '../../../../client/src/fechaduras/arrombar/robo'
import { RECEITAS_DO_ARROMBAR, type SomDoArrombar } from '../../../../client/src/fechaduras/arrombar/som'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../../puzzles/caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const PROVAS = join(RAIZ, 'docs', 'design', 'fechaduras', 'arrombar', 'provas')
const PROVAS_COMUNS = join(RAIZ, 'docs', 'design', 'fechaduras', 'provas')
mkdirSync(PROVAS, { recursive: true })
mkdirSync(PROVAS_COMUNS, { recursive: true })
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))
const SEMENTE = 3011

// ------------------------------------------------------------------ camada 1: o robô
const robo = DIFICULDADES_DA_FECHADURA.map((dificuldade) => {
  const fechadura = { tipo: 'arrombar' as const, dificuldade }
  const resumo = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarArrombar(fechadura, gente)), METAS![dificuldade].ateS)
  const conferido = confereMeta(resumo, dificuldade)
  const config = CONFIG_DO_ARROMBAR[dificuldade]
  // G3b: o robô de ouvido (não olha a barra; empurra no 3º tempo da contagem dos rangidos), na mesma faixa da meta.
  const deOuvido = resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarArrombarDeOuvido(fechadura, gente)), METAS![dificuldade].ateS)
  const ouvidoConferido = confereMeta(deOuvido, dificuldade)
  return { dificuldade, ...config, janelaMs: Math.round((config.zona / config.velocidade) * 1000), meta: METAS![dificuldade], ...resumo, ok: conferido.ok, texto: conferido.texto, deOuvido: { ...deOuvido, ok: ouvidoConferido.ok, texto: ouvidoConferido.texto } }
})
writeFileSync(
  join(PROVAS, 'robo.json'),
  `${JSON.stringify({ semente: SEMENTE, acelera: ACELERA_POR_GOLPE, recuoMs: RECUO_MS, robo: 'antecipa o centro da zona: pronto depois do recuo e de uma reação de ~250 ms (desvio 50, piso 150) + 160 ms de preparo; erro de tempo de 40 ms de desvio, o triplo em 12% dos empurrões', deOuvido: `G3b: não olha a barra; ouve o rangido 2 e 1 passos (${PASSO_DO_RANGIDO_MS} ms) antes do meio da zona e empurra 1 passo depois do 2º, com o mesmo erro de tempo; ouve 1 contagem antes do 1º empurrão`, resultados: robo }, null, 2)}\n`,
)

// ------------------------------------------------------------------ camada 2: o gráfico do estado
const COR = { fundo: '#201b16', grade: '#3a3027', tinta: '#f1e7d6', fraca: '#b9ab95', latao: '#d2a85a', zona: 'rgba(210,168,90,0.24)', marcador: '#e8e2d6', bom: '#8fcf7a', ruim: '#e2836f' }
/** A primeira partida a partir da semente que tem um empurrão fora da zona: o gráfico mostra o caminho inteiro. */
function partidaComErro(dificuldade: DificuldadeDaFechadura): number {
  for (let s = SEMENTE; s < SEMENTE + 200; s++) if (amostrarPartida({ tipo: 'arrombar', dificuldade }, s).partida.folegoGasto > 0) return s
  return SEMENTE
}
function grafico(dificuldade: DificuldadeDaFechadura): { svg: string; amostras: AmostraDoArrombar[] } {
  const semente = partidaComErro(dificuldade)
  const { amostras, empurroes, partida, resultado } = amostrarPartida({ tipo: 'arrombar', dificuldade }, semente)
  const L = 960, A = 360, m = { e: 56, d: 20, c: 56, b: 52 }
  const tMax = Math.max(1, amostras[amostras.length - 1]?.t ?? 1)
  const x = (t: number) => m.e + (t / tMax) * (L - m.e - m.d)
  const y = (h: number) => A - m.b - h * (A - m.c - m.b)
  const partes: string[] = []
  // A zona da vez (faixa), trecho por trecho entre empurrões.
  let ini = 0
  for (let k = 1; k <= amostras.length; k++) {
    const a = amostras[k], antes = amostras[k - 1]
    if (a !== undefined && a.empurroes === antes.empurroes) continue
    const fim = a === undefined ? antes.t : a.t
    partes.push(`<rect x="${x(amostras[ini].t)}" y="${y(antes.zonaFim)}" width="${Math.max(2, x(fim) - x(amostras[ini].t))}" height="${y(antes.zonaIni) - y(antes.zonaFim)}" fill="${COR.zona}" stroke="${COR.latao}" stroke-width="1"/>`)
    ini = k
  }
  for (let v = 0; v <= 1; v += 0.25) partes.push(`<line x1="${m.e}" x2="${L - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="${COR.grade}"/><text x="${m.e - 8}" y="${y(v) + 4}" fill="${COR.fraca}" font-size="12" text-anchor="end">${v.toFixed(2)}</text>`)
  for (let t = 0; t <= tMax + 1e-9; t += tMax > 8 ? 2 : 0.5) partes.push(`<text x="${x(t)}" y="${A - m.b + 18}" fill="${COR.fraca}" font-size="12" text-anchor="middle">${t.toFixed(1)} s</text>`)
  partes.push(`<polyline fill="none" stroke="${COR.marcador}" stroke-width="2" stroke-linejoin="round" points="${amostras.map((a) => `${x(a.t).toFixed(1)},${y(a.marcador).toFixed(1)}`).join(' ')}"/>`)
  // Golpe certo (verde) e fora da zona (vermelho), no instante exato do empurrão; o último, maior.
  empurroes.forEach((e, i) => {
    const r = i === empurroes.length - 1 ? 7 : 5
    partes.push(e.certo ? `<circle cx="${x(e.t)}" cy="${y(e.marcador)}" r="${r}" fill="${COR.bom}" stroke="${COR.fundo}" stroke-width="2"/>` : `<path d="M${x(e.t) - r},${y(e.marcador) - r}l${2 * r},${2 * r}m0,${-2 * r}l${-2 * r},${2 * r}" stroke="${COR.ruim}" stroke-width="2"/>`)
  })
  const fim = resultado.venceu ? `abriu em ${resultado.segundos.toFixed(1)} s` : `falhou (${partida.motivo === 'tempo' ? 'tempo' : 'sem fôlego'}) em ${resultado.segundos.toFixed(1)} s`
  const titulo = `Arrombar, ${NOME_DA_DIFICULDADE[dificuldade]}: o marcador e a zona a cada 0,1 s (semente ${semente}, robô de gente): ${fim}`
  const legenda = `<text x="${m.e}" y="${A - 12}" fill="${COR.fraca}" font-size="12">faixa = a zona da vez · linha = o marcador · ● verde = golpe certo · × vermelho = fora da zona (fôlego gasto, golpes zeram) · ${resultado.passos} empurrões, ${partida.folegoGasto} fôlego gasto</text>`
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
const SONS: SomDoArrombar[] = ['golpe', 'baque', 'abriu', 'falhou', 'zona', 'quase']
const porSom = SONS.map((som) => {
  const vozes = RECEITAS_DO_ARROMBAR[som]
  const sozinho = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.6) * TAXA))
  somar(sozinho, vozes, 0.1)
  const md = medidas.medirTudo([sozinho], TAXA)
  return { som, segundos: +duracaoDe(vozes).toFixed(3), lufs: md.lufsIntegrado, momentaneoMax: momentaneoMax(sozinho), picoDbtp: md.picoVerdadeiroDbtp, cortes: md.cortes ?? md.cortesDigitais, cliques: md.cliques }
})
// Uma jogada no ritmo do robô (um empurrão a cada ~0,8 s): dois golpes, um fora da zona, três seguidos e a porta cede;
// depois outra tentativa que acaba sem fôlego.
// G3b: cada empurrão vem depois da contagem dos rangidos ("zona" 2 passos antes e "quase" 1 passo antes do meio da zona).
const empurroesDoRoteiro: [SomDoArrombar, number][] = [
  ['golpe', 0.6], ['golpe', 1.4], ['baque', 2.3],
  ['golpe', 3.2], ['golpe', 4.0], ['abriu', 4.8],
  ['baque', 6.4], ['falhou', 7.2],
]
const passoS = PASSO_DO_RANGIDO_MS / 1000
const roteiro: [SomDoArrombar, number][] = empurroesDoRoteiro
  .flatMap(([som, em]): [SomDoArrombar, number][] => [['zona', +(em - 2 * passoS).toFixed(3)], ['quase', +(em - passoS).toFixed(3)], [som, em]])
  .filter(([, em]) => em >= 0.05)
  .sort((a, b) => a[1] - b[1])
const total = new Float32Array(Math.ceil(8.4 * TAXA))
for (const [som, em] of roteiro) somar(total, RECEITAS_DO_ARROMBAR[som], em)
writeFileSync(join(PROVAS_COMUNS, 'arrombar-jogada.wav'), wav(total))
const md = medidas.medirTudo([total], TAXA)
const som = { arquivo: '../../provas/arrombar-jogada.wav', segundos: +(total.length / TAXA).toFixed(2), roteiro, gravacao: { ...md, momentaneoMax: momentaneoMax(total) }, porSom }
writeFileSync(join(PROVAS, 'som.json'), `${JSON.stringify(som, null, 2)}\n`)
console.log(JSON.stringify({ robo: robo.map((r) => `${r.texto}; ${r.segundosMedios.toFixed(1)} s, ${r.passosMedios.toFixed(1)} empurrões, ${r.errosMedios.toFixed(2)} erros`), gravacao: { lufs: md.lufsIntegrado, picoDbtp: md.picoVerdadeiroDbtp, cliques: md.cliques, cortes: md.cortes ?? md.cortesDigitais }, porSom }, null, 1))
console.log(envoltoria(total))
