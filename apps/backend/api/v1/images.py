import logging
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from anyio import to_thread
from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps

from .deps import Database

UPLOADS = Path(__file__).resolve().parents[4] / "uploads"
AVATARS = UPLOADS / "avatars"
MAX_BYTES = 5 * 1024 * 1024
FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}


def encode_image(data: bytes, image_format: str) -> bytes:
    try:
        with Image.open(BytesIO(data), formats=[image_format]) as image:
            if image.width * image.height > 20_000_000:
                raise HTTPException(413, "Разрешение фото превышает 20 мегапикселей")
            image.thumbnail((1024, 1024))
            oriented = ImageOps.exif_transpose(image)
            oriented.info.clear()
            output = BytesIO()
            oriented.save(output, "WEBP", quality=90)
            return output.getvalue()
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(415, "Повреждённое изображение или неверный формат") from exc


async def read_image(file: UploadFile) -> bytes:
    image_format = FORMATS.get(file.content_type)
    if not image_format:
        raise HTTPException(415, "Выберите JPEG, PNG или WebP")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Максимальный размер фото — 5 МиБ")

    return await to_thread.run_sync(encode_image, data, image_format)


def remove_image(folder: Path, url: str | None):
    if not url or not url.startswith(f"/uploads/{folder.name}/"):
        return
    target = folder / Path(url).name
    if target.suffix == ".webp" and len(target.stem) == 32:
        try:
            target.unlink(missing_ok=True)
        except OSError:
            logging.exception("Не удалось удалить изображение")


async def save_image(db: Database, folder: Path, encoded: bytes, row, field: str):
    folder.mkdir(parents=True, exist_ok=True)
    previous = getattr(row, field)
    target = folder / f"{uuid4().hex}.webp"
    setattr(row, field, f"/uploads/{folder.name}/{target.name}")
    try:
        await to_thread.run_sync(target.write_bytes, encoded)
        await db.commit()
    except Exception:
        target.unlink(missing_ok=True)
        raise
    remove_image(folder, previous)
