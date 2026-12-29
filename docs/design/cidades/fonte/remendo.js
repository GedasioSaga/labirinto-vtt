/**
 * O REMENDO: a diferença entre dois estados da cidade, do tamanho do que mudou. A conta roda no Worker e a página guarda
 * uma cópia: mandar 10.000 casas a cada gesto travaria a tela, e a casa que não mudou perderia a identidade (é por ela
 * que se sabe o que ficou no lugar).
 */
const LISTAS = ['bairros', 'ruas', 'pracas', 'muralhas', 'casas']
const idDe = (v) => (Array.isArray(v) ? v[0] : v.id)

function remendoDaLista(antes, depois) {
  if (antes === depois) return null
  const eram = new Map(antes.map((v) => [idDe(v), v]))
  const ficou = new Set(depois.map(idDe))
  const tira = antes.filter((v) => !ficou.has(idDe(v))).map(idDe)
  const ficaram = antes.length - tira.length
  // O gesto põe sempre no fim. Se a ordem mudou (outra cidade), vai a lista inteira.
  let k = 0
  for (const v of antes) if (ficou.has(idDe(v)) && idDe(depois[k++]) !== idDe(v)) return { tudo: depois }
  return { tira, troca: depois.slice(0, ficaram).filter((v) => eram.get(idDe(v)) !== v), poe: depois.slice(ficaram) }
}

function aplicarNaLista(antes, { tudo, tira, troca, poe }) {
  if (tudo) return tudo
  const sai = new Set(tira)
  const nova = new Map(troca.map((v) => [idDe(v), v]))
  return [...antes.filter((v) => !sai.has(idDe(v))).map((v) => nova.get(idDe(v)) || v), ...poe]
}

/** `null` quando nada mudou. */
export function fazerRemendo(antes, depois) {
  if (antes === depois) return null
  const remendo = { campos: {}, somem: [], listas: {} }
  for (const k of Object.keys(depois)) if (!LISTAS.includes(k) && antes[k] !== depois[k]) remendo.campos[k] = depois[k]
  for (const k of Object.keys(antes)) if (!(k in depois)) remendo.somem.push(k)
  for (const k of LISTAS) {
    const r = remendoDaLista(antes[k], depois[k])
    if (r) remendo.listas[k] = r
  }
  return remendo
}

export function aplicarRemendo(antes, remendo) {
  if (!remendo) return antes
  const novo = { ...antes, ...remendo.campos }
  for (const k of remendo.somem) delete novo[k]
  for (const [k, r] of Object.entries(remendo.listas)) novo[k] = aplicarNaLista(antes[k], r)
  return novo
}
