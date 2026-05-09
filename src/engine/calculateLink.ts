import { dbToLinear, linearToDb, mhzToHz } from "./conversions.ts";
import type {
  CalculationWarning,
  LinkInput,
  LinkResult,
  LinkStage,
  StageResult,
  StageType,
} from "./types.ts";

const PASSIVE_LOSS_TYPES = new Set<StageType>([
  "cable",
  "attenuator",
  "filter",
  "switch",
  "splitter_combiner",
]);

export function calculateLink(input: LinkInput, stages: LinkStage[]): LinkResult {
  const warnings: CalculationWarning[] = [];

  if (stages.length === 0) {
    warnings.push({
      code: "EMPTY_STAGE_LIST",
      message: "No stages are present; returning the input power and 0 dB gain.",
    });

    return {
      totalGainDb: 0,
      smallSignalGainDb: 0,
      idealOutputPowerDbm: input.inputPowerDbm,
      outputPowerDbm: input.inputPowerDbm,
      stageResults: [],
      warnings,
    };
  }

  const stageResults = calculateStageResults(input, stages);
  const totalGainDb = stageResults.at(-1)?.cumulativeGainDb ?? 0;
  const smallSignalGainDb = stageResults.at(-1)?.smallSignalCumulativeGainDb ?? 0;
  const outputPowerDbm = stageResults.at(-1)?.outputPowerDbm ?? input.inputPowerDbm;
  const idealOutputPowerDbm = input.inputPowerDbm + smallSignalGainDb;
  const p1dBResult = calculateP1dB(
    stages,
    stageResults,
    smallSignalGainDb,
    idealOutputPowerDbm,
  );
  const cascadedNoiseFigureDb = calculateCascadedNoiseFigure(stages, warnings);
  stageResults
    .filter((stageResult) => stageResult.compressionDb > 0)
    .forEach((stageResult) => {
      warnings.push({
        code: "COMPRESSED_STAGE",
        message: `Stage ${stageResult.index + 1} is operating beyond output P1dB.`,
        stageId: stageResult.stageId,
      });
    });

  if (p1dBResult.inputP1dBDbm === undefined) {
    warnings.push({
      code: "MISSING_P1DB",
      message: "No output P1dB values are available, so link P1dB was not calculated.",
    });
  }

  return {
    totalGainDb,
    smallSignalGainDb,
    idealOutputPowerDbm,
    outputPowerDbm,
    cascadedNoiseFigureDb,
    ...p1dBResult,
    stageResults,
    warnings,
  };
}

export function calculateThermalNoiseFloorDbm(bandwidthMHz: number): number {
  return -174 + 10 * Math.log10(mhzToHz(bandwidthMHz));
}

export function calculateInputNoiseDbm(
  bandwidthMHz: number,
  cascadedNoiseFigureDb: number,
): number {
  return calculateThermalNoiseFloorDbm(bandwidthMHz) + cascadedNoiseFigureDb;
}

function calculateStageResults(input: LinkInput, stages: LinkStage[]): StageResult[] {
  let currentInputPowerDbm = input.inputPowerDbm;
  let cumulativeGainDb = 0;
  let smallSignalCumulativeGainDb = 0;

  return stages.map((stage, index) => {
    const idealOutputPowerDbm = currentInputPowerDbm + stage.gainDb;
    const outputPowerDbm =
      stage.outputP1dBDbm === undefined
        ? idealOutputPowerDbm
        : Math.min(idealOutputPowerDbm, stage.outputP1dBDbm);
    const compressionDb = idealOutputPowerDbm - outputPowerDbm;
    const effectiveGainDb = outputPowerDbm - currentInputPowerDbm;
    cumulativeGainDb += effectiveGainDb;
    smallSignalCumulativeGainDb += stage.gainDb;

    const result: StageResult = {
      stageId: stage.id,
      index,
      inputPowerDbm: currentInputPowerDbm,
      idealOutputPowerDbm,
      outputPowerDbm,
      gainDb: stage.gainDb,
      effectiveGainDb,
      cumulativeGainDb,
      smallSignalCumulativeGainDb,
      noiseFigureDb: resolveNoiseFigureDb(stage),
      outputP1dBDbm: stage.outputP1dBDbm,
      marginToStageOutputP1dBDb:
        stage.outputP1dBDbm === undefined
          ? undefined
          : stage.outputP1dBDbm - idealOutputPowerDbm,
      compressionDb,
    };

    currentInputPowerDbm = outputPowerDbm;
    return result;
  });
}

function calculateCascadedNoiseFigure(
  stages: LinkStage[],
  warnings: CalculationWarning[],
): number | undefined {
  let cumulativeGainLinear = 1;
  let totalNoiseFactor = 0;

  for (const [index, stage] of stages.entries()) {
    const noiseFigureDb = resolveNoiseFigureDb(stage);

    if (noiseFigureDb === undefined) {
      warnings.push({
        code: "MISSING_NOISE_FIGURE",
        message: `Stage ${index + 1} is missing noise figure data.`,
        stageId: stage.id,
      });
      return undefined;
    }

    const stageGainLinear = dbToLinear(stage.gainDb);
    if (stageGainLinear <= 0 || !Number.isFinite(stageGainLinear)) {
      warnings.push({
        code: "INVALID_GAIN",
        message: `Stage ${index + 1} has invalid gain data.`,
        stageId: stage.id,
      });
      return undefined;
    }

    const noiseFactor = dbToLinear(noiseFigureDb);
    totalNoiseFactor +=
      index === 0 ? noiseFactor : (noiseFactor - 1) / cumulativeGainLinear;
    cumulativeGainLinear *= stageGainLinear;
  }

  return linearToDb(totalNoiseFactor);
}

function calculateP1dB(
  stages: LinkStage[],
  stageResults: StageResult[],
  smallSignalGainDb: number,
  idealOutputPowerDbm: number,
): Pick<
  LinkResult,
  "inputP1dBDbm" | "outputP1dBDbm" | "compressionMarginDb" | "limitingStageId"
> {
  let limitingStageId: string | undefined;
  let inputP1dBDbm: number | undefined;

  for (const [index, stage] of stages.entries()) {
    if (stage.outputP1dBDbm === undefined) {
      continue;
    }

    const effectiveInputP1dBDbm =
      stage.outputP1dBDbm - stageResults[index].smallSignalCumulativeGainDb;
    stageResults[index].effectiveInputP1dBDbm = effectiveInputP1dBDbm;

    if (inputP1dBDbm === undefined || effectiveInputP1dBDbm < inputP1dBDbm) {
      inputP1dBDbm = effectiveInputP1dBDbm;
      limitingStageId = stage.id;
    }
  }

  if (inputP1dBDbm === undefined) {
    return {};
  }

  const outputP1dBDbm = inputP1dBDbm + smallSignalGainDb;

  return {
    inputP1dBDbm,
    outputP1dBDbm,
    compressionMarginDb: outputP1dBDbm - idealOutputPowerDbm,
    limitingStageId,
  };
}

function resolveNoiseFigureDb(stage: LinkStage): number | undefined {
  if (stage.noiseFigureDb !== undefined) {
    return stage.noiseFigureDb;
  }

  if (PASSIVE_LOSS_TYPES.has(stage.type) && stage.gainDb < 0) {
    return -stage.gainDb;
  }

  return undefined;
}
