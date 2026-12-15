
(()=>{const d=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short'}).format(new Date()));document.querySelectorAll('[data-day="'+d+'"]').forEach(x=>x.classList.add('today'))})();
