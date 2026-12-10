import type { BackendEstimate, Prediction, PropertyInput } from "../types";

export function predictionInput(input: PropertyInput) {
  return Object.fromEntries(
    Object.entries(input).map(([field, value]) => [
      field,
      typeof value === "boolean" ? (value ? "yes" : "no") : value,
    ]),
  );
}

export function makePrediction(input: PropertyInput, estimate: BackendEstimate): Prediction {
  return {
    id: `PV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    input: { ...input },
    estimatedPrice: estimate.price,
    warnings: estimate.warnings,
    createdAt: new Date().toISOString(),
  };
}
