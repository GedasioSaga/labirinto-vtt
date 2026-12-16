import { create } from 'zustand'

/**
 * SOM PELA PORTA (ideia 7, volta 2 do conselho): as duas pausas do mestre, as pílulas em cima do mapa (protótipo,
 * foto 7). Um clique pausa, outro traz de volta. Vale para a mesa inteira, enquanto o app está aberto (não vai ao
 * arquivo).
 *  - `salas`: o som das salas calado para todos. A ponte manda a lista vazia a cada jogadora
 *    (`net/ponte/somPelaPortaNaPonte.ts`): a frase dela some e o tocador desce a voz a 0.
 *  - `cena`: a música e os efeitos da aba Sons calados: o volume vai a 0 na mesa (`net/ponte/sonsAoVivoNaPonte.ts`) e no
 *    motor do mestre (`lib/sons/aoVivo/pausaDaCena.ts`). O loop segue correndo calado e volta no ponto em que estaria.
 */
export interface PausaDosSonsDaMesa {
  cena: boolean
  salas: boolean
  alternarCena(): void
  alternarSalas(): void
}

export const usePausaDosSonsDaMesa = create<PausaDosSonsDaMesa>()((set) => ({
  cena: false,
  salas: false,
  alternarCena: () => set((antes) => ({ cena: !antes.cena })),
  alternarSalas: () => set((antes) => ({ salas: !antes.salas })),
}))
