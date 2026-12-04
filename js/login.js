'use strict';
const field=document.getElementById('password'),toggle=document.getElementById('toggle');
toggle.addEventListener('click',()=>{const show=field.type==='password';field.type=show?'text':'password';toggle.textContent=show?'Ocultar':'Ver';toggle.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');});
if(new URLSearchParams(location.search).has('error'))document.getElementById('error').hidden=false;
