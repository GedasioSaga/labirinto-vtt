// AS PROVAS DA SENHA SEM TELA (regra global de teste de jogos, camadas 1, 2 e 4; PLANO das fechaduras, tipo 3).
//   client/node_modules/.bin/esbuild docs/design/fechaduras/senha/gerar-provas.mts --bundle --platform=node --format=esm --outfile=tmp/provas-senha.mjs
//   node tmp/provas-senha.mjs
// Sai em docs/design/fechaduras/senha/provas/:
//   robo.json             200 partidas do robô que joga como gente por dificuldade (semente 3011), com e sem trava, e as metas
//   grafico-<dif>.svg     o estado a cada 0,1 s de uma partida (caracteres no visor, conferindo, NEGADO, aberta)
//   estado-normal.json    as amostras da partida Normal do gráfico (as propriedades viram teste em logica.test.ts)
//   som.json              LUFS integrado, pico, cliques e cortes da gravação e de cada som
// e o .wav em docs/design/fechaduras/provas/senha-jogada.wav (uma jogada: errar, NEGADO, acertar), para OUVIR (medir não é ouvir).
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fechaduraPadrao } from '../../../../client/src/lib/fechaduras/fechadura'
import { jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../../../client/src/lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, NOME_DA_DIFICULDADE, type DificuldadeDaFechadura, type Fechadura } from '../../../../client/src/lib/fechaduras/tipos'
import { CONFIG_DA_SENHA, METAS_COM_TRAVA, METAS_DA_SENHA, META_DAS_LETRAS, TRAVA_DA_PROVA } from '../../../../client/src/fechaduras/senha/logica'
import { amostrarPartida, jogarSenha, type AmostraDaSenha } from '../../../../client/src/fechaduras/senha/robo'
import { RECEITAS_DA_SENHA, type SomDaSenha } from '../../../../client/src/fechaduras/senha/som'
import { TAXA, duracaoDe, envoltoria, somar, wav } from '../../puzzles/caixa-de-musica/renderizar.mts'

const RAIZ = process.cwd()
const PROVAS = join(RAIZ, 'docs', 'design', 'fechaduras', 'senha', 'provas')
const WAV = join(RAIZ, 'docs', 'design', 'fechaduras', 'provas', 'senha-jogada.wav')
mkdirSync(PROVAS, { recursive: true })
const medidas = createRequire(import.meta.url)(join(RAIZ, 'scripts', 'som', 'medidas.cjs'))
const SEMENTE = 3011
const porta = (dificuldade: DificuldadeDaFechadura, extra: Partial<Fechadura> = {}): Fechadura => ({ ...fechaduraPadrao('senha'), dificuldade, ...extra })
const r2 = (v: number) => Math.round(v * 100) / 100

// ------------------------------------------------------------------ camada 1: o robô
const resumo = (f: Fechadura, lembra?: string) => resumirPartidas(jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE, (gente) => jogarSenha(f, gente, lembra === undefined ? {} : { lembra })), Infinity)
const robo = DIFICULDADES_DA_FECHADURA.map((dificuldade) => {
  const sem = resumo(porta(dificuldade))
  const meta = METAS_DA_SENHA[dificuldade]
  const comTrava = resumo(porta(dificuldade, { travaApos: TRAVA_DA_PROVA }))
  const errada = resumo(porta(dificuldade), '9999')
  const ok = sem.taxa >= meta.abreMin && sem.errosMedios >= meta.errosMin && sem.errosMedios <= meta.errosMax && sem.passosMedios <= meta.passosMax && comTrava.taxa >= METAS_COM_TRAVA[dificuldade] && errada.taxa === 0
  return {
    dificuldade,
    config: CONFIG_DA_SENHA[dificuldade],
    meta,
    semTrava: { taxa: sem.taxa, errosMedios: r2(sem.errosMedios), passosMedios: r2(sem.passosMedios), segundosMedios: r2(sem.segundosMedios) },
    comTrava: { travaApos: TRAVA_DA_PROVA, taxa: comTrava.taxa, meta: METAS_COM_TRAVA[dificuldade] },
    senhaErrada: { taxa: errada.taxa },
    ok,
  }
})
const letras = resumo(porta('normal', { senha: 'PORTA7' }))
writeFileSync(
  join(PROVAS, 'robo.json'),
  `${JSON.stringify({ semente: SEMENTE, partidas: PARTIDAS_DA_PROVA, senha: '1234 (a padrão)', reacao: '~250 ms (desvio 50, piso 150) + achar a tecla (120 ms no 123, 260 ms no ABC); erro ~3,6% por número e ~5,4% por letra; pausa de 1,5-6 s em ~3% das teclas', robo, letras: { senha: 'PORTA7', dificuldade: 'normal', meta: META_DAS_LETRAS, taxa: letras.taxa, passosMedios: r2(letras.passosMedios), errosMedios: r2(letras.errosMedios), segundosMedios: r2(letras.segundosMedios) } }, null, 2)}\n`,
)

// ------------------------------------------------------------------ camada 2: o gráfico do estado
const COR = { fundo: '#1b2023', grade: '#313a3f', tinta: '#e9eef0', fraca: '#a9b4b9', linha: '#8fe3c4', conferindo: 'rgba(210,168,90,0.30)', negado: 'rgba(226,131,111,0.32)', aberta: 'rgba(143,207,122,0.30)', ruim: '#e2836f' }
/** A primeira partida desde a semente que tem um NEGADO (mostra o caminho todo), ou a da semente. */
function partidaComErro(dificuldade: DificuldadeDaFechadura): number {
  for (let s = SEMENTE; s < SEMENTE + 400; s++) if (amostrarPartida(porta(dificuldade), s).resultado.erros > 0) return s
  return SEMENTE
}
function grafico(dificuldade: DificuldadeDaFechadura): { svg: string; amostras: AmostraDaSenha[] } {
  const semente = partidaComErro(dificuldade)
  const { amostras, resultado } = amostrarPartida(porta(dificuldade), semente)
  const L = 960, A = 340, m = { e: 56, d: 20, c: 56, b: 52 }
  const tMax = Math.max(1, amostras[amostras.length - 1]?.t ?? 1)
  const yMax = Math.max(6, ...amostras.map((a) => a.tamanho))
  const x = (t: number) => m.e + (t / tMax) * (L - m.e - m.d)
  const y = (v: number) => A - m.b - (v / yMax) * (A - m.c - m.b)
  const partes: string[] = []
  // As fases como faixas: conferindo (latão), NEGADO (vermelho), aberta (verde).
  for (const a of amostras) {
    const cor = a.fase === 'conferindo' ? COR.conferindo : a.fase === 'negado' ? COR.negado : a.fase === 'aberta' ? COR.aberta : null
    if (cor !== null) partes.push(`<rect x="${x(a.t)}" y="${m.c}" width="${Math.max(1.5, x(0.1) - x(0))}" height="${A - m.c - m.b}" fill="${cor}"/>`)
  }
  for (let v = 0; v <= yMax; v += 2) partes.push(`<line x1="${m.e}" x2="${L - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="${COR.grade}"/><text x="${m.e - 8}" y="${y(v) + 4}" fill="${COR.fraca}" font-size="12" text-anchor="end">${v}</text>`)
  for (let t = 0; t <= tMax + 1e-9; t += tMax > 12 ? 2 : 1) partes.push(`<text x="${x(t)}" y="${A - m.b + 18}" fill="${COR.fraca}" font-size="12" text-anchor="middle">${t.toFixed(0)} s</text>`)
  partes.push(`<polyline fill="none" stroke="${COR.linha}" stroke-width="2" stroke-linejoin="round" points="${amostras.map((a) => `${x(a.t).toFixed(1)},${y(a.tamanho).toFixed(1)}`).join(' ')}"/>`)
  // Um × no quadro em que o erro foi contado.
  for (let k = 1; k < amostras.length; k++) {
    const a = amostras[k]
    if (a.erros > amostras[k - 1].erros) partes.push(`<path d="M${x(a.t) - 5},${y(0) - 12}l10,10m0,-10l-10,10" stroke="${COR.ruim}" stroke-width="2"/>`)
  }
  const fim = resultado.venceu ? `abriu em ${resultado.segundos.toFixed(1)} s` : `não abriu (${resultado.segundos.toFixed(1)} s)`
  const titulo = `Senha "1234", ${NOME_DA_DIFICULDADE[dificuldade]}: caracteres no visor a cada 0,1 s (semente ${semente}, robô de gente): ${fim}, ${resultado.passos} toques, ${resultado.erros} NEGADO`
  const legenda = `<text x="${m.e}" y="${A - 12}" fill="${COR.fraca}" font-size="12">linha = caracteres no visor · faixa latão = conferindo no host · faixa vermelha = NEGADO · faixa verde = aberta · × = senha errada contada</text>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" font-family="system-ui, sans-serif"><rect width="${L}" height="${A}" fill="${COR.fundo}"/><text x="${m.e}" y="30" fill="${COR.tinta}" font-size="14" font-weight="600">${titulo}</text>${partes.join('')}${legenda}</svg>\n`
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
const SONS: SomDaSenha[] = ['tecla', 'apagar', 'limpou', 'negado', 'aceito']
const porSom = SONS.map((som) => {
  const vozes = RECEITAS_DA_SENHA[som]
  const sozinho = new Float32Array(Math.ceil((duracaoDe(vozes) + 0.6) * TAXA))
  somar(sozinho, vozes, 0.1)
  const md = medidas.medirTudo([sozinho], TAXA)
  return { som, segundos: +duracaoDe(vozes).toFixed(3), momentaneoMax: momentaneoMax(sozinho), picoDbtp: md.picoVerdadeiroDbtp, cortes: md.cortes ?? md.cortesDigitais, cliques: md.cliques }
})
// Uma jogada no ritmo de gente: digita 1-2-3-5 (errou o último), apaga, 4, OK; não: NEGADO; digita 4-2-7-1, OK, aceito.
const roteiro: [SomDaSenha, number][] = [
  ['tecla', 0.6], ['tecla', 1.0], ['tecla', 1.38], ['tecla', 1.8], ['apagar', 2.35], ['tecla', 2.8], ['tecla', 3.3],
  ['negado', 3.4],
  ['tecla', 4.7], ['tecla', 5.08], ['tecla', 5.5], ['tecla', 5.9], ['tecla', 6.45],
  ['aceito', 6.55],
  ['tecla', 7.9], ['tecla', 8.25], ['limpou', 8.9],
]
const total = new Float32Array(Math.ceil(9.8 * TAXA))
for (const [som, em] of roteiro) somar(total, RECEITAS_DA_SENHA[som], em)
mkdirSync(join(RAIZ, 'docs', 'design', 'fechaduras', 'provas'), { recursive: true })
writeFileSync(WAV, wav(total))
const md = medidas.medirTudo([total], TAXA)
const som = { arquivo: '../../provas/senha-jogada.wav', segundos: +(total.length / TAXA).toFixed(2), roteiro, gravacao: { ...md, momentaneoMax: momentaneoMax(total) }, porSom }
writeFileSync(join(PROVAS, 'som.json'), `${JSON.stringify(som, null, 2)}\n`)
console.log(JSON.stringify({ robo: robo.map((r) => ({ d: r.dificuldade, ok: r.ok, ...r.semTrava, trava: r.comTrava.taxa })), letras: { taxa: letras.taxa, passos: r2(letras.passosMedios) }, gravacao: { lufs: md.lufsIntegrado, picoDbtp: md.picoVerdadeiroDbtp, cliques: md.cliques, cortes: md.cortes ?? md.cortesDigitais }, porSom }))
console.log(envoltoria(total))
