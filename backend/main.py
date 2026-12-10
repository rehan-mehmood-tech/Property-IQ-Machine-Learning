import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from .predictor import Predictor
from .schemas import Prediction, PropertyInput

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.predictor = None
    try:
        app.state.predictor = Predictor.load()
    except Exception:
        logger.exception("PropertyIQ model initialization failed")
    yield


app = FastAPI(title="PropertyIQ API", lifespan=lifespan)


def get_predictor(request: Request) -> Predictor:
    predictor = request.app.state.predictor
    if predictor is None:
        raise HTTPException(status_code=503, detail="The property model is unavailable.")
    return predictor


@app.get("/health")
def health(request: Request):
    ready = request.app.state.predictor is not None
    return JSONResponse(
        {"status": "ok" if ready else "unavailable", "model_ready": ready},
        status_code=200 if ready else 503,
    )


@app.get("/model-info")
def model_info(request: Request):
    return get_predictor(request).info


@app.post("/predict", response_model=Prediction)
def predict(property_input: PropertyInput, request: Request):
    predictor = get_predictor(request)
    try:
        return predictor.predict(property_input)
    except Exception as exc:
        logger.exception("PropertyIQ prediction failed")
        raise HTTPException(status_code=500, detail="The prediction could not be calculated.") from exc
