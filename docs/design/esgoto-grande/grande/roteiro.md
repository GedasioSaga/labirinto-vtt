# Roteiro da sessão: Esgoto, o grande (T1 19/12, T2 20/12/2026)

Montado das 21h33 às 22h45 (hora do `date`). Só mecânica: personagens e história são do mestre. Vale junto com o roteiro da fatia (`fatia/roteiro.md`, passos 1 a 11), com três trocas: o passo 9 pede a roda do cofre; o relógio é "+1 na primeira entrada em cada setor novo"; as lutas da fatia viraram perigos de ambiente.

## As linhas dos 2 setores novos

12. Se o grupo achar o **suporte vazio** na sala da roda, as **marcas de arrasto** levam pela antecâmara até o Mercado.
13. Se o grupo subir a **escadaria**: primeira entrada no Mercado, **+1**.
14. Se o grupo quiser a ilha central, o canal em volta da casa está Alto: a **Descarga de emergência** baixa o canal e tranca a escadaria (o app faz). Nadar na Alta: teste com a corda; errar é 1d4 e +1.
15. Se a escadaria estiver trancada, a manivela das **Bombas** destranca a porta da enfermaria para a casa das máquinas. A enfermaria tem **gás**.
16. Se o grupo juntar as 2 placas do código (Fornalha e Eclusas), o cofre abre com 3815; arrombar custa +1 por tentativa.
17. Se o grupo subir para a **Montante**: primeira entrada **+1**.
18. Se alguém puxar o **Registro da descarga**, o app baixa o tanque e abre a comporta (−1, uma vez). Quem estiver na galeria: um "Avançar esteiras" por rodada, 5 rodadas até um nicho; quem não chegar cai pela rampa (1d6).
19. Se o grupo quiser o **croque**, o depósito é um bolsão de gás.
20. Se o grupo quiser sair pelo **portão do Castelo**: forçar com o croque (2 sucessos, +1), e você destranca; ou a engrenagem, quando existir.
21. Se o grupo descer pela **banqueta** com B em Alta, a água cobre a passarela: só passa com a Válvula de B girada.

**T1b (20/12): as engrenagens.** O passo 14 mudou: o canal nasce Baixo e a Descarga de emergência fica atrás de grade.

22. Parte 1: o grupo junta as 6 engrenagens. G1 no Beco do tanque (lock pick ou a Chave do beco, no bueiro de A), G2 no Ninho (puzzle dos canos), G3 no cofre (código), G4 no Depósito do croque (rodas 4 1 7 ou arrombar), G5 no Depósito da Fornalha, G6 na Casa de manobra das Eclusas. A placa "EIXO n" e a luz da cor marcam cada sala.
23. Se o grupo tocar uma válvula antes: "Emperrada. O eixo-mestre está parado." (o app diz só a quem tocou).
24. Parte 2: com o eixo completo, a sala de partida abre; a alavanca põe o Esgoto em Funcionando. As grades das válvulas abrem e as luzes verdes acendem.
25. As válvulas das Linhas Oeste e Leste, a Descarga de emergência e o Registro da descarga soltam uma tranca cada e acendem a luz dela (o app faz); arrombar é teste difícil.

**T2 (20/12): Fornalha e Eclusas.**

26. Se o grupo entrar na **Fornalha** (casa das máquinas ou desvio): primeira entrada **+1**. O corredor do vapor tem gás e vapor; o exaustor da casa da caldeira desliga os dois.
27. G5: os fusíveis na grade do depósito, ou o lock pick na porta da caldeira.
28. Se o grupo entrar nas **Eclusas** (relógio de pressão ou Ninho): primeira entrada **+1**. A câmara do gás é curta; o ventilador das câmaras secas desliga o gás.
29. G6: lock pick ou a Chave da manobra (pátio sul) na porta da câmara do gás, ou os fios na grade das câmaras secas.
30. Parte 2, Linha Oeste: registro do resfriamento (a ponte aparece), válvula do vapor (abre as bombas), válvula da linha (tranca O).
31. Parte 2, Linha Leste: eclusa 1 (a ponte aparece), eclusa 2 (a segunda ponte e a grade), válvula da linha (tranca E).
32. Voltas: o túnel do carvão desce ao vertedouro; a escada das Eclusas sobe ao portão do Castelo (as duas portas abrem só de lá).

## Quanto dura (conta, não medida)

Régua do plano 08: **5 minutos por sala cara** (sala com item, alavanca, válvula, ficha, objeto que muda o mundo ou selo de puzzle), tirada de uma prova só. A rota real de quem joga (`rota.ts`: as 6 engrenagens e a roda da mais perto, o eixo, a partida, a Grande Comporta, as Linhas Oeste e Leste elo por elo, as outras válvulas de tranca, a comporta-mestra e o Tri) dá **1.153 passos, 60 salas e 35 salas caras**: cerca de 2 h 55 pela régua. Ninguém jogou o mapa grande; é conta, não medida (PALPITE, a conferir no próximo teste do dono).

## Lacunas (o que você faz na mão)

- Arrombar o cofre e forçar o portão com o croque: você destranca no painel da porta.
- A onda: um "Avançar esteiras" por rodada.
- O relógio: +1 por primeira entrada, +1 por tentativa de arrombar ou forçar, −1 da descarga.
- O dano do gás: a regra do gás da fatia; os bolsões novos (Fornalha, Eclusas, Ninho) usam o mesmo gás.
- O toque da jogadora está provado (sonda da T1b, `client/e2e/esgoto/sonda-t1b.spec.ts`): o pino Alavanca e a manivela mudam o recorte dela sem clique do mestre. Se uma porta ou luz não mudar sozinha, troque o estado no painel Estados.

## Como refazer

Montador em `client/e2e/esgoto/`: `base.ts` (fatia deslocada +30, +21; a roda vai ao cofre), `mercado.ts`, `montante.ts`, `abandonado.ts` (tira as fichas de criatura, põe os perigos, os 2 bolsões de gás e os rótulos funcionais), `montar.ts` (vãos da T2/T3 e estados), `t1b.ts` e `pecasDaT1b.ts` (Esgoto, nichos, eixo, G1 a G4, trancas, textos ao teto), `t2.ts`, `fornalha.ts`, `eclusas.ts` e `pecasDaT2.ts` (T2). Ids fixos. Aceites: `provasDaT1b.ts` e `provasDaT2.ts`, nos testes "T1b" e "T2" do `provar-esgoto.spec.ts`; a rota real em `rota.ts`.

```
cd client; $env:LAB_MONTAR_ESGOTO='1'; npx playwright test e2e/esgoto/montar-esgoto.spec.ts
cd client; $env:LAB_PROVAR_ESGOTO='1'; $env:VITE_LAB_SONDA='1'; npx playwright test e2e/esgoto/provar-esgoto.spec.ts e2e/esgoto/abrir-esgoto.spec.ts
```
