import assert from "node:assert/strict";
import test from "node:test";
import { lerUnhas, mm } from "../app/lib/unhas";

test("medidas de unha: arredonda e descarta o que não vale", () => {
  assert.deepEqual(lerUnhas('{"E1":13.46,"D4":9,"X1":10,"E9":10,"E2":99,"E3":"12"}'), { E1: 13.5, D4: 9 });
  assert.deepEqual(lerUnhas("não é json"), {});
  assert.deepEqual(lerUnhas("null"), {});
  assert.equal(mm(12), "12,0 mm");
});
