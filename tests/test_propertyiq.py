import math
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from streamlit.testing.v1 import AppTest

from backend.main import app
from backend.predictor import Predictor
from backend.preprocessing import DATA_PATH, FEATURES, encode
from frontend import api_client
from frontend.bridge import dashboard_data, handle_action

DEFAULTS = {
    "area": 4600, "bedrooms": 3, "bathrooms": 1, "stories": 2, "parking": 0,
    "mainroad": "yes", "guestroom": "no", "basement": "no", "hotwaterheating": "no",
    "airconditioning": "no", "prefarea": "no", "furnishingstatus": "semi-furnished",
}


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_encoding_and_feature_order():
    rows = pd.DataFrame([
        {**DEFAULTS, "mainroad": "no", "furnishingstatus": "furnished"},
        {**DEFAULTS, "mainroad": "yes", "furnishingstatus": "semi-furnished"},
        {**DEFAULTS, "mainroad": "no", "furnishingstatus": "unfurnished"},
    ])
    encoded = encode(rows[rows.columns[::-1]])
    assert tuple(encoded.columns) == (
        "area", "bedrooms", "bathrooms", "stories", "mainroad", "guestroom",
        "basement", "hotwaterheating", "airconditioning", "parking", "prefarea", "furnishingstatus",
    )
    assert encoded.shape == (3, 12)
    assert encoded["mainroad"].tolist() == [0, 1, 0]
    assert encoded["furnishingstatus"].tolist() == [0, 1, 2]
    with pytest.raises(ValueError, match="furnishingstatus"):
        encode(rows.assign(furnishingstatus="unknown"))


def test_saved_model_matches_notebook():
    data = pd.read_csv(DATA_PATH)
    for field in data.select_dtypes(include=["object", "string"]).columns:
        data[field] = LabelEncoder().fit_transform(data[field])
    x_train, x_test, y_train, _ = train_test_split(
        data.drop(columns="price"), data["price"], test_size=0.2, random_state=42,
    )
    expected = LinearRegression().fit(x_train, y_train)
    predictor = Predictor.load()
    np.testing.assert_allclose(predictor.model.coef_, expected.coef_)
    np.testing.assert_allclose(predictor.model.intercept_, expected.intercept_)
    np.testing.assert_allclose(predictor.model.predict(x_test), expected.predict(x_test))


def test_health_and_metadata(client):
    assert client.get("/health").json() == {"status": "ok", "model_ready": True}
    assert client.get("/docs").status_code == 200
    response = client.get("/model-info")
    assert response.status_code == 200
    info = response.json()
    assert info["dataset"]["records"] == 545
    assert tuple(info["feature_order"]) == FEATURES
    assert info["split"] == {"train": 436, "test": 109, "random_state": 42}
    assert len(info["evaluation"]["actual"]) == len(info["evaluation"]["predicted"]) == 109
    assert all(math.isfinite(value) for value in info["metrics"].values())


def test_prediction_is_finite_and_consistent(client):
    response = client.post("/predict", json=DEFAULTS)
    assert response.status_code == 200
    estimate = response.json()
    assert math.isfinite(estimate["price"])
    assert estimate["price_unit"] == "dataset units"
    assert estimate["warnings"] == []
    assert client.post("/predict", json=dict(reversed(list(DEFAULTS.items())))).json() == estimate
    expected = Predictor.load().model.predict(encode(pd.DataFrame([DEFAULTS])))[0]
    assert estimate["price"] == pytest.approx(expected)


@pytest.mark.parametrize(
    "changes",
    [{"area": 0}, {"bedrooms": 2.5}, {"parking": -1}, {"stories": True},
     {"area": "4600"}, {"mainroad": "maybe"}, {"furnishingstatus": "unknown"}, {"city": "example"}],
)
def test_rejects_invalid_input(client, changes):
    response = client.post("/predict", json={**DEFAULTS, **changes})
    assert response.status_code == 422
    assert response.json()["detail"]


def test_out_of_range_and_negative_are_reported(client, monkeypatch):
    response = client.post("/predict", json={**DEFAULTS, "area": 1})
    assert response.status_code == 200
    assert "outside the observed range" in response.json()["warnings"][0]
    monkeypatch.setattr(app.state.predictor.model, "predict", lambda _: np.array([-10.0]))
    response = client.post("/predict", json=DEFAULTS)
    assert response.json()["price"] == -10.0
    assert "negative" in response.json()["warnings"][0]


def test_model_unavailable(monkeypatch):
    def broken_load():
        raise ValueError("test initialization failure")

    monkeypatch.setattr("backend.main.Predictor.load", broken_load)
    with TestClient(app) as unavailable:
        response = unavailable.get("/health")
        assert response.status_code == 503
        assert response.json()["model_ready"] is False
        assert unavailable.get("/model-info").status_code == 503
        assert unavailable.post("/predict", json=DEFAULTS).status_code == 503


def test_component_mount_and_bridge(client, monkeypatch):
    monkeypatch.setenv("API_BASE_URL", "http://testserver")
    api_client.health.clear()
    api_client.model_info.clear()
    monkeypatch.setattr(api_client.requests, "get", lambda url, **_: client.get(url))
    monkeypatch.setattr(api_client.requests, "post", lambda url, json, **_: client.post(url, json=json))

    data = dashboard_data()
    assert data["ready"] is True
    assert len(data["rows"]) == 545
    assert data["median"] == 4340000
    assert data["model"]["metrics"]["r2"] == pytest.approx(0.6494754192267803)
    estimate = handle_action({"id": "prediction", "kind": "predict", "input": DEFAULTS})
    assert estimate["id"] == "prediction"
    assert estimate["prediction"] == client.post("/predict", json=DEFAULTS).json()
    invalid = handle_action({"id": "invalid", "kind": "predict", "input": {**DEFAULTS, "area": -1}})
    assert "Check the submitted inputs" in invalid["error"]
    assert handle_action({"id": "refresh", "kind": "refresh"}) == {"id": "refresh"}
    dashboard = AppTest.from_file(
        str(Path(__file__).resolve().parents[1] / "frontend/app.py"), default_timeout=30,
    ).run()
    assert not dashboard.exception
    assert len(dashboard.get("component_instance")) == 1
    api_client.health.clear()
    api_client.model_info.clear()


def test_dashboard_keeps_historical_data_if_api_is_unavailable(monkeypatch):
    def unavailable(*_, **__):
        raise api_client.APIError("API unavailable")

    monkeypatch.setattr(api_client, "base_url", unavailable)
    data = dashboard_data()
    assert data["error"] == "API unavailable"
    assert data["model"] is None and not data["ready"]
    assert len(data["rows"]) == 545
