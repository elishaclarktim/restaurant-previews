# Opens every website that passed check_business_sites.py and flags ones that were taken over
# (expired restaurant domains that now show gambling, casino or other spam pages).
# Run: python3 tools/find_spam_sites.py <folder with frame-results.json>   (writes spam-results.json there)
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

folder = sys.argv[1]
frame_results = json.load(open(folder + '/frame-results.json'))

# words that show up on hijacked domains, not on real local business pages
SPAM_WORDS = re.compile(
    r'\b(slot gacor|gacor|togel|judi|situs slot|slot online|maxwin|bandar|sbobet|casino online|'
    r'online casino|bet88|poker online|domain (is )?for sale|buy this domain|this domain may be for sale|'
    r'parked free|hugedomains|dan\.com|sedo)\b',
    re.IGNORECASE)

def looks_hijacked(website):
    address = website.strip().replace('http://', 'https://', 1)
    if not address.startswith('https://'):
        address = 'https://' + address
    result = subprocess.run(
        ['curl', '-s', '-L', '--max-redirs', '6', '-m', '15', '--max-filesize', '3000000',
         '-A', 'Mozilla/5.0 (Macintosh) AppleWebKit/605 Safari/605', address],
        capture_output=True, errors='replace', text=True)
    page = result.stdout[:400000]
    found = SPAM_WORDS.search(page)
    return (True, found.group(0)) if found else (False, '')

websites = [site for site, (allowed, reason) in frame_results.items() if allowed]
with ThreadPoolExecutor(max_workers=48) as pool:
    answers = dict(zip(websites, pool.map(looks_hijacked, websites)))
json.dump(answers, open(folder + '/spam-results.json', 'w'))
flagged = {site: word for site, (spam, word) in answers.items() if spam}
print(len(flagged), 'flagged')
for site, word in sorted(flagged.items()):
    print(' ', site, '->', word)
