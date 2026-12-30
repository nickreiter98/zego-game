"""HTTP layer for tables: lobby, moves and the stream of updates. No rules here."""
import asyncio
import json
import time

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from ..tables import records, service
from .accounts import COOKIE, json_only
from .accounts import _call as _account_call
from .routes import Action, Version

ERRORS = {service.NotFound: 404, service.Forbidden: 403, service.Conflict: 409, ValueError: 422}
POLL_SECONDS = 0.5
KEEPALIVE_SECONDS = 15

router = APIRouter(prefix="/api/tables", dependencies=[Depends(json_only)])
records_router = APIRouter(prefix="/api")


class NewTable(BaseModel):
    rounds: int = 12
    private: bool = False


def member(request: Request):
    return _account_call(request.app.state.accounts.member, request.cookies.get(COOKIE))


def _call(function, *args):
    try:
        return function(*args)
    except tuple(ERRORS) as error:
        raise HTTPException(ERRORS[type(error)], str(error))


def _tables(request):
    return request.app.state.tables


@records_router.get("/history")
def history(request: Request, user=Depends(member)):
    return records.history(_tables(request).database, user["id"])


@records_router.get("/ranking")
def ranking(request: Request):
    """Public: user names and results only."""
    return records.ranking(_tables(request).database)


@router.get("")
def lobby(request: Request, user=Depends(member)):
    return _tables(request).lobby(user)


@router.post("")
def create(body: NewTable, request: Request, user=Depends(member)):
    return _call(_tables(request).create, user, body.rounds, body.private)


@router.get("/{code}/room")
def room(code: str, request: Request, user=Depends(member)):
    return _call(_tables(request).room, user, code)


@router.post("/{code}/join")
def join(code: str, request: Request, user=Depends(member)):
    return _call(_tables(request).join, user, code)


@router.post("/{code}/leave", status_code=204)
def leave(code: str, request: Request, user=Depends(member)):
    _call(_tables(request).leave, user, code)


@router.post("/{code}/start", status_code=204)
def start(code: str, request: Request, user=Depends(member)):
    _call(_tables(request).start, user, code)


@router.get("/{code}")
def read(code: str, request: Request, user=Depends(member)):
    return _call(_tables(request).view, user, code)


@router.post("/{code}/actions")
def act(code: str, action: Action, request: Request, user=Depends(member)):
    return _call(_tables(request).act, user, code, action.version,
                 action.model_dump(exclude={"version"}, exclude_none=True))


@router.post("/{code}/rounds")
def next_round(code: str, body: Version, request: Request, user=Depends(member)):
    return _call(_tables(request).next_round, user, code, body.version)


@router.get("/{code}/stream")
async def stream(code: str, request: Request, after: int = -1, user=Depends(member)):
    """Server-sent events: the table as this seat sees it, whenever something changes. While the stream
    is open the player counts as present. It ends after a while; the browser then opens a new one."""
    tables = _tables(request)
    last = request.headers.get("last-event-id", "")
    sent = int(last) if last.isdigit() else after
    await run_in_threadpool(_call, tables.view, user, code, sent)  # errors as status codes, not in the stream

    async def messages():
        nonlocal sent
        revision, quiet_since = None, time.monotonic()
        ends = time.monotonic() + request.app.state.stream_seconds
        while True:
            try:
                current = await run_in_threadpool(tables.seen, user["id"], code)
                if current != revision:  # read the revision first: a change in between is sent again, not lost
                    update = await run_in_threadpool(tables.view, user, code, sent)
                    revision, sent, quiet_since = current, update["version"], time.monotonic()
                    yield f"id: {sent}\ndata: {json.dumps(update)}\n\n"
                elif time.monotonic() - quiet_since > KEEPALIVE_SECONDS:
                    quiet_since = time.monotonic()
                    yield ": keepalive\n\n"
            except (service.NotFound, service.Forbidden):
                return  # left or gone
            if time.monotonic() >= ends:
                return
            await asyncio.sleep(POLL_SECONDS)

    return StreamingResponse(messages(), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})
