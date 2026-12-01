import { Botao } from '../../grimorio/Botao'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { estatuasDoPuzzle, lerEstatuas, minimoDeEmpurroes, NOME_DO_MATERIAL_DAS_ESTATUAS, NOME_DOS_PILARES, salaAMaoNoLado, salaDasEstatuas, sementeNova } from '../../../puzzles/estatuas/estatuas'
import { ESTATUAS_MAX, LADO_DAS_ESTATUAS_MAX, LADO_DAS_ESTATUAS_MIN, MATERIAIS_DAS_ESTATUAS, PILARES_DAS_ESTATUAS, type EstatuasDoPuzzle } from '../../../puzzles/tipos'
import { comEstatuas } from '../edicao'
import { CampoDoCastigoACada, Secao, type PropsDaSecao } from './comum'
import { GradeDaSala } from './GradeDaSala'
import { EstatuasNoMapaNaFicha } from './EstatuasNoMapa'

/**
 * A FICHA DE EMPURRAR ESTÁTUAS (29/11, 2ª leva): o tamanho da galeria, quantas
 * estátuas (e marcas), os pilares, o material, o puxar e o castigo a cada N
 * empurrões. A sala inteira sai da semente: "Embaralhar de novo" sorteia outra,
 * sempre com solução, e a ficha diz o mínimo de movimentos que ela pede. Ou o
 * mestre monta a sala à mão (4ª leva), casa por casa, na grade de pintar.
 */
const OPCOES_DO_LADO = Array.from({ length: LADO_DAS_ESTATUAS_MAX - LADO_DAS_ESTATUAS_MIN + 1 }, (_, i) => {
  const lado = LADO_DAS_ESTATUAS_MIN + i
  return { valor: String(lado), rotulo: `${lado} x ${lado}` }
})
const OPCOES_DE_QUANTAS = Array.from({ length: ESTATUAS_MAX }, (_, i) => ({ valor: String(i + 1), rotulo: String(i + 1) }))
const OPCOES_DOS_PILARES = PILARES_DAS_ESTATUAS.map((valor) => ({ valor, rotulo: NOME_DOS_PILARES[valor] }))
const OPCOES_DO_MATERIAL = MATERIAIS_DAS_ESTATUAS.map((valor) => ({ valor, rotulo: NOME_DO_MATERIAL_DAS_ESTATUAS[valor] }))
/** O começo (4ª leva), como no medalhão e no painel: a sala sorteada pela semente ou montada à mão. */
const OPCOES_DO_COMECO: readonly { valor: 'sorteado' | 'mao'; rotulo: string }[] = [
  { valor: 'sorteado', rotulo: 'Sorteado' },
  { valor: 'mao', rotulo: 'Montado à mão' },
]

/** Onde fica a galeria (01/12): na tela do puzzle, como antes, ou no mapa. */
const OPCOES_DO_ONDE: readonly { valor: 'tela' | 'mapa'; rotulo: string }[] = [
  { valor: 'tela', rotulo: 'Na tela' },
  { valor: 'mapa', rotulo: 'No mapa' },
]

export function SecaoEstatuas({ puzzle, mudar }: PropsDaSecao) {
  const estatuas = estatuasDoPuzzle(puzzle)
  if (estatuas === null) return null
  const trocar = (mudanca: Partial<EstatuasDoPuzzle>) => mudar((atual) => comEstatuas(atual, (antes) => lerEstatuas({ ...antes, ...mudanca }) ?? antes))
  const sala = salaDasEstatuas(estatuas)
  const minimo = minimoDeEmpurroes(sala.comeco, sala, estatuas.puxar)
  const mao = estatuas.mao
  // A sala à mão acompanha o tamanho novo: cada casa fica na mesma linha e coluna.
  const trocarLado = (lado: number) => trocar(mao === undefined ? { lado } : { lado, mao: salaAMaoNoLado(mao, estatuas.lado, lado) })
  const noMapa = estatuas.noMapa
  // NO MAPA (01/12): as estátuas e as marcas são objetos do mapa; a sala da tela some da ficha.
  const onde = (
    <CampoSeg
      rotulo="Onde"
      opcoes={OPCOES_DO_ONDE}
      valor={noMapa === undefined ? 'tela' : 'mapa'}
      onChange={(valor) => {
        if (valor === 'mapa' && noMapa === undefined) trocar({ noMapa: { estatuas: [], marcas: [] } })
        else if (valor === 'tela' && noMapa !== undefined) trocar({ noMapa: undefined })
      }}
    />
  )
  if (noMapa !== undefined) {
    return (
      <Secao titulo="Galeria das estátuas">
        {onde}
        <EstatuasNoMapaNaFicha estatuas={estatuas} noMapa={noMapa} trocar={trocar} />
        <CampoLiga
          rotulo="Também dá para puxar"
          ajuda={estatuas.puxar ? 'Mais fácil: a jogadora também puxa a estátua para o lado dela, recuando uma casa.' : 'Como no RE: só empurrar, com a ficha atrás da estátua.'}
          ligado={estatuas.puxar}
          onChange={(puxar) => trocar({ puxar })}
        />
        <CampoDoCastigoACada aCada={estatuas.castigoACada ?? 0} movimentos="empurrões" onChange={(castigoACada) => trocar({ castigoACada })} />
      </Secao>
    )
  }
  return (
    <Secao titulo="Galeria das estátuas">
      {onde}
      <CampoSeg rotulo="Tamanho da sala" opcoes={OPCOES_DO_LADO} valor={String(estatuas.lado)} onChange={(valor) => Number(valor) !== estatuas.lado && trocarLado(Number(valor))} />
      <CampoSeg
        rotulo="Começo"
        opcoes={OPCOES_DO_COMECO}
        valor={mao === undefined ? 'sorteado' : 'mao'}
        onChange={(valor) => {
          // À mão, a grade parte da sala sorteada de agora; de volta ao sorteado, a sala à mão sai.
          if (valor === 'mao' && mao === undefined) trocar({ mao: { pilares: [...sala.pilares], marcas: [...sala.marcas], comeco: [...sala.comeco] } })
          else if (valor === 'sorteado' && mao !== undefined) trocar({ mao: undefined })
        }}
      />
      {mao === undefined && (
        <>
          <CampoSeg rotulo="Estátuas e marcas" opcoes={OPCOES_DE_QUANTAS} valor={String(estatuas.estatuas)} onChange={(valor) => Number(valor) !== estatuas.estatuas && trocar({ estatuas: Number(valor) })} />
          <CampoSeg rotulo="Pilares" opcoes={OPCOES_DOS_PILARES} valor={estatuas.pilares} onChange={(pilares) => pilares !== estatuas.pilares && trocar({ pilares })} />
        </>
      )}
      {mao !== undefined && <GradeDaSala estatuas={estatuas} mao={mao} trocar={trocar} />}
      <CampoSeg rotulo="Estátuas de" opcoes={OPCOES_DO_MATERIAL} valor={estatuas.material} onChange={(material) => material !== estatuas.material && trocar({ material })} />
      <CampoLiga
        rotulo="Também dá para puxar"
        ajuda={estatuas.puxar ? 'Mais fácil: a pessoa também puxa a estátua para o lado dela, e uma estátua encostada na parede ainda sai.' : 'Como no RE: só empurrar, com espaço atrás da estátua. Estátua num canto não volta.'}
        ligado={estatuas.puxar}
        onChange={(puxar) => trocar({ puxar })}
      />
      <CampoDoCastigoACada aCada={estatuas.castigoACada ?? 0} movimentos="empurrões" onChange={(castigoACada) => trocar({ castigoACada })} />
      {mao === undefined && (
        <>
          <p className="pze-nota" role="status">
            {minimo === null ? 'Esta sala não tem solução: embaralhe de novo.' : `Resolve em ${minimo} ${minimo === 1 ? 'movimento' : 'movimentos'}, no mínimo. ${sala.pilares.length === 0 ? 'Sem pilares' : `${sala.pilares.length} ${sala.pilares.length === 1 ? 'pilar' : 'pilares'}`} nesta sala.`}
          </p>
          <Botao tamanho="p" className="pze-alinha-inicio" onClick={() => trocar({ semente: sementeNova() })}>
            Embaralhar de novo
          </Botao>
        </>
      )}
    </Secao>
  )
}
