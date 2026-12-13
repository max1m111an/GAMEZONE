from typing import Any

from apps.backend.schemas.service import ServicePayload, ServiceRead
from database.models import ServiceModel

from .crud import build_crud_router


def _serialize(row: ServiceModel) -> dict[str, Any]:
    return ServiceRead.model_validate(row).model_dump(mode="json")


router = build_crud_router(
    model=ServiceModel,
    payload_model=ServicePayload,
    path="services",
    label="services",
    serialize=_serialize,
)
