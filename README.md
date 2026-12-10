# PropertyIQ

PropertyIQ is a house-price estimator and analytics dashboard built around a saved multiple linear regression model. It lets users submit a property's attributes, compare its estimate with historical dataset observations, and inspect how the model performed on unseen examples.

## Dashboard

PropertyIQ embeds the exported Figma Make React and TypeScript interface in Streamlit. The design's navigation, dark theme, forms, status panels, charts, and tables run in a single custom component.

- **Intelligence Dashboard** shows dataset records, median price, held-out R², price and furnishing distributions, and recent session valuations.
- **Property Valuation** submits all 12 inputs, shows the model estimate and range warnings, and places the result against the historical price distribution.
- **Prediction History** supports filtering, record details, and clearing session data.
- **Market Analytics** filters historical price distributions, average prices, and amenity comparisons by furnishing status.
- **Model Intelligence** shows verified metrics, actual versus predicted prices, residuals, and coefficients.
- **About Dataset** documents the source file and features.

### Screenshots

![PropertyIQ intelligence dashboard on desktop](docs/screenshots/dashboard.png)

![PropertyIQ intelligence dashboard on mobile](docs/screenshots/mobile.png)

[Property Valuation](docs/screenshots/estimator.png) · [Market Analytics](docs/screenshots/data-explorer.png) · [Model Intelligence](docs/screenshots/model-insights.png)

## Dataset and model

The supplied [Housing.csv](Housing.csv) contains 545 complete records with a price and 12 structural or amenity fields. The source and currency are unspecified in the supplied files. All prices and error metrics are therefore reported in dataset units. The file contains no location, transaction date, or property-age fields.

The [original Colab notebook](linear_regression%20%281%29.ipynb) uses an 80/20 split with random state 42, yielding 436 training rows and 109 held-out rows. Each binary field is encoded as `no = 0`, `yes = 1`. Furnishing uses `furnished = 0`, `semi-furnished = 1`, and `unfurnished = 2`. The API supplies the encoded inputs in the estimator's original column order.

On startup, FastAPI loads the original repository pickle with scikit-learn 1.6.1. It checks the feature schema and compares the coefficients, intercept, and held-out predictions against a fresh fit of the notebook procedure. Predictions use the saved estimator. Metrics are computed from its held-out predictions.

| Held-out metric | Result |
| --- | ---: |
| MAE (dataset units) | 979,679.69 |
| RMSE (dataset units) | 1,331,071.42 |
| R² | 0.649475 |

## Architecture

```mermaid
flowchart LR
  User --> UI["Figma Make React dashboard"]
  UI <-->|"Streamlit component messages"| Host["Streamlit Python host"]
  Host -->|"Server-side HTTP / JSON"| API["FastAPI"]
  Host --> CSV["Housing.csv"]
  API --> CSV
  API --> Encoder["Ordered label encoding"]
  Encoder --> Model["Original scikit-learn estimator"]
```

The React component uses TypeScript, Vite, Tailwind CSS, and SVG charts styled from the Figma export. The Python host sends dataset and evaluation data to the component, forwards commands to FastAPI, and keeps the API URL server-side. Predictions remain in React memory until the dashboard is reloaded. The viewport-sized iframe has one main scroll area. The topbar stays visible, and tablet and mobile layouts use a keyboard-accessible navigation drawer. Prediction tables scroll horizontally within their cards when needed.

## Run locally

Use Python 3.12 and run these commands from the repository root.

```bash
python -m venv .venv
# macOS/Linux
source .venv/bin/activate
# Windows PowerShell
# .\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

In a second terminal with the same virtual environment active, set `API_BASE_URL` and launch Streamlit.

```bash
export API_BASE_URL=http://127.0.0.1:8000
python -m streamlit run frontend/app.py
```

In PowerShell, set the variable with `$env:API_BASE_URL = "http://127.0.0.1:8000"`. You can also set it as a top-level key in `.streamlit/secrets.toml`. The process environment takes priority. Open the local dashboard at `http://localhost:8501` and the API's interactive docs at `http://127.0.0.1:8000/docs`.

```bash
python -m pytest -q
```

## Rebuild the dashboard bundle

The prebuilt bundle lives in `frontend/component_dist/` so Streamlit Community Cloud can start with Python dependencies alone. Rebuild it whenever the React source changes. Use Node.js 22.12+ or 24 and npm with the supplied `package-lock.json`. The export directory has a leading space in its name.

```bash
cd " figma ui ux"
npm ci
npm run check
npm run build:component
```

Run the integrated UI through `frontend/app.py` so the component can communicate with the Python host. Include the refreshed bundle with the source when publishing changes. The SVG wordmark, compact mark, and favicon live in the React source's public directory. Streamlit uses the bundled SVG favicon for the outer browser tab.

## API

| Method | Path | Response |
| --- | --- | --- |
| GET | `/health` | API readiness and a `model_ready` flag. Returns 503 when the model is unavailable. |
| GET | `/model-info` | Input schema, observed ranges, dataset summary, train/test split, metrics, coefficients, and evaluation pairs. |
| POST | `/predict` | Estimated price in dataset units and a list of warnings. Invalid fields return 422. |
| GET | `/docs` | Interactive OpenAPI documentation. |

Example request body for `POST /predict`:

```json
{
  "area": 3000,
  "bedrooms": 3,
  "bathrooms": 2,
  "stories": 2,
  "mainroad": "yes",
  "guestroom": "no",
  "basement": "yes",
  "hotwaterheating": "no",
  "airconditioning": "yes",
  "parking": 2,
  "prefarea": "yes",
  "furnishingstatus": "furnished"
}
```

## Deploy

1. Commit and push the application, original dataset, notebook, pickle, Figma source, and built component bundle to the GitHub repository.
2. In Render, create a Blueprint from the repository. Use the root-level `render.yaml`. It installs the backend requirements, binds Uvicorn to Render's `PORT`, and checks `/health`. Verify that the public `/health` endpoint reports `model_ready: true`, then try a prediction in `/docs`. [Render Blueprint documentation](https://render.com/docs/blueprint-spec)
3. In Streamlit Community Cloud, create an app using the same repository and branch with `frontend/app.py` as the entrypoint. In Advanced settings select Python 3.12 and add `API_BASE_URL = "https://<your-render-service>.onrender.com"` to Secrets, using the actual Render URL. [Community Cloud deployment documentation](https://docs.streamlit.io/deploy/streamlit-community-cloud/deploy-your-app/deploy)
4. Open the deployed dashboard, confirm **Model ready**, submit a prediction, and check the reset, Market Analytics filter, and Model Intelligence charts. On a cold backend, retry **Refresh data** on the overview once the service has started.

## Limitations

A reload clears the in-memory prediction history. The API can briefly be unavailable while a free Render service starts. Historical analytics remain available during that time.

The model assumes additive linear effects and treats furnishing levels as equally spaced. Coefficients express a change in model output for a one-unit input change, holding other inputs fixed. The scale differs by feature, and the coefficients do not establish causal effects. Extrapolation outside the observed sample can give implausible or negative estimates. The API returns the original model output with a warning in those cases.

PropertyIQ is an educational project. Seek a qualified appraisal for real property decisions.
