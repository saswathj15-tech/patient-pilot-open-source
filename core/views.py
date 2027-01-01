import base64, binascii, html, io, json, logging, os, urllib.request, urllib.error, wave
from collections import defaultdict
from django.contrib.auth import authenticate,login,logout,get_user_model
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse, HttpResponse
from django.shortcuts import render, redirect
from django.conf import settings
from django.views.decorators.http import require_http_methods
from django.views.decorators.csrf import csrf_exempt, ensure_csrf_cookie
from django.utils.dateparse import parse_datetime,parse_date
from django.utils import timezone
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.core.mail import send_mail
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from .models import PatientProfile,HealthLog,Medication,PatientSummary
User=get_user_model()
logger=logging.getLogger(__name__)
MAX_IMAGE_B64=8_000_000
SUPPORTED_TRANSLATE={"en","es","fr","ta","zh","ar","hi","te","ko","ja","ml"}

def body(request):
 try:return json.loads(request.body or b'{}')
 except json.JSONDecodeError:return {}
def err(message,status=400):return JsonResponse({'error':message},status=status)
def profile_dict(p):
 return {'name':p.name,'dob':p.dob.isoformat() if p.dob else '','sex':p.sex,'language':p.language,'phone':p.phone,'bloodGroup':p.blood_group,'allergies':p.allergies,'conditions':p.conditions,'emergencyName':p.emergency_name,'emergencyPhone':p.emergency_phone,'doctor':p.doctor,'clinic':p.clinic,'visit':p.visit.isoformat() if p.visit else '','visitNotes':p.visit_notes,'photoData':p.photo_data}
def log_dict(x):return {'id':str(x.id),'symptom':x.symptom,'description':x.description,'severity':x.severity,'time':timezone.localtime(x.time).strftime('%Y-%m-%dT%H:%M'),'activity':x.activity,'triggers':x.triggers,'medication':x.medication}
def med_dict(x):return {'id':str(x.id),'name':x.name,'dose':x.dose,'frequency':x.frequency,'labelNotes':x.label_notes}
def summary_dict(x):
 return {'id':str(x.id),'title':x.title,'content':x.content,'language':x.language,'isDeleted':x.is_deleted,'createdAt':timezone.localtime(x.created_at).isoformat(),'updatedAt':timezone.localtime(x.updated_at).isoformat(),'deletedAt':timezone.localtime(x.deleted_at).isoformat() if x.deleted_at else None}
@ensure_csrf_cookie
def index(request):
 client_id=(os.getenv('GOOGLE_OAUTH_CLIENT_ID') or '').strip()
 return render(request,'index.html',{
  'google_oauth_client_id':client_id,
  'google_login_uri':request.build_absolute_uri('/api/google-login'),
 })
def about(request):return render(request,'about.html')
def how_to(request):return render(request,'how-to.html')
def health_api(request):return JsonResponse({'ok':True,'service':'patient-pilot'})
@require_http_methods(['GET'])
def session_api(request):
 if not request.user.is_authenticated:return JsonResponse({'authenticated':False})
 p,_=PatientProfile.objects.get_or_create(user=request.user)
 return JsonResponse({'authenticated':True,'user':{'email':request.user.email,'id':request.user.id},'profile':profile_dict(p),'logs':[log_dict(x) for x in request.user.health_logs.all()],'medications':[med_dict(x) for x in request.user.medications.all()]})
@require_http_methods(['POST'])
def register_api(request):
 d=body(request);email=(d.get('email') or '').strip().lower();password=d.get('password') or ''
 if not email or '@' not in email:return err('Enter a valid email address.')
 try: validate_password(password)
 except ValidationError as exc:return err(' '.join(exc.messages))
 if User.objects.filter(username=email).exists():return err('An account with this email already exists.')
 u=User.objects.create_user(username=email,email=email,password=password);PatientProfile.objects.create(user=u);login(request,u);return JsonResponse({'ok':True})
@require_http_methods(['POST'])
def login_api(request):
 d=body(request);email=(d.get('email') or '').strip().lower();u=authenticate(request,username=email,password=d.get('password') or '')
 if not u:return err('Email or password is incorrect.',401)
 login(request,u);return JsonResponse({'ok':True})

@csrf_exempt
@require_http_methods(['POST'])
def google_login_api(request):
 """Receive a Google Identity Services redirect POST and create a Django session."""
 client_id=(os.getenv('GOOGLE_OAUTH_CLIENT_ID') or '').strip()
 if not client_id:
  return redirect('/?google_error=Google+Sign-In+is+not+configured')
 cookie_token=request.COOKIES.get('g_csrf_token','')
 form_token=request.POST.get('g_csrf_token','')
 if not cookie_token or not form_token or cookie_token != form_token:
  return redirect('/?google_error=Google+Sign-In+security+check+failed')
 credential=(request.POST.get('credential') or '').strip()
 if not credential:
  return redirect('/?google_error=Google+did+not+return+a+sign-in+credential')
 try:
  from google.auth.transport import requests as google_requests
  from google.oauth2 import id_token
  payload=id_token.verify_oauth2_token(credential,google_requests.Request(),client_id)
  email=(payload.get('email') or '').strip().lower()
  if not email or payload.get('email_verified') is not True:
   raise ValueError('Google account email was not verified.')
  user,created=User.objects.get_or_create(username=email,defaults={'email':email})
  changed=[]
  if user.email != email:
   user.email=email;changed.append('email')
  first=(payload.get('given_name') or '').strip()
  last=(payload.get('family_name') or '').strip()
  if first and user.first_name != first:
   user.first_name=first;changed.append('first_name')
  if last and user.last_name != last:
   user.last_name=last;changed.append('last_name')
  if created:
   user.set_unusable_password();changed.append('password')
  if changed:user.save(update_fields=changed)
  profile,_=PatientProfile.objects.get_or_create(user=user)
  display_name=(payload.get('name') or '').strip()
  if display_name and (not profile.name or profile.name == 'Patient'):
   profile.name=display_name[:150];profile.save(update_fields=['name'])
  login(request,user,backend='django.contrib.auth.backends.ModelBackend')
  return redirect('/?google_login=success')
 except Exception as exc:
  logger.exception('Google Sign-In verification failed: %s', exc)
  return redirect('/?google_error=Google+Sign-In+could+not+be+verified.+Check+the+OAuth+client+ID+and+authorized+origin.')



def _send_password_reset_email(request, email, reset_url):
 subject='Reset your Patient Pilot password'
 text=(
  'We received a request to reset your Patient Pilot password.\n\n'
  f'Open this link to choose a new password:\n{reset_url}\n\n'
  'This link is time-limited. If you did not request it, you can ignore this email.'
 )
 resend_key=(os.getenv('RESEND_API_KEY') or '').strip()
 if resend_key:
  sender=(os.getenv('PASSWORD_RESET_FROM_EMAIL') or 'Patient Pilot <onboarding@resend.dev>').strip()
  payload=json.dumps({'from':sender,'to':[email],'subject':subject,'text':text}).encode('utf-8')
  req=urllib.request.Request('https://api.resend.com/emails',data=payload,headers={'Authorization':f'Bearer {resend_key}','Content-Type':'application/json'},method='POST')
  try:
   with urllib.request.urlopen(req,timeout=25) as response:
    response_body=response.read().decode('utf-8','replace')
    if response.status>=300:raise RuntimeError(f'Email provider rejected the request (HTTP {response.status}).')
    logger.info('Password reset email accepted by Resend for %s: %s',email,response_body[:300])
    return 'Resend'
  except urllib.error.HTTPError as exc:
   detail=exc.read().decode('utf-8','replace')
   logger.error('Resend password-reset failure for %s: HTTP %s %s',email,exc.code,detail)
   raise RuntimeError('The email provider rejected the reset email. Verify the sender/domain and RESEND_API_KEY.') from exc
 if getattr(settings,'EMAIL_HOST_USER','') and getattr(settings,'EMAIL_HOST_PASSWORD',''):
  sent=send_mail(subject,text,getattr(settings,'DEFAULT_FROM_EMAIL',settings.EMAIL_HOST_USER),[email],fail_silently=False)
  if sent != 1:raise RuntimeError('SMTP did not confirm that the reset email was sent.')
  logger.info('Password reset email accepted by SMTP for %s',email)
  return 'SMTP'
 raise RuntimeError('Password reset email is not configured. Add RESEND_API_KEY and PASSWORD_RESET_FROM_EMAIL, or configure SMTP credentials.')

@require_http_methods(['POST'])
def forgot_password_api(request):
 d=body(request);email=(d.get('email') or '').strip().lower()
 # Always return a neutral message so callers cannot discover registered accounts.
 neutral='If an account exists for that email, a password-reset link has been sent.'
 if not email or '@' not in email:return err('Enter a valid email address.')
 try:u=User.objects.get(username=email)
 except User.DoesNotExist:return JsonResponse({'ok':True,'message':neutral})
 uid=urlsafe_base64_encode(force_bytes(u.pk));token=default_token_generator.make_token(u)
 base_url=(os.getenv('PASSWORD_RESET_BASE_URL') or request.build_absolute_uri('/')).rstrip('/')
 reset_url=f'{base_url}/?reset_uid={uid}&reset_token={token}'
 try:provider=_send_password_reset_email(request,email,reset_url)
 except Exception as exc:
  logger.exception('Password reset delivery failed for %s',email)
  return err(f'Password-reset email could not be sent. {exc}',503)
 return JsonResponse({'ok':True,'message':neutral,'deliveryProvider':provider})

@require_http_methods(['POST'])
def reset_password_api(request):
 d=body(request);uid=(d.get('uid') or '').strip();token=(d.get('token') or '').strip();password=d.get('password') or ''
 try: validate_password(password)
 except ValidationError as exc:return err(' '.join(exc.messages))
 try:
  user_id=force_str(urlsafe_base64_decode(uid));u=User.objects.get(pk=user_id)
 except (TypeError,ValueError,OverflowError,User.DoesNotExist):return err('This password-reset link is invalid or expired.',400)
 if not default_token_generator.check_token(u,token):return err('This password-reset link is invalid or expired.',400)
 u.set_password(password);u.save(update_fields=['password']);return JsonResponse({'ok':True,'message':'Your password has been reset. You can now sign in.'})

@require_http_methods(['POST'])
def logout_api(request):logout(request);return JsonResponse({'ok':True})
@csrf_exempt
@login_required
@require_http_methods(['GET','PUT'])
def profile_api(request):
 p,_=PatientProfile.objects.get_or_create(user=request.user)
 if request.method=='GET':return JsonResponse(profile_dict(p))
 d=body(request);p.name=(d.get('name') or 'Patient')[:150];p.dob=parse_date(d.get('dob') or '') ;p.sex=d.get('sex','');p.language=d.get('language','English');p.phone=d.get('phone','');p.blood_group=d.get('bloodGroup','');p.allergies=d.get('allergies','');p.conditions=d.get('conditions','');p.emergency_name=d.get('emergencyName','');p.emergency_phone=d.get('emergencyPhone','');p.doctor=d.get('doctor','');p.clinic=d.get('clinic','');p.visit=parse_date(d.get('visit') or '');p.visit_notes=d.get('visitNotes','');p.photo_data=d.get('photoData','');p.save();return JsonResponse(profile_dict(p))
@csrf_exempt
@login_required
@require_http_methods(['GET','POST','DELETE'])
def logs_api(request):
 if request.method=='GET':return JsonResponse({'logs':[log_dict(x) for x in request.user.health_logs.all()]})
 if request.method=='DELETE':request.user.health_logs.all().delete();return JsonResponse({'ok':True})
 d=body(request);dt=parse_datetime(d.get('time') or '')
 if not dt:return err('A valid date and time is required.')
 if timezone.is_naive(dt):dt=timezone.make_aware(dt,timezone.get_current_timezone())
 # Only one guided check-in per user per calendar day; other logs remain allowed.
 activity=(d.get('activity') or '').strip()
 if activity=='Quick health check-in' and request.user.health_logs.filter(activity='Quick health check-in',time__date=timezone.localdate(dt)).exists():
  return err('Today’s health check-in is already completed. Use Add log to record something new.',409)
 # Reject repeated records even if their timestamps differ slightly.
 symptom=(d.get('symptom') or '').strip()
 description=(d.get('description') or '').strip()
 severity=max(1,min(10,int(d.get('severity',5))))
 if request.user.health_logs.filter(time__date=timezone.localdate(dt),symptom__iexact=symptom,description__iexact=description,severity=severity,activity__iexact=activity,triggers__iexact=(d.get('triggers') or '').strip(),medication__iexact=(d.get('medication') or '').strip()).exists():
  return err('This health log has already been recorded. Edit the existing entry instead.',409)
 x=HealthLog.objects.create(user=request.user,symptom=(d.get('symptom') or '').strip(),description=d.get('description',''),severity=max(1,min(10,int(d.get('severity',5)))),time=dt,activity=d.get('activity',''),triggers=d.get('triggers',''),medication=d.get('medication',''))
 return JsonResponse(log_dict(x),status=201)
@csrf_exempt
@login_required
@require_http_methods(['PUT','DELETE'])
def log_detail_api(request,item_id):
 try:x=request.user.health_logs.get(id=item_id)
 except HealthLog.DoesNotExist:return err('Log not found.',404)
 if request.method=='DELETE':x.delete();return JsonResponse({'ok':True})
 d=body(request);dt=parse_datetime(d.get('time') or '')
 if dt and timezone.is_naive(dt):dt=timezone.make_aware(dt,timezone.get_current_timezone())
 proposed_time=dt or x.time
 proposed_symptom=(d.get('symptom') or x.symptom).strip()
 proposed_description=(d.get('description') or '').strip()
 proposed_severity=max(1,min(10,int(d.get('severity',5))))
 proposed_activity=(d.get('activity') or '').strip()
 if request.user.health_logs.exclude(pk=x.pk).filter(time__date=timezone.localdate(proposed_time),symptom__iexact=proposed_symptom,description__iexact=proposed_description,severity=proposed_severity,activity__iexact=proposed_activity,triggers__iexact=(d.get('triggers') or '').strip(),medication__iexact=(d.get('medication') or '').strip()).exists():
  return err('This health log already exists. Edit the existing entry instead.',409)
 x.symptom=(d.get('symptom') or x.symptom).strip();x.description=d.get('description','');x.severity=max(1,min(10,int(d.get('severity',5))));x.time=dt or x.time;x.activity=d.get('activity','');x.triggers=d.get('triggers','');x.medication=d.get('medication','');x.save();return JsonResponse(log_dict(x))
@csrf_exempt
@login_required
@require_http_methods(['GET','POST'])
def medications_api(request):
 if request.method=='GET':return JsonResponse({'medications':[med_dict(x) for x in request.user.medications.all()]})
 d=body(request);name=(d.get('name') or '').strip()
 if not name:return err('Medication name is required.')
 x=Medication.objects.create(user=request.user,name=name[:200],dose=(d.get('dose') or '')[:100],frequency=(d.get('frequency') or '')[:150],label_notes=(d.get('labelNotes') or '')[:10000]);return JsonResponse(med_dict(x),status=201)
@csrf_exempt
@login_required
@require_http_methods(['DELETE'])
def medication_detail_api(request,item_id):
 try:request.user.medications.get(id=item_id).delete()
 except Medication.DoesNotExist:return err('Medication not found.',404)
 return JsonResponse({'ok':True})
@csrf_exempt
@login_required
@require_http_methods(['POST'])
def summary_api(request):
 p,_=PatientProfile.objects.get_or_create(user=request.user);logs=list(request.user.health_logs.order_by('time'));meds=list(request.user.medications.all())
 if not logs:return err('Add at least one health log first.')
 avg=sum(x.severity for x in logs)/len(logs);latest=logs[-1];questions=(body(request).get('questions') or p.visit_notes or 'None entered').strip()
 lines=['PATIENT PILOT — PATIENT-REPORTED HEALTH SUMMARY',f'Patient: {p.name}',f'Generated: {timezone.localtime().strftime("%B %d, %Y at %I:%M %p")}','','MAIN CONCERN',f'{latest.symptom} — latest severity {latest.severity}/10','','SYMPTOM OVERVIEW',f'• {len(logs)} health event(s) recorded',f'• Average severity: {avg:.1f}/10',f'• First recorded: {timezone.localtime(logs[0].time).strftime("%B %d, %Y at %I:%M %p")}',f'• Most recent: {timezone.localtime(latest.time).strftime("%B %d, %Y at %I:%M %p")}','','TIMELINE']
 for x in logs:
  lines.append(f'• {timezone.localtime(x.time).strftime("%B %d, %Y at %I:%M %p")} — {x.symptom} ({x.severity}/10)')
  if x.description:lines.append(f'  Details: {x.description}')
  if x.activity:lines.append(f'  Activity: {x.activity}')
  if x.triggers:lines.append(f'  Better/worse: {x.triggers}')
  if x.medication:lines.append(f'  Action/medicine: {x.medication}')
 lines += ['', 'CURRENT MEDICATIONS'] + ([f'• {m.name}' + (f' — {m.dose}' if m.dose else '') + (f', {m.frequency}' if m.frequency else '') for m in meds] or ['• None entered'])
 lines += ['', 'ALLERGIES',p.allergies or 'None entered','','MEDICAL CONDITIONS',p.conditions or 'None entered','','QUESTIONS FOR THE DOCTOR',questions,'','SAFETY NOTE','This summary contains user-entered information. It does not diagnose illness or replace medical advice.']
 content='\n'.join(lines)
 item=PatientSummary.objects.create(user=request.user,title=f'Patient-Reported Health Summary — {timezone.localtime().strftime("%b %d, %Y")}',content=content,language='English')
 return JsonResponse({'summary':content,'savedSummary':summary_dict(item)})

@csrf_exempt
@login_required
@require_http_methods(['GET'])
def summaries_api(request):
 deleted=request.GET.get('deleted')=='1'
 items=request.user.patient_summaries.filter(is_deleted=deleted)
 return JsonResponse({'summaries':[summary_dict(x) for x in items]})

@csrf_exempt
@login_required
@require_http_methods(['GET','DELETE','PATCH'])
def summary_detail_api(request,item_id):
 try:item=request.user.patient_summaries.get(id=item_id)
 except PatientSummary.DoesNotExist:return err('Summary not found.',404)
 if request.method=='GET':return JsonResponse(summary_dict(item))
 if request.method=='DELETE':
  item.is_deleted=True;item.deleted_at=timezone.now();item.save(update_fields=['is_deleted','deleted_at','updated_at']);return JsonResponse({'ok':True,'summary':summary_dict(item)})
 d=body(request)
 if d.get('restore') is True:
  item.is_deleted=False;item.deleted_at=None;item.save(update_fields=['is_deleted','deleted_at','updated_at']);return JsonResponse({'ok':True,'summary':summary_dict(item)})
 return err('Unsupported summary update.')

@csrf_exempt
@login_required
@require_http_methods(['POST'])
def summaries_bulk_api(request):
 action=(body(request).get('action') or '').strip()
 qs=request.user.patient_summaries
 if action=='delete_all':
  count=qs.filter(is_deleted=False).update(is_deleted=True,deleted_at=timezone.now());return JsonResponse({'ok':True,'affected':count})
 if action=='restore_all':
  count=qs.filter(is_deleted=True).update(is_deleted=False,deleted_at=None);return JsonResponse({'ok':True,'affected':count})
 if action=='empty_trash':
  count,_=qs.filter(is_deleted=True).delete();return JsonResponse({'ok':True,'affected':count})
 return err('Choose delete_all, restore_all, or empty_trash.')

@login_required
@require_http_methods(['POST'])
def summary_pdf_api(request):
 d=body(request)
 summary=(d.get('summary') or '').strip()
 if not summary:
  return err('Generate the summary before saving it as a PDF.')
 try:
  from reportlab.lib.enums import TA_CENTER
  from reportlab.lib.pagesizes import letter
  from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
  from reportlab.lib.units import inch
  from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, KeepTogether
 except ImportError:
  logger.exception('ReportLab is not installed.')
  return err('PDF support is temporarily unavailable.',500)

 def pdf_safe(value):
  # The doctor summary is generated in English. Normalize punctuation so the
  # built-in PDF fonts render it consistently on Render and iPhone.
  value=str(value or '').replace('—','-').replace('–','-').replace('•','-').replace('’',"'").replace('“','"').replace('”','"')
  return value.encode('latin-1','replace').decode('latin-1')

 buffer=io.BytesIO()
 document=SimpleDocTemplate(buffer,pagesize=letter,rightMargin=0.65*inch,leftMargin=0.65*inch,topMargin=0.6*inch,bottomMargin=0.6*inch,title='Patient Pilot Patient-Reported Health Summary',author='Patient Pilot')
 styles=getSampleStyleSheet()
 styles.add(ParagraphStyle(name='PPTitle',parent=styles['Title'],fontName='Helvetica-Bold',fontSize=18,leading=22,alignment=TA_CENTER,spaceAfter=16))
 styles.add(ParagraphStyle(name='PPHeading',parent=styles['Heading2'],fontName='Helvetica-Bold',fontSize=11,leading=14,spaceBefore=10,spaceAfter=5,textColor='#174f78'))
 styles.add(ParagraphStyle(name='PPBody',parent=styles['BodyText'],fontName='Helvetica',fontSize=9.5,leading=13,spaceAfter=4))
 styles.add(ParagraphStyle(name='PPFooter',parent=styles['BodyText'],fontName='Helvetica-Oblique',fontSize=8,leading=11,textColor='#555555',spaceBefore=14))
 story=[Paragraph('PATIENT PILOT - PATIENT-REPORTED HEALTH SUMMARY',styles['PPTitle'])]
 headings={'MAIN CONCERN','SYMPTOM OVERVIEW','TIMELINE','CURRENT MEDICATIONS','ALLERGIES','MEDICAL CONDITIONS','QUESTIONS FOR THE DOCTOR','SAFETY NOTE'}
 for raw_line in summary.splitlines():
  line=pdf_safe(raw_line.strip())
  if not line:
   story.append(Spacer(1,5))
  elif line.upper() in headings:
   story.append(Paragraph(html.escape(line),styles['PPHeading']))
  elif line.upper().startswith('PATIENT PILOT'):
   continue
  else:
   story.append(Paragraph(html.escape(line),styles['PPBody']))
 story.append(Paragraph('Generated by Patient Pilot. Review this information with a qualified healthcare professional.',styles['PPFooter']))
 try:
  document.build(story)
 except Exception:
  logger.exception('Could not build summary PDF.')
  return err('The PDF could not be created. Please try again.',500)
 pdf=buffer.getvalue();buffer.close()
 response=HttpResponse(pdf,content_type='application/pdf')
 response['Content-Disposition']='attachment; filename="patient-pilot-doctor-summary.pdf"'
 response['Content-Length']=str(len(pdf))
 response['Cache-Control']='no-store'
 return response

@login_required
def export_api(request):
 p,_=PatientProfile.objects.get_or_create(user=request.user);return JsonResponse({'exportedAt':timezone.now().isoformat(),'profile':profile_dict(p),'logs':[log_dict(x) for x in request.user.health_logs.all()],'medications':[med_dict(x) for x in request.user.medications.all()]})
@csrf_exempt
@login_required
@require_http_methods(['DELETE'])
def delete_account_api(request):request.user.delete();logout(request);return JsonResponse({'ok':True})
def google_post(url,payload):
 req=urllib.request.Request(url,data=json.dumps(payload).encode('utf-8'),headers={'Content-Type':'application/json'},method='POST')
 try:
  with urllib.request.urlopen(req,timeout=30) as r:
   raw=r.read()
   return r.status,json.loads(raw or b'{}')
 except urllib.error.HTTPError as exc:
  raw=exc.read()
  try:data=json.loads(raw or b'{}')
  except (json.JSONDecodeError,UnicodeDecodeError):data={'error':{'message':f'Google API returned HTTP {exc.code}.'}}
  return exc.code,data
 except urllib.error.URLError as exc:
  return 503,{'error':{'message':f'Could not reach Google API: {exc.reason}'}}

def translate_api(request):
 key=(os.getenv('GOOGLE_TRANSLATE_API_KEY') or '').strip();d=body(request)
 if not key:return err('Translation is not configured yet. Add GOOGLE_TRANSLATE_API_KEY in Render.',503)
 text=d.get('text');target=(d.get('target') or '').strip().lower();source=(d.get('source') or '').strip().lower()
 is_list=isinstance(text,list)
 items=[str(x or '') for x in text] if is_list else [str(text or '')]
 if not any(x.strip() for x in items):return err('Enter text to translate.')
 if target not in SUPPORTED_TRANSLATE:return err('The selected translation language is not supported.',400)
 if source and source not in SUPPORTED_TRANSLATE:return err('The selected source language is not supported.',400)
 results=['']*len(items)
 indexed=[(i,x) for i,x in enumerate(items) if x.strip()]
 for start in range(0,len(indexed),40):
  batch=indexed[start:start+40];payload={'q':[x for _,x in batch],'target':target,'format':'text'}
  if source:payload['source']=source
  status,data=google_post(f'https://translation.googleapis.com/language/translate/v2?key={key}',payload)
  if status>=400:return err(data.get('error',{}).get('message','Translation failed.'),status)
  try:values=[html.unescape(x['translatedText']) for x in data['data']['translations']]
  except (KeyError,TypeError):return err('Google Translation returned an unexpected response.',502)
  if len(values)!=len(batch):return err('Google Translation returned an incomplete response.',502)
  for (idx,_),value in zip(batch,values):results[idx]=value
 return JsonResponse({'translation':results if is_list else results[0]})

_vosk_model = None

def get_vosk_model():
 global _vosk_model
 if _vosk_model is not None:
  return _vosk_model
 try:
  from vosk import Model
 except ImportError as exc:
  raise RuntimeError('The free Python voice package is missing. Install vosk from requirements.txt.') from exc
 model_path=os.getenv('VOSK_MODEL_PATH') or os.path.join(settings.BASE_DIR,'vosk_models','vosk-model-small-en-us-0.15')
 if not os.path.isdir(model_path):
  raise RuntimeError('The free English Vosk model is missing. Add vosk_models/vosk-model-small-en-us-0.15 to the project.')
 _vosk_model=Model(model_path)
 return _vosk_model

@require_http_methods(['POST'])
def transcribe_api(request):
 """Transcribe a browser-recorded 16 kHz mono PCM WAV with Google Speech-to-Text."""
 d=body(request)
 audio_b64=(d.get('audio') or '').strip()
 language_code=(d.get('languageCode') or 'en-US').strip()
 key=(os.getenv('GOOGLE_SPEECH_API_KEY') or '').strip()
 if not key:return err('Google Speech-to-Text is not configured. Add GOOGLE_SPEECH_API_KEY in Render.',503)
 if not audio_b64:return err('No audio recording was received.',400)
 if len(audio_b64)>3_000_000:return err('The voice recording is too large. Please record for less than 15 seconds.',413)
 try:
  wav_bytes=base64.b64decode(audio_b64,validate=True)
 except (binascii.Error,ValueError):
  return err('The recorded audio data is invalid. Please record again.',400)
 try:
  with wave.open(io.BytesIO(wav_bytes),'rb') as wav_file:
   channels=wav_file.getnchannels();sample_width=wav_file.getsampwidth();sample_rate=wav_file.getframerate();frame_count=wav_file.getnframes()
   pcm_bytes=wav_file.readframes(frame_count)
 except (wave.Error,EOFError) as exc:
  logger.warning('Voice WAV parsing failed: %s',exc)
  return err('The recorded audio could not be decoded. Please record again.',400)
 if channels!=1 or sample_width!=2:
  return err('The recording must be mono 16-bit audio.',400)
 if sample_rate!=16000:
  return err(f'The recording sample rate was {sample_rate} Hz instead of 16000 Hz.',400)
 if len(pcm_bytes)<8000:
  return err('The recording was too short. Speak for at least one second.',400)
 payload={
  'config':{
   'encoding':'LINEAR16',
   'sampleRateHertz':sample_rate,
   'languageCode':language_code,
   'audioChannelCount':1,
   'enableAutomaticPunctuation':True,
   'model':'latest_short',
  },
  'audio':{'content':base64.b64encode(pcm_bytes).decode('ascii')},
 }
 status,result=google_post(f'https://speech.googleapis.com/v1/speech:recognize?key={key}',payload)
 if status>=400:
  google_message=result.get('error',{}).get('message') or f'Google Speech-to-Text returned HTTP {status}.'
  logger.error('Google Speech-to-Text failed (%s): %s',status,google_message)
  return err(f'Speech service error: {google_message}',502 if status in (401,403) else status if status in (400,413,429) else 502)
 transcript=' '.join(
  item.get('alternatives',[{}])[0].get('transcript','')
  for item in result.get('results',[])
 ).strip()
 if not transcript:return err('No speech was detected. Speak clearly and try again.',422)
 return JsonResponse({'transcript':transcript,'engine':'google-speech-to-text','languageCode':language_code})
@require_http_methods(['POST'])
def vision_api(request):
 key=(os.getenv('GOOGLE_VISION_API_KEY') or '').strip();d=body(request)
 if not key:return err('Medication scanning is not configured yet. Add GOOGLE_VISION_API_KEY in Render.',503)
 image=(d.get('image') or '').strip();hint=(d.get('languageHint') or '').strip().lower()
 if not image:return err('No label image was received.')
 if len(image)>MAX_IMAGE_B64:return err('The label image is too large. Move closer and try again.',413)
 try:base64.b64decode(image,validate=True)
 except (binascii.Error,ValueError):return err('The label image data is invalid.')
 item={'image':{'content':image},'features':[{'type':'DOCUMENT_TEXT_DETECTION','maxResults':1}]}
 if hint:item['imageContext']={'languageHints':[hint]}
 status,data=google_post(f'https://vision.googleapis.com/v1/images:annotate?key={key}',{'requests':[item]})
 if status>=400:return err(data.get('error',{}).get('message','Vision OCR failed.'),status)
 result=(data.get('responses') or [{}])[0]
 if result.get('error'):return err(result['error'].get('message','Google Vision could not read the label.'),422)
 text=(result.get('fullTextAnnotation',{}).get('text') or ((result.get('textAnnotations') or [{}])[0].get('description',''))).strip()
 if not text:return err('No readable text was found. Move closer, straighten the label, and reduce glare.',422)
 return JsonResponse({'text':text})



@require_http_methods(['POST'])
def text_to_speech_api(request):
 """Generate multilingual MP3 speech with Google Cloud TTS.
 Falls back on the client to the browser voice when this endpoint is not configured.
 """
 key=(os.getenv('GOOGLE_TEXT_TO_SPEECH_API_KEY') or os.getenv('GOOGLE_TRANSLATE_API_KEY') or '').strip()
 if not key:return err('High-quality cloud voice is not configured. Add GOOGLE_TEXT_TO_SPEECH_API_KEY.',503)
 d=body(request);text=str(d.get('text') or '').strip();language=(d.get('language') or 'en').strip().lower()
 if not text:return err('There is no text to read.')
 if len(text)>4500:return err('Text is too long for one read-aloud request. Please read a smaller section.',413)
 voices={
  'en':('en-US','en-US-Neural2-D',1.0),'es':('es-ES','es-ES-Neural2-B',0.94),'fr':('fr-FR','fr-FR-Neural2-B',0.94),
  'ta':('ta-IN','ta-IN-Standard-B',0.85),'zh':('cmn-CN','cmn-CN-Wavenet-B',0.9),'ar':('ar-XA','ar-XA-Wavenet-B',0.9),
  'hi':('hi-IN','hi-IN-Neural2-B',0.88),'te':('te-IN','te-IN-Standard-B',0.84),
  'ko':('ko-KR','ko-KR-Neural2-C',0.94),'ja':('ja-JP','ja-JP-Neural2-C',0.94)
 }
 language_code,voice_name,rate=voices.get(language,voices['en'])
 payload={'input':{'text':text},'voice':{'languageCode':language_code,'name':voice_name},'audioConfig':{'audioEncoding':'MP3','speakingRate':rate,'pitch':0}}
 status,data=google_post(f'https://texttospeech.googleapis.com/v1/text:synthesize?key={key}',payload)
 if status>=400:return err(data.get('error',{}).get('message','Cloud text-to-speech failed.'),status if status in (400,401,403,413,429) else 502)
 encoded=data.get('audioContent')
 if not encoded:return err('Cloud text-to-speech returned no audio.',502)
 try:audio=base64.b64decode(encoded,validate=True)
 except (binascii.Error,ValueError):return err('Cloud text-to-speech returned invalid audio.',502)
 response=HttpResponse(audio,content_type='audio/mpeg');response['Cache-Control']='no-store';return response
