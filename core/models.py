from django.conf import settings
from django.db import models

class PatientProfile(models.Model):
 user=models.OneToOneField(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="patient_profile")
 name=models.CharField(max_length=150,default="Patient")
 dob=models.DateField(null=True,blank=True); sex=models.CharField(max_length=30,blank=True); language=models.CharField(max_length=50,default="English")
 phone=models.CharField(max_length=40,blank=True); blood_group=models.CharField(max_length=10,blank=True); allergies=models.TextField(blank=True); conditions=models.TextField(blank=True)
 emergency_name=models.CharField(max_length=150,blank=True); emergency_phone=models.CharField(max_length=40,blank=True); doctor=models.CharField(max_length=150,blank=True); clinic=models.CharField(max_length=200,blank=True)
 visit=models.DateField(null=True,blank=True); visit_notes=models.TextField(blank=True); photo_data=models.TextField(blank=True)
 updated_at=models.DateTimeField(auto_now=True)

class HealthLog(models.Model):
 user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="health_logs")
 symptom=models.CharField(max_length=200); description=models.TextField(blank=True); severity=models.PositiveSmallIntegerField(default=5); time=models.DateTimeField(); activity=models.CharField(max_length=300,blank=True); triggers=models.TextField(blank=True); medication=models.TextField(blank=True)
 created_at=models.DateTimeField(auto_now_add=True)
 class Meta: ordering=["-time"]

class Medication(models.Model):
 user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="medications")
 name=models.CharField(max_length=200); dose=models.CharField(max_length=100,blank=True); frequency=models.CharField(max_length=150,blank=True); label_notes=models.TextField(blank=True); created_at=models.DateTimeField(auto_now_add=True)
 class Meta: ordering=["-created_at"]


class PatientSummary(models.Model):
 user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="patient_summaries")
 title=models.CharField(max_length=200,default="Patient-Reported Health Summary")
 content=models.TextField()
 language=models.CharField(max_length=20,default="English")
 is_deleted=models.BooleanField(default=False)
 deleted_at=models.DateTimeField(null=True,blank=True)
 created_at=models.DateTimeField(auto_now_add=True)
 updated_at=models.DateTimeField(auto_now=True)
 class Meta: ordering=["-created_at"]
 def __str__(self):return self.title
