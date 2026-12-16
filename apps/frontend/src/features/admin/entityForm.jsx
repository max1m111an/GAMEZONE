import { useRef } from "react";

const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, "0");
  const minutes = index % 2 === 0 ? "00" : "30";
  return { value: `${hours}:${minutes}`, label: `${hours}:${minutes}` };
});

export function toFormValues(item, fields) {
  return Object.fromEntries(
    fields.map(({ name, type }) => {
      const value = item?.[name];
      if (value === undefined || value === null) {
        return [name, type === "bool" ? false : ""];
      }
      if (type === "bool") return [name, Boolean(value)];
      if (type === "time") return [name, String(value).slice(0, 5)];
      return [name, String(value)];
    })
  );
}

export function buildPayload(form, fields) {
  const payload = {};

  for (const field of fields) {
    const raw = form[field.name];

    if (field.type === "bool") {
      payload[field.name] = Boolean(raw);
      continue;
    }

    const text = String(raw ?? "").trim();
    if (!text) throw new Error(`Заполните поле «${field.label}»`);

    if (field.type === "time") {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) {
        throw new Error(
          `Поле «${field.label}» должно быть временем в формате ЧЧ:ММ (00:00–23:59)`
        );
      }
      payload[field.name] = `${text}:00`;
      continue;
    }

    if (field.type === "int") {
      const number = Number(text);
      if (!Number.isInteger(number)) {
        throw new Error(`Поле «${field.label}» должно быть целым числом`);
      }
      payload[field.name] = number;
    } else if (field.type === "decimal") {
      const number = Number(text);
      if (!Number.isFinite(number)) {
        throw new Error(`Поле «${field.label}» должно быть числом`);
      }
      payload[field.name] = number;
    } else {
      payload[field.name] = text;
    }
  }

  return payload;
}

export function FieldInput({ field, value, onChange }) {
  // Обычный select и время — оба выпадающих списка; время всегда 24-часовое.
  const options =
    field.type === "select"
      ? field.options
      : field.type === "time"
        ? TIME_OPTIONS
        : null;

  if (options) {
    return (
      <label className="form-field">
        <span>{field.label}</span>
        <select
          value={value}
          onChange={(event) => onChange(field.name, event.target.value)}
          required
        >
          <option value="">Выберите...</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (field.type === "bool") {
    return (
      <label className="form-field form-field--check">
        <input
          type="checkbox"
          aria-label={field.label}
          checked={Boolean(value)}
          onChange={(event) => onChange(field.name, event.target.checked)}
        />
        <span>{field.label}</span>
      </label>
    );
  }

  if (field.type === "textarea") {
    return (
      <label className="form-field">
        <span>{field.label}</span>
        <textarea
          rows={3}
          value={value ?? ""}
          onChange={(event) => onChange(field.name, event.target.value)}
          required
        />
      </label>
    );
  }

  if (field.type === "int" || field.type === "decimal") {
    return <NumberField field={field} value={value} onChange={onChange} />;
  }

  return (
    <label className="form-field">
      <span>{field.label}</span>
      <input
        type="text"
        value={value ?? ""}
        onChange={(event) => onChange(field.name, event.target.value)}
        required
      />
    </label>
  );
}

function NumberField({ field, value, onChange }) {
  const input = useRef(null);
  const max = field.name === "rating" ? 5 : undefined;
  function adjust(direction) {
    if (direction > 0) input.current.stepUp();
    else input.current.stepDown();
    onChange(field.name, input.current.value);
  }

  return (
    <div className="form-field">
      <span>{field.label}</span>
      <div className="admin-number">
        <button type="button" aria-label={`Уменьшить – ${field.label}`}
          disabled={Number(value) <= 0} onClick={() => adjust(-1)}>−</button>
        <input ref={input} type="number" aria-label={field.label} min={0} max={max}
          step={field.type === "decimal" ? 0.1 : 1} required value={value ?? ""}
          onChange={(event) => onChange(field.name, event.target.value)} />
        <button type="button" aria-label={`Увеличить – ${field.label}`}
          disabled={max !== undefined && Number(value) >= max} onClick={() => adjust(1)}>+</button>
      </div>
    </div>
  );
}
