// As sementes da moderna e da sci-fi, repartidas em Workers: cada um confere a sua fatia e devolve só o que achou de errado.
//
// Em cada semente: a cidade pronta, os gestos do mestre um em cima do outro e tudo o que o tipo promete ter.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const MAOS = Math.min(4, availableParallelism())
const CASAS = ['casa', 'casaLarga', 'casaEstreita', 'casinha']
/** A partir de quantos andares um prédio do centro conta como alto. */
const ALTO = 9
/** O que toda cidade pronta tem: cada linha é uma lista de espécies e basta uma delas. */
const ESPECIES_DO_TIPO = {
  moderna: [['residencial', 'residencialLargo'], CASAS, ['galpao', 'galpaoEstreito'], ['fabrica'], ['mercado'], ['posto'], ['escola'], ['hospital'], ['delegacia'], ['praca'], ['obra', 'estacionamento']],
  scifi: [['torreRedonda', 'torreHexagonal', 'lamina', 'torresGemeas'], ['cupula', 'cupulinha'], ['usina'], ['pouso'], ['controle'], ['hangar'], ['hologramas'], ['pilha', 'pilhaLarga'], ['barraco'], ['modulos']],
}
const USOS_DO_TIPO = { moderna: ['centro', 'moradia', 'casas', 'comercio', 'fabrica', 'parque'], scifi: ['torres', 'cupulas', 'gasto', 'usina', 'porto'] }

/** Quantas voltas de carro no chão toda cidade tem de ter: o trem e o carro do viaduto não contam. */
export const VOLTAS_NO_CHAO = 3
export const voltasNoChao = (rotas) => new Set(rotas.filter((r) => !r.altos).map((r) => r.linha)).size

export async function conferirSementes(tipo, sementes) {
  const fatias = Array.from({ length: MAOS }, (_, k) => sementes.filter((_s, i) => i % MAOS === k))
  const partes = await Promise.all(fatias.map((fatia) => new Promise((ok, falhou) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { tipo, fatia } })
    w.once('message', ok)
    w.once('error', falhou)
  })))
  return partes.flat()
}

if (!isMainThread && workerData && workerData.tipo) await trabalhar(workerData)

async function trabalhar({ tipo, fatia }) {
  const { tipoPeloId } = await import('./fonte/tipos.js')
  const { conferirHoje, ruasEmbaixo } = await import('./fonte/hoje/conferirHoje.js')
  const { especieDaCasa } = await import('./fonte/hoje/lotes.js')
  const { abreEste, portoesDoEscudo } = await import('./fonte/hoje/gestosDeHoje.js')
  const { nivelDoBairro } = await import('./fonte/hoje/bairroDeHoje.js')
  const { dentroDoContorno } = await import('./fonte/contas.js')
  const { transitoDoEstado } = await import('./fonte/hoje/transito.js')
  const { fazerGesto } = await import('./fonte/conta.js')
  const usosDele = USOS_DO_TIPO[tipo]
  const erros = []
  for (const semente of fatia) {
    const errar = (onde, oQue) => erros.push(`${tipo} ${semente}, ${onde}: ${oQue}`)
    const limpa = (estado, onde) => {
      const { faltas } = conferirHoje(estado)
      for (const [qual, quantos] of Object.entries(faltas)) if (quantos) errar(onde, `${quantos} ${qual}`)
    }
    const e = tipoPeloId(tipo).pronta(semente)
    limpa(e, 'pronta')
    const especies = new Set(e.casas.map((c) => especieDaCasa(c).id))
    for (const grupo of ESPECIES_DO_TIPO[tipo]) if (!grupo.some((id) => especies.has(id))) errar('pronta', `sem ${grupo[0]}`)
    const usos = new Set(e.bairros.map((b) => b.uso))
    for (const uso of USOS_DO_TIPO[tipo]) if (!usos.has(uso)) errar('pronta', `sem bairro ${uso}`)
    const trilho = e.elevadas.find((v) => v.classe === 'trilho')
    if (!trilho || !(trilho.estacoes || []).length) errar('pronta', 'sem trilho com estação')
    if (voltasNoChao(transitoDoEstado(e)) < VOLTAS_NO_CHAO) errar('pronta', `só ${voltasNoChao(transitoDoEstado(e))} voltas de carro no chão`)
    if (tipo === 'moderna') {
      const centros = new Set(e.bairros.filter((b) => b.uso === 'centro').map((b) => b.id))
      if (!e.casas.some((c) => centros.has(c[7]) && c[6] >= ALTO)) errar('pronta', 'sem prédio alto no centro')
      const viaduto = e.elevadas.find((v) => v.classe === 'viaduto')
      if (!viaduto) errar('pronta', 'sem viaduto')
      else if (!(ruasEmbaixo(e, viaduto) > 0)) errar('pronta', 'o viaduto não passa sobre rua nenhuma')
      if (!e.aguas.length) errar('pronta', 'sem rio')
      if (e.ruas.filter((r) => r.classe === 'rotatoria').length !== 1) errar('pronta', 'sem rotatória')
    } else {
      for (const nivel of [1, 2]) if (!e.bairros.some((b) => b.nivel === nivel)) errar('pronta', `sem plataforma no nível ${nivel}`)
      if (!e.elevadas.some((v) => v.classe === 'passarela' && !v.passeio)) errar('pronta', 'sem passarela')
      if (!e.muralhas.length || portoesDoEscudo(e, e.muralhas[0]).length < 3) errar('pronta', 'escudo sem portões')
    }
    // Os gestos do mestre, um em cima do outro, em lugares que saem da semente.
    const no = (a, b) => [(e.largura * ((semente * a) % 61 + 20)) / 100, (e.altura * ((semente * b) % 53 + 22)) / 100]
    const [[ax, ay], [bx, by]] = [no(7, 11), no(13, 5)]
    const quadro = (x, y, l, a) => [[x, y], [x + l, y + 4], [x + l - 4, y + a], [x - 4, y + a - 4]]
    const [cx, cy] = no(17, 19)
    const parque = quadro(cx - 34, cy - 30, 68, 60)
    /** Um bairro do chão com construção: os mais novos primeiro, que são os que têm rua de dentro. */
    const comCasa = (agora, k) => {
      const deles = agora.bairros.filter((b) => !b.nivel && agora.casas.some((c) => c[7] === b.id)).reverse()
      return deles[k % deles.length].id
    }
    const plataforma = (agora) => agora.bairros.filter((b) => b.nivel)[semente % 2]
    const gestos = [
      () => ['porBairro', quadro(ax, ay, 62, 50), { semente, uso: usosDele[semente % 5], nivel: tipo === 'scifi' && semente % 3 === 0 ? 1 : 0 }],
      () => ['porRua', [[4, by], [e.largura / 2, by + 9], [e.largura - 4, by - 6]], { via: semente % 2 ? 'avenida' : 'rua' }],
      () => ['porRua', [[bx, 12], [bx + 8, e.altura - 14]], { via: 'viaduto' }],
      () => ['apagar', { tipo: 'rua', id: e.ruas[semente % e.ruas.length].id }],
      // O parque nasce em cima de rua e de construção aberta, que ficam onde estão.
      (agora) => agora.casas.filter((c) => abreEste(c) && !nivelDoBairro(agora, c[7]) && dentroDoContorno(parque, c[1], c[2])).slice(0, 3).map((c) => ['abrirCasa', c[0]]),
      () => ['porBairro', parque, { semente, uso: 'parque' }],
      (agora) => ['mudar', 'bairro', comCasa(agora, semente), { uso: usosDele[(semente + 2) % 5] }],
      (agora) => ['apagar', { tipo: 'bairro', id: comCasa(agora, semente * 3 + 1) }],
      (agora) => ['mudar', 'rua', agora.ruas.find((r) => r.classe === 'avenida').id, { via: 'rua' }],
      () => ['porMuralha', quadro(ax - 6, ay - 6, 90, 80)],
      ...(tipo === 'scifi' ? [
        // Trilho por cima da plataforma, e plataforma embaixo do trilho: nos dois a torre sai do caminho.
        (agora) => {
          const [x, y] = [0, 1].map((k) => plataforma(agora).contorno.reduce((s, p) => s + p[k], 0) / plataforma(agora).contorno.length)
          return ['porRua', [[x - 60, y + 9], [x + 60, y - 5]], { via: 'trilho' }]
        },
        (agora) => {
          const { p } = agora.elevadas.find((v) => v.classe === 'trilho')
          const [x, y] = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]
          return ['porBairro', quadro(x - 26, y - 26, 52, 52), { semente, uso: 'torres', nivel: 1 }]
        },
        (agora) => ['apagar', { tipo: 'bairro', id: plataforma(agora).id }],
      ] : []),
    ]
    let agora = e
    for (const [i, gesto] of gestos.entries()) {
      const pedido = gesto(agora)
      for (const [nome, ...args] of Array.isArray(pedido[0]) ? pedido : pedido.length ? [pedido] : []) agora = fazerGesto(agora, nome, args).estado
      if (!pedido.length || pedido[0][0] === 'abrirCasa') continue
      // Rua que o gesto põe ou tira muda os quarteirões: vazio ali é de propósito. O resto continua proibido.
      const { faltas } = conferirHoje(agora)
      for (const [qual, quantos] of Object.entries(faltas)) if (quantos && qual !== 'quarteiraoVazio') errar(`gesto ${i + 1}, ${pedido[0]}`, `${quantos} ${qual}`)
    }
  }
  parentPort.postMessage(erros)
}
