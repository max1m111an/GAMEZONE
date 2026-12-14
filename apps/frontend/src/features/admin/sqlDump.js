import { api } from "../../shared/api/request.js";

const SQL_TABLES = [
  { table: "games", path: "/games" },
  { table: "services", path: "/services" },
  {
    table: "game_services",
    path: "/game-services",
    // game_title/service_title — поля JOIN, а не колонки таблицы.
    exclude: ["game_title", "service_title"],
  },
];

function sqlLiteral(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function insertStatements(table, rows, exclude = []) {
  if (!rows.length) return `-- ${table}: данных нет`;

  const columns = Object.keys(rows[0]).filter((name) => !exclude.includes(name));
  const columnList = columns.map((name) => `"${name}"`).join(", ");

  return rows
    .map(
      (row) =>
        `INSERT INTO public."${table}" (${columnList}) VALUES (${columns
          .map((name) => sqlLiteral(row[name]))
          .join(", ")}) ON CONFLICT ("id") DO NOTHING;`
    )
    .join("\n");
}

export async function buildSqlDump() {
  const blocks = [
    "-- GameZone: дамп данных таблиц.",
    `-- Сформирован: ${new Date().toLocaleString("ru-RU")}`,
    "-- Схему создайте скриптом itog.sql, затем выполните этот файл.",
    "",
    "BEGIN;",
  ];

  for (const { table, path, exclude } of SQL_TABLES) {
    const rows = await api(path);
    blocks.push(`\n-- Таблица public."${table}": ${rows.length} строк`);
    blocks.push(insertStatements(table, rows, exclude));
    if (rows.length) {
      blocks.push(
        `SELECT setval(pg_get_serial_sequence('public.${table}', 'id'), (SELECT MAX(id) FROM public."${table}"));`
      );
    }
  }

  blocks.push("", "COMMIT;", "");
  return blocks.join("\n");
}

export function downloadSql(filename, sql) {
  const blob = new Blob([sql], { type: "application/sql;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
