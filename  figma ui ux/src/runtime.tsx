import { createContext, useContext } from "react";
import type { BackendEstimate, DashboardData, PropertyInput } from "./types";

export const DashboardContext = createContext<{
  data: DashboardData;
  predict: (input: PropertyInput) => Promise<BackendEstimate>;
  refresh: () => Promise<void>;
} | null>(null);

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) throw new Error("PropertyIQ must run inside Streamlit.");
  return context;
}
