// As sementes da moderna e da sci-fi, repartidas em Workers: cada um confere a sua fatia e devolve só o que achou de errado.
//
// Em cada semente: a cidade pronta, quatro gestos em cima dela e tudo o que o tipo promete ter.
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
  const { portoesDoEscudo } = await import('./fonte/hoje/gestosDeHoje.js')
  const { transitoDoEstado } = await import('./fonte/hoje/transito.js')
  const { fazerGesto } = await import('./fonte/conta.js')
  const erros = []
  for (const semente of fatia) {
    const errar = (onde, oQue) => erros.push(`${tipo} ${semente}, ${onde}: ${oQue}`)
    const limpa = (estado, onde) => {
      const { faltas } = conferirHoje(estado)
      for (const [qual, lista] of Object.entries(faltas)) if (lista.length) errar(onde, `${lista.length} ${qual} (${JSON.stringify(lista[0]).slice(0, 80)})`)
    }
    const e = tipoPeloId(tipo).pronta(semente)
    limpa(e, 'pronta')
    const especies = new Set(e.casas.map((c) => especieDaCasa(c).id))
    for (const grupo of ESPECIES_DO_TIPO[tipo]) if (!grupo.some((id) => especies.has(id))) errar('pronta', `sem ${grupo[0]}`)
    const usos = new Set(e.bairros.map((b) => b.uso))
    for (const uso of USOS_DO_TIPO[tipo]) if (!usos.has(uso)) errar('pronta', `sem bairro ${uso}`)
    const trilho = e.elevadas.find((v) => v.classe === 'trilho')
    if (!trilho || !(trilho.estacoes || []).length) errar('pronta', 'sem trilho com estação')
    if (transitoDoEstado(e).length < 6) errar('pronta', `só ${transitoDoEstado(e).length} carros andando`)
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
    // Quatro gestos, um em cima do outro, em lugares que saem da semente.
    const no = (a, b) => [(e.largura * ((semente * a) % 61 + 20)) / 100, (e.altura * ((semente * b) % 53 + 22)) / 100]
    const [[ax, ay], [bx, by]] = [no(7, 11), no(13, 5)]
    const gestos = [
      ['porBairro', [[[ax, ay], [ax + 62, ay + 4], [ax + 58, ay + 50], [ax - 4, ay + 46]], { semente, uso: USOS_DO_TIPO[tipo][semente % 5], nivel: tipo === 'scifi' && semente % 3 === 0 ? 1 : 0 }]],
      ['porRua', [[[4, by], [e.largura / 2, by + 9], [e.largura - 4, by - 6]], { via: semente % 2 ? 'avenida' : 'rua' }]],
      ['porRua', [[[bx, 12], [bx + 8, e.altura - 14]], { via: 'viaduto' }]],
      ['apagar', [{ tipo: 'rua', id: e.ruas[semente % e.ruas.length].id }]],
    ]
    let agora = e
    for (const [nome, args] of gestos) {
      const r = fazerGesto(agora, nome, args)
      // Rua que o gesto põe ou tira muda os quarteirões: vazio ali é de propósito. O resto continua proibido.
      const { faltas } = conferirHoje(r.estado)
      for (const [qual, lista] of Object.entries(faltas)) if (lista.length && qual !== 'quarteiraoVazio') errar(nome, `${lista.length} ${qual} (${JSON.stringify(lista[0]).slice(0, 80)})`)
      agora = r.estado
    }
  }
  parentPort.postMessage(erros)
}
