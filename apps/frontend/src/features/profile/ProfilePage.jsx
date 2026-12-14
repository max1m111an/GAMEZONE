import { useState } from "react";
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

function ProfileForm({ user }) {
  const [detailsDraft, setDetailsDraft] = useState({});
  const [emailDraft, setEmailDraft] = useState("");
  const [busy, setBusy] = useState("");
  const [detailsStatus, setDetailsStatus] = useState(EMPTY_STATUS);
  const [emailStatus, setEmailStatus] = useState(EMPTY_STATUS);

  const metadata = user.user_metadata;
  const details = {
    fullName: typeof metadata?.full_name === "string" ? metadata.full_name : "",
    phone: typeof metadata?.contact_phone === "string" ? metadata.contact_phone : "",
  };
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
    if (busy || !detailsChanged) return;
    if (phone && (!/^\+?[\d\s()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))) {
      setDetailsStatus({ text: "Укажите номер телефона из 7–15 цифр.", error: true });
      return;
    }

    setBusy("details");
    setDetailsStatus(EMPTY_STATUS);
    try {
      const data = {};
      if (fullName !== details.fullName) data.full_name = fullName;
      if (phone !== details.phone) data.contact_phone = phone;
      await updateAccount({ data });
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
              disabled={Boolean(busy)}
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
              disabled={Boolean(busy)}
            />
          </label>
          <button type="submit" className="btn" disabled={Boolean(busy) || !detailsChanged}>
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

export default function ProfilePage() {
  const { user } = useAuth();

  return (
    <main className="profile-page page-enter">
      <div className="profile-heading">
        <span className="profile-icon" aria-hidden="true"><Icon name="users" size={26} /></span>
        <h2>Личный кабинет</h2>
      </div>
      <ProfileForm key={user.id} user={user} />
    </main>
  );
}
