import test from "node:test";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import path from "node:path";
import { createApp } from "../src/server.mjs";

test("field API creates a twin, advances a deterministic observation, and persists it", async () => {
  const dataDirectory = path.resolve("data", "digital-twin-api-check");
  const server = createApp({ dataDirectory });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const response = await fetch(`${baseUrl}/fields`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: "field-api-1", name: "Trial plot", areaHa: 5 })
    });
    assert.equal(response.status, 201);

    const step = await fetch(`${baseUrl}/fields/field-api-1/steps`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ irrigationMm: 10 })
    });
    assert.equal(step.status, 200);
    assert.equal((await step.json()).state.soilMoisturePct, 44);

    const field = await fetch(`${baseUrl}/fields/field-api-1`);
    const saved = await field.json();
    assert.equal(saved.revision, 1);
    assert.equal(saved.observations.length, 1);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(dataDirectory, { recursive: true, force: true });
  }
});
