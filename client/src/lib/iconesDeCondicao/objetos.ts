import { circulo, estrelaDe, gota, polar, retangulo } from './traco'
import type { IconeDoCatalogo } from './tipos'

/** A engrenagem: oito dentes largos (o dente fino some em 16 px) e o furo do eixo. */
const ENGRENAGEM = (() => {
  const pontos = Array.from({ length: 8 }, (_, dente) => {
    const meio = -90 + dente * 45
    return [polar(0, 0, 6.8, meio - 17), polar(0, 0, 9.4, meio - 9), polar(0, 0, 9.4, meio + 9), polar(0, 0, 6.8, meio + 17)]
  }).flat()
  return `${pontos.map(([x, y], indice) => `${indice === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ')} Z`
})()

/** A guarda, o cabo e o pomo da espada inteira e da quebrada: a lâmina sobe para a direita. */
const PUNHO_DA_ESPADA = ['M-6.6 -0.6 L0.6 6.6', 'M-3.6 3.6 L-6.8 6.8'] as const
const POMO_DA_ESPADA = [-8, 8, 1.9] as const

/** OBJETOS: a ampulheta e a bomba já vêm dos 24 de antes. */
export const ICONES_DE_OBJETOS = [
  {
    id: 'espada',
    nome: 'Espada',
    palavras: ['lâmina', 'arma', 'corte', 'ataque', 'espadachim', 'golpe'],
    reserva: 'xis',
    c: ['M8.8 -8.8 L8.09 -5.27 L-0.99 3.81 L-3.81 0.99 L5.27 -8.09 Z'],
    t: PUNHO_DA_ESPADA,
    p: [POMO_DA_ESPADA],
  },
  {
    id: 'espadaQuebrada',
    nome: 'Espada quebrada',
    palavras: ['arma quebrada', 'desarmado', 'derrota', 'quebrado', 'sem arma', 'partida'],
    reserva: 'xis',
    c: ['M-0.99 3.81 L4.05 -1.23 L3.3 -2.9 L2.4 -2.2 L1.23 -4.05 L-3.81 0.99 Z', 'M8.8 -8.8 L8.09 -5.27 L6.4 -5.9 L6.9 -6.9 L5.27 -8.09 Z'],
    t: PUNHO_DA_ESPADA,
    p: [POMO_DA_ESPADA],
  },
  {
    id: 'cadeado',
    nome: 'Cadeado',
    palavras: ['trancado', 'selado', 'bloqueado', 'tranca', 'fechado', 'lacrado'],
    reserva: 'rede',
    c: [retangulo(-7, -1.4, 14, 10, 2)],
    t: ['M-4.2 -1.4 V-4.6 A4.2 4.2 0 0 1 4.2 -4.6 V-1.4'],
    f: [[0, 3.4, 1.8]],
  },
  {
    id: 'sino',
    nome: 'Sino',
    palavras: ['alarme', 'aviso', 'chamado', 'despertar', 'badalo', 'alerta'],
    reserva: 'estrela',
    c: ['M-7.6 5.2 C-6.4 3.6 -6 1.4 -6 -1.6 C-6 -5.6 -3.4 -8.2 0 -8.2 C3.4 -8.2 6 -5.6 6 -1.6 C6 1.4 6.4 3.6 7.6 5.2 Z'],
    p: [[0, 8, 2.1]],
  },
  {
    id: 'mascara',
    nome: 'Máscara',
    palavras: ['disfarce', 'ilusão', 'identidade falsa', 'teatro', 'mascarado', 'anônimo'],
    reserva: 'olho',
    c: ['M-9.6 -3.2 C-6.4 -5.4 6.4 -5.4 9.6 -3.2 C9.6 1.6 7.6 4.6 4.4 4.6 C2.4 4.6 1.4 2.4 0 2.4 C-1.4 2.4 -2.4 4.6 -4.4 4.6 C-7.6 4.6 -9.6 1.6 -9.6 -3.2 Z'],
    f: [
      [-4.4, -0.4, 2.1],
      [4.4, -0.4, 2.1],
    ],
  },
  {
    id: 'chave',
    nome: 'Chave',
    palavras: ['destrancar', 'abrir', 'segredo', 'acesso', 'fechadura', 'liberado'],
    reserva: 'estrela',
    t: [circulo(-5.6, 0, 3.4), 'M-2.2 0 H8.6', 'M6.8 0 V4.2', 'M3.6 0 V3'],
  },
  {
    id: 'pocao',
    nome: 'Poção',
    palavras: ['frasco', 'elixir', 'alquimia', 'cura', 'veneno', 'beber'],
    reserva: 'gota',
    c: [circulo(0, 3, 6.2), retangulo(-2.4, -8.4, 4.8, 7, 0.8), retangulo(-3.6, -9.6, 7.2, 2.4, 1.2)],
    f: [[2.4, 1.4, 1.5]],
  },
  {
    id: 'livro',
    nome: 'Livro',
    palavras: ['grimório', 'conhecimento', 'magia', 'feitiço', 'estudo', 'tomo'],
    reserva: 'estrela',
    t: ['M0 -5.4 C-3 -7.8 -6.6 -7.8 -9.2 -6.2 V6.8 C-6.6 5.2 -3 5.2 0 7.6 C3 5.2 6.6 5.2 9.2 6.8 V-6.2 C6.6 -7.8 3 -7.8 0 -5.4 Z', 'M0 -5.4 V7.6'],
  },
  {
    id: 'vela',
    nome: 'Vela',
    palavras: ['luz fraca', 'ritual', 'tempo', 'chama pequena', 'velório', 'iluminar'],
    reserva: 'chama',
    c: [retangulo(-3, -1, 6, 10, 0.8), gota(0, -9.6, 2.4)],
  },
  {
    id: 'bolsaDeOuro',
    nome: 'Bolsa de ouro',
    palavras: ['moedas', 'dinheiro', 'saque', 'recompensa', 'riqueza', 'tesouro', 'ouro'],
    reserva: 'estrela',
    c: ['M-2.6 -5.4 L-4.8 -8.6 H4.8 L2.6 -5.4 C6.8 -3.4 9 0.6 9 3.8 C9 7.4 6 9 0 9 C-6 9 -9 7.4 -9 3.8 C-9 0.6 -6.8 -3.4 -2.6 -5.4 Z'],
  },
  {
    id: 'calice',
    nome: 'Cálice',
    palavras: ['taça', 'brinde', 'veneno', 'troféu', 'graal', 'bebida'],
    reserva: 'gota',
    c: ['M-6.6 -8.6 H6.6 C6.6 -2.4 3.6 0.8 0 0.8 C-3.6 0.8 -6.6 -2.4 -6.6 -8.6 Z'],
    t: ['M0 0.8 V7.4', 'M-5 8.6 H5'],
  },
  {
    id: 'martelo',
    nome: 'Martelo',
    palavras: ['forjar', 'esmagar', 'julgamento', 'construir', 'marreta', 'impacto'],
    reserva: 'xis',
    c: ['M9.73 -1.95 L6.05 1.73 L-1.73 -6.05 L1.95 -9.73 Z'],
    t: ['M-7.2 7.2 L4 -4'],
  },
  {
    id: 'machado',
    nome: 'Machado',
    palavras: ['corte', 'lenhador', 'guerreiro', 'machadada', 'bárbaro', 'arma'],
    reserva: 'xis',
    t: ['M-4.8 -9.4 V9.4'],
    c: ['M-4.8 -7.4 C-1 -8.6 3 -8.4 6.8 -9.4 C8.4 -5.2 8.4 -0.6 6.8 3.6 C3 2.6 -1 2.6 -4.8 1.2 Z'],
  },
  {
    id: 'arco',
    nome: 'Arco e flecha',
    palavras: ['atirar', 'distância', 'caçador', 'mira', 'arqueiro', 'disparo'],
    reserva: 'alvo',
    t: ['M-4.6 -9.2 Q7 0 -4.6 9.2', 'M-4.6 -9.2 V9.2', 'M-9.4 0 H7.4', 'M4.2 -3.2 L7.6 0 L4.2 3.2'],
  },
  {
    id: 'dado',
    nome: 'Dado',
    palavras: ['sorte', 'rolagem', 'acaso', 'aposta', 'jogo', 'aleatório'],
    reserva: 'estrela',
    t: [retangulo(-7.6, -7.6, 15.2, 15.2, 2.6)],
    p: [
      [-3.4, -3.4, 1.7],
      [0, 0, 1.7],
      [3.4, 3.4, 1.7],
    ],
  },
  { id: 'relogio', nome: 'Relógio', palavras: ['tempo', 'turno', 'atraso', 'prazo', 'adiado', 'horas'], reserva: 'alvo', t: [circulo(0, 0, 8.2), 'M0 -4.6 V0 L3.6 2.2'] },
  { id: 'engrenagem', nome: 'Engrenagem', palavras: ['mecanismo', 'máquina', 'metal', 'construto', 'peça', 'invenção'], reserva: 'estrela', c: [ENGRENAGEM], f: [[0, 0, 3.2]] },
  {
    id: 'lanca',
    nome: 'Lança',
    palavras: ['perfurar', 'alcance', 'arma', 'estocada', 'lanceiro', 'ponta'],
    reserva: 'sobe',
    t: ['M0 9.4 V-2.4'],
    c: ['M0 -9.6 L3.2 -3.6 L0 -1.6 L-3.2 -3.6 Z'],
  },
  {
    id: 'carta',
    nome: 'Carta',
    palavras: ['baralho', 'destino', 'tarô', 'mensagem', 'jogo', 'aposta'],
    reserva: 'estrela',
    t: [retangulo(-5.8, -8.6, 11.6, 17.2, 1.8)],
    c: ['M0 -4 L3.2 0 L0 4 L-3.2 0 Z'],
  },
  {
    id: 'cajado',
    nome: 'Cajado',
    palavras: ['magia', 'mago', 'bastão', 'feiticeiro', 'conjurar', 'varinha'],
    reserva: 'estrela',
    t: ['M-6.8 9.2 L3.4 -1'],
    p: [[5.6, -5.6, 3.6]],
    c: [estrelaDe(4, 2.6, 0.9, -90, -4.6, -6)],
  },
  {
    id: 'joia',
    nome: 'Joia',
    palavras: ['gema', 'diamante', 'tesouro', 'valioso', 'pedra preciosa', 'riqueza'],
    reserva: 'estrela',
    t: ['M-8.4 -2.6 L-4.6 -7.6 H4.6 L8.4 -2.6 L0 8.6 Z', 'M-8.4 -2.6 H8.4'],
  },
] as const satisfies readonly IconeDoCatalogo[]
