import { createRoot } from "react-dom/client";
import { Streamlit } from "streamlit-component-lib";
import App from "./App";
import { DashboardContext } from "./runtime";
import { predictionInput } from "./services/predictionService";
import type { BackendEstimate, DashboardData, PropertyInput } from "./types";
import "./index.css";

interface Reply {
  id: string;
  error?: string;
  prediction?: BackendEstimate;
}

const root = createRoot(document.getElementById("root")!);
let pending: { id: string; resolve: (reply: Reply) => void; timer: number } | null = null;

function request(kind: "predict" | "refresh", input?: PropertyInput) {
  if (pending) return Promise.reject(new Error("A request is already in progress."));
  return new Promise<Reply>((resolve, reject) => {
    const id = crypto.randomUUID();
    const timer = window.setTimeout(() => {
      pending = null;
      reject(new Error("Streamlit did not respond. Retry in a moment."));
    }, 30000);
    pending = { id, resolve, timer };
    Streamlit.setComponentValue({ id, kind, ...(input && { input: predictionInput(input) }) });
  }).then((reply) => {
    if (reply.error) throw new Error(reply.error);
    return reply;
  });
}

async function predict(input: PropertyInput) {
  const { prediction } = await request("predict", input);
  if (!prediction) throw new Error("The API returned no estimate.");
  return prediction;
}

async function refresh() {
  await request("refresh");
}

if (window.parent === window) {
  root.render(<p className="page">Run PropertyIQ through the Streamlit entrypoint.</p>);
} else {
  Streamlit.events.addEventListener(Streamlit.RENDER_EVENT, (event) => {
    const { data, reply } = (event as CustomEvent).detail.args as {
      data: DashboardData;
      reply: Reply | null;
    };
    if (pending && reply?.id === pending.id) {
      window.clearTimeout(pending.timer);
      pending.resolve(reply);
      pending = null;
    }
    root.render(
      <DashboardContext.Provider value={{ data, predict, refresh }}>
        <App />
      </DashboardContext.Provider>,
    );
  });
  Streamlit.setComponentReady();
  // The host fits the iframe to the viewport, with scrolling inside the React shell.
  Streamlit.setFrameHeight(400);
}
