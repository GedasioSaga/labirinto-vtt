# client/src/lib/vida: a cabeça da rotina de NPC e da gente de fundo

O plano é `docs/planos/imersao/ROTINA-ARQUITETURA.md` (R0 a R5). O protótipo que o passo copia é `docs/design/imersao/rotina/` (`gente.js`, `vida.js`).

## A regra de pureza
- Sem React, Pixi, Tauri, rede nem store. O muro `vida-pura` de `scripts/guarda-do-codigo.config.json` confere (`node scripts/guarda-do-codigo.cjs`).
- Mapa, relógio (ms) e sorte entram por parâmetro. Quem roda o relógio e guarda o estado vivo é `stores/vidaStore.ts`.
- Caminho: reaproveite `lib/caminhamento/` (a agenda, o `TiqueDosNpcs`), nunca copie.

## Módulos (R0.1)
- `tipos.ts`: `Figurante`, `CenaDaVida`, os números (tique de 200 ms, teto de 80 por cena, velocidades, corpo).
- `sala.ts`: a sala de quem tem vida, as barreiras (parede, porta fechada ou trancada, objeto que barra, beira de abismo), o ponto livre sorteado e o `passoPassa`.
- `gente/passo.ts`: o passo do figurante ("passeia"): nasce, anda até um ponto sorteado da sala, espera, empurra quem está perto por uma grade de casas. Nunca sai da sala nem cruza parede, nem na reta de um tique ao outro (a tela do jogador desliza nela).
- `fichas.ts`: a ficha com vida passeia na sala dela pelo `TiqueDosNpcs` (o motor da rotina e da patrulha).
- `naCena.ts`: quem tem vida numa cena; o pulo da rotina e da patrulha (`paradasComAsFichasComVida`).

## O que vai ao arquivo e ao jogador
- Arquivo: só `Token.vida` e `MapData.gente` (`types/mapa/vida.ts`), pelo leitor tolerante (`lib/doMapFile/vidaDoArquivo.ts`). Posição de figurante nunca vai.
- Jogador (R0.2a): `Token.vida` fica fora do `tokenForPlayer` e `gente` é `fica` no recorte. Os figurantes chegam só
  pela `vida.gente` da tela (`[n, x, y, ang, aparência]`, `lib/nevoa/genteParaJogador.ts`): só os à vista dela, com
  número sorteado por aparição, nunca o id nem o total. O app põe a gente no mundo da sala (`mundoComAGenteDaVida`, em
  `stores/vidaStore.ts`) e avisa a ponte a cada tique; quem recorta é `net/vidaNoHost.ts`. A página guarda
  `state.gente` e ainda não desenha (R0.3). A aparência sai de um hash do id até o R1.3 dar a de verdade.

## Como testar
- `cd client; npx vitest run src/lib/vida/` e `npx vitest run src/stores/vidaStore.test.ts`.
