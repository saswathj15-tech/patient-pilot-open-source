from django.contrib import admin
from .models import PatientProfile,HealthLog,Medication
admin.site.register([PatientProfile,HealthLog,Medication])
