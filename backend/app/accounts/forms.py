"""What a user may enter. Messages are shown as they are."""
import re
import unicodedata

from email_validator import EmailNotValidError, validate_email

ADDRESS = {  # field: (label, shortest, longest)
    "first_name": ("Vorname", 1, 80),
    "last_name": ("Nachname", 1, 80),
    "street": ("Straße", 1, 120),
    "house_number": ("Hausnummer", 1, 20),
    "postal_code": ("Postleitzahl", 2, 20),
    "city": ("Ort", 1, 80),
    "country": ("Land", 2, 60),
}
PASSWORD_LENGTH = (10, 128)
USERNAME = re.compile(r"[A-Za-z0-9ÄÖÜäöüß_-]{3,20}")  # no look-alike letters of other alphabets
RESERVED = {"du", "resi", "bärbel", "xaver", "admin", "cego"}  # the table's own names
BANNED = ("arschloch", "fotze", "hitler", "hurensohn", "nigger", "wichser")


class Invalid(ValueError):
    pass


def name_key(username):
    """Two names with the same key count as the same name."""
    return unicodedata.normalize("NFKC", username).casefold()


def username(value):
    value = unicodedata.normalize("NFKC", value).strip()
    if not USERNAME.fullmatch(value):
        raise Invalid("Nutzername: 3 bis 20 Zeichen, nur Buchstaben, Ziffern, _ und -")
    key = name_key(value)
    if key in {name_key(n) for n in RESERVED} or any(word in key for word in BANNED):
        raise Invalid("Diesen Nutzernamen kannst du nicht verwenden")
    return value


def email(value):
    try:
        return validate_email(value.strip(), check_deliverability=False).normalized.lower()
    except EmailNotValidError:
        raise Invalid("Das ist keine gültige E-Mail-Adresse")


def password(value):
    shortest, longest = PASSWORD_LENGTH
    if not shortest <= len(value) <= longest:
        raise Invalid(f"Das Passwort braucht {shortest} bis {longest} Zeichen")
    return value


def address(values):
    clean = {}
    for field, (label, shortest, longest) in ADDRESS.items():
        value = (values.get(field) or "").strip()
        if not value:
            raise Invalid(f"Bitte ausfüllen: {label}")
        if not (shortest <= len(value) <= longest and value.isprintable()):
            raise Invalid(f"{label}: {shortest} bis {longest} Zeichen")
        clean[field] = value
    return clean
