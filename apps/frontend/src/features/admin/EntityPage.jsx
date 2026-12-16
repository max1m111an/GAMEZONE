import { accountApi, uploadUrl } from "../../shared/api/request.js";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import Reveal from "../../components/Reveal.jsx";
import useDelayedLoading from "../../hooks/useDelayedLoading.js";
import { useAuth } from "../auth/AuthProvider.jsx";
import { FieldInput, buildPayload, toFormValues } from "./entityForm.jsx";
import useCrud from "./useCrud.js";

function CoverThumbnail({ path }) {
  const src = uploadUrl(path);
  return src ? <img className="cover-thumb" src={src} alt="" /> : null;
}

function CoverUpload({ game, userId, refresh }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      await accountApi(userId, `/games/${game.id}/cover`, { method: "POST", body });
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="cover-upload">
      <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} />
      <button type="button" className="btn btn--small btn--ghost" disabled={busy}
        onClick={() => input.current.click()}>
        {busy ? "Загрузка…" : game.cover_url ? "Сменить обложку" : "Обложка"}
      </button>
      {error && <p className="status-error" role="alert">{error}</p>}
    </div>
  );
}

export default function EntityPage({ title, path, fields, empty, columns, hint }) {
  const { user } = useAuth();
  const isSuperuser = Boolean(user?.isSuperuser);
  const owns = (item) => Boolean(user && (isSuperuser || item.user_id === user.id));
  const { items, loading, error, refresh, create, update, remove } = useCrud(path);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(empty);
  const [actionError, setActionError] = useState("");
  const showSkeleton = useDelayedLoading(loading);

  function fieldSetter(setter) {
    return (name, value) => setter((current) => ({ ...current, [name]: value }));
  }

  const changeForm = fieldSetter(setForm);
  const changeEditForm = fieldSetter(setEditForm);

  async function handleAdd(event) {
    event.preventDefault();
    setActionError("");
    try {
      await create(buildPayload(form, fields));
      setForm(empty);
    } catch (err) {
      setActionError(err.message);
    }
  }

  function startEdit(item) {
    setActionError("");
    setEditingId(item.id);
    setEditForm(toFormValues(item, fields));
  }

  async function handleSave(id) {
    setActionError("");
    try {
      await update(id, buildPayload(editForm, fields));
      setEditingId(null);
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDelete(id) {
    setActionError("");
    try {
      await remove(id);
      if (editingId === id) setEditingId(null);
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <div className="section-block admin-page page-enter">
      <Reveal className="section-head">
        <h2>{title}</h2>
      </Reveal>

      {hint && <p className="catalog-note">{hint}</p>}

      {user ? (
        <section className="panel">
          <h3>Добавить запись</h3>
          <form className="admin-form" onSubmit={handleAdd}>
            {fields.map((field) => (
              <FieldInput
                key={field.name}
                field={field}
                value={form[field.name]}
                onChange={changeForm}
              />
            ))}
            <button type="submit" className="btn">
              Добавить
            </button>
          </form>
          {actionError && <p className="status-error">{actionError}</p>}
        </section>
      ) : <p className="auth-hint"><Link to="/login">Войдите</Link>, чтобы добавлять записи.</p>}

      <section className="panel">
        <h3>Список</h3>
        {showSkeleton && items.length === 0 && (
          <div className="admin-table-wrap" aria-hidden="true">
            <table className="admin-table skeleton-table">
              <tbody>
                {Array.from({ length: 4 }).map((_, row) => (
                  <tr key={row}>
                    {columns.map((column) => (
                      <td key={column.name}>
                        <span className="skeleton-bar" />
                      </td>
                    ))}
                    {user && (
                      <td>
                        <span className="skeleton-bar skeleton-bar--short" />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {error && (
          <p className="status-error">
            {error}{" "}
            <button type="button" className="link-button" onClick={refresh}>
              Повторить
            </button>
          </p>
        )}
        {!loading && !error && items.length === 0 && (
          <p className="catalog-note">Записей пока нет.</p>
        )}

        <div className={`admin-table-wrap data-fade ${items.length > 0 ? "is-visible" : ""}`} aria-busy={loading}>
          {items.length > 0 && (
            <table className="admin-table">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column.name}>{column.label}</th>
                  ))}
                  {user && <th>Действия</th>}
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) =>
                  owns(item) && editingId === item.id ? (
                    <tr key={item.id} style={{ "--row": Math.min(index, 8) }}>
                      {fields.map((field) => (
                        <td key={field.name}>
                          <FieldInput
                            field={field}
                            value={editForm[field.name]}
                            onChange={changeEditForm}
                          />
                        </td>
                      ))}
                      <td className="admin-actions">
                        <button
                          type="button"
                          className="btn btn--small"
                          onClick={() => handleSave(item.id)}
                        >
                          Сохранить
                        </button>
                        <button
                          type="button"
                          className="btn btn--small btn--ghost"
                          onClick={() => setEditingId(null)}
                        >
                          Отмена
                        </button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={item.id} style={{ "--row": Math.min(index, 8) }}>
                      {columns.map((column) => (
                        <td key={column.name}>
                          {column.name === "title" && item.cover_url && (
                            <CoverThumbnail path={item.cover_url} />
                          )}
                          {column.format
                            ? column.format(item[column.name])
                            : item[column.name]}
                        </td>
                      ))}
                      {user && (
                        <td>
                          {owns(item) && (
                            <div className="admin-actions">
                              {path === "/games" && (
                                <CoverUpload game={item} userId={user.id} refresh={refresh} />
                              )}
                              <button
                                type="button"
                                className="btn btn--small btn--ghost"
                                onClick={() => startEdit(item)}
                              >
                                Изменить
                              </button>
                              <button
                                type="button"
                                className="btn btn--small btn--danger"
                                onClick={() => handleDelete(item.id)}
                              >
                                Удалить
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  )
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
