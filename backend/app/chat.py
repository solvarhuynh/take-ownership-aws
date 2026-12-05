"""Storefront shopping assistant powered by Gemini API with live SQLite catalog fallback."""

from __future__ import annotations

import http.client
import json
import os
from pathlib import Path
import re
import threading
from typing import Any
import urllib.parse

from backend.app.rules import FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = PROJECT_ROOT / ".env"
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
FAST_FALLBACK_MODEL = "gemini-3.5-flash-lite"

_PLACEHOLDER_KEYS = {
    "",
    "your_api_key_here",
    "your_gemini_api_key",
    "your_gemini_api_key_here",
    "paste_your_key_here",
}

_STOPWORDS = {
    "loại",
    "máy",
    "cho",
    "tôi",
    "mình",
    "shop",
    "cửa",
    "hàng",
    "hỏi",
    "còn",
    "giá",
    "bao",
    "nhiêu",
    "có",
    "không",
    "gì",
    "nào",
    "vậy",
    "nhé",
    "nha",
    "ạ",
    "ơi",
    "ưu",
    "đãi",
    "khuyến",
    "mãi",
    "là",
    "và",
    "với",
    "của",
    "các",
    "những",
    "một",
    "được",
    "bên",
    "em",
    "anh",
    "chị",
    "the",
    "and",
    "for",
    "with",
    "what",
    "any",
    "have",
    "does",
    "are",
    "you",
}

_CATEGORY_LABELS_VI = {
    "laptop": "Laptop",
    "dien-thoai": "Điện thoại",
    "may-tinh-bang": "Máy tính bảng",
    "phu-kien": "Phụ kiện",
}

_CATEGORY_LABELS_EN = {
    "laptop": "Laptop",
    "dien-thoai": "Phone",
    "may-tinh-bang": "Tablet",
    "phu-kien": "Accessory",
}

_GRADE_MEANING_VI = {
    "A": "Như mới",
    "B": "Trầy nhẹ",
    "C": "Trầy rõ",
    "Parts": "Lấy linh kiện",
}

_GRADE_MEANING_EN = {
    "A": "Like new",
    "B": "Light wear",
    "C": "Visible wear",
    "Parts": "For parts",
}

# Thread-local HTTPS keep-alive connection pool to eliminate ~500ms TLS handshake per chat turn
_tls_local = threading.local()


def format_vnd(amount: int) -> str:
    """Format integer VND with dot thousands separators."""
    return f"{amount:,}".replace(",", ".") + " ₫"


def read_env_config(env_path: Path | None = None) -> tuple[str, str]:
    """Read GEMINI_API_KEY and GEMINI_MODEL live from .env or process environment."""
    target = env_path if env_path is not None else ENV_FILE
    file_values: dict[str, str] = {}
    if target.is_file():
        try:
            for raw_line in target.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                if line.startswith("export "):
                    line = line[7:].strip()
                key, value = line.split("=", 1)
                clean_val = value.strip()
                if len(clean_val) >= 2 and clean_val[0] == clean_val[-1] and clean_val[0] in {"'", '"'}:
                    clean_val = clean_val[1:-1].strip()
                file_values[key.strip()] = clean_val
        except OSError:
            pass

    api_key = file_values.get("GEMINI_API_KEY")
    if not api_key:
        api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key.casefold() in _PLACEHOLDER_KEYS:
        api_key = ""

    model = (
        file_values.get("GEMINI_MODEL")
        or os.environ.get("GEMINI_MODEL", "").strip()
        or DEFAULT_GEMINI_MODEL
    )
    return api_key, model


def _sanitize_brand_tone(text: str) -> str:
    """Remove exclamation marks per docs/BRAND.md calm, factual tone."""
    cleaned = text.strip().replace("!", ".")
    cleaned = re.sub(r"\.{2,}", ".", cleaned)
    return cleaned


def _format_catalog_for_prompt(products: list[dict[str, Any]], lang: str) -> str:
    lines: list[str] = []
    for p in products:
        cat = (
            _CATEGORY_LABELS_EN.get(p["category"], p["category"])
            if lang == "en"
            else _CATEGORY_LABELS_VI.get(p["category"], p["category"])
        )
        grade_label = (
            f"Parts ({_GRADE_MEANING_EN['Parts']})"
            if p["grade"] == "Parts" and lang == "en"
            else f"Grade {p['grade']} ({_GRADE_MEANING_EN.get(p['grade'], '')})"
            if lang == "en"
            else f"Parts - {_GRADE_MEANING_VI['Parts']}"
            if p["grade"] == "Parts"
            else f"Loại {p['grade']} - {_GRADE_MEANING_VI.get(p['grade'], '')}"
        )
        battery_str = (
            f"Pin {p['battery']}%"
            if p["battery"] is not None and lang != "en"
            else f"Battery {p['battery']}%"
            if p["battery"] is not None
            else ("No battery metric" if lang == "en" else "Phụ kiện")
        )
        stock_str = (
            ("Out of stock" if p["stock"] <= 0 else f"{p['stock']} in stock")
            if lang == "en"
            else ("Hết hàng" if p["stock"] <= 0 else f"Còn {p['stock']} máy")
        )
        lines.append(
            f"- {p['name']} ({cat}, {grade_label}, {battery_str}, {format_vnd(p['price'])}, {stock_str}): {p['description']}"
        )
    return "\n".join(lines)


def _build_system_prompt(products: list[dict[str, Any]], lang: str) -> str:
    catalog_text = _format_catalog_for_prompt(products, lang)
    free_ship = format_vnd(FREE_SHIPPING_THRESHOLD)
    std_ship = format_vnd(STANDARD_SHIPPING_FEE)
    preferred_lang = "English" if lang == "en" else "Vietnamese (Tiếng Việt)"
    return (
        "You are the shopping assistant for Take Ownership, a refurbished electronics store.\n"
        f"Reply in {preferred_lang} unless the user clearly writes in another language.\n"
        "Rules:\n"
        "- Be concise (2 to 4 short sentences or bullets), friendly, accurate, and never use exclamation marks.\n"
        "- Only cite real devices, prices, battery %, grades, and stock from the inventory below.\n"
        f"- Promotions & shipping: Free shipping on orders from {free_ship} upward ({std_ship} below {free_ship}); "
        "devices are already priced directly by cosmetic grade (A/B/C/Parts) with no hidden fees.\n"
        "- Payment: Cash on Delivery (COD), inspect device upon arrival.\n"
        "- Order tracking: Order Lookup tab (/orders/lookup) by 10-digit phone number.\n\n"
        f"Live inventory:\n{catalog_text}"
    )


def _post_gemini_keepalive(
    *, api_key: str, model: str, payload_bytes: bytes, timeout: float = 4.5
) -> tuple[int, bytes]:
    safe_model = urllib.parse.quote(model, safe="-._")
    path = f"/v1beta/models/{safe_model}:generateContent"
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "Connection": "keep-alive",
    }

    for attempt in range(2):
        conn: http.client.HTTPSConnection | None = getattr(_tls_local, "conn", None)
        if conn is None or attempt > 0:
            conn = http.client.HTTPSConnection("generativelanguage.googleapis.com", timeout=timeout)
            _tls_local.conn = conn
        else:
            conn.timeout = timeout

        try:
            conn.request("POST", path, body=payload_bytes, headers=headers)
            resp = conn.getresponse()
            raw = resp.read()
            return resp.status, raw
        except (OSError, http.client.HTTPException):
            try:
                conn.close()
            except Exception:
                pass
            _tls_local.conn = None
            if attempt == 1:
                raise
    raise TimeoutError("Gemini connection failed")


def _invoke_single_model(
    *,
    api_key: str,
    model: str,
    system_prompt: str,
    contents: list[dict[str, Any]],
) -> str:
    gen_config: dict[str, Any] = {
        "temperature": 0.3,
        "maxOutputTokens": 380,
    }
    if "3.5-flash-lite" in model or "3.1-flash-lite" in model or "3-flash" in model:
        gen_config["thinkingConfig"] = {"thinkingLevel": "MINIMAL"}
    elif "2.5-flash" in model:
        gen_config["thinkingConfig"] = {"thinkingBudget": 0}

    payload = json.dumps(
        {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": gen_config,
        }
    ).encode("utf-8")

    status_code, raw = _post_gemini_keepalive(
        api_key=api_key, model=model, payload_bytes=payload, timeout=4.5
    )
    if status_code != 200:
        raise ValueError(f"Gemini HTTP {status_code}")

    body = json.loads(raw.decode("utf-8"))
    candidates = body.get("candidates") or []
    for cand in candidates:
        parts = (cand.get("content") or {}).get("parts") or []
        chunks = [
            p.get("text", "")
            for p in parts
            if isinstance(p.get("text"), str) and not p.get("thought")
        ]
        combined = "".join(chunks).strip()
        if combined:
            return _sanitize_brand_tone(combined)
    raise ValueError("Empty Gemini response")


def _call_gemini_api(
    *,
    api_key: str,
    model: str,
    system_prompt: str,
    history: list[dict[str, str]],
    message: str,
) -> str:
    contents: list[dict[str, Any]] = []
    for turn in history[-6:]:
        text = turn.get("content", "").strip()
        if not text:
            continue
        role = "model" if turn.get("role") == "assistant" else "user"
        if contents and contents[-1]["role"] == role:
            contents[-1]["parts"][0]["text"] += f"\n{text}"
        else:
            contents.append({"role": role, "parts": [{"text": text}]})

    if contents and contents[-1]["role"] == "user":
        contents[-1]["parts"][0]["text"] += f"\n{message}"
    else:
        contents.append({"role": "user", "parts": [{"text": message}]})

    try:
        return _invoke_single_model(
            api_key=api_key,
            model=model,
            system_prompt=system_prompt,
            contents=contents,
        )
    except (OSError, TimeoutError, ValueError, KeyError, json.JSONDecodeError):
        if model != FAST_FALLBACK_MODEL:
            return _invoke_single_model(
                api_key=api_key,
                model=FAST_FALLBACK_MODEL,
                system_prompt=system_prompt,
                contents=contents,
            )
        raise


def _match_products_for_query(
    query: str, products: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    q = query.casefold()
    scored: list[tuple[int, dict[str, Any]]] = []

    cat_filter: str | None = None
    if any(k in q for k in ("laptop", "macbook", "thinkpad", "dell", "máy tính xách tay")):
        cat_filter = "laptop"
    elif any(k in q for k in ("điện thoại", "dien thoai", "phone", "iphone", "galaxy", "samsung", "pixel", "fairphone")):
        cat_filter = "dien-thoai"
    elif any(k in q for k in ("ipad", "tablet", "máy tính bảng", "may tinh bang")):
        cat_filter = "may-tinh-bang"
    elif any(k in q for k in ("phụ kiện", "phu kien", "accessory", "accessories", "sạc", "cáp", "airpods", "usb", "charger")):
        cat_filter = "phu-kien"

    wants_high_battery = any(k in q for k in ("pin tốt", "pin cao", "pin trâu", "strong battery", "good battery"))
    wants_cheap = any(k in q for k in ("rẻ nhất", "giá rẻ", "tiết kiệm", "cheap", "cheapest", "budget", "affordable"))

    tokens = [
        t
        for t in re.split(r"[^a-z0-9à-ỹ]+", q)
        if len(t) >= 3 and t not in _STOPWORDS
    ]

    for p in products:
        score = 0
        name_low = p["name"].casefold()
        desc_low = (p["description"] or "").casefold()

        if name_low in q:
            score += 14
        for tok in tokens:
            if tok in name_low:
                score += 6
            elif len(tok) >= 4 and tok in desc_low:
                score += 2

        if cat_filter and p["category"] == cat_filter:
            score += 5
        if wants_high_battery and (p["battery"] or 0) >= 88:
            score += 3
        if p["stock"] > 0 and score > 0:
            score += 2

        if score >= 5:
            scored.append((score, p))

    if wants_cheap and not scored:
        in_stock = [p for p in products if p["stock"] > 0]
        in_stock.sort(key=lambda item: item["price"])
        return in_stock[:3]

    scored.sort(key=lambda pair: (-pair[0], pair[1]["price"]))
    return [item for _, item in scored[:3]]


def _extract_mentioned_products(
    reply_text: str, query: str, products: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    low_reply = reply_text.casefold()
    mentioned = [p for p in products if p["name"].casefold() in low_reply]
    if mentioned:
        return mentioned[:3]
    return _match_products_for_query(query, products)


def _describe_product_line(p: dict[str, Any], lang: str) -> str:
    if lang == "en":
        grade_str = "Parts" if p["grade"] == "Parts" else f"Grade {p['grade']} ({_GRADE_MEANING_EN.get(p['grade'], '')})"
        bat_str = f", battery {p['battery']}%" if p["battery"] is not None else ""
        stock_str = "sold out" if p["stock"] <= 0 else f"{p['stock']} in stock"
        return f"• {p['name']} — {format_vnd(p['price'])} ({grade_str}{bat_str}, {stock_str})"

    grade_str = "Parts - Lấy linh kiện" if p["grade"] == "Parts" else f"Loại {p['grade']} - {_GRADE_MEANING_VI.get(p['grade'], '')}"
    bat_str = f", pin {p['battery']}%" if p["battery"] is not None else ""
    stock_str = "hết hàng" if p["stock"] <= 0 else f"còn {p['stock']} máy"
    return f"• {p['name']} — {format_vnd(p['price'])} ({grade_str}{bat_str}, {stock_str})"


def _build_local_reply(
    message: str, products: list[dict[str, Any]], lang: str
) -> tuple[str, list[dict[str, Any]]]:
    q = message.casefold()
    in_stock = [p for p in products if p["stock"] > 0]

    # 1. Promotions / discounts / shipping questions
    if any(
        k in q
        for k in (
            "ưu đãi",
            "khuyến mãi",
            "giảm giá",
            "voucher",
            "discount",
            "promo",
            "deal",
            "ship",
            "giao hàng",
            "vận chuyển",
            "phí giao",
            "delivery",
            "shipping",
        )
    ):
        if lang == "en":
            return (
                f"Orders from {format_vnd(FREE_SHIPPING_THRESHOLD)} receive free shipping "
                f"({format_vnd(STANDARD_SHIPPING_FEE)} flat fee below {format_vnd(FREE_SHIPPING_THRESHOLD)}). "
                "Devices are priced directly by condition grade (Grade A, B, C, or Parts) and you pay on delivery after inspection.",
                [],
            )
        return (
            f"Hiện cửa hàng ưu đãi miễn phí giao hàng cho mọi đơn từ {format_vnd(FREE_SHIPPING_THRESHOLD)} trở lên "
            f"(đơn dưới {format_vnd(FREE_SHIPPING_THRESHOLD)} phí giao {format_vnd(STANDARD_SHIPPING_FEE)}). "
            "Giá từng máy đã được niêm yết tiết kiệm trực tiếp theo phân loại ngoại hình A/B/C và bạn được kiểm tra máy trước khi thanh toán COD.",
            [],
        )

    # 2. Order lookup / tracking questions
    if any(k in q for k in ("tra cứu", "đơn hàng", "mã đơn", "order", "track", "lookup", "kiểm tra đơn")):
        if lang == "en":
            return (
                "You can open Order Lookup in the top navigation bar and enter the 10-digit phone number used at checkout to check your order status.",
                [],
            )
        return (
            "Bạn mở mục Tra cứu đơn trên thanh điều hướng và nhập số điện thoại 10 chữ số lúc đặt hàng để xem mã đơn và trạng thái giao hàng.",
            [],
        )

    # 3. Grade / condition explanation questions
    if any(k in q for k in ("phân loại", "loại a", "loại b", "loại c", "parts", "grade", "ngoại hình", "kiểm định")):
        if lang == "en":
            return (
                "Every device is graded transparently before listing:\n"
                "• Grade A - Like new: minimal to zero cosmetic wear, fully functional.\n"
                "• Grade B - Light wear: light casing scratches, screen and hardware tested.\n"
                "• Grade C - Visible wear: noticeable wear from use, stable verified hardware.\n"
                "• Parts - For parts: sold as-is for repair or component harvesting.",
                [],
            )
        return (
            "Mỗi thiết bị đều được phân loại ngoại hình rõ ràng trước khi mở bán:\n"
            "• Loại A - Như mới: ngoại hình đẹp, hầu như không trầy xước.\n"
            "• Loại B - Trầy nhẹ: vài vết xước nhỏ ở vỏ, màn hình và tính năng ổn định.\n"
            "• Loại C - Trầy rõ: có vết xước rõ do sử dụng, phần cứng đã kiểm định tốt.\n"
            "• Parts - Lấy linh kiện: bán phục vụ sửa chữa hoặc lấy linh kiện.",
            [],
        )

    # 4. Payment / COD questions
    if any(k in q for k in ("thanh toán", "trả tiền", "cod", "payment", "pay")):
        if lang == "en":
            return (
                "All orders use Cash on Delivery (COD). You can inspect the device condition upon arrival before paying.",
                [],
            )
        return (
            "Cửa hàng áp dụng thanh toán khi nhận hàng (COD). Bạn được kiểm tra ngoại hình thiết bị khi nhận rồi mới thanh toán.",
            [],
        )

    # 5. Matched products by keyword, category, battery, or price
    matched = _match_products_for_query(message, products)
    if matched:
        lines = "\n".join(_describe_product_line(p, lang) for p in matched)
        if lang == "en":
            return (
                f"Here are the matching devices currently in our catalog:\n{lines}",
                matched,
            )
        return (
            f"Dưới đây là các thiết bị phù hợp hiện có tại cửa hàng:\n{lines}",
            matched,
        )

    # 6. General greeting / overview with top Grade-A picks
    featured = [p for p in in_stock if p["grade"] == "A"][:3] or in_stock[:3]
    lines = "\n".join(_describe_product_line(p, lang) for p in featured)
    if lang == "en":
        return (
            f"Currently {len(in_stock)} of {len(products)} catalog models are in stock, with free shipping from {format_vnd(FREE_SHIPPING_THRESHOLD)}. "
            f"Here are a few standout in-stock picks:\n{lines}",
            featured,
        )
    return (
        f"Hiện cửa hàng có {len(in_stock)}/{len(products)} mẫu còn hàng, miễn phí giao hàng từ {format_vnd(FREE_SHIPPING_THRESHOLD)}. "
        f"Gợi ý một số thiết bị nổi bật đang sẵn hàng:\n{lines}",
        featured,
    )


def generate_shop_reply(
    *,
    message: str,
    history: list[dict[str, str]],
    products: list[dict[str, Any]],
    lang: str = "vi",
    env_path: Path | None = None,
) -> dict[str, Any]:
    """Answer a customer question via Gemini API when configured, or live catalog fallback."""
    clean_lang = "en" if lang == "en" else "vi"
    api_key, model = read_env_config(env_path)

    if api_key:
        system_prompt = _build_system_prompt(products, clean_lang)
        try:
            reply_text = _sanitize_brand_tone(
                _call_gemini_api(
                    api_key=api_key,
                    model=model,
                    system_prompt=system_prompt,
                    history=history,
                    message=message,
                )
            )
            suggested = _extract_mentioned_products(reply_text, message, products)
            return {
                "reply": reply_text,
                "mode": "gemini",
                "suggested_products": suggested,
            }
        except (OSError, TimeoutError, ValueError, KeyError, json.JSONDecodeError):
            pass

    fallback_reply, suggested = _build_local_reply(message, products, clean_lang)
    return {
        "reply": _sanitize_brand_tone(fallback_reply),
        "mode": "local",
        "suggested_products": suggested,
    }
