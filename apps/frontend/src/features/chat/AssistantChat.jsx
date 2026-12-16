import { useEffect, useRef, useState } from "react";
import Icon from "../../components/Icon.jsx";
import { api } from "../../shared/api/request.js";
import "./chat.css";

const SUGGESTIONS = [
  "Во что поиграть вдвоём?",
  "Сколько стоит час игры?",
  "Как забронировать место?",
];

export default function AssistantChat({ storageKey = "gamezone-chat:guest" }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [turns, setTurns] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
      if (!Array.isArray(saved)) return [];
      return saved.filter((turn) =>
        turn && typeof turn.question === "string" && turn.question.trim().length > 0 &&
        turn.question.length <= 1500 && typeof turn.answer === "string" && turn.answer.length > 0
      );
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const request = useRef(null);
  const launcher = useRef(null);
  const input = useRef(null);
  const log = useRef(null);
  const lastAnswer = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(turns));
    } catch {
      // Чат продолжает работать в памяти, если хранилище недоступно.
    }
  }, [storageKey, turns]);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (open && !window.matchMedia("(pointer: coarse)").matches) {
      input.current.focus({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    if (!open || (!turns.length && !pending && !error)) return;
    const container = log.current;
    container.scrollTop = container.scrollHeight;
    // У длинного ответа оставляем на экране начало текста.
    if (!pending && !error && lastAnswer.current) {
      const offset = lastAnswer.current.getBoundingClientRect().top - container.getBoundingClientRect().top;
      if (offset < 12) container.scrollTop += offset - 12;
    }
  }, [open, expanded, turns, pending, error]);

  function minimize() {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
  }

  function clearChat() {
    request.current?.abort();
    request.current = null;
    setTurns([]);
    setPending("");
    setError("");
    setDraft("");
    input.current.focus();
  }

  async function send(text) {
    const message = text.trim();
    if (!message || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const history = turns.slice(-5).map(({ question, answer }) => ({
      question, answer: answer.slice(0, 4000),
    }));
    setPending(message);
    setDraft("");
    setError("");
    input.current.focus({ preventScroll: true });
    try {
      const { reply } = await api("/chat", {
        method: "POST",
        body: JSON.stringify({ message, history }),
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setTurns((previous) => [...previous, { question: message, answer: reply }]);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err.message);
      setDraft(message);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending("");
      }
    }
  }

  function onKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(draft);
    }
  }

  if (!open) {
    return (
      <button type="button" className="chat-launcher" ref={launcher} onClick={() => setOpen(true)}
        aria-label="Открыть чат с ИИ-помощником" aria-haspopup="dialog">
        <Icon name="chat" size={24} />
        <span>ИИ-чат</span>
      </button>
    );
  }

  const sizeLabel = expanded ? "Уменьшить окно" : "Развернуть чат";
  return (
    <section className={expanded ? "chat-panel chat-panel--large" : "chat-panel"}
      role="dialog" aria-label="Помощник GameZone"
      onKeyDown={(event) => { if (event.key === "Escape") minimize(); }}>
      <div className="chat-bar">
        <div className="chat-mark"><Icon name="chat" size={23} /></div>
        <div className="chat-name">
          <strong>GameZone</strong>
          <span>ИИ-помощник · DeepSeek</span>
        </div>
        <button type="button" aria-label="Очистить чат" title="Очистить чат" onClick={clearChat}
          disabled={!turns.length && !pending && !draft && !error}>
          <Icon name="trash" size={18} />
        </button>
        <button type="button" aria-label={sizeLabel} title={sizeLabel}
          onClick={() => setExpanded(!expanded)}>
          <Icon name={expanded ? "shrink" : "expand"} size={18} />
        </button>
        <button type="button" aria-label="Свернуть чат" title="Свернуть чат" onClick={minimize}>
          <Icon name="minimize" size={22} />
        </button>
      </div>

      <div className="chat-log" ref={log} role="log" aria-label="Сообщения" tabIndex={0}>
        {!turns.length && !pending && !error && (
          <div className="chat-welcome">
            <h2>Чем помочь?</h2>
            <p>Подберу игру для компании, расскажу о ценах и подскажу, как записаться.</p>
            {SUGGESTIONS.map((question) => (
              <button type="button" key={question} onClick={() => send(question)}>
                {question}<Icon name="arrowRight" size={16} />
              </button>
            ))}
            <small>Сообщения обрабатывает DeepSeek. Не отправляй пароли и личные данные.</small>
          </div>
        )}
        {turns.map(({ question, answer }, index) => (
          <div className="chat-turn" key={index}>
            <p className="chat-question">{question}</p>
            <p className="chat-answer" ref={index === turns.length - 1 ? lastAnswer : null}>{answer}</p>
          </div>
        ))}
        {pending && (
          <div className="chat-turn">
            <p className="chat-question">{pending}</p>
            <p className="chat-wait"><span className="spinner" aria-hidden="true" /> Готовлю ответ…</p>
          </div>
        )}
        {error && <p className="chat-error" role="alert">{error}</p>}
      </div>

      <form className="chat-compose" onSubmit={(event) => {
        event.preventDefault();
        send(draft);
      }}>
        <textarea ref={input} rows={2} maxLength={1500} aria-label="Сообщение"
          placeholder="Напиши сообщение…" value={draft} readOnly={Boolean(pending)}
          onChange={(event) => setDraft(event.target.value)} onKeyDown={onKeyDown} />
        <button type="submit" disabled={Boolean(pending) || !draft.trim()} aria-label="Отправить сообщение">
          <Icon name="arrowUp" size={22} />
        </button>
      </form>
    </section>
  );
}
