// As sementes do deserto e da areia de ferro, repartidas em Workers: cada um monta a sua fatia e devolve o que achou de
// errado. Um caso: `{ tipo, semente, terreno, casas }`; com `casas`, a cidade é a cheia desse tamanho.
import { availableParallelism } from 'node:os'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const MAOS = Math.min(4, availableParallelism())

export async function conferirTerrenos(casos) {
  const fatias = Array.from({ length: MAOS }, (_, k) => casos.filter((_c, i) => i % MAOS === k))
  const partes = await Promise.all(fatias.map((fatia) => new Promise((ok, falhou) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { terrenos: fatia } })
    w.once('message', ok)
    w.once('error', falhou)
  })))
  const somar = (qual) => partes.reduce((n, p) => n + p[qual], 0)
  return { erros: partes.flatMap((p) => p.erros), postos: somar('postos'), dunas: somar('dunas'), casas: somar('casas') }
}

if (!isMainThread && workerData && workerData.terrenos) await trabalhar(workerData.terrenos)

async function trabalhar(casos) {
  const { cenaDoMestre } = await import('./fonte/cena.js')
  const { caixaDosPontos, cantosDoRetangulo, dentroDoContorno, distanciaAoTrecho, Blocos } = await import('./fonte/contas.js')
  const { cheiaDoTipo, prontaDoTipo } = await import('./fonte/escolhas/gestosDaCidade.js')
  const { cantosDoLote } = await import('./fonte/hoje/lotes.js')
  const { cidadeDaCena, cidadeDeHojeNaCena } = await import('./fonte/terreno/cidadeDaCena.js')
  const { criarCampoDaCidade, criarDunas, lerCampo } = await import('./fonte/terreno/relevoDaAreia.js')
  const { chaoDoEnfeite } = await import('./fonte/terreno/vidaDoTerreno.js')
  const { tipoPeloId } = await import('./fonte/tipos.js')
  /** A planta do quintal encosta a copa no telhado, como a árvore da grama: dela, conta o pé. A árvore da própria cidade, que na grama já nascia no mesmo ponto, só mudou de espécie. */
  const PLANTA = /^(acacia|arbusto|cacto|espinheiro|metalica)/
  const erros = []
  const total = { postos: 0, dunas: 0, casas: 0 }
  for (const { tipo, semente, terreno, casas } of casos) {
    const errar = (oQue) => erros.push(`${tipo} ${semente} ${terreno.qual} ${casas || ''}: ${oQue}`)
    const gosto = { terreno }
    const estado = casas ? cheiaDoTipo(tipoPeloId(tipo), semente, casas, gosto) : prontaDoTipo(tipoPeloId(tipo), semente, gosto)
    total.casas += estado.casas.length
    if (casas && estado.casas.length < casas * 0.95) errar(`nasceram ${estado.casas.length} casas`)
    const cena = cenaDoMestre(estado)
    const dunas = criarDunas(cena.terreno)
    const campo = criarCampoDaCidade(cena.largura, cena.altura, (cena.tema ? cidadeDeHojeNaCena : cidadeDaCena)(cena))
    const ruas = new Blocos(16)
    for (const r of cena.ruas) for (let i = 1; i < r.linha.length; i += 1) ruas.por(caixaDosPontos([r.linha[i - 1], r.linha[i]], r.largura / 2 + 3), { a: r.linha[i - 1], b: r.linha[i], r: r.largura / 2 })
    const obras = new Blocos(16)
    const cantos = [...(cena.tema ? estado.casas.map((c) => cantosDoLote(c)) : cena.telhados.map((t) => t.cantos)), ...(cena.corpos || []).map((c) => cantosDoRetangulo(c.x, c.y, c.giro, c.w, c.d))]
    for (const p of cantos) obras.por(caixaDosPontos(p, 3), p)
    /** Rua, casa ou monumento a menos de `folga` deste ponto. */
    const ocupado = (x, y, folga) => {
      const aqui = [x, y, x, y]
      if ([...ruas.perto(aqui)].some((s) => distanciaAoTrecho(x, y, ...s.a, ...s.b) - s.r < folga)) return 'rua'
      return [...obras.perto(aqui)].some((p) => dentroDoContorno(p, x, y) || (folga > 0 && p.some((a, i) => distanciaAoTrecho(x, y, ...a, ...p[(i + 1) % p.length]) < folga))) ? 'casa ou monumento' : null
    }
    let naGrama = null
    const jaEstava = (e) => {
      naGrama ||= new Set(cenaDoMestre({ ...estado, terreno: undefined }).enfeites.map((v) => `${v.x}|${v.y}`))
      return naGrama.has(`${e.x}|${e.y}`)
    }
    for (const e of cena.enfeites) {
      const raio = chaoDoEnfeite(e)
      if (raio === null) continue
      total.postos += 1
      const onde = ocupado(e.x, e.y, PLANTA.test(e.peca) ? 0 : raio)
      if (onde && !(PLANTA.test(e.peca) && jaEstava(e))) errar(`${e.peca || e.tipo} em cima de ${onde} em ${e.x}, ${e.y}`)
    }
    let altas = 0
    for (let y = 1; y < cena.altura; y += 2.5) for (let x = 1; x < cena.largura; x += 2.5) {
      const alta = dunas.altura(x, y, lerCampo(campo, campo.longe, x, y))
      if (alta > 0.5) altas += 1
      if (alta > 0 && ocupado(x, y, 0)) errar(`duna em cima de ${ocupado(x, y, 0)} em ${x}, ${y}`)
    }
    total.dunas += altas
    if (!cena.tema && altas < 40) errar(`só ${altas} pontos de duna`)
  }
  parentPort.postMessage({ erros, ...total })
}
