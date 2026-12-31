/**
 * A PONTE: leva para os pintores só o que mudou na mesa. Cada registro vira a lista de coisas dele e as caixas que ele
 * suja; a cidade pronta, com milhares de casas, vai aos punhados, para a página nunca parar.
 */
import { caixaDosPontos } from '../../cidades/fonte/contas.js'
import { aguaDaCena, caixaDe, coisasDe, portoDaCena } from './cena.js'
import { caixasDaMudanca, folgaDaAgua, linhaDaRua, linhaDoMuro } from './cidade.js'
import { tracoDaForma } from '../../cidades/fonte/agua.js'

/** Quanto a ponte trabalha por quadro, em milissegundos. */
const FOLEGO = 6
const FIO = { ruas: linhaDaRua, obras: linhaDaRua, muros: linhaDoMuro, aguas: tracoDaForma }

/** `mandar(diferenca, caixas)` entrega aos pintores; `diferenca` = `{ tirar, por, agua }`. */
export function criarPonte(c, mandar) {
  const fila = new Map()
  let aguaMudou = true
  let muralhaMudou = false
  let portoMudou = true
  const doMuro = new Map()
  let doPorto = ''

  c.mesa.avisados.push(ouvir)
  for (const tabela of ['ruas', 'casas', 'plantas', 'areas', 'muros']) for (const r of c.mesa.t[tabela].values()) fila.set(r.id, { tabela, id: r.id, caixas: [] })

  return { passar, vazia: () => !fila.size && !aguaMudou && !muralhaMudou && !portoMudou }

  function ouvir(mudou) {
    for (const { tabela, id, antes, depois } of mudou) {
      if (tabela === 'zonas' || tabela === 'npcs') continue
      const item = fila.get(id) || { tabela, id, caixas: [] }
      item.caixas.push(...caixasSujas(tabela, antes, depois))
      fila.set(id, item)
      if (tabela === 'aguas' || tabela === 'obras' || (tabela === 'ruas' && (atravessa(antes) || atravessa(depois)))) aguaMudou = true
      if (tabela === 'aguas' || tabela === 'obras') portoMudou = true
      if (tabela === 'aguas') for (const r of c.mesa.t.ruas.values()) if (!fila.has(r.id)) fila.set(r.id, { tabela: 'ruas', id: r.id, caixas: [] })
      if (tabela === 'aguas' || tabela === 'ruas') muralhaMudou = true
    }
  }
  const atravessa = (rua) => rua && c.partes(rua).obras.length > 0

  function caixasSujas(tabela, antes, depois) {
    const fio = FIO[tabela]
    if (fio && antes && depois && antes.largura === depois.largura && antes.raio === depois.raio && antes.chao === depois.chao && antes.beira === depois.beira) {
      if (antes.p === depois.p) return antes.faixas === depois.faixas ? [caixaDe(tabela, depois)] : []
      return caixasDaMudanca(fio(antes), fio(depois), tabela === 'aguas' ? folgaDaAgua(antes, depois) + 7 : (depois.largura || 0) / 2 + 7)
    }
    return [antes, depois].filter(Boolean).map((r) => caixaDe(tabela, r))
  }

  /** Um punhado por quadro. `true` se mandou alguma coisa. */
  function passar() {
    if (!fila.size && !aguaMudou && !muralhaMudou && !portoMudou) return false
    const ate = performance.now() + FOLEGO
    const d = { tirar: [], por: [], agua: null }
    const caixas = []
    if (aguaMudou) {
      d.agua = aguaDaCena(c)
      aguaMudou = false
    }
    for (const [id, item] of fila) {
      fila.delete(id)
      caixas.push(...item.caixas)
      const r = c.pega(item.tabela, id)
      if (item.tabela === 'muros') {
        muralhaMudou = true
        if (!r) {
          doMuro.delete(id)
          d.tirar.push(id)
        }
      } else if (!r) d.tirar.push(id)
      else {
        const coisas = coisasDe(c, item.tabela, r)
        if (coisas) d.por.push({ dono: id, coisas })
      }
      if (performance.now() > ate) break
    }
    if (!fila.size) {
      if (muralhaMudou) refazerMuralhas(d, caixas)
      if (portoMudou) refazerPorto(d, caixas)
    }
    mandar(d, caixas)
    return true
  }

  /** A muralha abre portão onde passa rua e para na água: refaz-se inteira, mas só vai se saiu diferente. */
  function refazerMuralhas(d, caixas) {
    muralhaMudou = false
    for (const m of c.mesa.t.muros.values()) {
      const coisas = coisasDe(c, 'muros', m)
      const texto = JSON.stringify(coisas)
      const velho = doMuro.get(m.id)
      if (velho && velho.texto === texto) continue
      doMuro.set(m.id, { texto, caixa: caixaDe('muros', m) })
      d.por.push({ dono: m.id, coisas })
      caixas.push(...(velho ? pecasMudadas(velho.texto, coisas) : [caixaDe('muros', m)]))
    }
  }

  function refazerPorto(d, caixas) {
    portoMudou = false
    const coisas = portoDaCena(c)
    const texto = JSON.stringify(coisas)
    if (texto === doPorto) return
    caixas.push(...pecasMudadas(doPorto || '[]', coisas))
    doPorto = texto
    d.por.push({ dono: 'porto', coisas })
  }
}

/** As caixas do que existe só num dos lados. */
function pecasMudadas(texto, depois) {
  const antes = new Map(JSON.parse(texto).map((o) => [JSON.stringify(o), o]))
  const caixas = []
  for (const o of depois) if (!antes.delete(JSON.stringify(o))) caixas.push(caixaDaCoisa(o))
  return [...caixas, ...[...antes.values()].map(caixaDaCoisa)]
}
const caixaDaCoisa = (o) => o.caixa || caixaDosPontos(o.linha, o.largura / 2 + 3)
