
(()=>{const b=document.getElementById('lamp');if(b)b.onclick=()=>{const d=document.body.classList.toggle('dim');b.textContent=d?'Turn the lamps up':'Dim the lamps';b.setAttribute('aria-pressed',d)}})();
