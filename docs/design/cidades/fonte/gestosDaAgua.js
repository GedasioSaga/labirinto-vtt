/**
 * OS GESTOS NA ÁGUA: pintar mar ou terra, pôr cais, píer, quebra-mar e farol, e contornar uma ilha nova. Mesma forma dos
 * outros gestos: entra um estado, sai `{ estado, saiu, nasceu, avisos }`.
 */
import { caixaDosPontos, comprimento, curto, dentroDoContorno, enxugar, medirLinha, retangulosSeTocam } from './contas.js'
import {
  FOLGA_DO_MURO, RUA_PADRAO, abrirEspaco, avisoDasPresas, cantosDaCasa, comARua, encherZona, estaAberta, grudar, lugarDaCasa, porBairro, porRua, semMudar, tracosDaMuralha, zonaDoGesto,
} from './cidade.js'
import { aguaEm, aguaNoPonto, campoDoEstado, molhaACasa, noNivel, passarDaMoldura, tracoDaForma } from './agua.js'
import { FEITIOS, casasDasPontes, dizerDaTravessia, linhaDaRua, linhaDoCais, linhaDoPier } from './ruas.js'

/** Com esta parte do contorno na água, o bairro novo é uma ilha nova. */
const PARTE_DE_ILHA = 0.6
const FOLGA_DA_ILHA = 5.5
/** Até onde o píer da ilha nova avança no mar. */
const PIER_DA_ILHA = 11

/** Pinta mar ou terra. Só saem as casas que a água alcança; o cais que perdeu a margem vai atrás dela. */
export function porAgua(estado, traco, { faz = 'agua', jeito = 'pincel', tamanho = 12, beira = 'praia' } = {}) {
  let p = enxugar(traco, 0.5).map(([x, y]) => [curto(x), curto(y)])
  if (p.length < 2) p = [p[0], [p[0][0] + 0.1, p[0][1]]]
  if (jeito === 'contorno') {
    const [x0, y0, x1, y1] = caixaDosPontos(p)
    if (p.length < 3 || x1 - x0 < 4 || y1 - y0 < 4) return semMudar(estado, 'O contorno ficou pequeno demais: precisa de pelo menos 4 x 4 quadrados.')
  }
  const forma = { id: estado.proximo, faz, p: passarDaMoldura(p, estado.largura, estado.altura), beira, ...(jeito === 'pincel' ? { raio: tamanho / 2 } : null) }
  return comAForma(estado, forma)
}

function comAForma(estado, forma) {
  const agua = { ...estado.agua, formas: [...estado.agua.formas, forma] }
  const linha = tracoDaForma(forma)
  const caixa = caixaDosPontos(linha, (forma.raio || forma.folga || 0) + 8)
  const comAgua = { ...estado, agua, proximo: estado.proximo + 1 }
  // No mapa ainda vazio ninguém precisa do campo: quem desenha a costa inteira traço a traço não espera por ele.
  if (!estado.casas.length && !estado.bairros.length && !estado.ruas.length) return semMudar(comAgua)
  const avisos = []
  const mudaram = []
  const seco = campoDoEstado(comAgua, false)
  const ruas = estado.ruas.flatMap((r) => {
    if (r.feitio && r.feitio !== 'cais' && aguaEm(seco, ...r.p[r.p.length - 1]) < 0.5 && aguaEm(seco, ...r.p[0]) < 0.5) {
      avisos.push(`${FEITIOS[r.feitio].nome} ficou em terra e saiu.`)
      return []
    }
    if (r.feitio !== 'cais') return [r]
    const p = linhaDoCais(seco, r.traco, r.largura)
    if (!p) {
      avisos.push('Um cais ficou sem margem e saiu.')
      return []
    }
    if (String(p) === String(r.p)) return [r]
    mudaram.push({ ...r, p })
    return [mudaram[mudaram.length - 1]]
  })
  let base = { ...comAgua, ruas }
  const campo = campoDoEstado(base)
  const saiu = []
  const presas = []
  const casas = estado.casas.filter((c) => {
    const { x, y } = lugarDaCasa(c)
    if (x < caixa[0] || y < caixa[1] || x > caixa[2] || y > caixa[3]) return true
    if (![...cantosDaCasa(c), [x, y]].some(([u, v]) => molhaACasa(campo, u, v))) return true
    if (estaAberta(c)) {
      if (aguaEm(campo, x, y) > -2) presas.push(c)
      return true
    }
    saiu.push(c)
    return false
  })
  base = { ...base, casas }
  const abrir = (linha, margem) => {
    const espaco = abrirEspaco(base, linha, margem)
    base = { ...base, casas: espaco.casas }
    saiu.push(...espaco.saiu)
    presas.push(...espaco.presas)
  }
  for (const r of mudaram) abrir(r.p, r.largura / 2 + 0.15)
  // A muralha que segue a beira foi atrás dela: abre espaço no caminho novo.
  for (const m of estado.muralhas) {
    const linhas = tracosDaMuralha(base, m)
    if (JSON.stringify(linhas) !== JSON.stringify(tracosDaMuralha(estado, m))) for (const l of linhas) abrir(l, m.largura / 2 + FOLGA_DO_MURO)
  }
  const daPonte = semAsDaPonte(base)
  base = daPonte.estado
  saiu.push(...daPonte.saiu)
  avisos.push(...avisoDasPresas('A água', presas))
  const fora = saiu.map((c) => lugarDaCasa(c).n)
  // Terra nova dentro de um bairro ganha casa; do lado do mar, nada além do que a água alcançou se mexe.
  if (forma.faz === 'agua') return { estado: base, saiu: fora, nasceu: [], avisos }
  const r = encherZona(base, zonaDoGesto(saiu, linha, (forma.raio || forma.folga || 0) + 4), caixa)
  return { estado: r.estado, saiu: fora, nasceu: r.nasceu, avisos }
}

/** A ponte com casas que mudou de lugar ou acabou de nascer tira as casas da cidade que ficaram embaixo dela. */
function semAsDaPonte(estado) {
  const pontes = casasDasPontes(estado).map((c) => cantosDaCasa(c))
  if (!pontes.length) return { estado, saiu: [] }
  const saiu = []
  const casas = estado.casas.filter((c) => {
    const { x, y } = lugarDaCasa(c)
    const P = cantosDaCasa(c)
    if (!pontes.some((o) => Math.abs(o[0][0] - x) < 16 && Math.abs(o[0][1] - y) < 16 && retangulosSeTocam(P, o, 0.1))) return true
    saiu.push(c)
    return false
  })
  return { estado: saiu.length ? { ...estado, casas } : estado, saiu }
}

/** A cor da água e a força das ondas. */
export function mudarAgua(estado, muda) {
  if (!Object.keys(muda).some((k) => estado.agua[k] !== muda[k])) return semMudar(estado)
  return { ...semMudar(estado), estado: { ...estado, agua: { ...estado.agua, ...muda } } }
}

/** Cais, píer ou quebra-mar: uma rua com feitio. */
export function porCais(estado, traco, { feitio = 'cais' } = {}) {
  const { largura, chao, nome } = FEITIOS[feitio]
  const enxuto = enxugar(traco, 0.5).map(([x, y]) => [curto(x), curto(y)])
  if (enxuto.length < 2 || medirLinha(enxuto).total < 5) return semMudar(estado, `${nome} curto demais: puxe pelo menos 5 quadrados.`)
  const rua = { id: estado.proximo, chave: estado.proximo, p: enxuto, largura, chao, feitio }
  if (feitio === 'cais') {
    const p = linhaDoCais(campoDoEstado(estado, false), enxuto, largura)
    if (!p) return semMudar(estado, 'O cais precisa ficar na margem: puxe o traço ao longo da beira da água.')
    Object.assign(rua, { p, traco: enxuto, reta: true })
  }
  if (feitio === 'pier') {
    const p = linhaDoPier(campoDoEstado(estado), enxuto)
    if (!p) return semMudar(estado, 'O píer vai da terra para o mar: comece o traço na margem e solte na água.')
    p[0] = grudar(estado, p[0])
    rua.p = p
  }
  return { ...comARua(estado, rua, [...estado.ruas, rua], estado.proximo + 1), id: rua.id }
}

/** Farol, ruína ou barco naufragado: um só, no lugar do clique. */
export function porMarco(estado, tipo, x, y) {
  const marco = { id: estado.proximo, tipo, x: curto(x), y: curto(y) }
  const { casas, saiu, presas } = abrirEspaco(estado, [[x, y], [x + 0.01, y]], 2.8)
  if (presas.length) return semMudar(estado, 'Há uma casa aberta aqui. Feche o telhado ou escolha outro lugar.')
  return { estado: { ...estado, casas, marcos: [...(estado.marcos || []), marco], proximo: estado.proximo + 1 }, saiu: saiu.map((c) => lugarDaCasa(c).n), nasceu: [], avisos: [], id: marco.id }
}

/** A rua comum, com a frase do que ela virou na água. */
export function porRuaNaAgua(estado, traco, jeito) {
  const r = porRua(estado, traco, jeito)
  if (!estado.agua || r.estado === estado) return r
  return { ...r, nota: dizerDaTravessia(r.estado, r.estado.ruas.find((v) => v.id === r.id)) }
}

/** Contornar um bairro; se quase tudo é água, nasce antes uma ilha com praia em volta e, depois das casas, um píer. */
export function porBairroOuIlha(estado, contorno, opcoes) {
  if (!estado.agua) return porBairro(estado, contorno, opcoes)
  const p = enxugar(contorno, 0.6)
  if (p.length < 3 || molhado(estado.agua, p) < PARTE_DE_ILHA) return comEspacoNaRua(porBairro(estado, contorno, opcoes))
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  if (x1 - x0 < 8 || y1 - y0 < 8) return porBairro(estado, contorno, opcoes)
  const ilha = comAForma(estado, { id: estado.proximo, faz: 'terra', p: p.map((v) => v.map(curto)), folga: FOLGA_DA_ILHA, beira: 'praia' })
  const bairro = comEspacoNaRua(porBairro(ilha.estado, contorno, opcoes))
  // Fora do mapa não cabe bairro: a terra também não fica.
  if (bairro.estado === ilha.estado) return { ...bairro, estado }
  const pier = pierDaIlha(bairro.estado, bairro.id)
  const fim = pier ? porCais(bairro.estado, pier, { feitio: 'pier' }) : bairro
  const saiu = new Set(fim.saiu)
  const nasceu = fim === bairro ? bairro.nasceu : [...bairro.nasceu.filter((n) => !saiu.has(n)), ...fim.nasceu]
  return { estado: fim.estado, saiu: ilha.saiu, nasceu, avisos: bairro.avisos, nota: `Ilha nova com ${nasceu.length} casas e um píer. Puxe uma rua até outra ilha para ligar as duas.`, id: bairro.id }
}

/** A rua que o bairro novo abriu sozinho passa por cima de um pedaço do bairro vizinho: as casas de lá saem do caminho. */
function comEspacoNaRua(r) {
  let { casas } = r.estado
  const saiu = []
  for (const rua of r.estado.ruas) {
    if (rua.bairro === undefined || rua.bairro !== r.id) continue
    const espaco = abrirEspaco({ ...r.estado, casas }, linhaDaRua(rua), rua.largura / 2)
    casas = espaco.casas
    saiu.push(...espaco.saiu.map((c) => lugarDaCasa(c).n))
  }
  return saiu.length ? { ...r, estado: { ...r.estado, casas }, saiu: [...r.saiu, ...saiu] } : r
}

/** Que parte do contorno é água. */
function molhado(agua, p) {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  const passo = Math.max(1, Math.max(x1 - x0, y1 - y0) / 24)
  let [todos, naAgua] = [0, 0]
  for (let y = y0 + passo / 2; y < y1; y += passo) {
    for (let x = x0 + passo / 2; x < x1; x += passo) {
      if (!dentroDoContorno(p, x, y)) continue
      todos += 1
      if (aguaNoPonto(agua, x, y)) naAgua += 1
    }
  }
  return todos ? naAgua / todos : 0
}

/** Da ponta da rua do bairro novo que está mais perto da margem para o mar. */
function pierDaIlha(estado, id) {
  const campo = campoDoEstado(estado)
  const pontas = estado.ruas.filter((r) => r.bairro === id && !r.beco).flatMap((r) => [r.p[0], r.p[r.p.length - 1]])
  const pe = pontas.sort((a, b) => aguaEm(campo, ...b) - aguaEm(campo, ...a))[0]
  if (!pe) return null
  const [margem, longe] = [noNivel(campo, ...pe, 0.5), noNivel(campo, ...pe, PIER_DA_ILHA - 2)]
  if (!margem) return null
  const l = comprimento(margem[0] - pe[0], margem[1] - pe[1]) || 1
  const fim = longe || [margem[0] + ((margem[0] - pe[0]) / l) * PIER_DA_ILHA, margem[1] + ((margem[1] - pe[1]) / l) * PIER_DA_ILHA]
  return [pe, margem, fim]
}

/** Troca o jeito da rua atravessar a água. */
export function mudarTravessia(estado, id, travessia) {
  const antes = estado.ruas.find((r) => r.id === id)
  if (!antes || (antes.travessia || 'auto') === travessia) return semMudar(estado)
  const rua = { ...antes, travessia }
  if (travessia === 'casas' && rua.largura > RUA_PADRAO.largura) rua.largura = RUA_PADRAO.largura
  const r = semAsDaPonte({ ...estado, ruas: estado.ruas.map((v) => (v === antes ? rua : v)) })
  return { ...semMudar(r.estado), saiu: r.saiu.map((c) => lugarDaCasa(c).n) }
}
