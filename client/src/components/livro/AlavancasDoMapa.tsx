/**
 * LIVRO › CENA › "ALAVANCAS DO MAPA" (automação dos acionáveis, fatia d2; plano §4, "Lista de alavancas"): todas as
 * alavancas, válvulas, rodas e objetos acionáveis da cena, cada uma com a frase dela ("Ao puxar: fechar a Grande
 * Comporta...") ou "sem ligação". Um clique leva o mapa até ela e abre a ficha (o mesmo "ir até lá" dos Objetos do
 * mapa). O filtro acha a que falta ligar e a que aponta para algo que saiu do mapa. Só lê: nada aqui muda o mapa.
 */
import { useState, type DragEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { acionaveisDaCena, temAlvoApagado } from '../../regras/automacao/alavancasDoMapa'
import { fraseDaLista } from '../../regras/automacao/frases'
import { nomeDoAlvo } from '../../regras/automacao/nomes'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { irAoAcionavel } from '../aoAcionar/irAoAcionavel'
import { useNomesDeFora, type NomesDaFicha } from '../aoAcionar/nomesDeFora'
import { levarNoArrasto } from '../barraDoMestre/levar'
import { CampoSeg } from '../grimorio/CampoSeg'
import type { MapData } from '../../types/map'
import '../aoAcionar/aoAcionar.css'

type Filtro = 'todas' | 'semLigacao' | 'apagado'

const SEPARADOR = '\u0000'
const SEM_LIGACAO = 'sem ligação'

interface Linha {
  tipo: 'objeto' | 'pino'
  id: string
  nome: string
  frase: string
  ligada: boolean
  apagado: boolean
}

/** As linhas como textos (comparados um a um): o tique da vida troca o mapa a toda hora e a lista não refaz à toa. */
function linhasDaCena(map: MapData, nomes: NomesDaFicha): string[] {
  return acionaveisDaCena(map).map(({ acionavel, nome, gesto, enquanto, automacao }) => {
    const ligada = (automacao?.efeitos.length ?? 0) > 0
    const frase = ligada ? fraseDaLista(automacao, (efeito) => nomeDoAlvo(map, efeito, nomes), gesto, enquanto) : SEM_LIGACAO
    const apagado = ligada && temAlvoApagado(map, automacao, nomes)
    return [acionavel.tipo, acionavel.id, nome, frase, ligada ? '1' : '', apagado ? '1' : ''].join(SEPARADOR)
  })
}

function lerLinha(texto: string): Linha {
  const [tipo = '', id = '', nome = '', frase = '', ligada = '', apagado = ''] = texto.split(SEPARADOR)
  return { tipo: tipo === 'pino' ? 'pino' : 'objeto', id, nome, frase, ligada: ligada !== '', apagado: apagado !== '' }
}

/** Arrastar até a barra de atalhos: a casa aciona de lá. Mapa que ainda não é aventura vai sem cena (`comACena`). */
function levarABarra(evento: DragEvent, { tipo, id, nome }: Linha): void {
  levarNoArrasto(evento, { nome, acao: { tipo: 'automacao', cenaId: useAdventureStore.getState().activeSceneId ?? '', onde: tipo, id } })
}

/** O resumo da ficha fechada: "3 · 1 sem ligação". */
export function useResumoDasAlavancas(): string {
  return useMapStore((s) => {
    const todas = acionaveisDaCena(s.map)
    if (todas.length === 0) return 'Nenhuma nesta cena'
    const sem = todas.filter((a) => (a.automacao?.efeitos.length ?? 0) === 0).length
    return sem === 0 ? `${todas.length}` : `${todas.length} · ${sem} sem ligação`
  })
}

export function AlavancasDoMapa() {
  const nomes = useNomesDeFora()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const linhas = useMapStore(useShallow((s) => linhasDaCena(s.map, nomes))).map(lerLinha)
  const visiveis = linhas.filter((l) => (filtro === 'semLigacao' ? !l.ligada : filtro === 'apagado' ? l.apagado : true))

  if (linhas.length === 0) {
    return <p className="lb-field__hint">Nenhuma alavanca, válvula ou roda nesta cena. Ponha uma pelo painel Objeto, ou um pino Alavanca.</p>
  }
  return (
    <div className="lb-alavancas">
      <CampoSeg<Filtro>
        nomeAcessivel="Mostrar"
        opcoes={[
          { valor: 'todas', rotulo: 'Todas' },
          { valor: 'semLigacao', rotulo: 'Sem ligação' },
          { valor: 'apagado', rotulo: 'Alvo apagado' },
        ]}
        valor={filtro}
        onChange={setFiltro}
      />
      {visiveis.length === 0 ? (
        <p className="lb-field__hint">{filtro === 'semLigacao' ? 'Todas estão ligadas a algum evento.' : 'Nenhuma aponta para algo que saiu do mapa.'}</p>
      ) : (
        <ul className="lb-alavancas__lista" aria-label="Alavancas do mapa">
          {visiveis.map((l) => (
            <li key={`${l.tipo}:${l.id}`}>
              <button type="button" className="lb-alavancas__item" draggable onDragStart={(evento) => levarABarra(evento, l)} onClick={() => irAoAcionavel({ tipo: l.tipo, id: l.id })}>
                <span className="lb-alavancas__nome">
                  {l.nome}
                  {l.apagado && <span className="lb-alavancas__marca"> · alvo apagado</span>}
                </span>
                <span className={l.ligada ? 'lb-alavancas__frase' : 'lb-alavancas__frase lb-alavancas__frase--sem'}>{l.frase}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
