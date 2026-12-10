from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

YesNo = Literal["yes", "no"]
Furnishing = Literal["furnished", "semi-furnished", "unfurnished"]
PositiveInt = Annotated[int, Field(strict=True, gt=0, le=2**53 - 1)]
NonnegativeInt = Annotated[int, Field(strict=True, ge=0, le=2**53 - 1)]


class PropertyInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    area: PositiveInt
    bedrooms: PositiveInt
    bathrooms: PositiveInt
    stories: PositiveInt
    mainroad: YesNo
    guestroom: YesNo
    basement: YesNo
    hotwaterheating: YesNo
    airconditioning: YesNo
    parking: NonnegativeInt
    prefarea: YesNo
    furnishingstatus: Furnishing


class Prediction(BaseModel):
    price: float
    price_unit: Literal["dataset units"] = "dataset units"
    warnings: list[str]
