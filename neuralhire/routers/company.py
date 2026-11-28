"""
NeuralHire — Company / Page Router
Serves all HTML template pages directly as static files (FileResponse).

WHY FileResponse instead of Jinja2 TemplateResponse:
  All 4 HTML files are self-contained — they do NOT use any server-side
  template variables. All data is loaded client-side via JS fetch() calls
  to the /api/v1/* endpoints.

  Using Jinja2 TemplateResponse would crash on any {{ }} or {% %} syntax
  that exists inside the embedded JavaScript (e.g. template literals,
  object destructuring). FileResponse serves the raw HTML safely.
"""
import os
from fastapi import APIRouter
from fastapi.responses import FileResponse

router = APIRouter(tags=["Pages"])

# Absolute path to templates directory
_TEMPLATES_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "templates"
)


def _template(filename: str) -> FileResponse:
    """Return a FileResponse for a template file."""
    path = os.path.join(_TEMPLATES_DIR, filename)
    return FileResponse(path, media_type="text/html")


@router.get("/", response_class=FileResponse)
async def landing():
    """Public landing / marketing page."""
    return _template("landing.html")


@router.get("/signin", response_class=FileResponse)
async def signin():
    """Company login page."""
    return _template("company_signin.html")


@router.get("/signup", response_class=FileResponse)
async def signup_page():
    """Company registration wizard."""
    return _template("company_signup.html")


@router.get("/dashboard", response_class=FileResponse)
async def dashboard():
    """
    Company dashboard.
    Auth guard is enforced client-side: if no JWT in localStorage,
    JS immediately redirects to /signin.
    """
    return _template("company_dashboard.html")


@router.get("/playback", response_class=FileResponse)
async def playback():
    """Interview session playback screen."""
    return _template("session_playback.html")


@router.get("/apply/{form_id}", response_class=FileResponse)
async def apply_form_page(form_id: str):
    """Public candidate apply form (shareable link)."""
    return _template("apply_form.html")
