import strings from "@milaboratories/strings";
import { createPlDataTableStateV2, DataModelBuilder } from "@platforma-sdk/model";
import { kind } from "@platforma-open/milaboratories.embedding-clustering.kind";
import type { BlockData } from "./types";
import { clampCpu, DEFAULT_MIN_SEQUENCE_SUPPORT } from "./types";

/**
 * The state a new block starts in. A block seeded from params starts in
 * `applyParams(initBlockData(), params)`, which writes them over these defaults.
 */
export function initBlockData(): BlockData {
  return {
    customBlockLabel: "",
    subtitleLabel: "",
    datasetRef: undefined,
    filterRef: undefined,
    embeddingRef: undefined,
    sequencesRef: [],
    minClusterSize: 2, // HDBSCAN; fixed small default, not scaled with N
    rescueNoise: true,
    minSequenceSupport: DEFAULT_MIN_SEQUENCE_SUPPORT,
    maxClusterSize: undefined,
    mem: undefined,
    cpu: undefined,
    tableState: createPlDataTableStateV2(),
    graphStateBubble: {
      title: "Most abundant clusters",
      template: "bubble",
      currentTab: null,
      layersSettings: {
        bubble: {
          normalizationDirection: null,
        },
      },
    },
    alignmentModel: {},
    graphStateHistogram: {
      title: strings.titles.histogram,
      template: "bins",
      currentTab: null,
      layersSettings: {
        bins: { fillColor: "#99e099" },
      },
      axesSettings: {
        axisY: {
          axisLabelsAngle: 90,
          scale: "log",
        },
        other: { binsCount: 30 },
      },
    },
  };
}

// Data saved before the label was computed without the UI.
type BlockDataV3 = Omit<BlockData, "subtitleLabel"> & {
  defaultBlockLabel: string;
};

export const blockDataModel = new DataModelBuilder({ kind })
  .from<BlockDataV3>("v1")
  // v2: the clustering step uses at most MAX_CPU cores; clamp a larger cpu saved by an earlier version.
  .migrate<BlockDataV3>("v2", (v1) => ({ ...v1, cpu: clampCpu(v1.cpu) }))
  // v3: the minimal sequence support filter (maximum cluster size stays off: undefined).
  .migrate<BlockDataV3>("v3", (v2) => ({
    ...v2,
    minSequenceSupport: v2.minSequenceSupport ?? DEFAULT_MIN_SEQUENCE_SUPPORT,
  }))
  // v4: the old label mixed the embedding column's result-pool label with settings; the settings
  // part is recomputed from data, and the column part returns once the block is opened.
  .migrate<BlockData>("v4", ({ defaultBlockLabel: _, ...rest }) => ({
    ...rest,
    subtitleLabel: "",
  }))
  .init(() => initBlockData());
