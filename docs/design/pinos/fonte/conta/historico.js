// DESFAZER: um Ctrl+Z por gesto. Mudanças seguidas com a mesma chave (escrever um nome, puxar a régua, arrastar) contam como um gesto só, até o
// gesto acabar. O que as jogadoras já fizeram não volta: aqui só passa o mapa do mestre.
const TETO = 200
export function criarHistorico(mapa) {
  let [antes, depois, chave] = [[], [], null]
  const h = {
    agora: mapa,
    fazer(novo, gesto = null) {
      if (novo === h.agora) return h.agora
      if (gesto === null || gesto !== chave) { antes.push(h.agora); if (antes.length > TETO) antes.shift() }
      chave = gesto
      depois = []
      h.agora = novo
      return novo
    },
    acabouGesto() { chave = null },
    desfazer() { chave = null; if (!antes.length) return false; depois.push(h.agora); h.agora = antes.pop(); return true },
    refazer() { chave = null; if (!depois.length) return false; antes.push(h.agora); h.agora = depois.pop(); return true },
    get podeDesfazer() { return antes.length > 0 },
    get podeRefazer() { return depois.length > 0 },
    trocar(novo) { [antes, depois, chave] = [[], [], null]; h.agora = novo },
  }
  return h
}
