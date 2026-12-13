import { describe, expect, it } from "vitest";

import { readRunUpdate } from "./read-run-update";

describe("readRunUpdate", () => {
  it("should read a run update", () => {
    const runUpdate = { run: { id: "run-1" }, currentScenario: null };

    expect(readRunUpdate(JSON.stringify(runUpdate))).toEqual(runUpdate);
  });

  it.each(["not json", "", '{"run": {"id": "run-1"'])(
    "should give nothing for a message that cannot be read: %j",
    (messageData) => {
      expect(readRunUpdate(messageData)).toBeNull();
    },
  );
});
