import { ML, awaitStableState, tplTest } from "@platforma-sdk/test";
import { deepStrictEqual } from "node:assert";
import { resolve } from "node:path";

const sample = { name: "pl7.app/sampleId", type: "String" };
const key = { name: "pl7.app/vdj/clonotypeKey", type: "String", domain: { dataset: "test" } };
const sequence = { kind: "PColumn", valueType: "String", axesSpec: [key] };
const specs = {
  abundance: { kind: "PColumn", name: "test/count", valueType: "Int", axesSpec: [sample, key] },
  sequence_0: { ...sequence, name: "test/first" },
  sequence_1: { ...sequence, name: "test/second" },
  clonotypeKeyLabel: { ...sequence, name: "test/label" },
  embedding: {
    kind: "PColumn",
    name: "test/matrix",
    valueType: "Double",
    annotations: { "pl7.app/label": "embedding" },
    axesSpec: [
      { ...key, annotations: { "pl7.app/label": "clonotypeKey" } },
      { name: "test/dim", type: "String", annotations: { "pl7.app/label": "embeddingDim" } },
    ],
  },
  subset: {
    ...sequence,
    name: "pl7.app/tag",
    valueType: "Int",
    annotations: { "pl7.app/isSubset": "true" },
  },
};

const cases = [
  {
    axes: ["sampleId", "clonotypeKey"],
    headers: ["abundance", "sequence_0", "sequence_1", "clonotypeKeyLabel"],
  },
  { axes: ["clonotypeKey", "embeddingDim"], headers: ["embedding"] },
];

for (const { axes, headers } of cases) {
  tplTest.skipIf(!process.env.PL_ADDRESS)(
    `full and filtered exports match SDK builders for ${headers.join(", ")}`,
    { timeout: 360000 },
    async ({ helper, driverKit }) => {
      const result = await helper.renderTemplate(
        false,
        {
          type: "from-file",
          path: resolve(
            import.meta.dirname,
            "../../workflow/dist/tengo/tpl/test.export-table.test.plj.gz",
          ),
        },
        ["plain", "filtered", "plainReference", "filteredReference"],
        (tx) => {
          const json = (value: unknown) => tx.createValue(ML.Pl.JsonObject, JSON.stringify(value));
          const column = (keyLength: number, data: Record<string, number | string>) => {
            const ref = tx.createStruct(
              { name: "PColumnData/Json", version: "1" },
              JSON.stringify({ keyLength, data }),
            );
            tx.lockInputs(ref);
            return ref;
          };
          return {
            specs: json(specs),
            axes: json(axes),
            headers: json(headers),
            ram: json((headers[0] === "embedding" ? 16 : 32) * 2 ** 30),
            format: json(headers[0] === "embedding" ? "parquet" : "tsv"),
            embedding: column(2, { '["k1","0"]': 0.25, '["k2","0"]': 0.75, '["k2","1"]': 0.5 }),
            abundance: column(2, {
              '["s1","k1"]': 1,
              '["s1","k2"]': 2,
              '["s2","k2"]': 3,
              '["s2","k3"]': 4,
            }),
            sequence_0: column(1, { '["k1"]': "foo", '["k2"]': "bar" }),
            sequence_1: column(1, { '["k2"]': "baz", '["k3"]': "qux" }),
            clonotypeKeyLabel: column(1, { '["k1"]': "one", '["k3"]': "three" }),
            subset: column(1, { '["k2"]': 1, '["k3"]': 1, '["k4"]': 1 }),
          };
        },
      );
      const bytes = async (
        output: "plain" | "filtered" | "plainReference" | "filteredReference",
      ) => {
        const handle = await awaitStableState(
          result.computeOutput(output, (acc, ctx) =>
            acc ? driverKit.blobDriver.getOnDemandBlob(acc.persist(), ctx).handle : undefined,
          ),
          300000,
        );
        return driverKit.blobDriver.getContent(handle!);
      };
      for (const mode of ["plain", "filtered"] as const) {
        deepStrictEqual(await bytes(mode), await bytes(`${mode}Reference`));
      }
    },
  );
}
