/**
 * ID OPACO: o id que o jogador recebe quando o de verdade contaria um segredo (a ilha do chão cortado na zona oculta, a
 * luz do item que alguém carrega). No formato do `crypto.randomUUID` dos ids do mestre, estável entre transmissões, e
 * sem como voltar ao id de origem.
 */
const SEMENTES = [0x811c9dc5, 0x9e3779b9, 0x85ebca6b, 0xc2b2ae35]
const FNV_PRIME = 0x01000193
const MURMUR_MIX_1 = 0x85ebca6b
const MURMUR_MIX_2 = 0xc2b2ae35

/**
 * Sorteado uma vez por processo do mestre: sem ele o jogador refaria a conta a
 * partir de um id que conhece (o código é público) e ligaria os dois.
 * `getRandomValues`, e não `randomUUID`, porque funciona fora de contexto seguro.
 */
let sal: string | null = null

export function idOpaco(origem: string): string {
  if (sal === null) sal = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join('')
  const texto = `${sal}|${origem}`
  const hex = SEMENTES.map((semente) => {
    let h = semente
    for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), FNV_PRIME)
    h = Math.imul(h ^ (h >>> 16), MURMUR_MIX_1)
    h = Math.imul(h ^ (h >>> 13), MURMUR_MIX_2)
    return ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, '0')
  }).join('')
  // Versão 4 e variante 10xx, como o UUID que o editor gera.
  const variante = ((parseInt(hex[16], 16) & 0b0011) | 0b1000).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variante}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

/**
 * A LUZ SEM DONA (28/12/2026): a tocha de uma ficha que não vai no recorte. O id opaco dela é o mesmo a sessão toda, e com ele o
 * mesmo ponto de luz seria reconhecido a cada aparição. O prefixo diz à porta de saída da ponte (`net/apelidosDoVulto.ts`) que esta
 * luz sai com um id sorteado, outro a cada vez que ela aparece.
 */
const PREFIXO_SEM_DONA = 'solta:'

export const idDaLuzSemDona = (id: string): string => `${PREFIXO_SEM_DONA}${idOpaco(id)}`

export const ehLuzSemDona = (id: string): boolean => id.startsWith(PREFIXO_SEM_DONA)
