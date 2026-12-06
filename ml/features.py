"""URL feature extraction — shared by train.py and app.py so training and prediction always match."""
import ipaddress
from urllib.parse import urlparse

SUSPICIOUS_WORDS = [
    "login", "signin", "verify", "verification", "secure", "account", "update", "confirm",
    "password", "credential", "bank", "wallet", "payment", "invoice", "billing", "support",
    "unlock", "suspend", "security", "authenticate", "webscr", "bonus", "free", "kyc", "reward",
]

FEATURE_NAMES = [
    "url_length", "domain_length", "is_ip", "is_https", "subdomain_count",
    "digit_count", "digit_ratio", "letter_ratio", "special_ratio",
    "at_count", "dash_count", "underscore_count", "dot_count", "slash_count",
    "question_count", "equal_count", "ampersand_count", "percent_count",
    "suspicious_word_count", "path_length", "query_length", "query_parameter_count",
    "unique_char_ratio",
]


def normalize_url(url: str) -> str:
    url = str(url).strip().lower()
    if not url.startswith(("http://", "https://")):
        url = "http://" + url
    return url


def extract_features(url: str) -> dict:
    url = normalize_url(url)
    parsed = urlparse(url)
    hostname = (parsed.hostname or "").rstrip(".")
    path = parsed.path or ""
    query = parsed.query or ""
    n = len(url) or 1

    try:
        ipaddress.ip_address(hostname)
        is_ip = 1
    except ValueError:
        is_ip = 0

    digits = sum(c.isdigit() for c in url)
    letters = sum(c.isalpha() for c in url)
    special = sum(not c.isalnum() for c in url)

    return {
        "url_length": len(url),
        "domain_length": len(hostname),
        "is_ip": is_ip,
        "is_https": int(parsed.scheme == "https"),
        "subdomain_count": max(len(hostname.split(".")) - 2, 0) if hostname else 0,
        "digit_count": digits,
        "digit_ratio": digits / n,
        "letter_ratio": letters / n,
        "special_ratio": special / n,
        "at_count": url.count("@"),
        "dash_count": url.count("-"),
        "underscore_count": url.count("_"),
        "dot_count": url.count("."),
        "slash_count": url.count("/"),
        "question_count": url.count("?"),
        "equal_count": url.count("="),
        "ampersand_count": url.count("&"),
        "percent_count": url.count("%"),
        "suspicious_word_count": sum(1 for w in SUSPICIOUS_WORDS if w in url),
        "path_length": len(path),
        "query_length": len(query),
        "query_parameter_count": query.count("&") + 1 if query else 0,
        "unique_char_ratio": len(set(url)) / n,
    }
