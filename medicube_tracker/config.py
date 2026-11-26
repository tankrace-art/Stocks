"""Configuration for Medicube Trend Tracker"""
import os
from dotenv import load_dotenv

load_dotenv()

# Exolyt (TikTok analytics) credentials
EXOLYT_EMAIL = os.getenv("EXOLYT_EMAIL", "hoyounggal@khnp.co.kr")
EXOLYT_PASSWORD = os.getenv("EXOLYT_PASSWORD", "82017rkf!")
EXOLYT_HASHTAG_URL = "https://exolyt.com/hashtags/medicube"
EXOLYT_LOGIN_URL = "https://exolyt.com/en/login"

# Target brand keywords (Korean, English, Japanese)
BRAND_KEYWORDS = [
    "medicube", "Medicube", "MEDICUBE",
    "메디큐브", "메디뷰트",
    "メディキューブ",  # Japanese
]
ANUA_KEYWORDS = [
    "anua", "ANUA",
    "아누아",
    "アヌア",  # Japanese
]

# Product-name keywords unique to each brand
# (used when the brand name itself doesn't appear in the product title)
MEDICUBE_PRODUCT_KW = [
    # Brand name variants (Japanese)
    "メディキューブ",
    # Signature product lines
    "age-r", "agr-r",
    "pdrn",
    "booster mini", "부스터 미니",
    "제로모공", "zero pore",   # Medicube Zero Pore line
    "exosome", "엑소좀",
    "아젤라인산", "azelaic",
    "txa", "나시드산",
    "16bb",
]
ANUA_PRODUCT_KW = [
    # Brand name variants (Japanese)
    "アヌア",
    # Signature product lines
    "heartleaf",              # Anua's hero ingredient
    "어성초",                  # Korean heartleaf
    "77%",                    # Anua toner "Heartleaf 77%"
]

# Dr.Melaxin (닥터멜락신) - acquired by Medicube/APR
# "melaxin" covers Dr.Melaxin / Dr. Melaxin / DrMelaxin / dr melaxin
DRMELAXIN_KEYWORDS = [
    "melaxin",
    "닥터멜락신", "닥터멜라신", "멜락신", "멜라신",
    "ドクターメラクシン", "メラクシン",  # Japanese
]


def is_drmelaxin(*texts: str) -> bool:
    """True if any of the given texts mentions Dr.Melaxin."""
    combined = " ".join(t for t in texts if t).lower()
    return any(kw in combined for kw in DRMELAXIN_KEYWORDS)


# Brands tracked per product rank (key, display label, header color)
TRACKED_BRANDS = [
    ("medicube", "Medicube", "2F5496"),
    ("anua", "Anua", "2E7D32"),
    ("drmelaxin", "Dr.Melaxin", "8E44AD"),
]

# Brands tracked on Qoo10 & Olive Young
QOO10_OY_BRANDS = ["medicube", "anua", "drmelaxin"]

APR_BRANDS = ["medicube", "d'alba", "ANUA", "celimax", "BIODANCE", "Dr.Melaxin"]

# Amazon country configurations (Beauty Top 100)
# lang: Accept-Language header value for each country
AMAZON_COUNTRIES = {
    "미국":    {"url": "https://www.amazon.com/Best-Sellers-Beauty/zgbs/beauty/",    "domain": "amazon.com",    "lang": "en-US,en;q=0.9"},
    "일본":    {"url": "https://www.amazon.co.jp/gp/bestsellers/beauty/",           "domain": "amazon.co.jp",  "lang": "ja-JP,ja;q=0.9,en;q=0.8"},
    "영국":    {"url": "https://www.amazon.co.uk/Best-Sellers-Beauty/zgbs/beauty/", "domain": "amazon.co.uk",  "lang": "en-GB,en;q=0.9"},
    "독일":    {"url": "https://www.amazon.de/Best-Sellers-Beauty/zgbs/beauty/",    "domain": "amazon.de",     "lang": "de-DE,de;q=0.9,en;q=0.8"},
    "프랑스":  {"url": "https://www.amazon.fr/Best-Sellers-Beauty/zgbs/beauty/",    "domain": "amazon.fr",     "lang": "fr-FR,fr;q=0.9,en;q=0.8"},
    "스페인":  {"url": "https://www.amazon.es/Best-Sellers-Beauty/zgbs/beauty/",    "domain": "amazon.es",     "lang": "es-ES,es;q=0.9,en;q=0.8"},
    "이탈리아":{"url": "https://www.amazon.it/Best-Sellers-Beauty/zgbs/beauty/",    "domain": "amazon.it",     "lang": "it-IT,it;q=0.9,en;q=0.8"},
    "캐나다":  {"url": "https://www.amazon.ca/Best-Sellers-Beauty/zgbs/beauty/",    "domain": "amazon.ca",     "lang": "en-CA,en;q=0.9"},
}

# Qoo10 Japan - beauty bestsellers
QOO10_URLS = [
    "https://www.qoo10.jp/gmkt.inc/BestSellers/?g=2",         # 뷰티
    "https://www.qoo10.jp/gmkt.inc/BestSellers/?g=28000",     # 여성 건강&뷰티
    "https://www.qoo10.jp/gmkt.inc/BestSellers/",             # 전체 베스트
]
QOO10_URL = QOO10_URLS[0]

# Olive Young Global
OLIVEYOUNG_URL = "https://global.oliveyoung.com/display/page/best-seller"

# Google Trends
GOOGLE_TRENDS_KEYWORDS = ["medicube"]
GOOGLE_TRENDS_GEO = ""  # Worldwide
GOOGLE_TRENDS_TIMEFRAME = "today 3-m"  # Last 3 months

# SerpAPI (Google Trends 대체 - 월 100건 무료)
# API 키 발급: https://serpapi.com/ 에서 무료 가입
SERPAPI_KEY = os.getenv("SERPAPI_KEY", "")

# Output settings
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "medicube_reports")
os.makedirs(OUTPUT_DIR, exist_ok=True)

# Base request headers
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/121.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-US,en;q=0.9,ko;q=0.8",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Encoding": "gzip, deflate, br",
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
}
