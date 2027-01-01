/** A leitura tolerante dos contornos do relevo editado à mão (`AndarDaMao.voltas`, `PenhascoDoRelevo.area` e `VulcaoDaMontanha.bocaDaMao`). */
import { contornoCabe } from '../../regras/relevo/aMao/tetos'
import type { PontoDoRelevo } from '../../types/mapa/relevo'

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** `null` = não há contorno que preste: a forma volta a sair da receita dela. O tamanho que cabe é o mesmo que os gestos respeitam. */
export function voltasDoArquivo(v: unknown): PontoDoRelevo[][] | null {
  if (!Array.isArray(v)) return null
  const voltas: PontoDoRelevo[][] = []
  for (const volta of v) {
    if (!Array.isArray(volta)) return null
    const pontos: PontoDoRelevo[] = []
    for (const p of volta) {
      if (!Array.isArray(p) || !numero(p[0]) || !numero(p[1])) return null
      pontos.push([p[0], p[1]])
    }
    if (pontos.length > 2) voltas.push(pontos)
  }
  return voltas.length === 0 || !contornoCabe(voltas) ? null : voltas
}
