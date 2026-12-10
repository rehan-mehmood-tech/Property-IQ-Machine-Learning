export type Furnishing = "furnished" | "semi-furnished" | "unfurnished";
export type PageId = "dashboard" | "valuation" | "history" | "market" | "model" | "about";

export interface PropertyInput {
  area: number;
  bedrooms: number;
  bathrooms: number;
  stories: number;
  parking: number;
  mainroad: boolean;
  guestroom: boolean;
  basement: boolean;
  hotwaterheating: boolean;
  airconditioning: boolean;
  prefarea: boolean;
  furnishingstatus: Furnishing;
}

export type NumericField = "area" | "bedrooms" | "bathrooms" | "stories" | "parking";
type BinaryField = "mainroad" | "guestroom" | "basement" | "hotwaterheating" | "airconditioning" | "prefarea";

export type HousingRow = Pick<PropertyInput, NumericField | "furnishingstatus"> &
  Record<BinaryField, "yes" | "no"> & { price: number };

export interface BackendEstimate {
  price: number;
  price_unit: "dataset units";
  warnings: string[];
}

export interface ModelInfo {
  algorithm: string;
  feature_order: (keyof PropertyInput)[];
  split: { train: number; test: number; random_state: number };
  metrics: { mae: number; rmse: number; r2: number };
  coefficients: Record<string, number>;
  evaluation: { actual: number[]; predicted: number[] };
}

export interface DashboardData {
  rows: HousingRow[];
  median: number;
  ranges: Record<NumericField, [number, number]>;
  labels: Record<string, string>;
  ready: boolean;
  model: ModelInfo | null;
  error: string | null;
}

export interface Prediction {
  id: string;
  input: PropertyInput;
  estimatedPrice: number;
  createdAt: string;
  warnings: string[];
}
