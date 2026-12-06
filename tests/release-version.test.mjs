import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { releaseVersion, versionBadge, homeCommitStamp } from '../release-version.mjs';

const sha = '0123456789abcdef'.repeat(2) + '01234567';
const versionId = '12233445-aabb-4ced-8899-00ffeeddccbb';
const timestamp = '2026-12-02T23:30:00Z';
const committedAt = '2026-12-02T15:09:08Z';
const repoUrl = 'https://github.com/yosuke6868/rockin_site';

test('release metadata distinguishes the full Worker version and commit, with exact GitHub links', () => {
  const release = releaseVersion(sha.toUpperCase(), { id: versionId, timestamp, tag: 'unpublished metadata' }, committedAt);
  assert.deepEqual(release, {
    commit: sha,
    committedAt: '2026-12-02T15:09:08.000Z',
    cloudflare: { versionId, createdAt: '2026-12-02T23:30:00.000Z' },
    github: {
      commitUrl: repoUrl + '/commit/' + sha,
      compareUrl: repoUrl + '/compare/' + sha + '...main',
      mainUrl: repoUrl + '/commits/main/',
    },
  });
  const badge = versionBadge(release);
  assert.match(badge, /<code>01234567<\/code>/);
  assert.match(badge, /<code title="12233445-aabb-4ced-8899-00ffeeddccbb">12233445<\/code>/);
  assert.match(badge, /コミット日時 <time [^>]*datetime="2026-12-02T15:09:08.000Z">2026\/12\/03\s+0?0:09:08 JST<\/time>/);
  assert.match(badge, /Worker版作成 <time [^>]*datetime="2026-12-02T23:30:00.000Z">2026\/12\/03\s+0?8:30:00 JST<\/time>/);
  assert.match(badge, /href="\/api\/version"/);
});

test('home commit stamp uses JST, with a safe missing-date fallback', () => {
  const release = releaseVersion(sha, { id: versionId, timestamp }, committedAt);
  assert.match(homeCommitStamp(release), /コミット日時 <time datetime="2026-12-02T15:09:08\.000Z">2026\/12\/03\s+0?0:09 JST<\/time>/);
  const missing = '<span class="home-commit-stamp">コミット日時 不明</span>';
  assert.equal(homeCommitStamp(releaseVersion(null)), missing);
  assert.equal(homeCommitStamp({ committedAt: '<img src=x>' }), missing);
});

test('unavailable or invalid metadata cannot turn into a GitHub match or raw HTML', () => {
  const invalid = releaseVersion('"><img src=x>', { id: '"><img src=x>', timestamp: 'not-a-date' });
  assert.deepEqual(invalid, releaseVersion(null));
  assert.equal(invalid.commit, null);
  assert.equal(releaseVersion(null, {}, committedAt).committedAt, null);
  assert.equal(releaseVersion(sha, {}, '2026-12-02T15:09:08').committedAt, null);
  assert.match(versionBadge(releaseVersion(sha)), /コミット日時不明/);
  assert.deepEqual(invalid.cloudflare, { versionId: null, createdAt: null });
  assert.equal(invalid.github.compareUrl, null);
  const badge = versionBadge(invalid);
  assert.match(badge, /GitHubコミット不明/);
  assert.match(badge, /Worker ID不明/);
  assert.doesNotMatch(badge, /<img|<time|mainと比較/);
  assert.equal(releaseVersion(null, { id: versionId, timestamp }).cloudflare.versionId, versionId);
});

test('build captures the selected commit and its committer time, never falling back to another timestamp', t => {
  const root = mkdtempSync(join(tmpdir(), 'mentor-release-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'scripts'));
  for (const path of ['.gitignore', 'scripts/build-version.mjs', 'release-version.mjs']) {
    copyFileSync(new URL('../' + path, import.meta.url), join(root, path));
  }
  writeFileSync(join(root, '.gitignore'), '\n/archived-site/\n', { flag: 'a' });
  const env = { ...process.env, WORKERS_CI: '', WORKERS_CI_COMMIT_SHA: '', GIT_CEILING_DIRECTORIES: tmpdir() };
  const run = (file, args, extra = {}) => execFileSync(file, args, { cwd: root, env: { ...env, ...extra }, encoding: 'utf8' }).trim();
  const build = (extra, sourceRoot = root) => {
    run(process.execPath, [join(sourceRoot, 'scripts/build-version.mjs')], extra);
    return JSON.parse(readFileSync(join(sourceRoot, 'build-commit.generated.mjs'), 'utf8').split('export default ')[1].replace(/;\s*$/, ''));
  };
  assert.deepEqual(build({ WORKERS_CI: '1', WORKERS_CI_COMMIT_SHA: sha.toUpperCase() }), { sha, committedAt: null });
  const unknown = { sha: null, committedAt: null };
  assert.deepEqual(build({ WORKERS_CI: '1', WORKERS_CI_COMMIT_SHA: 'bad sha' }), unknown);
  run('git', ['init', '-q']);
  run('git', ['add', '.']);
  run('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.test', 'commit', '-qm', 'fixture'], { GIT_COMMITTER_DATE: '2026-12-03T00:09:08+09:00' });
  const head = run('git', ['rev-parse', 'HEAD']);
  const first = { sha: head, committedAt: '2026-12-02T15:09:08.000Z' };
  assert.deepEqual(build(), first);
  assert.deepEqual(build({ WORKERS_CI_COMMIT_SHA: sha }), first, 'ignore a CI value outside Workers Builds');
  run('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.test', 'commit', '--allow-empty', '-qm', 'new head'], { GIT_COMMITTER_DATE: '2026-12-03T00:11:08+09:00' });
  assert.deepEqual(build({ WORKERS_CI: '1', WORKERS_CI_COMMIT_SHA: head }), first, 'read the CI commit, not HEAD');
  const archive = join(root, 'archived-site');
  mkdirSync(join(archive, 'scripts'), { recursive: true });
  for (const path of ['scripts/build-version.mjs', 'release-version.mjs']) copyFileSync(join(root, path), join(archive, path));
  assert.deepEqual(build({}, archive), unknown, 'an archive inside another Git checkout must not inherit its HEAD');
  writeFileSync(join(root, 'release-version.mjs'), '// uncommitted source change\n', { flag: 'a' });
  assert.deepEqual(build(), unknown);
  assert.deepEqual(build({ WORKERS_CI: '1', WORKERS_CI_COMMIT_SHA: head }), first);
  assert.deepEqual(build(), unknown);
  run('git', ['restore', 'release-version.mjs']);
  writeFileSync(join(root, 'untracked.html'), 'untracked source');
  assert.deepEqual(build(), unknown);
});
