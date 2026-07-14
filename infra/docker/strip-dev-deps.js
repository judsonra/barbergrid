/**
 * Remove devDependencies e peerDependencies dos package.json do workspace.
 *
 * Contorna limitação do npm com workspaces, em que `npm ci --omit=dev`
 * ainda instala dependências de desenvolvimento e peers opcionais.
 * Usado apenas no estágio prod-deps dos Dockerfiles.
 */
const fs = require('fs');

const manifests = [
  'package.json',
  'apps/api/package.json',
  'apps/worker/package.json',
  'apps/web/package.json',
  'packages/contracts/package.json',
  'packages/eslint-config/package.json',
  'packages/tsconfig/package.json',
];

for (const file of manifests) {
  const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete pkg.devDependencies;
  delete pkg.peerDependencies;
  delete pkg.peerDependenciesMeta;
  fs.writeFileSync(file, JSON.stringify(pkg, null, 2));
}
