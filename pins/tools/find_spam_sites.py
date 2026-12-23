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

# words that show up on hijacked domains, not on real local business pages.
# The Indonesian gambling words count even inside longer words ("tergacor" has "gacor" in it).
SPAM_WORDS = re.compile(
    r'gacor|togel|maxwin|slot88|jerukbet|'
    r'\b(judi|situs|situs slot|slot online|online slot|bandar|sbobet|casino online|online casino|bet88|'
    r'poker online|domain (is )?for sale|buy this domain|this domain may be for sale|parked free|'
    r'hugedomains|dan\.com|sedo)\b',
    re.IGNORECASE)

# a page written in Indonesian is almost certainly a hijacked gambling page, not a Virginia or Florida business
INDONESIAN_PAGE = re.compile(r'<html[^>]*\blang=["\']?id\b', re.IGNORECASE)


def looks_hijacked(website):
    address = website.strip().replace('http://', 'https://', 1)
    if not address.startswith('https://'):
        address = 'https://' + address
    result = subprocess.run(
        ['curl', '-s', '-L', '--max-redirs', '6', '-m', '15', '--max-filesize', '3000000',
         '-A', 'Mozilla/5.0 (Macintosh) AppleWebKit/605 Safari/605', address],
        capture_output=True, errors='replace', text=True)
    page = result.stdout
    if INDONESIAN_PAGE.search(page):
        return True, 'Indonesian page'
    found = SPAM_WORDS.search(page)
    if found:
        return True, found.group(0)
    return False, ''

websites = [site for site, (allowed, reason) in frame_results.items() if allowed]
with ThreadPoolExecutor(max_workers=96) as pool:
    answers = dict(zip(websites, pool.map(looks_hijacked, websites)))
json.dump(answers, open(folder + '/spam-results.json', 'w'))
flagged = {site: word for site, (spam, word) in answers.items() if spam}
print(len(flagged), 'flagged')
for site, word in sorted(flagged.items()):
    print(' ', site, '->', word)
