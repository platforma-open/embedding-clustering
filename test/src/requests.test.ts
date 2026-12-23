import { awaitStableState, tplTest } from "@platforma-sdk/test";
import { deepStrictEqual } from "node:assert";
import { resolve } from "node:path";

// Build the workflow first. The second input for each step exceeds the old 256 GiB ceiling.
tplTest.skipIf(!process.env.PL_ADDRESS)(
  "clustering and result retries scale file-sized RAM on both attempts",
  async ({ helper }) => {
    const result = await helper.renderTemplate(
      false,
      {
        type: "from-file",
        path: resolve(
          import.meta.dirname,
          "../../workflow/dist/tengo/tpl/test.requests.test.plj.gz",
        ),
      },
      ["attempts"],
      () => ({}),
    );
    const attempts = await awaitStableState(
      result.computeOutput("attempts", (a) => a?.getDataAsJson()),
      30000,
    );
    const GiB = 2 ** 30;
    deepStrictEqual(attempts, {
      clustering: [1, 2, 4].map((factor) => [factor * 40 * GiB, factor * 280 * GiB]),
      results: [1, 2, 4].map((factor) => [factor * 49 * GiB, factor * 265 * GiB]),
    });
  },
);
