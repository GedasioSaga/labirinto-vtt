// O MESTRE ESCOLHE A INTENÇÃO, e o pino já nasce com forma, cor, ícone e comportamento. Tudo isso se troca depois.

export const INTENCOES = {
  algo: { nome: 'Tem algo aqui', curto: 'Algo aqui', tecla: '1', forma: 'alfinete', cor: '#d59a3a', material: 'esmalte', icone: 'exclamacao', camada: 'geral', modelo: 'placa', dica: 'O pino de sempre: ela toca e lê.' },
  pista: { nome: 'Pista', tecla: '2', forma: 'papel', cor: '#4f6f9c', material: 'esmalte', icone: 'lupa', camada: 'pistas', modelo: 'pista', dica: 'Quem lê guarda no diário.' },
  tesouro: { nome: 'Tesouro', tecla: '3', forma: 'moeda', cor: '#d59a3a', material: 'latao', icone: 'bau', camada: 'geral', modelo: 'bau', dica: 'Dá um item e some depois.' },
  perigo: { nome: 'Perigo', tecla: '4', forma: 'placa', cor: '#a94a40', material: 'madeira', icone: 'caveira', camada: 'geral', modelo: 'perigo', dica: 'Avisa assim que alguém chega perto.' },
  passagem: { nome: 'Passagem para outro lugar', curto: 'Passagem', tecla: '5', forma: 'bandeira', cor: '#4d8a93', material: 'madeira', icone: 'passagem', camada: 'geral', modelo: 'passagem', dica: 'Leva para outra cena.' },
  alguem: { nome: 'Alguém', tecla: '6', forma: 'alfinete', cor: '#7a5b93', material: 'latao', icone: 'fala', camada: 'geral', modelo: 'conversa', dica: 'Um NPC que fala por partes.' },
  loja: { nome: 'Loja', tecla: '7', forma: 'placa', cor: '#c9774a', material: 'latao', icone: 'balanca', camada: 'comercio', modelo: 'placa', dica: 'O balcão de hoje, com uma placa que se vê de longe.' },
  missao: { nome: 'Missão', tecla: '8', forma: 'lacre', cor: '#8a4a63', material: 'esmalte', icone: 'pergaminho', camada: 'pistas', modelo: 'missao', dica: 'Entra no diário e no caminho.' },
  nota: { nome: 'Só minha nota', curto: 'Minha nota', tecla: '9', forma: 'papel', cor: '#6b6f76', material: 'ferro', icone: 'pena', camada: 'segredos', modelo: null, dica: 'Nunca aparece para ninguém além de você.' },
  som: { nome: 'Som', tecla: '0', forma: 'cristal', cor: '#4d8a93', material: 'esmalte', icone: 'nota', camada: 'geral', modelo: 'som', dica: 'Toca para quem chega perto.' },
  emboscada: { nome: 'Emboscada', tecla: '-', forma: 'runa', cor: '#a94a40', material: 'pedra', icone: 'espadas', camada: 'segredos', modelo: 'armadilha', dica: 'Escondida até alguém pisar.' },
}
export const IDS_DE_INTENCAO = Object.keys(INTENCOES)
export const nomeCurto = (id) => INTENCOES[id].curto ?? INTENCOES[id].nome

export const CAMADAS = [
  { id: 'geral', nome: 'Lugares', cor: '#d59a3a' },
  { id: 'pistas', nome: 'Pistas', cor: '#6f91bd' },
  { id: 'segredos', nome: 'Segredos', cor: '#c4675b' },
  { id: 'comercio', nome: 'Comércio', cor: '#d98a5c' },
]
