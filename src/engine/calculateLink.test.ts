import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateInputNoiseDbm,
  calculateLink,
  calculateThermalNoiseFloorDbm,
  dbToLinear,
  defaultLinkInput,
  linearToDb,
} from "./index.ts";
import { exampleLinkInput, exampleStages } from "../fixtures/exampleLink.ts";
import type { LinkStage } from "./types.ts";

describe("RF link calculation", () => {
  it("returns the input power and zero gain for an empty link", () => {
    const result = calculateLink(defaultLinkInput, []);

    assert.equal(result.totalGainDb, 0);
    assert.equal(result.outputPowerDbm, defaultLinkInput.inputPowerDbm);
    assert.equal(result.warnings[0]?.code, "EMPTY_STAGE_LIST");
  });

  it("propagates power through gain and loss stages", () => {
    const result = calculateLink(exampleLinkInput, exampleStages);

    assert.equal(result.totalGainDb, 17);
    assert.equal(result.outputPowerDbm, -28);
    assert.deepEqual(result.stageResults.map((stage) => stage.outputPowerDbm), [
      -46, -26, -28,
    ]);
  });

  it("calculates cascaded noise figure with Friis formula", () => {
    const result = calculateLink(exampleLinkInput, exampleStages);

    assert.ok(result.cascadedNoiseFigureDb !== undefined);
    assert.equal(result.cascadedNoiseFigureDb.toFixed(2), "2.52");
  });

  it("infers passive noise figure from insertion loss", () => {
    const result = calculateLink(exampleLinkInput, exampleStages);

    assert.equal(result.stageResults[0].noiseFigureDb, 1);
    assert.equal(result.stageResults[2].noiseFigureDb, 2);
  });

  it("identifies the limiting output P1dB stage", () => {
    const result = calculateLink(exampleLinkInput, exampleStages);

    assert.equal(result.inputP1dBDbm, -9);
    assert.equal(result.outputP1dBDbm, 8);
    assert.equal(result.compressionMarginDb, 36);
    assert.equal(result.limitingStageId, "stage-2");
  });

  it("limits compressed stage output and propagates the clipped power downstream", () => {
    const stages: LinkStage[] = [
      {
        id: "lna",
        name: "LNA",
        type: "amplifier",
        gainDb: 20,
        noiseFigureDb: 1.5,
        outputP1dBDbm: 10,
      },
      {
        id: "filter",
        name: "Filter",
        type: "filter",
        gainDb: -2,
        outputP1dBDbm: 50,
      },
      {
        id: "mixer",
        name: "Mixer",
        type: "mixer",
        gainDb: -9,
        noiseFigureDb: 9,
        outputP1dBDbm: 12,
      },
    ];

    const result = calculateLink({ ...defaultLinkInput, inputPowerDbm: -8 }, stages);

    assert.equal(result.smallSignalGainDb, 9);
    assert.equal(result.idealOutputPowerDbm, 1);
    assert.equal(result.stageResults[0].idealOutputPowerDbm, 12);
    assert.equal(result.stageResults[0].outputPowerDbm, 10);
    assert.equal(result.stageResults[0].compressionDb, 2);
    assert.deepEqual(result.stageResults.map((stage) => stage.outputPowerDbm), [10, 8, -1]);
    assert.equal(result.totalGainDb, 7);
    assert.equal(result.outputPowerDbm, -1);
    assert.equal(result.outputP1dBDbm, -1);
    assert.equal(result.compressionMarginDb, -2);
    assert.equal(
      result.warnings.some((warning) => warning.code === "COMPRESSED_STAGE"),
      true,
    );
  });

  it("warns when active noise figure data is missing", () => {
    const stages: LinkStage[] = [
      {
        id: "amp-1",
        name: "Amp",
        type: "amplifier",
        gainDb: 12,
      },
    ];

    const result = calculateLink(defaultLinkInput, stages);

    assert.equal(result.cascadedNoiseFigureDb, undefined);
    assert.equal(
      result.warnings.some((warning) => warning.code === "MISSING_NOISE_FIGURE"),
      true,
    );
  });

  it("leaves link P1dB empty when every stage lacks OP1dB", () => {
    const stages: LinkStage[] = [
      {
        id: "cable-1",
        name: "Cable",
        type: "cable",
        gainDb: -1,
      },
    ];

    const result = calculateLink(defaultLinkInput, stages);

    assert.equal(result.inputP1dBDbm, undefined);
    assert.equal(result.outputP1dBDbm, undefined);
    assert.equal(
      result.warnings.some((warning) => warning.code === "MISSING_P1DB"),
      true,
    );
  });

  it("converts between dB and linear values", () => {
    assert.equal(dbToLinear(20), 100);
    assert.equal(linearToDb(100), 20);
  });

  it("calculates thermal and input noise", () => {
    assert.equal(calculateThermalNoiseFloorDbm(1).toFixed(2), "-114.00");
    assert.equal(calculateInputNoiseDbm(1, 2.5).toFixed(2), "-111.50");
  });
});
