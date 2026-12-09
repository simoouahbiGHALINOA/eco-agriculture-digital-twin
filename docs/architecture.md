# Agriculture digital twin architecture

## Data flow

```text
POST /fields                 POST /fields/:id/steps
      |                               |
      v                               v
createField(input)             advanceField(twin, controls)
      |                               |
      +-------------> JSON store <----+
                         |
                         v
             GET /fields/:id (state + bounded history)
```

## Deterministic field state

A field aggregate stores its identity and area, a non-negative integer revision, current soil readings, and up to 256 observations. Defaults are soil moisture `35%`, temperature `18°C`, and nitrogen `80 ppm`.

The permitted state ranges are:

| Reading | Bounds |
|---|---:|
| Parcel area | 0.01–200,000 ha |
| Soil moisture | 0–100% |
| Soil temperature | −10–60 °C |
| Nitrogen | 0–2,000 ppm |
| Retained observations | 256 |

Simulation controls are also bounded: each water input is 0–500 mm, nitrogen addition is 0–500 ppm, and temperature change is −25–25 °C. Water changes moisture by `0.8 × rain + 0.9 × irrigation − 0.75 × evapotranspiration`; nitrogen changes by `addition − 0.08 × rain`; soil temperature changes by the supplied temperature delta less `0.02 × (rain + irrigation)`. Results are clamped and rounded to two decimal places. These fixed illustrative coefficients make replay reproducible; they are not calibrated agricultural constants.

## Service and persistence

The domain module is pure: it consumes current state and control values and returns a new aggregate without mutating the caller's object or reading time. The server validates request size and JSON shape, serializes read-modify-write transactions within one process, and atomically renames a temporary sibling file into the JSON collection path.

## Quality checks

`npm run lint` syntax-checks the modules and tests. `npm test` covers deterministic replay, input and state bounds, history retention, and the HTTP persistence boundary. `npm run build` verifies modules load without starting the listener.
