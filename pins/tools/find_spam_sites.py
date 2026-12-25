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
# (Pages are lowercased before searching, so these are all written in lowercase. That's much faster
# than asking the search to ignore upper and lower case, which checks every letter both ways.)
SPAM_WORDS = re.compile(
    r'gacor|togel|maxwin|slot88|jerukbet|'
    r'\b(judi|situs|situs slot|slot online|online slot|bandar|sbobet|casino online|online casino|bet88|'
    r'poker online|domain (is )?for sale|buy this domain|this domain may be for sale|parked free|'
    r'hugedomains|dan\.com|sedo)\b')

# a page written in Indonesian is almost certainly a hijacked gambling page, not a Virginia or Florida business
INDONESIAN_PAGE = re.compile(r'<html[^>]*\blang=["\']?id\b')

# a quick first look: a plain search for these bits of text takes almost no time, and most
# pages have none of them, so the slower word-by-word search above only runs on the rest
SPAM_HINTS = ('gacor', 'togel', 'maxwin', 'slot', 'jerukbet', 'judi', 'situs', 'bandar', 'sbobet',
              'casino', 'bet88', 'poker', 'domain', 'parked free', 'dan.com', 'sedo')
INDONESIAN_HINTS = ('lang="id', "lang='id", 'lang=id')


def looks_hijacked(website):
    address = website.strip().replace('http://', 'https://', 1)
    if not address.startswith('https://'):
        address = 'https://' + address
    result = subprocess.run(
        ['curl', '-s', '-L', '--max-redirs', '6', '-m', '15', '--max-filesize', '3000000',
         '-A', 'Mozilla/5.0 (Macintosh) AppleWebKit/605 Safari/605', address],
        capture_output=True, errors='replace', text=True)
    page = result.stdout.lower()   # lowercased once, so the searches below can be quick
    might_be_indonesian = any(hint in page for hint in INDONESIAN_HINTS)
    if might_be_indonesian and INDONESIAN_PAGE.search(page):
        return True, 'Indonesian page'
    might_be_spam = any(hint in page for hint in SPAM_HINTS)
    found = SPAM_WORDS.search(page) if might_be_spam else None
    if found:
        return True, found.group(0)
    return False, ''

# every site that answered: ones shown inside the app, and ones that only open outside it
# (a site that couldn't be reached, or a social media page, has nothing to check).
# Sites checked on an earlier run are kept, not checked again.
import os
SITE_ANSWERED = ('ok', 'x-frame-options', 'csp')
results_file = folder + '/spam-results.json'
answers = json.load(open(results_file)) if os.path.exists(results_file) else {}
websites = [site for site, (allowed, reason) in frame_results.items()
            if reason in SITE_ANSWERED and site not in answers]
print('checking', len(websites), 'new websites', flush=True)
with ThreadPoolExecutor(max_workers=96) as pool:
    answers.update(zip(websites, pool.map(looks_hijacked, websites)))
json.dump(answers, open(folder + '/spam-results.json', 'w'))
flagged = {site: word for site, (spam, word) in answers.items() if spam}
print(len(flagged), 'flagged')
for site, word in sorted(flagged.items()):
    print(' ', site, '->', word)
