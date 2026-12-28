#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO = 'musioamiri123/hooshyar-b2b-landing';

function ghApi(endpoint, method = 'GET', data = null) {
  const args = ['api', endpoint, '-X', method];
  const options = { cwd: ROOT, encoding: 'utf8' };
  if (data !== null) {
    args.push('--input', '-');
    options.input = typeof data === 'string' ? data : JSON.stringify(data);
  }
  const stdout = execFileSync('gh', args, options);
  return JSON.parse(stdout);
}

async function main() {
  console.log('Fetching current origin/main ref...');
  const refData = ghApi(`repos/${REPO}/git/ref/heads/main`);
  const parentCommitSha = refData.object.sha;
  console.log(`Current remote commit: ${parentCommitSha}`);

  const parentCommit = ghApi(`repos/${REPO}/git/commits/${parentCommitSha}`);
  const baseTreeSha = parentCommit.tree.sha;
  console.log(`Base tree: ${baseTreeSha}`);

  // Get commit message and list of changed files from local HEAD
  const commitMsg = execSync('git log -1 --pretty=%B', { cwd: ROOT, encoding: 'utf8' }).trim();
  const changedFiles = execSync('git diff-tree --no-commit-id --name-only -r HEAD', { cwd: ROOT, encoding: 'utf8' })
    .trim()
    .split('\n')
    .filter(Boolean);

  console.log(`Found ${changedFiles.length} changed files to upload:`, changedFiles);

  const treeEntries = [];
  for (const relPath of changedFiles) {
    const fullPath = path.join(ROOT, relPath);
    if (!fs.existsSync(fullPath)) {
      console.warn(`File ${relPath} not found on disk, skipping`);
      continue;
    }
    const buf = fs.readFileSync(fullPath);
    const base64Content = buf.toString('base64');
    console.log(`Creating blob for ${relPath} (${buf.length} bytes)...`);
    const blob = ghApi(`repos/${REPO}/git/blobs`, 'POST', {
      content: base64Content,
      encoding: 'base64',
    });

    treeEntries.push({
      path: relPath,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  console.log('Creating new Git tree...');
  const newTree = ghApi(`repos/${REPO}/git/trees`, 'POST', {
    base_tree: baseTreeSha,
    tree: treeEntries,
  });
  console.log(`New tree SHA: ${newTree.sha}`);

  console.log('Creating commit on GitHub...');
  const newCommit = ghApi(`repos/${REPO}/git/commits`, 'POST', {
    message: commitMsg,
    tree: newTree.sha,
    parents: [parentCommitSha],
    author: {
      name: 'musioamiri123',
      email: '206705930+musioamiri123@users.noreply.github.com',
      date: new Date().toISOString(),
    },
  });
  console.log(`New commit SHA: ${newCommit.sha}`);

  console.log('Updating refs/heads/main on GitHub...');
  const updateRef = ghApi(`repos/${REPO}/git/refs/heads/main`, 'PATCH', {
    sha: newCommit.sha,
    force: false,
  });
  console.log('Ref updated successfully:', updateRef.ref, '->', updateRef.object.sha);

  console.log('Syncing local git repository with remote origin/main...');
  execSync('git fetch origin main', { cwd: ROOT, stdio: 'inherit' });
  execSync('git reset --hard origin/main', { cwd: ROOT, stdio: 'inherit' });
  console.log('Done! All changes successfully pushed and synchronized.');
}

main().catch((err) => {
  console.error('Push failed:', err);
  process.exit(1);
});
