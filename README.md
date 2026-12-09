# ECO Agriculture Digital Twin

A deterministic, bounded field-state model for exploring how weather and field operations affect soil moisture, temperature, and nitrogen. The same field and controls always produce the same next revision; no randomness, clock, external service, or agricultural claim is hidden in the calculation.

## Run locally

Requires Node.js 20 or newer. The implementation has no third-party runtime dependencies.

```sh
npm ci
npm run lint
npm test
npm run build
npm start
```

The API listens on `http://127.0.0.1:4173`; set `PORT` to change it and `ECO_DATA_DIR` to change the JSON data directory (default: `.data/`).

## Field model

Create a field with `id`, `name`, and `areaHa`. Optional starting readings are supplied as `initialState`:

```json
{
  "id": "north-7",
  "name": "North parcel",
  "areaHa": 42,
  "initialState": {
    "soilMoisturePct": 40,
    "soilTemperatureC": 19,
    "nitrogenPpm": 75
  }
}
```

Each `POST /fields/:id/steps` accepts `rainMm`, `irrigationMm`, `evapotranspirationMm`, `nitrogenAddedPpm`, and `temperatureChangeC` (omitted controls are zero). Deterministic coefficients update the three readings; each result is clamped to its documented physical-model range. The revision is monotonic and only the latest 256 input/state snapshots are retained.

## HTTP API

- `GET /health` — service health
- `GET /fields` — list field twins
- `POST /fields` — create a field with bounded initial state
- `GET /fields/:id` — retrieve the current state and retained observations
- `POST /fields/:id/steps` — apply one bounded simulation step

```sh
curl -X POST http://127.0.0.1:4173/fields/north-7/steps \
  -H "content-type: application/json" \
  -d '{"rainMm":12,"irrigationMm":3,"evapotranspirationMm":4,"nitrogenAddedPpm":8}'
```

## Design and limitations

Domain calculations live in a pure module and can be replayed from the field state and input record. The HTTP adapter persists JSON with serialized, atomic file replacement. See [the architecture notes](docs/architecture.md) and [the interactive project guide](https://simoouahbighalinoa.github.io/eco-agriculture-digital-twin/).

This is a deterministic educational/operations model, not a crop-yield forecast or agronomic recommendation. It deliberately omits calibration to local soil, cultivar, sensor, and climate data.
