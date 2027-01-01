"""Vercel WSGI entry point for Patient Pilot.

Django must initialize its application registry before management commands such
as ``migrate`` are executed.  Keeping this ordering prevents
``AppRegistryNotReady: Apps aren't loaded yet`` during a Vercel cold start.
"""
import os
from pathlib import Path

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "patientpilot.settings")
os.environ.setdefault("VERCEL", "1")

from django.core.wsgi import get_wsgi_application

# Initialize Django first so installed apps, translations, models, and URL
# configuration are ready before any database command is called.
application = get_wsgi_application()
app = application

# Vercel's writable filesystem is /tmp.  Initialize the temporary SQLite
# database on a new serverless instance.  Existing instances skip this work.
_db = Path(os.environ.get("SQLITE_PATH", "/tmp/patient-pilot.sqlite3"))
if not _db.exists():
    from django.core.management import call_command

    call_command("migrate", interactive=False, verbosity=0)
