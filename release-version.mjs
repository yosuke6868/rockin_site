const repository = 'https://github.com/yosuke6868/rockin_site';
const jst = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23',
});

const jstShort = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23',
});

export function commitSha(value) {
  return typeof value === 'string' && /^[0-9a-f]{40}$/i.test(value) ? value.toLowerCase() : null;
}

export function releaseTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

export function releaseVersion(commit, metadata, committedAt) {
  const sha = commitSha(commit);
  const id = metadata?.id;
  const versionId = typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
    ? id.toLowerCase() : null;
  return {
    commit: sha,
    committedAt: sha ? releaseTimestamp(committedAt) : null,
    cloudflare: {
      versionId,
      createdAt: releaseTimestamp(metadata?.timestamp),
    },
    github: {
      commitUrl: sha ? `${repository}/commit/${sha}` : null,
      compareUrl: sha ? `${repository}/compare/${sha}...main` : null,
      mainUrl: `${repository}/commits/main/`,
    },
  };
}

export function homeCommitStamp({ committedAt }) {
  const iso = releaseTimestamp(committedAt);
  const time = iso
    ? `<time datetime="${iso}">${jstShort.format(new Date(iso))} JST</time>`
    : '不明';
  return `<span class="home-commit-stamp">コミット日時 ${time}</span>`;
}

export function versionBadge({ commit, committedAt, cloudflare, github }) {
  const { versionId, createdAt } = cloudflare;
  const commitLabel = commit
    ? `GitHub <a href="${github.commitUrl}"><code>${commit.slice(0, 8)}</code></a>`
    : 'GitHubコミット不明';
  const workerLabel = versionId
    ? `Worker <code title="${versionId}">${versionId.slice(0, 8)}</code>`
    : 'Worker ID不明';
  const committedLabel = committedAt
    ? `<span>コミット日時 <time class="site-version-commit-time" datetime="${committedAt}">${jst.format(new Date(committedAt))} JST</time></span>`
    : '<span>コミット日時不明</span>';
  const createdLabel = createdAt
    ? `<span>Worker版作成 <time class="site-version-worker-time" datetime="${createdAt}">${jst.format(new Date(createdAt))} JST</time></span>`
    : '';
  const compare = github.compareUrl ? `<a href="${github.compareUrl}">mainと比較</a>` : '';
  return `<span class="site-version"><span>公開版</span><span>${commitLabel}</span>${committedLabel}<span>${workerLabel}</span>${createdLabel}${compare}<a href="/api/version">確認API</a></span>`;
}
