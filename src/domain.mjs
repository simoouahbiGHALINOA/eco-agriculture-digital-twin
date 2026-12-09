export const FIELD_LIMITS = Object.freeze({
  areaHa: Object.freeze({ min: 0.01, max: 200_000 }),
  soilMoisturePct: Object.freeze({ min: 0, max: 100 }),
  soilTemperatureC: Object.freeze({ min: -10, max: 60 }),
  nitrogenPpm: Object.freeze({ min: 0, max: 2_000 }),
  observations: 256,
  revision: 1_000_000_000
});

const controls = Object.freeze({
  rainMm: { min: 0, max: 500 },
  irrigationMm: { min: 0, max: 500 },
  evapotranspirationMm: { min: 0, max: 500 },
  nitrogenAddedPpm: { min: 0, max: 500 },
  temperatureChangeC: { min: -25, max: 25 }
});

function boundedNumber(value, field, limits) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < limits.min || value > limits.max) {
    throw new RangeError(`${field} must be a finite number from ${limits.min} to ${limits.max}`);
  }
  return value;
}

function requiredText(value, field, maximum = 120) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maximum) {
    throw new TypeError(`${field} must be a non-empty string of at most ${maximum} characters`);
  }
  return value.trim();
}

function clamp(value, { min, max }) {
  return Math.min(max, Math.max(min, value));
}

function round(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function createField(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("field must be an object");
  }
  const initial = input.initialState ?? {};
  if (!initial || typeof initial !== "object" || Array.isArray(initial)) {
    throw new TypeError("initialState must be an object");
  }
  return {
    id: requiredText(input.id, "id", 100),
    name: requiredText(input.name, "name"),
    areaHa: boundedNumber(input.areaHa, "areaHa", FIELD_LIMITS.areaHa),
    revision: 0,
    state: {
      soilMoisturePct: boundedNumber(initial.soilMoisturePct ?? 35, "soilMoisturePct", FIELD_LIMITS.soilMoisturePct),
      soilTemperatureC: boundedNumber(initial.soilTemperatureC ?? 18, "soilTemperatureC", FIELD_LIMITS.soilTemperatureC),
      nitrogenPpm: boundedNumber(initial.nitrogenPpm ?? 80, "nitrogenPpm", FIELD_LIMITS.nitrogenPpm)
    },
    observations: []
  };
}

export function advanceField(field, environment) {
  if (!field || !environment || typeof environment !== "object" || Array.isArray(environment)) {
    throw new TypeError("field and environment must be objects");
  }
  if (!field.state || typeof field.state !== "object" || !Array.isArray(field.observations)) {
    throw new TypeError("field must contain a state object and observation list");
  }
  for (const [key, limits] of Object.entries({
    soilMoisturePct: FIELD_LIMITS.soilMoisturePct,
    soilTemperatureC: FIELD_LIMITS.soilTemperatureC,
    nitrogenPpm: FIELD_LIMITS.nitrogenPpm
  })) {
    boundedNumber(field.state[key], key, limits);
  }
  if (field.observations.length > FIELD_LIMITS.observations) {
    throw new RangeError(`observation history cannot exceed ${FIELD_LIMITS.observations} records`);
  }
  const unknown = Object.keys(environment).filter((key) => !Object.hasOwn(controls, key));
  if (unknown.length) throw new TypeError(`unknown environment controls: ${unknown.join(", ")}`);
  const input = Object.fromEntries(
    Object.entries(controls).map(([key, limits]) => [key, boundedNumber(environment[key] ?? 0, key, limits)])
  );
  if (!Number.isSafeInteger(field.revision) || field.revision < 0 || field.revision >= FIELD_LIMITS.revision) {
    throw new RangeError("field revision limit reached");
  }

  const previous = field.state;
  const irrigationAndRain = input.rainMm + input.irrigationMm;
  const state = {
    soilMoisturePct: round(clamp(
      previous.soilMoisturePct + input.rainMm * 0.8 + input.irrigationMm * 0.9 - input.evapotranspirationMm * 0.75,
      FIELD_LIMITS.soilMoisturePct
    )),
    soilTemperatureC: round(clamp(
      previous.soilTemperatureC + input.temperatureChangeC - Math.min(irrigationAndRain, 500) * 0.02,
      FIELD_LIMITS.soilTemperatureC
    )),
    nitrogenPpm: round(clamp(
      previous.nitrogenPpm + input.nitrogenAddedPpm - input.rainMm * 0.08,
      FIELD_LIMITS.nitrogenPpm
    ))
  };
  const revision = field.revision + 1;
  const observation = { revision, inputs: input, state };
  return {
    ...field,
    revision,
    state,
    observations: [...field.observations, observation].slice(-FIELD_LIMITS.observations)
  };
}
