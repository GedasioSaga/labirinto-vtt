import { useRef } from 'react'
import { outroNome } from '../../regras/mundo/nomes'
import { useMapStore } from '../../stores/mapStore'
import { BotaoDeIcone, CampoQueConfirma } from './pecas'

export const NOME_MAXIMO = 34
/** O sorteio troca o nome e deixa o que diz o que a coisa é. */
const COMECO = /^(Porto|Cais de|Baía de|Forte|Muralha de|Guarda de|Vau de|Ponte de|Minas de|Poço de|Torre de|Templo de|Ruínas de|Velha|Alta)\s/

export function CampoDeNome({ id, nome, reino }: { id: string; nome: string; reino: number }) {
  const vez = useRef(Math.floor(Math.random() * 1e6))
  const por = (v: string): void => useMapStore.getState().mudarMundo((c) => ({ ...c, nomes: { ...c.nomes, [id]: v } }))
  const sortear = (): void => {
    const sotaque = useMapStore.getState().map.mundo?.escolhas.sotaque
    if (!sotaque) return
    vez.current += 1
    por((nome.match(COMECO)?.[0] ?? '') + outroNome(sotaque, vez.current * 6 + Math.max(0, reino)))
  }
  return (
    <div className="gr-campo">
      <span className="gr-campo__rot">Nome</span>
      <div className="lb-mundo-linha lb-mundo-linha--nome">
        <CampoQueConfirma nome="Nome" valor={nome} maximo={NOME_MAXIMO} aoGravar={por} />
        <BotaoDeIcone icone="dado" nome="Sortear outro nome" aoClicar={sortear} />
      </div>
    </div>
  )
}
