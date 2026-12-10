import math

import pandas as pd
import streamlit as st

from backend.preprocessing import DATA_PATH, FEATURES, LABELS, observed_ranges
from frontend import api_client as api


@st.cache_data(show_spinner=False)
def dataset():
    data = pd.read_csv(DATA_PATH)
    return {
        "rows": data.to_dict(orient="records"),
        "median": float(data["price"].median()),
        "ranges": observed_ranges(data),
        "labels": {name: LABELS[name] for name in FEATURES},
    }


def dashboard_data():
    ready, info, error = False, None, None
    try:
        url = api.base_url()
        ready = api.health(url)
        if ready:
            info = api.model_info(url)
        else:
            error = "The model is unavailable. Refresh data to retry."
    except api.APIError as exc:
        error = str(exc)
    return {**dataset(), "ready": ready, "model": info, "error": error}


def handle_action(action):
    reply = {"id": action["id"]}
    try:
        if action.get("kind") == "refresh":
            api.health.clear()
            api.model_info.clear()
            return reply
        if action.get("kind") != "predict" or not isinstance(action.get("input"), dict):
            return {**reply, "error": "Invalid dashboard request."}
        output = api.request("/predict", payload=action["input"])
        if not isinstance(output, dict) or not isinstance(output.get("price"), (int, float)):
            return {**reply, "error": "The API returned an invalid estimate."}
        if not math.isfinite(output["price"]) or not isinstance(output.get("warnings"), list):
            return {**reply, "error": "The API returned an invalid estimate."}
        return {**reply, "prediction": output}
    except api.APIError as exc:
        return {**reply, "error": str(exc)}
