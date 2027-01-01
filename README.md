---
title: Patient Pilot
emoji: 🩺
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# Patient Pilot

Django + Vosk prototype prepared for a Hugging Face Docker Space.

Required Space secrets/variables:

- `DJANGO_SECRET_KEY` — secret
- `GOOGLE_OAUTH_CLIENT_ID` — variable

Optional:

- `ALLOWED_HOSTS`
- `CSRF_TRUSTED_ORIGINS`
- email/reset variables already documented in `.env.example`

The included SQLite database is suitable for a student demo, but free Space storage is not guaranteed to persist across rebuilds.

## Recent Improvemnts - December 2026 

### Patient Safety
- Added a detailed medical desclaimer to the demo summary.
- Added a detailed confirmation before deleting a doctor visit summary.
- Clarified that Patient Pilot does not provide medical advice. diagnosis, or treatment.

### User Experience 
- Improved error messages with clear recovery instructions.
- Imporoved PDF download error handling messages.
- Added a user-friendly translation failure message. 

### Doctor Visit Summary 
 - Added symptom reporting dates to the demo summary.
 - Included the five most recent health logs. 
 - Added symptom severity and total health log count.
 - Included patient questions for the doctor.

## PDF Downloads
- Added automatic date and time downloaded PDF filenames.
- Avoided uncluding patient names in PDF filenames.

### Code Quality
- Resolved detected JavaScript synbtax errors.

## Medical Disclaimesr

Patient Pilot is designed to help patients porganize health information and prepare for healthcare appointments. It is not a substitute for professional medical advice, diagnosis, or treatment.

## Future Improvemnts

- Expand accessibility features.
- Improve multilingual error messages.
- Extend enhanced summaries to the backend.
- Conduct additional usability and functional testing.