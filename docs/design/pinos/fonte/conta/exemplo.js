// O MUNDO DE EXEMPLO: três cenas já com pinos, para mexer sem começar do zero, e o gerador de mesa cheia (300 pinos), sempre igual pela semente.
import { CENAS, IDS_DE_CENA } from './cenas.js'
import { IDS_DE_INTENCAO, INTENCOES } from './intencoes.js'
import { cravar, criarMapa, ligarNaTrilha, mudar, mudarTrilha, novaTrilha } from './mapa.js'
import { novaRegra, novoFazer, novoQuando } from './regras.js'
import { entre, escolher, misturar, sorteio } from '../../../vendedor/fonte/conta/sorteio.js'

export const PESSOAS = {
  azul: { nome: 'Azul', cor: '#5d86bd', tem: ['Percepção'] },
  verde: { nome: 'Verde', cor: '#5f9a63', tem: ['Chave de ferro'] },
  roxa: { nome: 'Roxa', cor: '#9a6bb5', tem: ['Magia'] },
}
export function jogoNovo(cena = 'vila') {
  const [x, y] = CENAS[cena].entrada
  const pessoas = Object.fromEntries(Object.entries(PESSOAS).map(([id, p], i) => [id, { ...p, tem: [...p.tem], cena, x: x - 1.4 + i * 1.4, y: y + (i % 2) * 0.7 }]))
  return { pessoas, achados: {}, vistos: {}, usados: {}, abertos: {}, disparos: {}, diario: {}, resolvidos: {}, notas: {}, portas: {}, areas: {}, minutos: 0 }
}

const faz = (tipo, resto) => ({ ...novoFazer(tipo), ...resto })
const PINOS = [
  ['quadro', 'missao', 'vila', 16.4, 10.4, { nome: 'Quadro de avisos', texto: 'Procura-se quem encontre o sino da torre. Ele sumiu na noite da feira e ninguém ouviu nada.\n\nPaga-se em prata. Falar na praça.' }],
  ['estatua', 'algo', 'vila', 10.6, 11.2, { nome: 'A estátua sem rosto', texto: 'O rosto foi raspado há pouco tempo. Ainda há pó de pedra no chão.', nomeMeu: 'O rosto é o do dono do salão' }],
  ['pegadas', 'pista', 'vila', 6.9, 14.9, { nome: 'Pegadas fundas', texto: 'Alguém passou por aqui carregando peso. As marcas vão para o lado da ponte.' }],
  ['bolsa', 'tesouro', 'vila', 5.7, 16.4, { nome: 'Bolsa no espantalho', texto: 'Dentro da palha há uma bolsa de couro.', escondido: true, acharA: 2 }],
  ['temperos', 'loja', 'vila', 24.1, 15.9, { nome: 'Barraca de temperos', texto: 'Canela, sal grosso e uma erva que ninguém explica para que serve.' }],
  ['carroceira', 'alguem', 'vila', 28.4, 14.9, { nome: 'A dona da carroça', texto: '“Se vai para a caverna, leve luz. A minha apagou na entrada.”\n\n“O sino? Ouvi uma coisa pesada rolando, lá pelo poço.”' }],
  ['poco', 'pista', 'vila', 33.2, 17, { nome: 'O poço seco', texto: 'No fundo brilha um pedaço de bronze.' }],
  ['fogueira', 'som', 'vila', 34, 10.1, { nome: 'Fogueira', regras: [{ ...novaRegra('perto', [faz('som', { som: 'sussurro' })]), quando: { ...novoQuando('perto'), casas: 4 } }], nomeNoMapa: false }],
  ['ponte', 'perigo', 'vila', 36.2, 14.6, { nome: 'Ponte podre', texto: 'Uma pessoa por vez. A madeira do meio está solta.' }],
  ['tocaia', 'emboscada', 'vila', 38.6, 12.4, { nome: 'Vultos na mata', texto: 'Três vultos saem do mato, um de cada lado.', nomeMeu: '3 bandidos, um com arco' }],
  ['ferreiro', 'nota', 'vila', 14.9, 7.9, { nome: 'O ferreiro mente sobre a chave', texto: 'Ele fez uma cópia. Só conta se perguntarem pela segunda chave.' }],
  ['trilha', 'passagem', 'vila', 21.8, 22.6, { nome: 'Trilha da caverna' }],
  ['porta', 'passagem', 'vila', 26, 8.2, { nome: 'O salão', regras: [novaRegra('clicar', [faz('som', { som: 'porta' }), faz('cena', { cena: 'salao' })])] }],
  ['volta', 'passagem', 'caverna', 1.9, 18.7, { nome: 'Para a vila', regras: [novaRegra('clicar', [faz('cena', { cena: 'vila' })])] }],
  ['acampamento', 'pista', 'caverna', 6.6, 17.2, { nome: 'Acampamento apagado', texto: 'As brasas ainda estão mornas. Quem dormiu aqui saiu depressa.' }],
  ['oca', 'algo', 'caverna', 8.6, 14.3, { nome: 'Parede oca', texto: 'A pedra soa vazia. Um empurrão, e ela gira.', icone: 'mao', cor: '#6b6f76', material: 'pedra', camada: 'segredos', escondido: true, acharA: 2, regras: [novaRegra('clicar', [faz('som', { som: 'porta' }), faz('area', { area: 'camara' }), faz('cartao')], { uma: true, paraTodos: true })] }],
  ['altar', 'algo', 'caverna', 8, 5.2, { nome: 'O altar redondo', texto: 'Um sussurro pergunta o seu nome.\n\nSe responder, o altar esquenta.', forma: 'runa', cor: '#7a5b93', material: 'pedra', icone: 'altar', camada: 'segredos', regras: [novaRegra('clicar', [faz('som', { som: 'sussurro' }), faz('texto')])] }],
  ['lago', 'perigo', 'caverna', 20.2, 15.6, { nome: 'A água escura', texto: 'Alguma coisa passou por baixo da ponte.' }],
  ['ferro', 'tesouro', 'caverna', 33.2, 5.2, { nome: 'O baú de ferro', texto: 'A tampa range. Está cheio até a borda.', tranca: { tipo: 'item', valor: 'Chave de ferro' }, regras: [novaRegra('clicar', [faz('cartao'), faz('som', { som: 'moeda' }), faz('item', { item: 'Cálice de prata' })], { uma: true })] }],
  ['sino', 'missao', 'caverna', 32.6, 18.4, { nome: 'O sino rachado', texto: 'É ele. Tem uma rachadura de cima a baixo e pesa como dois homens.', icone: 'sino', regras: [novaRegra('clicar', [faz('som', { som: 'sino' }), faz('cartao'), faz('diario')])] }],
  ['trono', 'algo', 'salao', 20, 7, { nome: 'O trono vazio', texto: 'O braço esquerdo está gasto. Alguém aperta sempre o mesmo lugar.', icone: 'coroa' }],
  ['carta', 'pista', 'salao', 5.8, 8.2, { nome: 'Carta dobrada', texto: '“Leve o sino antes do amanhecer.”\n\n“Se perguntarem, diga que foi o vento.”', icone: 'carta', regras: [novaRegra('clicar', [faz('texto'), faz('diario')])] }],
  ['laje', 'algo', 'salao', 21.6, 17.4, { nome: 'Laje solta', texto: 'Há uma escada embaixo.', forma: 'runa', icone: 'escada', cor: '#8a6a4a', material: 'pedra', camada: 'segredos', quem: { modo: 'tem', pessoas: [], tem: 'Percepção' }, regras: [novaRegra('clicar', [faz('som', { som: 'porta' }), faz('porta', { porta: 'cripta' }), faz('area', { area: 'cripta' }), faz('cartao')], { uma: true, paraTodos: true })] }],
  ['cripta', 'tesouro', 'salao', 20, 23.2, { nome: 'O baú da cripta', texto: 'Quatro letras na fechadura.', tranca: { tipo: 'senha', valor: 'sino' } }],
  ['saida', 'passagem', 'salao', 18.4, 18.8, { nome: 'Para a vila', regras: [novaRegra('clicar', [faz('som', { som: 'porta' }), faz('cena', { cena: 'vila' })])] }],
  ['capela', 'alguem', 'salao', 33.4, 7.4, { nome: 'Alguém reza baixo', texto: '“O sino chamava os mortos. Por isso o tiraram.”' }],
]
/** O mundo do começo. `imagens`: as fotos de prova que a página traz, pelo nome do pino. */
export function mundoDeExemplo(semente = 7, imagens = {}) {
  let mapa = criarMapa()
  const id = {}
  for (const [chave, qual, cena, x, y, extra] of PINOS) { const r = cravar(mapa, qual, cena, x, y, { ...extra, imagem: imagens[chave] ?? null }); mapa = r.mapa; id[chave] = r.id }
  mapa = mudar(mapa, [id.poco], { regras: [novaRegra('clicar', [faz('cartao'), faz('diario'), faz('aviso')])] })
  const t = novaTrilha(mapa, 'O sumiço do sino')
  mapa = mudarTrilha(t.mapa, t.id, { mostrar: 'fio' })
  for (const k of ['quadro', 'pegadas', 'poco', 'acampamento', 'sino']) mapa = ligarNaTrilha(mapa, t.id, id[k])
  mapa = { ...mapa, favoritos: ['pista', 'perigo', 'alguem'], ultimo: null }
  const jogo = jogoNovo()
  jogo.vistos = { [id.quadro]: ['azul', 'verde'], [id.estatua]: ['azul'], [id.temperos]: ['azul', 'verde', 'roxa'] }
  jogo.diario = { azul: [id.quadro], verde: [id.quadro] }
  return { semente, mapa, jogo }
}

const COISAS = ['Marca', 'Rastro', 'Carta', 'Baú', 'Poço', 'Ninho', 'Estátua', 'Janela', 'Degrau', 'Barril', 'Fenda', 'Raiz', 'Lanterna', 'Porta', 'Mesa', 'Ossada', 'Placa', 'Concha', 'Corrente', 'Vaso']
const DE_QUE = ['de cinza', 'do velho', 'de sal', 'da curva', 'sem dono', 'de cobre', 'do meio', 'quebrada', 'da lua', 'de vidro', 'do norte', 'molhada', 'de cera', 'do guarda', 'de barro', 'do porão']
/** Enche a cena até `total` pinos. Nomes sem repetir: o par muda a cada volta e o número entra quando os pares acabam. */
export function encher(mundo, cena, total, semente = 41) {
  const r = sorteio(misturar(semente, cena, total))
  let { mapa } = mundo
  const ja = mapa.ordem.filter((i) => mapa.pinos[i].cena === cena).length
  const pares = COISAS.length * DE_QUE.length
  for (let i = ja; i < total; i++) {
    const qual = escolher(r, IDS_DE_INTENCAO)
    const k = (i * 7) % pares
    const nome = `${COISAS[k % COISAS.length]} ${DE_QUE[Math.floor(k / COISAS.length)]}${i >= pares ? ` ${i}` : ''}`
    mapa = cravar(mapa, qual, cena, entre(r, 1, 39), entre(r, 1.6, 24), { nome, texto: `${INTENCOES[qual].nome}: ${nome.toLowerCase()}.` }).mapa
  }
  return { ...mundo, mapa: { ...mapa, ultimo: mundo.mapa.ultimo } }
}
export const cenaSeguinte = (cena) => IDS_DE_CENA[(IDS_DE_CENA.indexOf(cena) + 1) % IDS_DE_CENA.length]
