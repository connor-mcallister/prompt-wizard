"""Local release/archive checks only; no installation, credentials or network."""
import hashlib
import json
from pathlib import Path
from datetime import datetime, timezone
from zipfile import ZipFile

root = Path(__file__).resolve().parents[2]
out = Path(__file__).resolve().parent
version = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
assert version == '0.16.5'
timestamp = datetime.now(timezone.utc).isoformat()
sha = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
load = lambda path: json.loads(path.read_text(encoding='utf-8'))

validation = load(out / 'validation.json')
assert validation['build'] == version
extension = {item['file']: root / item['file'] for item in validation['files']}
installers = ['Install model (Windows).cmd', 'Install writing model (Windows).cmd', 'tools/install_models_windows.ps1']
archive = f'dist/prompt-wizard-windows-{version}.zip'
with ZipFile(root / archive) as package:
    assert package.testzip() is None
    assert len(package.namelist()) == len(set(package.namelist()))
    assert set(package.namelist()) == set(extension) | set(installers) | {'INSTALL.txt'}
    for name, source in extension.items():
        assert package.read(name) == source.read_bytes(), name
    for name in installers:
        assert package.read(name) == (root / name).read_bytes(), name
    assert f'PROMPT WIZARD {version} - WINDOWS' in package.read('INSTALL.txt').decode('utf-8')
    windows_count = len(package.namelist())
windows = {'build': version, 'validatedAt': timestamp, 'archive': archive, 'sha256': sha(root / archive),
           'files': windows_count, 'crc': 'pass', 'exactFileSetAndBytes': 'pass',
           'actualChromeReload': 'not_observed', 'installation': 'not_executed'}
(out / 'windows-install-validation.json').write_text(json.dumps(windows, indent=2) + '\n', encoding='utf-8')

source_files = {
    'windows': ['Install API companion (Windows).cmd', 'Remove API companion (Windows).cmd',
                'tools/install_api_companion_windows.ps1', 'companion/windows/PromptWizardCompanion.cs'],
    'macos': ['Install API companion (Mac).command', 'Remove API companion (Mac).command',
              'companion/mac/PromptWizardCompanion.swift'],
}
companions = []
for platform, sources in source_files.items():
    archive = f'dist/prompt-wizard-companion-{platform}-{version}.zip'
    assert (root / archive).read_bytes() == (root / f'extension/install/prompt-wizard-companion-{platform}.zip').read_bytes()
    with ZipFile(root / archive) as package:
        assert package.testzip() is None
        assert len(package.namelist()) == len(set(package.namelist()))
        assert set(package.namelist()) == set(sources) | {'START.txt'}
        assert f'PROMPT WIZARD {version}' in package.read('START.txt').decode('utf-8')
        for name in sources:
            assert package.read(name) == (root / name).read_bytes(), name
            if name.endswith('.command'):
                assert (package.getinfo(name).external_attr >> 16) & 0o111
        companions.append({'platform': platform, 'archive': archive, 'sha256': sha(root / archive),
                           'files': len(package.namelist()), 'crc': 'pass', 'sourceBytes': 'pass', 'exactFileSet': 'pass'})

preserved = load(root.parent / 'Version Review/preserved-originals-sha256.json')['snapshots']
original_count = 0
for folder, entries in preserved.items():
    for name, expected in entries.items():
        assert sha(root.parent / folder / name) == expected, (folder, name)
        original_count += 1
milestone = root.parent / 'Saved Drafts/2026-11-30_17-00-20_v0-16-4-browser-chat-handoff'
saved = load(milestone / 'snapshot-manifest.json')
for item in saved['files']:
    assert sha(milestone / item['path']) == item['sha256'], item['path']

# Preserve the original inspection rather than rewriting its findings after fixes.
inspection = load(root / 'reviews/v0.16.2/heuristic-2026-11-28/compiled.json')
assert inspection['agreementGroups'] == {'3/3': [], '2/3': ['HE-01'], '1/3': ['HE-02', 'HE-03', 'HE-04', 'HE-05']}
inspection_prefix = 'reviews/v0.16.2/heuristic-2026-11-28/'
protected_inspection_files = [item for item in saved['files'] if item['path'].startswith(inspection_prefix)
                              or item['path'] == 'docs/HEURISTIC_REVIEW_V0.16.2.md']
for item in protected_inspection_files:
    assert sha(root / item['path']) == item['sha256'], item['path']

baseline_manifest = load(milestone / 'extension/manifest.json')
current_manifest = load(root / 'extension/manifest.json')
assert {k: v for k, v in current_manifest.items() if k not in ('version', 'optional_host_permissions')} == {k: v for k, v in baseline_manifest.items() if k not in ('version', 'optional_host_permissions')}
source_record = load(root / 'reviews/v0.16.4/destination-sources.json')
from urllib.parse import urlsplit
reminder_origins = [f'{urlsplit(item["url"]).scheme}://{urlsplit(item["url"]).netloc}/*' for item in source_record['destinations']]
assert len(set(reminder_origins)) == 7
assert current_manifest['optional_host_permissions'] == baseline_manifest['optional_host_permissions'] + reminder_origins
assert current_manifest.get('host_permissions') is None and current_manifest.get('content_scripts') is None
assert sha(root / 'extension/data/reference.json') == sha(milestone / 'extension/data/reference.json')
api = {'build': version, 'validatedAt': timestamp, 'companions': companions,
       'preservedOriginalFiles': original_count, 'priorSavedMilestoneFilesVerified': len(saved['files']),
       'preservedInspectionFiles': len(protected_inspection_files), 'requiredPermissionsUnchanged': True, 'optionalChatOriginsAdded': 7, 'realSiteGrantExercised': False,
       'referenceSnapshotUnchanged': True, 'liveApiRequest': 'not_executed',
       'credentialStoreAccess': 'not_executed', 'nativeInstallation': 'not_executed', 'macCompilation': 'not_executed'}
(out / 'api-validation.json').write_text(json.dumps(api, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'windowsFiles': windows_count, 'companionFiles': [item['files'] for item in companions],
                  'originalsVerified': original_count, 'priorMilestoneFilesVerified': len(saved['files']),
                  'inspectionFilesUnchanged': len(protected_inspection_files), 'requiredPermissionsUnchanged': True, 'optionalChatOriginsAdded': 7, 'realSiteGrantExercised': False}))
