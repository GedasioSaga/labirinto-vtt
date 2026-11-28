import { arcoDe, circulo, gota, raios } from './traco'
import type { IconeDoCatalogo } from './tipos'

/** As nuvens do céu fechado (a da Tempestade e a da Chuva): baixa, para o raio e a chuva caberem embaixo. */
const NUVEM_BAIXA = 'M-5.6 0.6 A3.2 3.2 0 0 1 -6.2 -5.4 A4.8 4.8 0 0 1 3 -6.4 A3.8 3.8 0 0 1 5.8 0.6 Z'

/** ELEMENTOS: fogo, gelo, raio e água já vêm dos 24 de antes (`chama`, `floco`, `raio`, `gota`). */
export const ICONES_DE_ELEMENTOS = [
  {
    id: 'fogueira',
    nome: 'Fogueira',
    palavras: ['fogo', 'acampamento', 'calor', 'queimar', 'brasa', 'chamas'],
    reserva: 'chama',
    c: ['M0.6 -9.6 C3 -6.4 5.6 -4.6 5.6 -1.6 A5.6 4.1 0 0 1 -5.6 -1.6 C-5.6 -3.6 -4.2 -5 -3.2 -6.6 C-2.6 -4.6 -1.6 -4 -1 -4.2 C-1.2 -6.6 -0.4 -8.2 0.6 -9.6 Z'],
    t: ['M-8 9.2 L8 6', 'M-8 6 L8 9.2'],
  },
  {
    id: 'terra',
    nome: 'Terra',
    palavras: ['montanha', 'rocha', 'chão', 'solo', 'pedra', 'terremoto'],
    reserva: 'estrela',
    c: ['M-9.6 7.4 L-3.6 -3.4 L-0.6 1.6 L3.6 -7.2 L9.6 7.4 Z'],
  },
  {
    id: 'vento',
    nome: 'Vento',
    palavras: ['ar', 'sopro', 'rajada', 'brisa', 'ventania', 'empurrão'],
    reserva: 'estrela',
    t: ['M-9 -3.6 H3.4 A3 3 0 1 0 0.4 -6.6', 'M-9 2.4 H6 A3 3 0 1 1 3 5.4', 'M-9 8 H-1.4'],
  },
  {
    id: 'luz',
    nome: 'Luz',
    palavras: ['brilho', 'claridade', 'sagrado', 'cintilar', 'ofuscado', 'radiante'],
    reserva: 'estrela',
    t: [raios(4, 3.6, 9.4), raios(4, 3.6, 6.8, -45)],
  },
  {
    id: 'trevas',
    nome: 'Trevas',
    palavras: ['escuridão', 'sombra', 'noite', 'maldição', 'penumbra', 'sombrio'],
    reserva: 'estrela',
    c: ['M0 -8 A8 8 0 0 0 0 8 Z'],
    t: [circulo(0, 0, 8)],
  },
  {
    id: 'bolhas',
    nome: 'Bolhas',
    palavras: ['veneno', 'tóxico', 'fervendo', 'espuma', 'ácido', 'envenenado'],
    reserva: 'gota',
    t: [circulo(-3.2, 2.8, 4.6), circulo(5.2, -5.2, 3)],
    p: [[5.6, 6.2, 1.9]],
  },
  {
    id: 'acido',
    nome: 'Ácido',
    palavras: ['gosma', 'derreter', 'corrosivo', 'lodo', 'corroendo', 'meleca'],
    reserva: 'gota',
    // O frasco de laboratório borbulhando: a gosma escorrendo da barra virava o Gelo em 16 px.
    c: ['M-2.4 -9.2 H2.4 V-3.4 L8.4 6.2 Q9.6 8.6 7 8.6 H-7 Q-9.6 8.6 -8.4 6.2 L-2.4 -3.4 Z'],
    f: [
      [-2, 4.6, 1.7],
      [2.2, 1.4, 1.4],
    ],
  },
  {
    id: 'sangue',
    nome: 'Sangue',
    palavras: ['sangrando', 'sangramento', 'hemorragia', 'ferida', 'corte', 'gotas'],
    reserva: 'gota',
    c: [gota(-2.6, -9.4, 4.6), gota(5.2, 0.8, 2.7)],
  },
  {
    id: 'magma',
    nome: 'Magma',
    palavras: ['lava', 'vulcão', 'erupção', 'calor', 'fogo', 'derretido'],
    reserva: 'chama',
    c: ['M-9.6 9 L-3.8 -1.4 H3.8 L9.6 9 Z'],
    p: [
      [0, -5.2, 2.1],
      [-4.8, -7.8, 1.7],
      [4.8, -7.8, 1.7],
    ],
  },
  {
    id: 'cristal',
    nome: 'Cristal',
    palavras: ['gema', 'mana', 'quartzo', 'cristalizado', 'magia', 'mineral'],
    reserva: 'estrela',
    c: ['M0 -9.6 L3 -6 V8.6 H-3 V-6 Z', 'M-7.5 -3.6 L-5.3 -1 V8.6 H-9.7 V-1 Z', 'M7.5 -3.6 L9.7 -1 V8.6 H5.3 V-1 Z'],
  },
  {
    id: 'metal',
    nome: 'Metal',
    palavras: ['ferro', 'aço', 'forja', 'bigorna', 'ferreiro', 'blindado'],
    reserva: 'escudo',
    c: ['M-9.6 -6.4 H6 C6 -3.4 7.8 -2.4 9.6 -2.4 V-0.8 C6.4 -0.8 4.4 0.4 3.8 2.6 V4.6 H6.2 V7.8 H-6.2 V4.6 H-3.8 V2.6 C-4.2 0 -6.2 -1.2 -9.6 -2.6 Z'],
  },
  {
    id: 'ima',
    nome: 'Ímã',
    palavras: ['magnetismo', 'magnético', 'atrair', 'puxar', 'metal', 'atração'],
    reserva: 'raio',
    c: ['M-8.4 -8.6 V-0.4 A8.4 8.4 0 0 0 8.4 -0.4 V-8.6 H3.8 V-0.4 A3.8 3.8 0 0 1 -3.8 -0.4 V-8.6 Z'],
  },
  {
    id: 'nuvem',
    nome: 'Nuvem',
    palavras: ['céu', 'névoa', 'neblina', 'fumaça', 'nublado', 'vapor'],
    reserva: 'gota',
    c: ['M-5.6 6.8 A3.9 3.9 0 0 1 -6.4 -0.9 A5.6 5.6 0 0 1 4.4 -2.1 A4.5 4.5 0 0 1 6 6.8 Z'],
  },
  {
    id: 'tempestade',
    nome: 'Tempestade',
    palavras: ['trovão', 'raio', 'temporal', 'tormenta', 'eletricidade', 'chuva'],
    reserva: 'raio',
    c: [NUVEM_BAIXA, 'M1.2 2.2 L-3.2 6.6 H-0.2 L-1.8 10 L3.6 5 H0.6 L2.8 2.2 Z'],
  },
  {
    id: 'chuva',
    nome: 'Chuva',
    palavras: ['água', 'molhado', 'encharcado', 'garoa', 'tempestade', 'chover'],
    reserva: 'gota',
    c: [NUVEM_BAIXA],
    t: ['M-4.4 4.2 L-5.8 8.6', 'M1.4 4.2 L0 8.6', 'M7.2 4.2 L5.8 8.6'],
  },
  {
    id: 'tornado',
    nome: 'Tornado',
    palavras: ['furacão', 'redemoinho', 'ciclone', 'vento', 'girando', 'arrastado'],
    reserva: 'estrela',
    t: ['M-9 -7.6 H9', 'M-6.2 -1.6 H6.6', 'M-2.4 4.4 H3.4'],
    p: [[1.6, 8.8, 1.6]],
  },
  {
    id: 'gelo',
    nome: 'Gelo',
    palavras: ['estalactite', 'frio', 'congelar', 'geada', 'pingente', 'gélido'],
    reserva: 'floco',
    c: ['M-9.6 -9 H9.6 V-5.4 L7 2.8 L4.4 -5.4 H3.2 L0 9.4 L-3.2 -5.4 H-4.4 L-7 2.8 L-9.6 -5.4 Z'],
  },
  {
    id: 'som',
    nome: 'Som',
    palavras: ['barulho', 'onda sonora', 'grito', 'eco', 'sônico', 'estrondo', 'ensurdecedor'],
    reserva: 'estrela',
    p: [[-5, 0, 2.3]],
    t: [arcoDe(-5, 0, 5.6, -48, 48), arcoDe(-5, 0, 11, -40, 40)],
  },
  {
    id: 'meteoro',
    nome: 'Meteoro',
    palavras: ['bola de fogo', 'cometa', 'queda', 'impacto', 'estrela cadente', 'fogo'],
    reserva: 'chama',
    p: [[-3.6, 3.6, 4.8]],
    t: ['M1 -1 L7.8 -7.8', 'M-3.4 -4 L0.8 -8.2', 'M4 3.4 L8.2 -0.8'],
  },
] as const satisfies readonly IconeDoCatalogo[]
