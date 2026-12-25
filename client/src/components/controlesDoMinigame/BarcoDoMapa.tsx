import { useId, useRef } from 'react'
import { maxStepOf } from '../../lib/movementRules'
import { barcoDoPuzzle, NOME_DA_OBRA, soNoDesenho, textoDoEfeito } from '../../puzzles/barco/barco'
import { barcosDoMapa, comBarcoEmDia, ligarOBarco, melhoriaPronta, melhoriasDoPuzzleNoBarco, porNoBarco, tirarDoBarco, valendoNoBarco } from '../../puzzles/barco/noMapa'
import type { Puzzle } from '../../puzzles/tipos'
import { useMapStore } from '../../stores/mapStore'
import './barcoDoMapa.css'

/**
 * O BARCO DO MAPA LIGADO AO PUZZLE (25/12/2026, só em Melhorar): qual ficha é o barco, e o que cada melhoria vale nela
 * agora. A melhoria pronta entra sozinha; aqui o mestre a tira, ou põe de volta depois de um Ctrl+Z.
 */
export function BarcoDoMapa({ desafioId, puzzle }: { desafioId: string; puzzle: Puzzle }) {
  const id = useId()
  const lista = useRef<HTMLUListElement>(null)
  const map = useMapStore((estado) => estado.map)
  const mudar = useMapStore((estado) => estado.mudarBarcoDoPuzzle)
  const barco = barcoDoPuzzle(puzzle)
  if (barco === null || barco.modo !== 'melhorar') return null
  const barcos = barcosDoMapa(map)
  const ligado = map.desafios?.find((desafio) => desafio.id === desafioId)?.barcoLigado
  const atual = barcos.some((token) => token.id === ligado) ? ligado : ''
  // O que o barco tem de verdade: ele pode ter ficado noutra cena enquanto o número mudava aqui.
  const noBarco = melhoriasDoPuzzleNoBarco(map, desafioId)
  // Salvo o puzzle com o barco noutra cena, os números de um e do outro ficam diferentes: na volta, o mestre os iguala.
  const emDia = comBarcoEmDia(map, desafioId) === map
  const comEfeito = barco.melhorias.filter((melhoria) => !soNoDesenho(melhoria))
  const enfeites = barco.melhorias.filter(soNoDesenho)
  const semPasso = maxStepOf(map) === null && comEfeito.some(({ id: qual }) => qual === 'velaMaior' || qual === 'remos')
  return (
    <>
      <label className="lb-label" htmlFor={id}>
        Barco do mapa
      </label>
      <select id={id} className="lb-input" value={atual} disabled={barcos.length === 0} onChange={(evento) => { const novo = evento.currentTarget.value; mudar((antes) => ligarOBarco(antes, desafioId, novo === '' ? null : novo)) }}>
        <option value="">Nenhum: só o desenho e o desfecho</option>
        {barcos.map((token) => (
          <option key={token.id} value={token.id}>
            {token.name.trim() === '' ? 'Ficha sem nome' : token.name}
          </option>
        ))}
      </select>
      {barcos.length === 0 && ligado === undefined && <span className="lb-label">Nenhuma ficha deste mapa leva gente. Escolha a ficha do barco e ligue “Esta ficha é um veículo”.</span>}
      {ligado !== undefined && atual === '' && <span className="lb-label">O barco ligado não está neste mapa: foi para outra cena, ou foi apagado. O que ficar pronto espera por ele: quando ele voltar, toque em “Pôr no barco”. Salvar o puzzle no editor antes disso recomeça tudo, e o que esperava se perde.</span>}
      {atual !== '' && barco.melhorias.length > 0 && (
        <ul ref={lista} tabIndex={-1} className="pdp-barco">
          {!emDia && (
            <li>
              <span>O barco está com números diferentes dos do puzzle.</span>
              <button
                type="button"
                className="lb-btn"
                onClick={() => {
                  mudar((antes) => comBarcoEmDia(antes, desafioId))
                  // O botão some com o clique: o foco fica na lista, onde o Tab segue e o Ctrl+Z vale (num campo ele não valeria).
                  lista.current?.focus()
                }}
              >
                Atualizar o barco
              </button>
            </li>
          )}
          {comEfeito.map((melhoria) => {
            const nome = NOME_DA_OBRA[melhoria.id]
            const valendo = valendoNoBarco(map, desafioId, melhoria.id)
            const pronta = melhoriaPronta(map, desafioId, melhoria.id)
            return (
              <li key={melhoria.id}>
                <span>
                  <b>{nome}</b> {textoDoEfeito(noBarco.find(({ id: qual }) => qual === melhoria.id) ?? melhoria)}
                </span>
                {valendo ? (
                  <button type="button" className="lb-btn" aria-label={`Tirar do barco: ${nome}`} onClick={() => mudar((antes) => tirarDoBarco(antes, desafioId, melhoria.id))}>
                    Tirar do barco
                  </button>
                ) : pronta ? (
                  <button type="button" className="lb-btn" aria-label={`Pôr no barco: ${nome}`} onClick={() => mudar((antes) => porNoBarco(antes, desafioId, melhoria.id))}>
                    Pôr no barco
                  </button>
                ) : (
                  <span className="pdp-barco__espera">Vale quando ficar pronta</span>
                )}
              </li>
            )
          })}
          {enfeites.map(({ id: qual }) => (
            <li key={qual}>
              <span>
                <b>{NOME_DA_OBRA[qual]}</b> só no desenho: não muda nada no barco do mapa
              </span>
            </li>
          ))}
        </ul>
      )}
      {atual !== '' && semPasso && <span className="lb-label">Neste mapa todos andam livres: a velocidade só se nota com um “Passo máximo (casas)” nas configurações do mapa.</span>}
    </>
  )
}
