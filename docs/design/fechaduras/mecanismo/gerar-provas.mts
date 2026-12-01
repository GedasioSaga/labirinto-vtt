// AS PROVAS DO MECANISMO SEM TELA (regra global de teste de jogos, camadas 1, 2, 3 e 4; PLANO das fechaduras, tipo 2).
//   node_modules/.bin/esbuild docs/design/fechaduras/mecanismo/gerar-provas.mts --bundle --platform=node --format=esm --jsx=automatic --outfile=tmp/provas-mecanismo.mjs
//   node tmp/provas-mecanismo.mjs
// Sai em docs/design/fechaduras/mecanismo/provas/:
//   robo.json               200 partidas do robô que joga como gente por dificuldade (semente 3011) e a meta sem relógio
//   grafico-abriu.csv       o giro que abre, a cada 0,1 s (ângulo de cada peça e o ferrolho); as propriedades estão em giro.test.ts
//   grafico-travou.csv      o giro que trava (falta a peça), a cada 0,1 s
//   folha-de-contato.html   16 quadros do giro que abre (0 a 1,5 s), a mesma Placa da tela; a foto (.png) sai pelo Edge
//   som.json                LUFS integrado, pico verdadeiro, cortes e cliques da jogada e de cada som
// e o .wav da jogada em docs/design/fechaduras/provas/mecanismo-jogada.wav (para OUVIR: medir não é ouvir).
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { jogarPartidas, PARTIDAS_DA_PROVA, resumirPartidas } from '../../../../client/src/lib/fechaduras/roboDeGente'
import { DIFICULDADES_DA_FECHADURA, type Fechadura } from '../../../../client/src/lib/fechaduras/tipos'
import { grafico, relacoesDoGiro, type QuadroDoGiro } from '../../../../client/src/fechaduras/mecanismo/giro'
import { acionar, colocar, estadoInicial, gerarMecanismo, METAS_SEM_RELOGIO, porAPeca, QUADRO_POR_DIFICULDADE, type EstadoDoMecanismo, type Mecanismo } from '../../../../client/src/fechaduras/mecanismo/logica'
import { Placa } from '../../../../client/src/fechaduras/mecanismo/Placa'
import { jogarMecanismo } from '../../../../client/src/fechaduras/mecanismo/robo'
import { RECEITAS_DO_MECANISMO, type SomDoMecanismo } from '../../../../client/src/fechaduras/mecanismo/sons'
import { TAXA, duracaoDe, somar, wav } from '../../puzzles/caixa-de-musica/renderizar.mts'

const exigir = createRequire(import.meta.url)
const medidas = exigir(join(process.cwd(), 'scripts/som/medidas.cjs'))

const RAIZ = process.cwd()
const SAIDA = join(RAIZ, 'docs/design/fechaduras/mecanismo/provas')
const SAIDA_DO_WAV = join(RAIZ, 'docs/design/fechaduras/provas')
mkdirSync(SAIDA, { recursive: true })
mkdirSync(SAIDA_DO_WAV, { recursive: true })

const SEMENTE_DA_PROVA = 3011
const SEMENTE_DO_QUADRO = 7
const fechadura = (extra: Partial<Fechadura> = {}): Fechadura => ({ tipo: 'mecanismo', dificuldade: 'normal', ...extra })

// ------------------------------------------------------------------ 1. o robô
const robo = DIFICULDADES_DA_FECHADURA.map((dificuldade) => {
  const meta = METAS_SEM_RELOGIO[dificuldade]
  const partidas = jogarPartidas(PARTIDAS_DA_PROVA, SEMENTE_DA_PROVA, (gente) => jogarMecanismo(fechadura({ dificuldade }), gente))
  const r = resumirPartidas(partidas, meta.segundosMax)
  const ok = r.taxa >= meta.aberturaMin && r.passosMedios >= meta.passos[0] && r.passosMedios <= meta.passos[1] && r.errosMedios >= meta.erros[0] && r.errosMedios <= meta.erros[1]
  return { dificuldade, quadro: QUADRO_POR_DIFICULDADE[dificuldade], meta, abriuAteOTempo: r.taxa, passosMedios: r.passosMedios, errosMedios: r.errosMedios, segundosMedios: r.segundosMedios, ok }
})
writeFileSync(join(SAIDA, 'robo.json'), JSON.stringify({ partidasPorDificuldade: PARTIDAS_DA_PROVA, semente: SEMENTE_DA_PROVA, robo }, null, 2))

// ------------------------------------------------------------------ 2. o gráfico
function montar(m: Mecanismo): EstadoDoMecanismo {
  let e = estadoInicial()
  const usadas = new Set<string>()
  for (const [eixo, tamanho] of Object.entries(m.solucao)) {
    const peca = m.pecas.find((p) => p.tamanho === tamanho && !usadas.has(p.id))
    if (peca === undefined) throw new Error('bandeja sem a peça')
    usadas.add(peca.id)
    const r = colocar(m, e, peca.id, eixo)
    if (!r.ok) throw new Error(r.motivo)
    e = r.estado
  }
  return e
}

function csv(linhas: QuadroDoGiro[]): string {
  const ids = [...new Set(linhas.flatMap((q) => Object.keys(q.angulos)))]
  const cab = ['t', ...ids.map((id) => `graus_${id}`), 'ferrolho'].join(',')
  return [cab, ...linhas.map((q) => [q.t.toFixed(1), ...ids.map((id) => (q.angulos[id] ?? 0).toFixed(2)), q.ferrolho.toFixed(3)].join(','))].join('\n') + '\n'
}

const mAbre = gerarMecanismo(fechadura(), SEMENTE_DO_QUADRO)
const eAbre = montar(mAbre)
const rAbre = acionar(mAbre, eAbre).resultado
const gAbre = grafico(relacoesDoGiro(mAbre, eAbre), rAbre)
writeFileSync(join(SAIDA, 'grafico-abriu.csv'), csv(gAbre))
const mFalta = gerarMecanismo(fechadura({ peca: 'Engrenagem de bronze' }), SEMENTE_DO_QUADRO)
const eFalta = montar(mFalta)
const rFalta = acionar(mFalta, eFalta).resultado
writeFileSync(join(SAIDA, 'grafico-travou.csv'), csv(grafico(relacoesDoGiro(mFalta, eFalta), rFalta)))
if (rAbre.tipo !== 'abriu' || rFalta.tipo !== 'falta_peca') throw new Error(`cena errada: ${rAbre.tipo} / ${rFalta.tipo}`)
if (!porAPeca(mFalta, eFalta).ok) throw new Error('a peça que falta não entrou')

// ------------------------------------------------------------------ 3. a folha de contato
const css = readFileSync(join(RAIZ, 'client/src/fechaduras/mecanismo/mecanismo.css'), 'utf8')
const quadros = gAbre.map((q) => {
  const svg = renderToStaticMarkup(createElement(Placa, { quadro: mAbre, postas: eAbre.postas, pecaPosta: false, giro: q }))
  return `<figure><div class="fch-mecanismo">${svg}</div><figcaption>t = ${q.t.toFixed(1).replace('.', ',')} s · ferrolho ${Math.round(q.ferrolho * 100)}%</figcaption></figure>`
})
const folha = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Mecanismo: folha de contato</title><style>
:root{--fch-latao:#d2a85a;--fch-tinta:#f1e7d6;--fch-tinta-fraca:#b9ab95;--fch-bom:#8fcf7a;--fch-ruim:#e2836f;--fch-borda:#6b5536;--fch-ease-out:cubic-bezier(0.23,1,0.32,1)}
body{margin:0;padding:16px;background:#201b16;color:#f1e7d6;font:14px system-ui,sans-serif}
h1{margin:0 0 12px;font-size:16px}
main{display:grid;grid-template-columns:repeat(4,300px);gap:12px}
figure{margin:0}figcaption{margin-top:4px;color:#b9ab95;text-align:center;font-variant-numeric:tabular-nums}
${css}</style></head><body><h1>Mecanismo, Normal, semente ${SEMENTE_DO_QUADRO}: o giro que abre, a cada 0,1 s (a mesma Placa da tela)</h1><main>${quadros.join('')}</main></body></html>`
writeFileSync(join(SAIDA, 'folha-de-contato.html'), folha)

// ------------------------------------------------------------------ 4. o som
const JOGADA: readonly [SomDoMecanismo, number][] = [
  ['encaixe', 0.3],
  ['encaixe', 1.1],
  ['bate', 1.9],
  ['encaixe', 2.7],
  ['travou', 3.5],
  ['encaixe', 4.9],
  ['abriu', 5.7],
]
const duracao = Math.max(...JOGADA.map(([id, t]) => t + duracaoDe(RECEITAS_DO_MECANISMO[id]))) + 0.5
const jogada = new Float32Array(Math.ceil(duracao * TAXA))
for (const [id, t] of JOGADA) somar(jogada, RECEITAS_DO_MECANISMO[id], t)
writeFileSync(join(SAIDA_DO_WAV, 'mecanismo-jogada.wav'), wav(jogada))

function medir(amostras: Float32Array) {
  const canais = [amostras]
  const cliques = medidas.detectarCliques(canais, TAXA) as { tipo: string }[]
  return {
    lufsIntegrado: Number(medidas.lufsIntegrado(canais, TAXA).toFixed(2)),
    picoVerdadeiroDbtp: Number(medidas.db(medidas.picoVerdadeiro(canais)).toFixed(2)),
    picoDeAmostraDbfs: Number(medidas.db(medidas.picoDeAmostra(canais)).toFixed(2)),
    cortes: medidas.contarCortes(canais),
    cliques: cliques.filter((c) => c.tipo === 'clique').length,
    saltos: cliques.length,
  }
}
const cada = Object.fromEntries(
  (Object.keys(RECEITAS_DO_MECANISMO) as SomDoMecanismo[]).map((id) => {
    const s = new Float32Array(Math.ceil((duracaoDe(RECEITAS_DO_MECANISMO[id]) + 0.3) * TAXA))
    somar(s, RECEITAS_DO_MECANISMO[id], 0.1)
    return [id, medir(s)]
  }),
)
const daJogada = medir(jogada)
const meta = { lufsIntegrado: [-24, -16], picoMaxDbfs: -1, cortes: 0, cliques: 0 }
const aprovado = daJogada.lufsIntegrado >= -24 && daJogada.lufsIntegrado <= -16 && daJogada.picoVerdadeiroDbtp <= -1 && daJogada.cortes === 0 && daJogada.cliques === 0
writeFileSync(join(SAIDA, 'som.json'), JSON.stringify({ nota: 'Medir não é ouvir: o .wav está em docs/design/fechaduras/provas/mecanismo-jogada.wav.', meta, jogada: { roteiro: JOGADA, ...daJogada }, aprovado, cada }, null, 2))

console.log(JSON.stringify({ robo: robo.map((r) => ({ d: r.dificuldade, abriu: r.abriuAteOTempo, passos: r.passosMedios.toFixed(1), erros: r.errosMedios.toFixed(2), s: r.segundosMedios.toFixed(1), ok: r.ok })), som: { ...daJogada, aprovado } }))
