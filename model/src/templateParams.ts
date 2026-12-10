import type { BlockParams } from "@platforma-open/milaboratories.embedding-clustering.kind";
import type { PlRef } from "@platforma-sdk/model";
import { initBlockData } from "./dataModel";
import type { BlockData } from "./types";
import { clampCpu } from "./types";

/**
 * The params a project exported as a template hands the block it seeds — the inverse of
 * {@link applyParams} over every field a user sets by hand.
 *
 * `sequencesRef` travels even though the panel derives it rather than the user picking it: the
 * workflow reads it to decide whether to emit centroid and alignment columns at all, so a
 * template without it would seed a block whose output has a different shape than the one it was
 * exported from.
 *
 * `subtitleLabel` does not travel. It is the embedding column's option label, which comes from
 * the result pool of the source project; a seeded block shows the settings part of its subtitle
 * until the block is opened.
 */
export function deriveTemplateParams(data: BlockData): BlockParams {
  return {
    datasetRef: data.datasetRef,
    filterRef: data.filterRef,
    embeddingRef: data.embeddingRef,
    sequencesRef: data.sequencesRef,
    minClusterSize: data.minClusterSize,
    rescueNoise: data.rescueNoise,
    minSequenceSupport: data.minSequenceSupport,
    maxClusterSize: data.maxClusterSize,
    mem: data.mem,
    cpu: data.cpu,
    customBlockLabel: data.customBlockLabel,
  };
}

/**
 * Puts params onto block data — the inverse of {@link deriveTemplateParams}. A block created from
 * params gets them on top of the defaults; a block reconfigured by them gets them on top of its
 * current data.
 *
 * Every field the params carry is written from them; an absent one is the default a new block
 * starts with. The table, graph and alignment view state is kept. So is `subtitleLabel`, the
 * embedding's result-pool label, while the embedding stays the same; for another embedding it is
 * cleared, and the panel fills it in once the embedding options load.
 */
export function applyParams(data: BlockData, params: BlockParams): BlockData {
  const defaults = initBlockData();
  return {
    ...data,
    customBlockLabel: params.customBlockLabel ?? defaults.customBlockLabel,
    subtitleLabel: sameColumn(params.embeddingRef, data.embeddingRef) ? data.subtitleLabel : "",
    datasetRef: params.datasetRef,
    filterRef: params.filterRef,
    embeddingRef: params.embeddingRef,
    sequencesRef: params.sequencesRef ?? defaults.sequencesRef,
    minClusterSize: params.minClusterSize ?? defaults.minClusterSize,
    rescueNoise: params.rescueNoise ?? defaults.rescueNoise,
    minSequenceSupport: params.minSequenceSupport ?? defaults.minSequenceSupport,
    maxClusterSize: params.maxClusterSize,
    mem: params.mem,
    cpu: clampCpu(params.cpu), // the kind accepts more than MAX_CPU
  };
}

// Internals

/** The same column, matched as the panel matches the embedding options. */
function sameColumn(a: PlRef | undefined, b: PlRef | undefined): boolean {
  return a?.blockId === b?.blockId && a?.name === b?.name;
}
