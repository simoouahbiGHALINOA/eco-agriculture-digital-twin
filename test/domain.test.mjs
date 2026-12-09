import test from "node:test";
import assert from "node:assert/strict";
import { advanceField, createField, FIELD_LIMITS } from "../src/domain.mjs";

const fieldFixture = () => createField({
  id: "field-north-7",
  name: "North parcel",
  areaHa: 42,
  initialState: { soilMoisturePct: 40, soilTemperatureC: 19, nitrogenPpm: 75 }
});

test("the same field and weather inputs produce the same next state", () => {
  const field = fieldFixture();
  const weather = { rainMm: 12, irrigationMm: 3, evapotranspirationMm: 4, nitrogenAddedPpm: 8 };

  const first = advanceField(field, weather);
  const second = advanceField(field, weather);

  assert.deepEqual(first, second);
  assert.deepEqual(first.state, {
    soilMoisturePct: 49.3,
    soilTemperatureC: 18.7,
    nitrogenPpm: 82.04
  });
  assert.equal(first.revision, 1);
  assert.equal(field.revision, 0);
});

test("field creation and simulation clamp state and reject out-of-range controls", () => {
  const saturated = advanceField(
    createField({
      id: "field-east-2",
      name: "East parcel",
      areaHa: 10,
      initialState: { soilMoisturePct: 99, soilTemperatureC: 59, nitrogenPpm: 1_990 }
    }),
    { rainMm: 500, nitrogenAddedPpm: 500, temperatureChangeC: 25 }
  );
  assert.equal(saturated.state.soilMoisturePct, FIELD_LIMITS.soilMoisturePct.max);
  assert.equal(saturated.state.soilTemperatureC, FIELD_LIMITS.soilTemperatureC.max);
  assert.equal(saturated.state.nitrogenPpm, FIELD_LIMITS.nitrogenPpm.max);

  assert.throws(
    () => createField({ id: "too-large", name: "Large", areaHa: 200_001 }),
    /areaHa/
  );
  assert.throws(() => advanceField(fieldFixture(), { rainMm: -1 }), /rainMm/);
  assert.throws(() => advanceField(fieldFixture(), { rainfallMm: 2 }), /unknown environment controls/);
  assert.throws(() => advanceField(fieldFixture(), { toString: "unexpected" }), /unknown environment controls/);
});

test("observation history remains bounded while revision and current state advance", () => {
  let field = fieldFixture();
  for (let count = 0; count < FIELD_LIMITS.observations + 4; count += 1) {
    field = advanceField(field, { irrigationMm: 0.1 });
  }
  assert.equal(field.revision, FIELD_LIMITS.observations + 4);
  assert.equal(field.observations.length, FIELD_LIMITS.observations);
  assert.equal(field.observations[0].revision, 5);
  assert.ok(field.observations.every((entry) => entry.state.soilMoisturePct <= 100));
});
