import {
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type { ChangeEvent, DragEvent } from "react";
import { useMemo, useRef, useState } from "react";
import { calculateLink } from "../engine/index.ts";
import type { LinkInput, LinkStage, StageType } from "../engine/index.ts";
import { exampleLinkInput, exampleStages } from "../fixtures/exampleLink.ts";

type StageTemplate = {
  label: string;
  type: StageType;
  gainDb: number;
  noiseFigureDb?: number;
  outputP1dBDbm?: number;
};

type RfcalProjectFile = {
  version: "0.1";
  projectName: string;
  savedAt: string;
  linkInput: LinkInput;
  stages: LinkStage[];
  rangeStartStageId?: string;
  rangeEndStageId?: string;
};

const stageTemplates: StageTemplate[] = [
  { label: "Cable", type: "cable", gainDb: -1, outputP1dBDbm: 60 },
  { label: "Attenuator", type: "attenuator", gainDb: -3, outputP1dBDbm: 40 },
  { label: "Amplifier", type: "amplifier", gainDb: 15, noiseFigureDb: 2.2, outputP1dBDbm: 16 },
  { label: "Filter", type: "filter", gainDb: -2, outputP1dBDbm: 50 },
  { label: "Switch", type: "switch", gainDb: -1.2, outputP1dBDbm: 45 },
  { label: "Mixer", type: "mixer", gainDb: -7, noiseFigureDb: 7, outputP1dBDbm: 12 },
];

function formatNumber(value: number | undefined, digits = 2): string {
  return value === undefined || Number.isNaN(value) ? "-" : value.toFixed(digits);
}

function createStage(template: StageTemplate, index: number): LinkStage {
  return {
    id: `${template.type}-${Date.now()}-${index}`,
    name: template.label,
    model: "",
    type: template.type,
    gainDb: template.gainDb,
    noiseFigureDb: template.noiseFigureDb,
    outputP1dBDbm: template.outputP1dBDbm,
  };
}

function readNumber(value: string): number | undefined {
  return value === "" ? undefined : Number(value);
}

function resolveRangeIndexes(stages: LinkStage[], startStageId?: string, endStageId?: string) {
  const startIndex = Math.max(
    0,
    stages.findIndex((stage) => stage.id === startStageId),
  );
  const endIndexRaw = stages.findIndex((stage) => stage.id === endStageId);
  const endIndex = endIndexRaw < 0 ? stages.length - 1 : endIndexRaw;

  return {
    startIndex: Math.min(startIndex, endIndex),
    endIndex: Math.max(startIndex, endIndex),
  };
}

export function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [projectName, setProjectName] = useState("TRX_1_20");
  const [linkInput, setLinkInput] = useState<LinkInput>(exampleLinkInput);
  const [stages, setStages] = useState<LinkStage[]>(exampleStages);
  const [selectedStageId, setSelectedStageId] = useState<string | undefined>(exampleStages[0]?.id);
  const [rangeStartStageId, setRangeStartStageId] = useState<string | undefined>(
    exampleStages[0]?.id,
  );
  const [rangeEndStageId, setRangeEndStageId] = useState<string | undefined>(
    exampleStages.at(-1)?.id,
  );
  const [draggedStageId, setDraggedStageId] = useState<string>();

  const result = useMemo(() => calculateLink(linkInput, stages), [linkInput, stages]);
  const { startIndex, endIndex } = resolveRangeIndexes(stages, rangeStartStageId, rangeEndStageId);
  const segmentStages = stages.slice(startIndex, endIndex + 1);
  const segmentInput = useMemo(
    () => ({
      ...linkInput,
      inputPowerDbm: result.stageResults[startIndex]?.inputPowerDbm ?? linkInput.inputPowerDbm,
    }),
    [linkInput, result.stageResults, startIndex],
  );
  const segmentResult = useMemo(
    () => calculateLink(segmentInput, segmentStages),
    [segmentInput, segmentStages],
  );

  const selectedStage = stages.find((stage) => stage.id === selectedStageId);
  const selectedIndex = stages.findIndex((stage) => stage.id === selectedStageId);

  function updateStage(stageId: string, patch: Partial<LinkStage>) {
    setStages((current) =>
      current.map((stage) => (stage.id === stageId ? { ...stage, ...patch } : stage)),
    );
  }

  function updateSelectedStage(patch: Partial<LinkStage>) {
    if (selectedStageId) {
      updateStage(selectedStageId, patch);
    }
  }

  function addStage(template: StageTemplate) {
    const stage = createStage(template, stages.length);
    setStages((current) => [...current, stage]);
    setSelectedStageId(stage.id);
    setRangeEndStageId(stage.id);
    if (stages.length === 0) {
      setRangeStartStageId(stage.id);
    }
  }

  function deleteSelectedStage() {
    if (!selectedStageId) {
      return;
    }

    const nextSelection = stages[selectedIndex + 1]?.id ?? stages[selectedIndex - 1]?.id;
    setStages((current) => current.filter((stage) => stage.id !== selectedStageId));
    setSelectedStageId(nextSelection);
    if (rangeStartStageId === selectedStageId) {
      setRangeStartStageId(nextSelection);
    }
    if (rangeEndStageId === selectedStageId) {
      setRangeEndStageId(nextSelection);
    }
  }

  function duplicateSelectedStage() {
    if (!selectedStage) {
      return;
    }

    const copyStage = {
      ...selectedStage,
      id: `${selectedStage.type}-${Date.now()}`,
      name: `${selectedStage.name} Copy`,
    };
    setStages((current) => [
      ...current.slice(0, selectedIndex + 1),
      copyStage,
      ...current.slice(selectedIndex + 1),
    ]);
    setSelectedStageId(copyStage.id);
  }

  function reorderStage(sourceStageId: string, targetStageId: string) {
    if (sourceStageId === targetStageId) {
      return;
    }

    setStages((current) => {
      const sourceIndex = current.findIndex((stage) => stage.id === sourceStageId);
      const targetIndex = current.findIndex((stage) => stage.id === targetStageId);

      if (sourceIndex < 0 || targetIndex < 0) {
        return current;
      }

      const next = [...current];
      const [stage] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, stage);
      return next;
    });
  }

  function handleStageDragStart(event: DragEvent<HTMLElement>, stageId: string) {
    setDraggedStageId(stageId);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", stageId);
  }

  function handleStageDrop(event: DragEvent<HTMLElement>, targetStageId: string) {
    event.preventDefault();
    const sourceStageId = event.dataTransfer.getData("text/plain") || draggedStageId;
    if (sourceStageId) {
      reorderStage(sourceStageId, targetStageId);
      setSelectedStageId(sourceStageId);
    }
    setDraggedStageId(undefined);
  }

  function createProjectFile(): RfcalProjectFile {
    return {
      version: "0.1",
      projectName,
      savedAt: new Date().toISOString(),
      linkInput,
      stages,
      rangeStartStageId,
      rangeEndStageId,
    };
  }

  function createNewProject() {
    setProjectName("Untitled");
    setLinkInput({ ...exampleLinkInput });
    setStages([]);
    setSelectedStageId(undefined);
    setRangeStartStageId(undefined);
    setRangeEndStageId(undefined);
  }

  function saveProject() {
    const projectFile = createProjectFile();
    const blob = new Blob([JSON.stringify(projectFile, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${projectName || "Untitled"}.rfcal`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function openProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<RfcalProjectFile>;
        if (!Array.isArray(parsed.stages) || !parsed.linkInput) {
          window.alert("This file does not look like an RFCal project.");
          return;
        }

        setProjectName(parsed.projectName || file.name.replace(/\.rfcal$/i, ""));
        setLinkInput(parsed.linkInput);
        setStages(parsed.stages);
        setSelectedStageId(parsed.stages[0]?.id);
        setRangeStartStageId(parsed.rangeStartStageId ?? parsed.stages[0]?.id);
        setRangeEndStageId(parsed.rangeEndStageId ?? parsed.stages.at(-1)?.id);
      } catch {
        window.alert("RFCal could not open this project file.");
      } finally {
        event.target.value = "";
      }
    };
    reader.readAsText(file);
  }

  return (
    <main className="appShell">
      <header className="topBar">
        <div>
          <h1>RFCal</h1>
          <span>{projectName}.rfcal</span>
        </div>
        <nav className="toolbar" aria-label="Project tools">
          <button title="New project" type="button" onClick={createNewProject}>
            <FilePlus2 size={18} />
          </button>
          <button title="Open project" type="button" onClick={() => fileInputRef.current?.click()}>
            <FolderOpen size={18} />
          </button>
          <button title="Save project" type="button" onClick={saveProject}>
            <Save size={18} />
          </button>
          <button title="Export" type="button">
            <Download size={18} />
          </button>
        </nav>
        <input
          ref={fileInputRef}
          accept=".rfcal,application/json"
          className="fileInput"
          onChange={openProject}
          type="file"
        />
      </header>

      <section className="workspace">
        <aside className="libraryPanel" aria-label="Component library">
          <h2>Library</h2>
          <div className="templateList">
            {stageTemplates.map((template) => (
              <button key={template.type} type="button" onClick={() => addStage(template)}>
                <Plus size={16} />
                <span>{template.label}</span>
              </button>
            ))}
          </div>

          <div className="linkInput">
            <h2>Input</h2>
            <label>
              Pin
              <input
                type="number"
                value={linkInput.inputPowerDbm}
                onChange={(event) =>
                  setLinkInput({ ...linkInput, inputPowerDbm: Number(event.target.value) })
                }
              />
              <span>dBm</span>
            </label>
            <label>
              BW
              <input
                type="number"
                value={linkInput.bandwidthMHz}
                onChange={(event) =>
                  setLinkInput({ ...linkInput, bandwidthMHz: Number(event.target.value) })
                }
              />
              <span>MHz</span>
            </label>
          </div>
        </aside>

        <section className="canvasPanel" aria-label="RF link canvas">
          <div className="canvasHeader">
            <div>
              <h2>Link</h2>
              <span>
                {stages.length} stages · window {startIndex + 1}-{endIndex + 1}
              </span>
            </div>
            <div className="stageActions">
              <button title="Duplicate" type="button" onClick={duplicateSelectedStage}>
                <Copy size={17} />
              </button>
              <button title="Delete" type="button" onClick={deleteSelectedStage}>
                <Trash2 size={17} />
              </button>
            </div>
          </div>

          <div className="linkCanvas">
            {stages.map((stage, index) => {
              const stageResult = result.stageResults[index];
              const isSelected = stage.id === selectedStageId;
              const isRangeStart = index === startIndex;
              const isRangeEnd = index === endIndex;
              const isInRange = index >= startIndex && index <= endIndex;
              const margin = stageResult?.marginToStageOutputP1dBDb;
              const stateClass =
                margin === undefined
                  ? "missing"
                  : margin < 0
                    ? "danger"
                    : margin < 3
                      ? "warning"
                      : "normal";

              return (
                <StageCard
                  isInRange={isInRange}
                  isRangeEnd={isRangeEnd}
                  isRangeStart={isRangeStart}
                  isSelected={isSelected}
                  isDragged={stage.id === draggedStageId}
                  onDragEnd={() => setDraggedStageId(undefined)}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }}
                  onDragStart={(event) => handleStageDragStart(event, stage.id)}
                  onDrop={(event) => handleStageDrop(event, stage.id)}
                  key={stage.id}
                  onSelect={() => setSelectedStageId(stage.id)}
                  onSetEnd={() => setRangeEndStageId(stage.id)}
                  onSetStart={() => setRangeStartStageId(stage.id)}
                  onUpdate={(patch) => updateStage(stage.id, patch)}
                  stage={stage}
                  stageResult={stageResult}
                  stateClass={stateClass}
                />
              );
            })}
            <TerminalSummary result={result} segmentResult={segmentResult} />
          </div>

          <SummaryBar result={result} segmentResult={segmentResult} />
          <ResultTable
            endIndex={endIndex}
            result={result}
            stages={stages}
            startIndex={startIndex}
          />
        </section>

        <aside className="propertiesPanel" aria-label="Stage properties">
          <h2>Properties</h2>
          {selectedStage ? (
            <div className="propertyForm">
              <div className="rangeTools">
                <button type="button" onClick={() => setRangeStartStageId(selectedStage.id)}>
                  Set Start
                </button>
                <button type="button" onClick={() => setRangeEndStageId(selectedStage.id)}>
                  Set End
                </button>
              </div>
              <label>
                Name
                <input
                  value={selectedStage.name}
                  onChange={(event) => updateSelectedStage({ name: event.target.value })}
                />
              </label>
              <label>
                Model
                <input
                  value={selectedStage.model ?? ""}
                  onChange={(event) => updateSelectedStage({ model: event.target.value })}
                />
              </label>
              <label>
                Type
                <select
                  value={selectedStage.type}
                  onChange={(event) =>
                    updateSelectedStage({ type: event.target.value as StageType })
                  }
                >
                  {stageTemplates.map((template) => (
                    <option key={template.type} value={template.type}>
                      {template.label}
                    </option>
                  ))}
                </select>
              </label>
              <NumberField
                label="Gain"
                unit="dB"
                value={selectedStage.gainDb}
                onChange={(gainDb) => updateSelectedStage({ gainDb: gainDb ?? 0 })}
              />
              <NumberField
                label="NF"
                unit="dB"
                value={selectedStage.noiseFigureDb}
                onChange={(noiseFigureDb) => updateSelectedStage({ noiseFigureDb })}
              />
              <NumberField
                label="OP1dB"
                unit="dBm"
                value={selectedStage.outputP1dBDbm}
                onChange={(outputP1dBDbm) => updateSelectedStage({ outputP1dBDbm })}
              />
            </div>
          ) : (
            <p className="emptyState">No stage selected</p>
          )}
        </aside>
      </section>
    </main>
  );
}

function StageCard({
  isInRange,
  isRangeEnd,
  isRangeStart,
  isSelected,
  isDragged,
  onDragEnd,
  onDragOver,
  onDragStart,
  onDrop,
  onSelect,
  onSetEnd,
  onSetStart,
  onUpdate,
  stage,
  stageResult,
  stateClass,
}: {
  isInRange: boolean;
  isRangeEnd: boolean;
  isRangeStart: boolean;
  isSelected: boolean;
  isDragged: boolean;
  onDragEnd: () => void;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
  onSelect: () => void;
  onSetEnd: () => void;
  onSetStart: () => void;
  onUpdate: (patch: Partial<LinkStage>) => void;
  stage: LinkStage;
  stageResult: ReturnType<typeof calculateLink>["stageResults"][number] | undefined;
  stateClass: string;
}) {
  return (
    <article
      draggable
      className={`stageNode ${stateClass} ${isSelected ? "selected" : ""} ${
        isInRange ? "inRange" : ""
      } ${isDragged ? "dragging" : ""}`}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragStart={onDragStart}
      onDrop={onDrop}
      onClick={onSelect}
    >
      <div className="rangeBadges">
        <button className={isRangeStart ? "active" : ""} type="button" onClick={onSetStart}>
          START
        </button>
        <button className={isRangeEnd ? "active" : ""} type="button" onClick={onSetEnd}>
          END
        </button>
      </div>
      <div className="stageIdentity">
        <StageSymbol type={stage.type} />
        <div>
          <strong>{stage.name}</strong>
          <span>{stage.model || stage.type}</span>
        </div>
      </div>
      <div className="inlineMetrics">
        <InlineMetric
          label="Gain"
          onChange={(gainDb) => onUpdate({ gainDb: gainDb ?? 0 })}
          unit="dB"
          value={stage.gainDb}
        />
        <InlineMetric
          label="NF"
          onChange={(noiseFigureDb) => onUpdate({ noiseFigureDb })}
          unit="dB"
          value={stage.noiseFigureDb ?? stageResult?.noiseFigureDb}
        />
        <InlineMetric
          label="OP1"
          onChange={(outputP1dBDbm) => onUpdate({ outputP1dBDbm })}
          unit="dBm"
          value={stage.outputP1dBDbm}
        />
        <div className="readOnlyMetric">
          <span>Po</span>
          <strong>{formatNumber(stageResult?.outputPowerDbm)}</strong>
        </div>
      </div>
    </article>
  );
}

function StageSymbol({ type }: { type: StageType }) {
  switch (type) {
    case "amplifier":
      return (
        <svg aria-hidden="true" className="stageSymbol" viewBox="0 0 64 36">
          <path d="M4 18H14" />
          <path d="M14 5L48 18L14 31Z" />
          <path d="M48 18H60" />
        </svg>
      );
    case "attenuator":
      return (
        <svg aria-hidden="true" className="stageSymbol" viewBox="0 0 64 36">
          <path d="M4 18H14L19 10L25 26L31 10L37 26L43 10L49 18H60" />
        </svg>
      );
    case "filter":
      return (
        <svg aria-hidden="true" className="stageSymbol" viewBox="0 0 64 36">
          <path d="M4 28H15C18 28 19 8 24 8H40C45 8 46 28 49 28H60" />
          <path d="M12 28V32" />
          <path d="M52 28V32" />
        </svg>
      );
    case "switch":
      return (
        <svg aria-hidden="true" className="stageSymbol" viewBox="0 0 64 36">
          <path d="M4 24H23" />
          <path d="M25 24L45 10" />
          <path d="M43 24H60" />
          <circle cx="24" cy="24" r="2.5" />
          <circle cx="44" cy="24" r="2.5" />
        </svg>
      );
    case "mixer":
      return (
        <svg aria-hidden="true" className="stageSymbol" viewBox="0 0 64 36">
          <path d="M4 18H14" />
          <circle cx="32" cy="18" r="14" />
          <path d="M22 8L42 28" />
          <path d="M42 8L22 28" />
          <path d="M46 18H60" />
        </svg>
      );
    case "splitter_combiner":
      return (
        <svg aria-hidden="true" className="stageSymbol" viewBox="0 0 64 36">
          <path d="M4 18H25" />
          <path d="M25 18L45 7H60" />
          <path d="M25 18L45 29H60" />
        </svg>
      );
    case "cable":
    case "signal_input":
    case "output":
    default:
      return (
        <svg aria-hidden="true" className="stageSymbol" viewBox="0 0 64 36">
          <path d="M4 18H60" />
          <path d="M18 12C24 24 30 12 36 18S48 24 52 12" />
        </svg>
      );
  }
}

function InlineMetric({
  label,
  onChange,
  unit,
  value,
}: {
  label: string;
  onChange: (value: number | undefined) => void;
  unit: string;
  value: number | undefined;
}) {
  return (
    <label className="inlineMetric" onClick={(event) => event.stopPropagation()}>
      <span>{label}</span>
      <input
        type="number"
        value={value ?? ""}
        onChange={(event) => onChange(readNumber(event.target.value))}
      />
      <em>{unit}</em>
    </label>
  );
}

function NumberField({
  label,
  unit,
  value,
  onChange,
}: {
  label: string;
  unit: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        value={value ?? ""}
        onChange={(event) => onChange(readNumber(event.target.value))}
      />
      <span>{unit}</span>
    </label>
  );
}

function TerminalSummary({
  result,
  segmentResult,
}: {
  result: ReturnType<typeof calculateLink>;
  segmentResult: ReturnType<typeof calculateLink>;
}) {
  return (
    <section className="terminalNode" aria-label="Link total">
      <span>Total</span>
      <strong>{formatNumber(result.outputPowerDbm)} dBm</strong>
      <dl>
        <div>
          <dt>Gain</dt>
          <dd>{formatNumber(result.totalGainDb)} dB</dd>
        </div>
        <div>
          <dt>NF</dt>
          <dd>{formatNumber(result.cascadedNoiseFigureDb)} dB</dd>
        </div>
        <div>
          <dt>OP1</dt>
          <dd>{formatNumber(result.outputP1dBDbm)} dBm</dd>
        </div>
        <div>
          <dt>Window</dt>
          <dd>{formatNumber(segmentResult.totalGainDb)} dB</dd>
        </div>
      </dl>
    </section>
  );
}

function SummaryBar({
  result,
  segmentResult,
}: {
  result: ReturnType<typeof calculateLink>;
  segmentResult: ReturnType<typeof calculateLink>;
}) {
  const marginClass =
    result.compressionMarginDb === undefined
      ? "missing"
      : result.compressionMarginDb < 0
        ? "danger"
        : result.compressionMarginDb < 3
          ? "warning"
          : "normal";

  return (
    <section className={`summaryBar ${marginClass}`} aria-label="Link summary">
      <SummaryItem label="Total Gain" value={`${formatNumber(result.totalGainDb)} dB`} />
      <SummaryItem label="Total NF" value={`${formatNumber(result.cascadedNoiseFigureDb)} dB`} />
      <SummaryItem label="Final Pout" value={`${formatNumber(result.outputPowerDbm)} dBm`} />
      <SummaryItem label="OP1dB" value={`${formatNumber(result.outputP1dBDbm)} dBm`} />
      <SummaryItem label="Margin" value={`${formatNumber(result.compressionMarginDb)} dB`} />
      <SummaryItem label="Window Gain" value={`${formatNumber(segmentResult.totalGainDb)} dB`} />
      <SummaryItem label="Window NF" value={`${formatNumber(segmentResult.cascadedNoiseFigureDb)} dB`} />
      <SummaryItem label="Window Pout" value={`${formatNumber(segmentResult.outputPowerDbm)} dBm`} />
    </section>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ResultTable({
  endIndex,
  stages,
  result,
  startIndex,
}: {
  endIndex: number;
  stages: LinkStage[];
  result: ReturnType<typeof calculateLink>;
  startIndex: number;
}) {
  return (
    <section className="resultTableWrap" aria-label="Stage results">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Name</th>
            <th>Type</th>
            <th>Pin</th>
            <th>Gain</th>
            <th>Pout</th>
            <th>NF</th>
            <th>OP1dB</th>
            <th>Margin</th>
            <th>Cumulative</th>
          </tr>
        </thead>
        <tbody>
          {result.stageResults.map((stageResult, index) => {
            const stage = stages[index];
            const isInRange = index >= startIndex && index <= endIndex;
            return (
              <tr className={isInRange ? "rangeRow" : ""} key={stageResult.stageId}>
                <td>{index + 1}</td>
                <td>{stage.name}</td>
                <td>{stage.type}</td>
                <td>{formatNumber(stageResult.inputPowerDbm)}</td>
                <td>{formatNumber(stageResult.gainDb)}</td>
                <td>{formatNumber(stageResult.outputPowerDbm)}</td>
                <td>{formatNumber(stageResult.noiseFigureDb)}</td>
                <td>{formatNumber(stageResult.outputP1dBDbm)}</td>
                <td>{formatNumber(stageResult.marginToStageOutputP1dBDb)}</td>
                <td>{formatNumber(stageResult.cumulativeGainDb)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
