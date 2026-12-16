/**
 * Caracterização do `types/map.ts` antes do corte da Fase 3 (12/12/2026). O arquivo é quase todo
 * tipo: o único valor em tempo de execução é `LAYER_IDS`, preso aqui com a ordem de hoje. A lista
 * `TodosOsTiposDoMapa` prende, pelo `tsc`, que o `map.ts` continua exportando cada um dos 198 tipos
 * que exportava, mesmo os que nenhum outro arquivo usa; ela foi gerada do arquivo inteiro, antes de
 * mover qualquer pedaço para `types/mapa/`.
 */
import { describe, expect, it } from 'vitest'
import * as mapa from './map'

type TodosOsTiposDoMapa = [
  mapa.LayerId, mapa.CamadaPadraoId, mapa.CamadaLivreId, mapa.CamadaId, mapa.CamadaDef, mapa.ModeloDeCamadas,
  mapa.CamadaDoJogador, mapa.NaCamada, mapa.WallThicknessPreset, mapa.WallThickness, mapa.FeitioDaParede,
  mapa.MaterialDaParede, mapa.AcabamentoDaParede, mapa.Wall, mapa.DoorKind, mapa.DoorState, mapa.DoorSide,
  mapa.RegraDeEstado<string>, mapa.EfeitoDeEstado<string>, mapa.EfeitoNaPorta, mapa.EfeitoNaZona,
  mapa.EfeitoNaLuz, mapa.Light, mapa.RegionPoint, mapa.RoomMeta, mapa.PlayerSecret, mapa.NoPiso,
  mapa.AlturaDoPiso, mapa.AlturaDeUmPiso, mapa.IdDoTema, mapa.EscolhaDoTema, mapa.TemaDeUmPiso, mapa.PinKind,
  mapa.PinDestination, mapa.PinExitLabel, mapa.ExitPassage, mapa.PinExit, mapa.PinPassage, mapa.PinPass,
  mapa.PinBlockReason, mapa.CabineNaParada, mapa.PinIcon, mapa.PinItem, mapa.DadosDoItem,
  mapa.RequisitosNaVaga, mapa.EfeitoDoItem, mapa.PecasDoEfeito, mapa.ValorDasPecas, mapa.LuzDoItem,
  mapa.CarriedItem, mapa.PinLockForm, mapa.PinLock, mapa.PinLockPublic, mapa.PinColecao,
  mapa.FonteNoPreludio, mapa.Pin, mapa.LojaItem, mapa.PinCard, mapa.ConcealZone, mapa.HazardKind,
  mapa.Hazard, mapa.AreaTriggerKind, mapa.AreaTrigger, mapa.ConveyorDirection, mapa.Conveyor, mapa.Region,
  mapa.RegionSplitDirection, mapa.RegionSplit, mapa.TokenHealth, mapa.TokenCondition, mapa.PrazoDeCondicao,
  mapa.CondicaoPropria, mapa.OrigemDaCondicao, mapa.RegraDaCondicao, mapa.TokenWatch, mapa.TokenVehicle,
  mapa.WatchAlert, mapa.TokenPatrol, mapa.ModoDaPatrulha, mapa.PontoDaPatrulha, mapa.PassoDaPatrulha,
  mapa.TipoDePassoDaPatrulha, mapa.Token, mapa.TokenAboard, mapa.TokenCompanion, mapa.RotinaDoNpc,
  mapa.PostoDaRotina, mapa.TokenContract, mapa.TipoDeArmadilha, mapa.ArmadilhaDoObjeto, mapa.ItemNoConteudo,
  mapa.AberturaDoObjeto, mapa.ConteudoDoObjeto, mapa.Prop, mapa.TipoMobilia, mapa.VistaMobilia,
  mapa.FormaDoTapete, mapa.FormaDosPratos, mapa.FogoDoMovel, mapa.FormaDaPilha, mapa.FormaGravadaDaPilha,
  mapa.FormaDoChafariz, mapa.AguaDoChafariz, mapa.FormaGravadaDoChafariz, mapa.VentoDoMovel,
  mapa.FormaDoMoinho, mapa.FormaGravadaDoVento, mapa.FormaDaPonte, mapa.FormaGravadaDaPonte,
  mapa.FormaDaCova, mapa.FormaGravadaDaCova, mapa.FormaGravadaDaMontanha, mapa.FormaGravadaDaPintura,
  mapa.ImagemDaPintura, mapa.DrawingPoint, mapa.DrawingCap, mapa.FreehandTexture, mapa.DrawingDash,
  mapa.PontosChave, mapa.PassagemDaParede, mapa.ParedesDoDesenho, mapa.ComParedesAoRedor, mapa.ComTrava,
  mapa.Drawing, mapa.StairDirection, mapa.StairShape, mapa.StairSegment, mapa.Stair, mapa.MaterialDaEscada,
  mapa.TomDaMadeiraDaEscada, mapa.EstadoDoMetalDaEscada, mapa.FeitioDaPedraDaEscada, mapa.FloorShape,
  mapa.FloorNoise, mapa.FloorModifiers, mapa.FloorPiece, mapa.TipoDeAgua, mapa.CorProntaDaAgua,
  mapa.RecorteDaAgua, mapa.TracoDeAreia, mapa.Agua, mapa.FloorStyle, mapa.MapLine, mapa.MapMarker,
  mapa.MarcaRumo, mapa.MarcaNoLugar, mapa.MapFrame, mapa.FogState, mapa.MapBackground, mapa.GridShape,
  mapa.EncaixeNaGrade, mapa.GridSettings, mapa.MapScale, mapa.MeasurementMode, mapa.MovementRules,
  mapa.Periodo, mapa.AmbienteDoPeriodo, mapa.LugarDoDesafio, mapa.TipoDoLugarDoDesafio,
  mapa.OutroLugarDoDesafio, mapa.QuemChamaODesafio, mapa.Desafio, mapa.MapData, mapa.ModoDoPenhasco,
  mapa.AlturaDoPenhasco, mapa.TracoDePenhasco, mapa.AlturaDoBarranco, mapa.MaterialDoBarranco,
  mapa.RiscoDeBarranco, mapa.QuadradoAlto, mapa.RampaDeBarranco, mapa.BrilhoDoAbismo, mapa.Abismo,
  mapa.QuadradoDoAbismo, mapa.AbismoPintado, mapa.BarrancoDoMapa, mapa.PinceladaDeTextura,
  mapa.NeblinaDoMapa, mapa.QuantidadeDeParticulas, mapa.ParticulasDaCena, mapa.PinceladaDeNeblina,
  mapa.EfeitoDoAmbiente, mapa.EfeitoNoMapa, mapa.TipoDeFolhas, mapa.DirecaoDoVento, mapa.VentoDaCena,
  mapa.FrequenciaDoRelampago, mapa.AmbienteDoMapa, mapa.PinceladaDeAmbiente, mapa.AlvoDoBalde,
  mapa.AlvoDoBaldePorId, mapa.TexturaImportada, mapa.Carimbo, mapa.CarimboImportado, mapa.TipoDePerigo,
  mapa.Perigo, mapa.SceneFloor, mapa.NivelAlerta,
]

describe('types/map: o que o arquivo exporta', () => {
  // PAISAGENS (A VISTA DO JOGADOR, 16/12/2026, bf18b6e97): a lista do lado de fora, reexportada de `types/mapa/vista.ts`.
  it('os únicos valores em tempo de execução são LAYER_IDS e PAISAGENS', () => {
    expect(Object.keys(mapa)).toEqual(['LAYER_IDS', 'PAISAGENS'])
  })

  it('LAYER_IDS guarda as 9 camadas na ordem de hoje', () => {
    expect(mapa.LAYER_IDS).toEqual([
      'paredes', 'portas', 'salas', 'escadas',
      'objetos', 'decoracao', 'iluminacao', 'tokens', 'anotacoes',
    ])
  })

  it('a lista de tipos tem os 198 nomes (o tsc confere que cada um existe)', () => {
    const tamanho: TodosOsTiposDoMapa['length'] = 198
    expect(tamanho).toBe(198)
  })
})
