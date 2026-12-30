// O ACERVO DE MENTIRA: umas sessenta coisas em pastas, de origens bem diferentes, para experimentar a vitrine. No programa, o lugar disto é
// o Acervo de verdade do mestre. A busca é a mesma ideia de lá: cada palavra pode estar no nome, na categoria, na descrição ou na pasta.
import { CATEGORIAS, coisaDe } from './catalogo.js'

const PASTAS = [
  ['armas', 'Armas'], ['lamina', 'De lâmina', 'armas'], ['longe', 'De longe', 'armas'], ['protecao', 'Roupas e proteção'], ['pocoes', 'Poções e ervas'], ['comida', 'Comida e bebida'],
  ['livros', 'Livros e mapas'], ['tesouros', 'Tesouros'], ['joias', 'Joias', 'tesouros'], ['reliquias', 'Relíquias', 'tesouros'], ['estrada', 'Para a estrada'], ['soltas', 'Sem pasta'],
]
/** As que já vêm desenhadas. */
const DESENHADAS = {
  lamina: ['espadaCurta', 'espadaLonga', 'adaga', 'machado'], protecao: ['escudo', 'elmo', 'couraca', 'capuz'], pocoes: ['pocaoVermelha', 'pocaoAzul', 'antidoto', 'unguento', 'ervaSeca', 'cogumelo'], comida: ['queijo', 'pao', 'torta', 'vinho', 'cha'],
  livros: ['livroVerde', 'livroAzul', 'mapaVelho', 'pergaminho'], joias: ['anelPrata', 'colar', 'rubi', 'relogio'], reliquias: ['corvo', 'coroa'], estrada: ['corda', 'lampiao', 'mochilaCouro', 'bussola', 'luneta', 'manta'],
}
/** As que chegam com imagem de fora, cada uma de um tipo, e as que não têm imagem nenhuma: [id, pasta, nome, categoria, preço, texto, imagem?]. */
const DE_FORA = [
  ['faca', 'lamina', 'Faca de trinchar', 'arma', 40, 'Cabo de osso, fio de barbeiro.'],
  ['sabre', 'lamina', 'Sabre curvo', 'arma', 150, 'Leve, feito para quem luta montado.'],
  ['lanca', 'longe', 'Lança de caça', 'arma', 90, 'Dois braços de comprimento, ponta larga.'],
  ['bomba', 'longe', 'Bomba de fumaça', 'arma', 55, 'Cobre uma sala inteira por meio minuto.'],
  ['municao', 'longe', 'Munição simples', 'arma', 6, 'Um punhado, sem luxo.', null],
  ['manto', 'protecao', 'Manto da noite', 'tecido', 120, 'Some na primeira sombra.'],
  ['espumante', 'pocoes', 'Poção espumante', 'remedio', 45, 'Faz cócegas antes de curar.'],
  ['vento', 'pocoes', 'Frasco de vento', 'remedio', 110, 'Abra só ao ar livre.'],
  ['racao', 'comida', 'Ração de viagem', 'comida', 5, 'Dura um mês. O gosto também.', null],
  ['moinho', 'livros', 'Planta do moinho', 'papel', 70, 'Mostra uma sala que ninguém usa.'],
  ['engrenagem', 'livros', 'Esboço de engrenagem', 'papel', 30, 'Alguém desistiu no meio da conta.'],
  ['costa', 'livros', 'Mapa da costa', 'papel', 95, 'As pedras estão marcadas a mão.'],
  ['pluma', 'livros', 'Pluma de garça', 'papel', 8, 'Escreve fino e não arranha.'],
  ['moeda', 'joias', 'Moeda antiga', 'joia', 60, 'O nome do rei foi raspado.'],
  ['medalha', 'joias', 'Medalha da guarda', 'joia', 80, 'Abre portão, se ninguém conferir.'],
  ['vitral', 'reliquias', 'Vitral do farol', 'curiosidade', 210, 'Veio de uma janela que não existe mais.'],
  ['faixa', 'reliquias', 'Faixa bordada', 'tecido', 130, 'Conta uma procissão inteira.'],
  ['caixa', 'reliquias', 'Caixa lacrada', 'segredo', 300, 'Algo se mexe lá dentro.'],
  ['nevoa', 'reliquias', 'Esfera de névoa', 'curiosidade', 260, 'A névoa vira para quem olha.'],
  ['mesa', 'estrada', 'Lampião de mesa', 'ferramenta', 35, 'Acende com um giro da chave.'],
  ['chave', 'soltas', 'Chave dourada', 'casa', 25, 'Não se sabe de onde.'],
  ['xicara', 'soltas', 'Xícara de porcelana', 'casa', 22, 'Fina a ponto de deixar passar a luz.'],
  ['lua', 'soltas', 'Carta da lua', 'curiosidade', 15, 'Falta o resto do baralho.'],
  ['sabonete', 'soltas', 'Sabonete de mel', 'casa', 5, 'Cheira a domingo.'],
  ['recomendacao', 'soltas', 'Carta de recomendação', 'papel', 18, 'Assinada, selada e bastante vaga.', null],
  ['favor', 'soltas', 'Um favor do capitão', 'segredo', 200, 'Vale uma vez, e só com ele vivo.', null],
]

export function acervoDeExemplo() {
  const itens = [
    ...Object.entries(DESENHADAS).flatMap(([pasta, ids]) => ids.map((id) => ({ ...coisaDe(id), pasta }))),
    ...DE_FORA.map(([id, pasta, nome, tipo, valor, texto, imagem = `prova:${id}`]) => ({ id, pasta, nome, tipo, valor, texto, imagem })),
  ]
  return { pastas: PASTAS.map(([id, nome, pai = null]) => ({ id, nome, pai })), itens }
}

/** O nome da pasta com as de cima, como "Armas › De longe". */
export function caminhoDe(acervo, id) {
  const pasta = acervo.pastas.find((p) => p.id === id)
  return pasta ? `${pasta.pai ? `${caminhoDe(acervo, pasta.pai)} › ` : ''}${pasta.nome}` : ''
}
/** As coisas de uma pasta e das que estão dentro dela, na ordem do Acervo. */
export function daPasta(acervo, id) {
  const dentro = new Set([id])
  for (const p of acervo.pastas) if (p.pai && dentro.has(p.pai)) dentro.add(p.id)
  return acervo.pastas.filter((p) => dentro.has(p.id)).flatMap((p) => acervo.itens.filter((i) => i.pasta === p.id))
}

const semAcento = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '')
/** O que combina com o texto. Quem começa pelo que foi digitado vem primeiro: é o que o Enter pega. */
export function buscar(acervo, texto) {
  const palavras = semAcento(texto).split(' ').filter(Boolean)
  if (palavras.length === 0) return []
  const nota = (i) => {
    const nome = semAcento(i.nome)
    const tudo = `${nome} ${semAcento(CATEGORIAS[i.tipo] ?? '')} ${semAcento(i.texto ?? '')} ${semAcento(caminhoDe(acervo, i.pasta))}`
    if (!palavras.every((p) => tudo.includes(p))) return 0
    return nome.startsWith(palavras[0]) ? 4 : nome.split(' ').some((x) => x.startsWith(palavras[0])) ? 3 : nome.includes(palavras[0]) ? 2 : 1
  }
  return acervo.itens.map((i) => [nota(i), i]).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).map(([, i]) => i)
}

/** "sabre_do_porto-final (2).png" vira "Sabre do porto final": um começo de nome, que ele troca se quiser. */
export function nomeDoArquivo(arquivo) {
  const limpo = arquivo.replace(/[.][a-z0-9]+$/i, '').replace(/[(][0-9]+[)]/g, '').replace(/[_-]+/g, ' ').replace(/ +/g, ' ').trim().slice(0, 40)
  return limpo === '' ? 'Coisa nova' : limpo[0].toUpperCase() + limpo.slice(1)
}
/** Uma coisa nova no Acervo, a partir de uma imagem solta na loja. */
export const deImagem = (id, imagem, arquivo) => ({ id, pasta: 'soltas', nome: nomeDoArquivo(arquivo), tipo: 'curiosidade', valor: 10, texto: '', imagem })
