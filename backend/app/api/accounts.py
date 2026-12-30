"""HTTP layer for accounts: request schema, cookie and error codes, no rules."""
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel

from ..accounts import forms, service
from ..accounts.limits import TooMany

COOKIE = "cego_session"
ERRORS = {service.Unauthorized: 401, service.Forbidden: 403, service.Taken: 409, forms.Invalid: 422,
          TooMany: 429, service.Closed: 503}


def json_only(request: Request):
    """A form on a foreign page cannot send JSON, so it cannot change anything here."""
    content = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if request.method != "GET" and content != "application/json":
        raise HTTPException(415, "Nur JSON")


router = APIRouter(prefix="/api", dependencies=[Depends(json_only)])


class Registration(BaseModel):
    username: str = ""
    email: str = ""
    password: str = ""
    first_name: str = ""
    last_name: str = ""
    street: str = ""
    house_number: str = ""
    postal_code: str = ""
    city: str = ""
    country: str = ""
    accepted: bool = False
    website: str = ""  # honeypot


class Token(BaseModel):
    token: str


class Login(BaseModel):
    login: str = ""
    password: str = ""


class Email(BaseModel):
    email: str = ""


class NewPassword(BaseModel):
    token: str
    password: str = ""


class Changes(BaseModel):
    first_name: str | None = None
    last_name: str | None = None
    street: str | None = None
    house_number: str | None = None
    postal_code: str | None = None
    city: str | None = None
    country: str | None = None
    password: str | None = None
    new_password: str | None = None


class Password(BaseModel):
    password: str = ""


def _call(function, *args):
    try:
        return function(*args)
    except tuple(ERRORS) as error:
        raise HTTPException(ERRORS[type(error)], str(error))


def _accounts(request):
    return request.app.state.accounts


def _ip(request):
    return request.client.host if request.client else ""


@router.post("/auth/register", status_code=202)
def register(form: Registration, request: Request):
    _call(_accounts(request).register, form.model_dump(), _ip(request))
    return {}


@router.post("/auth/verify", status_code=204)
def verify(body: Token, request: Request):
    _call(_accounts(request).verify, body.token)


@router.post("/auth/login")
def login(body: Login, request: Request, response: Response):
    token, profile = _call(_accounts(request).login, body.login, body.password, _ip(request))
    response.set_cookie(COOKIE, token, max_age=service.SESSION_SECONDS, httponly=True, samesite="lax",
                        secure=request.app.state.settings.secure_cookie)
    return profile


@router.post("/auth/logout", status_code=204)
def logout(request: Request, response: Response):
    _accounts(request).logout(request.cookies.get(COOKIE))
    response.delete_cookie(COOKIE)


@router.post("/auth/forgot", status_code=202)
def forgot(body: Email, request: Request):
    _call(_accounts(request).forgot, body.email, _ip(request))
    return {}


@router.post("/auth/reset", status_code=204)
def reset(body: NewPassword, request: Request):
    _call(_accounts(request).reset, body.token, body.password)


@router.get("/me")
def me(request: Request):
    return _call(_accounts(request).profile, request.cookies.get(COOKIE))


@router.patch("/me")
def change(body: Changes, request: Request):
    return _call(_accounts(request).update, request.cookies.get(COOKIE), body.model_dump(), _ip(request))


@router.delete("/me", status_code=204)
def delete(body: Password, request: Request, response: Response):
    user_id = _call(_accounts(request).delete, request.cookies.get(COOKIE), body.password, _ip(request))
    request.app.state.tables.remove_user(user_id)
    response.delete_cookie(COOKIE)
