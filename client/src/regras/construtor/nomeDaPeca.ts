/** COMO SE CHAMA o que nasceu sozinho na cidade e o mestre pegou: o barco, a barraca e o poço não estão no catálogo do Construtor. Puro. */
const NOMES: readonly (readonly [nome: RegExp, naTela: string])[] = [
  [/^moinho/, 'Moinho'], [/^navio/, 'Navio'], [/^cargueiro/, 'Navio de carga'], [/^pesqueiro/, 'Barco de pesca'], [/^(veleiro|velaAberta)/, 'Veleiro'], [/^balsa/, 'Balsa'], [/^bote/, 'Bote'],
  [/^guindaste/, 'Guindaste'], [/^farolete/, 'Farolete'], [/^campanario/, 'Campanário'], [/^chafariz/, 'Chafariz'], [/^poco/, 'Poço'], [/^estatua/, 'Estátua'],
  [/^(barraca|banca|toldo)/, 'Barraca'], [/^carroca/, 'Carroça'], [/^banco/, 'Banco'], [/^canteiro/, 'Canteiro'], [/^horta/, 'Horta'], [/^galinheiro/, 'Galinheiro'], [/^troncos/, 'Lenha'], [/^varal/, 'Varal'],
  [/^sol/, 'Guarda-sol'], [/^barril/, 'Barril'], [/^(caixas|caixoteDePeixe)/, 'Caixas'], [/^sacos/, 'Sacos'], [/^cordas/, 'Cordas'], [/^rede/, 'Rede de pesca'],
  [/^(muroEmRuina|torreEmRuina)/, 'Ruína'], [/^tenda/, 'Tenda'], [/^camelo/, 'Camelo'], [/^(caveira|ossada)/, 'Ossada'], [/^paraRaio/, 'Para-raio'], [/^(placa|chapa|sucata|engrenagem|ima|lamina|puas|ourico)/, 'Ferro velho'], [/^estaca/, 'Estaca'],
]
export const nomeDaPeca = (peca: string): string => NOMES.find(([regra]) => regra.test(peca))?.[1] ?? 'Peça solta'
