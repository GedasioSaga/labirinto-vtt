/**
 * A GUARDA CURTA: o resultado de uma conta pesada, lembrado pela entrada dela, até um teto de memória. Um `WeakMap` sozinho não solta nada
 * enquanto a entrada vive, e o desfazer segura os últimos 50 mapas: num mapa de 1.000 de lado eram 50 malhas de 76 MB. Aqui só as contas
 * mais recentes ficam seguras; a mais velha some, e volta a ser feita se alguém voltar a ela. Enquanto alguém ainda a usa, é o MESMO objeto.
 */
export interface GuardaCurta<K extends object, V extends object> {
  readonly ler: (chave: K) => V | undefined
  readonly por: (chave: K, valor: V) => void
}

/** `peso`: quantos bytes o valor segura. `sempre`: tantos dos últimos ficam mesmo acima do teto. */
export function criarGuardaCurta<K extends object, V extends object>({ teto, sempre, peso }: { readonly teto: number; readonly sempre: number; readonly peso: (valor: V) => number }): GuardaCurta<K, V> {
  const lembrados = new WeakMap<K, WeakRef<V>>()
  /** Do mais velho ao mais novo. */
  const seguros = new Set<V>()
  let pesam = 0
  function usar(valor: V): void {
    if (seguros.delete(valor)) {
      seguros.add(valor)
      return
    }
    seguros.add(valor)
    pesam += peso(valor)
    for (const velho of seguros) {
      if (pesam <= teto || seguros.size <= sempre) return
      seguros.delete(velho)
      pesam -= peso(velho)
    }
  }
  return {
    ler(chave) {
      const valor = lembrados.get(chave)?.deref()
      if (valor !== undefined) usar(valor)
      return valor
    },
    por(chave, valor) {
      lembrados.set(chave, new WeakRef(valor))
      usar(valor)
    },
  }
}
