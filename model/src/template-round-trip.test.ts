import { describe, expect, it } from "vitest";
import { kind } from "@platforma-open/milaboratories.embedding-clustering.kind";
import type { PTableColumnId } from "@platforma-sdk/model";
import {
  canonicalizeJson,
  createDefaultPTableParams,
  createGlobalPObjectId,
  createPlDataTableStateV2,
} from "@platforma-sdk/model";
import type { BlockParams } from "@platforma-open/milaboratories.embedding-clustering.kind";
import { initBlockData } from "./dataModel";
import { applyParams, deriveTemplateParams } from "./templateParams";
import type { BlockData } from "./types";
import { DEFAULT_MIN_SEQUENCE_SUPPORT, defaultSubtitle } from "./types";

/** Params as a template file carries them: through JSON and back through the kind's parser. */
const transport = (params: BlockParams): BlockParams =>
  kind.parseInitializationParams(JSON.parse(JSON.stringify(params)));

/** A value as it is stored: JSON, where an `undefined` field and a missing one are the same. */
const stored = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

/**
 * The three steps a project template actually takes between two blocks: the source block's
 * state is projected out, the file's params are read back by the kind, and the new block is
 * built from them over the defaults. Anything one of the three drops is a setting the user has
 * to make again.
 */
const roundTrip = (data: BlockData): BlockData =>
  applyParams(initBlockData(), transport(deriveTemplateParams(data)));

/** Anchored keys, as `sequenceOptions` mints them and `deriveSourceSeqRefs` stores them. */
const ANCHORED_IDS = [
  '{"axes":[{"anchor":"main","idx":1}],"domain":{"pl7.app/alphabet":"aminoacid","pl7.app/vdj/feature":"CDR3"},"name":"pl7.app/vdj/sequence"}',
  '{"axes":[{"anchor":"main","idx":1}],"domain":{"pl7.app/alphabet":"aminoacid","pl7.app/vdj/feature":"FR4"},"name":"pl7.app/vdj/sequence"}',
] as BlockData["sequencesRef"];

const CONFIGURED: BlockData = {
  customBlockLabel: "run 7 clusters",
  subtitleLabel: "ESM2 embedding",
  datasetRef: { __isRef: true, blockId: "b1", name: "pf/dataset" },
  filterRef: { __isRef: true, blockId: "b3", name: "pf/subset" },
  embeddingRef: { __isRef: true, blockId: "b2", name: "pf/embedding" },
  sequencesRef: ANCHORED_IDS,
  minClusterSize: 5,
  rescueNoise: false,
  minSequenceSupport: 40,
  maxClusterSize: 30,
  mem: 128,
  cpu: 8,
  tableState: createPlDataTableStateV2(),
  graphStateBubble: { title: "x", template: "bubble", currentTab: null },
  alignmentModel: {},
  graphStateHistogram: { title: "y", template: "bins", currentTab: null },
};

describe("export -> apply", () => {
  it("carries every field a user set", () => {
    const seeded = roundTrip(CONFIGURED);

    expect(seeded.datasetRef).toEqual(CONFIGURED.datasetRef);
    expect(seeded.filterRef).toEqual(CONFIGURED.filterRef);
    expect(seeded.embeddingRef).toEqual(CONFIGURED.embeddingRef);
    expect(seeded.sequencesRef).toEqual(CONFIGURED.sequencesRef);
    expect(seeded.minClusterSize).toBe(CONFIGURED.minClusterSize);
    expect(seeded.rescueNoise).toBe(CONFIGURED.rescueNoise);
    expect(seeded.minSequenceSupport).toBe(CONFIGURED.minSequenceSupport);
    expect(seeded.maxClusterSize).toBe(CONFIGURED.maxClusterSize);
    expect(seeded.mem).toBe(CONFIGURED.mem);
    expect(seeded.cpu).toBe(CONFIGURED.cpu);
    expect(seeded.customBlockLabel).toBe(CONFIGURED.customBlockLabel);
  });

  it("is stable: seeding from the seeded block changes nothing", () => {
    const once = roundTrip(CONFIGURED);
    expect(roundTrip(once)).toEqual(once);
  });

  it("survives a half-configured block, which the panel reaches and the projection must return", () => {
    const half: BlockData = {
      ...CONFIGURED,
      embeddingRef: undefined,
      sequencesRef: [],
      customBlockLabel: "",
      mem: undefined,
      cpu: undefined,
    };
    const seeded = roundTrip(half);

    expect(seeded.datasetRef).toEqual(half.datasetRef);
    expect(seeded.embeddingRef).toBeUndefined();
    expect(seeded.sequencesRef).toEqual([]);
    expect(seeded.mem).toBeUndefined();
    expect(seeded.cpu).toBeUndefined();
  });

  it("seeds a block with no params at all from the defaults", () => {
    const fresh = initBlockData();

    expect(fresh.minClusterSize).toBe(2);
    expect(fresh.rescueNoise).toBe(true);
    expect(fresh.minSequenceSupport).toBe(DEFAULT_MIN_SEQUENCE_SUPPORT);
    expect(fresh.maxClusterSize).toBeUndefined();
    expect(fresh.sequencesRef).toEqual([]);
    expect(fresh.customBlockLabel).toBe("");
    expect(fresh.datasetRef).toBeUndefined();
  });

  it("leaves the embedding label to the next pick, and keeps the settings part of the subtitle", () => {
    // The embedding column's option label comes from the source project's result pool, so it
    // does not travel; the settings part is computed from data and must already match.
    const seeded = roundTrip(CONFIGURED);

    expect(seeded.subtitleLabel).toBe("");
    expect(defaultSubtitle(seeded)).toBe(
      `mcs:${CONFIGURED.minClusterSize}, agr:${CONFIGURED.minSequenceSupport}%`,
    );
  });

  it("resets the view state rather than carrying it", () => {
    const seeded = roundTrip(CONFIGURED);

    expect(seeded.alignmentModel).toEqual({});
    expect(seeded.graphStateBubble.template).toBe("bubble");
    expect(seeded.graphStateHistogram.template).toBe("bins");
  });
});

/** Columns of the clusters table. */
const CLUSTER_SIZE: PTableColumnId = {
  type: "column",
  id: createGlobalPObjectId("clustering", "clusterSize"),
};
const SUPPORT: PTableColumnId = {
  type: "column",
  id: createGlobalPObjectId("clustering", "sequenceSupport"),
};

/** A block a user has worked in: every setting made, and view state the params do not describe. */
const WORKED_IN: BlockData = {
  ...CONFIGURED,
  // Opaque to the block: a table the user sorted, searched and hid a column of.
  tableState: {
    ...createPlDataTableStateV2(),
    stateCache: [
      {
        sourceId: "clusters",
        gridState: {
          columnVisibility: { hiddenColIds: [canonicalizeJson<PTableColumnId>(SUPPORT)] },
        },
        sorting: [{ column: CLUSTER_SIZE, ascending: false, naAndAbsentAreLeastValues: true }],
        hiddenColIds: [SUPPORT],
        sheetsState: [],
        filtersState: null,
        defaultFiltersState: null,
        searchString: "CAS",
      },
    ],
    pTableParams: { ...createDefaultPTableParams(), sourceId: "clusters" },
  },
  graphStateBubble: {
    title: "Top clusters",
    template: "bubble",
    currentTab: "settings",
    layersSettings: { bubble: { normalizationDirection: "row" } },
  },
  alignmentModel: { version: 1, widgets: ["consensus", "seqLogo"] },
  graphStateHistogram: {
    title: "Sizes",
    template: "bins",
    currentTab: null,
    axesSettings: { other: { binsCount: 50 } },
  },
};

const HALF: BlockData = {
  ...WORKED_IN,
  embeddingRef: undefined,
  subtitleLabel: "",
  sequencesRef: [],
  customBlockLabel: "",
  maxClusterSize: undefined,
  mem: undefined,
  cpu: undefined,
};

const DATA: [string, BlockData][] = [
  ["the defaults", initBlockData()],
  ["a fully configured block", CONFIGURED],
  ["a block with view state", WORKED_IN],
  ["a half-configured block", HALF],
];

const OTHER_EMBEDDING = { __isRef: true as const, blockId: "b4", name: "pf/embedding2" };

const PARAMS: [string, BlockParams][] = [
  ["no params", {}],
  ["a dataset alone", { datasetRef: CONFIGURED.datasetRef }],
  ["a configured block's params", deriveTemplateParams(CONFIGURED)],
  [
    "another embedding and settings",
    {
      datasetRef: CONFIGURED.datasetRef,
      embeddingRef: OTHER_EMBEDDING,
      sequencesRef: [ANCHORED_IDS[0]],
      minClusterSize: 3,
      rescueNoise: true,
      minSequenceSupport: 0,
      cpu: 64,
    },
  ],
];

describe("applyParams", () => {
  describe.each(DATA)("on %s", (_label, data) => {
    it("gives the data back from its own params", () => {
      expect(stored(applyParams(data, transport(deriveTemplateParams(data))))).toEqual(
        stored(data),
      );
    });

    it.each(PARAMS)("projects %s as it would onto the defaults", (_p, params) => {
      const p = transport(params);
      expect(deriveTemplateParams(applyParams(data, p))).toEqual(
        deriveTemplateParams(applyParams(initBlockData(), p)),
      );
    });
  });

  it("keeps the view state, writes every setting", () => {
    const p = transport(PARAMS[3][1]);
    const applied = applyParams(WORKED_IN, p);

    expect(applied.tableState).toEqual(WORKED_IN.tableState);
    expect(applied.graphStateBubble).toEqual(WORKED_IN.graphStateBubble);
    expect(applied.alignmentModel).toEqual(WORKED_IN.alignmentModel);
    expect(applied.graphStateHistogram).toEqual(WORKED_IN.graphStateHistogram);
    expect(stored(deriveTemplateParams(applied))).toEqual(
      stored({
        datasetRef: CONFIGURED.datasetRef,
        embeddingRef: OTHER_EMBEDDING,
        sequencesRef: [ANCHORED_IDS[0]],
        minClusterSize: 3,
        rescueNoise: true,
        minSequenceSupport: 0,
        cpu: 8, // clamped to MAX_CPU
        customBlockLabel: "",
      }),
    );
  });

  it("unsets what the params leave out rather than keeping it", () => {
    const applied = applyParams(WORKED_IN, transport({ datasetRef: CONFIGURED.datasetRef }));
    const defaults = initBlockData();

    expect(applied.filterRef).toBeUndefined();
    expect(applied.embeddingRef).toBeUndefined();
    expect(applied.sequencesRef).toEqual([]);
    expect(applied.minClusterSize).toBe(defaults.minClusterSize);
    expect(applied.rescueNoise).toBe(defaults.rescueNoise);
    expect(applied.minSequenceSupport).toBe(defaults.minSequenceSupport);
    expect(applied.maxClusterSize).toBeUndefined();
    expect(applied.mem).toBeUndefined();
    expect(applied.cpu).toBeUndefined();
    expect(applied.customBlockLabel).toBe("");
  });

  it("keeps the embedding's label for the same embedding and clears it for another", () => {
    const same = applyParams(WORKED_IN, transport(deriveTemplateParams(CONFIGURED)));
    expect(same.subtitleLabel).toBe(WORKED_IN.subtitleLabel);

    const other = applyParams(WORKED_IN, transport(PARAMS[3][1]));
    expect(other.subtitleLabel).toBe("");
  });

  it("seeds a new block as the data model's init did when it took the params", () => {
    // What `init(params)` produced before the block declared applyParams.
    expect(stored(applyParams(initBlockData(), transport(PARAMS[3][1])))).toEqual(
      stored({
        ...initBlockData(),
        datasetRef: CONFIGURED.datasetRef,
        embeddingRef: OTHER_EMBEDDING,
        sequencesRef: [ANCHORED_IDS[0]],
        minClusterSize: 3,
        rescueNoise: true,
        minSequenceSupport: 0,
        cpu: 8,
      }),
    );
    expect(stored(applyParams(initBlockData(), transport({})))).toEqual(stored(initBlockData()));
  });
});
