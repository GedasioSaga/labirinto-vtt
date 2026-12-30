// A cara de cada vendedor, em palavras: o pintor lê daqui. Sorteada com semente, dentro do que combina com o ofício, e toda editável.
import { escolher, entre } from './sorteio.js'

export const PARTES = {
  corpo: ['magro', 'medio', 'largo'],
  rosto: ['redondo', 'quadrado', 'comprido', 'oval'],
  nariz: ['batata', 'fino', 'adunco', 'pequeno'],
  cabelo: ['careca', 'ralo', 'curto', 'cacheado', 'longo', 'coque', 'tranca', 'repicado'],
  barba: ['nenhuma', 'rala', 'bigode', 'cavanhaque', 'cheia', 'longa'],
  chapeu: ['nenhum', 'boina', 'lenco', 'turbante', 'capuz', 'gorro', 'cartola', 'palha'],
  oculos: ['nenhum', 'redondo', 'monoculo'],
  roupa: ['avental', 'tunica', 'colete', 'manto', 'casaco'],
  enfeite: ['nenhum', 'brinco', 'cicatriz', 'colar', 'cachecol'],
}
export const PELES = ['#f0cba8', '#e2b089', '#cf9468', '#b07850', '#8c5b3c', '#6d4630']
export const CABELOS = ['#4a3a34', '#6b4a33', '#93623a', '#b9854a', '#8f8a84', '#d9d2c4', '#8a4632']
export const TECIDOS = ['#7a5a44', '#8a4f48', '#5f7a63', '#4f6b8a', '#76607f', '#a8884e', '#57606a', '#b06f4c', '#5d8583', '#c9b48c']

/** O que cada ofício costuma vestir. Uma lista por parte; o sorteio tira uma de cada. */
const DO_OFICIO = {
  ferreiro: { corpo: ['largo'], rosto: ['quadrado', 'redondo'], nariz: ['batata', 'adunco'], cabelo: ['careca', 'curto', 'ralo'], barba: ['cheia', 'longa', 'bigode'], chapeu: ['nenhum', 'nenhum', 'lenco'], oculos: ['nenhum'], roupa: ['avental'], enfeite: ['cicatriz', 'brinco', 'nenhum'], corRoupa: ['#8a5247', '#57606a', '#7a5a44'], corFrente: ['#7a5638', '#5f4632'] },
  boticario: { corpo: ['medio', 'magro'], rosto: ['oval', 'comprido'], nariz: ['fino', 'pequeno'], cabelo: ['coque', 'tranca', 'longo', 'cacheado'], barba: ['nenhuma'], chapeu: ['nenhum', 'lenco'], oculos: ['redondo', 'redondo', 'nenhum'], roupa: ['tunica', 'avental'], enfeite: ['colar', 'brinco'], corRoupa: ['#5f7a63', '#6f8a6a', '#5d8583'], corFrente: ['#dfd3b8', '#cdd0b4'] },
  taverna: { corpo: ['largo', 'medio'], rosto: ['redondo'], nariz: ['batata', 'pequeno'], cabelo: ['coque', 'cacheado', 'ralo', 'curto'], barba: ['bigode', 'nenhuma', 'cheia'], chapeu: ['nenhum', 'boina'], oculos: ['nenhum'], roupa: ['avental'], enfeite: ['nenhum', 'brinco', 'cachecol'], corRoupa: ['#a8884e', '#8a4f48', '#b06f4c'], corFrente: ['#e6dabd', '#d8cba9'] },
  livraria: { corpo: ['magro'], rosto: ['comprido', 'oval'], nariz: ['fino', 'adunco'], cabelo: ['repicado', 'longo', 'ralo', 'cacheado'], barba: ['nenhuma', 'cavanhaque', 'rala'], chapeu: ['nenhum', 'gorro'], oculos: ['redondo'], roupa: ['colete', 'casaco'], enfeite: ['cachecol', 'nenhum'], corRoupa: ['#76607f', '#4f6b8a', '#7a5a44'], corFrente: ['#e4d9be'] },
  joalheiro: { corpo: ['magro', 'medio'], rosto: ['comprido', 'oval'], nariz: ['adunco', 'fino'], cabelo: ['curto', 'ralo', 'coque'], barba: ['cavanhaque', 'bigode', 'nenhuma'], chapeu: ['nenhum', 'cartola'], oculos: ['monoculo'], roupa: ['casaco', 'colete'], enfeite: ['colar', 'brinco'], corRoupa: ['#4f5f7a', '#5d4a63', '#3f5f63'], corFrente: ['#e8dfca'] },
  armazem: { corpo: ['medio', 'largo'], rosto: ['redondo', 'quadrado'], nariz: ['pequeno', 'batata'], cabelo: ['curto', 'coque', 'repicado'], barba: ['bigode', 'rala', 'nenhuma'], chapeu: ['boina', 'nenhum'], oculos: ['nenhum', 'redondo'], roupa: ['avental', 'colete'], enfeite: ['nenhum'], corRoupa: ['#c9b48c', '#5d8583', '#8f6b4e'], corFrente: ['#6f7c5c', '#7a5a44'] },
  viajante: { corpo: ['medio', 'magro'], rosto: ['oval', 'redondo'], nariz: ['adunco', 'fino', 'batata'], cabelo: ['longo', 'tranca', 'cacheado'], barba: ['longa', 'cheia', 'nenhuma'], chapeu: ['turbante', 'turbante', 'palha'], oculos: ['nenhum'], roupa: ['manto'], enfeite: ['colar', 'brinco'], corRoupa: ['#a5573f', '#5d8583', '#76607f'], corFrente: ['#d8b25f', '#e0cfa4'] },
  clandestino: { corpo: ['magro', 'medio'], rosto: ['comprido', 'oval'], nariz: ['adunco', 'fino'], cabelo: ['repicado', 'longo'], barba: ['rala', 'cavanhaque', 'nenhuma'], chapeu: ['capuz'], oculos: ['nenhum'], roupa: ['manto', 'casaco'], enfeite: ['cicatriz', 'brinco', 'cachecol'], corRoupa: ['#565266', '#4d5a5c', '#5e4c48'], corFrente: ['#7c6f5a'] },
  leilao: { corpo: ['medio', 'largo'], rosto: ['quadrado', 'comprido'], nariz: ['adunco', 'fino'], cabelo: ['curto', 'coque', 'ralo'], barba: ['bigode', 'nenhuma'], chapeu: ['cartola', 'nenhum'], oculos: ['nenhum', 'monoculo'], roupa: ['casaco'], enfeite: ['cachecol', 'colar'], corRoupa: ['#7d3b3b', '#3f4f6b', '#4f5a48'], corFrente: ['#ece2c9'] },
}

export function sortearAparencia(r, tipo) {
  const lista = DO_OFICIO[tipo]
  const cara = {}
  for (const parte of [...Object.keys(PARTES), 'corRoupa', 'corFrente']) cara[parte] = escolher(r, lista[parte])
  cara.pele = escolher(r, PELES)
  cara.corCabelo = escolher(r, CABELOS)
  cara.corChapeu = tipo === 'clandestino' ? cara.corRoupa : escolher(r, TECIDOS)
  cara.idade = Math.round(entre(r, 0.1, 0.9) * 100) / 100
  return cara
}

const NOMES = {
  ferreiro: ['Bragão', 'Mestra Forja', 'Tenaz', 'Rudo'], boticario: ['Alfazema', 'Mirra', 'Dona Raiz', 'Sálvia'], taverna: ['Caldo', 'Dona Broa', 'Barrica', 'Tia Lenha'],
  livraria: ['Índice', 'Traça', 'Vírgula', 'Página'], joalheiro: ['Quilate', 'Lapidar', 'Senhora Opala', 'Aurélio Fino'], armazem: ['Caixote', 'Zé Barbante', 'Dona Conta', 'Arroba'],
  viajante: ['Poeira', 'Damasco', 'Vento Sul', 'Açafrão'], clandestino: ['Ninguém', 'Sombra', 'Meia-Voz', 'Trinco'], leilao: ['Mestre Pavio', 'Dona Lote', 'Martelo', 'Senhor Terceira'],
}
export const nomeDoVendedor = (r, tipo) => escolher(r, NOMES[tipo])
