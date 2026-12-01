/**
 * L8c do laboratório de mecânicas (SAL, "quem usa escolhe"; docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8): na mira
 * do golpe que salta com a opção ligada, um grupo de chips por salto: para quem ele vai, entre os que cabem (a até N casas do
 * alvo de antes, à vista dele, que o golpe ainda não pegou), do mais perto ao mais longe, ou "Não saltar". Abre no mais perto
 * (o que o host faria sem a escolha). A conta é a do host (`opcoesDoSalto` em lib/batalha/salto.ts), e o host confere de novo.
 */
import { MAPA_SEM_PAREDES } from '../../lib/batalha/alcance/quemEntra'
import { distanciaEntreFichas } from '../../lib/batalha/area'
import type { SaltoDoGolpe } from '../../lib/batalha/mecanica/modelo'
import { opcoesDoSalto, type CandidatoDoSalto } from '../../lib/batalha/salto'
import type { AlvoNaMira } from './dadosDoMenu'

/** Marca do "Não saltar" na escolha de um salto (nenhum token tem id vazio). */
const NAO_SALTA = ''

/** Um salto na mira: de quem ele sai e para quem pode ir, com a distância (o 1º é o mais perto). */
export interface SaltoNaMira {
  de: AlvoNaMira
  opcoes: readonly { alvo: AlvoNaMira; casas: number }[]
}

/** Para quem o salto pode ir, como o host conta (`baseDosSaltos`): o outro lado, de pé, no mapa, fora dos alvos do golpe. */
function candidatosNaMira(alvos: readonly AlvoNaMira[], alvosDoGolpe: readonly string[]): CandidatoDoSalto[] {
  const pegos = new Set(alvosDoGolpe)
  return alvos.flatMap((alvo) => (alvo.lado !== 'outro' || alvo.caiu || pegos.has(alvo.tokenId) || alvo.naGrade === undefined ? [] : [{ tokenId: alvo.tokenId, ficha: alvo.naGrade.ficha }]))
}

/**
 * Os saltos que a mira mostra, em ordem, e os `escolhidos` que vão no pedido. `escolha[i]` = o token pedido no salto i, ou
 * `NAO_SALTA`; sem escolha (ou a de antes que não cabe mais) = o mais perto. Para no "Não saltar", em quem não tem para onde
 * ir, ou no teto da técnica. `null` = a mira não sabe onde está o último alvo (sem a grade): o pedido vai sem a escolha.
 */
export function saltosNaMira(salto: SaltoDoGolpe, alvos: readonly AlvoNaMira[], alvosDoGolpe: readonly string[], escolha: readonly string[]): { saltos: SaltoNaMira[]; escolhidos: string[] } | null {
  const porToken = new Map(alvos.map((alvo) => [alvo.tokenId, alvo]))
  const ultimo = porToken.get(alvosDoGolpe[alvosDoGolpe.length - 1] ?? NAO_SALTA)
  if (ultimo?.naGrade === undefined) return null
  const mapa = ultimo.naGrade.mapa ?? MAPA_SEM_PAREDES
  const saltos: SaltoNaMira[] = []
  const escolhidos: string[] = []
  let de: { alvo: AlvoNaMira; ficha: CandidatoDoSalto['ficha'] } = { alvo: ultimo, ficha: ultimo.naGrade.ficha }
  let livres = candidatosNaMira(alvos, alvosDoGolpe)
  for (let vez = 0; vez < salto.saltos; vez += 1) {
    const daqui = de
    const opcoes = opcoesDoSalto(daqui.ficha, livres, salto.casas, mapa).flatMap((candidato) => {
      const alvo = porToken.get(candidato.tokenId)
      return alvo === undefined ? [] : [{ alvo, casas: distanciaEntreFichas(daqui.ficha, candidato.ficha), ficha: candidato.ficha }]
    })
    const [maisPerto] = opcoes
    if (maisPerto === undefined) break
    saltos.push({ de: daqui.alvo, opcoes: opcoes.map(({ alvo, casas }) => ({ alvo, casas })) })
    const pedido = escolha[vez]
    if (pedido === NAO_SALTA) break
    const escolhido = opcoes.find((opcao) => opcao.alvo.tokenId === pedido) ?? maisPerto
    escolhidos.push(escolhido.alvo.tokenId)
    de = { alvo: escolhido.alvo, ficha: escolhido.ficha }
    livres = livres.filter((candidato) => candidato.tokenId !== escolhido.alvo.tokenId)
  }
  return { saltos, escolhidos }
}

/** A escolha nova quando quem usa marca `tokenId` (ou `null` = "Não saltar") no salto `vez`: os de antes ficam, os de depois voltam ao mais perto. */
export function escolhaDoSalto(escolhidos: readonly string[], vez: number, tokenId: string | null): string[] {
  return [...escolhidos.slice(0, vez), tokenId ?? NAO_SALTA]
}

/** Os grupos de chips, um por salto ("1º salto · de Bastião"): o rádio de cada um que cabe, com as casas, e o "Não saltar". */
export function SaltosDaMira({ idBase, saltos, escolhidos, onEscolher }: { idBase: string; saltos: readonly SaltoNaMira[]; escolhidos: readonly string[]; onEscolher: (vez: number, tokenId: string | null) => void }) {
  return (
    <>
      {saltos.map((salto, vez) => {
        const marcado = escolhidos[vez] ?? null
        return (
          <fieldset key={`${vez}-${salto.de.tokenId}`} className="bt-escolha">
            <legend>{`${vez + 1}º salto · de ${salto.de.nome}`}</legend>
            <div className="bt-escolha__chips">
              {salto.opcoes.map(({ alvo, casas }) => (
                <label key={alvo.tokenId} className="bt-escolha__chip">
                  <input type="radio" className="bt-sr" name={`${idBase}-salto-${vez}`} checked={marcado === alvo.tokenId} onChange={() => onEscolher(vez, alvo.tokenId)} />
                  {`${alvo.nome} · ${casas} ${casas === 1 ? 'casa' : 'casas'}`}
                </label>
              ))}
              <label className="bt-escolha__chip">
                <input type="radio" className="bt-sr" name={`${idBase}-salto-${vez}`} checked={marcado === null} onChange={() => onEscolher(vez, null)} />
                Não saltar
              </label>
            </div>
          </fieldset>
        )
      })}
    </>
  )
}
