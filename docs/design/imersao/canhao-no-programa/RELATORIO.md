# Canhão que atira no programa (ideia 18), volta 2 do conselho, 16/12/2026

Para o conselho comparar com o protótipo aprovado (`docs/design/imersao/canhao/`). A volta 1 (15/12) foi negada: as regras do tiro ficaram melhores que no protótipo, mas o tiro em si ficou pior. Esta volta mexe só no tiro na tela, no canhão de cima e nas provas.

## As folhas

Todas saem da jornada `client/e2e/canhao-jornada.spec.ts`, com `LAB_PRINTS` apontando para esta pasta (só cliques, nenhum estado forçado).

- `canhao-folha-de-contato.png`: o tiro do morteiro no app do mestre, 14 quadros de 0,01 s a 2,01 s, com o tempo embaixo de cada um.
- `canhao-folha-da-mira.png`: 10 quadros de 150 em 150 ms depois de "Pegar o canhão" (a mira entra girando, vem até a Lara e firma), com a barra do canhão no recorte. O último quadro tem o mouse além das 14 casas: a mira para na beira, fica vermelha e mostra "Longe demais".
- `canhao-lado-a-lado.png`: protótipo × programa antes (b22c6e890) × programa agora, em três linhas: o canhão de cima, a mira e a queda. O canhão de cima está no recorte de 3 casas, em pixel de tela (sem ampliar), câmera 0,92, sem seleção (o print sai antes do primeiro clique).
- `canhao-de-cima-antes.png` e `canhao-de-cima-agora.png`: os dois recortes do canhão de cima, soltos.
- `canhao-04-a-lara-ve-a-queda-1280.png`: a tela da jogadora (a Bia, com a Lara) logo depois da queda: a cratera ao lado da ficha.
- `canhao-05-a-ana-no-escuro.png`: o 2º teste. O canhão inimigo atira do escuro, atrás da parede (o mapa de `hostSession.canhaoNoEscuro.test.ts`: parede em x = 15, canhão em x = 25). São 6 quadros do mapa da Ana, de 150 em 150 ms: a faixa vermelha só no pedaço que cai na luz dela (para na parede), a frase "Vai cair aqui. Corra!" junto da queda, a queda, e nunca a boca do canhão.
- `canhao-06-carta-antes-de-nao-vale.png` e `canhao-07-carta-depois-de-nao-vale.png`: a carta inteira antes e depois de "Não vale". Depois dela, a carta diz "Não valeu." e não tem "Desfazer o tiro".

## O que mudou nesta volta

1. **Fogo na boca e rastro** (`client/src/lib/canhao/desenhoDoTiro.ts`, `desenharBoca`, `ondeEstaABala`). O clarão de fogo na boca dura 0,16 s. A nuvem sai para a frente, cresce e some em 0,9 s, como de 3,00 a 3,90 s no protótipo, no tamanho de cada especialidade (`efeitos.js:62`). A bala em voo, no arco e na reta, deixa um rastro curto com as 5 últimas posições (de 30 em 30 ms), cada uma mais apagada. A boca só aparece com o canhão à vista: a jogadora no escuro não recebe a `origem`.
2. **A queda que assenta.** A fumaça e a poeira sobem, abrem e somem até 1,6 s. Cada nuvem tem a beira macia (o miolo cheio e a beira some), e não fica mais disco cinza parado. A marca virou cratera (`desenharCratera`): miolo escuro e torto, anel claro da terra jogada e 8 a 10 raios irregulares sorteados pela semente da bala, iguais no mestre e na jogadora. Ela fica inteira até 1,8 s e apaga no resto da queda. A mira do mestre some depois do tiro e volta 0,8 s depois da última queda (`escondeMiraAte` em `client/src/doApp/canhaoNoEditor.tsx`).
3. **O canhão de cima se lê como canhão** (`client/src/texturas/meioTermo/moveis/morteiroDeCerco.ts`). A boca encolheu: o lábio foi de 36,4 para 24 e a alma, de 22,4 para 14. O corpo ficou mais comprido e afina até a boca: a boca vai de 34 para 48 ao comprido. Agora o cano é mais comprido que a boca, e a boca é menor que a barriga. A bala do `carregado` acompanhou a boca (raio 13,4).
4. **A barra do canhão aparece.** Ela estava atrás do chip da cena, porque os dois ficam centrados no alto. Agora fica logo abaixo dele (`client/src/components/canhao/canhao.css`, `.lb-canhao-topo`).
5. **A frase da jogadora.** "Vai cair aqui. Corra!" (`rotulosDoCanhao.ts`, `VAI_CAIR_CORRA`) aparece junto da ponta da faixa mais perto da queda, até a bala cair. Só sai quando o tiro tem faixa, ou seja, na tela da jogadora com o canhão inimigo. O recorte pela luz (`net/canhaoNoHost.ts`) não mudou.

## O que não mudou (por ordem do brief)

A carta com Aplicar e Não vale, e o dano só no clique. O recorte pela luz e o teste de vazamento. A mira que segue o mouse com peso. As 6 especialidades e o tremor único.

## Provas

- Jornada só por cliques, `client/e2e/canhao-jornada.spec.ts`: 2 testes verdes em 35,7 s (o morteiro com a carta, e o canhão inimigo no escuro).
- O "antes" do canhão de cima saiu de uma rodada da mesma jornada com o `morteiroDeCerco.ts` de b22c6e890 posto no lugar e `LAB_ANTES=1`. Depois o arquivo voltou e ganhou a mudança.
- `tsc --noEmit` do app: zero erro. `node scripts/guarda-do-codigo.cjs`: GUARDA OK.
- Caracterização da mobília (`lib/doMobilia/mobilia.caracterizacao.test.ts`): verde sem regravar. O hash guardado lá não depende do desenho do cano.

## O que ficou de fora

- **A munição.** Não há estado de recarga. O `FOLEGO_MS` é só o intervalo entre dois tiros. Fica anotada no `PEDIDOS.md`.
- **As fotos do tiro ainda mostram as alças do morteiro selecionado.** Com o canhão pego, o clique no mapa atira, então não dá para tirar a seleção sem largar o canhão. Mudar isso (largar a seleção ao pegar) é decisão do dono.
- A jogadora pegar o canhão do grupo, o dano do canhão no balanceador e o som do tiro, como na volta 1.
