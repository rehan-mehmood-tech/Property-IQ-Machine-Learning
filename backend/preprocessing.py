from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "Housing.csv"
MODEL_PATH = ROOT / "linear_regression_model (1).pkl"
FEATURES = (
    "area", "bedrooms", "bathrooms", "stories", "mainroad", "guestroom",
    "basement", "hotwaterheating", "airconditioning", "parking", "prefarea", "furnishingstatus",
)
NUMERIC = ("area", "bedrooms", "bathrooms", "stories", "parking")
BINARY = ("mainroad", "guestroom", "basement", "hotwaterheating", "airconditioning", "prefarea")
ENCODINGS = {
    **dict.fromkeys(BINARY, {"no": 0, "yes": 1}),
    "furnishingstatus": {"furnished": 0, "semi-furnished": 1, "unfurnished": 2},
}
LABELS = {
    "area": "Area (sq ft)", "bedrooms": "Bedrooms", "bathrooms": "Bathrooms",
    "stories": "Stories", "parking": "Parking spaces", "mainroad": "Main road access",
    "guestroom": "Guest room", "basement": "Basement", "hotwaterheating": "Hot water heating",
    "airconditioning": "Air conditioning", "prefarea": "Preferred area",
    "furnishingstatus": "Furnishing status",
}


def encode(frame: pd.DataFrame) -> pd.DataFrame:
    encoded = frame.loc[:, list(FEATURES)].copy()
    for field, mapping in ENCODINGS.items():
        values = encoded[field].map(mapping)
        if values.isna().any():
            raise ValueError(f"Unknown category for {field}")
        encoded[field] = values
    return encoded


def observed_ranges(data: pd.DataFrame) -> dict[str, tuple[int, int]]:
    return {field: (int(data[field].min()), int(data[field].max())) for field in NUMERIC}


def range_warnings(values: dict, ranges: dict) -> list[str]:
    return [
        f"{LABELS[field]} ({values[field]:,}) is outside the observed range ({low:,} to {high:,})."
        for field, (low, high) in ranges.items()
        if not low <= values[field] <= high
    ]
