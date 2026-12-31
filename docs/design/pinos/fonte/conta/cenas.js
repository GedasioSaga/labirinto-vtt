// AS TRÊS CENAS: o tamanho, as portas, as áreas escondidas e por onde a ficha entra. O desenho mora em fonte/imagens.
export const [LARGURA, ALTURA] = [40, 25]
export const CENAS = {
  vila: { nome: 'A vila', entrada: [20, 18.6], portas: [], areas: [{ id: 'quintal', nome: 'O quintal do poço', caixa: [31.6, 14.2, 3.4, 4], escondida: false }] },
  caverna: { nome: 'A caverna', entrada: [3, 18.6], portas: [], areas: [{ id: 'camara', nome: 'A câmara do altar', caixa: [2, 0.6, 10.8, 8.4], escondida: true }] },
  salao: {
    nome: 'O salão', entrada: [20, 17.6],
    portas: [{ id: 'biblioteca', nome: 'A porta da biblioteca', x: 11.2, y: 8.25, emPe: true, aberta: true }, { id: 'adega', nome: 'A porta da adega', x: 11.2, y: 16.25, emPe: true, aberta: false }, { id: 'capela', nome: 'A porta da capela', x: 28.8, y: 8.25, emPe: true, aberta: true }, { id: 'cripta', nome: 'A porta da cripta', x: 20, y: 20.2, emPe: false, aberta: false }],
    areas: [{ id: 'tumulos', nome: 'A sala dos túmulos', caixa: [29, 12.6, 8.6, 7.4], escondida: true }, { id: 'cripta', nome: 'A cripta', caixa: [16.4, 20.6, 7.2, 4.2], escondida: true }],
  },
}
export const IDS_DE_CENA = Object.keys(CENAS)
export const dentroDaCaixa = ([x, y, w, h], px, py) => px >= x && px <= x + w && py >= y && py <= y + h
