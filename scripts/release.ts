// Checks and builds the extension, then puts it in the folder Brave loads it from. Other builds
// stay in .output, so they never change the installed extension.
import { execSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const INSTALLED = join(homedir(), 'Apps', 'aqt-aura');
const BUILD = '.output/chrome-mv3';

// Fixes the extension id. Stored settings belong to the id, so changing this key loses them.
const KEY =
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAt7SzCVbKj1kZQz5C4RGaBfnLWseubunGR+6AiIE+IkxXBN2anXBCfTefkIdCVbJ/FYHnKpPQoZRM0mrikfvWJoFTbiuYrsfQFazMYMYM8oHgotghkFW/yaihu2t4PDMXSq8oPzvAPwT8kBkVmvKpCLQLVKD3p8e+dY3AUSSIFec5FfJotuL28SdvPaSN7vYLfA8mfevFnaSh33Qe3FmWHwDntxfOaUAjwevHVXrLQ0AG0mcZCSp2NaJeKP6GgZ0IlX4oeLrZCeC2EH6kBDVADnBR16pouwb/Bm0wwQWcB4StQrjVlPlN0X2MqrNV1msbTznbhzEfq425ROFXESUfewIDAQAB';

for (const check of ['compile', 'lint', 'test', 'build']) {
    execSync(`bun run ${check}`, { stdio: 'inherit' });
}

const packageJson = readFileSync('package.json', 'utf8');
const { version } = JSON.parse(packageJson) as { version: string };
const [major, minor, patch] = version.split('.').map(Number);
const next = `${major}.${minor}.${(patch ?? 0) + 1}`;

rmSync(INSTALLED, { recursive: true, force: true });
cpSync(BUILD, INSTALLED, { recursive: true });

const manifestPath = join(INSTALLED, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
writeFileSync(manifestPath, JSON.stringify({ ...manifest, version: next, key: KEY }));
writeFileSync('package.json', packageJson.replace(`"version": "${version}"`, `"version": "${next}"`));

console.log(`\nAQT Aura ${next} is in ${INSTALLED}. Reload it in brave://extensions.`);
