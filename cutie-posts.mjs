// This feed runs on a single named object, separately from vote delivery.
// Reserve each refresh before calling X, including attempts rejected by X.
const interval = 4 * 60 * 60 * 1000;
export async function readCutiePosts(storage, token, requestPosts = fetch, now = Date.now()) {
  const cached = await storage.get('hashtag-feed');
  if (cached && now < cached.retryAt) return cached.feed;
  const empty = {posts: [], checkedAt: now};
  const retryAt = now + interval;
  await storage.put('hashtag-feed', {retryAt, feed: empty});

  const url = new URL('https://api.x.com/2/tweets/search/recent');
  url.search = new URLSearchParams({
    query: '(#きゅーすと OR #キュースト OR #CUTIESTREET) -is:retweet',
    max_results: '10',
    sort_order: 'recency',
    expansions: 'author_id',
    'tweet.fields': 'author_id,created_at',
    'user.fields': 'name,username',
  });
  try {
    const response = await requestPosts(url, {
      headers: {Authorization: 'Bearer ' + token},
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return empty;
    const result = await response.json();
    const people = new Map((result.includes?.users || []).map(user => [user.id, user]));
    const posts = [];
    for (const item of result.data || []) {
      const user = people.get(item.author_id);
      if (!/^\d+$/.test(item.id) || !/^[a-z0-9_]{1,15}$/i.test(user?.username ?? '') ||
          !Number.isFinite(Date.parse(item.created_at)) || typeof item.text !== 'string') continue;
      posts.push({id: item.id, text: item.text, createdAt: item.created_at, name: user.name, username: user.username});
    }
    const feed = {posts, checkedAt: now};
    await storage.put('hashtag-feed', {retryAt, feed});
    return feed;
  } catch {
    return empty;
  }
}
