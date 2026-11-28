import { circulo, estrelaDe, poligono, polar, raios, retangulo } from './traco'
import type { IconeDoCatalogo } from './tipos'

/** As cinco pontas do pentagrama, ligadas de duas em duas. */
const PENTAGRAMA = (() => {
  const pontas = [0, 2, 4, 1, 3].map((indice) => polar(0, 0, 9.2, -90 + indice * 72))
  return `${pontas.map(([x, y], indice) => `${indice === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ')} Z`
})()

/** MARCAS E SINAIS: o olho, o alvo, a estrela, o xis, a caveira, a lua e as duas setas já vêm dos 24 de antes. */
export const ICONES_DE_MARCAS = [
  {
    id: 'coroa',
    nome: 'Coroa',
    palavras: ['rei', 'rainha', 'líder', 'nobre', 'comando', 'realeza'],
    reserva: 'estrela',
    c: ['M-9.2 3.6 V-6.6 L-4.6 -1.6 L0 -8.6 L4.6 -1.6 L9.2 -6.6 V3.6 Z', 'M-9.2 5.4 H9.2 V8 H-9.2 Z'],
  },
  { id: 'sol', nome: 'Sol', palavras: ['dia', 'calor', 'radiante', 'solar', 'luz', 'verão'], reserva: 'estrela', c: [circulo(0, 0, 3.2)], t: [raios(8, 7, 9.8)] },
  {
    id: 'marcaDeCaca',
    nome: 'Marca de caça',
    palavras: ['garras', 'arranhão', 'caçado', 'presa marcada', 'rastreado', 'marcado'],
    reserva: 'xis',
    t: ['M4.42 -7.37 L-4.42 7.37', 'M-1.92 -8.85 L-8.7 2.47', 'M8.7 -2.47 L1.92 8.85'],
  },
  {
    id: 'alerta',
    nome: 'Alerta',
    palavras: ['exclamação', 'atenção', 'perigo', 'importante', 'aviso', 'cuidado'],
    reserva: 'estrela',
    c: ['M-2.4 -8.6 H2.4 L1.4 2.6 H-1.4 Z'],
    p: [[0, 7, 2.2]],
  },
  {
    id: 'duvida',
    nome: 'Dúvida',
    palavras: ['interrogação', 'pergunta', 'confuso', 'mistério', 'desconhecido', 'incerto'],
    reserva: 'olho',
    t: ['M-4.8 -4.2 C-4.8 -7.4 -2.4 -9 0.2 -9 C3 -9 5 -7.2 5 -4.6 C5 -1.6 1 -0.8 0.2 2.8'],
    p: [[0.2, 7.6, 2.1]],
  },
  { id: 'menos', nome: 'Menos', palavras: ['penalidade', 'redução', 'negativo', 'subtrair', 'perda', 'diminuir'], reserva: 'desce', t: ['M-7.6 0 H7.6'] },
  { id: 'certo', nome: 'Certo', palavras: ['concluído', 'sucesso', 'aprovado', 'ok', 'feito', 'confirmado'], reserva: 'estrela', t: ['M-8 0.6 L-2.8 5.8 L8 -5.6'] },
  { id: 'proibido', nome: 'Proibido', palavras: ['bloqueado', 'não pode', 'negado', 'impedido', 'vetado', 'banido'], reserva: 'xis', t: [circulo(0, 0, 7.8), 'M-5.5 -5.5 L5.5 5.5'] },
  {
    id: 'perigo',
    nome: 'Perigo',
    palavras: ['aviso', 'risco', 'cuidado', 'triângulo', 'ameaça', 'atenção'],
    reserva: 'xis',
    t: ['M0 -8.6 L9.2 7.4 H-9.2 Z', 'M0 -3.4 V0.4'],
    p: [[0, 3.6, 1.4]],
  },
  {
    id: 'infinito',
    nome: 'Infinito',
    palavras: ['eterno', 'sem fim', 'permanente', 'ilimitado', 'para sempre', 'sem prazo'],
    reserva: 'estrela',
    t: ['M0 0 C-2.6 -4.6 -9.2 -4.6 -9.2 0 C-9.2 4.6 -2.6 4.6 0 0 C2.6 -4.6 9.2 -4.6 9.2 0 C9.2 4.6 2.6 4.6 0 0 Z'],
  },
  { id: 'runa', nome: 'Runa', palavras: ['rúnico', 'magia antiga', 'inscrição', 'glifo', 'símbolo', 'encantamento'], reserva: 'estrela', t: ['M0 -9.4 V9.4', 'M0 -1.6 L-6.6 -8.2', 'M0 -1.6 L6.6 -8.2'] },
  { id: 'seloArcano', nome: 'Selo arcano', palavras: ['sigilo', 'círculo mágico', 'feitiço', 'ritual', 'arcano', 'magia'], reserva: 'alvo', t: [circulo(0, 0, 8.6)], c: ['M0 -5 L4.33 2.5 H-4.33 Z'] },
  { id: 'pentagrama', nome: 'Pentagrama', palavras: ['estrela de cinco pontas', 'ritual', 'oculto', 'invocação', 'demônio', 'magia'], reserva: 'estrela', t: [PENTAGRAMA] },
  {
    id: 'bandeira',
    nome: 'Bandeira',
    palavras: ['capturar', 'objetivo', 'marco', 'território', 'equipe', 'conquista'],
    reserva: 'alvo',
    t: ['M-6.4 9.4 V-9'],
    c: ['M-6.4 -9 H7.8 L4.6 -4.8 L7.8 -0.6 H-6.4 Z'],
  },
  { id: 'losango', nome: 'Losango', palavras: ['diamante', 'forma', 'marcador', 'equipe', 'sinal', 'ouros'], reserva: 'estrela', c: ['M0 -9.4 L7.4 0 L0 9.4 L-7.4 0 Z'] },
  { id: 'triangulo', nome: 'Triângulo', palavras: ['forma', 'marcador', 'equipe', 'sinal', 'delta', 'pirâmide'], reserva: 'sobe', c: ['M0 -8.6 L9.2 7.4 H-9.2 Z'] },
  { id: 'quadrado', nome: 'Quadrado', palavras: ['forma', 'marcador', 'equipe', 'sinal', 'bloco', 'caixa'], reserva: 'rede', c: [retangulo(-7.4, -7.4, 14.8, 14.8, 1.6)] },
  { id: 'hexagono', nome: 'Hexágono', palavras: ['forma', 'marcador', 'equipe', 'sinal', 'favo', 'colmeia'], reserva: 'escudo', c: [poligono(6, 8.8)] },
  { id: 'anel', nome: 'Anel', palavras: ['círculo', 'aro', 'marcador', 'ciclo', 'volta', 'vazio'], reserva: 'alvo', t: [circulo(0, 0, 7.4)] },
  { id: 'selo', nome: 'Selo', palavras: ['lacre', 'medalha', 'insígnia', 'marcado', 'carimbo', 'emblema'], reserva: 'alvo', c: [estrelaDe(14, 9.4, 8.2)], f: [[0, 0, 3.6]] },
] as const satisfies readonly IconeDoCatalogo[]
