/* ======================================================================
   Event social: the people side of each event.

   On every event card (explore-places.js feedSlideHtml):
     - two heads (a white outline) with how many people are interested
     - an "Are you going?" pill. Tap it and it turns green: "I'm going"
     - a small heart in the corner to like the event

   Inside an event (the details you get by tapping a card, bigWindowHtml):
     - Who's going: the same line, friends who are going or liked it, and (once you're going)
       "Going alone?" Turn on "Find my crowd" to see other people going alone who also
       turned it on. It's opt-in: nobody sees you there unless you turn it on, it never
       shows anyone's location, and you can turn it off any time.
       Each person can be sent one hello, blocked or reported.
     - A poll: "What time is everyone getting there?", and anyone can start another one
     - Questions: ask something about the event; other people can answer

   In Notifications (app.js notifications()):
     - friends who liked an event, only for friends who allow it in their Settings
     - after an event you said you're going to has ended: "How was it?" with stars to rate it

   What you do is saved on this phone (localStorage "pins.eventSocial.v1").
   FOR NOW (sample data): the other people, their counts, votes, questions and answers are
   made up the same way every time from the event's id, like the rest of the sample people.
   app.js gives this file the people (window.PinsPeople); explore-places.js asks it for the
   HTML. Taps on its buttons are handled here (data-es-act), before the event screen sees them.
   ====================================================================== */
(function eventSocial() {
  'use strict';

  const STORE_KEY = 'pins.eventSocial.v1';
  const HOUR_MS = 60 * 60 * 1000;
  const SAMPLE_INTERESTED_FEWEST = 8;
  const SAMPLE_INTERESTED_RANGE = 320;
  const MOST_IN_CROWD = 6;
  const MOST_POLL_CHOICES = 4;
  const LONGEST_TEXT = 280;
  const RATE_WITHIN_MS = 7 * 24 * HOUR_MS; // the "How was it?" ask stays a week after the event
  const STAR_COUNT = 5;

  // the white outlines (24 x 24 grid)
  const TWO_HEADS_ICON =
    '<svg class="es-heads" viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c0-3.3 2.7-5.6 6-5.6s6 2.3 6 5.6"/>' +
      '<path d="M15.5 4.9a3.2 3.2 0 0 1 0 6.2"/><path d="M17.5 14.2c2.1.6 3.5 2.6 3.5 5.3"/>' +
    '</svg>';
  const HEART_ICON =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>';
  const CHECK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  const MORE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
  const STAR_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg>';

  const ARRIVAL_POLL_QUESTION = 'What time is everyone getting there?';
  const ARRIVAL_POLL_CHOICES = ['Early, before it starts', 'Right on time', 'A little after it starts', 'Later on'];

  const SAMPLE_QUESTIONS = [
    { text: 'Is there parking close by?', answer: 'There’s a garage about a block away. Get there early, it fills up.' },
    { text: 'Can you bring a bag in?', answer: 'Small clear bags were fine last time.' },
    { text: 'Is it kid friendly?', answer: 'Yes, lots of families went last year.' },
    { text: 'Anyone know if it’s cash only?', answer: 'They took cards at the front when I went.' },
    { text: 'How long does it usually last?', answer: 'About two to three hours.' },
    { text: 'Is it inside or outside?', answer: null },
    { text: 'Are tickets still available at the door?', answer: 'They had some at the door, but it sold out quick.' }
  ];

  /* ---------- what you've done, saved on this phone ---------- */
  function emptyStore() {
    return {
      going: {},     // eventId: { title, end, at }
      liked: {},     // eventId: { title, at }
      alone: {},     // eventId: true (you turned on Find my crowd for it)
      votes: {},     // pollId: the choice's number
      polls: {},     // eventId: [{ id, question, choices, ts }] (polls you started)
      questions: {}, // eventId: [{ id, by, text, ts, answers: [{ by, text, ts }] }] (yours)
      answers: {},   // questionId: [{ by, text, ts }] (your answers to sample questions)
      hellos: {},    // eventId: { personId: ts }
      ratings: {},   // eventId: stars
      reported: {},  // questionId or answer key: true (hidden for you once reported)
      firstSeen: {}  // eventId: when this phone first showed it (for the sample friends' likes)
    };
  }

  function loadStore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      return Object.assign(emptyStore(), saved || {});
    } catch (error) {
      return emptyStore();
    }
  }

  const store = loadStore();

  function saveStore() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (error) {
      // a full or private-mode storage: it still works until the app closes
    }
  }

  // the events this file has drawn, so taps can find them by id
  const eventsSeen = new Map();

  function remember(event) {
    if (!event || !event.id) {
      return;
    }
    eventsSeen.set(String(event.id), event);
    if (!store.firstSeen[event.id]) {
      store.firstSeen[event.id] = Date.now();
      saveStore();
    }
  }

  /* ---------- small helpers ---------- */
  function people() {
    return window.PinsPeople || null;
  }

  function signedIn() {
    const bridge = people();
    return Boolean(bridge && bridge.signedIn());
  }

  function safe(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // the same number every time for the same words (for the sample people)
  function hashOf(words) {
    let hash = 2166136261;
    for (const letter of String(words)) {
      hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
    }
    return Math.abs(hash);
  }

  function newId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
  }

  function shortAgo(ts) {
    const minutes = Math.max(1, Math.round((Date.now() - ts) / 60000));
    if (minutes < 60) {
      return minutes + 'm';
    }
    const hours = Math.round(minutes / 60);
    if (hours < 24) {
      return hours + 'h';
    }
    return Math.round(hours / 24) + 'd';
  }

  function toast(words) {
    const bridge = people();
    if (bridge && bridge.toast) {
      bridge.toast(words);
    }
  }

  function needsAccount() {
    if (signedIn()) {
      return false;
    }
    toast('Create an account first to do that.');
    return true;
  }

  // sample people, picked the same way every time for this event and purpose
  function samplePeopleFor(eventId, purpose, howMany) {
    const bridge = people();
    if (!bridge) {
      return [];
    }
    const everyone = bridge.everyone();
    if (everyone.length === 0) {
      return [];
    }
    const picked = [];
    const startAt = hashOf(eventId + purpose) % everyone.length;
    for (let step = 0; step < Math.min(howMany, everyone.length); step++) {
      picked.push(everyone[(startAt + step * 7) % everyone.length]);
    }
    return [...new Set(picked)];
  }

  function avatarOf(personId, size) {
    const bridge = people();
    return bridge ? bridge.avatarHtml(personId, size) : '';
  }

  function handleOf(personId) {
    const bridge = people();
    const person = bridge ? bridge.person(personId) : null;
    return person ? '@' + person.handle : 'Someone';
  }

  /* ---------- going and liking ---------- */
  function iAmGoing(eventId) {
    return Boolean(store.going[eventId]);
  }

  function iLiked(eventId) {
    return Boolean(store.liked[eventId]);
  }

  function interestedCount(eventId) {
    const sample = SAMPLE_INTERESTED_FEWEST + hashOf(eventId + 'interested') % SAMPLE_INTERESTED_RANGE;
    return sample + (iAmGoing(eventId) ? 1 : 0);
  }

  function countWords(count) {
    return count.toLocaleString() + ' interested';
  }

  // friends who liked this event, only those who let friends see their liked events
  function friendsWhoLiked(eventId) {
    const bridge = people();
    if (!bridge || !signedIn()) {
      return [];
    }
    return bridge.friends().filter(friendId =>
      bridge.letsFriendsSeeLikedEvents(friendId) && hashOf(friendId + eventId + 'like') % 6 === 0);
  }

  function friendsGoing(eventId) {
    if (typeof window.PinsFriendsGoing !== 'function') {
      return 0;
    }
    return window.PinsFriendsGoing(eventId).count;
  }

  /* ---------- the HTML: on each event card ---------- */

  // the two heads, the count and the going pill, on one line
  function goingLineHtml(event) {
    const eventId = String(event.id);
    const going = iAmGoing(eventId);
    let html = '<div class="es-line" data-es-part="line" data-es-for="' + safe(eventId) + '">';
    html += '<span class="es-count">' + TWO_HEADS_ICON + '<span>' + safe(countWords(interestedCount(eventId))) + '</span></span>';
    html += '<button type="button" class="es-going' + (going ? ' is-going' : '') + '" data-es-act="going" data-es-event="' + safe(eventId) + '" aria-pressed="' + going + '">';
    html += going ? CHECK_ICON + 'I’m going' : 'Are you going?';
    html += '</button></div>';
    return html;
  }

  // the small heart in the card's corner
  function heartHtml(event) {
    const eventId = String(event.id);
    const liked = iLiked(eventId);
    return '<button type="button" class="es-heart' + (liked ? ' is-liked' : '') + '" data-es-act="like" data-es-event="' + safe(eventId) + '" data-es-part="heart" data-es-for="' + safe(eventId) + '" aria-pressed="' + liked + '" aria-label="' + (liked ? 'Unlike this event' : 'Like this event') + '">' + HEART_ICON + '</button>';
  }

  function cardHtml(event) {
    remember(event);
    return goingLineHtml(event);
  }

  /* ---------- the HTML: inside an event ---------- */
  function detailsHtml(event) {
    remember(event);
    const eventId = String(event.id);
    let html = '<div class="es-details" data-es-for="' + safe(eventId) + '">';
    html += whoIsGoingHtml(event);
    html += pollsHtml(eventId);
    html += questionsHtml(eventId);
    html += '</div>';
    return html;
  }

  // Who's going: the line, the heart, friends, and Going alone / Find my crowd
  function whoIsGoingHtml(event) {
    const eventId = String(event.id);
    let html = '<section class="ew-section es-section" data-es-part="who" data-es-for="' + safe(eventId) + '">';
    html += '<div class="es-head-row"><h3>Who’s going</h3>' + heartHtml(event) + '</div>';
    html += goingLineHtml(event);
    // friends
    const friendsThere = friendsGoing(eventId);
    const likedBy = friendsWhoLiked(eventId);
    const friendWords = [];
    if (friendsThere > 0) {
      friendWords.push(friendsThere + (friendsThere === 1 ? ' friend is going' : ' friends are going'));
    }
    if (likedBy.length > 0) {
      const firstFriend = handleOf(likedBy[0]);
      const more = likedBy.length - 1;
      friendWords.push(firstFriend + (more > 0 ? ' and ' + more + ' more' : '') + ' liked this');
    }
    if (friendWords.length > 0) {
      html += '<p class="es-note es-friends">' + likedBy.slice(0, 3).map(id => avatarOf(id, 22)).join('') + safe(friendWords.join(' · ')) + '</p>';
    }
    if (iLiked(eventId)) {
      const bridge = people();
      const friendsCanSee = bridge && bridge.myLikedEventsVisible();
      html += '<p class="es-note">' + (friendsCanSee ?
        'You liked this. Your friends can see that (change it in Settings).' :
        'You liked this. Only you can see that (change it in Settings).') + '</p>';
    }
    // going alone (only once you've said you're going)
    if (iAmGoing(eventId)) {
      html += goingAloneHtml(eventId);
    }
    html += '</section>';
    return html;
  }

  function goingAloneHtml(eventId) {
    const on = Boolean(store.alone[eventId]);
    let html = '<div class="es-alone">';
    html += '<button type="button" class="es-switch-row" role="switch" aria-checked="' + on + '" data-es-act="alone" data-es-event="' + safe(eventId) + '">';
    html += '<span><b>Going alone? Find your crowd</b>';
    html += '<small>Only people who also turn this on can see you. Your location is never shown, and you can turn it off any time.</small></span>';
    html += '<i class="es-switch" aria-hidden="true"></i></button>';
    if (on) {
      html += crowdHtml(eventId);
    }
    html += '</div>';
    return html;
  }

  // other people going alone who turned it on too
  function crowdHtml(eventId) {
    const bridge = people();
    const howMany = hashOf(eventId + 'crowd') % (MOST_IN_CROWD + 1);
    const crowd = samplePeopleFor(eventId, 'crowd', howMany).filter(id => !bridge.isBlocked(id));
    if (crowd.length === 0) {
      return '<p class="es-note">Nobody else going alone has turned this on yet. You’ll see them here when they do.</p>';
    }
    const helloed = store.hellos[eventId] || {};
    let html = '<ul class="es-crowd">';
    for (const personId of crowd) {
      const sent = Boolean(helloed[personId]);
      html += '<li class="es-person">' + avatarOf(personId, 36);
      html += '<span class="es-person-words"><b>' + safe(handleOf(personId)) + '</b><small>Going alone</small></span>';
      html += '<button type="button" class="es-small-button' + (sent ? ' is-done' : '') + '" data-es-act="hello" data-es-event="' + safe(eventId) + '" data-es-person="' + safe(personId) + '"' + (sent ? ' disabled' : '') + '>' + (sent ? 'Hello sent' : 'Say hi') + '</button>';
      html += '<button type="button" class="es-more" data-es-act="personmenu" data-es-event="' + safe(eventId) + '" data-es-person="' + safe(personId) + '" aria-label="Block or report ' + safe(handleOf(personId)) + '">' + MORE_ICON + '</button>';
      html += '</li>';
    }
    html += '</ul>';
    html += '<p class="es-note es-safety">You can send each person one hello. Nothing more comes through until they write back, and anyone can be blocked or reported.</p>';
    return html;
  }

  /* ---------- polls ---------- */
  function pollsFor(eventId) {
    const arrival = {
      id: eventId + ':arrival',
      question: ARRIVAL_POLL_QUESTION,
      choices: ARRIVAL_POLL_CHOICES,
      sample: true
    };
    return [arrival, ...(store.polls[eventId] || [])];
  }

  function votesFor(poll) {
    const counts = poll.choices.map((choice, index) =>
      poll.sample ? 2 + hashOf(poll.id + index) % 40 : 0);
    const mine = store.votes[poll.id];
    if (mine != null && counts[mine] != null) {
      counts[mine] += 1;
    }
    return counts;
  }

  function pollsHtml(eventId) {
    let html = '<section class="ew-section es-section" data-es-part="polls" data-es-for="' + safe(eventId) + '">';
    html += '<div class="es-head-row"><h3>Polls</h3>';
    html += '<button type="button" class="es-link" data-es-act="newpoll" data-es-event="' + safe(eventId) + '">Start a poll</button></div>';
    for (const poll of pollsFor(eventId)) {
      html += onePollHtml(poll, eventId);
    }
    html += '<form class="es-poll-form" data-es-form="poll" data-es-event="' + safe(eventId) + '" hidden>';
    html += '<input name="question" maxlength="120" placeholder="Ask everyone something" autocomplete="off">';
    for (let index = 0; index < MOST_POLL_CHOICES; index++) {
      html += '<input name="choice" maxlength="60" placeholder="Choice ' + (index + 1) + (index < 2 ? '' : ' (if you want)') + '" autocomplete="off">';
    }
    html += '<div class="es-form-buttons"><button type="button" class="es-small-button" data-es-act="cancelpoll">Cancel</button>';
    html += '<button type="submit" class="es-small-button is-main">Post poll</button></div>';
    html += '</form>';
    html += '</section>';
    return html;
  }

  function onePollHtml(poll, eventId) {
    const counts = votesFor(poll);
    const total = counts.reduce((sum, count) => sum + count, 0);
    const mine = store.votes[poll.id];
    const voted = mine != null;
    let html = '<div class="es-poll">';
    html += '<p class="es-poll-question">' + safe(poll.question) + '</p>';
    poll.choices.forEach((choice, index) => {
      const share = total > 0 ? Math.round(counts[index] / total * 100) : 0;
      const isMine = mine === index;
      html += '<button type="button" class="es-choice' + (isMine ? ' is-mine' : '') + '" data-es-act="vote" data-es-event="' + safe(eventId) + '" data-es-poll="' + safe(poll.id) + '" data-es-choice="' + index + '" aria-pressed="' + isMine + '">';
      html += '<span class="es-choice-fill" style="width:' + (voted ? share : 0) + '%"></span>';
      html += '<span class="es-choice-words">' + safe(choice) + '</span>';
      html += voted ? '<span class="es-choice-share">' + share + '%</span>' : '';
      html += '</button>';
    });
    html += '<p class="es-note">' + total + (total === 1 ? ' vote' : ' votes') + (voted ? ' · tap another to change yours' : '') + '</p>';
    html += '</div>';
    return html;
  }

  /* ---------- questions ---------- */
  function sampleQuestionsFor(eventId) {
    const howMany = hashOf(eventId + 'questions') % 3;
    const questions = [];
    for (let step = 0; step < howMany; step++) {
      const pick = SAMPLE_QUESTIONS[(hashOf(eventId + 'q' + step)) % SAMPLE_QUESTIONS.length];
      const askers = samplePeopleFor(eventId, 'ask' + step, 2);
      if (askers.length === 0 || questions.some(question => question.text === pick.text)) {
        continue;
      }
      const askedAt = Date.now() - (2 + hashOf(eventId + 'when' + step) % 70) * HOUR_MS;
      const answers = [];
      if (pick.answer && askers[1]) {
        answers.push({ by: askers[1], text: pick.answer, ts: askedAt + HOUR_MS });
      }
      questions.push({ id: eventId + ':q' + step, by: askers[0], text: pick.text, ts: askedAt, answers });
    }
    return questions;
  }

  function questionsFor(eventId) {
    const bridge = people();
    const all = [...(store.questions[eventId] || []), ...sampleQuestionsFor(eventId)];
    return all
      .filter(question => !store.reported[question.id] && !(bridge && bridge.isBlocked(question.by)))
      .map(question => {
        const answers = [...question.answers, ...(store.answers[question.id] || [])]
          .filter(answer => !store.reported[question.id + ':a' + answer.ts] && !(bridge && bridge.isBlocked(answer.by)));
        return Object.assign({}, question, { answers });
      });
  }

  function questionsHtml(eventId) {
    const questions = questionsFor(eventId);
    let html = '<section class="ew-section es-section" data-es-part="questions" data-es-for="' + safe(eventId) + '">';
    html += '<h3>Questions</h3>';
    if (questions.length === 0) {
      html += '<p class="es-note">No questions yet. Ask something before you go, and people going can answer.</p>';
    }
    html += '<ul class="es-questions">';
    for (const question of questions) {
      html += '<li class="es-question">';
      html += '<div class="es-q-row">' + (question.by === 'me' ? avatarOf('me', 28) : avatarOf(question.by, 28));
      html += '<p><span class="es-who"><b>' + safe(question.by === 'me' ? 'You' : handleOf(question.by)) + '</b> <small>' + shortAgo(question.ts) + '</small></span>' + safe(question.text) + '</p>';
      if (question.by !== 'me') {
        html += '<button type="button" class="es-more" data-es-act="reportquestion" data-es-question="' + safe(question.id) + '" data-es-person="' + safe(question.by) + '" data-es-event="' + safe(eventId) + '" aria-label="Report this question">' + MORE_ICON + '</button>';
      }
      html += '</div>';
      for (const answer of question.answers) {
        html += '<div class="es-answer">' + avatarOf(answer.by, 22);
        html += '<p><span class="es-who"><b>' + safe(answer.by === 'me' ? 'You' : handleOf(answer.by)) + '</b> <small>' + shortAgo(answer.ts) + '</small></span>' + safe(answer.text) + '</p></div>';
      }
      html += '<button type="button" class="es-link es-reply" data-es-act="reply" data-es-question="' + safe(question.id) + '">Answer</button>';
      html += '<form class="es-write es-reply-form" data-es-form="answer" data-es-event="' + safe(eventId) + '" data-es-question="' + safe(question.id) + '" hidden>';
      html += '<input name="text" maxlength="' + LONGEST_TEXT + '" placeholder="Write an answer" autocomplete="off"><button type="submit" class="es-small-button is-main">Send</button></form>';
      html += '</li>';
    }
    html += '</ul>';
    html += '<form class="es-write" data-es-form="question" data-es-event="' + safe(eventId) + '">';
    html += '<input name="text" maxlength="' + LONGEST_TEXT + '" placeholder="Ask a question about this event" autocomplete="off">';
    html += '<button type="submit" class="es-small-button is-main">Ask</button></form>';
    html += '</section>';
    return html;
  }

  /* ---------- redrawing a part in place (every copy of it on screen) ---------- */
  function redraw(eventId) {
    const event = eventsSeen.get(String(eventId));
    if (!event) {
      return;
    }
    const selector = '[data-es-for="' + CSS.escape(String(eventId)) + '"][data-es-part]';
    for (const part of document.querySelectorAll(selector)) {
      const which = part.dataset.esPart;
      let html = null;
      if (which === 'line') {
        html = goingLineHtml(event);
      } else if (which === 'heart') {
        html = heartHtml(event);
      } else if (which === 'who') {
        html = whoIsGoingHtml(event);
      } else if (which === 'polls') {
        html = pollsHtml(String(eventId));
      } else if (which === 'questions') {
        html = questionsHtml(String(eventId));
      }
      if (html != null && part.isConnected) {
        part.outerHTML = html;
      }
    }
  }

  /* ---------- taps ---------- */
  function toggleGoing(eventId) {
    if (needsAccount()) {
      return;
    }
    if (iAmGoing(eventId)) {
      delete store.going[eventId];
      delete store.alone[eventId];
    } else {
      const event = eventsSeen.get(eventId) || {};
      const end = Number.isFinite(event.end) ? event.end : null;
      store.going[eventId] = { title: event.title || 'this event', end, at: Date.now() };
      if (navigator.vibrate) {
        navigator.vibrate(8);
      }
    }
    saveStore();
    redraw(eventId);
  }

  function toggleLike(eventId) {
    if (needsAccount()) {
      return;
    }
    if (iLiked(eventId)) {
      delete store.liked[eventId];
    } else {
      const event = eventsSeen.get(eventId) || {};
      store.liked[eventId] = { title: event.title || 'this event', at: Date.now() };
    }
    saveStore();
    redraw(eventId);
  }

  function toggleAlone(eventId) {
    if (store.alone[eventId]) {
      delete store.alone[eventId];
    } else {
      store.alone[eventId] = true;
    }
    saveStore();
    redraw(eventId);
  }

  function sayHello(eventId, personId) {
    if (needsAccount()) {
      return;
    }
    const bridge = people();
    const helloed = store.hellos[eventId] = store.hellos[eventId] || {};
    if (helloed[personId] || bridge.isBlocked(personId)) {
      return;
    }
    const event = eventsSeen.get(eventId) || {};
    bridge.sendHello(personId, '👋 Hey! I’m going to ' + (event.title || 'this event') + ' alone too. Want to meet up there?');
    helloed[personId] = Date.now();
    saveStore();
    toast('Hello sent to ' + handleOf(personId));
    redraw(eventId);
  }

  function personMenu(eventId, personId) {
    const bridge = people();
    bridge.blockOrReport(personId, 'person going alone', () => redraw(eventId));
  }

  function reportQuestion(eventId, questionId, personId) {
    const bridge = people();
    bridge.report('question', personId, () => {
      store.reported[questionId] = true;
      saveStore();
      redraw(eventId);
    });
  }

  function vote(eventId, pollId, choice) {
    if (needsAccount()) {
      return;
    }
    store.votes[pollId] = choice;
    saveStore();
    redraw(eventId);
  }

  function showPollForm(button) {
    if (needsAccount()) {
      return;
    }
    const form = button.closest('.es-section').querySelector('[data-es-form="poll"]');
    form.hidden = false;
    form.querySelector('input').focus({ preventScroll: true });
  }

  function hidePollForm(button) {
    const form = button.closest('form');
    form.reset();
    form.hidden = true;
  }

  function showReplyForm(button) {
    if (needsAccount()) {
      return;
    }
    const form = button.nextElementSibling;
    button.hidden = true;
    form.hidden = false;
    form.querySelector('input').focus({ preventScroll: true });
  }

  function rate(eventId, stars) {
    store.ratings[eventId] = stars;
    saveStore();
    toast('Thanks! You gave it ' + stars + (stars === 1 ? ' star.' : ' stars.'));
  }

  const ACTIONS = {
    going: button => toggleGoing(button.dataset.esEvent),
    like: button => toggleLike(button.dataset.esEvent),
    alone: button => toggleAlone(button.dataset.esEvent),
    hello: button => sayHello(button.dataset.esEvent, button.dataset.esPerson),
    personmenu: button => personMenu(button.dataset.esEvent, button.dataset.esPerson),
    reportquestion: button => reportQuestion(button.dataset.esEvent, button.dataset.esQuestion, button.dataset.esPerson),
    vote: button => vote(button.dataset.esEvent, button.dataset.esPoll, Number(button.dataset.esChoice)),
    newpoll: button => showPollForm(button),
    cancelpoll: button => hidePollForm(button),
    reply: button => showReplyForm(button)
  };

  // caught first (capture), so the event screen doesn't also treat it as a tap on the card
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-es-act]');
    if (!button) {
      return;
    }
    const action = ACTIONS[button.dataset.esAct];
    if (!action) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    action(button);
  }, true);

  /* ---------- the forms: a question, an answer, a new poll ---------- */
  function cleanText(text) {
    return String(text || '').trim().slice(0, LONGEST_TEXT);
  }

  function askQuestion(form) {
    const eventId = form.dataset.esEvent;
    const text = cleanText(form.elements.text.value);
    if (!text) {
      return;
    }
    const list = store.questions[eventId] = store.questions[eventId] || [];
    list.unshift({ id: newId('q'), by: 'me', text, ts: Date.now(), answers: [] });
    saveStore();
    redraw(eventId);
  }

  function answerQuestion(form) {
    const eventId = form.dataset.esEvent;
    const questionId = form.dataset.esQuestion;
    const text = cleanText(form.elements.text.value);
    if (!text) {
      return;
    }
    const answer = { by: 'me', text, ts: Date.now() };
    const myQuestion = (store.questions[eventId] || []).find(question => question.id === questionId);
    if (myQuestion) {
      myQuestion.answers.push(answer);
    } else {
      const list = store.answers[questionId] = store.answers[questionId] || [];
      list.push(answer);
    }
    saveStore();
    redraw(eventId);
  }

  function startPoll(form) {
    const eventId = form.dataset.esEvent;
    const question = cleanText(form.elements.question.value);
    const choices = [...form.querySelectorAll('[name="choice"]')]
      .map(input => cleanText(input.value))
      .filter(Boolean);
    if (!question || choices.length < 2) {
      toast('A poll needs a question and at least 2 choices.');
      return;
    }
    const list = store.polls[eventId] = store.polls[eventId] || [];
    list.push({ id: eventId + ':' + newId('poll'), question, choices, ts: Date.now() });
    saveStore();
    redraw(eventId);
  }

  document.addEventListener('submit', event => {
    const form = event.target.closest('[data-es-form]');
    if (!form) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (needsAccount()) {
      return;
    }
    const kind = form.dataset.esForm;
    if (kind === 'question') {
      askQuestion(form);
    } else if (kind === 'answer') {
      answerQuestion(form);
    } else if (kind === 'poll') {
      startPoll(form);
    }
  }, true);

  /* ---------- for Notifications (app.js) ---------- */
  function notifications() {
    if (!signedIn()) {
      return [];
    }
    const now = Date.now();
    const notes = [];
    // "How was it?" after an event you said you're going to
    for (const [eventId, going] of Object.entries(store.going)) {
      const ended = going.end && going.end < now;
      const stillRecent = going.end && now - going.end < RATE_WITHIN_MS;
      if (ended && stillRecent) {
        notes.push({ kind: 'evrate', who: [], eventId, title: going.title, stars: store.ratings[eventId] || 0, ts: going.end });
      }
    }
    // friends who liked events (only those who allow it)
    for (const [eventId, event] of eventsSeen) {
      for (const friendId of friendsWhoLiked(eventId)) {
        const seenAt = store.firstSeen[eventId] || now;
        const likedAt = seenAt - (1 + hashOf(friendId + eventId) % 30) * HOUR_MS;
        notes.push({ kind: 'evlike', who: [friendId], eventId, title: event.title, ts: likedAt });
      }
    }
    return notes;
  }

  function starsHtml(eventId, stars) {
    let html = '<span class="es-stars" role="group" aria-label="Rate it">';
    for (let star = 1; star <= STAR_COUNT; star++) {
      html += '<button type="button" class="es-star' + (star <= stars ? ' is-on' : '') + '" data-act="rateevent" data-event-id="' + safe(eventId) + '" data-stars="' + star + '" aria-label="' + star + (star === 1 ? ' star' : ' stars') + '">' + STAR_ICON + '</button>';
    }
    html += '</span>';
    return html;
  }

  window.PinsEventSocial = {
    cardHtml,
    heartHtml,
    detailsHtml,
    notifications,
    starsHtml,
    rate,
    eventTitle: eventId => (eventsSeen.get(String(eventId)) || {}).title || ''
  };
})();
