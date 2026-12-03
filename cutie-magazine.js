(() => {
  const cover = document.getElementById('cover-body');
  const rank = document.getElementById('cover-rank');
  const chooser = document.getElementById('cover-ties');
  const initialCover = cover.firstElementChild.cloneNode(true);
  const stories = Array.from(document.querySelectorAll('template[id^="story-"]'));
  const names = stories.map(story => story.content.querySelector('.story-name').textContent);
  const story = id => stories[id].content.cloneNode(true);
  let leaders = [];
  let selected = -1;

  function select(id) {
    if (id !== selected) {
      cover.replaceChildren(id < 0 ? initialCover.cloneNode(true) : story(id));
      selected = id;
    }
    for (const button of chooser.children) {
      button.setAttribute('aria-pressed', String(Number(button.value) === id));
    }
  }

  function showRanking(counts, revision, connected) {
    const max = Math.max(...counts);
    const next = max > 0 ? counts.flatMap((count, id) => count === max ? [id] : []) : [];
    let label = revision < 0 ? '順位を確認中' : '最初のメンバー票を募集中';
    if (next.length) {
      const place = next.length > 1 ? '同率1位（' + next.length + '人）' : '現在1位';
      label = place + ' · ' + max.toLocaleString('ja-JP') + '票';
    }
    if (!connected && revision >= 0) label += '（最終取得時）';
    if (rank.textContent !== label) rank.textContent = label;
    if (leaders.join() !== next.join()) {
      leaders = next;
      chooser.hidden = next.length < 2;
      chooser.replaceChildren();
      if (!chooser.hidden) {
        for (const id of next) {
          const button = document.createElement('button');
          button.type = 'button';
          button.value = id;
          button.textContent = names[id];
          button.onclick = () => select(id);
          chooser.append(button);
        }
      }
      select(next.includes(selected) ? selected : next[0] ?? -1);
    }
  }
  window.cutieMagazine = {showRanking};

  const dialog = document.getElementById('story-dialog');
  for (const button of document.querySelectorAll('[data-story]')) {
    button.onclick = () => {
      dialog.querySelector('.dialog-story').replaceChildren(story(Number(button.dataset.story)));
      dialog.showModal();
      dialog.scrollTop = 0;
    };
  }

  let widgetLoader;
  function loadWidget() {
    if (window.twttr?.widgets) return Promise.resolve(window.twttr.widgets);
    if (!widgetLoader) {
      widgetLoader = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const timer = setTimeout(fail, 10000);
        function fail() {
          clearTimeout(timer);
          script.remove();
          widgetLoader = null;
          reject(new Error('X widget unavailable'));
        }
        script.src = 'https://platform.twitter.com/widgets.js';
        script.onload = () => {
          clearTimeout(timer);
          if (window.twttr?.widgets) resolve(window.twttr.widgets);
          else fail();
        };
        script.onerror = fail;
        document.head.append(script);
      });
    }
    return widgetLoader;
  }
  for (const link of document.querySelectorAll('#voices .post-grid a')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'embed-toggle';
    button.textContent = 'ここで投稿を見る';
    link.before(button);
    button.onclick = async () => {
      button.disabled = true;
      button.textContent = '読み込み中…';
      const slot = document.createElement('div');
      link.after(slot);
      try {
        const widgets = await loadWidget();
        const embedded = await widgets.createTweet(link.pathname.split('/').pop(), slot, {lang:'ja', dnt:true, conversation:'none'});
        if (!embedded) throw new Error('Post unavailable');
        button.remove();
      } catch {
        slot.remove();
        button.textContent = '埋め込みを再試行';
        button.disabled = false;
      }
    };
  }

  async function loadPosts() {
    try {
      const response = await fetch('/api/cutie-posts');
      if (!response.ok) return;
      const {posts, checkedAt} = await response.json();
      if (!posts?.length) return;
      const time = new Intl.DateTimeFormat('ja-JP', {dateStyle:'short', timeStyle:'short', timeZone:'Asia/Tokyo'});
      const list = document.getElementById('recent-list');
      for (const post of posts) {
        const row = document.createElement('li');
        const by = document.createElement('strong');
        const meta = document.createElement('small');
        const body = document.createElement('p');
        const link = document.createElement('a');
        by.textContent = post.name + ' ';
        meta.textContent = '@' + post.username + ' · ' + time.format(new Date(post.createdAt));
        body.textContent = post.text;
        link.href = 'https://x.com/' + post.username + '/status/' + post.id;
        link.textContent = 'Xで原文を見る';
        row.append(by, meta, body, link);
        list.append(row);
      }
      document.getElementById('feed-date').textContent = '取得日時 ' + time.format(new Date(checkedAt)) + '（日本時間）';
      document.getElementById('recent-posts').hidden = false;
    } catch { /* The selected posts and hashtag search remain available. */ }
  }
  const voices = document.getElementById('voices');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        loadPosts();
      }
    }, {rootMargin:'250px'});
    observer.observe(voices);
  } else loadPosts();
})();
