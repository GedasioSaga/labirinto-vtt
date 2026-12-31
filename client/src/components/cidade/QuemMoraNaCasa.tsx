import { useMemo } from 'react'
import { censoDaPessoa, fichaDaPessoa, moradoresDaCasa } from '../../regras/cidade/quemMora'
import { oficioNaTela } from '../../regras/populacao/oficioNoGenero'
import { useAdventureStore } from '../../stores/adventureStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import type { CasaLeve } from '../../types/mapa/cidade'
import { irParaOMestre } from '../livro/irPara'
import { LinkDoLivro } from '../livro/LinkDoLivro'
import { acharNaRua, porNaRua } from './porNaRua'

const ABRIR_NA_POPULACAO = 'Abrir na População'
const contarMoradores = (n: number): string => (n === 1 ? 'Mora 1 pessoa' : `Moram ${n} pessoas`)

/** Quem mora na casa escolhida (P32). Só o mestre vê: o bairro nem vai aos jogadores. */
export function QuemMoraNaCasa({ casa }: { readonly casa: CasaLeve }) {
  const cidadeDoMapa = useMapStore((s) => s.map.cidade)
  const tokens = useMapStore((s) => s.map.tokens)
  const populacao = useAdventureStore((s) => s.adventure?.populacao)
  const quem = useMemo(() => moradoresDaCasa({ cidade: cidadeDoMapa }, populacao, casa), [cidadeDoMapa, populacao, casa])
  if (quem.tipo === 'semPopulacao') {
    return (
      <div className="lb-field">
        <p className="lb-field__hint">Para a casa ter moradores, crie uma cidade com zonas na População e escolha a zona no cartão do bairro.</p>
        <LinkDoLivro rotulo={ABRIR_NA_POPULACAO} aoClicar={irParaOMestre('populacao')} />
      </div>
    )
  }
  if (quem.tipo === 'semZona') return <p className="lb-field__hint">Ninguém mora aqui ainda. No cartão do bairro, em Quem mora aqui, escolha uma zona da População.</p>
  const abrirZona = <LinkDoLivro rotulo={ABRIR_NA_POPULACAO} aoClicar={() => useLivroDoMestreStore.getState().abrirZonaNaPopulacao(quem.zona.id)} />
  if (quem.tipo === 'vazia') {
    return (
      <div className="lb-field">
        <p className="lb-field__hint">{`Casa vazia: todos os moradores de ${quem.zona.nome} já têm casa.`}</p>
        {abrirZona}
      </div>
    )
  }
  const { cidade, zona, pessoas } = quem
  return (
    <section className="lb-field" aria-labelledby="lb-cidade-moradores">
      <h3 className="lb-label lb-cidade-titulo" id="lb-cidade-moradores">{contarMoradores(pessoas.length)}</h3>
      <ul className="lb-cidade-moradores">
        {pessoas.map((p) => {
          const ficha = fichaDaPessoa(tokens, censoDaPessoa(cidade, p))
          const naRua = ficha !== undefined
          return (
            <li key={p.id}>
              <span className="lb-cidade-morador">
                {p.primeiro}
                <small>{`${oficioNaTela(p, ficha?.name)}, ${p.idade} anos`}</small>
              </span>
              <button type="button" className="lb-btn" aria-label={naRua ? `Achar ${p.primeiro} no mapa` : `Pôr ${p.primeiro} na rua`} onClick={() => (naRua ? acharNaRua(cidade, p) : porNaRua(casa, cidade, zona, p))}>
                {naRua ? 'Achar' : 'Pôr na rua'}
              </button>
            </li>
          )
        })}
      </ul>
      {abrirZona}
    </section>
  )
}
