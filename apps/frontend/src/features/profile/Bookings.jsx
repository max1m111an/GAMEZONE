import { useEffect, useState } from "react";
import { accountApi } from "../../shared/api/request.js";
import useResource from "../../shared/api/useResource.js";
import { ZONES } from "../../shared/zones.js";

function localDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function BookingForm({ busy, onBook }) {
  const games = useResource("/games");
  const services = useResource("/services");
  const available = services.items.filter((service) => service.is_active);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (new Date(`${values.session_date}T${values.session_time}`) <= new Date()) {
      setError("Выберите дату и время в будущем.");
      return;
    }
    if (await onBook({ ...values, game_id: Number(values.game_id), service_id: Number(values.service_id) })) {
      form.reset();
    }
  }

  if (games.loading || services.loading) return <p>Загружаем игры и услуги…</p>;
  if (games.error || services.error) {
    return <p role="alert">{games.error || services.error} <button className="link-button" onClick={() => {
      games.refresh();
      services.refresh();
    }}>Повторить</button></p>;
  }
  if (!games.items.length || !available.length) return <p>Запись откроется, когда появятся игры и доступные услуги.</p>;

  return (
    <form className="profile-form booking-form" onSubmit={submit} onChange={() => setError("")}>
      <label className="form-field">
        <span>Игра</span>
        <select name="game_id" required disabled={busy}>
          <option value="">Выберите игру</option>
          {games.items.map((game) => <option key={game.id} value={game.id}>{game.title}</option>)}
        </select>
      </label>
      <label className="form-field">
        <span>Услуга</span>
        <select name="service_id" required disabled={busy}>
          <option value="">Выберите услугу</option>
          {available.map((service) => <option key={service.id} value={service.id}>{service.title}</option>)}
        </select>
      </label>
      <label className="form-field">
        <span>Дата</span>
        <input type="date" name="session_date" min={localDate()} required disabled={busy} />
      </label>
      <label className="form-field">
        <span>Время</span>
        <input type="time" name="session_time" required disabled={busy} />
      </label>
      <label className="form-field">
        <span>Зона</span>
        <select name="room" required disabled={busy}>
          {ZONES.map((zone) => <option key={zone}>{zone}</option>)}
        </select>
      </label>
      <button className="btn" disabled={busy}>Записаться</button>
      {error && <p className="status-error" role="alert">{error}</p>}
    </form>
  );
}

export default function Bookings({ userId, notify }) {
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    accountApi(userId, "/bookings/my", { signal })
      .then((rows) => { if (!signal.aborted) setBookings(rows); })
      .catch((err) => { if (!signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [userId, attempt]);

  async function changeBooking(path, method, body) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      const saved = await accountApi(userId, path, { method, body });
      setBookings((rows) => method === "POST"
        ? [saved, ...rows]
        : rows.map((row) => row.id === saved.id ? saved : row));
      notify(method === "POST" ? "Запись создана" : "Запись отменена", "success");
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel profile-card">
      <h3>Мои записи</h3>
      <BookingForm busy={busy || !bookings} onBook={(body) => changeBooking("/bookings", "POST", body)} />
      {error && (
        <p role="alert" className="status-error">{error} {!bookings && (
          <button className="link-button" onClick={() => {
            setError("");
            setAttempt((value) => value + 1);
          }}>Повторить</button>
        )}</p>
      )}
      {!bookings && !error && <p>Загружаем записи…</p>}
      {bookings?.length === 0 && <p>У вас пока нет записей.</p>}
      <ul className="profile-list">
        {bookings?.map((row) => (
          <li key={row.id}>
            <div>
              <strong>{row.game_title} · {row.service_title}</strong>
              <div>{row.session_date.split("-").reverse().join(".")} в {row.session_time.slice(0, 5)} · {row.room}</div>
            </div>
            {row.status === "active" ? (
              <>
                <span className="profile-status">Активна</span>
                <button className="link-button" disabled={busy}
                  onClick={() => changeBooking(`/bookings/${row.id}/cancel`, "PATCH")}>
                  Отменить
                </button>
              </>
            ) : <span>Отменена</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
