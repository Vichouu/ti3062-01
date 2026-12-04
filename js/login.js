'use strict';
const field=document.getElementById('password'),toggle=document.getElementById('toggle');
toggle.addEventListener('click',()=>{const show=field.type==='password';field.type=show?'text':'password';toggle.textContent=show?'Ocultar':'Ver';toggle.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');});
const errorCode=new URLSearchParams(location.search).get('error');
if(errorCode){const error=document.getElementById('error');error.textContent=errorCode==='credentials'?'Usuario o contraseña incorrectos.':errorCode==='turnstile'?'La verificación Turnstile fue rechazada por el servidor. Completa una nueva verificación e inténtalo otra vez.':'No se pudo iniciar sesión. Inténtalo nuevamente.';error.hidden=false;}
