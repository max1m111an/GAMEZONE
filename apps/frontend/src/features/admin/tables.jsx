import { GENRES } from "../catalog/genres.js";
import useResource from "../../shared/api/useResource.js";
import EntityPage from "./EntityPage.jsx";
import { ZONES } from "../../shared/zones.js";

// Зоны клуба — фиксированный перечень, а не свободный текст.
const ZONE_OPTIONS = ZONES.map((zone) => ({
  value: zone,
  label: zone,
}));

// Иконки услуг — только те имена, которые реально есть в components/Icon.jsx.
const SERVICE_ICON_OPTIONS = [
  { value: "star", label: "★ Звезда" },
  { value: "bolt", label: "⚡ Молния" },
  { value: "heart", label: "♥ Сердце" },
  { value: "gamepad", label: "🎮 Геймпад" },
  { value: "trophy", label: "🏆 Кубок" },
  { value: "users", label: "👥 Люди" },
  { value: "clock", label: "🕐 Часы" },
  { value: "check", label: "✓ Галочка" },
  { value: "info", label: "ℹ Информация" },
  { value: "eye", label: "👁 Глаз" },
];

const GAME_ADMIN_FIELDS = [
  { name: "title", label: "Название" },
  {
    name: "genre",
    label: "Жанр",
    type: "select",
    options: GENRES.filter((genre) => genre.id !== "all").map((genre) => ({
      value: genre.id,
      label: genre.label,
    })),
  },
  { name: "price", label: "Цена, ₽/час", type: "int" },
  { name: "rating", label: "Рейтинг (0–5)", type: "decimal" },
  { name: "match_format", label: "Формат матча" },
  { name: "is_hot", label: "Хит", type: "bool" },
];

const EMPTY_GAME = {
  title: "",
  genre: "",
  price: "",
  rating: "",
  match_format: "",
  is_hot: false,
};

const GAME_COLUMNS = [
  { name: "title", label: "Название" },
  {
    name: "genre",
    label: "Жанр",
    format: (value) => GENRES.find((genre) => genre.id === value)?.label ?? value,
  },
  { name: "price", label: "Цена, ₽" },
  { name: "rating", label: "Рейтинг", format: (value) => Number(value).toFixed(1) },
  { name: "match_format", label: "Формат" },
  { name: "is_hot", label: "Хит", format: (value) => (value ? "Да" : "Нет") },
];

export function GamesAdminPage() {
  return (
    <EntityPage
      title="Игры"
      path="/games"
      hint="После добавления игры нажмите «Обложка» в её строке. JPEG, PNG или WebP до 5 МиБ."
      fields={GAME_ADMIN_FIELDS}
      empty={EMPTY_GAME}
      columns={GAME_COLUMNS}
    />
  );
}

const SERVICE_ADMIN_FIELDS = [
  { name: "title", label: "Название" },
  {
    name: "icon",
    label: "Иконка",
    type: "select",
    options: SERVICE_ICON_OPTIONS,
  },
  { name: "description", label: "Описание", type: "textarea" },
  { name: "price", label: "Цена, ₽", type: "int" },
  { name: "duration_min", label: "Длительность, мин", type: "int" },
  { name: "is_active", label: "Активна", type: "bool" },
];

const EMPTY_SERVICE = {
  title: "",
  icon: "",
  description: "",
  price: "",
  duration_min: "",
  is_active: true,
};

const SERVICE_COLUMNS = [
  { name: "title", label: "Название" },
  { name: "icon", label: "Иконка" },
  { name: "price", label: "Цена, ₽" },
  { name: "duration_min", label: "Мин." },
  { name: "is_active", label: "Активна", format: (value) => (value ? "Да" : "Нет") },
];

export function ServicesAdminPage() {
  return (
    <EntityPage
      title="Услуги"
      path="/services"
      fields={SERVICE_ADMIN_FIELDS}
      empty={EMPTY_SERVICE}
      columns={SERVICE_COLUMNS}
    />
  );
}

const GAME_SERVICE_FIELDS = [
  { name: "game_id", label: "Игра", type: "select" },
  { name: "service_id", label: "Услуга", type: "select" },
  { name: "session_time", label: "Время", type: "time" },
  { name: "room", label: "Зона", type: "select", options: ZONE_OPTIONS },
];

const EMPTY_GAME_SERVICE = { game_id: "", service_id: "", session_time: "", room: "" };

const GAME_SERVICE_COLUMNS = [
  { name: "game_title", label: "Игра" },
  { name: "service_title", label: "Услуга" },
  {
    name: "session_time",
    label: "Время",
    format: (value) => (value ? String(value).slice(0, 5) : ""),
  },
  { name: "room", label: "Зона" },
];

export function GameServicesAdminPage() {
  const games = useResource("/games");
  const services = useResource("/services");

  if ((games.loading && games.items.length === 0) || (services.loading && services.items.length === 0)) {
    return (
      <div className="section-block admin-page page-enter">
        <div className="skeleton-page" aria-hidden="true">
          <span className="skeleton-bar skeleton-bar--title" />
          <span className="skeleton-bar" />
          <span className="skeleton-bar" />
          <span className="skeleton-bar skeleton-bar--short" />
        </div>
      </div>
    );
  }

  if (games.error || services.error) {
    return (
      <div className="section-block admin-page">
        <p className="status-error">
          Не удалось загрузить справочники: {games.error || services.error}
        </p>
      </div>
    );
  }

  const fields = GAME_SERVICE_FIELDS.map((field) => ({
    ...field,
    options:
      field.name === "game_id"
        ? games.items.map((item) => ({ value: String(item.id), label: item.title }))
        : field.name === "service_id"
          ? services.items.map((item) => ({ value: String(item.id), label: item.title }))
          : field.options ?? [],
  }));

  const hint =
    games.items.length === 0 || services.items.length === 0
      ? "Сначала добавьте хотя бы одну игру и одну услугу."
      : "";

  return (
    <EntityPage
      title="Связки игр и услуг"
      path="/game-services"
      fields={fields}
      empty={EMPTY_GAME_SERVICE}
      columns={GAME_SERVICE_COLUMNS}
      hint={hint}
    />
  );
}
