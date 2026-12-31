/** Os ícones da loja, em traço. O palco os monta à mão (`pecas.ts`); os painéis, pelo componente `Icone.tsx`. */
export const TRACOS = {
  fechar: ['M6 6l12 12M18 6L6 18'],
  desfazer: ['M9 14L4 9l5-5', 'M4 9h9.5a5.5 5.5 0 0 1 0 11H9'],
  caderno: ['M7 4h11v16H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16M12 8.5h3.5M12 12h3.5'],
  lista: ['M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'],
  cena: ['M4 20V9l2-5h12l2 5v11M4 9h16M4 14.5h16'],
  porta: ['M6 21V3.5h10V21M3.5 21h17M12.8 12.2h.01'],
  mais: ['M12 5v14M5 12h14'],
  menos: ['M5 12h14'],
  seta: ['M9 6l6 6-6 6'],
  olho: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', 'M14.8 12a2.8 2.8 0 1 1-5.6 0a2.8 2.8 0 1 1 5.6 0z'],
  semOlho: ['M4 4l16 16M9.5 6A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.3 7.9A15.5 15.5 0 0 0 2.5 12S6 18.5 12 18.5c1.3 0 2.4-.3 3.5-.7'],
  lixo: ['M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13'],
  oculto: ['M4 11h16v3H4zM6 14v6M18 14v6', 'M9 7.5l3-3 3 3'],
  boca: ['M4 5h16v11h-8l-4.5 4v-4H4z'],
  estrela: ['M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z'],
  pasta: ['M3.5 6.5h6l2 2.5h9v10h-17z'],
  busca: ['M16.5 10.5a6 6 0 1 1-12 0a6 6 0 1 1 12 0z', 'M15 15l5.5 5.5'],
  som: ['M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z', 'M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11'],
  mudo: ['M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z', 'M16 9.5l5 5M21 9.5l-5 5'],
  subir: ['M12 15.5V4.5M7.5 9L12 4.5 16.5 9M4.5 15v4.5h15V15'],
  certo: ['M5 12.5l4.5 4.5L19 7.5'],
  modelo: ['M6.5 4h11v16l-5.5-4-5.5 4z'],
} as const satisfies Readonly<Record<string, readonly string[]>>

export type NomeDoIcone = keyof typeof TRACOS
