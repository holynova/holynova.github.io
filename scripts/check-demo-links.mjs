import { readFile } from 'node:fs/promises';

const data = JSON.parse(await readFile(new URL('../data/repos.json', import.meta.url), 'utf8'));
const repos = data.categories.flatMap((category) => category.repos);
const names = new Set();
const errors = [];
let cloudflareCount = 0;
let githubPagesCount = 0;

if (data.totalRepos !== repos.length) {
  errors.push(`totalRepos is ${data.totalRepos}, but the catalog contains ${repos.length} projects`);
}

for (const repo of repos) {
  if (names.has(repo.name)) errors.push(`Duplicate project name: ${repo.name}`);
  names.add(repo.name);

  if (repo.name === 'holynova') {
    if (repo.homepage) errors.push('GitHub profile should not have a Demo URL');
    continue;
  }

  if (!repo.homepage) {
    errors.push(`${repo.name}: missing Demo URL`);
    continue;
  }

  let url;
  try {
    url = new URL(repo.homepage);
  } catch {
    errors.push(`${repo.name}: invalid Demo URL: ${repo.homepage}`);
    continue;
  }

  if (url.protocol !== 'https:') {
    errors.push(`${repo.name}: Demo URL must use HTTPS: ${repo.homepage}`);
    continue;
  }

  if (url.hostname === 'xiaosang.cc' || url.hostname.endsWith('.xiaosang.cc')) {
    cloudflareCount++;
  } else if (url.hostname === 'holynova.github.io') {
    githubPagesCount++;
  } else {
    errors.push(`${repo.name}: Demo must use xiaosang.cc or holynova.github.io: ${repo.homepage}`);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Demo links verified: ${cloudflareCount} xiaosang.cc URLs, ${githubPagesCount} holynova.github.io URLs`);
}
