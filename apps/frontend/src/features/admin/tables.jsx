import { GENRES } from "../catalog/genres.js";
import useResource from "../../shared/api/useResource.js";
import EntityPage from "./EntityPage.jsx";
import { ZONES } from "../../shared/zones.js";

// Зоны для формы и админского выбора, без свободного ввода.
const ZONE_OPTIONS = ZONES.map((zone) => ({
  value: zone,
  label: zone,
}));

// Иконки услуг доступны только из этого списка, чтобы карточки не ломались.
const SERVICE_ICON_OPTIONS = [
  { value: "monitor", label: "ПК / монитор" },
  { value: "gamepad", label: "Геймпад" },
  { value: "vr", label: "VR" },
  { value: "users", label: "Команда" },
  { value: "trophy", label: "Турнир" },
  { value: "coffee", label: "Кофе / закуски" },
  { value: "moon", label: "Ночь" },
  { value: "clock", label: "Время" },
  { value: "star", label: "Звезда" },
  { value: "bolt", label: "Молния" },
  { value: "heart", label: "Сердце" },
  { value: "check", label: "Галочка" },
  { value: "info", label: "Инфо" },
  { value: "eye", label: "Глаз" },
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
  genre: "shooter",
  price: "",
  rating: "",
  match_format: "",
  is_hot: false,
};

const GAME_COLUMNS = [
  { name: "title", label: "Название" },
  { name: "genre", label: "Жанр" },
  { name: "price", label: "Цена" },
  { name: "rating", label: "Рейтинг" },
  { name: "match_format", label: "Формат" },
  { name: "is_hot", label: "Хит", format: (value) => (value ? "Да" : "Нет") },
];

export function GamesAdminPage() {
  return (
    <EntityPage
      title="Игры"
      path="/games"
      enableCover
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
  icon: "monitor",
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
  { name: "id", label: "ID" },
  { name: "game_title", label: "Игра" },
  { name: "service_title", label: "Услуга" },
  { name: "session_time", label: "Время", format: (value) => value?.slice(0, 5) ?? value },
  { name: "room", label: "Зона" },
];

export function GameServicesAdminPage() {
  const games = useResource("/games");
  const services = useResource("/services");

  const fields = GAME_SERVICE_FIELDS.map((field) => {
    if (field.name === "game_id") {
      return {
        ...field,
        options: games.items.map((game) => ({ value: String(game.id), label: game.title })),
      };
    }
    if (field.name === "service_id") {
      return {
        ...field,
        options: services.items.map((service) => ({ value: String(service.id), label: service.title })),
      };
    }
    return field;
  });

  return (
    <EntityPage
      title="Связки игр и услуг"
      path="/game-services"
      fields={fields}
      empty={EMPTY_GAME_SERVICE}
      columns={GAME_SERVICE_COLUMNS}
    />
  );
}
