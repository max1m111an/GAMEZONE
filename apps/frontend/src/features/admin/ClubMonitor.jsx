import { useEffect, useRef, useState } from "react";
import Icon from "../../components/Icon.jsx";
import { accountApi } from "../../shared/api/request.js";
import { useAuth } from "../auth/AuthProvider.jsx";

const MONITOR = "/club/monitor";
const POLL_MS = 5000;

function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} ч ${minutes % 60} мин` : `${minutes} мин`;
}

function Seat({ seat, userId, onAttendance }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function toggleAttendance() {
    setSaving(true);
    setError("");
    try {
      const updated = await accountApi(userId, `${MONITOR}/${seat.id}/${seat.is_present ? "checkout" : "checkin"}`, { method: "POST" });
      onAttendance(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="panel monitor-seat">
      <div className="monitor-place">
        <strong>{seat.seat_code}</strong>
        <span>{seat.room}</span>
      </div>
      <strong className="monitor-guest">{seat.guest_name}</strong>
      <div className="monitor-detail">
        <Icon name="gamepad" size={18} /> {seat.game_title}
      </div>
      <div className="monitor-detail">
        <Icon name="clock" size={18} /> {duration(seat.elapsed_minutes)}
      </div>
      <div className="monitor-attendance">
        <span className={seat.is_present ? "is-present" : ""} role="status">
          {seat.is_present ? "Пришёл" : seat.left_at ? "Ушёл" : "Не отмечен"}
        </span>
        <button className="btn btn--ghost" disabled={saving} onClick={toggleAttendance}
          aria-label={`Отметить ${seat.is_present ? "уход" : "приход"}: ${seat.guest_name}, ${seat.seat_code}`}>
          {saving ? "Сохраняем…" : seat.is_present ? "Ушёл" : "Пришёл"}
        </button>
      </div>
      {error && <p className="status-error" role="alert">{error}</p>}
    </li>
  );
}

export default function ClubMonitor() {
  const { user } = useAuth();
  const [seats, setSeats] = useState([]);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [error, setError] = useState("");
  const pending = useRef(null);

  useEffect(() => {
    async function refresh() {
      if (pending.current) return;
      const controller = new AbortController();
      pending.current = controller;
      try {
        const rows = await accountApi(user.id, MONITOR, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setSeats(rows);
        setUpdatedAt(new Date());
        setError("");
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (pending.current === controller) pending.current = null;
      }
    }

    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => {
      clearInterval(timer);
      pending.current?.abort();
      pending.current = null;
    };
  }, [user.id]);

  function applyAttendance(updated) {
    // Ответ на опрос, начатый до отметки, может содержать старый статус.
    pending.current?.abort();
    setSeats((rows) => rows.map((row) => row.id === updated.id ? updated : row));
  }

  return (
    <section className="club-monitor" aria-labelledby="monitor-title">
      <div className="monitor-heading">
        <h3 id="monitor-title">Посещения клуба</h3>
        {updatedAt && (
          <span>Обновлено <time dateTime={updatedAt.toISOString()}>{updatedAt.toLocaleTimeString("ru-RU")}</time></span>
        )}
      </div>
      {error && <p role="alert" className="status-error">Не удалось обновить данные. {error}</p>}
      {!updatedAt && !error && <p role="status">Загружаем данные клуба…</p>}
      {updatedAt && seats.length === 0 && <p>Все места свободны.</p>}
      <ul className="monitor-grid">
        {seats.map((seat) => (
          <Seat key={seat.id} seat={seat} userId={user.id} onAttendance={applyAttendance} />
        ))}
      </ul>
    </section>
  );
}
