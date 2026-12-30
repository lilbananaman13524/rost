import test from "node:test";
import assert from "node:assert/strict";
import { fresh, schema } from "../src/model";
import { styles, original, styleLook, windowBounds } from "../src/room/decor";
import { finishColor, finishKeys } from "../src/room/colors";

test("Room styles and old saves validate independently", () => {
  const state = fresh();
  assert.equal(schema.parse(state).decor, undefined);
  styles.forEach((decor, index) => {
    state.look[10] = index;
    const look = styleLook(state.look);
    assert.deepEqual(schema.parse({ ...state, decor, look }).decor, decor);
  });
  assert.equal(
    schema.safeParse({ ...state, decor: { ...original, width: 421 } }).success,
    false,
  );
});

test("Window, rod and curtains fit at all size and position extremes", () => {
  for (const width of [100, 420])
    for (const height of [90, 240])
      for (const horizontal of [0, 100])
        for (const vertical of [0, 100]) {
          const { w, h, z, y } = windowBounds({
            ...original,
            width,
            height,
            horizontal,
            vertical,
          });
          assert.ok(z - w / 2 - 0.34 >= -2.85 && z + w / 2 + 0.34 <= 3);
          assert.ok(y - h / 2 - 0.175 > 0 && y + h / 2 + 0.1 < 3.125);
        }
});

test("Each finish overrides only its own color", () => {
  const state = fresh();
  state.look[36] = 1;
  for (const key of finishKeys) {
    const next = { ...state, roomColors: { [key]: "#123456" } };
    for (const other of finishKeys)
      assert.equal(
        finishColor(next, other),
        key === other ? "#123456" : finishColor(state, other),
      );
  }
});
