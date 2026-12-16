import { useEffect, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { accountApi, uploadUrl } from "../../shared/api/request.js";
import Bookings from "./Bookings.jsx";
import Icon from "../../components/Icon.jsx";
import { useAuth } from "../auth/AuthProvider.jsx";
import { updateAccount } from "../auth/authClient.js";

const EMPTY_STATUS = { text: "", error: false };

function FormStatus({ status }) {
  return (
    <p
      className={status.error ? "profile-status status-error" : "profile-status"}
      role={status.error ? "alert" : "status"}
    >
      {status.text}
    </p>
  );
}

function ProfileForm({ user, details, onSave, loading }) {
  const [detailsDraft, setDetailsDraft] = useState({});
  const [emailDraft, setEmailDraft] = useState("");
  const [busy, setBusy] = useState("");
  const [detailsStatus, setDetailsStatus] = useState(EMPTY_STATUS);
  const [emailStatus, setEmailStatus] = useState(EMPTY_STATUS);

  const draft = { ...details, ...detailsDraft };
  const fullName = draft.fullName.trim();
  const phone = draft.phone.trim();
  const detailsChanged = fullName !== details.fullName || phone !== details.phone;
  const email = emailDraft.trim();

  function changeDetail(field, value) {
    setDetailsDraft((previous) => ({ ...previous, [field]: value }));
    setDetailsStatus(EMPTY_STATUS);
  }

  async function saveDetails(event) {
    event.preventDefault();
    if (loading || busy || !detailsChanged) return;
    if (phone && (!/^\+?[\d\s()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))) {
      setDetailsStatus({ text: "Укажите номер телефона из 7–15 цифр.", error: true });
      return;
    }

    setBusy("details");
    setDetailsStatus(EMPTY_STATUS);
    try {
      await onSave({ full_name: fullName, phone });
      setDetailsDraft({});
      setDetailsStatus({ text: "Персональные данные сохранены." });
    } catch (error) {
      setDetailsStatus({ text: error.message, error: true });
    } finally {
      setBusy("");
    }
  }

  async function changeEmail(event) {
    event.preventDefault();
    if (busy || !email || email.toLowerCase() === user.email?.toLowerCase()) return;

    setBusy("email");
    setEmailStatus(EMPTY_STATUS);
    try {
      const updatedUser = await updateAccount({ email });
      setEmailDraft("");
      setEmailStatus({
        text: updatedUser.email?.toLowerCase() === email.toLowerCase()
          ? "Адрес электронной почты обновлён."
          : "Подтвердите смену адреса по ссылкам из писем Supabase.",
      });
    } catch (error) {
      setEmailStatus({ text: error.message, error: true });
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="profile-cards">
      <section className="panel profile-card" aria-labelledby="profile-details">
        <h3 id="profile-details">Персональные данные</h3>
        <form className="profile-form" onSubmit={saveDetails} aria-busy={busy === "details"}>
          <label className="form-field">
            <span>Имя</span>
            <input
              name="name"
              type="text"
              autoComplete="name"
              maxLength={100}
              value={draft.fullName}
              onChange={(event) => changeDetail("fullName", event.target.value)}
              disabled={loading || Boolean(busy)}
            />
          </label>
          <label className="form-field">
            <span>Контактный телефон</span>
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={32}
              value={draft.phone}
              onChange={(event) => changeDetail("phone", event.target.value)}
              disabled={loading || Boolean(busy)}
            />
          </label>
          <button type="submit" className="btn" disabled={loading || Boolean(busy) || !detailsChanged}>
            {busy === "details" ? "Сохраняем…" : "Сохранить данные"}
          </button>
          <FormStatus status={detailsStatus} />
        </form>
      </section>

      <section className="panel profile-card" aria-labelledby="profile-email">
        <h3 id="profile-email">Электронная почта</h3>
        <p className="profile-current-email">Текущий адрес <strong>{user.email}</strong></p>
        {user.new_email && (
          <p className="profile-current-email">Ожидает подтверждения <strong>{user.new_email}</strong></p>
        )}
        <form className="profile-form" onSubmit={changeEmail} aria-busy={busy === "email"}>
          <label className="form-field">
            <span>Новый адрес</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={emailDraft}
              onChange={(event) => {
                setEmailDraft(event.target.value);
                setEmailStatus(EMPTY_STATUS);
              }}
              disabled={Boolean(busy)}
              required
            />
          </label>
          <button
            type="submit"
            className="btn btn-outline"
            disabled={Boolean(busy) || !email || email.toLowerCase() === user.email?.toLowerCase()}
          >
            {busy === "email" ? "Отправляем запрос…" : "Сменить почту"}
          </button>
          <FormStatus status={emailStatus} />
        </form>
      </section>
    </div>
  );
}

function ProfileSummary({ user, profile, details, onUpload, loading }) {
  const fileInput = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState(EMPTY_STATUS);
  const [failedUrl, setFailedUrl] = useState(null);
  const avatar = uploadUrl(profile?.avatar_url);
  const showAvatar = avatar && avatar !== failedUrl;

  async function upload(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file || uploading) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setStatus({ text: "Выберите JPEG, PNG или WebP до 5 МиБ.", error: true });
      return;
    }
    setUploading(true);
    setStatus(EMPTY_STATUS);
    try {
      const body = new FormData();
      body.append("file", file);
      const { avatar_url } = await accountApi(user.id, "/profile/avatar", { method: "POST", body });
      onUpload(avatar_url);
      setStatus({ text: "Фото обновлено." });
    } catch (error) {
      setStatus({ text: error.message, error: true });
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="panel profile-card profile-summary">
      <div className="profile-avatar">
        {showAvatar
          ? <img src={avatar} alt="Аватар" onError={() => setFailedUrl(avatar)} />
          : <Icon name="users" size={38} />}
      </div>
      <div className="profile-identity">
        <strong>{details.fullName || user.email?.split("@")[0]}</strong>
        <span>{user.email}</span>
        {details.phone && <span>{details.phone}</span>}
      </div>
      <div className="profile-upload">
        <input hidden ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} />
        <button className="btn btn-outline" disabled={loading || uploading} onClick={() => fileInput.current.click()}>
          {uploading ? "Загрузка…" : showAvatar ? "Сменить фото" : "Загрузить фото"}
        </button>
        <small>JPEG, PNG или WebP до 5 МиБ</small>
        <FormStatus status={status} />
      </div>
    </section>
  );
}

function FavoriteGames({ favorites }) {
  return (
    <section className="panel profile-card">
      <h3>Избранное</h3>
      {favorites.error && (
        <p role="alert">{favorites.error} <button className="link-button" onClick={favorites.retry}>Повторить</button></p>
      )}
      {!favorites.games.length && !favorites.error && (
        favorites.busy ? <p>Загружаем игры…</p> : <p>Добавьте игры в избранное из <Link to="/#catalog">каталога</Link>.</p>
      )}
      <ul className="profile-list">
        {favorites.games.map((game) => (
          <li key={game.id}>
            <strong>{game.title}</strong>
            <button className="link-button" disabled={favorites.busy} onClick={() => favorites.remove(game)}>
              Удалить
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ProfilePage() {
  const { user } = useAuth();
  return <AccountProfile key={user.id} user={user} />;
}

function AccountProfile({ user }) {
  const { favorites, notify } = useOutletContext();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const metadata = user.user_metadata;
  const details = {
    fullName: profile?.full_name ?? (typeof metadata?.full_name === "string" ? metadata.full_name : ""),
    phone: profile?.phone ?? (typeof metadata?.contact_phone === "string" ? metadata.contact_phone : ""),
  };

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    accountApi(user.id, "/profile", { signal })
      .then((data) => { if (!signal.aborted) setProfile(data); })
      .catch((err) => { if (!signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [user.id, user.email, attempt]);

  async function saveDetails(body) {
    const { full_name, phone } = await accountApi(user.id, "/profile", { method: "PUT", body });
    setProfile((previous) => ({ ...previous, full_name, phone }));
  }

  return (
    <main className="profile-page page-enter">
      <h2>Личный кабинет</h2>
      {error && (
        <p role="alert">{error} <button className="link-button" onClick={() => {
          setError("");
          setAttempt((value) => value + 1);
        }}>Повторить</button></p>
      )}
      <ProfileSummary
        user={user}
        profile={profile}
        details={details}
        loading={!profile}
        onUpload={(avatar_url) => setProfile((previous) => ({ ...previous, avatar_url }))}
      />
      <ProfileForm user={user} details={details} onSave={saveDetails} loading={!profile} />
      <FavoriteGames favorites={favorites} />
      <Bookings userId={user.id} notify={notify} />
    </main>
  );
}
