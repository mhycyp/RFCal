export type StageType =
  | "signal_input"
  | "cable"
  | "attenuator"
  | "amplifier"
  | "filter"
  | "switch"
  | "mixer"
  | "splitter_combiner"
  | "output";

export type LinkInput = {
  inputPowerDbm: number;
  bandwidthMHz: number;
  temperatureK: number;
  sourceImpedanceOhm: number;
};

export type LinkStage = {
  id: string;
  name: string;
  model?: string;
  type: StageType;
  gainDb: number;
  noiseFigureDb?: number;
  outputP1dBDbm?: number;
  frequencyMinMHz?: number;
  frequencyMaxMHz?: number;
  notes?: string;
};

export type StageResult = {
  stageId: string;
  index: number;
  inputPowerDbm: number;
  idealOutputPowerDbm: number;
  outputPowerDbm: number;
  gainDb: number;
  effectiveGainDb: number;
  cumulativeGainDb: number;
  smallSignalCumulativeGainDb: number;
  noiseFigureDb?: number;
  effectiveInputP1dBDbm?: number;
  outputP1dBDbm?: number;
  marginToStageOutputP1dBDb?: number;
  compressionDb: number;
};

export type LinkResult = {
  totalGainDb: number;
  smallSignalGainDb: number;
  idealOutputPowerDbm: number;
  outputPowerDbm: number;
  cascadedNoiseFigureDb?: number;
  inputP1dBDbm?: number;
  outputP1dBDbm?: number;
  compressionMarginDb?: number;
  limitingStageId?: string;
  stageResults: StageResult[];
  warnings: CalculationWarning[];
};

export type CalculationWarning = {
  code:
    | "EMPTY_STAGE_LIST"
    | "MISSING_NOISE_FIGURE"
    | "INVALID_GAIN"
    | "MISSING_P1DB"
    | "COMPRESSED_STAGE";
  message: string;
  stageId?: string;
};

export const defaultLinkInput: LinkInput = {
  inputPowerDbm: -45,
  bandwidthMHz: 1,
  temperatureK: 290,
  sourceImpedanceOhm: 50,
};
