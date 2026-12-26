/* ======================================================================
   cloud.js: Pins' server (Supabase). Accounts, profiles, posts, photos,
   comments, likes and friends are kept here, so people keep them on any
   device and see each other.

   This file only talks to the server. app.js decides when (see "the cloud"
   in app.js): it sends your changes up and brings everyone else's down.

   The key below is the project's public key: it's meant to be in the app.
   What each person may read or change is decided on the server by its rules
   (Row Level Security), not by this key.
   ====================================================================== */
(function () {
  'use strict';

  const SERVER_URL = 'https://zmxsglotxewvdrrqkxuk.supabase.co';
  const PUBLIC_KEY = 'sb_publishable_BrIAaBoCG7q9qfp0cqXDDw_G8JI_p37';
  const PHOTO_BUCKET = 'photos';
  // links to photos kept on the server start with this
  const PHOTO_LINK_START = SERVER_URL + '/storage/v1/object/public/' + PHOTO_BUCKET + '/';
  const NEWEST_POSTS_TO_LOAD = 400;

  // without the library (offline the first time, or blocked), Pins still works on this device only
  if (!window.supabase || !window.supabase.createClient) {
    window.PinsCloud = { ready: false, isPhotoLink: () => false };
    return;
  }

  // a "make a new password" link from the email opens Pins with its sign-in in the address
  // (…#access_token=…&type=recovery): the library reads it from there
  const openedFromResetLink = /type=recovery/.test(location.hash);
  const server = window.supabase.createClient(SERVER_URL, PUBLIC_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' }
  });

  // app.js asks to hear when someone arrives from a reset link (it may already have happened)
  let resettingPassword = false;
  let whenResetting = null;
  server.auth.onAuthStateChange(event => {
    if (event !== 'PASSWORD_RECOVERY') return;
    resettingPassword = true;
    if (whenResetting) whenResetting();
  });
  function onPasswordReset(callback) {
    whenResetting = callback;
    if (resettingPassword) callback();
  }

  // the signed-in account's id on the server, or null
  async function myAccountId() {
    const { data } = await server.auth.getSession();
    const session = data && data.session;
    return session ? session.user.id : null;
  }

  // turns the server's error into words people understand
  function plainError(error) {
    const message = String((error && error.message) || error || 'Something went wrong.');
    if (/already registered|already exists/i.test(message)) return 'That email already has an account. Sign in instead.';
    if (/invalid login credentials/i.test(message)) return "That email and password don't match.";
    if (/password should be at least/i.test(message)) return 'Your password needs at least 8 characters.';
    if (/profiles_handle_key|duplicate key/i.test(message)) return 'That username is taken. Try another one.';
    if (/failed to fetch|network/i.test(message)) return "Couldn't reach Pins. Check your internet and try again.";
    if (/rate limit|too many/i.test(message)) return 'Too many emails were sent just now. Try again in an hour.';
    if (/same.*password|different from the old/i.test(message)) return 'Pick a password you haven\'t used before.';
    return message;
  }

  /* ---------- accounts ---------- */

  // a new account: the sign-in, then its profile
  async function signUp(email, password, profile) {
    const handleTaken = await isHandleTaken(profile.handle);
    if (handleTaken) throw new Error('That username is taken. Try another one.');
    const { data, error } = await server.auth.signUp({ email, password });
    if (error) throw new Error(plainError(error));
    if (!data.session) throw new Error('Check your email to confirm your account, then sign in.');
    await saveProfile(profile);
    return data.user.id;
  }

  async function signIn(email, password) {
    const { data, error } = await server.auth.signInWithPassword({ email, password });
    if (error) throw new Error(plainError(error));
    return data.user.id;
  }

  async function signOut() {
    await server.auth.signOut();
  }

  /* ---------- forgot password ---------- */

  // emails a link that opens Pins to make a new password
  async function sendPasswordReset(email) {
    const backToPins = location.origin + location.pathname;
    const { error } = await server.auth.resetPasswordForEmail(email, { redirectTo: backToPins });
    if (error) throw new Error(plainError(error));
  }

  // the new password (you're signed in by the email's link while you make it)
  async function setNewPassword(password) {
    const { error } = await server.auth.updateUser({ password });
    if (error) throw new Error(plainError(error));
    resettingPassword = false;
  }

  async function isHandleTaken(handle) {
    const me = await myAccountId();
    const { data } = await server.from('profiles').select('id').eq('handle', handle.toLowerCase()).limit(1);
    const owner = data && data[0];
    return Boolean(owner && owner.id !== me);
  }

  /* ---------- photos ---------- */

  function isPhotoLink(text) {
    return typeof text === 'string' && text.startsWith(PHOTO_LINK_START);
  }

  // "data:image/jpeg;base64,..." → a file the server can keep
  function fileFromDataLink(dataLink) {
    const [header, base64] = dataLink.split(',');
    const type = (header.match(/^data:([^;]+)/) || [])[1] || 'image/jpeg';
    const bytes = atob(base64);
    const numbers = new Uint8Array(bytes.length);
    for (let index = 0; index < bytes.length; index++) {
      numbers[index] = bytes.charCodeAt(index);
    }
    return new Blob([numbers], { type });
  }

  const ENDING_FOR_TYPE = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/quicktime': 'mov' };

  // puts a photo (a data link) on the server, in your own folder, and gives back its public link.
  // A photo that's already on the server is left as it is.
  async function uploadPhoto(photo) {
    if (isPhotoLink(photo) || !String(photo).startsWith('data:')) return photo;
    const me = await myAccountId();
    if (!me) throw new Error('Not signed in.');
    const file = fileFromDataLink(photo);
    const ending = ENDING_FOR_TYPE[file.type] || 'jpg';
    const randomName = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const path = `${me}/${randomName}.${ending}`;
    const { error } = await server.storage.from(PHOTO_BUCKET).upload(path, file, {
      contentType: file.type,
      cacheControl: '31536000' // a year: phones keep photos instead of loading them again
    });
    if (error) throw new Error(plainError(error));
    return PHOTO_LINK_START + path;
  }

  /* ---------- profiles ---------- */

  // your profile, made or updated (its photos are put on the server first)
  async function saveProfile(profile) {
    const me = await myAccountId();
    if (!me) throw new Error('Not signed in.');
    const row = {
      id: me,
      handle: profile.handle.toLowerCase(),
      name: profile.name || '',
      bio: profile.bio || '',
      color: profile.color || '#ff3347',
      photo_url: profile.photo ? await uploadPhoto(profile.photo) : null,
      cover_url: profile.cover ? await uploadPhoto(profile.cover) : null,
      links: profile.links || {},
      home_lat: profile.home ? profile.home[0] : null,
      home_lng: profile.home ? profile.home[1] : null,
      extra: profile.extra || {}
    };
    const { error } = await server.from('profiles').upsert(row);
    if (error) throw new Error(plainError(error));
    return { photo: row.photo_url, cover: row.cover_url };
  }

  /* ---------- posts ---------- */

  async function addPost(post) {
    const me = await myAccountId();
    const photos = [];
    for (const photo of post.photos || []) {
      photos.push(await uploadPhoto(photo));
    }
    const row = {
      user_id: me,
      place: post.place,
      lat: post.lat,
      lng: post.lng,
      caption: post.caption || '',
      photos,
      music: post.music || null,
      dye: post.dye || null,
      created_at: new Date(post.ts || Date.now()).toISOString()
    };
    const { data, error } = await server.from('posts').insert(row).select('id').single();
    if (error) throw new Error(plainError(error));
    return { id: data.id, photos };
  }

  // an edit to one of your posts: its place, caption or colors
  async function updatePost(cloudId, changes) {
    const { error } = await server.from('posts').update(changes).eq('id', cloudId);
    if (error) throw new Error(plainError(error));
  }

  async function deletePost(cloudId) {
    const { error } = await server.from('posts').delete().eq('id', cloudId);
    if (error) throw new Error(plainError(error));
  }

  /* ---------- comments, likes, follows ---------- */

  async function addComment(cloudPostId, text) {
    const me = await myAccountId();
    const { data, error } = await server.from('comments')
      .insert({ post_id: cloudPostId, user_id: me, body: text }).select('id').single();
    if (error) throw new Error(plainError(error));
    return data.id;
  }

  async function deleteComment(cloudId) {
    const { error } = await server.from('comments').delete().eq('id', cloudId);
    if (error) throw new Error(plainError(error));
  }

  async function like(cloudPostId) {
    const me = await myAccountId();
    // (already liked: nothing changes)
    const { error } = await server.from('likes').upsert({ post_id: cloudPostId, user_id: me }, { ignoreDuplicates: true });
    if (error) throw new Error(plainError(error));
  }

  async function unlike(cloudPostId) {
    const me = await myAccountId();
    const { error } = await server.from('likes').delete().eq('post_id', cloudPostId).eq('user_id', me);
    if (error) throw new Error(plainError(error));
  }

  async function follow(accountId) {
    const me = await myAccountId();
    // (already following: nothing changes)
    const { error } = await server.from('follows').upsert({ follower_id: me, followee_id: accountId }, { ignoreDuplicates: true });
    if (error) throw new Error(plainError(error));
  }

  // stop following them, and (for unfriending or declining) take away their follow of you too
  async function unfollow(accountId, bothWays) {
    const me = await myAccountId();
    await server.from('follows').delete().eq('follower_id', me).eq('followee_id', accountId);
    if (bothWays) {
      await server.from('follows').delete().eq('follower_id', accountId).eq('followee_id', me);
    }
  }

  /* ---------- everything you can see, in one go ---------- */
  async function loadEverything() {
    const me = await myAccountId();
    if (!me) return null;
    const [profiles, posts, follows] = await Promise.all([
      server.from('profiles').select('*').limit(1000),
      server.from('posts').select('*').order('created_at', { ascending: false }).limit(NEWEST_POSTS_TO_LOAD),
      server.from('follows').select('*').or(`follower_id.eq.${me},followee_id.eq.${me}`)
    ]);
    const firstError = profiles.error || posts.error || follows.error;
    if (firstError) throw new Error(plainError(firstError));
    const postIds = posts.data.map(post => post.id);
    let comments = [];
    let likes = [];
    if (postIds.length) {
      const [commentAnswer, likeAnswer] = await Promise.all([
        server.from('comments').select('*').in('post_id', postIds).order('created_at'),
        server.from('likes').select('post_id, user_id').in('post_id', postIds)
      ]);
      comments = commentAnswer.data || [];
      likes = likeAnswer.data || [];
    }
    return { me, profiles: profiles.data, posts: posts.data, follows: follows.data, comments, likes };
  }

  /* ---------- direct messages and blocking (tools/server-messages.sql makes their tables) ----------
     Until that setup has been run on the server, these answer "not set up yet" (messagesReady
     false) and messages stay on the phone only, as before. */
  const NEWEST_MESSAGES_TO_LOAD = 1000;
  let messagesReady = null; // null: not known yet; true or false once the server has answered

  // the server's answer when a table doesn't exist yet
  function tableMissing(error) {
    return Boolean(error) && (error.code === 'PGRST205' || error.code === '42P01' || /could not find the table|does not exist/i.test(error.message || ''));
  }

  // your newest messages, sent and received (the server only gives you your own)
  async function loadMessages() {
    const me = await myAccountId();
    if (!me) return null;
    const { data, error } = await server.from('messages').select('*')
      .order('created_at', { ascending: false }).limit(NEWEST_MESSAGES_TO_LOAD);
    if (tableMissing(error)) {
      messagesReady = false;
      return null;
    }
    if (error) throw new Error(plainError(error));
    messagesReady = true;
    return { me, messages: data.reverse() };
  }

  async function sendMessage(toAccountId, body) {
    const { data, error } = await server.from('messages').insert({ to_id: toAccountId, body }).select().single();
    if (tableMissing(error)) {
      messagesReady = false;
      return null;
    }
    if (error) throw new Error(plainError(error));
    return data;
  }

  // everything someone sent you, up to now, counts as read
  async function markMessagesRead(fromAccountId) {
    const me = await myAccountId();
    if (!me || messagesReady === false) return;
    await server.from('messages').update({ read_at: new Date().toISOString() })
      .eq('to_id', me).eq('from_id', fromAccountId).is('read_at', null);
  }

  // new messages to you arrive the moment they're sent
  let messageChannel = null;
  async function listenForMessages(whenOneArrives) {
    const me = await myAccountId();
    if (!me || messageChannel || messagesReady === false) return;
    messageChannel = server.channel('messages-to-' + me)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'to_id=eq.' + me },
        change => whenOneArrives(change.new))
      .subscribe();
  }

  function stopListeningForMessages() {
    if (messageChannel) {
      server.removeChannel(messageChannel);
      messageChannel = null;
    }
  }

  async function block(accountId) {
    const me = await myAccountId();
    if (!me) return;
    const { error } = await server.from('blocks').upsert({ blocker_id: me, blocked_id: accountId }, { ignoreDuplicates: true });
    if (error && !tableMissing(error)) throw new Error(plainError(error));
  }

  async function unblock(accountId) {
    const me = await myAccountId();
    if (!me) return;
    const { error } = await server.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', accountId);
    if (error && !tableMissing(error)) throw new Error(plainError(error));
  }

  window.PinsCloud = {
    ready: true,
    messagesReady: () => messagesReady,
    loadMessages,
    sendMessage,
    markMessagesRead,
    listenForMessages,
    stopListeningForMessages,
    block,
    unblock,
    myAccountId,
    signUp,
    signIn,
    signOut,
    openedFromResetLink,
    onPasswordReset,
    sendPasswordReset,
    setNewPassword,
    isHandleTaken,
    isPhotoLink,
    uploadPhoto,
    saveProfile,
    addPost,
    updatePost,
    deletePost,
    addComment,
    deleteComment,
    like,
    unlike,
    follow,
    unfollow,
    loadEverything
  };
})();
