import type { LinkInput, LinkStage } from "../engine/index.ts";

export const exampleLinkInput: LinkInput = {
  inputPowerDbm: -45,
  bandwidthMHz: 0.03,
  temperatureK: 290,
  sourceImpedanceOhm: 50,
};

export const exampleStages: LinkStage[] = [
  {
    id: "stage-1",
    name: "Input Cable",
    model: "CABLE-001",
    type: "cable",
    gainDb: -1,
    outputP1dBDbm: 60,
  },
  {
    id: "stage-2",
    name: "LNA",
    model: "ILA-0118C",
    type: "amplifier",
    gainDb: 20,
    noiseFigureDb: 1.5,
    outputP1dBDbm: 10,
  },
  {
    id: "stage-3",
    name: "Filter",
    model: "BPF-001",
    type: "filter",
    gainDb: -2,
    outputP1dBDbm: 50,
  },
];
