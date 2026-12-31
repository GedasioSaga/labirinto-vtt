// Do mundo para o que se pinta. A do mestre sai do mapa inteiro, com os selos de estado; a da jogadora sai só do recorte dela.
import { tom } from '../../../vendedor/fonte/arte/pena.js'
import { CENAS } from '../conta/cenas.js'
import { progresso } from '../conta/mapa.js'
import { estadoDoMestre } from '../conta/quemve.js'

/** De onde sai cada tampa: o canto da imagem pintada sem o segredo (fonte/cenas.cjs). */
const CANTO_DA_TAMPA = { camara: [2, 0.6], cripta: [16, 19.4], tumulos: [29.2, 12.7] }
const tons = (cor) => ({ claro: tom(cor, 0.1), escuro: tom(cor, -0.16) })
const SELO = { escondido: ['cego', '#3a2c20', '#f6dfae'], trancado: ['cadeado', '#7a4a2a', '#ffe9c0'], usado: ['certo', '#54724a', '#f4ffe6'], meu: ['pena', '#4a4e55', '#eef0f2'], nota: ['pena', '#8a6a4a', '#fff1d4'] }
const comIndice = (v) => ({ ...v, porId: new Map(v.pinos.map((p) => [p.id, p])) })

export function vistaDoMestre({ mundo, cena, aberto, estilo }) {
  const { mapa, jogo } = mundo
  const ligadas = new Set(mapa.camadas.filter((c) => c.ligada).map((c) => c.id))
  const pinos = []
  for (const id of mapa.ordem) {
    const p = mapa.pinos[id]
    if (p.cena !== cena || !ligadas.has(p.camada)) continue
    const e = estadoDoMestre(mundo, p)
    const selos = []
    if (e.usado) selos.push(SELO.usado)
    if (e.trancado) selos.push(SELO.trancado)
    if (e.escondido) selos.push(SELO.escondido)
    if (e.soMeu) selos.push(SELO.meu)
    pinos.push({
      id, x: p.x, y: p.y, forma: p.forma, cor: p.cor, material: p.material, icone: p.icone, tamanho: p.tamanho, foto: p.naCabeca ? p.imagem : null, sombra: p.sombra, movimento: p.movimento,
      nome: p.nomeNoMapa ? p.nome || p.nomeMeu : '', selos, vistos: e.vistoPor.map((q) => jogo.pessoas[q].cor), op: e.escondido || e.soMeu ? 0.74 : 1, tracejado: e.escondido, cinza: e.usado, aberto: id === aberto, fonteDoEstilo: id === estilo?.de,
    })
  }
  return comIndice({
    cena, mestre: true, pinos,
    fechadas: CENAS[cena].areas.filter((a) => a.escondida && !jogo.areas[`${cena}.${a.id}`]),
    portas: CENAS[cena].portas.map((d) => ({ ...d, aberta: d.aberta || Boolean(jogo.portas[`${cena}.${d.id}`]) })),
    fichas: Object.entries(jogo.pessoas).filter(([, p]) => p.cena === cena).map(([id, p]) => ({ id, x: p.x, y: p.y, nome: p.nome, cor: p.cor, ...tons(p.cor), eu: false })),
    fios: mapa.trilhas.map((t) => { const { passos } = progresso(mundo, t); return { cor: t.cor, escuro: tom(t.cor, -0.17), pontos: passos.filter((s) => mapa.pinos[s.id].cena === cena).map((s) => s.id), passos: new Map(passos.map((s, i) => [s.id, { n: i + 1, feito: s.feito }])) } }),
  })
}

export function vistaDela(r, aberto = null) {
  return comIndice({
    cena: r.cena, mestre: false,
    pinos: r.pinos.map((p) => ({ ...p, novo: p.estado === 'novo', cinza: p.estado === 'usado' || p.estado === 'lembranca', op: p.estado === 'lembranca' ? 0.62 : 1, vistos: [], selos: [...(p.trancado ? [SELO.trancado] : []), ...(p.resolvido ? [SELO.usado] : []), ...(p.nota ? [SELO.nota] : [])], aberto: p.id === aberto })),
    fechadas: r.fechadas.map((id) => ({ id, caixa: [0, 0, 0, 0], tampa: CANTO_DA_TAMPA[id] })),
    portas: r.portas,
    fichas: [...r.outros.map((o) => ({ ...o, id: `outro-${o.nome}`, ...tons(o.cor) })), { ...r.eu, id: 'eu', eu: true, ...tons(r.eu.cor) }],
    fios: r.fios.map((f) => ({ cor: f.cor, escuro: tom(f.cor, -0.17), pontos: f.pontos })),
  })
}
