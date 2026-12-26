import { MITER_SITE_DATA } from '../data/site-data.ts';

const SITE_URL = 'https://miter.judexlabs.com';
const ORG_HOME_URL = 'https://judexlabs.com';
const DOCS_URL = `${SITE_URL}/docs`;

export const SITE_CONFIG = {
  siteUrl: SITE_URL,
  orgHomeUrl: ORG_HOME_URL,
  remandUrl: 'https://remand.judexlabs.com',
  inquestUrl: 'https://inquest.judexlabs.com',
  docketUrl: 'https://docket.judexlabs.com',
  rubricUrl: 'https://rubric.judexlabs.com',
  privacyUrl: `${ORG_HOME_URL}/privacy`,
  privacyExtensionUrl: `${ORG_HOME_URL}/privacy/inquest`,
  docsUrl: DOCS_URL,
  docsLlmsUrl: `${SITE_URL}/llms.txt`,
  repoUrl: 'https://github.com/judexlabs/miter',
  githubOrgUrl: 'https://github.com/judexlabs',
  changelogUrl: MITER_SITE_DATA.changelogUrl,
  installDocUrl: MITER_SITE_DATA.installDocUrl,
  charterUrl: 'https://github.com/judexlabs/.github/blob/release/CHARTER.md',
  charterZhUrl: 'https://github.com/judexlabs/.github/blob/release/CHARTER.zh-CN.md',
  emails: {
    privacy: 'privacy@judexlabs.com',
    support: 'support@judexlabs.com',
    social: 'social@judexlabs.com',
  },
  cliVersion: MITER_SITE_DATA.cliVersion,
  packageName: MITER_SITE_DATA.packageName,
} as const;
