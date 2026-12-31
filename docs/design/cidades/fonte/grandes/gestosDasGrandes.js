/** OS GESTOS das obras grandes e do nível da água: ligar, mudar, tirar, e romper a barragem. */
import { campoDoEstado } from '../agua.js'
import { semMudar } from '../cidade.js'
import { entre } from '../contas.js'
import { comValor } from '../escolhas/escolhas.js'
import { ESCOLHAS_DAS_ARMAS, clicarNoMuro } from './armas.js'
import { chegadaDaOnda } from './nivelDaAgua.js'
import { COM_GRANDES, COM_NIVEL, GRANDES, comGrandes, nivelDoEstado } from './obrasGrandes.js'

export const ehDasGrandes = (muda) => ['grandes', 'nivel', 'romper', 'armas'].some((k) => k in muda)
/** Até onde a água sobe quando a barragem se rompe, e quanto a onda demora, em milissegundos. */
const [NIVEL_DA_ONDA, TEMPO_DA_ONDA] = [0.92, 5000]

/** `muda`: `{ grandes: { barragem: { ligada, ...escolhas } } }`, `{ nivel }` ou `{ romper: true }`. */
export function mudarGrandes(estado, muda) {
  const tipo = estado.tipo || 'murada'
  if (muda.romper) return romper(estado)
  if ('nivel' in muda) {
    const n = Math.round(entre(muda.nivel, -1, 1) * 100) / 100
    if (!COM_NIVEL.includes(tipo) || (estado.nivel || 0) === n) return semMudar(estado)
    const { nivel: _nivel, ...sem } = estado
    return { ...semMudar(estado), estado: n ? { ...sem, nivel: n } : sem, nota: null }
  }
  if (!COM_GRANDES.includes(tipo)) return semMudar(estado)
  if (muda.armas) {
    const armas = comValor(ESCOLHAS_DAS_ARMAS, estado, estado.armas, muda.armas)
    const { armas: _armas, ...sem } = estado
    if (JSON.stringify(armas) === JSON.stringify(estado.armas || null)) return semMudar(estado)
    const depois = armas ? { ...sem, armas } : sem
    return estado.muralhas.length ? { ...semMudar(depois), nota: null } : semMudar(depois, 'Esta cidade não tem muralha: puxe uma com a ferramenta Muralha.')
  }
  const antes = estado.grandes ? estado.grandes.quais : {}
  const quais = { ...antes }
  for (const [qual, { ligada, ...valores }] of Object.entries(muda.grandes)) {
    if (!GRANDES[qual]) continue
    if (ligada === false) delete quais[qual]
    // A barragem rompida volta inteira quando ele mexe em qualquer coisa dela.
    else quais[qual] = comValor(GRANDES[qual].escolhas, estado, null, { ...semRomper(antes[qual]), ...valores }) || {}
  }
  if (JSON.stringify(quais) === JSON.stringify(antes)) return semMudar(estado)
  const r = comGrandes(estado, quais)
  return { ...resposta(estado, r.estado), avisos: r.avisos }
}
/** As armas de uma muralha só: as escolhas dela (`armas`) ou o clique no muro (`arma: [x, y]`), que põe ou tira uma. */
export function mudarArmas(estado, id, muda) {
  const m = estado.muralhas.find((v) => v.id === id)
  if (!m) return semMudar(estado)
  let armas
  if (muda.arma) {
    const r = clicarNoMuro(estado, m, ...muda.arma)
    if (!r) return semMudar(estado, 'Clique em cima da muralha para pôr ou tirar.')
    armas = { ...r.armas, ...(r.peloTipo ? { tipo: r.peloTipo, quantos: 0 } : null) }
  } else if (muda.armas === null) armas = null
  else {
    const { postos, tirados } = m.armas || {}
    // Trocar quantos ou onde recomeça a fila: os que ele tinha tirado de um em um não valem mais.
    const recomeca = 'quantos' in muda.armas || 'onde' in muda.armas
    // Na muralha o valor escolhido fica guardado mesmo quando é o de fábrica: o geral da cidade pode ser outro.
    armas = { ...m.armas, ...muda.armas, ...(postos && !recomeca ? { postos } : { postos: undefined }), ...(tirados && !recomeca ? { tirados } : { tirados: undefined }) }
    for (const k of ['postos', 'tirados']) if (!armas[k]) delete armas[k]
  }
  if (JSON.stringify(armas) === JSON.stringify(m.armas || null)) return semMudar(estado)
  const { armas: _armas, ...sem } = m
  return { ...semMudar({ ...estado, muralhas: estado.muralhas.map((v) => (v === m ? (armas ? { ...sem, armas } : sem) : v)) }), nota: null }
}
function semRomper(escolhas) {
  if (!escolhas) return {}
  const { rota: _rota, ...resto } = escolhas
  return resto
}

/** Quantas casas saíram e voltaram, para o recado. */
function resposta(antes, depois) {
  const [a, b] = [new Set(antes.casas.map((c) => c[0])), new Set(depois.casas.map((c) => c[0]))]
  return { estado: depois, saiu: [...a].filter((n) => !b.has(n)), nasceu: [...b].filter((n) => !a.has(n)), avisos: [] }
}

/** O muro se parte no meio, o lago desce e a cidade alaga: `onda` diz a que hora a água chega em cada lugar. */
function romper(estado) {
  const posta = estado.grandes && estado.grandes.postas.barragem
  if (!posta) return semMudar(estado, 'Não há barragem para romper.')
  const escolhas = estado.grandes.quais.barragem
  if (escolhas.rota) return semMudar(estado, 'A barragem já se rompeu. Ctrl+Z traz ela inteira.')
  const depois = { ...estado, nivel: Math.max(estado.nivel || 0, NIVEL_DA_ONDA), grandes: { ...estado.grandes, quais: { ...estado.grandes.quais, barragem: { ...escolhas, rota: true } } } }
  const onda = chegadaDaOnda(depois, nivelDoEstado(depois), campoDoEstado(depois), [posta.x + Math.cos(posta.g) * 8, posta.y + Math.sin(posta.g) * 8])
  return { ...semMudar(depois), nota: 'A barragem se rompeu. Ctrl+Z traz a cidade seca de volta.', onda: { ...onda, x: posta.x, y: posta.y, dura: TEMPO_DA_ONDA } }
}
