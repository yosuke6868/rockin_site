const repository = 'https://github.com/yosuke6868/rockin_site';
const jst = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', dateStyle: 'medium', timeStyle: 'short',
});

export function commitSha(value) {
  return typeof value === 'string' && /^[0-9a-f]{40}$/i.test(value) ? value.toLowerCase() : null;
}

export function releaseVersion(commit, metadata) {
  const sha = commitSha(commit);
  const id = metadata?.id;
  const versionId = typeof id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
    ? id.toLowerCase() : null;
  const timestamp = metadata?.timestamp;
  const time = typeof timestamp === 'string' ? Date.parse(timestamp) : NaN;
  return {
    commit: sha,
    cloudflare: {
      versionId,
      createdAt: Number.isFinite(time) ? new Date(time).toISOString() : null,
    },
    github: {
      commitUrl: sha ? `${repository}/commit/${sha}` : null,
      compareUrl: sha ? `${repository}/compare/${sha}...main` : null,
      mainUrl: `${repository}/commits/main/`,
    },
  };
}

export function versionBadge({ commit, cloudflare, github }) {
  const { versionId, createdAt } = cloudflare;
  const commitLabel = commit
    ? `GitHub <a href="${github.commitUrl}"><code>${commit.slice(0, 8)}</code></a>`
    : 'GitHubコミット不明';
  const workerLabel = versionId
    ? `Worker <code title="${versionId}">${versionId.slice(0, 8)}</code>`
    : 'Worker ID不明';
  const createdLabel = createdAt
    ? `<time datetime="${createdAt}">${jst.format(new Date(createdAt))} JST</time>`
    : '';
  const compare = github.compareUrl ? `<a href="${github.compareUrl}">mainと比較</a>` : '';
  return `<span class="site-version"><span>公開版</span><span>${commitLabel}</span><span>${workerLabel}</span>${createdLabel}${compare}<a href="/api/version">確認API</a></span>`;
}
