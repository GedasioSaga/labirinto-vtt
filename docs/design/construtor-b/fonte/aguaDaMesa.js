/**
 * A ÁGUA que se puxa com o dedo: refaz o campo só em volta do que mudou. O campo do mapa inteiro leva um terço de segundo, e
 * isso a cada ponto puxado é o que faz um programa travar.
 */
import { campoPronto, espalhar, ladoDaAgua, lembrarCampo, medidorDaForma, tracoDaForma } from '../../cidades/fonte/agua.js'
import { caixaDosPontos, comprimento, entre, medirLinha, pontoMaisPerto, ruido } from '../../cidades/fonte/contas.js'
import { alargar, caixaDaDiferenca, juntarCaixas, pintarPoligono, pintarTraco, tocam } from './geometria.js'

const [PRAIA, FALESIA, CAIS] = [0, 1, 2]
/** Até onde a distância da margem importa a alguém: o fundo do mar escurece em 13 quadrados. */
const IMPORTA = 14
const LONGE = 120
const ESCALA = 256

const caisDe = (estado) => estado.ruas.filter((r) => r.feitio === 'cais')
const caixaDaForma = (f) => caixaDosPontos(tracoDaForma(f), (f.raio || f.folga || 0) + 3)
/** Puxar um ponto do rio só mexe com o trecho em volta dele: o resto da linha é o mesmo, ponto por ponto. */
function caixaDoTrecho(velha, nova) {
  if (['faz', 'raio', 'folga', 'beira', 'reta'].some((k) => velha[k] !== nova[k])) return null
  const c = caixaDaDiferenca(tracoDaForma(velha), tracoDaForma(nova))
  return c && alargar(c, (nova.raio || nova.folga || 0) + 3)
}

/** Deixa pronto o campo de `novo` a partir do de `antes`. Sem o de antes, a conta comum se vira sozinha. */
export function aprontarCampo(antes, novo) {
  const [velhos, novos] = [caisDe(antes), caisDe(novo)]
  const mesmoCais = velhos.length === novos.length && velhos.every((c, i) => c.p === novos[i].p)
  if (antes.agua.formas === novo.agua.formas && mesmoCais) return
  const base = campoPronto(antes)
  if (!base || base.passo !== 1 || campoPronto(novo)) return
  const [a, b] = [antes.agua.formas, novo.agua.formas]
  const [sairam, entraram] = [a.filter((f) => !b.includes(f)), b.filter((f) => !a.includes(f))]
  const trecho = sairam.length === 1 && entraram.length === 1 && a.indexOf(sairam[0]) === b.indexOf(entraram[0]) ? caixaDoTrecho(sairam[0], entraram[0]) : null
  const mudou = trecho ? [trecho] : [...sairam, ...entraram].map(caixaDaForma)
  for (const [x, y] of [[velhos, novos], [novos, velhos]]) for (const c of x) if (!y.some((v) => v.p === c.p)) mudou.push(caixaDosPontos(c.p, c.largura + 4))
  if (!mudou.length) { lembrarCampo(novo, base); return }
  lembrarCampo(novo, refazer(base, novo, novos, juntarCaixas(mudou)))
}

function formasDoCais(agua, cais) {
  const lado = ladoDaAgua(agua, cais.p, cais.largura)
  const medida = medirLinha(cais.p)
  const frente = []
  for (let s = 1.6; s <= medida.total - 1.6; s += 1) {
    const [a, b] = [medida.em(s - 0.5), medida.em(s + 0.5)]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const f = lado * (cais.largura / 2 + 1.3)
    frente.push([(a[0] + b[0]) / 2 - ((b[1] - a[1]) / l) * f, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / l) * f])
  }
  const faixa = { faz: 'terra', reta: true, p: cais.p, raio: cais.largura / 2 - 0.1, beira: 'praia' }
  return frente.length > 1 ? [{ faz: 'agua', reta: true, p: frente, raio: 1.5, beira: 'praia' }, faixa] : [faixa]
}

function refazer(base, estado, cais, mudou) {
  const { L: LM, A: AM } = base
  const dentro = ([x0, y0, x1, y1]) => [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0)), Math.min(LM - 1, Math.ceil(x1)), Math.min(AM - 1, Math.ceil(y1))]
  const janela = dentro(alargar(mudou, IMPORTA * 2))
  const grava = dentro(alargar(mudou, IMPORTA))
  const [L, A] = [janela[2] - janela[0] + 1, janela[3] - janela[1] + 1]
  const M = { x0: janela[0], y0: janela[1], L, A }
  const molhada = new Uint8Array(L * A)
  const formas = [...estado.agua.formas, ...cais.flatMap((c) => formasDoCais(estado.agua, c))].map((f) => {
    const linha = tracoDaForma(f)
    return { ...f, linha, medir: medidorDaForma(f), caixa: caixaDosPontos(linha, (f.raio || f.folga || 0) + 3), qual: f.beira === 'falesia' ? FALESIA : f.beira === 'cais' ? CAIS : PRAIA }
  }).filter((f) => tocam(f.caixa, alargar(janela, 1)))
  for (const f of formas) {
    const vale = f.faz === 'agua' ? 1 : 0
    if (!f.raio) pintarPoligono(M, f.linha, (q) => { molhada[q] = vale })
    if (f.raio || f.folga) pintarTraco(M, f.linha, f.raio || f.folga, (q) => { molhada[q] = vale })
  }
  const [longe, beira, exata] = [new Float32Array(L * A), new Uint8Array(L * A), new Uint8Array(L * A)]
  for (let q = 0; q < longe.length; q += 1) longe[q] = molhada[q] ? LONGE : -LONGE
  for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) {
    const q = j * L + i
    if (i + 1 < L && molhada[q + 1] !== molhada[q]) { exata[q] = 1; exata[q + 1] = 1 }
    if (j + 1 < A && molhada[q + L] !== molhada[q]) { exata[q] = 1; exata[q + L] = 1 }
  }
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) if (exata[q]) medirNaBeira(q, M.x0 + i + 0.5, M.y0 + j + 0.5)
  espalhar(longe, beira, exata, L, A, 1)
  const campo = { passo: 1, L: LM, A: AM, d: new Int16Array(base.d), beira: new Uint8Array(base.beira) }
  for (let y = grava[1]; y <= grava[3]; y += 1) for (let x = grava[0]; x <= grava[2]; x += 1) {
    const q = (y - M.y0) * L + x - M.x0
    campo.d[y * LM + x] = Math.round(entre(longe[q], -LONGE, LONGE) * ESCALA)
    campo.beira[y * LM + x] = beira[q]
  }
  return campo

  /** A mesma margem trêmula da conta inteira, no mesmo lugar do mapa: o pedaço novo emenda no velho sem costura. */
  function medirNaBeira(q, x, y) {
    let d = -LONGE
    let qual = PRAIA
    for (const f of formas) {
      if (x < f.caixa[0] || y < f.caixa[1] || x > f.caixa[2] || y > f.caixa[3]) continue
      const s = f.medir(x, y)
      const novo = f.faz === 'agua' ? Math.max(d, s) : Math.min(d, -s)
      if (novo !== d) qual = f.qual
      d = novo
    }
    let doCais = Infinity
    for (const c of cais) doCais = Math.min(doCais, pontoMaisPerto(c.p, x, y).d - c.largura / 2)
    if (doCais < 1.6) qual = CAIS
    const treme = qual === FALESIA ? ruido(x * 0.8, y * 0.8) * 0.75 + ruido(x * 0.3, y * 0.3) * 0.25 : ruido(x * 0.28, y * 0.28) * 0.7 + ruido(x * 0.9 + 7, y * 0.9) * 0.25
    longe[q] = d + (qual === CAIS && doCais >= 1.6 ? 0 : treme * entre((doCais - 1) / 3, 0, 1))
    beira[q] = qual
  }
}
