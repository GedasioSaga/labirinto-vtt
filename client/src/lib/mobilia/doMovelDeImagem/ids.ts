/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os ids dos móveis de imagem das 8 salas, SEM import nenhum: `tipos.ts`, que não importa nada que importe algo, os lê para o `TipoMobilia`.
 */

export const IDS_DA_TAVERNA = [
  'bancoDeEncostoAltoV2', 'canecasEJarro', 'cestoDoTeto', 'chapeuECapaNoPrego', 'estanteDeAdega',
  'reservadoMedieval', 'soleiraDeLareira',
] as const
export type IdDaTaverna = (typeof IDS_DA_TAVERNA)[number]

export const IDS_DA_SALA_DE_ESTAR = [
  'aparadorDeBaixela', 'cadeiraDeBalanco', 'mesaComTapete', 'mesaDeCentro', 'mesinhaComAbajur',
  'paraFogo', 'tvComRack', 'abajurDePe', 'dosselDoSenhor', 'espelhoDeParede',
  'pianoDeCauda', 'radioComRetratos', 'sofaDeCanto',
] as const
export type IdDaSalaDeEstar = (typeof IDS_DA_SALA_DE_ESTAR)[number]

export const IDS_DO_QUARTO = [
  'bercoDeBalanco', 'cabideDeParede', 'camaArmario', 'comoda', 'comodaComEspelho',
  'esquentadorDeCama', 'mala', 'penteadeiraComBanquinho', 'bercoDeVime', 'closetEmbutido',
  'criadoMudoModerno', 'criadoMudoModernoEspelhado', 'estradoDeDossel', 'estradoDeDosselGrande', 'penico',
  'penicoDeFerro',
] as const
export type IdDoQuarto = (typeof IDS_DO_QUARTO)[number]

export const IDS_DA_COZINHA = [
  'bancadaDeCanto', 'bancadaModular', 'bancadaModularB', 'caixaDeLenha', 'fogaoAGas',
  'fogaoALenhaDeFerro', 'ilhaDeCozinha', 'prateleiraDePratos', 'aroDeCaca', 'barraDePanelas',
  'cadeiraDeBebe', 'cepoDeCortar', 'espetoDaLareira', 'fogaoVitoriano', 'fornoDePaoDeParede',
  'trempeComPanela',
] as const
export type IdDaCozinha = (typeof IDS_DA_COZINHA)[number]

export const IDS_DO_BANHEIRO = [
  'aquecedorDeBanho', 'baciaDePes', 'baciaDePesDeZinco', 'banheiraDePes', 'caixaSanitaria',
  'caixaSanitariaAberta', 'latrinaDeBanco', 'piaDeColuna', 'piaDupla', 'baiaDePrivada',
  'bancoDeSauna', 'bancoDeSaunaComBetula', 'banheiraEmbutida', 'espelhoRedondo', 'espelhoRetangular',
  'fogaoDePedras', 'latrinaDeParede', 'mesaDeBanhoDoBebe', 'mictorioDeCalha', 'tinaComDossel',
] as const
export type IdDoBanheiro = (typeof IDS_DO_BANHEIRO)[number]

export const IDS_DA_LOJA = [
  'armarioVitrine', 'balancaDeMostrador', 'balcaoVitrine', 'balcaoVitrineB', 'gaveteiroDeBoticario',
  'gondola', 'gondolaB', 'pontaDeGondola', 'tabuaDeJanela', 'vitrineRefrigerada',
  'vitrineRefrigeradaB', 'almofarizDeChao', 'balcaoDeSoda', 'banquetaDeSoda', 'banquetaDeSodaMadeira',
  'engradados', 'escadaDeTrilho', 'escrivaninhaAlta', 'expositorGiratorio', 'fatiador',
  'geladeiraDePortaDeVidro', 'pontaDeBalcaoVitrineLeste', 'pontaDeBalcaoVitrineOeste', 'pontaDeVitrineRefrigeradaLeste', 'pontaDeVitrineRefrigeradaOeste',
  'varaDePendurar',
] as const
export type IdDaLoja = (typeof IDS_DA_LOJA)[number]

export const IDS_DA_ADEGA = [
  'barrilMesa', 'barrisEmDuasCamadas', 'cadeiraDeBarril', 'cestoDeGarrafas', 'garrafeira',
  'garrafeiraB', 'garrafeiraDupla', 'prensaDeVara', 'barrilNoCavaleteNS', 'escadaDePedra',
  'garrafeiraC', 'moinhoDeMalte', 'nichoDeCopos', 'suporteDeFunis',
] as const
export type IdDaAdega = (typeof IDS_DA_ADEGA)[number]

export const IDS_DA_OFICINA = [
  'bancaDeCarpinteiro', 'bancaDeCarpinteiroB', 'carrinhoDeFerramentas', 'escaninhoDeBarras', 'furadeiraDeColuna',
  'morsaDePoste', 'painelDeCarpinteiro', 'painelDeFerreiro', 'suporteDeTenazes', 'tabuasEncostadas',
  'tornoDeVolante', 'cavaleteDeRasparCouro', 'eixoDeTransmissao', 'estanteDePneus', 'fornalhaDeAlquimista',
  'fornoDeOleiro', 'guinchoDeMotor', 'pilhaDePneus', 'rodaDeOleiro', 'suporteDeBarrasDoTeto',
  'tearGrande',
] as const
export type IdDaOficina = (typeof IDS_DA_OFICINA)[number]

export const IDS_DA_MARINHA = [
  'torreDeComunicacoes', 'torrePequenaDeSinal', 'mastroDeAntena', 'casaDeRadio', 'posteDeFio',
  'carretelDeCabo', 'caixaDeJuncao', 'painelComunicador', 'mesaDeComunicacoes', 'painelDeBotoes',
  'mapaComLuzes', 'lanternaDeSinais', 'altoFalanteNoPoste', 'fioEsticado', 'fioNoChao',
  'boiaDeSinal', 'pratoDeSinal', 'mastroComBandeiraDaMarinha',
] as const
export type IdDaMarinha = (typeof IDS_DA_MARINHA)[number]

export const IDS_DO_CASSINO = [
  'cacaNiquelAntigo', 'cacaNiquelModerno', 'cacaNiquelPirata', 'ilhaDeCacaNiqueis', 'maquinaDePachinko',
  'fileiraDePachinko', 'painelDeKeno', 'globoDeBingo', 'mesaDoCantador', 'painelDeBingo',
  'mesaDePoquer', 'mesaDeVinteEUm', 'mesaDeRoleta', 'mesaDeDados', 'mesaDeBacara',
  'rodaDaFortuna', 'balcaoDeFichas', 'torreDeFichas', 'cadeiraDoCrupie', 'banquetaAlta',
  'cordaoDeVeludo', 'letreiroDeNeon', 'tapeteDeCassino',
] as const
export type IdDoCassino = (typeof IDS_DO_CASSINO)[number]

/** Os ids das 8 salas, na ordem das salas e dos lotes. */
export const IDS_DOS_MOVEIS_DAS_SALAS = [...IDS_DA_TAVERNA, ...IDS_DA_SALA_DE_ESTAR, ...IDS_DO_QUARTO, ...IDS_DA_COZINHA, ...IDS_DO_BANHEIRO, ...IDS_DA_LOJA, ...IDS_DA_ADEGA, ...IDS_DA_OFICINA, ...IDS_DA_MARINHA, ...IDS_DO_CASSINO] as const
export type IdDeMovelDasSalas = (typeof IDS_DOS_MOVEIS_DAS_SALAS)[number]
