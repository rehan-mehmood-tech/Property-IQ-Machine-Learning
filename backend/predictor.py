import math
import pickle
from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split

from .preprocessing import DATA_PATH, FEATURES, MODEL_PATH, encode, observed_ranges, range_warnings
from .schemas import Prediction, PropertyInput


@dataclass
class Predictor:
    model: LinearRegression
    info: dict

    @classmethod
    def load(cls) -> "Predictor":
        data = pd.read_csv(DATA_PATH)
        # Deserialize only the trusted repository artifact.
        with MODEL_PATH.open("rb") as artifact:
            model = pickle.load(artifact)
        if (
            not isinstance(model, LinearRegression)
            or model.n_features_in_ != len(FEATURES)
            or tuple(model.feature_names_in_) != FEATURES
        ):
            raise ValueError("Saved estimator does not match the notebook feature schema")

        x_train, x_test, y_train, y_test = train_test_split(
            encode(data), data["price"], test_size=0.2, random_state=42,
        )
        reproduced = LinearRegression().fit(x_train, y_train)
        estimates = model.predict(x_test)
        for original, reference in (
            (model.coef_, reproduced.coef_),
            (model.intercept_, reproduced.intercept_),
            (estimates, reproduced.predict(x_test)),
        ):
            if not (np.isfinite(original).all() and np.allclose(original, reference, rtol=1e-8, atol=1e-6)):
                raise ValueError("Saved estimator does not reproduce the notebook training results")

        y = data["price"]
        return cls(model, {
            "algorithm": "Multiple Linear Regression",
            "feature_order": list(FEATURES),
            "input_schema": PropertyInput.model_json_schema(),
            "observed_ranges": observed_ranges(data),
            "dataset": {
                "records": len(data), "median_price": float(y.median()),
                "min_price": int(y.min()), "max_price": int(y.max()), "price_unit": "dataset units",
            },
            "split": {"train": len(x_train), "test": len(x_test), "random_state": 42},
            "metrics": {
                "mae": float(mean_absolute_error(y_test, estimates)),
                "rmse": float(root_mean_squared_error(y_test, estimates)),
                "r2": float(r2_score(y_test, estimates)),
            },
            "coefficients": dict(zip(FEATURES, model.coef_.tolist())),
            "evaluation": {"actual": y_test.tolist(), "predicted": estimates.tolist()},
        })

    def predict(self, property_input: PropertyInput) -> Prediction:
        values = property_input.model_dump()
        estimate = float(self.model.predict(encode(pd.DataFrame([values])))[0])
        if not math.isfinite(estimate):
            raise ValueError("Non-finite model output")
        warnings = range_warnings(values, self.info["observed_ranges"])
        if estimate < 0:
            warnings.append("The model returned a negative estimate. It is unsuitable as a property valuation.")
        return Prediction(price=estimate, warnings=warnings)
