import { useState } from "react";
import ClubMonitor from "./ClubMonitor.jsx";
import { buildSqlDump, downloadSql } from "./sqlDump.js";
import { GamesAdminPage, GameServicesAdminPage, ServicesAdminPage } from "./tables.jsx";

const ADMIN_TABS = [
  { id: "games", label: "Игры" },
  { id: "services", label: "Услуги" },
  { id: "game-services", label: "Связки" },
  { id: "monitor", label: "Мониторинг" },
];

export default function AdminPage() {
  const [table, setTable] = useState("games");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function handleExport() {
    setBusy(true);
    setMessage("Формируем SQL дамп…");
    try {
      const sql = await buildSqlDump();
      downloadSql(`gamezone-${new Date().toISOString().slice(0, 10)}.sql`, sql);
      setMessage("SQL дамп скачан.");
    } catch (err) {
      setMessage(`Не удалось собрать дамп: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="section-block admin-page page-enter">
      <section className="section-head">
        <span className="section-kicker">Только для авторизованных</span>
        <h2>Администрирование</h2>
      </section>

      <div className="admin-toolbar">
        <div className="admin-tabs" role="tablist" aria-label="Разделы администрирования">
          {ADMIN_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={table === item.id}
              className={`admin-tab${table === item.id ? " is-active" : ""}`}
              onClick={() => {
                setTable(item.id);
                setMessage("");
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {table !== "monitor" && (
          <button type="button" className="btn" onClick={handleExport} disabled={busy}>
            {busy ? "Готовим дамп…" : "Экспортировать SQL дамп"}
          </button>
        )}

        {message && (
          <p className="admin-status" role="status">
            {message}
          </p>
        )}
      </div>

      <div className="admin-embed">
        {table === "games" && <GamesAdminPage />}
        {table === "services" && <ServicesAdminPage />}
        {table === "game-services" && <GameServicesAdminPage />}
        {table === "monitor" && <ClubMonitor />}
      </div>
    </main>
  );
}
