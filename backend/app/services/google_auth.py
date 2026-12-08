"""Google "Sign in with Google"-ийн ID token шалгах. Түлхүүрийг Google-ийн нийтийн сертификатаар шалгана."""

from app.config import settings


def verify_google_credential(credential: str) -> dict:
    """Хүчинтэй бол {sub, email, email_verified, name} буцаана. Бусад үед ValueError."""
    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token

    info = id_token.verify_oauth2_token(credential, google_requests.Request(), settings.google_client_id)
    return {
        "sub": info["sub"],
        "email": str(info.get("email", "")).lower(),
        "email_verified": bool(info.get("email_verified")),
        "name": info.get("name") or "",
    }
