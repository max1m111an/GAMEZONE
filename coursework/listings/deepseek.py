def ask_deepseek(key: str, messages: list[dict[str, str]]) -> str:
    body = {
        "model": "deepseek-flash",
        "messages": messages,
        "thinking": {"type": "disabled"},
        "max_tokens": 700,
        "stream": False,
    }
    request = Request(
        DEEPSEEK_URL,
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
    )
    request.add_unredirected_header("Authorization", f"Bearer {key}")
    try:
        with urlopen(request, timeout=35) as response:
            answer = json.load(response)["choices"][0]["message"]["content"]
    except HTTPError as exc:
        exc.close()
        if exc.code == 429:
            raise HTTPException(429, "DeepSeek перегружен. Попробуйте чуть позже.") from exc
        if exc.code in (401, 402, 403):
            raise HTTPException(503, "Помощник временно недоступен. Попробуйте позже.") from exc
        raise HTTPException(502, "Не удалось получить ответ от DeepSeek.") from exc
    except TimeoutError as exc:
        raise HTTPException(504, "DeepSeek долго не отвечает. Повторите запрос.") from exc
    except (OSError, HTTPClientError, ValueError, KeyError, IndexError, TypeError) as exc:
        raise HTTPException(502, "Не удалось получить ответ от DeepSeek.") from exc
    if not isinstance(answer, str) or not answer.strip():
        raise HTTPException(502, "DeepSeek вернул пустой ответ. Повторите запрос.")
    return answer.strip()