/**
 * O RELEVO A CAMINHO DO WORKER: só os blocos que mudaram. A cena tem dez bytes por célula, e o pintor são três: mandada inteira, cada gesto
 * num mapa de 1.000 de lado copiava 114 MB na página. A mão guarda a cena dela e troca os blocos que chegam. Pura.
 */
import { LADO_VIVO } from '../../regras/relevo/vivos'
import { listasDoFio, type CenaDoPintor, type ListaDoFio, type RelevoParaPintar } from './cenaDaPintura'

const NO_BLOCO = LADO_VIVO * LADO_VIVO

/** O que não é lista por célula: vai sempre. */
type Resto = Omit<CenaDoPintor, ListaDoFio | 'plantas'>
/** Sem `plantas`: naqueles blocos todas seguem a cara. */
type Listas = Pick<CenaDoPintor, ListaDoFio | 'plantas'>

export interface PedacosDaCena {
  readonly resto: Resto
  /** O número de cada bloco, fileira por fileira. */
  readonly blocos: readonly number[]
  /** As células dos blocos, um atrás do outro. `conhecido` null = a cena é a do mestre. */
  readonly listas: Listas
}

/** Chama `f(na cena, no pacote, quantas)` em cada fileira de cada bloco. */
function cadaFileira({ L, A }: Pick<CenaDoPintor, 'L' | 'A'>, blocos: readonly number[], f: (naCena: number, noPacote: number, n: number) => void): void {
  const colunas = Math.ceil(L / LADO_VIVO)
  blocos.forEach((b, k) => {
    const [i0, j0] = [(b % colunas) * LADO_VIVO, Math.floor(b / colunas) * LADO_VIVO]
    const n = Math.min(LADO_VIVO, L - i0)
    for (let j = 0; j < LADO_VIVO && j0 + j < A; j += 1) f((j0 + j) * L + i0, k * NO_BLOCO + j * LADO_VIVO, n)
  })
}

export function empacotar(cena: RelevoParaPintar, blocos: readonly number[]): PedacosDaCena {
  const { L, A, grade, lances, pontes, cara, nevoaDe, conhecido, plantas } = cena
  const n = blocos.length * NO_BLOCO
  const juntar = <T extends Uint8Array | Int8Array | Int16Array | Uint16Array>(de: T, para: T): T => {
    cadaFileira(cena, blocos, (naCena, noPacote, quantas) => para.set(de.subarray(naCena, naCena + quantas), noPacote))
    return para
  }
  const listas: Listas = {
    H: juntar(cena.H, new Int8Array(n)),
    tinta: juntar(cena.tinta, new Uint8Array(n)),
    rocha: juntar(cena.rocha, new Uint8Array(n)),
    beira: juntar(cena.beira, new Uint8Array(n)),
    face: juntar(cena.face, new Uint8Array(n)),
    agua: juntar(cena.agua, new Uint8Array(n)),
    parada: juntar(cena.parada, new Uint8Array(n)),
    pass: juntar(cena.pass, new Int16Array(n)),
    mato: juntar(cena.mato, new Uint8Array(n)),
    conhecido: conhecido === null ? null : juntar(conhecido, new Uint8Array(n)),
    ...(plantas === undefined ? {} : { plantas: juntar(plantas, new Uint16Array(n)) }),
  }
  return { resto: { L, A, grade, lances, pontes, cara, nevoaDe }, blocos, listas }
}

/** A cena com os pedaços postos nela. `antes` null = começa vazia. As listas são as mesmas de antes, escritas por cima. */
export function comOsPedacos(antes: CenaDoPintor | null, { resto, blocos, listas }: PedacosDaCena): CenaDoPintor {
  const n = resto.L * resto.A
  const nova = antes === null || antes.H.length !== n
  const plantas = (nova ? undefined : antes.plantas) ?? (listas.plantas === undefined ? undefined : new Uint16Array(n))
  const cena: CenaDoPintor = nova
    ? { ...resto, ...(plantas === undefined ? {} : { plantas }), H: new Int8Array(n), tinta: new Uint8Array(n), rocha: new Uint8Array(n), beira: new Uint8Array(n), face: new Uint8Array(n), agua: new Uint8Array(n), parada: new Uint8Array(n), pass: new Int16Array(n), mato: new Uint8Array(n), conhecido: listas.conhecido === null ? null : new Uint8Array(n) }
    : { ...antes, ...resto, ...(plantas === undefined ? {} : { plantas }) }
  for (const nome of listasDoFio(cena)) {
    const [de, para] = [listas[nome], cena[nome]]
    if (de === null || para === null) continue
    cadaFileira(cena, blocos, (naCena, noPacote, quantas) => para.set(de.subarray(noPacote, noPacote + quantas), naCena))
  }
  if (plantas !== undefined) {
    cadaFileira(cena, blocos, (naCena, noPacote, quantas) => {
      if (listas.plantas === undefined) plantas.fill(0, naCena, naCena + quantas)
      else plantas.set(listas.plantas.subarray(noPacote, noPacote + quantas), naCena)
    })
  }
  return cena
}
